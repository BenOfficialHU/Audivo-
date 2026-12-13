import fs from "fs";
import path from "path";
import { log } from "./logger";
import type { PersistedSnapshot } from "./types";

export function loadSnapshot(filePath: string): PersistedSnapshot | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, "utf8");
    return JSON.parse(raw) as PersistedSnapshot;
  } catch (err) {
    log.warn("persist_load_failed", { error: String(err) });
    return null;
  }
}

export function saveSnapshot(filePath: string, snapshot: PersistedSnapshot): void {
  try {
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), "utf8");
    fs.renameSync(tmp, filePath);
  } catch (err) {
    log.error("persist_save_failed", { error: String(err) });
  }
}
