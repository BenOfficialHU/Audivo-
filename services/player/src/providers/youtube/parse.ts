/** Parse ISO-8601 duration (PT#H#M#S) from YouTube videos.list */
export function parseIso8601Duration(iso: string | undefined | null): number | null {
  if (!iso || typeof iso !== "string") return null;
  const m = iso.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!m) return null;
  const h = Number(m[1] || 0);
  const min = Number(m[2] || 0);
  const s = Number(m[3] || 0);
  return h * 3600 + min * 60 + s;
}

/**
 * Best-effort title → artist split. Never invents artist from channel.
 * Patterns: "Artist - Title", "Artist – Title", "Artist — Title"
 */
export function splitTitleArtist(title: string): { title: string; artist: string | null } {
  const cleaned = title.replace(/\s+/g, " ").trim();
  const parts = cleaned.split(/\s[-–—]\s/);
  if (parts.length >= 2) {
    const artist = parts[0].trim();
    const rest = parts.slice(1).join(" - ").trim();
    if (artist.length >= 2 && rest.length >= 2) {
      return { title: rest, artist };
    }
  }
  return { title: cleaned, artist: null };
}

export function pickThumbnail(
  thumbs?: Record<string, { url?: string }> | null
): string | null {
  if (!thumbs) return null;
  return (
    thumbs.maxres?.url ||
    thumbs.standard?.url ||
    thumbs.high?.url ||
    thumbs.medium?.url ||
    thumbs.default?.url ||
    null
  );
}
