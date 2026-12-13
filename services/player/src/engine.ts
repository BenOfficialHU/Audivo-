import { EventEmitter } from "events";
import { v4 as uuid } from "uuid";
import {
  allowLocalQueueFallback,
  isLaravelSot,
  notifyAdvance,
  notifyPlayHistory,
  pullLaravelSnapshot,
} from "./laravel-bridge";
import { log } from "./logger";
import { metrics } from "./metrics";
import { loadSnapshot, saveSnapshot } from "./persist";
import type {
  AddTrackInput,
  PlaybackState,
  QueueItem,
  QueuePlacement,
  AutoDjSettings,
  RepeatMode,
} from "./types";
import { extractYoutubeId } from "./youtube-id";
import { isBrowserClosedError, YoutubeBrowserPlayer } from "./youtube-browser";

/** Strip replacement chars / control noise from titles (bad client encoding). */
function sanitizeText(value: string | null | undefined): string | null {
  if (value == null) return null;
  const cleaned = String(value)
    .replace(/\uFFFD/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || null;
}

/** If the stored title was corrupted (�), fall back so YouTube snapshot can refill. */
function titleFromRaw(raw: string | null | undefined, videoId: string): string {
  const source = raw == null ? "" : String(raw);
  if (source.includes("\uFFFD")) return `YouTube ${videoId}`;
  return sanitizeText(source) || `YouTube ${videoId}`;
}

export { extractYoutubeId } from "./youtube-id";

function normalizeLegacyItem(raw: Partial<QueueItem> & { videoId: string }): QueueItem {
  return {
    id: raw.id || uuid(),
    provider: raw.provider || "youtube",
    videoId: raw.videoId,
    title: titleFromRaw(raw.title, raw.videoId),
    artist: sanitizeText(raw.artist) || null,
    channelTitle: sanitizeText(raw.channelTitle) || null,
    durationSec: raw.durationSec ?? null,
    thumbnailUrl: raw.thumbnailUrl ?? null,
    addedAt: raw.addedAt || new Date().toISOString(),
    sourceUrl: raw.sourceUrl || `https://www.youtube.com/watch?v=${raw.videoId}`,
    addedBy: raw.addedBy ?? null,
  };
}

function sumDurations(items: QueueItem[]): number {
  return items.reduce((acc, i) => acc + (i.durationSec || 0), 0);
}

export class PlaybackEngine extends EventEmitter {
  private player: YoutubeBrowserPlayer;
  private queue: QueueItem[] = [];
  private history: QueueItem[] = [];
  private current: QueueItem | null = null;
  private status: PlaybackState["status"] = "idle";
  private volume = 80;
  private muted = false;
  private repeat: RepeatMode = "off";
  private shuffle = false;
  private autoDj: AutoDjSettings = { enabled: false, source: "history", shuffle: true };
  private queueVersion = 1;
  private positionSec = 0;
  private durationSec = 0;
  private lastError: string | null = null;
  private pollTimer: NodeJS.Timeout | null = null;
  private persistPath: string;
  private advancing = false;
  private laravelAdvanceRetries = 0;
  private lastLoggedError: string | null = null;

  constructor(player: YoutubeBrowserPlayer, persistPath: string) {
    super();
    this.player = player;
    this.persistPath = persistPath;
  }

  /**
   * Apply Laravel-owned queue/current. Does not invent local queue mutations.
   * @param forcePlay start/restart current even if same id
   */
  applyLaravelSync(
    payload: {
      queueVersion?: number;
      current?: (Partial<QueueItem> & { videoId: string }) | null;
      queue?: Array<Partial<QueueItem> & { videoId: string }>;
      volume?: number;
      muted?: boolean;
      repeat?: RepeatMode;
      shuffle?: boolean;
      autoDj?: Partial<AutoDjSettings>;
      forcePlay?: boolean;
    },
    forcePlay = false
  ): void {
    const prevId = this.current?.id ?? null;
    if (typeof payload.queueVersion === "number") this.queueVersion = payload.queueVersion;
    if (typeof payload.volume === "number") this.volume = payload.volume;
    if (typeof payload.muted === "boolean") this.muted = payload.muted;
    if (payload.repeat) this.repeat = payload.repeat;
    if (typeof payload.shuffle === "boolean") this.shuffle = payload.shuffle;
    if (payload.autoDj) this.autoDj = { ...this.autoDj, ...payload.autoDj };

    this.queue = (payload.queue ?? []).map((q) => normalizeLegacyItem(q));
    this.current = payload.current?.videoId ? normalizeLegacyItem(payload.current) : null;
    this.persist();
    this.emitState();

    const shouldPlay =
      forcePlay ||
      Boolean(payload.forcePlay) ||
      (this.current && this.current.id !== prevId);
    if (shouldPlay && this.current) {
      void this.resumeCurrent();
    } else if (!this.current) {
      this.status = "idle";
      this.emitState();
    }
  }

  async init(): Promise<void> {
    const snap = loadSnapshot(this.persistPath);
    if (snap) {
      this.queue = (snap.queue ?? []).map((q) => normalizeLegacyItem(q));
      this.history = (snap.history ?? []).map((q) => normalizeLegacyItem(q));
      this.volume = snap.volume ?? 80;
      this.muted = snap.muted ?? false;
      this.repeat = snap.repeat ?? "off";
      this.shuffle = Boolean(snap.shuffle);
      if (snap.autoDj) this.autoDj = { ...this.autoDj, ...snap.autoDj };
      this.queueVersion = snap.queueVersion ?? 1;
      if (snap.current?.videoId) {
        this.current = normalizeLegacyItem(snap.current);
      } else if (snap.currentId) {
        const found = this.queue.find((q) => q.id === snap.currentId) ?? null;
        this.current = found ? normalizeLegacyItem(found) : null;
      }
      log.info("engine_restored", {
        queueLength: this.queue.length,
        historyLength: this.history.length,
        currentId: this.current?.id ?? null,
      });
    }

    await this.player.start();
    await this.player.setVolume(this.volume);
    await this.player.setMuted(this.muted);

    this.pollTimer = setInterval(() => {
      void this.poll();
    }, 500);

    this.emitState();

    // Laravel is SoT when configured — pull authoritative queue (retry while nginx/web comes up).
    if (isLaravelSot()) {
      let remote: Awaited<ReturnType<typeof pullLaravelSnapshot>> = null;
      for (let attempt = 1; attempt <= 12; attempt++) {
        remote = await pullLaravelSnapshot();
        if (remote?.playback) break;
        log.warn("engine_laravel_snapshot_retry", { attempt });
        await new Promise((r) => setTimeout(r, 2000));
      }
      if (remote?.playback) {
        const p = remote.playback as {
          queueVersion?: number;
          current?: (Partial<QueueItem> & { videoId: string }) | null;
          queue?: Array<Partial<QueueItem> & { videoId: string }>;
          volume?: number;
          muted?: boolean;
          repeat?: RepeatMode;
          shuffle?: boolean;
          autoDj?: Partial<AutoDjSettings>;
        };
        this.applyLaravelSync(p, Boolean(p.current));
        log.info("engine_laravel_snapshot_applied", {
          queueVersion: p.queueVersion,
          hasCurrent: Boolean(p.current),
          queueLen: p.queue?.length ?? 0,
        });
        return;
      }
      log.warn("engine_laravel_snapshot_unavailable_using_local");
    }

    // Restored current must resume — otherwise queue_add never auto-starts (current blocks it).
    if (this.current) {
      log.info("engine_resume_restored", { videoId: this.current.videoId });
      void this.resumeCurrent();
    } else if (this.queue.length) {
      void this.playNext(false);
    }
  }

  /** Load + play the current item without advancing the queue. */
  private async resumeCurrent(): Promise<void> {
    const cur = this.current;
    if (!cur || this.advancing) return;
    this.advancing = true;
    const t0 = Date.now();
    try {
      this.status = "loading";
      this.lastError = null;
      this.emitState();
      try {
        await this.player.loadVideo(cur.videoId);
      } catch (loadErr) {
        if (isBrowserClosedError(loadErr)) {
          await this.player.ensureAlive();
          await this.player.loadVideo(cur.videoId);
        } else {
          throw loadErr;
        }
      }
      await this.player.setVolume(this.volume);
      await this.player.setMuted(this.muted);
      await this.player.play();
      this.status = "playing";
      if (cur.durationSec) this.durationSec = cur.durationSec;
      log.timing("engine_resume", Date.now() - t0, { videoId: cur.videoId });
      this.emitState();
    } catch (err) {
      this.status = "error";
      this.lastError = isBrowserClosedError(err)
        ? "A lejátszó ablak bezáródott – újrapróbálás…"
        : String(err);
      log.error("engine_resume_failed", { error: this.lastError, videoId: cur.videoId });
      this.emitState();
      if (isBrowserClosedError(err)) {
        setTimeout(() => {
          void this.resumeCurrent();
        }, 800);
      }
    } finally {
      this.advancing = false;
    }
  }

  getState(): PlaybackState {
    return {
      status: this.status,
      current: this.current,
      queue: [...this.queue],
      history: [...this.history],
      positionSec: this.positionSec,
      durationSec: this.durationSec,
      volume: this.volume,
      muted: this.muted,
      repeat: this.repeat,
      shuffle: this.shuffle,
      autoDj: { ...this.autoDj },
      queueVersion: this.queueVersion,
      queueDurationSec: sumDurations(this.queue) + (this.current?.durationSec || 0),
      lastError: this.lastError,
      playerReady: this.player.isReady(),
      connection: this.player.isReady() ? "online" : "degraded",
      updatedAt: new Date().toISOString(),
    };
  }

  addToQueue(input: string, title?: string): QueueItem {
    return this.addTrack({ url: input, title, placement: "end" });
  }

  addTrack(input: AddTrackInput): QueueItem {
    const videoId = input.videoId || (input.url ? extractYoutubeId(input.url) : null);
    if (!videoId) throw new Error("invalid_youtube_url_or_id");

    const item: QueueItem = {
      id: uuid(),
      provider: input.provider || "youtube",
      videoId,
      title: titleFromRaw(input.title, videoId),
      artist: sanitizeText(input.artist) || null,
      channelTitle: input.channelTitle ?? null,
      durationSec: input.durationSec ?? null,
      thumbnailUrl: input.thumbnailUrl ?? null,
      addedAt: new Date().toISOString(),
      sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
      addedBy: input.addedBy ?? null,
    };

    const placement: QueuePlacement = input.placement || "end";
    if (placement === "next" || placement === "now") {
      this.queue.unshift(item);
    } else {
      this.queue.push(item);
    }
    this.bumpVersion();
    this.persist();
    log.info("queue_add", { id: item.id, videoId, placement, addedBy: item.addedBy });
    this.emitState();

    if (placement === "now") {
      void this.playNext(true);
    } else if (this.status === "idle" && this.current) {
      // Restored/stuck current blocked auto-start — resume so Party requests aren't silent.
      void this.resumeCurrent();
    } else if (
      !this.current &&
      (this.status === "idle" || this.status === "ended" || this.status === "error")
    ) {
      void this.playNext(false);
    } else if (this.status === "ended" || this.status === "error") {
      void this.playNext(false);
    }
    return item;
  }

  addTracks(inputs: AddTrackInput[], placement: QueuePlacement = "end"): QueueItem[] {
    const items: QueueItem[] = [];
    for (const input of inputs) {
      const videoId = input.videoId || (input.url ? extractYoutubeId(input.url) : null);
      if (!videoId) continue;
      items.push({
        id: uuid(),
        provider: input.provider || "youtube",
        videoId,
        title: input.title?.trim() || `YouTube ${videoId}`,
        artist: input.artist ?? null,
        channelTitle: input.channelTitle ?? null,
        durationSec: input.durationSec ?? null,
        thumbnailUrl: input.thumbnailUrl ?? null,
        addedAt: new Date().toISOString(),
        sourceUrl: `https://www.youtube.com/watch?v=${videoId}`,
        addedBy: input.addedBy ?? null,
      });
    }
    if (!items.length) return [];

    if (placement === "next" || placement === "now") this.queue.unshift(...items);
    else this.queue.push(...items);

    this.bumpVersion();
    this.persist();
    this.emitState();

    if (
      placement === "now" ||
      (!this.current && (this.status === "idle" || this.status === "ended" || this.status === "error"))
    ) {
      void this.playNext(placement === "now");
    }
    return items;
  }

  hasVideoInQueueOrCurrent(videoId: string): boolean {
    if (this.current?.videoId === videoId) return true;
    return this.queue.some((q) => q.videoId === videoId);
  }

  removeFromQueue(id: string): boolean {
    const before = this.queue.length;
    this.queue = this.queue.filter((q) => q.id !== id);
    if (this.queue.length === before) return false;
    this.bumpVersion();
    this.persist();
    this.emitState();
    return true;
  }

  clearQueue(): void {
    this.queue = [];
    this.bumpVersion();
    this.persist();
    this.emitState();
  }

  /**
   * Reorder queue by ordered ids. Returns false on version mismatch.
   */
  reorderQueue(orderedIds: string[], expectedVersion: number): { ok: true } | { ok: false; reason: "version_mismatch" | "invalid_ids" } {
    if (expectedVersion !== this.queueVersion) {
      return { ok: false, reason: "version_mismatch" };
    }
    if (orderedIds.length !== this.queue.length) {
      return { ok: false, reason: "invalid_ids" };
    }
    const map = new Map(this.queue.map((q) => [q.id, q]));
    const next: QueueItem[] = [];
    for (const id of orderedIds) {
      const item = map.get(id);
      if (!item) return { ok: false, reason: "invalid_ids" };
      next.push(item);
      map.delete(id);
    }
    if (map.size) return { ok: false, reason: "invalid_ids" };
    this.queue = next;
    this.bumpVersion();
    this.persist();
    this.emitState();
    return { ok: true };
  }

  async play(): Promise<void> {
    const t0 = Date.now();
    if (!this.current) {
      await this.playNext(false);
      return;
    }
    this.lastError = null;
    this.status = "loading";
    this.emitState();
    try {
      await this.player.play();
      this.status = "playing";
      log.timing("engine_play", Date.now() - t0);
      this.emitState();
    } catch (err) {
      this.status = "error";
      this.lastError = String(err);
      log.error("engine_play_failed", { error: this.lastError, ms: Date.now() - t0 });
      this.emitState();
      throw err;
    }
  }

  async pause(): Promise<void> {
    await this.player.pause();
    this.status = "paused";
    this.emitState();
  }

  async stop(): Promise<void> {
    await this.player.stop();
    this.status = "idle";
    this.positionSec = 0;
    this.emitState();
  }

  async next(): Promise<void> {
    if (isLaravelSot()) {
      await this.advanceViaLaravel("skipped");
      return;
    }
    await this.playNext(true);
  }

  /** Ask Laravel to advance SoT queue, then apply the returned snapshot. */
  async advanceViaLaravel(reason: "ended" | "skipped" | "failed"): Promise<void> {
    if (this.advancing) return;
    this.advancing = true;
    try {
      const state = await notifyAdvance(reason, this.current?.id ?? null);
      this.advancing = false;
      if (state) {
        this.laravelAdvanceRetries = 0;
        this.applyLaravelSync(
          {
            queueVersion: state.queueVersion as number | undefined,
            current: (state.current as (Partial<QueueItem> & { videoId: string }) | null) ?? null,
            queue: (state.queue as Array<Partial<QueueItem> & { videoId: string }>) || [],
            volume: state.volume as number | undefined,
            muted: state.muted as boolean | undefined,
            repeat: state.repeat as RepeatMode | undefined,
            shuffle: state.shuffle as boolean | undefined,
            autoDj: state.autoDj as Partial<AutoDjSettings> | undefined,
            forcePlay: true,
          },
          true
        );
        if (this.current) notifyPlayHistory(this.current, reason === "failed" ? "failed" : "played");
      } else if (allowLocalQueueFallback()) {
        await this.playNext(reason === "skipped");
      } else {
        // Production SoT: do not invent a local queue advance — bounded retry
        this.status = reason === "failed" ? "error" : "ended";
        this.lastError = "Várólista sync várakozik (Laravel átmenetileg nem érhető el)";
        this.emitState();
        this.laravelAdvanceRetries += 1;
        if (this.laravelAdvanceRetries <= 5) {
          const delay = 1500 * this.laravelAdvanceRetries;
          setTimeout(() => {
            void this.advanceViaLaravel(reason);
          }, delay);
        } else {
          log.error("laravel_advance_gave_up", { reason, itemId: this.current?.id });
        }
      }
    } finally {
      this.advancing = false;
    }
  }

  async previous(): Promise<void> {
    if (this.positionSec > 3 && this.current) {
      await this.seek(0);
      return;
    }
    const prev = this.history.pop();
    if (!prev) {
      if (this.current) await this.seek(0);
      return;
    }
    if (this.current) {
      this.queue.unshift(this.current);
    }
    this.current = null;
    this.bumpVersion();
    this.queue.unshift(prev);
    this.persist();
    this.emitState();
    await this.playNext(false);
  }

  setRepeat(mode: RepeatMode): void {
    this.repeat = mode;
    this.persist();
    this.emitState();
  }

  setShuffle(enabled: boolean): void {
    this.shuffle = enabled;
    this.persist();
    this.emitState();
  }

  setAutoDj(settings: Partial<AutoDjSettings>): void {
    this.autoDj = { ...this.autoDj, ...settings };
    this.persist();
    this.emitState();
  }

  /** Guest/manual requests always go to queue ahead of Auto-DJ refill. */
  private refillFromAutoDj(): void {
    if (!this.autoDj.enabled || this.autoDj.source === "none") return;
    if (this.queue.length > 0) return;
    if (this.autoDj.source === "history" && this.history.length) {
      const pool = this.history.slice(0, 30).map((h) => ({ ...h, id: uuid(), addedBy: "Auto-DJ" }));
      if (this.autoDj.shuffle) {
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
      }
      this.queue.push(...pool.slice(0, 10));
      this.bumpVersion();
      log.info("auto_dj_refill", { count: Math.min(10, pool.length) });
    }
  }

  async setVolume(volume: number): Promise<void> {
    this.volume = Math.max(0, Math.min(100, Math.round(volume)));
    await this.player.setVolume(this.volume);
    this.persist();
    this.emitState();
  }

  async setMuted(muted: boolean): Promise<void> {
    this.muted = muted;
    await this.player.setMuted(muted);
    this.persist();
    this.emitState();
  }

  async seek(seconds: number): Promise<void> {
    await this.player.seekTo(Math.max(0, seconds));
    this.positionSec = seconds;
    this.emitState();
  }

  async shutdown(): Promise<void> {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.persist();
    await this.player.close();
  }

  private bumpVersion(): void {
    this.queueVersion += 1;
  }

  private pickNextFromQueue(): QueueItem | null {
    if (!this.queue.length) return null;
    if (this.shuffle) {
      const idx = Math.floor(Math.random() * this.queue.length);
      const [item] = this.queue.splice(idx, 1);
      return item;
    }
    return this.queue.shift() ?? null;
  }

  private async playNext(skipCurrent: boolean): Promise<void> {
    if (this.advancing) return;
    this.advancing = true;
    const t0 = Date.now();
    try {
      if (this.repeat === "one" && this.current && !skipCurrent) {
        // re-play same track
      } else if (this.current) {
        this.history.unshift(this.current);
        this.history = this.history.slice(0, 50);
      }

      let next: QueueItem | null = null;
      if (this.repeat === "one" && this.current && !skipCurrent) {
        next = this.current;
      } else {
        next = this.pickNextFromQueue();
        if (!next && this.repeat === "all" && this.history.length) {
          const replay = [...this.history].reverse();
          this.history = [];
          this.queue.push(...replay);
          next = this.pickNextFromQueue();
        }
        if (!next) {
          this.refillFromAutoDj();
          next = this.pickNextFromQueue();
        }
        this.current = next;
      }

      this.persist();

      if (!next) {
        this.current = null;
        this.status = "idle";
        this.positionSec = 0;
        this.durationSec = 0;
        this.emitState();
        return;
      }

      this.status = "loading";
      this.lastError = null;
      this.emitState();

      try {
        await this.player.loadVideo(next.videoId);
      } catch (loadErr) {
        // Host window was closed — reopen and retry the same track once.
        if (isBrowserClosedError(loadErr)) {
          log.warn("browser_recover_retry", { videoId: next.videoId });
          await this.player.ensureAlive();
          await this.player.loadVideo(next.videoId);
        } else {
          throw loadErr;
        }
      }
      await this.player.setVolume(this.volume);
      await this.player.setMuted(this.muted);
      await this.player.play();
      this.status = "playing";
      if (next.durationSec) this.durationSec = next.durationSec;
      log.timing("engine_track_start", Date.now() - t0, { videoId: next.videoId });
      metrics.recordTrackStart(Date.now() - t0, true);
      notifyPlayHistory(next, "played");
      this.emitState();
    } catch (err) {
      this.status = "error";
      this.lastError = isBrowserClosedError(err)
        ? "A lejátszó ablak bezáródott – újrapróbálás…"
        : String(err);
      metrics.recordTrackStart(Date.now() - t0, false);
      log.error("engine_track_failed", {
        error: this.lastError,
        videoId: this.current?.videoId,
        ms: Date.now() - t0,
      });
      this.emitState();
      // Browser loss: keep current, reopen, retry. Real YT errors: skip ahead.
      if (isBrowserClosedError(err)) {
        setTimeout(() => {
          void (async () => {
            const cur = this.current;
            if (!cur || this.advancing) return;
            try {
              await this.player.ensureAlive();
              await this.player.loadVideo(cur.videoId);
              await this.player.setVolume(this.volume);
              await this.player.setMuted(this.muted);
              await this.player.play();
              this.status = "playing";
              this.lastError = null;
              this.emitState();
              log.info("browser_recover_ok", { videoId: cur.videoId });
            } catch (e) {
              log.error("browser_recover_failed", { error: String(e) });
              this.lastError = "A lejátszó ablak újraindítása nem sikerült – indíts újra egy számot";
              this.emitState();
            }
          })();
        }, 800);
      } else {
        setTimeout(() => {
          void this.playNext(true);
        }, 1500);
      }
    } finally {
      this.advancing = false;
    }
  }

  private recoveringBrowser = false;

  private async poll(): Promise<void> {
    if (!this.player.isReady()) {
      if (this.recoveringBrowser || this.advancing) return;
      this.recoveringBrowser = true;
      try {
        log.warn("poll_browser_dead_reopen");
        await this.player.ensureAlive();
        await this.player.setVolume(this.volume);
        await this.player.setMuted(this.muted);
        if (this.current) {
          await this.player.loadVideo(this.current.videoId);
          await this.player.play();
          this.status = "playing";
          this.lastError = null;
          this.emitState();
        } else if (this.queue.length) {
          void this.playNext(false);
        }
      } catch (err) {
        log.error("poll_browser_reopen_failed", { error: String(err) });
        this.lastError = "A lejátszó ablak újraindítása folyamatban / sikertelen";
        this.emitState();
      } finally {
        this.recoveringBrowser = false;
      }
      return;
    }
    try {
      const snap = await this.player.getSnapshot();
      this.positionSec = snap.positionSec;
      this.durationSec = snap.durationSec || this.durationSec;
      // Only auto-skip on hard YouTube embed failures — not stale errors / browser blips.
      const fatalYt =
        snap.errorCode === 100 ||
        snap.errorCode === 101 ||
        snap.errorCode === 150 ||
        snap.errorCode === 153;
      if (snap.error && fatalYt) {
        this.lastError = snap.error;
        if (this.lastLoggedError !== snap.error) {
          this.lastLoggedError = snap.error;
          log.error("yt_player_error", {
            error: snap.error,
            errorCode: snap.errorCode,
            videoId: snap.videoId,
          });
        }
        if (
          this.current &&
          !this.advancing &&
          this.status !== "error" &&
          (this.status === "playing" || this.status === "loading" || this.status === "buffering") &&
          (snap.positionSec || 0) < 1
        ) {
          this.status = "error";
          this.emitState();
          setTimeout(() => {
            void this.playNext(true);
          }, 1200);
          return;
        }
      } else if (!snap.error && this.lastLoggedError) {
        this.lastLoggedError = null;
      }

      if (
        this.current &&
        snap.title &&
        snap.title !== "Unknown" &&
        (this.current.title.startsWith("YouTube ") || this.current.title.includes("\uFFFD"))
      ) {
        const fixed = sanitizeText(snap.title) || snap.title;
        if (fixed && fixed !== this.current.title) {
          this.current = { ...this.current, title: fixed };
          this.persist();
        }
      }

      if (snap.status === "ended" && (this.status === "playing" || this.status === "buffering")) {
        log.info("track_ended", { videoId: this.current?.videoId });
        this.status = "ended";
        this.emitState();
        if (isLaravelSot()) {
          await this.advanceViaLaravel("ended");
        } else {
          await this.playNext(false);
        }
        return;
      }

      if (snap.status === "playing" || snap.status === "paused" || snap.status === "buffering") {
        this.status = snap.status;
      }

      this.emit("tick", this.getState());
    } catch (err) {
      log.warn("poll_failed", { error: String(err) });
    }
  }

  private persist(): void {
    saveSnapshot(this.persistPath, {
      queue: this.queue,
      history: this.history,
      volume: this.volume,
      muted: this.muted,
      repeat: this.repeat,
      shuffle: this.shuffle,
      autoDj: this.autoDj,
      queueVersion: this.queueVersion,
      currentId: this.current?.id ?? null,
      current: this.current,
    });
  }

  private emitState(): void {
    this.emit("state", this.getState());
  }
}
