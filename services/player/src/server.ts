import { execSync } from "child_process";
import express from "express";
import http from "http";
import path from "path";
import { Server as SocketServer } from "socket.io";
import { PlaybackEngine } from "./engine";
import { log } from "./logger";
import { PartyManager } from "./party/manager";
import { permissionsFor } from "./party/permissions";
import type { CatalogSearchService } from "./providers/catalog-search";
import { ProviderError } from "./providers/types";
import { isLaravelSot } from "./laravel-bridge";
import { metrics } from "./metrics";
import { createRateLimiter } from "./rate-limit";
import type { AddTrackInput, PlaybackState, QueuePlacement, RepeatMode } from "./types";
import type { PartyPublicState } from "./party/types";

function bearer(req: express.Request): string | null {
  const h = req.headers.authorization;
  if (h?.startsWith("Bearer ")) return h.slice(7).trim();
  const q = req.query.token;
  if (typeof q === "string" && q) return q;
  return null;
}

export function createServer(
  engine: PlaybackEngine,
  publicDir: string,
  search: CatalogSearchService,
  party: PartyManager
) {
  const app = express();
  const server = http.createServer(app);
  const io = new SocketServer(server, {
    cors: { origin: true },
  });

  const searchLimit = createRateLimiter({ windowMs: 60_000, max: 30 });
  const requestLimit = createRateLimiter({ windowMs: 60_000, max: 40 });
  /** Mirrored from Laravel when Party SoT is Laravel. */
  let laravelParty: PartyPublicState | null = null;

  const requireInternal = (req: express.Request, res: express.Response): boolean => {
    const expected = (process.env.BN_INTERNAL_TOKEN || "").trim();
    // When Laravel SoT is on, an empty token is a misconfig — reject all internal/control calls.
    if (!expected) {
      if (isLaravelSot()) {
        res.status(503).json({ error: "internal_token_required", message: "BN_INTERNAL_TOKEN hiányzik." });
        return false;
      }
      return true;
    }
    const got = String(req.headers["x-bn-internal-token"] || "");
    if (got !== expected) {
      res.status(403).json({ error: "forbidden" });
      return false;
    }
    return true;
  };

  app.use(express.json({ limit: "256kb" }));
  // Allow Laravel UI (different origin/port) to call Party/search APIs from embedded host scripts.
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-BN-Internal-Token");
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,DELETE,OPTIONS");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });
  app.use(express.static(publicDir));

  app.get("/health", (_req, res) => {
    const state = engine.getState();
    const st = search.status();
    res.status(state.playerReady ? 200 : 503).json({
      status: state.playerReady ? "ok" : "degraded",
      playerReady: state.playerReady,
      playback: state.status,
      searchConfigured: search.hasApiKey(),
      spotifyConfigured: Boolean(st.spotifyConfigured),
      partyActive: Boolean(party.getActive() || laravelParty),
      partyMaxConcurrent: party.getMaxConcurrent(),
      laravelQueueSot: isLaravelSot(),
    });
  });

  /** Laravel admin push: party max, preferred provider, Spotify search credentials. */
  app.post("/api/runtime-config", (req, res) => {
    if (!requireInternal(req, res)) return;
    const body = req.body as {
      partyMaxConcurrent?: number;
      preferredProvider?: string;
      spotifyClientId?: string | null;
      spotifyClientSecret?: string | null;
      youtubeApiKey?: string | null;
    };
    if (typeof body.partyMaxConcurrent === "number") {
      party.setMaxConcurrent(body.partyMaxConcurrent);
    }
    if (body.preferredProvider === "youtube" || body.preferredProvider === "spotify") {
      search.setPreferredProvider(body.preferredProvider);
    }
    if (body.spotifyClientId !== undefined || body.spotifyClientSecret !== undefined) {
      search.spotify.configure(body.spotifyClientId, body.spotifyClientSecret);
    }
    if (body.youtubeApiKey !== undefined) {
      search.youtube.configure(body.youtubeApiKey);
    }
    res.json({
      ok: true,
      partyMaxConcurrent: party.getMaxConcurrent(),
      preferredProvider: search.preferredProvider,
      spotifyConfigured: search.spotify.hasCredentials(),
      searchConfigured: search.hasApiKey(),
    });
  });

  app.get("/api/audio/devices", (_req, res) => {
    const alsaDevice = process.env.ALSA_DEVICE || "";
    const devices: Array<{ id: string; name: string; hint?: string }> = [];
    try {
      const out = execSync("aplay -l", { encoding: "utf8", timeout: 4000 });
      // card 0: PCH [HDA Intel PCH], device 0: ALC892 Analog [ALC892 Analog]
      const cardRe = /card\s+(\d+):\s+(\S+)\s+\[([^\]]+)\],\s+device\s+(\d+):\s+([^\[]+)/g;
      let m: RegExpExecArray | null;
      while ((m = cardRe.exec(out))) {
        const id = `plughw:CARD=${m[2]},DEV=${m[4]}`;
        devices.push({
          id,
          name: `${m[3]} · ${m[5].trim()}`,
          hint: `card ${m[1]} device ${m[4]}`,
        });
      }
      if (alsaDevice && !devices.some((d) => d.id === alsaDevice)) {
        devices.unshift({ id: alsaDevice, name: `Beállított: ${alsaDevice}`, hint: "env" });
      }
      if (!devices.length && alsaDevice) {
        devices.push({ id: alsaDevice, name: alsaDevice, hint: "env" });
      }
      res.json({ reachable: true, alsaDevice, devices, raw: out.slice(0, 2000) });
    } catch (err) {
      res.json({
        reachable: true,
        alsaDevice,
        devices: alsaDevice ? [{ id: alsaDevice, name: alsaDevice, hint: "env" }] : [],
        error: String(err),
      });
    }
  });

  /** Laravel → player: authoritative queue/current snapshot. */
  app.post("/api/sync/playback", (req, res) => {
    if (!requireInternal(req, res)) return;
    const body = req.body as {
      queueVersion?: number;
      current?: Parameters<typeof engine.applyLaravelSync>[0]["current"];
      queue?: Parameters<typeof engine.applyLaravelSync>[0]["queue"];
      volume?: number;
      muted?: boolean;
      repeat?: RepeatMode;
      shuffle?: boolean;
      autoDj?: Parameters<typeof engine.applyLaravelSync>[0]["autoDj"];
      forcePlay?: boolean;
    };
    engine.applyLaravelSync(body, Boolean(body.forcePlay));
    const state = engine.getState();
    io.emit("state", state);
    res.json({ ok: true, state });
  });

  /** Laravel → player: party public state for Socket.IO clients. */
  app.post("/api/sync/party", (req, res) => {
    if (!requireInternal(req, res)) return;
    const body = req.body as { party?: PartyPublicState | null; partyActive?: boolean };
    laravelParty = body.party ?? null;
    io.emit("party", laravelParty);
    res.json({ ok: true, partyActive: Boolean(laravelParty) });
  });

  app.get("/api/playlist/:id/tracks", async (req, res) => {
    try {
      const tracks = await search.getPlaylistTracks(String(req.params.id), 50);
      res.json({ tracks });
    } catch (err) {
      sendProviderError(res, err);
    }
  });

  app.get("/api/state", (_req, res) => {
    res.json(engine.getState());
  });

  app.get("/api/metrics", (_req, res) => {
    res.json(metrics.snapshot());
  });

  app.get("/api/search/status", (req, res) => {
    const token = party.tokens.resolve(bearer(req));
    const partyActive = Boolean(party.getActive() || laravelParty);
    res.json({
      ...search.status(),
      partyActive,
      permissions: permissionsFor(token, { partyActive }),
      laravelQueueSot: isLaravelSot(),
    });
  });

  app.get("/api/search", searchLimit, async (req, res) => {
    const t0 = Date.now();
    try {
      const q = String(req.query.q || "");
      const pageToken = req.query.pageToken ? String(req.query.pageToken) : null;
      const typeRaw = String(req.query.type || "all");
      const type = typeRaw === "video" || typeRaw === "playlist" ? typeRaw : "all";
      const musicCategory = String(req.query.musicCategory || "") === "1";
      const maxResults = req.query.maxResults ? Number(req.query.maxResults) : 12;
      const page = await search.search({ query: q, pageToken, type, musicCategory, maxResults });
      metrics.recordSearch(Date.now() - t0, true);
      res.json(page);
    } catch (err) {
      metrics.recordSearch(Date.now() - t0, false);
      sendProviderError(res, err);
    }
  });

  app.post("/api/queue", requestLimit, async (req, res) => {
    try {
      if (isLaravelSot()) {
        res.status(409).json({
          error: "queue_owned_by_laravel",
          message: "A várólista forrása a Laravel backend — használd a /player-api/queue végpontot.",
        });
        return;
      }
      const token = party.tokens.resolve(bearer(req));
      const partyActive = Boolean(party.getActive());
      const perms = permissionsFor(token, { partyActive });
      const body = req.body as AddTrackInput;
      if (body.provider === "spotify" || (body.spotifyTrackId && !body.videoId)) {
        res.status(501).json({
          error: "spotify_connect_pending",
          message: "Spotify lejátszás Connect után lesz elérhető. Válassz YouTube találatot, ha van.",
        });
        return;
      }
      let placement = body.placement || "end";

      if (token?.role === "guest") {
        if (placement !== "end") {
          res.status(403).json({
            error: "play_now_forbidden",
            message: "Party vendégként csak a várólista végére kérhetsz.",
          });
          return;
        }
        if (!token.guestId) {
          res.status(403).json({ error: "guest_invalid" });
          return;
        }
        if (!body.videoId && body.url) {
          res.status(400).json({ error: "guest_requires_videoId_from_search" });
          return;
        }
        const videoId = body.videoId;
        if (!videoId) {
          res.status(400).json({ error: "videoId_required" });
          return;
        }
        const result = await party.requestTrack(token.guestId, { ...body, videoId });
        res.status(201).json({ ...result, state: engine.getState(), party: party.publicState() });
        return;
      }

      // Active Party + non-host (e.g. logged-in household "Pista"): queue end only
      if (partyActive && token?.role !== "host" && (placement === "now" || placement === "next")) {
        if (!perms.canAddToQueue) {
          res.status(403).json({ error: "queue_add_forbidden" });
          return;
        }
        placement = "end";
        const item = engine.addTrack({
          ...body,
          placement: "end",
          addedBy: body.addedBy ?? "Háztartás",
        });
        res.status(201).json({
          item,
          state: engine.getState(),
          forcedPlacement: "end",
          error: "party_active_queue_end_only",
          message: "Party aktív: a szám a várólista végére került (a Most szól a házigazdáé).",
        });
        return;
      }

      if (placement === "now" && !perms.canPlayNow) {
        res.status(403).json({
          error: "play_now_forbidden",
          message: "Nincs jogosultságod a Most szól átvételére.",
        });
        return;
      }
      if (placement === "next" && !perms.canPlayNext) {
        res.status(403).json({ error: "play_next_forbidden" });
        return;
      }
      if (!perms.canAddToQueue) {
        res.status(403).json({ error: "queue_add_forbidden" });
        return;
      }

      const item = engine.addTrack({
        ...body,
        placement,
        addedBy: body.addedBy ?? (token?.role === "host" ? "Házigazda" : body.addedBy),
      });
      res.status(201).json({ item, state: engine.getState() });
    } catch (err) {
      const msg = String(err instanceof Error ? err.message : err);
      const map: Record<string, number> = {
        requests_paused: 403,
        guest_request_limit: 429,
        track_too_long: 400,
        duplicate_track: 409,
        guest_not_found: 403,
        no_active_party: 400,
      };
      res.status(map[msg] || 400).json({ error: msg });
    }
  });

  app.post("/api/queue/playlist", requestLimit, async (req, res) => {
    if (rejectQueueMutation(req, res)) return;
    try {
      const token = party.tokens.resolve(bearer(req));
      const partyActive = Boolean(party.getActive());
      const perms = permissionsFor(token, { partyActive });
      if (token?.role === "guest" || !perms.canAddToQueue) {
        res.status(403).json({ error: "queue_add_forbidden" });
        return;
      }
      const { playlistId, placement } = req.body as { playlistId?: string; placement?: QueuePlacement };
      if (!playlistId) {
        res.status(400).json({ error: "playlistId_required" });
        return;
      }
      let place: QueuePlacement = placement || "end";
      if (partyActive && token?.role !== "host" && (place === "now" || place === "next")) {
        place = "end";
      }
      if (place === "now" && !perms.canPlayNow) {
        res.status(403).json({
          error: "party_active_queue_end_only",
          message: "Party aktív: lista csak a várólista végére tehető.",
        });
        return;
      }
      const tracks = await search.getPlaylistTracks(playlistId, 50);
      const items = engine.addTracks(
        tracks.map((t) => ({
          videoId: t.providerTrackId,
          title: t.title,
          artist: t.artist,
          channelTitle: t.channelTitle,
          durationSec: t.durationSec,
          thumbnailUrl: t.thumbnailUrl,
          provider: t.provider,
          addedBy: "Házigazda",
        })),
        place
      );
      res.status(201).json({ added: items.length, items, state: engine.getState() });
    } catch (err) {
      sendProviderError(res, err);
    }
  });

  app.patch("/api/queue/reorder", (req, res) => {
    if (rejectQueueMutation(req, res)) return;
    const token = party.tokens.resolve(bearer(req));
    const partyActive = Boolean(party.getActive());
    const perms = permissionsFor(token, { partyActive });
    if (token?.role === "guest" || !perms.canRemoveOthers) {
      res.status(403).json({ error: "forbidden" });
      return;
    }
    const { orderedIds, expectedVersion } = req.body as {
      orderedIds?: string[];
      expectedVersion?: number;
    };
    if (!Array.isArray(orderedIds) || typeof expectedVersion !== "number") {
      res.status(400).json({ error: "invalid_body" });
      return;
    }
    const result = engine.reorderQueue(orderedIds, expectedVersion);
    if (!result.ok) {
      res.status(409).json({ error: result.reason, state: engine.getState() });
      return;
    }
    res.json({ ok: true, state: engine.getState() });
  });

  app.delete("/api/queue/:id", (req, res) => {
    if (rejectQueueMutation(req, res)) return;
    const token = party.tokens.resolve(bearer(req));
    const partyActive = Boolean(party.getActive());
    const perms = permissionsFor(token, { partyActive });
    if (token?.role === "guest" || (partyActive && token?.role !== "host" && !perms.canRemoveOthers)) {
      res.status(403).json({
        error: "forbidden",
        message: "Party alatt csak a házigazda törölhet a listáról.",
      });
      return;
    }
    const ok = engine.removeFromQueue(req.params.id);
    res.status(ok ? 200 : 404).json({ ok, state: engine.getState() });
  });

  app.post("/api/queue/clear", (req, res) => {
    if (rejectQueueMutation(req, res)) return;
    const token = party.tokens.resolve(bearer(req));
    const partyActive = Boolean(party.getActive());
    const perms = permissionsFor(token, { partyActive });
    if (token?.role === "guest" || (partyActive && token?.role !== "host" && !perms.canRemoveOthers)) {
      res.status(403).json({
        error: "forbidden",
        message: "Party alatt csak a házigazda ürítheti a listát.",
      });
      return;
    }
    engine.clearQueue();
    res.json({ ok: true, state: engine.getState() });
  });

  const requireControl = (
    req: express.Request,
    res: express.Response,
    _kind: "playback" | "volume" | "skip"
  ): boolean => {
    // When Laravel owns queue/party, controls are only accepted via internal token
    // (Laravel already enforced session/host ACL). Direct browser calls are rejected.
    if (isLaravelSot()) {
      if (!requireInternal(req, res)) return false;
      return true;
    }
    const token = party.tokens.resolve(bearer(req));
    const partyActive = Boolean(party.getActive() || laravelParty);
    const perms = permissionsFor(token, { partyActive });
    if (token?.role === "guest") {
      res.status(403).json({ error: "guest_control_forbidden" });
      return false;
    }
    if (partyActive && token?.role !== "host") {
      res.status(403).json({
        error: "party_host_control_only",
        message: "Party alatt a lejátszást a házigazda vezérli.",
      });
      return false;
    }
    if (_kind === "volume" && !perms.canControlVolume) {
      res.status(403).json({ error: "forbidden" });
      return false;
    }
    if (_kind === "skip" && !perms.canSkip) {
      res.status(403).json({ error: "forbidden" });
      return false;
    }
    if (_kind === "playback" && !perms.canControlPlayback) {
      res.status(403).json({ error: "forbidden" });
      return false;
    }
    return true;
  };

  const rejectPartyMutation = (_req: express.Request, res: express.Response): boolean => {
    if (!isLaravelSot()) return false;
    res.status(410).json({
      error: "party_owned_by_laravel",
      message: "A Party a Laravel backenden él. Használd az /api/party végpontokat az APP_URL-en.",
    });
    return true;
  };

  const rejectQueueMutation = (_req: express.Request, res: express.Response): boolean => {
    if (!isLaravelSot()) return false;
    res.status(409).json({
      error: "queue_owned_by_laravel",
      message: "A várólista forrása a Laravel backend — használd a /player-api/queue végpontot.",
    });
    return true;
  };

  app.post("/api/control/play", async (req, res) => {
    if (!requireControl(req, res, "playback")) return;
    try {
      await engine.play();
      res.json({ state: engine.getState() });
    } catch (err) {
      res.status(500).json({ error: String(err), state: engine.getState() });
    }
  });

  app.post("/api/control/pause", async (req, res) => {
    if (!requireControl(req, res, "playback")) return;
    try {
      await engine.pause();
      res.json({ state: engine.getState() });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/control/stop", async (req, res) => {
    if (!requireControl(req, res, "playback")) return;
    try {
      await engine.stop();
      res.json({ state: engine.getState() });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/control/next", async (req, res) => {
    if (!requireControl(req, res, "skip")) return;
    try {
      await engine.next();
      res.json({ state: engine.getState() });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/control/previous", async (req, res) => {
    if (!requireControl(req, res, "skip")) return;
    try {
      await engine.previous();
      res.json({ state: engine.getState() });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/control/volume", async (req, res) => {
    if (!requireControl(req, res, "volume")) return;
    try {
      const volume = Number((req.body as { volume?: number }).volume);
      if (Number.isNaN(volume)) {
        res.status(400).json({ error: "volume_number_required" });
        return;
      }
      await engine.setVolume(volume);
      res.json({ state: engine.getState() });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/control/mute", async (req, res) => {
    if (!requireControl(req, res, "volume")) return;
    try {
      const muted = Boolean((req.body as { muted?: boolean }).muted);
      await engine.setMuted(muted);
      res.json({ state: engine.getState() });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/control/seek", async (req, res) => {
    if (!requireControl(req, res, "playback")) return;
    try {
      const seconds = Number((req.body as { seconds?: number }).seconds);
      if (Number.isNaN(seconds)) {
        res.status(400).json({ error: "seconds_number_required" });
        return;
      }
      await engine.seek(seconds);
      res.json({ state: engine.getState() });
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  app.post("/api/control/repeat", (req, res) => {
    if (!requireControl(req, res, "playback")) return;
    const mode = (req.body as { mode?: RepeatMode }).mode;
    if (mode !== "off" && mode !== "one" && mode !== "all") {
      res.status(400).json({ error: "invalid_repeat" });
      return;
    }
    engine.setRepeat(mode);
    res.json({ state: engine.getState() });
  });

  app.post("/api/control/shuffle", (req, res) => {
    if (!requireControl(req, res, "playback")) return;
    engine.setShuffle(Boolean((req.body as { enabled?: boolean }).enabled));
    res.json({ state: engine.getState() });
  });

  app.post("/api/control/auto-dj", (req, res) => {
    if (!requireControl(req, res, "playback")) return;
    const body = req.body as { enabled?: boolean; source?: "history" | "none"; shuffle?: boolean };
    engine.setAutoDj(body);
    res.json({ state: engine.getState() });
  });

  // ——— Party ———
  app.get("/api/party", (_req, res) => {
    res.json({
      party: laravelParty || party.publicState(),
      baseUrl: party.getBaseUrl(),
      source: laravelParty ? "laravel" : "player",
    });
  });

  app.post("/api/party", (req, res) => {
    if (rejectPartyMutation(req, res)) return;
    try {
      const body = req.body as Record<string, unknown>;
      const result = party.create({
        name: String(body.name || "Party"),
        description: String(body.description || ""),
        pin: body.pin ? String(body.pin) : null,
        maxGuests: Number(body.maxGuests ?? 40),
        maxRequestsPerGuest: Number(body.maxRequestsPerGuest ?? 5),
        votingEnabled: Boolean(body.votingEnabled),
        approvalMode: body.approvalMode === "manual" ? "manual" : "auto",
        maxTrackDurationSec: body.maxTrackDurationSec ? Number(body.maxTrackDurationSec) : null,
        allowDuplicates: body.allowDuplicates !== false,
      });
      res.status(201).json({
        party: party.publicState(),
        hostToken: result.hostToken,
        code: result.session.code,
      });
    } catch (err) {
      res.status(400).json({ error: String(err instanceof Error ? err.message : err) });
    }
  });

  app.patch("/api/party", (req, res) => {
    if (rejectPartyMutation(req, res)) return;
    const token = party.tokens.resolve(bearer(req));
    if (!token || token.role !== "host") {
      res.status(403).json({ error: "host_required" });
      return;
    }
    try {
      party.updateSettings(req.body);
      res.json({ party: party.publicState() });
    } catch (err) {
      res.status(400).json({ error: String(err instanceof Error ? err.message : err) });
    }
  });

  app.post("/api/party/close", (req, res) => {
    if (rejectPartyMutation(req, res)) return;
    const token = party.tokens.resolve(bearer(req));
    if (!token || token.role !== "host") {
      res.status(403).json({ error: "host_required" });
      return;
    }
    party.close();
    res.json({ ok: true, party: null });
  });

  app.get("/api/party/qr", async (req, res) => {
    if (isLaravelSot()) {
      res.status(410).json({
        error: "party_owned_by_laravel",
        message: "QR a Laravel /api/party/qr végponton.",
      });
      return;
    }
    const token = party.tokens.resolve(bearer(req));
    if (!token || token.role !== "host") {
      res.status(403).json({ error: "host_required" });
      return;
    }
    const dataUrl = await party.qrDataUrl();
    res.json({ dataUrl, inviteUrl: party.publicState()?.inviteUrl });
  });

  app.post("/api/party/join", requestLimit, (req, res) => {
    if (rejectPartyMutation(req, res)) return;
    try {
      const { code, displayName, pin } = req.body as {
        code?: string;
        displayName?: string;
        pin?: string;
      };
      if (!code || !displayName) {
        res.status(400).json({ error: "code_and_name_required" });
        return;
      }
      const result = party.join({ code: code.toUpperCase(), displayName, pin });
      res.status(201).json({
        guestToken: result.guestToken,
        guest: result.guest,
        party: party.publicState(),
        permissions: permissionsFor(party.tokens.resolve(result.guestToken), {
          partyActive: true,
        }),
      });
    } catch (err) {
      const msg = String(err instanceof Error ? err.message : err);
      const status =
        msg === "invalid_pin" || msg === "party_full" || msg === "party_not_found" ? 403 : 400;
      res.status(status).json({ error: msg });
    }
  });

  app.post("/api/party/kick", (req, res) => {
    if (rejectPartyMutation(req, res)) return;
    const token = party.tokens.resolve(bearer(req));
    if (!token || token.role !== "host") {
      res.status(403).json({ error: "host_required" });
      return;
    }
    party.kick(String((req.body as { guestId?: string }).guestId || ""));
    res.json({ party: party.publicState() });
  });

  app.post("/api/party/requests/pause", (req, res) => {
    if (rejectPartyMutation(req, res)) return;
    const token = party.tokens.resolve(bearer(req));
    if (!token || token.role !== "host") {
      res.status(403).json({ error: "host_required" });
      return;
    }
    party.setRequestsPaused(Boolean((req.body as { paused?: boolean }).paused));
    res.json({ party: party.publicState() });
  });

  app.post("/api/party/pending/:id/approve", (req, res) => {
    if (rejectPartyMutation(req, res)) return;
    const token = party.tokens.resolve(bearer(req));
    if (!token || token.role !== "host") {
      res.status(403).json({ error: "host_required" });
      return;
    }
    try {
      party.approvePending(req.params.id);
      res.json({ party: party.publicState(), state: engine.getState() });
    } catch (err) {
      res.status(400).json({ error: String(err instanceof Error ? err.message : err) });
    }
  });

  app.post("/api/party/pending/:id/reject", (req, res) => {
    if (rejectPartyMutation(req, res)) return;
    const token = party.tokens.resolve(bearer(req));
    if (!token || token.role !== "host") {
      res.status(403).json({ error: "host_required" });
      return;
    }
    try {
      party.rejectPending(req.params.id);
      res.json({ party: party.publicState() });
    } catch (err) {
      res.status(400).json({ error: String(err instanceof Error ? err.message : err) });
    }
  });

  app.post("/api/party/pending/:id/vote", (req, res) => {
    if (rejectPartyMutation(req, res)) return;
    const token = party.tokens.resolve(bearer(req));
    if (!token || token.role !== "guest" || !token.guestId) {
      res.status(403).json({ error: "guest_required" });
      return;
    }
    try {
      party.vote(token.guestId, req.params.id);
      res.json({ party: party.publicState() });
    } catch (err) {
      res.status(400).json({ error: String(err instanceof Error ? err.message : err) });
    }
  });

  app.post("/api/settings/base-url", (req, res) => {
    if (rejectPartyMutation(req, res)) return;
    const url = String((req.body as { baseUrl?: string }).baseUrl || "").trim();
    if (!url) {
      res.status(400).json({ error: "baseUrl_required" });
      return;
    }
    party.setBaseUrl(url);
    res.json({ baseUrl: party.getBaseUrl(), party: party.publicState() });
  });

  const laravelPublicUrl = () =>
    (process.env.LARAVEL_PUBLIC_URL || process.env.APP_URL || "").replace(/\/$/, "");

  app.get("/party.html", (_req, res) => {
    const base = laravelPublicUrl();
    if (isLaravelSot() && base) {
      res.redirect(302, `${base}/party`);
      return;
    }
    res.sendFile(path.join(publicDir, "party.html"));
  });

  app.get("/party/:code", (req, res) => {
    const base = laravelPublicUrl();
    if (isLaravelSot() && base) {
      res.redirect(302, `${base}/party/${encodeURIComponent(String(req.params.code).toUpperCase())}`);
      return;
    }
    res.sendFile(path.join(publicDir, "party.html"));
  });

  app.get("*", (_req, res) => {
    res.sendFile(path.join(publicDir, "index.html"));
  });

  const activePartyCode = (): string | null =>
    laravelParty?.code || party.getActive()?.code || null;

  const broadcastPlayback = (state: PlaybackState) => {
    io.emit("state", state);
    const code = activePartyCode();
    if (code) io.to(`party:${code}`).emit("state", state);
  };

  engine.on("state", broadcastPlayback);
  engine.on("tick", (state: PlaybackState) => {
    io.emit("tick", state);
    const code = activePartyCode();
    if (code) io.to(`party:${code}`).emit("tick", state);
  });

  party.on("change", (publicState) => {
    if (laravelParty) return; // Laravel SoT owns party broadcasts
    io.emit("party", publicState);
    if (publicState?.code) {
      io.to(`party:${publicState.code}`).emit("party", publicState);
    }
  });

  io.on("connection", (socket) => {
    log.info("ws_connect", { id: socket.id });
    socket.emit("state", engine.getState());
    socket.emit("party", laravelParty || party.publicState());

    socket.on("auth", (payload: { token?: string }, ack?: (r: unknown) => void) => {
      const rec = party.tokens.resolve(payload?.token);
      if (rec) {
        socket.data.token = payload.token;
        socket.data.role = rec.role;
        socket.join(`party:${rec.partyCode}`);
        ack?.({
          ok: true,
          role: rec.role,
          permissions: permissionsFor(rec, { partyActive: Boolean(party.getActive() || laravelParty) }),
        });
        return;
      }
      // Laravel-issued guest/host tokens are not in the local TokenStore — still join the room.
      if (laravelParty && payload?.token) {
        socket.data.token = payload.token;
        socket.data.role = "guest";
        socket.join(`party:${laravelParty.code}`);
        ack?.({
          ok: true,
          role: "guest",
          source: "laravel",
          permissions: permissionsFor(null, { partyActive: true }),
        });
        return;
      }
      ack?.({ ok: false });
    });

    socket.on("disconnect", () => {
      log.debug("ws_disconnect", { id: socket.id });
    });
  });

  return server;
}

function sendProviderError(res: express.Response, err: unknown): void {
  if (err instanceof ProviderError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  res.status(500).json({ error: "internal_error", message: String(err) });
}
