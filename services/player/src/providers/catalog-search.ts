import { log } from "../logger";
import type { MusicProviderId } from "../types";
import type {
  CatalogTrack,
  SearchOptions,
  SearchPage,
  SearchResultItem,
} from "./types";
import { SpotifySearchService } from "./spotify/search";
import { YoutubeSearchService } from "./youtube/search";

export type PreferredProvider = MusicProviderId;

export interface MergedTrackItem {
  kind: "track";
  track: CatalogTrack;
  providers: MusicProviderId[];
  availability: Partial<Record<MusicProviderId, CatalogTrack>>;
}

function normalizeKey(title: string, artist: string | null): string {
  const base = `${title} ${artist || ""}`
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  return base;
}

function pickPrimary(
  availability: Partial<Record<MusicProviderId, CatalogTrack>>,
  preferred: PreferredProvider
): CatalogTrack {
  if (availability[preferred]) return availability[preferred]!;
  if (availability.youtube) return availability.youtube;
  return availability.spotify!;
}

/**
 * Dual YouTube + Spotify search with title/artist merge and provider badges.
 * Spotify-only tracks are returned; playback Connect is not claimed here.
 */
export class CatalogSearchService {
  preferredProvider: PreferredProvider =
    (process.env.PREFERRED_PROVIDER as PreferredProvider) === "spotify" ? "spotify" : "youtube";

  constructor(
    readonly youtube: YoutubeSearchService,
    readonly spotify: SpotifySearchService
  ) {}

  hasApiKey(): boolean {
    return this.youtube.hasApiKey();
  }

  status() {
    return {
      ...this.youtube.status(),
      spotifyConfigured: this.spotify.hasCredentials(),
      spotify: this.spotify.status(),
      preferredProvider: this.preferredProvider,
      connectPlaybackReady: false,
    };
  }

  setPreferredProvider(p: PreferredProvider): void {
    this.preferredProvider = p === "spotify" ? "spotify" : "youtube";
  }

  async getPlaylistTracks(playlistId: string, max = 50) {
    return this.youtube.getPlaylistTracks(playlistId, max);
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

    // Pagination / direct ID: YouTube only (Spotify has no pageToken here)
    if (opts.pageToken) {
      const yt = await this.youtube.search(opts);
      return {
        ...yt,
        items: yt.items.map((it) => this.annotateYoutubeOnly(it)),
        tookMs: Date.now() - t0,
      };
    }

    const [ytSettled, spSettled] = await Promise.allSettled([
      this.youtube.search(opts),
      this.spotify.hasCredentials()
        ? this.spotify.search(opts)
        : Promise.resolve(null as SearchPage | null),
    ]);

    let ytPage: SearchPage | null = null;
    let spPage: SearchPage | null = null;
    if (ytSettled.status === "fulfilled") ytPage = ytSettled.value;
    else log.warn("catalog_yt_search_failed", { error: String(ytSettled.reason) });

    if (spSettled.status === "fulfilled") spPage = spSettled.value;
    else log.warn("catalog_sp_search_failed", { error: String(spSettled.reason) });

    if (!ytPage && !spPage?.items.length) {
      if (ytSettled.status === "rejected") throw ytSettled.reason;
      return {
        query,
        items: [],
        nextPageToken: null,
        cached: false,
        source: "empty",
        tookMs: Date.now() - t0,
        provider: "youtube",
      };
    }

    // Direct YouTube ID hit: keep as-is (no forced Spotify merge)
    if (ytPage?.source === "direct") {
      return {
        ...ytPage,
        items: ytPage.items.map((it) => this.annotateYoutubeOnly(it)),
        tookMs: Date.now() - t0,
      };
    }

    const buckets = new Map<
      string,
      { availability: Partial<Record<MusicProviderId, CatalogTrack>>; order: number }
    >();
    let order = 0;

    const pushTrack = (track: CatalogTrack) => {
      const key = normalizeKey(track.title, track.artist);
      const existing = buckets.get(key);
      if (existing) {
        existing.availability[track.provider] = track;
        return;
      }
      buckets.set(key, {
        availability: { [track.provider]: track },
        order: order++,
      });
    };

    for (const item of ytPage?.items || []) {
      if (item.kind === "track") pushTrack(item.track);
    }
    for (const item of spPage?.items || []) {
      if (item.kind === "track") pushTrack(item.track);
    }

    const playlists: SearchResultItem[] = (ytPage?.items || []).filter((i) => i.kind === "playlist");

    const mergedTracks: MergedTrackItem[] = [...buckets.values()]
      .sort((a, b) => a.order - b.order)
      .map(({ availability }) => {
        const providers = (Object.keys(availability) as MusicProviderId[]).filter(
          (p) => availability[p]
        );
        const track = pickPrimary(availability, this.preferredProvider);
        return { kind: "track", track, providers, availability };
      });

    const items: SearchResultItem[] = [...mergedTracks, ...playlists];
    const source =
      ytPage?.source === "cache" && !spPage?.items.length
        ? "cache"
        : ytPage || spPage
          ? "live"
          : "empty";

    return {
      query,
      items,
      nextPageToken: ytPage?.nextPageToken || null,
      cached: source === "cache",
      source,
      tookMs: Date.now() - t0,
      provider: "youtube",
      providersUsed: [
        ...(ytPage ? (["youtube"] as const) : []),
        ...(spPage?.items.length ? (["spotify"] as const) : []),
      ],
      spotifyConfigured: this.spotify.hasCredentials(),
    };
  }

  private annotateYoutubeOnly(item: SearchResultItem): SearchResultItem {
    if (item.kind !== "track") return item;
    return {
      kind: "track",
      track: item.track,
      providers: ["youtube"],
      availability: { youtube: item.track },
    };
  }
}
