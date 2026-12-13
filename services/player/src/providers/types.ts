/** Provider-agnostic search / track models (YouTube now, Spotify later). */

export type MusicProviderId = "youtube" | "spotify";

export interface CatalogTrack {
  id: string;
  provider: MusicProviderId;
  providerTrackId: string;
  title: string;
  /** Known artist if detectable; never auto-filled from channel alone. */
  artist: string | null;
  /** Channel / uploader label (UI: csatorna, not artist). */
  channelTitle: string | null;
  durationSec: number | null;
  thumbnailUrl: string | null;
  sourceUrl: string;
  embeddable: boolean | null;
  explicit: boolean | null;
}

export interface CatalogPlaylist {
  id: string;
  provider: MusicProviderId;
  providerPlaylistId: string;
  title: string;
  channelTitle: string | null;
  itemCount: number | null;
  thumbnailUrl: string | null;
  sourceUrl: string;
}

export type SearchResultItem =
  | {
      kind: "track";
      track: CatalogTrack;
      /** Providers that matched this title/artist (badge). */
      providers?: MusicProviderId[];
      availability?: Partial<Record<MusicProviderId, CatalogTrack>>;
    }
  | { kind: "playlist"; playlist: CatalogPlaylist };

export type SearchDataSource = "live" | "cache" | "direct" | "empty";

export interface SearchPage {
  query: string;
  items: SearchResultItem[];
  nextPageToken: string | null;
  /** @deprecated use source === "cache" */
  cached: boolean;
  /** Distinguishes live API, memory cache, direct video ID, empty query. Never mock. */
  source: SearchDataSource;
  tookMs: number;
  provider: MusicProviderId;
  /** Which backends contributed (dual search). */
  providersUsed?: MusicProviderId[];
  spotifyConfigured?: boolean;
}

export interface SearchOptions {
  query: string;
  pageToken?: string | null;
  /** video | playlist | all */
  type?: "video" | "playlist" | "all";
  /** Optional YouTube videoCategoryId=10 filter (not required). */
  musicCategory?: boolean;
  maxResults?: number;
}

export interface QuotaSnapshot {
  unitsUsed: number;
  unitsEstimatedDailyLimit: number;
  searchCalls: number;
  videoDetailCalls: number;
  playlistItemCalls: number;
  lastResetAt: string;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "missing_api_key"
      | "quota_exceeded"
      | "timeout"
      | "http_error"
      | "invalid_response"
      | "not_found",
    public readonly status = 502
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
