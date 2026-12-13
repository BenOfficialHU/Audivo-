import { EventEmitter } from "events";
import fs from "fs";
import path from "path";
import { v4 as uuid } from "uuid";
import QRCode from "qrcode";
import type { PlaybackEngine } from "../engine";
import { log } from "../logger";
import type { AddTrackInput } from "../types";
import { TokenStore } from "./tokens";
import type {
  PartyGuest,
  PartyPendingRequest,
  PartyPublicState,
  PartySession,
  PartySettings,
} from "./types";

const HOST_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const GUEST_TTL_MS = 12 * 60 * 60 * 1000;

function makeCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 6; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
}

export class PartyManager extends EventEmitter {
  private session: PartySession | null = null;
  readonly tokens = new TokenStore();
  private persistPath: string;
  private baseUrl: string;
  private engine: PlaybackEngine;
  /** Cap concurrent parties (0 = create disabled). Engine currently holds one session. */
  private maxConcurrent = Math.max(0, Number(process.env.PARTY_MAX_CONCURRENT || 1));

  constructor(engine: PlaybackEngine, dataDir: string, baseUrl: string) {
    super();
    this.engine = engine;
    this.persistPath = path.join(dataDir, "party-state.json");
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.load();
  }

  setMaxConcurrent(n: number): void {
    this.maxConcurrent = Math.max(0, Math.min(20, Math.floor(n)));
    log.info("party_max_concurrent", { max: this.maxConcurrent });
  }

  getMaxConcurrent(): number {
    return this.maxConcurrent;
  }

  setBaseUrl(url: string): void {
    this.baseUrl = url.replace(/\/$/, "");
    this.persist();
    this.emitChange();
  }

  getBaseUrl(): string {
    return this.baseUrl;
  }

  getSession(): PartySession | null {
    return this.session && !this.session.closedAt ? this.session : this.session;
  }

  getActive(): PartySession | null {
    if (!this.session || this.session.closedAt) return null;
    return this.session;
  }

  publicState(): PartyPublicState | null {
    const s = this.getActive();
    if (!s) return null;
    return {
      code: s.code,
      name: s.settings.name,
      description: s.settings.description,
      guestCount: s.guests.filter((g) => !g.banned).length,
      maxGuests: s.settings.maxGuests,
      votingEnabled: s.settings.votingEnabled,
      approvalMode: s.settings.approvalMode,
      requestsPaused: s.settings.requestsPaused,
      closed: false,
      pendingCount: s.pending.length,
      inviteUrl: `${this.baseUrl}${s.invitePath}`,
      guests: s.guests.filter((g) => !g.banned).map((g) => ({ id: g.id, displayName: g.displayName })),
      pending: [...s.pending],
    };
  }

  create(settings: Partial<PartySettings> & { name: string }): { session: PartySession; hostToken: string } {
    if (this.maxConcurrent <= 0) {
      throw new Error("party_disabled");
    }
    const activeCount = this.getActive() ? 1 : 0;
    if (activeCount >= this.maxConcurrent) {
      throw new Error("party_limit_reached");
    }
    if (this.getActive()) {
      throw new Error("party_already_active");
    }
    const code = makeCode();
    const host = this.tokens.create({ role: "host", partyCode: code, ttlMs: HOST_TTL_MS });
    const full: PartySettings = {
      name: settings.name.trim() || "Party",
      description: (settings.description || "").trim(),
      pin: settings.pin?.trim() || null,
      maxGuests: Math.max(1, Math.min(200, settings.maxGuests ?? 40)),
      maxRequestsPerGuest: Math.max(1, Math.min(50, settings.maxRequestsPerGuest ?? 5)),
      votingEnabled: Boolean(settings.votingEnabled),
      approvalMode: settings.approvalMode === "manual" ? "manual" : "auto",
      maxTrackDurationSec: settings.maxTrackDurationSec ?? null,
      allowDuplicates: settings.allowDuplicates !== false,
      requestsPaused: false,
    };
    this.session = {
      code,
      hostToken: host.token,
      settings: full,
      guests: [],
      pending: [],
      createdAt: new Date().toISOString(),
      closedAt: null,
      invitePath: `/party/${code}`,
    };
    this.persist();
    this.emitChange();
    log.info("party_created", { code });
    return { session: this.session, hostToken: host.token };
  }

  updateSettings(patch: Partial<PartySettings>): PartySession {
    const s = this.requireActive();
    s.settings = {
      ...s.settings,
      ...patch,
      name: patch.name?.trim() || s.settings.name,
      description: patch.description !== undefined ? String(patch.description).trim() : s.settings.description,
      pin: patch.pin !== undefined ? patch.pin?.trim() || null : s.settings.pin,
    };
    this.persist();
    this.emitChange();
    return s;
  }

  close(): void {
    if (!this.session) return;
    this.session.closedAt = new Date().toISOString();
    this.tokens.revokeParty(this.session.code);
    this.persist();
    this.emitChange();
    log.info("party_closed", { code: this.session.code });
  }

  join(opts: { code: string; displayName: string; pin?: string }): { guest: PartyGuest; guestToken: string } {
    const s = this.requireActive();
    if (opts.code.toUpperCase() !== s.code) throw new Error("party_not_found");
    if (s.settings.pin && s.settings.pin !== (opts.pin || "")) throw new Error("invalid_pin");
    const activeGuests = s.guests.filter((g) => !g.banned);
    if (activeGuests.length >= s.settings.maxGuests) throw new Error("party_full");

    const name = opts.displayName.trim().slice(0, 32);
    if (name.length < 1) throw new Error("display_name_required");

    const guestId = uuid();
    const tok = this.tokens.create({
      role: "guest",
      partyCode: s.code,
      guestId,
      ttlMs: GUEST_TTL_MS,
    });
    const guest: PartyGuest = {
      id: guestId,
      displayName: name,
      joinedAt: new Date().toISOString(),
      requestCount: 0,
      banned: false,
      tokenId: tok.token,
    };
    s.guests.push(guest);
    this.persist();
    this.emitChange();
    return { guest, guestToken: tok.token };
  }

