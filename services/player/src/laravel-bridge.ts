import { log } from "./logger";
import type { QueueItem } from "./types";

const url = () => (process.env.LARAVEL_INTERNAL_URL || "").replace(/\/$/, "");
const token = () => process.env.BN_INTERNAL_TOKEN || "";

export function isLaravelSot(): boolean {
  const flag = (process.env.LARAVEL_QUEUE_SOT || "").toLowerCase();
  if (flag === "0" || flag === "false" || flag === "off") return false;
  if (flag === "1" || flag === "true" || flag === "on") {
    return Boolean(url() && token());
  }
  // Default on when internal URL + token are configured (production path)
  return Boolean(url() && token());
}

/** Production: never invent local queue advances when Laravel is unreachable. */
export function allowLocalQueueFallback(): boolean {
  if (!isLaravelSot()) return true;
  const flag = (process.env.LARAVEL_QUEUE_FALLBACK || "").toLowerCase();
  return flag === "1" || flag === "true" || flag === "on";
}

function headers(): Record<string, string> {
  return {
    "Content-Type": "application/json",
    "X-BN-Internal-Token": token(),
  };
}

/** Fire-and-forget play history sync to Laravel. Never blocks playback. */
export function notifyPlayHistory(item: QueueItem, status: "played" | "failed" = "played"): void {
  if (!url() || !token()) return;
  const body = {
    provider: item.provider || "youtube",
    provider_track_id: item.videoId,
    title: item.title,
    artist: item.artist ?? null,
    channel_title: item.channelTitle ?? null,
    duration_sec: item.durationSec ?? null,
    thumbnail_url: item.thumbnailUrl ?? null,
    source_url: item.sourceUrl ?? null,
    source: item.addedBy?.toLowerCase().includes("party") ? "party" : "player",
    requested_by: item.addedBy ?? null,
    status,
  };
  fetch(`${url()}/internal/play-history`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  }).catch((err) => log.warn("laravel_history_sync_failed", { error: String(err) }));
}

export async function pullLaravelSnapshot(): Promise<{
  playback: Record<string, unknown>;
  party: unknown;
  partyActive: boolean;
} | null> {
  if (!isLaravelSot()) return null;
  try {
    const res = await fetch(`${url()}/internal/playback/snapshot`, { headers: headers() });
    if (!res.ok) {
      log.warn("laravel_snapshot_failed", { status: res.status });
      return null;
    }
    return (await res.json()) as {
      playback: Record<string, unknown>;
      party: unknown;
      partyActive: boolean;
    };
  } catch (err) {
    log.warn("laravel_snapshot_error", { error: String(err) });
    return null;
  }
}

export async function notifyAdvance(
  reason: "ended" | "skipped" | "failed",
  itemId: string | null
): Promise<Record<string, unknown> | null> {
  if (!isLaravelSot()) return null;
  // Deterministic event id → Laravel can de-dupe double track-end / double skip
  const eventId = `${itemId || "none"}:${reason}`;
  try {
    const res = await fetch(`${url()}/internal/playback/advance`, {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ reason, itemId, eventId }),
    });
    if (!res.ok) {
      log.warn("laravel_advance_failed", { status: res.status });
      return null;
    }
    const data = (await res.json()) as { state?: Record<string, unknown>; duplicate?: boolean };
    return data.state || null;
  } catch (err) {
    log.warn("laravel_advance_error", { error: String(err) });
    return null;
  }
}
