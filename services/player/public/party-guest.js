(() => {
  const cfg = window.BN_GUEST || {};
  const code = (
    cfg.code ||
    (location.pathname.split("/party/")[1] || "").split(/[/?#]/)[0] ||
    ""
  ).toUpperCase();
  const appUrl = String(cfg.appUrl || "").replace(/\/$/, "");
  const playerUrl = String(cfg.playerUrl || "").replace(/\/$/, "");
  const TOKEN_KEY = `bn_guest_token_${code}`;
  let guestToken = localStorage.getItem(TOKEN_KEY);
  let party = null;

  const $ = (id) => document.getElementById(id);

  const STATUS_HU = {
    idle: "Nincs lejátszás",
    loading: "Betöltés",
    buffering: "Pufferelés",
    playing: "Lejátszás alatt",
    paused: "Szüneteltetve",
    error: "Hiba",
    ended: "Vége",
  };

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function appPath(path) {
    return `${appUrl}${path}`;
  }

  async function api(path, options = {}) {
    const headers = { "Content-Type": "application/json", Accept: "application/json", ...(options.headers || {}) };
    if (guestToken) headers.Authorization = `Bearer ${guestToken}`;
    const res = await fetch(appPath(path), { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || res.statusText);
    return data;
  }

  function showJoined() {
    $("join-panel").classList.add("hidden");
    $("guest-panel").classList.remove("hidden");
  }

  function renderParty(p) {
    party = p;
    if (!p || p.closed) {
      $("party-name").textContent = "Party lezárva";
      $("party-meta").textContent = "A hozzáférés megszűnt.";
      $("guest-panel").classList.add("hidden");
      return;
    }
    $("party-name").textContent = p.name;
    $("party-meta").textContent = `${p.guestCount}/${p.maxGuests} vendég · kód ${p.code}${
      p.requestsPaused ? " · kérések szünetelnek" : ""
    }`;

    const pending = p.pending || [];
    $("pending-list").innerHTML =
      pending
        .map(
          (item) => `
        <li class="rounded-lg bg-base-300/40 p-2 flex justify-between gap-2 items-center">
          <div class="min-w-0">
            <p class="truncate font-medium">${escapeHtml(item.title)}</p>
            <p class="text-xs opacity-60">${escapeHtml(item.guestName)} · ${item.votes?.length || 0} szavazat</p>
          </div>
          ${
            p.votingEnabled
              ? `<button type="button" class="btn btn-xs btn-ghost vote-btn" data-id="${item.id}">Szavazok</button>`
              : ""
          }
        </li>`
        )
        .join("") || '<li class="opacity-60">Nincs függő kérés.</li>';
  }

  function renderState(s) {
    const cur = s.current;
    $("now-title").textContent = cur ? cur.title : "—";
    $("now-sub").textContent = cur?.artist || (cur?.channelTitle ? `Csatorna: ${cur.channelTitle}` : "");
    $("now-status").textContent = STATUS_HU[s.status] || s.status || "";
    if (cur?.thumbnailUrl) {
      $("now-art").src = cur.thumbnailUrl;
      $("now-art").classList.remove("hidden");
    } else $("now-art").classList.add("hidden");

    const q = s.queue || [];
    $("queue-list").innerHTML =
      q
        .map(
          (item, i) => `
      <li class="flex gap-2 items-center rounded-lg bg-base-300/30 p-2">
        ${
          item.thumbnailUrl
            ? `<img src="${escapeHtml(item.thumbnailUrl)}" class="w-10 h-10 rounded object-cover" alt="" />`
            : ""
        }
        <div class="min-w-0">
          <p class="truncate">${i + 1}. ${escapeHtml(item.title)}</p>
          <p class="text-xs opacity-60 truncate">${item.addedBy ? escapeHtml(item.addedBy) : ""}</p>
        </div>
      </li>`
        )
        .join("") || '<li class="opacity-60">Üres a várólista.</li>';
  }

  $("join-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("join-error").classList.add("hidden");
    try {
      const data = await api("/api/party/join", {
        method: "POST",
        body: JSON.stringify({
          code,
          displayName: $("display-name").value.trim(),
          pin: $("pin").value.trim() || undefined,
        }),
      });
      guestToken = data.guestToken;
      localStorage.setItem(TOKEN_KEY, guestToken);
      renderParty(data.party);
      showJoined();
      mountSearch();
      if (socket) socket.emit("auth", { token: guestToken });
      api("/api/state").then(renderState).catch(() => {});
    } catch (err) {
      $("join-error").textContent = String(err.message || err);
      $("join-error").classList.remove("hidden");
    }
  });

  $("pending-list").addEventListener("click", async (e) => {
    const btn = e.target.closest(".vote-btn");
    if (!btn) return;
    try {
      const data = await api(`/api/party/pending/${btn.dataset.id}/vote`, {
        method: "POST",
        body: "{}",
      });
      renderParty(data.party);
    } catch (err) {
      alert(err.message || err);
    }
  });

  function mountSearch() {
    if (!window.MusicSearch) return;
    MusicSearch.mount($("search-root"), {
      apiBase: playerUrl,
      searchPath: "/api/search",
      statusPath: "/api/search/status",
      showUrlFallback: false,
      permissions: {
        canPlayNow: false,
        canAddToQueue: true,
        canPlayNext: false,
      },
      onQueueAdd: async (payload) => {
        const data = await api("/api/queue", {
          method: "POST",
          body: JSON.stringify({ ...payload, placement: "end" }),
        });
        if (data.state) renderState(data.state);
        if (data.party) renderParty(data.party);
        return {
          queued: data.pending ? false : true,
          pending: Boolean(data.pending),
          message: data.error,
        };
      },
    });
  }

  const socket = typeof io !== "undefined" ? io(playerUrl || undefined, { transports: ["websocket", "polling"] }) : null;
  if (socket) {
    socket.on("connect", () => {
      if (guestToken) socket.emit("auth", { token: guestToken });
    });
    socket.on("state", renderState);
    socket.on("tick", renderState);
    socket.on("party", renderParty);
  }

  api("/api/party")
    .then((d) => {
      if (!d.party || d.party.code !== code) {
        $("party-name").textContent = "Party nem található";
        $("join-panel").classList.add("hidden");
        return;
      }
      renderParty(d.party);
      if (guestToken) {
        showJoined();
        mountSearch();
        api("/api/state").then(renderState).catch(() => {});
      }
    })
    .catch(() => {
      $("party-name").textContent = "Hiba";
    });
})();
