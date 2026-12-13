import type { TokenRecord } from "./tokens";

export interface EffectivePermissions {
  canPlayNow: boolean;
  canAddToQueue: boolean;
  canPlayNext: boolean;
  canControlPlayback: boolean;
  canControlVolume: boolean;
  canSkip: boolean;
  canRemoveOthers: boolean;
  canManageParty: boolean;
  role: "host" | "guest" | "anonymous";
  /** True when an active Party restricts non-host members to queue-end only */
  partyLocksPlayNow?: boolean;
}

export function permissionsFor(
  token: TokenRecord | null,
  opts: { partyActive?: boolean } = {}
): EffectivePermissions {
  const partyActive = Boolean(opts.partyActive);

  if (token?.role === "host") {
    return {
      canPlayNow: true,
      canAddToQueue: true,
      canPlayNext: true,
      canControlPlayback: true,
      canControlVolume: true,
      canSkip: true,
      canRemoveOthers: true,
      canManageParty: true,
      role: "host",
      partyLocksPlayNow: false,
    };
  }

  if (token?.role === "guest") {
    return {
      canPlayNow: false,
      canAddToQueue: true,
      canPlayNext: false,
      canControlPlayback: false,
      canControlVolume: false,
      canSkip: false,
      canRemoveOthers: false,
      canManageParty: false,
      role: "guest",
      partyLocksPlayNow: true,
    };
  }

  // No party token = Laravel / LAN UI member
  if (partyActive) {
    // ADR-015: Pista may only append to queue while Party is live
    return {
      canPlayNow: false,
      canAddToQueue: true,
      canPlayNext: false,
      canControlPlayback: false,
      canControlVolume: false,
      canSkip: false,
      canRemoveOthers: false,
      canManageParty: false,
      role: "anonymous",
      partyLocksPlayNow: true,
    };
  }

  return {
    canPlayNow: true,
    canAddToQueue: true,
    canPlayNext: true,
    canControlPlayback: true,
    canControlVolume: true,
    canSkip: true,
    canRemoveOthers: true,
    canManageParty: true,
    role: "anonymous",
    partyLocksPlayNow: false,
  };
}
