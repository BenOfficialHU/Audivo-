import assert from "assert";
import { normalizeSearchQuery } from "./providers/cache";
import { parseIso8601Duration, splitTitleArtist } from "./providers/youtube/parse";
import { extractYoutubeId, extractYoutubePlaylistId } from "./youtube-id";

function ok(name: string, cond: boolean): void {
  assert.ok(cond, name);
  console.log("ok", name);
}

ok("PT3M22S", parseIso8601Duration("PT3M22S") === 202);
ok("PT1H2M3S", parseIso8601Duration("PT1H2M3S") === 3723);
ok("PT45S", parseIso8601Duration("PT45S") === 45);
ok("invalid duration", parseIso8601Duration("foo") === null);

{
  const a = splitTitleArtist("Republic - Szállj el kismadár");
  ok("split artist", a.artist === "Republic" && a.title === "Szállj el kismadár");
}
{
  const b = splitTitleArtist("Random title without artist");
  ok("no fake artist", b.artist === null && b.title === "Random title without artist");
}

ok("accent normalize", normalizeSearchQuery("  Halott   Pénz ") === "halott pénz");
ok("yt id", extractYoutubeId("dQw4w9WgXcQ") === "dQw4w9WgXcQ");
ok(
  "playlist id from url",
  extractYoutubePlaylistId("https://www.youtube.com/playlist?list=PLtest1234567890") === "PLtest1234567890"
);

console.log("parse/search helper tests passed");