  kick(guestId: string): void {
    const s = this.requireActive();
    const g = s.guests.find((x) => x.id === guestId);
    if (!g) return;
    g.banned = true;
    this.tokens.revoke(g.tokenId);
    this.persist();
    this.emitChange();
  }

  ban(guestId: string): void {
    this.kick(guestId);
  }

  setRequestsPaused(paused: boolean): void {
    const s = this.requireActive();
    s.settings.requestsPaused = paused;
    this.persist();
    this.emitChange();
  }

  async requestTrack(
    guestId: string,
    track: AddTrackInput & { videoId: string }
  ): Promise<{ queued: boolean; pending: boolean; itemId?: string }> {
    const s = this.requireActive();
    const guest = s.guests.find((g) => g.id === guestId && !g.banned);
    if (!guest) throw new Error("guest_not_found");
    if (s.settings.requestsPaused) throw new Error("requests_paused");
    if (guest.requestCount >= s.settings.maxRequestsPerGuest) throw new Error("guest_request_limit");

    if (
      s.settings.maxTrackDurationSec &&
      track.durationSec &&
      track.durationSec > s.settings.maxTrackDurationSec
    ) {
      throw new Error("track_too_long");
    }

    if (!s.settings.allowDuplicates && this.engine.hasVideoInQueueOrCurrent(track.videoId)) {
      throw new Error("duplicate_track");
    }

    guest.requestCount += 1;

    if (s.settings.approvalMode === "manual") {
      const pending: PartyPendingRequest = {
        id: uuid(),
        guestId: guest.id,
        guestName: guest.displayName,
        videoId: track.videoId,
        title: track.title || track.videoId,
        artist: track.artist ?? null,
        channelTitle: track.channelTitle ?? null,
        durationSec: track.durationSec ?? null,
        thumbnailUrl: track.thumbnailUrl ?? null,
        createdAt: new Date().toISOString(),
        votes: [],
      };
      s.pending.push(pending);
      this.persist();
      this.emitChange();
      return { queued: false, pending: true, itemId: pending.id };
    }

    const item = this.engine.addTrack({
      ...track,
      placement: "end",
      addedBy: guest.displayName,
    });
    this.persist();
    this.emitChange();
    return { queued: true, pending: false, itemId: item.id };
  }

  approvePending(pendingId: string): void {
    const s = this.requireActive();
    const idx = s.pending.findIndex((p) => p.id === pendingId);
    if (idx < 0) throw new Error("pending_not_found");
    const [p] = s.pending.splice(idx, 1);
    this.engine.addTrack({
      videoId: p.videoId,
      title: p.title,
      artist: p.artist,
      channelTitle: p.channelTitle,
      durationSec: p.durationSec,
      thumbnailUrl: p.thumbnailUrl,
      placement: "end",
      addedBy: p.guestName,
    });
    this.persist();
    this.emitChange();
  }

  rejectPending(pendingId: string): void {
    const s = this.requireActive();
    s.pending = s.pending.filter((p) => p.id !== pendingId);
    this.persist();
    this.emitChange();
  }

  vote(guestId: string, pendingId: string): void {
    const s = this.requireActive();
    if (!s.settings.votingEnabled) throw new Error("voting_disabled");
    const p = s.pending.find((x) => x.id === pendingId);
    if (!p) throw new Error("pending_not_found");
    if (!p.votes.includes(guestId)) p.votes.push(guestId);
    this.persist();
    this.emitChange();
  }

  async qrDataUrl(): Promise<string | null> {
    const s = this.getActive();
    if (!s) return null;
    const url = `${this.baseUrl}${s.invitePath}`;
    return QRCode.toDataURL(url, { margin: 1, width: 512, errorCorrectionLevel: "M" });
  }

  private requireActive(): PartySession {
    const s = this.getActive();
    if (!s) throw new Error("no_active_party");
    return s;
  }

  private emitChange(): void {
    this.emit("change", this.publicState());
  }

  private persist(): void {
    try {
      const dir = path.dirname(this.persistPath);
      fs.mkdirSync(dir, { recursive: true });
      const tmp = `${this.persistPath}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify({ session: this.session, baseUrl: this.baseUrl }, null, 2));
      fs.renameSync(tmp, this.persistPath);
    } catch (err) {
      log.error("party_persist_failed", { error: String(err) });
    }
  }

  private load(): void {
    try {
      if (!fs.existsSync(this.persistPath)) return;
      const raw = JSON.parse(fs.readFileSync(this.persistPath, "utf8")) as {
        session?: PartySession;
        baseUrl?: string;
      };
      // Keep constructor baseUrl (resolved LAN / prod). Only restore a non-loopback saved URL.
      if (raw.baseUrl) {
        const saved = raw.baseUrl.replace(/\/$/, "");
        const loopback = /localhost|127\.0\.0\.1|::1/i.test(saved);
        if (!loopback) this.baseUrl = saved;
        else {
          log.info("party_ignore_loopback_base", { saved, using: this.baseUrl });
          this.persist();
        }
      }
      if (raw.session) {
        this.session = raw.session;
        if (!raw.session.closedAt) {
          this.tokens.restoreHost(raw.session.hostToken, raw.session.code, HOST_TTL_MS);
        }
      }
    } catch (err) {
      log.warn("party_load_failed", { error: String(err) });
    }
  }
}
