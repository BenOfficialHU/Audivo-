const YOUTUBE_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

export function extractYoutubeId(input: string): string | null {
  const trimmed = input.trim();
  if (YOUTUBE_ID_RE.test(trimmed)) return trimmed;

  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtu.be")) {
      const id = url.pathname.replace(/^\//, "").slice(0, 11);
      return YOUTUBE_ID_RE.test(id) ? id : null;
    }
    if (url.hostname.includes("youtube.com")) {
      const v = url.searchParams.get("v");
      if (v && YOUTUBE_ID_RE.test(v)) return v;
      const shorts = url.pathname.match(/\/shorts\/([a-zA-Z0-9_-]{11})/);
      if (shorts) return shorts[1];
      const embed = url.pathname.match(/\/embed\/([a-zA-Z0-9_-]{11})/);
      if (embed) return embed[1];
      const list = url.searchParams.get("list");
      if (list && !v) {
        // playlist URL without video – not a video id
        return null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function extractYoutubePlaylistId(input: string): string | null {
  const trimmed = input.trim();
  if (/^PL[\w-]{10,}$/i.test(trimmed) || /^OLAK5uy_[\w-]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const url = new URL(trimmed);
    if (url.hostname.includes("youtube.com")) {
      const list = url.searchParams.get("list");
      if (list) return list;
    }
  } catch {
    return null;
  }
  return null;
}
