import os from "os";

function isLoopbackBase(url: string): boolean {
  try {
    const u = new URL(url);
    return u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "::1";
  } catch {
    return /localhost|127\.0\.0\.1/i.test(url);
  }
}

/** First non-internal IPv4 (LAN) — for phone QR on the same Wi‑Fi. */
export function detectLanIpv4(): string | null {
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      const family = String(net.family);
      if ((family === "IPv4" || family === "4") && !net.internal) {
        return net.address;
      }
    }
  }
  return null;
}

/**
 * Public URL for Party QR / guest links.
 * - Explicit non-loopback PUBLIC_BASE_URL wins (e.g. https://music.bnetwork.hu)
 * - "auto" / empty / localhost → LAN IP:port (dev; phones cannot use 127.0.0.1)
 * - PLAYER_PAGE_URL stays on localhost for YouTube embeds (separate concern)
 */
export function resolvePublicBaseUrl(port: number): string {
  const raw = (process.env.PUBLIC_BASE_URL || "").trim().replace(/\/$/, "");
  const productionFallback = (
    process.env.PUBLIC_BASE_URL_PRODUCTION ||
    "https://music.bnetwork.hu"
  ).replace(/\/$/, "");

  if (raw && raw.toLowerCase() !== "auto" && !isLoopbackBase(raw)) {
    return raw;
  }

  const nodeEnv = (process.env.APP_ENV || process.env.NODE_ENV || "").toLowerCase();
  if (nodeEnv === "production") {
    return productionFallback;
  }

  const lan = detectLanIpv4();
  if (lan) return `http://${lan}:${port}`;

  if (raw && raw.toLowerCase() !== "auto") return raw;
  return `http://127.0.0.1:${port}`;
}
