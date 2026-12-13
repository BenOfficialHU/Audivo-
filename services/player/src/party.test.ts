import assert from "assert";
import { permissionsFor } from "./party/permissions";
import { TokenStore } from "./party/tokens";

function ok(name: string, cond: boolean): void {
  assert.ok(cond, name);
  console.log("ok", name);
}

{
  const guest = permissionsFor({
    id: "g",
    role: "guest",
    partyCode: "ABC",
    expiresAt: Date.now() + 10000,
    revoked: false,
    guestId: "1",
  });
  ok("guest cannot play now", guest.canPlayNow === false);
  ok("guest cannot volume", guest.canControlVolume === false);
  ok("guest can queue", guest.canAddToQueue === true);
}

{
  const host = permissionsFor({
    id: "h",
    role: "host",
    partyCode: "ABC",
    expiresAt: Date.now() + 10000,
    revoked: false,
  });
  ok("host can control", host.canControlPlayback && host.canManageParty);
}

{
  const member = permissionsFor(null, { partyActive: true });
  ok("member during party cannot play now", member.canPlayNow === false);
  ok("member during party can queue", member.canAddToQueue === true);
  ok("member during party cannot skip", member.canSkip === false);
}

{
  const free = permissionsFor(null, { partyActive: false });
  ok("no party full control", free.canPlayNow && free.canSkip);
}

{
  const store = new TokenStore();
  const { token } = store.create({ role: "guest", partyCode: "X", guestId: "1", ttlMs: 1000 });
  ok("token resolves", store.resolve(token)?.role === "guest");
  store.revoke(token);
  ok("token revoked", store.resolve(token) === null);
}

{
  const store = new TokenStore();
  const { token } = store.create({ role: "host", partyCode: "Y", ttlMs: -1 });
  ok("expired token null", store.resolve(token) === null);
}

console.log("party permission/token tests passed");
