import assert from "assert";
import { extractYoutubeId } from "./youtube-id";

const cases: Array<[string, string | null]> = [
  ["dQw4w9WgXcQ", "dQw4w9WgXcQ"],
  ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
  ["https://youtu.be/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
  ["https://www.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
  ["https://www.youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
  ["https://example.com/watch?v=dQw4w9WgXcQ", null],
  ["not-a-vid", null],
  ["short", null],
  ["", null],
];

let failed = 0;
for (const [input, expected] of cases) {
  const got = extractYoutubeId(input);
  try {
    assert.strictEqual(got, expected, `input=${input}`);
    console.log("ok", JSON.stringify(input), "→", got);
  } catch (err) {
    failed += 1;
    console.error("fail", err);
  }
}

if (failed) {
  process.exit(1);
}
console.log("extractYoutubeId tests passed");
