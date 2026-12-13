import { log } from "../../logger";
import { extractYoutubeId } from "../../youtube-id";
import { normalizeSearchQuery, TtlCache } from "../cache";
import type {
  CatalogPlaylist,
  CatalogTrack,
  SearchOptions,
  SearchPage,
  SearchResultItem,
} from "../types";
import { ProviderError } from "../types";
import { YoutubeDataClient, YoutubeQuotaTracker } from "./client";
import { parseIso8601Duration, pickThumbnail, splitTitleArtist } from "./parse";

const SEARCH_CACHE_TTL_MS = Number(process.env.YOUTUBE_SEARCH_CACHE_TTL_MS || 60 * 60 * 1000);
const VIDEO_CACHE_TTL_MS = Number(process.env.YOUTUBE_VIDEO_CACHE_TTL_MS || 6 * 60 * 60 * 1000);

export class YoutubeSearchService {
  readonly quota: YoutubeQuotaTracker;
  private client: YoutubeDataClient | null;
  private searchCache = new TtlCache(SEARCH_CACHE_TTL_MS);
  private videoCache = new TtlCache(VIDEO_CACHE_TTL_MS);

  constructor(apiKey = process.env.YOUTUBE_API_KEY || "") {
    this.quota = new YoutubeQuotaTracker();
    this.client = apiKey ? new YoutubeDataClient(apiKey, this.quota) : null;
  }

  configure(apiKey: string | null | undefined): void {
    const key = (apiKey || "").trim();
    this.client = key ? new YoutubeDataClient(key, this.quota) : null;
  }

  hasApiKey(): boolean {
    return Boolean(this.client?.hasKey());
  }

  status() {
    return {
      configured: this.hasApiKey(),
      quota: this.quota.snapshot(),
      cacheTtlMs: SEARCH_CACHE_TTL_MS,
    };
  }

  async search(opts: SearchOptions): Promise<SearchPage> {
    const t0 = Date.now();
    const query = opts.query.trim();
    if (!query) {
      return {
        query,
        items: [],
        nextPageToken: null,
        cached: false,
        source: "empty",
        tookMs: 0,
        provider: "youtube",
      };
    }

    // Direct URL / ID → resolve as single track without search.list quota
    const directId = extractYoutubeId(query);
    if (directId && !opts.pageToken) {
      const track = await this.getTrack(directId);
      return {
        query,
        items: track ? [{ kind: "track", track }] : [],
        nextPageToken: null,
        cached: false,
        source: "direct",
        tookMs: Date.now() - t0,
        provider: "youtube",
      };
    }

    // Without API key: never serve search cache (avoids "ghost" results after key removal).
    if (!this.client) {
      throw new ProviderError("YouTube API-kulcs hiányzik (YOUTUBE_API_KEY).", "missing_api_key", 503);
    }

    const type = opts.type || "all";
    const musicCategory = Boolean(opts.musicCategory);
    const maxResults = Math.min(25, Math.max(5, opts.maxResults || 12));
    const norm = normalizeSearchQuery(query);
    const cacheKey = `search:${norm}:${type}:${musicCategory ? "m" : "a"}:${opts.pageToken || ""}:${maxResults}`;

    const { value, cached } = await this.searchCache.getOrLoad(cacheKey, async () => {
      return this.executeSearch({
        query,
        type,
        musicCategory,
        maxResults,
        pageToken: opts.pageToken,
      });
    });

    const tookMs = Date.now() - t0;
    log.timing("search", tookMs, {
      cached,
      source: cached ? "cache" : "live",
      query: norm,
      items: value.items.length,
    });

    return {
      ...value,
      query,
      cached,
      source: cached ? "cache" : "live",
      tookMs,
      provider: "youtube",
    };
  }

  async getTrack(videoId: string): Promise<CatalogTrack | null> {
    const map = await this.getTracks([videoId]);
    return map.get(videoId) ?? null;
  }

  async getTracks(videoIds: string[]): Promise<Map<string, CatalogTrack>> {
    const out = new Map<string, CatalogTrack>();
    const missing: string[] = [];

    for (const id of videoIds) {
      const cached = this.videoCache.get<CatalogTrack>(`video:${id}`);
      if (cached) out.set(id, cached);
      else missing.push(id);
    }

    if (!missing.length) return out;
    if (!this.client) {
      throw new ProviderError("YouTube API-kulcs hiányzik (YOUTUBE_API_KEY).", "missing_api_key", 503);
    }

    const items = await this.client.videos(missing);
    for (const item of items) {
      const track = this.mapVideo(item);
      this.videoCache.set(`video:${item.id}`, track, VIDEO_CACHE_TTL_MS);
      out.set(item.id, track);
    }
    return out;
  }

