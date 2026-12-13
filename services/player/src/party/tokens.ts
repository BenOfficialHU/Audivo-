import crypto from "crypto";

export interface TokenRecord {
  id: string;
  role: "host" | "guest";
  partyCode: string;
  guestId?: string;
  expiresAt: number;
  revoked: boolean;
}

export class TokenStore {
  private tokens = new Map<string, TokenRecord>();

  create(opts: {
    role: "host" | "guest";
    partyCode: string;
    guestId?: string;
    ttlMs: number;
  }): { token: string; record: TokenRecord } {
    const id = crypto.randomBytes(24).toString("hex");
    const record: TokenRecord = {
      id,
      role: opts.role,
      partyCode: opts.partyCode,
      guestId: opts.guestId,
      expiresAt: Date.now() + opts.ttlMs,
      revoked: false,
    };
    this.tokens.set(id, record);
    return { token: id, record };
  }

  resolve(token: string | undefined | null): TokenRecord | null {
    if (!token) return null;
    const rec = this.tokens.get(token);
    if (!rec || rec.revoked) return null;
    if (Date.now() > rec.expiresAt) {
      rec.revoked = true;
      return null;
    }
    return rec;
  }

  revoke(tokenId: string): void {
    const rec = this.tokens.get(tokenId);
    if (rec) rec.revoked = true;
  }

  revokeParty(partyCode: string): void {
    for (const rec of this.tokens.values()) {
      if (rec.partyCode === partyCode) rec.revoked = true;
    }
  }

  /** Restore host token id after restart (same id as persisted). */
  restoreHost(tokenId: string, partyCode: string, ttlMs: number): void {
    this.tokens.set(tokenId, {
      id: tokenId,
      role: "host",
      partyCode,
      expiresAt: Date.now() + ttlMs,
      revoked: false,
    });
  }
}
