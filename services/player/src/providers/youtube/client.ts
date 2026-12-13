import { log } from "../../logger";
import type { QuotaSnapshot } from "../types";
import { ProviderError } from "../types";

const API_BASE = "https://www.googleapis.com/youtube/v3";

/** Approximate costs (YouTube Data API quota units). */
export const QUOTA_COST = {
  search: 100,
  videos: 1,
  playlists: 1,
  playlistItems: 1,
} as const;

export class YoutubeQuotaTracker {
  unitsUsed = 0;
  searchCalls = 0;
  videoDetailCalls = 0;
  playlistItemCalls = 0;
  lastResetAt = new Date().toISOString();
  readonly dailyLimit: number;

  constructor(dailyLimit = Number(process.env.YOUTUBE_QUOTA_DAILY_LIMIT || 10_000)) {
    this.dailyLimit = dailyLimit;
  }

  record(kind: keyof typeof QUOTA_COST, units = QUOTA_COST[kind]): void {
    this.unitsUsed += units;
    if (kind === "search") this.searchCalls += 1;
    if (kind === "videos") this.videoDetailCalls += 1;
    if (kind === "playlistItems") this.playlistItemCalls += 1;
    log.info("yt_quota", { kind, units, unitsUsed: this.unitsUsed });
  }

  snapshot(): QuotaSnapshot {
    return {
      unitsUsed: this.unitsUsed,
      unitsEstimatedDailyLimit: this.dailyLimit,
      searchCalls: this.searchCalls,
      videoDetailCalls: this.videoDetailCalls,
      playlistItemCalls: this.playlistItemCalls,
      lastResetAt: this.lastResetAt,
    };
  }
}

export interface YtSearchItem {
  id: { kind?: string; videoId?: string; playlistId?: string };
  snippet?: {
    title?: string;
    channelTitle?: string;
    thumbnails?: Record<string, { url?: string }>;
    liveBroadcastContent?: string;
  };
}

export interface YtVideoItem {
  id: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    thumbnails?: Record<string, { url?: string }>;
  };
  contentDetails?: { duration?: string };
  status?: { embeddable?: boolean; privacyStatus?: string };
}

export interface YtPlaylistItem {
  id: string;
  snippet?: {
    title?: string;
    channelTitle?: string;
    thumbnails?: Record<string, { url?: string }>;
  };
  contentDetails?: { itemCount?: number };
}

export interface YtPlaylistEntry {
  snippet?: {
    title?: string;
    resourceId?: { videoId?: string; kind?: string };
    thumbnails?: Record<string, { url?: string }>;
    videoOwnerChannelTitle?: string;
  };
  contentDetails?: { videoId?: string };
  status?: { privacyStatus?: string };
}

export class YoutubeDataClient {
  constructor(
    private readonly apiKey: string,
    private readonly quota: YoutubeQuotaTracker,
    private readonly timeoutMs = Number(process.env.YOUTUBE_API_TIMEOUT_MS || 8000)
  ) {}

  hasKey(): boolean {
    return Boolean(this.apiKey);
  }

  async search(params: {
    q: string;
    type: string;
    maxResults: number;
    pageToken?: string | null;
    videoCategoryId?: string;
  }): Promise<{ items: YtSearchItem[]; nextPageToken?: string }> {
    const qs = new URLSearchParams({
      part: "snippet",
      q: params.q,
      type: params.type,
      maxResults: String(params.maxResults),
      safeSearch: "none",
      relevanceLanguage: "hu",
      key: this.apiKey,
    });
    if (params.pageToken) qs.set("pageToken", params.pageToken);
    if (params.videoCategoryId) qs.set("videoCategoryId", params.videoCategoryId);
    // videoCategoryId requires type=video
    if (params.videoCategoryId) qs.set("type", "video");

    const data = await this.getJson<{
      items?: YtSearchItem[];
      nextPageToken?: string;
      error?: { errors?: Array<{ reason?: string }>; message?: string };
    }>("search", qs, "search");

    return {
      items: data.items ?? [],
      nextPageToken: data.nextPageToken,
    };
  }

