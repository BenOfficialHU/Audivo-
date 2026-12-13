(function () {
  const playerBase = (window.BN && BN.playerPublicUrl) || "";
  // Controls go through Laravel ACL (player-api); Socket.IO stays on the player.
  const controlBase = "";
  const STATUS_HU = {
    idle: "Nincs aktív lejátszás",
    loading: "Betöltés",
    buffering: "Pufferelés",
    playing: "Lejátszás alatt",
    paused: "Szüneteltetve",
    error: "Hiba",
  };

  function fmt(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function statusLabel(status) {
    return STATUS_HU[status] || status || "";
  }

  let state = null;
  let seeking = false;
  let volTimer = null;

  async function control(path, body = {}) {
    const mapped = path.replace(/^\/api\/control\//, "/player-api/control/");
    const headers = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };
    if (window.BN?.csrf) headers["X-CSRF-TOKEN"] = BN.csrf;
    const hostTok = localStorage.getItem("bn_party_host_token");
    if (hostTok) headers.Authorization = `Bearer ${hostTok}`;
    const res = await fetch(`${controlBase}${mapped}`, {
      method: "POST",
      headers,
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok && window.BnToast) {
      BnToast.warning(data.message || data.error || "A vezérlés most nem engedélyezett");
    }
    if (data.state) render(data.state);
    return data;
  }

  function render(next) {
    state = next;
    const cur = next.current;
    const title = document.getElementById("pb-title");
    const sub = document.getElementById("pb-sub");
    const art = document.getElementById("pb-art");
    const playIcon = document.getElementById("pb-play-icon");
    const volIcon = document.getElementById("pb-vol-icon");
    if (!title) return;

    const bar = document.getElementById("bn-player-bar");
    const provider = document.getElementById("pb-provider");
    const idle = !cur;
    if (bar) bar.classList.toggle("is-idle", idle);

    title.textContent = cur ? cur.title : "Nincs aktív lejátszás";
    if (next.lastError) {
      sub.textContent = next.lastError;
    } else if (cur) {
      sub.textContent =
        cur.artist || (cur.channelTitle ? `Csatorna: ${cur.channelTitle}` : statusLabel(next.status));
    } else {
      sub.textContent = "Válassz zenét a keresőből";
    }
    if (!cur && !next.lastError && (sub.textContent === "idle" || STATUS_HU[sub.textContent])) {
      sub.textContent = "Válassz zenét a keresőből";
    }
    if (bar) bar.classList.toggle("is-error", Boolean(next.lastError));
    if (cur?.thumbnailUrl) {
      art.src = cur.thumbnailUrl;
      art.hidden = false;
    } else art.hidden = true;
    if (provider) provider.hidden = idle;

    const playing = next.status === "playing" || next.status === "buffering";
    if (playIcon) playIcon.className = playing ? "fa-solid fa-pause" : "fa-solid fa-play";
    if (volIcon) volIcon.className = next.muted ? "fa-solid fa-volume-xmark" : "fa-solid fa-volume-high";

    const dur = next.durationSec || cur?.durationSec || 0;
    const timeEl = document.getElementById("pb-time");
    const durEl = document.getElementById("pb-dur");
    if (timeEl) timeEl.textContent = fmt(next.positionSec);
    if (durEl) durEl.textContent = fmt(dur);
    const seek = document.getElementById("pb-seek");
    if (seek && !seeking) {
      seek.max = String(Math.max(0, Math.floor(dur)));
      seek.value = String(Math.floor(next.positionSec || 0));
    }
    const vol = document.getElementById("pb-vol");
    if (vol && document.activeElement !== vol) vol.value = String(next.volume ?? 80);

    const rq = document.getElementById("right-queue");
    const rn = document.getElementById("right-now-playing");
    if (rn) {
      if (cur) {
        const st = statusLabel(next.status);
        const art = cur.thumbnailUrl
          ? `<img src="${cur.thumbnailUrl}" class="bn-right-art" alt="">`
          : `<div class="bn-right-art is-empty" aria-hidden="true"><i class="fa-solid fa-compact-disc"></i></div>`;
        rn.innerHTML = `${art}
          <p class="font-medium text-sm">${cur.title || ""}</p>
          <p class="opacity-60 text-xs mt-0.5">${cur.artist || cur.channelTitle || "Előadó"}</p>
          <p class="text-xs mt-1.5 opacity-50">${st} · YouTube</p>`;
      } else {
        rn.innerHTML = `<div class="bn-right-art is-empty" aria-hidden="true"><i class="fa-solid fa-compact-disc"></i></div>
          <p class="font-medium text-sm">Nincs aktív lejátszás</p>
          <p class="text-xs opacity-60 mt-0.5">Válassz zenét a keresőből</p>`;
      }
    }
    if (rq) {
      rq.innerHTML = (next.queue || [])
        .slice(0, 8)
        .map((q, i) => `<li class="truncate opacity-80">${i + 1}. ${q.title || ""}</li>`)
        .join("") || '<li class="opacity-50">A várólista üres</li>';
    }
    if (!cur && title.textContent === "Nincs lejátszás") {
      title.textContent = "Nincs aktív lejátszás";
    }
    if (!cur && (sub.textContent === "idle" || sub.textContent === "Idle")) {
      sub.textContent = "Válassz zenét a keresőből";
    }

    const npPlay = document.getElementById("np-play");
    if (npPlay) npPlay.className = playing ? "fa-solid fa-pause" : "fa-solid fa-play";
  }

  const bar = document.getElementById("bn-player-bar");
  if (bar) {
    bar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn) return;
      const act = btn.dataset.act;
      if (act === "playpause") {
        if (state && (state.status === "playing" || state.status === "buffering")) control("/api/control/pause");
        else control("/api/control/play");
      } else if (act === "next") control("/api/control/next");
      else if (act === "prev") control("/api/control/previous");
      else if (act === "mute") control("/api/control/mute", { muted: !(state && state.muted) });
      else if (act === "shuffle") control("/api/control/shuffle", { enabled: !(state && state.shuffle) });
      else if (act === "repeat") {
        const order = ["off", "all", "one"];
        const i = order.indexOf(state?.repeat || "off");
        control("/api/control/repeat", { mode: order[(i + 1) % 3] });
      }
    });

    document.getElementById("pb-seek")?.addEventListener("pointerdown", () => {
      seeking = true;
    });
    document.getElementById("pb-seek")?.addEventListener("change", async (e) => {
      try {
        await control("/api/control/seek", { seconds: Number(e.target.value) });
      } finally {
        seeking = false;
      }
    });
    document.getElementById("pb-vol")?.addEventListener("input", (e) => {
      clearTimeout(volTimer);
      volTimer = setTimeout(() => control("/api/control/volume", { volume: Number(e.target.value) }), 120);
    });

    document.getElementById("pb-fav")?.addEventListener("click", async () => {
      if (!state?.current) return;
      const c = state.current;
      const res = await fetch("/library/favorites/toggle", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-TOKEN": BN.csrf,
          Accept: "application/json",
        },
        body: JSON.stringify({
          provider: c.provider || "youtube",
          provider_track_id: c.videoId,
          title: c.title,
          artist: c.artist,
          channel_title: c.channelTitle,
          duration_sec: c.durationSec,
          thumbnail_url: c.thumbnailUrl,
          source_url: c.sourceUrl,
        }),
      });
      const data = await res.json();
      const icon = document.querySelector("#pb-fav i");
      if (icon) icon.className = data.favorited ? "fa-solid fa-heart text-error" : "fa-solid fa-heart bn-heart-off";
    });
  }

  if (typeof io !== "undefined" && playerBase) {
    const socket = io(playerBase, { transports: ["websocket", "polling"] });
    socket.on("state", render);
    socket.on("tick", render);
    socket.on("connect", () => {
      const hostTok = localStorage.getItem("bn_party_host_token");
      if (hostTok) socket.emit("auth", { token: hostTok });
    });
    // Prefer Laravel SoT state when available; fall back to player live status fields
    fetch("/player-api/state", { headers: { Accept: "application/json" }, credentials: "same-origin" })
      .then((r) => r.json())
      .then(render)
      .catch(() => {
        fetch(`${playerBase}/api/state`)
          .then((r) => r.json())
          .then(render)
          .catch(() => {});
      });
  }

  window.BNPlayer = { control, render, getState: () => state, statusLabel };
})();
