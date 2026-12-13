/**
 * Reusable music search UI (Party / admin / playlists later).
 * Mount: MusicSearch.mount(rootEl, options)
 */
(function (global) {
  const RECENT_KEY = "bn_music_recent_searches";
  const RECENT_MAX = 8;

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtDuration(sec) {
    if (sec == null || Number.isNaN(sec)) return "—";
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, "0")}`;
  }

  function loadRecent() {
    try {
      const raw = localStorage.getItem(RECENT_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
    } catch {
      return [];
    }
  }

  function saveRecent(query) {
    const q = query.trim();
    if (!q) return;
    const next = [q, ...loadRecent().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, RECENT_MAX);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  }

  function providerBadges(providers) {
    const set = new Set(providers || []);
    const parts = [];
    if (set.has("youtube")) parts.push(`<span class="badge badge-xs badge-ghost">YouTube</span>`);
    if (set.has("spotify")) parts.push(`<span class="badge badge-xs badge-success badge-outline">Spotify</span>`);
    if (!parts.length) parts.push(`<span class="badge badge-xs badge-ghost">YouTube</span>`);
    return `<span class="inline-flex flex-wrap gap-1 mt-1">${parts.join("")}</span>`;
  }

  function toast(message, type = "info") {
    if (global.BnToast?.toast) return global.BnToast.toast(message, type);
    // Fallback if bn-toast.js not loaded
    if (global.BnToast?.show) return global.BnToast.show(message, type);
    console.warn("[bn]", type, message);
  }

  /**
   * @param {HTMLElement} root
   * @param {{
   *   onQueueAdd?: (payload: object) => Promise<void>,
   *   onPlaylistAdd?: (playlistId: string, placement: string) => Promise<void>,
   *   permissions?: { canPlayNow?: boolean, canAddToQueue?: boolean, canPlayNext?: boolean },
   *   showUrlFallback?: boolean
   * }} options
   */
  function mount(root, options = {}) {
    const permissions = {
      canPlayNow: true,
      canAddToQueue: true,
      canPlayNext: true,
      ...(options.permissions || {}),
    };
    const apiBase = String(options.apiBase || "").replace(/\/$/, "");
    const searchPath = options.searchPath || "/api/search";
    const statusPath = options.statusPath || "/api/search/status";

    let searchSeq = 0;
    let nextPageToken = null;
    let lastQuery = "";
    let busy = false;
    let preferredProvider = "youtube";
    let spotifyConfigured = false;

    root.innerHTML = `
      <div class="bn-search" data-bn-search>
        <form class="bn-search-form flex gap-2" autocomplete="off">
          <label class="input input-bordered flex items-center gap-2 flex-1 min-w-0">
            <i class="fa-solid fa-magnifying-glass opacity-60 shrink-0" aria-hidden="true"></i>
            <input name="q" type="search" class="grow min-w-0 bg-transparent outline-none" placeholder="Keresés: előadó, szám, hangulat…" enterkeyhint="search" />
            <button type="button" class="bn-clear btn btn-ghost btn-xs px-1 hidden" aria-label="Törlés" title="Törlés"><i class="fa-solid fa-xmark"></i></button>
          </label>
          <button type="submit" class="btn btn-primary shrink-0 gap-2"><i class="fa-solid fa-magnifying-glass"></i> Keresés</button>
        </form>
        <div class="bn-search-meta mt-2 flex flex-wrap items-center gap-2 text-xs opacity-70">
          <span class="bn-search-status"></span>
          <label class="label cursor-pointer gap-2 py-0">
            <input type="checkbox" class="bn-music-cat checkbox checkbox-xs" />
            <span class="label-text text-xs opacity-80">Csak zenei kategória</span>
          </label>
        </div>
        <div class="bn-recent mt-3 flex flex-wrap gap-2"></div>
        <div class="bn-results mt-4 space-y-2"></div>
        <div class="bn-more mt-3 hidden">
          <button type="button" class="btn btn-ghost btn-sm w-full">További találatok</button>
        </div>
        ${
          options.showUrlFallback !== false
            ? `<details class="mt-4 opacity-80">
                <summary class="cursor-pointer text-sm">YouTube URL közvetlen hozzáadása</summary>
                <form class="bn-url-form mt-2 flex flex-col sm:flex-row gap-2">
                  <input name="url" type="url" class="input input-bordered input-sm w-full" placeholder="https://www.youtube.com/watch?v=…" />
                  <button type="submit" class="btn btn-sm btn-ghost shrink-0">Sorba</button>
                </form>
              </details>`
            : ""
        }
      </div>
    `;

    const form = root.querySelector(".bn-search-form");
    const input = form.querySelector('input[name="q"]');
    const clearBtn = root.querySelector(".bn-clear");
    const results = root.querySelector(".bn-results");
    const recentEl = root.querySelector(".bn-recent");
    const statusEl = root.querySelector(".bn-search-status");
    const moreWrap = root.querySelector(".bn-more");
    const moreBtn = moreWrap.querySelector("button");
    const musicCat = root.querySelector(".bn-music-cat");
    const urlForm = root.querySelector(".bn-url-form");

    function syncClear() {
      clearBtn.classList.toggle("hidden", !input.value);
    }

    function renderRecent() {
      const items = loadRecent();
      if (!items.length) {
        recentEl.innerHTML = "";
        return;
      }
      recentEl.innerHTML = `<span class="text-xs opacity-60 w-full">Korábbi keresések</span>` +
        items
          .map(
            (q) =>
              `<button type="button" class="btn btn-xs btn-ghost border border-base-content/10" data-recent="${escapeHtml(q)}">${escapeHtml(q)}</button>`
          )
          .join("");
    }

    function skeleton(n = 5) {
      results.innerHTML = Array.from({ length: n })
        .map(
          () => `
        <div class="flex gap-3 items-center animate-pulse rounded-xl bg-base-300/30 p-2">
          <div class="w-14 h-14 rounded-lg bg-base-300"></div>
          <div class="flex-1 space-y-2">
            <div class="h-3 bg-base-300 rounded w-3/4"></div>
            <div class="h-3 bg-base-300 rounded w-1/2"></div>
          </div>
        </div>`
        )
        .join("");
    }

    function emptyState(message) {
      results.innerHTML = `<div class="rounded-xl border border-dashed border-base-content/15 p-6 text-center text-sm opacity-70">${escapeHtml(message)}</div>`;
    }

    function trackSubtitle(track) {
      if (track.artist) return track.artist;
      if (track.channelTitle) {
        return track.provider === "spotify"
          ? track.channelTitle
          : `Csatorna: ${track.channelTitle}`;
      }
      return track.provider === "spotify" ? "Spotify" : "YouTube";
    }

    function renderItems(items, append) {
      if (!append) results.innerHTML = "";
      if (!items.length && !append) {
        emptyState("Nincs találat. Próbálj másik keresést vagy illessz be YouTube URL-t.");
        return;
      }

      const html = items
        .map((item) => {
          if (item.kind === "playlist") {
            const p = item.playlist;
            return `
            <article class="bn-result flex gap-3 items-center rounded-xl bg-base-300/35 p-2" data-kind="playlist" data-id="${escapeHtml(p.providerPlaylistId)}">
              <img src="${escapeHtml(p.thumbnailUrl || "")}" alt="" class="w-14 h-14 rounded-lg object-cover bg-base-300 shrink-0" loading="lazy" onerror="this.style.opacity=0.2" />
              <div class="min-w-0 flex-1">
                <p class="font-medium truncate">${escapeHtml(p.title)}</p>
                <p class="text-xs opacity-60 truncate">Lejátszási lista · ${p.itemCount != null ? p.itemCount + " tétel" : "YouTube"} · ${escapeHtml(p.channelTitle || "")}</p>
                <span class="badge badge-xs badge-ghost mt-1">YouTube</span>
              </div>
              <div class="flex flex-col gap-1 shrink-0">
                ${permissions.canAddToQueue ? `<button type="button" class="btn btn-xs btn-primary" data-action="playlist-queue">Hozzáadás</button>` : ""}
              </div>
            </article>`;
          }

          const t = item.track;
          const providers = item.providers || [t.provider || "youtube"];
          const availability = item.availability || { [t.provider || "youtube"]: t };
          const hasYt = Boolean(availability.youtube);
          const hasSp = Boolean(availability.spotify);
          // encodeURIComponent keeps Hungarian accents intact (dataset HTML attrs can corrupt them)
          const payload = encodeURIComponent(
            JSON.stringify({
              title: t.title,
              artist: t.artist || null,
              channelTitle: t.channelTitle || null,
              durationSec: t.durationSec ?? null,
              thumbnailUrl: t.thumbnailUrl || null,
              providers,
              availability: {
                youtube: availability.youtube
                  ? {
                      videoId: availability.youtube.providerTrackId,
                      title: availability.youtube.title,
                      artist: availability.youtube.artist || null,
                      channelTitle: availability.youtube.channelTitle || null,
                      durationSec: availability.youtube.durationSec ?? null,
                      thumbnailUrl: availability.youtube.thumbnailUrl || null,
                      provider: "youtube",
                    }
                  : null,
                spotify: availability.spotify
                  ? {
                      spotifyTrackId: availability.spotify.providerTrackId,
                      title: availability.spotify.title,
                      artist: availability.spotify.artist || null,
                      channelTitle: availability.spotify.channelTitle || null,
                      durationSec: availability.spotify.durationSec ?? null,
                      thumbnailUrl: availability.spotify.thumbnailUrl || null,
                      provider: "spotify",
                    }
                  : null,
              },
            })
          );
          const dualChooser =
            hasYt && hasSp
              ? `<div class="dropdown dropdown-end">
                  <div class="tooltip tooltip-left" data-tip="Szolgáltató"><button tabindex="0" type="button" class="btn btn-xs btn-ghost" aria-label="Szolgáltató"><i class="fa-solid fa-shuffle"></i></button></div>
                  <ul tabindex="0" class="dropdown-content menu bg-base-200 rounded-box z-20 w-52 p-2 shadow">
                    <li><button type="button" data-action="play-now" data-pick="youtube">YouTube lejátszás</button></li>
                    <li><button type="button" data-action="queue" data-pick="youtube">YouTube várólista</button></li>
                    <li><button type="button" data-action="play-now" data-pick="spotify">Spotify (Connect hamarosan)</button></li>
                  </ul>
                </div>`
              : "";
          return `
          <article class="bn-result flex gap-3 items-center rounded-xl bg-base-300/35 p-2 cursor-pointer hover:bg-base-300/55 transition-colors" data-kind="track" data-payload="${payload}" role="button" tabindex="0" title="Kattints a lejátszáshoz">
            <img src="${escapeHtml(t.thumbnailUrl || "")}" alt="" class="w-14 h-14 rounded-lg object-cover bg-base-300 shrink-0" loading="lazy" onerror="this.style.opacity=0.2" />
            <div class="min-w-0 flex-1">
              <p class="font-medium truncate">${escapeHtml(t.title)}</p>
              <p class="text-xs opacity-60 truncate">${escapeHtml(trackSubtitle(t))} · ${fmtDuration(t.durationSec)}</p>
              ${providerBadges(providers)}
            </div>
            <div class="flex items-center gap-1 shrink-0">
              ${permissions.canPlayNow ? `<div class="tooltip tooltip-left" data-tip="Lejátszás most"><button type="button" class="btn btn-xs btn-primary" data-action="play-now" aria-label="Lejátszás"><i class="fa-solid fa-play"></i></button></div>` : ""}
              ${permissions.canAddToQueue ? `<div class="tooltip tooltip-left" data-tip="Várólistához"><button type="button" class="btn btn-xs btn-ghost" data-action="queue" aria-label="Várólistához"><i class="fa-solid fa-plus"></i></button></div>` : ""}
              ${dualChooser}
              <div class="dropdown dropdown-end">
                <div class="tooltip tooltip-left" data-tip="További műveletek"><button tabindex="0" type="button" class="btn btn-xs btn-ghost" aria-label="További műveletek"><i class="fa-solid fa-ellipsis-vertical"></i></button></div>
                <ul tabindex="0" class="dropdown-content menu bg-base-200 rounded-box z-20 w-48 p-2 shadow">
                  ${permissions.canPlayNext ? `<li><button type="button" data-action="play-next">Lejátszás következőként</button></li>` : ""}
                  ${permissions.canAddToQueue ? `<li><button type="button" data-action="queue">Várólistához</button></li>` : ""}
                  ${permissions.canPlayNow ? `<li><button type="button" data-action="play-now">Azonnali lejátszás</button></li>` : ""}
                </ul>
              </div>
            </div>
          </article>`;
        })
        .join("");

      if (append) results.insertAdjacentHTML("beforeend", html);
      else results.innerHTML = html;
    }

    async function runSearch(query, { append = false } = {}) {
      const q = query.trim();
      if (!q) return;
      if (busy && !append) return;

      const seq = ++searchSeq;
      busy = true;
      lastQuery = q;
      if (!append) {
        nextPageToken = null;
        skeleton();
        saveRecent(q);
        renderRecent();
      }
      statusEl.textContent = append ? "További találatok…" : "Keresés…";
      moreWrap.classList.add("hidden");

      try {
        const params = new URLSearchParams({
          q,
          type: "all",
          maxResults: "12",
        });
        if (musicCat.checked) params.set("musicCategory", "1");
        if (append && nextPageToken) params.set("pageToken", nextPageToken);

        const t0 = performance.now();
        const res = await fetch(`${apiBase}${searchPath}?${params}`);
        const data = await res.json();
        if (seq !== searchSeq) return; // stale response

        if (!res.ok) {
          const msg =
            data.message ||
            (data.error === "missing_api_key"
              ? "Hiányzik a YOUTUBE_API_KEY. Állítsd be a .env fájlban."
              : data.error === "quota_exceeded"
                ? "A YouTube API napi kvótája elfogyott."
                : "A keresés sikertelen.");
          emptyState(msg);
          statusEl.textContent = "";
          toast(msg, "error");
          return;
        }

        const took = Math.round(performance.now() - t0);
        nextPageToken = data.nextPageToken || null;
        if (typeof data.spotifyConfigured === "boolean") spotifyConfigured = data.spotifyConfigured;
        renderItems(data.items || [], append);
        const used = Array.isArray(data.providersUsed) ? data.providersUsed : [];
        const dual =
          used.includes("youtube") && used.includes("spotify")
            ? "YT+Spotify"
            : used.includes("spotify")
              ? "Spotify"
              : data.source === "cache"
                ? "Gyorsítótár"
                : data.source === "direct"
                  ? "Közvetlen videó"
                  : data.source === "live"
                    ? "YouTube élő"
                    : "Keresés";
        statusEl.textContent = `${dual} · ${data.tookMs ?? took} ms`;
        moreWrap.classList.toggle("hidden", !nextPageToken);
      } catch (err) {
        if (seq !== searchSeq) return;
        emptyState("Hálózati hiba a keresés közben.");
        toast(String(err.message || err), "error");
      } finally {
        if (seq === searchSeq) busy = false;
      }
    }

    function resolveTrackPayload(base, placement, pick) {
      const avail = base.availability || {};
      // Explicit user pick from chooser wins; otherwise preferred, then playable fallback.
      let want = pick || preferredProvider || "youtube";
      if (want === "spotify" && !pick) {
        // Connect not ready: auto-fallback to YouTube when a pair exists
        if (avail.youtube) want = "youtube";
      }
      if (want === "spotify" && !avail.spotify) want = "youtube";
      if (want === "youtube" && !avail.youtube) want = "spotify";

      if (want === "spotify" || (!avail.youtube && avail.spotify)) {
        const sp = avail.spotify || {};
        return {
          provider: "spotify",
          spotifyTrackId: sp.spotifyTrackId,
          title: sp.title || base.title,
          artist: sp.artist || base.artist || null,
          channelTitle: sp.channelTitle || null,
          durationSec: sp.durationSec ?? null,
          thumbnailUrl: sp.thumbnailUrl || null,
          placement,
          _spotifyOnly: true,
        };
      }

      const yt = avail.youtube || {};
      return {
        provider: "youtube",
        videoId: yt.videoId || base.videoId,
        title: yt.title || base.title,
        artist: yt.artist || base.artist || null,
        channelTitle: yt.channelTitle || base.channelTitle || null,
        durationSec: yt.durationSec ?? base.durationSec ?? null,
        thumbnailUrl: yt.thumbnailUrl || base.thumbnailUrl || null,
        placement,
      };
    }

    function trackPayloadFromEl(article, placement, pick) {
      let base = {};
      try {
        if (article.dataset.payload) {
          base = JSON.parse(decodeURIComponent(article.dataset.payload));
        }
      } catch (_) {
        base = {
          videoId: article.dataset.videoId,
          title: article.dataset.title,
          artist: article.dataset.artist || null,
          channelTitle: article.dataset.channel || null,
          durationSec: article.dataset.duration ? Number(article.dataset.duration) : null,
          thumbnailUrl: article.dataset.thumb || null,
          availability: {
            youtube: {
              videoId: article.dataset.videoId,
              title: article.dataset.title,
              provider: "youtube",
            },
          },
        };
      }
      if (base.availability) return resolveTrackPayload(base, placement, pick);
      return { ...base, provider: base.provider || "youtube", placement };
    }

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      runSearch(input.value);
    });

    input.addEventListener("input", syncClear);
    clearBtn.addEventListener("click", () => {
      input.value = "";
      syncClear();
      results.innerHTML = "";
      statusEl.textContent = "";
      moreWrap.classList.add("hidden");
      nextPageToken = null;
      input.focus();
    });

    recentEl.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-recent]");
      if (!btn) return;
      input.value = btn.dataset.recent;
      syncClear();
      runSearch(input.value);
    });

    moreBtn.addEventListener("click", () => {
      if (lastQuery && nextPageToken) runSearch(lastQuery, { append: true });
    });

    async function enqueueArticle(article, action, pick) {
      if (article.dataset.kind === "playlist") {
        if (action === "playlist-queue" && options.onPlaylistAdd) {
          await options.onPlaylistAdd(article.dataset.id, "end");
          toast("Lejátszási lista hozzáadva a várólistához", "success");
        }
        return;
      }

      let placement =
        action === "play-now" ? "now" : action === "play-next" ? "next" : "end";
      // Row tap: prefer immediate play when allowed, otherwise queue
      if (action === "row") {
        placement = permissions.canPlayNow ? "now" : "end";
      }
      if (placement === "now" && !permissions.canPlayNow) placement = "end";
      if (placement === "next" && !permissions.canPlayNext) placement = "end";
      if (!options.onQueueAdd) return;

      const payload = trackPayloadFromEl(article, placement, pick);
      if (payload._spotifyOnly || payload.provider === "spotify") {
        toast("Spotify lejátszás Connect után lesz elérhető. Válassz YouTube találatot, ha van.", "info");
        return;
      }

      const result = await options.onQueueAdd(payload);
      if (result && result.pending) {
        toast("Kérés elküldve – házigazda jóváhagyására vár", "info");
      } else if (result && result.queued === false) {
        toast(result.message || "Nem került a listára", "error");
      } else {
        toast(
          placement === "now"
            ? "Lejátszás indítva a központi hangszórón"
            : placement === "next"
              ? "Következőként a listában"
              : "Hozzáadva a várólistához",
          "success"
        );
      }
    }

    results.addEventListener("click", async (e) => {
      if (e.target.closest(".dropdown") && !e.target.closest("[data-action]")) return;
      const btn = e.target.closest("[data-action]");
      const article = e.target.closest(".bn-result");
      if (!article) return;

      try {
        if (btn) {
          await enqueueArticle(article, btn.dataset.action, btn.dataset.pick || null);
          return;
        }
        // Click on the row (not a dedicated button) → play / queue
        if (article.dataset.kind === "track") {
          await enqueueArticle(article, "row");
        }
      } catch (err) {
        toast(String(err.message || err), "error");
      }
    });

    results.addEventListener("keydown", async (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      const article = e.target.closest(".bn-result[data-kind=track]");
      if (!article || e.target.closest("button")) return;
      e.preventDefault();
      try {
        await enqueueArticle(article, "row");
      } catch (err) {
        toast(String(err.message || err), "error");
      }
    });

    if (urlForm) {
      urlForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const url = urlForm.querySelector('[name="url"]').value.trim();
        if (!url || !options.onQueueAdd) return;
        try {
          await options.onQueueAdd({ url, placement: "end" });
          urlForm.reset();
          toast("URL hozzáadva a várólistához", "success");
        } catch (err) {
          toast(String(err.message || err), "error");
        }
      });
    }

    // Load permissions from server if available
    fetch(`${apiBase}${statusPath}`)
      .then((r) => r.json())
      .then((s) => {
        if (s.permissions) Object.assign(permissions, s.permissions);
        if (s.preferredProvider === "spotify" || s.preferredProvider === "youtube") {
          preferredProvider = s.preferredProvider;
        }
        if (typeof s.spotifyConfigured === "boolean") spotifyConfigured = s.spotifyConfigured;
        if (!s.configured && !spotifyConfigured) {
          statusEl.textContent = "API-kulcs nincs beállítva – URL hozzáadás továbbra is működik.";
        } else if (!s.configured) {
          statusEl.textContent = "YouTube kulcs hiányzik – Spotify keresés elérhető lehet.";
        } else if (spotifyConfigured) {
          statusEl.textContent = `Duális keresés kész · preferencia: ${preferredProvider}`;
        }
      })
      .catch(() => {});

    renderRecent();
    syncClear();

    const initialQ = options.initialQuery || root.dataset.query || "";
    if (initialQ) {
      input.value = initialQ;
      syncClear();
      runSearch(initialQ);
    }

    return {
      search: (q) => {
        input.value = q;
        syncClear();
        return runSearch(q);
      },
      setPermissions: (p) => Object.assign(permissions, p),
      toast,
    };
  }

  global.MusicSearch = { mount, toast, loadRecent };
})(window);