  async videos(ids: string[]): Promise<YtVideoItem[]> {
    if (!ids.length) return [];
    const unique = [...new Set(ids)].slice(0, 50);
    const qs = new URLSearchParams({
      part: "snippet,contentDetails,status",
      id: unique.join(","),
      key: this.apiKey,
    });
    const data = await this.getJson<{ items?: YtVideoItem[] }>("videos", qs, "videos");
    return data.items ?? [];
  }

  async playlists(ids: string[]): Promise<YtPlaylistItem[]> {
    if (!ids.length) return [];
    const unique = [...new Set(ids)].slice(0, 50);
    const qs = new URLSearchParams({
      part: "snippet,contentDetails",
      id: unique.join(","),
      key: this.apiKey,
    });
    const data = await this.getJson<{ items?: YtPlaylistItem[] }>("playlists", qs, "playlists");
    return data.items ?? [];
  }

  async playlistItems(playlistId: string, maxResults = 50, pageToken?: string | null): Promise<{
    items: YtPlaylistEntry[];
    nextPageToken?: string;
  }> {
    const qs = new URLSearchParams({
      part: "snippet,contentDetails,status",
      playlistId,
      maxResults: String(Math.min(50, maxResults)),
      key: this.apiKey,
    });
    if (pageToken) qs.set("pageToken", pageToken);
    const data = await this.getJson<{
      items?: YtPlaylistEntry[];
      nextPageToken?: string;
    }>("playlistItems", qs, "playlistItems");
    return {
      items: data.items ?? [],
      nextPageToken: data.nextPageToken,
    };
  }

  private async getJson<T>(
    path: string,
    qs: URLSearchParams,
    costKind: keyof typeof QUOTA_COST,
    attempt = 1
  ): Promise<T> {
    if (!this.apiKey) {
      throw new ProviderError("YouTube API-kulcs hiányzik (YOUTUBE_API_KEY).", "missing_api_key", 503);
    }

    const url = `${API_BASE}/${path}?${qs.toString()}`;
    const t0 = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);

    try {
      const res = await fetch(url, { signal: ctrl.signal });
      const ms = Date.now() - t0;
      const body = (await res.json()) as T & {
        error?: { errors?: Array<{ reason?: string }>; message?: string; code?: number };
      };

      if (!res.ok || body.error) {
        const reason = body.error?.errors?.[0]?.reason || "";
        const message = body.error?.message || `YouTube HTTP ${res.status}`;
        log.error("yt_api_error", { path, status: res.status, reason, ms, message });

        if (reason === "quotaExceeded" || reason === "dailyLimitExceeded") {
          throw new ProviderError("A YouTube API napi kvótája elfogyott.", "quota_exceeded", 429);
        }
        if (res.status === 403 || res.status === 400) {
          throw new ProviderError(message, "http_error", res.status);
        }

        if (attempt < 3 && (res.status >= 500 || res.status === 429)) {
          const delay = attempt * 400;
          await new Promise((r) => setTimeout(r, delay));
          return this.getJson(path, qs, costKind, attempt + 1);
        }

        throw new ProviderError(message, "http_error", res.status >= 400 ? res.status : 502);
      }

      this.quota.record(costKind);
      log.timing("yt_api", ms, { path, status: res.status });
      return body;
    } catch (err) {
      if (err instanceof ProviderError) throw err;
      if ((err as Error).name === "AbortError") {
        log.error("yt_api_timeout", { path, ms: Date.now() - t0 });
        throw new ProviderError("YouTube API időtúllépés.", "timeout", 504);
      }
      throw new ProviderError(String(err), "http_error", 502);
    } finally {
      clearTimeout(timer);
    }
  }
}
