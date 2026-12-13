import fs from "fs";
import path from "path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { log } from "./logger";
import type { PlaybackStatus } from "./types";

export interface YtPlayerSnapshot {
  ready: boolean;
  status: PlaybackStatus;
  videoId: string | null;
  title: string;
  positionSec: number;
  durationSec: number;
  volume: number;
  muted: boolean;
  error: string | null;
  errorCode?: number | null;
}

const YT_STATE_MAP: Record<number, PlaybackStatus> = {
  [-1]: "idle",
  [0]: "ended",
  [1]: "playing",
  [2]: "paused",
  [3]: "buffering",
  [5]: "idle",
};

export function isBrowserClosedError(err: unknown): boolean {
  const msg = String(err);
  return (
    msg.includes("has been closed") ||
    msg.includes("Target page, context or browser") ||
    msg.includes("youtube_browser_not_ready") ||
    msg.includes("browser_disconnected")
  );
}

/** Prefer a real browser channel — bundled Chromium is often blocked by YouTube embeds. */
function resolveBrowserChannel(): string | undefined {
  const fromEnv = (process.env.BROWSER_CHANNEL || "").trim();
  if (fromEnv === "chromium" || fromEnv === "none") return undefined;
  if (fromEnv) return fromEnv;

  const candidates: Array<{ channel: string; paths: string[] }> = [
    {
      channel: "msedge",
      paths: [
        "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
        "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
      ],
    },
    {
      channel: "chrome",
      paths: [
        "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
        "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
        path.join(process.env.LOCALAPPDATA || "", "Google", "Chrome", "Application", "chrome.exe"),
      ],
    },
  ];

  for (const c of candidates) {
    if (c.paths.some((p) => p && fs.existsSync(p))) return c.channel;
  }
  return undefined;
}

/**
 * Playwright serializes functions into the page. Under tsx those functions can
 * reference a helper `__name` that does not exist in the browser — use strings.
 */
export class YoutubeBrowserPlayer {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private ready = false;
  private starting: Promise<void> | null = null;
  private intentionalClose = false;
  private userDataDir: string;
  private playerPageUrl: string;
  private headless: boolean;

  constructor(opts: { userDataDir: string; playerPageUrl: string; headless?: boolean }) {
    this.userDataDir = opts.userDataDir;
    this.playerPageUrl = opts.playerPageUrl;
    this.headless = opts.headless ?? false;
  }

  async start(): Promise<void> {
    if (this.starting) return this.starting;
    this.starting = this.openBrowser().finally(() => {
      this.starting = null;
    });
    return this.starting;
  }

  /** Re-open Edge/Chromium if the user (or OS) closed the host window. */
  async ensureAlive(): Promise<void> {
    if (this.ready && this.page && !this.page.isClosed()) return;
    log.warn("browser_reopen", { reason: "page_or_context_gone" });
    try {
      await this.close();
    } catch (_) {}
    await this.start();
  }

