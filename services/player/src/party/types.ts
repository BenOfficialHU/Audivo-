export interface PartySettings {
  name: string;
  description: string;
  pin: string | null;
  maxGuests: number;
  maxRequestsPerGuest: number;
  votingEnabled: boolean;
  /** auto = queue immediately; manual = pending approval */
  approvalMode: "auto" | "manual";
  maxTrackDurationSec: number | null;
  allowDuplicates: boolean;
  requestsPaused: boolean;
}

export interface PartyGuest {
  id: string;
  displayName: string;
  joinedAt: string;
  requestCount: number;
  banned: boolean;
  tokenId: string;
}

export interface PartyPendingRequest {
  id: string;
  guestId: string;
  guestName: string;
  videoId: string;
  title: string;
  artist: string | null;
  channelTitle: string | null;
  durationSec: number | null;
  thumbnailUrl: string | null;
  createdAt: string;
  votes: string[];
}

export interface PartySession {
  code: string;
  hostToken: string;
  settings: PartySettings;
  guests: PartyGuest[];
  pending: PartyPendingRequest[];
  createdAt: string;
  closedAt: string | null;
  invitePath: string;
}

export interface PartyPublicState {
  code: string;
  name: string;
  description: string;
  guestCount: number;
  maxGuests: number;
  votingEnabled: boolean;
  approvalMode: "auto" | "manual";
  requestsPaused: boolean;
  closed: boolean;
  pendingCount: number;
  inviteUrl: string;
  guests: Array<{ id: string; displayName: string }>;
  pending: PartyPendingRequest[];
}

export type PartyRole = "host" | "guest";
