import { log } from "../../logger";
import { ProviderError } from "../types";

interface TokenCache {
  accessToken: string;
  expiresAt: number;
}

export class SpotifyWebApiClient {
  private clientId: string;
  private clientSecret: string;
  private token: TokenCache | null = null;

  constructor(clientId = "", clientSecret = "") {
    this.clientId = clientId.trim();
    this.clientSecret = clientSecret.trim();
  }

  configure(clientId: string | null | undefined, clientSecret: string | null | undefined): void {
    const id = (clientId || "").trim();
    const secret = (clientSecret || "").trim();
    if (id) this.clientId = id;
    if (secret) this.clientSecret = secret;
    this.token = null;
  }

  hasCredentials(): boolean {
    return Boolean(this.clientId && this.clientSecret);
  }

  async getAccessToken(): Promise<string> {
    if (!this.hasCredentials()) {
      throw new ProviderError("Spotify Client ID/Secret hiányzik.", "missing_api_key", 503);
    }
    const now = Date.now();
    if (this.token && this.token.expiresAt > now + 30_000) {
      return this.token.accessToken;
    }

    const basic = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString("base64");
    const res = await fetch("https://accounts.spotify.com/api/token", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: "grant_type=client_credentials",
    });
    if (!res.ok) {
      log.warn("spotify_token_failed", { status: res.status });
      throw new ProviderError(`Spotify token HTTP ${res.status}`, "http_error", 502);
    }
    const data = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!data.access_token) {
      throw new ProviderError("Spotify token válasz érvénytelen.", "invalid_response", 502);
    }
    this.token = {
      accessToken: data.access_token,
      expiresAt: now + (data.expires_in || 3600) * 1000,
    };
    return this.token.accessToken;
  }

  async searchTracks(query: string, limit = 12): Promise<SpotifyApiTrack[]> {
    const token = await this.getAccessToken();
    const params = new URLSearchParams({
      q: query,
      type: "track",
      limit: String(Math.min(25, Math.max(1, limit))),
      market: process.env.SPOTIFY_MARKET || "HU",
    });
    const res = await fetch(`https://api.spotify.com/v1/search?${params}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.status === 401) {
      this.token = null;
      throw new ProviderError("Spotify auth sikertelen.", "http_error", 502);
    }
    if (!res.ok) {
      throw new ProviderError(`Spotify search HTTP ${res.status}`, "http_error", 502);
    }
    const data = (await res.json()) as {
      tracks?: { items?: SpotifyApiTrack[] };
    };
    return data.tracks?.items || [];
  }
}

export interface SpotifyApiTrack {
  id: string;
  name: string;
  duration_ms: number;
  explicit: boolean;
  external_ids?: { isrc?: string };
  external_urls?: { spotify?: string };
  artists?: Array<{ name: string }>;
  album?: {
    name?: string;
    images?: Array<{ url: string; width?: number; height?: number }>;
  };
}