  private async openBrowser(): Promise<void> {
    const t0 = Date.now();
    const channel = resolveBrowserChannel();
    this.intentionalClose = false;
    this.ready = false;

    log.info("browser_start", {
      userDataDir: this.userDataDir,
      headless: this.headless,
      channel: channel || "chromium",
      playerPageUrl: this.playerPageUrl,
    });

    this.context = await chromium.launchPersistentContext(this.userDataDir, {
      headless: this.headless,
      channel,
      args: [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        "--autoplay-policy=no-user-gesture-required",
        "--disable-features=TranslateUI",
        "--disable-blink-features=AutomationControlled",
      ],
      ignoreDefaultArgs: ["--mute-audio", "--enable-automation"],
      viewport: { width: 1280, height: 720 },
      locale: "hu-HU",
      extraHTTPHeaders: {
        "Accept-Language": "hu-HU,hu;q=0.9,en-US;q=0.8,en;q=0.7",
      },
    });

    await this.context.addInitScript(
      "Object.defineProperty(navigator, 'webdriver', { get: () => undefined });"
    );

    this.browser = this.context.browser();
    this.page = this.context.pages()[0] ?? (await this.context.newPage());

    this.context.on("close", () => {
      if (this.intentionalClose) return;
      log.warn("browser_context_closed");
      this.ready = false;
      this.page = null;
      this.context = null;
      this.browser = null;
    });

    this.page.on("close", () => {
      if (this.intentionalClose) return;
      log.warn("browser_page_closed");
      this.ready = false;
    });

    this.page.on("console", (msg) => {
      const text = msg.text();
      if (text.includes("[yt-host]")) {
        log.info("yt_host_console", { text });
      }
    });

    this.page.on("pageerror", (err) => {
      log.error("yt_page_error", { error: String(err) });
    });

    await this.page.goto(this.playerPageUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
    await this.waitForApi(90_000);
    this.ready = true;
    log.timing("browser_ready", Date.now() - t0, { channel: channel || "chromium" });
  }

  private async waitForApi(timeoutMs: number): Promise<void> {
    if (!this.page) throw new Error("page_not_initialized");
    await this.page.waitForFunction(
      "window.__ytHostReady === true",
      null,
      { timeout: timeoutMs }
    );
  }

  isReady(): boolean {
    return this.ready && !!this.page && !this.page.isClosed();
  }

  async loadVideo(videoId: string): Promise<void> {
    await this.ensureAlive();
    const page = this.requirePage();
    const t0 = Date.now();
    log.info("yt_load_video", { videoId });
    try {
      // Expression form (not a function) — tsx must not inject __name into the page.
      await page.evaluate(`window.__ytLoad(${JSON.stringify(videoId)})`);

      const snap = await this.getSnapshot();
      if (snap.error) {
        throw new Error(snap.error);
      }

      log.timing("yt_load_video", Date.now() - t0, { videoId, status: snap.status });
    } catch (err) {
      if (isBrowserClosedError(err)) {
        await this.ensureAlive();
        throw new Error("browser_disconnected");
      }
      log.error("yt_load_video_failed", { videoId, error: String(err), ms: Date.now() - t0 });
      throw err;
    }
  }

  async play(): Promise<void> {
    await this.ensureAlive();
    const page = this.requirePage();
    const t0 = Date.now();
    await page.evaluate(`window.__ytPlay()`);
    log.timing("yt_play", Date.now() - t0);
  }

  async pause(): Promise<void> {
    await this.ensureAlive();
    const page = this.requirePage();
    const t0 = Date.now();
    await page.evaluate(`window.__ytPause()`);
    log.timing("yt_pause", Date.now() - t0);
  }

  async stop(): Promise<void> {
    if (!this.isReady()) return;
    const page = this.requirePage();
    await page.evaluate(`window.__ytStop()`);
  }

  async setVolume(volume: number): Promise<void> {
    await this.ensureAlive();
    const page = this.requirePage();
    const v = Math.max(0, Math.min(100, Math.round(volume)));
    const t0 = Date.now();
    await page.evaluate(`window.__ytSetVolume(${v})`);
    log.timing("yt_set_volume", Date.now() - t0, { volume: v });
  }

  async setMuted(muted: boolean): Promise<void> {
    await this.ensureAlive();
    const page = this.requirePage();
    await page.evaluate(`window.__ytSetMuted(${muted ? "true" : "false"})`);
  }

  async seekTo(seconds: number): Promise<void> {
    await this.ensureAlive();
    const page = this.requirePage();
    await page.evaluate(`window.__ytSeekTo(${Number(seconds) || 0})`);
  }

  async getSnapshot(): Promise<YtPlayerSnapshot> {
    if (!this.isReady()) {
      return {
        ready: false,
        status: "idle",
        videoId: null,
        title: "Unknown",
        positionSec: 0,
        durationSec: 0,
        volume: 0,
        muted: false,
        error: null,
        errorCode: null,
      };
    }
    const page = this.requirePage();
    const raw = (await page.evaluate(`window.__ytSnapshot()`)) as {
      ready: boolean;
      playerState: number;
      videoId: string | null;
      title: string;
      currentTime: number;
      duration: number;
      volume: number;
      muted: boolean;
      error: string | null;
      errorCode?: number | null;
    };

    return {
      ready: raw.ready,
      status: YT_STATE_MAP[raw.playerState] ?? "idle",
      videoId: raw.videoId,
      title: raw.title,
      positionSec: raw.currentTime,
      durationSec: raw.duration,
      volume: raw.volume,
      muted: raw.muted,
      error: raw.error,
      errorCode: raw.errorCode ?? null,
    };
  }

  async close(): Promise<void> {
    this.intentionalClose = true;
    this.ready = false;
    try {
      await this.context?.close();
    } catch (err) {
      log.warn("browser_close_error", { error: String(err) });
    }
    this.page = null;
    this.context = null;
    this.browser = null;
  }

  private requirePage(): Page {
    if (!this.page || !this.ready || this.page.isClosed()) {
      throw new Error("youtube_browser_not_ready");
    }
    return this.page;
  }
}

export function resolveUserDataDir(base: string): string {
  return path.resolve(base);
}
