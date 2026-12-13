import type { CatalogTrack, SearchOptions, SearchPage } from "../types";
import { SpotifyWebApiClient, type SpotifyApiTrack } from "./client";

function pickImage(track: SpotifyApiTrack): string | null {
  const images = track.album?.images || [];
  if (!images.length) return null;
  const sorted = [...images].sort((a, b) => (b.width || 0) - (a.width || 0));
  return sorted[Math.min(1, sorted.length - 1)]?.url || sorted[0]?.url || null;
}

export function mapSpotifyTrack(raw: SpotifyApiTrack): CatalogTrack {
  const artist = raw.artists?.map((a) => a.name).filter(Boolean).join(", ") || null;
  return {
    id: `spotify:${raw.id}`,
    provider: "spotify",
    providerTrackId: raw.id,
    title: raw.name,
    artist,
    channelTitle: raw.album?.name || null,
    durationSec: raw.duration_ms ? Math.round(raw.duration_ms / 1000) : null,
    thumbnailUrl: pickImage(raw),
    sourceUrl: raw.external_urls?.spotify || `https://open.spotify.com/track/${raw.id}`,
    embeddable: null,
    explicit: raw.explicit ?? null,
  };
}

export class SpotifySearchService {
  private client: SpotifyWebApiClient;

  constructor(clientId = process.env.SPOTIFY_CLIENT_ID || "", clientSecret = process.env.SPOTIFY_CLIENT_SECRET || "") {
    this.client = new SpotifyWebApiClient(clientId, clientSecret);
  }

  configure(clientId?: string | null, clientSecret?: string | null): void {
    this.client.configure(clientId, clientSecret);
  }

  hasCredentials(): boolean {
    return this.client.hasCredentials();
  }

  status() {
    return {
      configured: this.hasCredentials(),
      connectPlayback: false,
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
        provider: "spotify",
      };
    }
    if (!this.hasCredentials()) {
      return {
        query,
        items: [],
        nextPageToken: null,
        cached: false,
        source: "empty",
        tookMs: Date.now() - t0,
        provider: "spotify",
      };
    }

    const maxResults = Math.min(25, Math.max(5, opts.maxResults || 12));
    const raw = await this.client.searchTracks(query, maxResults);
    const items = raw.map((t) => ({ kind: "track" as const, track: mapSpotifyTrack(t) }));

    return {
      query,
      items,
      nextPageToken: null,
      cached: false,
      source: "live",
      tookMs: Date.now() - t0,
      provider: "spotify",
    };
  }
}
