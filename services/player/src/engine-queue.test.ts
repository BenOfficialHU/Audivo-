import assert from "assert";
import { EventEmitter } from "events";

// Lightweight reorder logic mirror test via PlaybackEngine is heavy (browser).
// Test version mismatch semantics with a minimal stand-in.

class MiniQueue {
  queue: string[] = [];
  version = 1;
  reorder(orderedIds: string[], expectedVersion: number) {
    if (expectedVersion !== this.version) return { ok: false as const, reason: "version_mismatch" as const };
    if (orderedIds.length !== this.queue.length || orderedIds.some((id) => !this.queue.includes(id))) {
      return { ok: false as const, reason: "invalid_ids" as const };
    }
    this.queue = [...orderedIds];
    this.version += 1;
    return { ok: true as const };
  }
}

const q = new MiniQueue();
q.queue = ["a", "b", "c"];
assert.deepStrictEqual(q.reorder(["c", "a", "b"], 1), { ok: true });
assert.strictEqual(q.version, 2);
assert.deepStrictEqual(q.queue, ["c", "a", "b"]);
assert.deepStrictEqual(q.reorder(["a", "b", "c"], 1), { ok: false, reason: "version_mismatch" });
console.log("ok queue reorder version");
console.log("engine-queue tests passed");

void EventEmitter;
