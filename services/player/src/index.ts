import path from "path";
import { PlaybackEngine } from "./engine";
import { defaultEnvPaths, loadEnvFiles } from "./env";
import { log } from "./logger";
import { PartyManager } from "./party/manager";
import { CatalogSearchService } from "./providers/catalog-search";
import { SpotifySearchService } from "./providers/spotify/search";
import { YoutubeSearchService } from "./providers/youtube/search";
import { createServer } from "./server";
import { resolvePublicBaseUrl } from "./public-url";
import { YoutubeBrowserPlayer } from "./youtube-browser";

loadEnvFiles(defaultEnvPaths());

async function main(): Promise<void> {
  const port = Number(process.env.PORT || 3080);
  const dataDir = process.env.DATA_DIR || path.join(process.cwd(), "data");
  const browserChannel = (process.env.BROWSER_CHANNEL || "").trim() || "auto";
  const profileName =
    browserChannel === "msedge" || browserChannel === "chrome"
      ? browserChannel
      : browserChannel === "chromium" || browserChannel === "none"
        ? "chromium"
        : "browser";
  const chromiumDir =
    process.env.CHROMIUM_USER_DATA || path.join(dataDir, `chromium-${profileName}`);
  const persistPath = process.env.PERSIST_PATH || path.join(dataDir, "player-state.json");
  const partyDataDir = process.env.PARTY_DATA_DIR || path.join(dataDir, "party");
  const publicDir = path.join(__dirname, "..", "public");
  const headless = (process.env.BROWSER_HEADLESS || "false").toLowerCase() === "true";
  // YouTube host must stay on localhost (LAN IP embeds often get error 150).
  const playerPageUrl =
    process.env.PLAYER_PAGE_URL || `http://localhost:${port}/player.html`;
  const youtubeApiKey = process.env.YOUTUBE_API_KEY || "";
  // Party QR / phones: LAN IP in dev, music.bnetwork.hu in production — never localhost.
  const publicBaseUrl = resolvePublicBaseUrl(port);

  log.info("player_boot", {
    port,
    dataDir,
    chromiumDir,
    headless,
    browserChannel,
    tz: process.env.TZ || "unset",
    alsaDevice: process.env.ALSA_DEVICE || "unset",
    youtubeApiConfigured: Boolean(youtubeApiKey),
    publicBaseUrl,
    playerPageUrl,
  });

  const player = new YoutubeBrowserPlayer({
    userDataDir: chromiumDir,
    playerPageUrl,
    headless,
  });

  const engine = new PlaybackEngine(player, persistPath);
  const youtube = new YoutubeSearchService(youtubeApiKey);
  const spotify = new SpotifySearchService();
  const search = new CatalogSearchService(youtube, spotify);
  const party = new PartyManager(engine, partyDataDir, publicBaseUrl);
  const server = createServer(engine, publicDir, search, party);

  await new Promise<void>((resolve) => {
    server.listen(port, "0.0.0.0", () => {
      log.info("http_listen", { port });
      resolve();
    });
  });

  try {
    await engine.init();
    log.info("engine_ready");
  } catch (err) {
    log.error("engine_init_failed", { error: String(err) });
  }

  const shutdown = async (signal: string) => {
    log.info("shutdown", { signal });
    try {
      await engine.shutdown();
    } finally {
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(1), 10_000).unref();
    }
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  log.error("fatal", { error: String(err) });
  process.exit(1);
});
