export type PlaybackStatus =
  | "idle"
  | "loading"
  | "playing"
  | "paused"
  | "buffering"
  | "ended"
  | "error";

export type MusicProviderId = "youtube" | "spotify";

export type RepeatMode = "off" | "one" | "all";

export interface QueueItem {
  id: string;
  provider: MusicProviderId;
  videoId: string;
  title: string;
  artist: string | null;
  channelTitle: string | null;
  durationSec: number | null;
  thumbnailUrl: string | null;
  addedAt: string;
  sourceUrl: string;
  addedBy: string | null;
}

export interface AutoDjSettings {
  enabled: boolean;
  /** history = replay from recent history; none = off source */
  source: "history" | "none";
  shuffle: boolean;
}

export interface PlaybackState {
  status: PlaybackStatus;
  current: QueueItem | null;
  queue: QueueItem[];
  history: QueueItem[];
  positionSec: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  repeat: RepeatMode;
  shuffle: boolean;
  autoDj: AutoDjSettings;
  queueVersion: number;
  queueDurationSec: number;
  lastError: string | null;
  playerReady: boolean;
  connection: "online" | "degraded";
  updatedAt: string;
}

export interface PersistedSnapshot {
  queue: QueueItem[];
  history: QueueItem[];
  volume: number;
  muted: boolean;
  repeat: RepeatMode;
  shuffle: boolean;
  autoDj?: AutoDjSettings;
  queueVersion: number;
  currentId: string | null;
  current?: QueueItem | null;
}

export type QueuePlacement = "end" | "next" | "now";

export interface AddTrackInput {
  videoId?: string;
  /** Spotify track id — playback requires Connect (not yet). */
  spotifyTrackId?: string;
  url?: string;
  title?: string;
  artist?: string | null;
  channelTitle?: string | null;
  durationSec?: number | null;
  thumbnailUrl?: string | null;
  provider?: MusicProviderId;
  placement?: QueuePlacement;
  addedBy?: string | null;
}