  async getPlaylistTracks(playlistId: string, limit = 50): Promise<CatalogTrack[]> {
    if (!this.client) {
      throw new ProviderError("YouTube API-kulcs hiányzik (YOUTUBE_API_KEY).", "missing_api_key", 503);
    }

    const entries = await this.client.playlistItems(playlistId, limit);
    const videoIds = entries.items
      .map((e) => e.contentDetails?.videoId || e.snippet?.resourceId?.videoId)
      .filter((id): id is string => Boolean(id));

    const map = await this.getTracks(videoIds);
    const tracks: CatalogTrack[] = [];
    for (const id of videoIds) {
      const t = map.get(id);
      if (t && t.embeddable !== false) tracks.push(t);
    }
    return tracks;
  }

  private async executeSearch(opts: {
    query: string;
    type: "video" | "playlist" | "all";
    musicCategory: boolean;
    maxResults: number;
    pageToken?: string | null;
  }): Promise<{ items: SearchResultItem[]; nextPageToken: string | null }> {
    const client = this.client!;
    const ytType = opts.type === "all" ? "video,playlist" : opts.type;
    const search = await client.search({
      q: opts.query,
      type: ytType,
      maxResults: opts.maxResults,
      pageToken: opts.pageToken,
      videoCategoryId: opts.musicCategory ? "10" : undefined,
    });

    const videoIds: string[] = [];
    const playlistIds: string[] = [];
    for (const item of search.items) {
      if (item.snippet?.liveBroadcastContent === "live") continue;
      if (item.id.videoId) videoIds.push(item.id.videoId);
      if (item.id.playlistId) playlistIds.push(item.id.playlistId);
    }

    const [videos, playlists] = await Promise.all([
      this.getTracks(videoIds),
      this.loadPlaylists(playlistIds),
    ]);

    const items: SearchResultItem[] = [];
    for (const item of search.items) {
      if (item.id.videoId) {
        const track = videos.get(item.id.videoId);
        if (!track) continue;
        if (track.embeddable === false) continue;
        items.push({ kind: "track", track });
      } else if (item.id.playlistId) {
        const pl = playlists.get(item.id.playlistId);
        if (pl) items.push({ kind: "playlist", playlist: pl });
      }
    }

    return {
      items,
      nextPageToken: search.nextPageToken ?? null,
    };
  }

  private async loadPlaylists(ids: string[]): Promise<Map<string, CatalogPlaylist>> {
    const out = new Map<string, CatalogPlaylist>();
    if (!ids.length || !this.client) return out;
    const items = await this.client.playlists(ids);
    for (const p of items) {
      out.set(p.id, {
        id: `youtube:playlist:${p.id}`,
        provider: "youtube",
        providerPlaylistId: p.id,
        title: p.snippet?.title || `Playlist ${p.id}`,
        channelTitle: p.snippet?.channelTitle || null,
        itemCount: p.contentDetails?.itemCount ?? null,
        thumbnailUrl: pickThumbnail(p.snippet?.thumbnails),
        sourceUrl: `https://www.youtube.com/playlist?list=${p.id}`,
      });
    }
    return out;
  }

  private mapVideo(item: {
    id: string;
    snippet?: {
      title?: string;
      channelTitle?: string;
      thumbnails?: Record<string, { url?: string }>;
    };
    contentDetails?: { duration?: string };
    status?: { embeddable?: boolean };
  }): CatalogTrack {
    const rawTitle = item.snippet?.title || `YouTube ${item.id}`;
    const { title, artist } = splitTitleArtist(rawTitle);
    return {
      id: `youtube:video:${item.id}`,
      provider: "youtube",
      providerTrackId: item.id,
      title,
      artist,
      channelTitle: item.snippet?.channelTitle || null,
      durationSec: parseIso8601Duration(item.contentDetails?.duration),
      thumbnailUrl: pickThumbnail(item.snippet?.thumbnails),
      sourceUrl: `https://www.youtube.com/watch?v=${item.id}`,
      embeddable: item.status?.embeddable ?? null,
      explicit: null,
    };
  }
}
