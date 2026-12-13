(() => {
  const $ = (id) => document.getElementById(id);
  const NAV = [
    { href: "#/", id: "home", label: "Kezdőlap" },
    { href: "#/search", id: "search", label: "Keresés" },
    { href: "#/queue", id: "queue", label: "Várólista" },
    { href: "#/party", id: "party", label: "Party" },
    { href: "#/settings", id: "settings", label: "Beállítások" },
  ];

  const titles = {
    home: "Kezdőlap",
    search: "Keresés",
    queue: "Várólista",
    party: "Party",
    settings: "Beállítások",
  };

  let state = null;
  let hostToken = localStorage.getItem("bn_party_host_token");

  document.querySelectorAll("[data-nav]").forEach((nav) => {
    nav.innerHTML = NAV.map(
      (n) => `<a href="${n.href}" data-route="${n.id}">${n.label}</a>`
    ).join("");
  });

  function route() {
    const hash = location.hash || "#/";
    const id = hash.replace(/^#\/?/, "").split("?")[0] || "home";
    const page = titles[id] ? id : "home";
    document.querySelectorAll(".bn-view").forEach((el) => {
      el.hidden = el.id !== `view-${page}`;
    });
    document.querySelectorAll("[data-route]").forEach((a) => {
      a.classList.toggle("active", a.dataset.route === page);
    });
    $("page-title").textContent = titles[page] || "BNetwork Music";
  }

  window.addEventListener("hashchange", route);
  route();

  async function api(path, options = {}) {
    const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
    if (hostToken) headers.Authorization = `Bearer ${hostToken}`;
    const res = await fetch(path, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || res.statusText);
    if (data.state) applyState(data.state);
    if (data.party !== undefined && partyHost) partyHost.refresh(data.party);
    return data;
  }

  async function control(action, body = {}) {
    const map = {
      play: "/api/control/play",
      pause: "/api/control/pause",
      next: "/api/control/next",
      previous: "/api/control/previous",
      stop: "/api/control/stop",
      volume: "/api/control/volume",
      mute: "/api/control/mute",
      seek: "/api/control/seek",
      repeat: "/api/control/repeat",
      shuffle: "/api/control/shuffle",
    };
    return api(map[action], { method: "POST", body: JSON.stringify(body) });
  }

  const playerBar = PlayerBar.mount($("player-bar-root"), control);
  const queueView = QueueView.mount($("queue-root"), {
    onRemove: (id) => api(`/api/queue/${id}`, { method: "DELETE" }),
    onReorder: (orderedIds, expectedVersion) =>
      api("/api/queue/reorder", {
        method: "PATCH",
        body: JSON.stringify({ orderedIds, expectedVersion }),
      }),
  });

  const partyHost = PartyHost.mount($("party-host-root"), {
    onHostToken: (t) => {
      hostToken = t;
      socket.emit("auth", { token: t });
    },
  });

  MusicSearch.mount($("search-root"), {
    showUrlFallback: true,
    onQueueAdd: async (payload) => {
      await api("/api/queue", { method: "POST", body: JSON.stringify(payload) });
    },
    onPlaylistAdd: async (playlistId, placement) => {
      await api("/api/queue/playlist", {
        method: "POST",
        body: JSON.stringify({ playlistId, placement }),
      });
    },
  });

  function applyState(next) {
    state = next;
    playerBar.render(next);
    queueView.render(next);
    $("badge-ready").textContent = `Player: ${next.playerReady ? "kész" : "nem kész"}`;
    $("badge-ready").className = `badge ${next.playerReady ? "badge-success" : "badge-warning"}`;
    $("badge-status").textContent = next.status;
  }

  fetch("/api/search/status")
    .then((r) => r.json())
    .then((s) => {
      $("badge-search").textContent = s.configured ? "Kereső: API OK" : "Kereső: nincs kulcs";
      $("badge-search").className = `badge ${s.configured ? "badge-success" : "badge-warning"}`;
    })
    .catch(() => {});

  const socket = io({ transports: ["websocket", "polling"] });
  socket.on("connect", () => {
    $("badge-ws").textContent = "WS: kapcsolódva";
    $("badge-ws").className = "badge badge-success";
    if (hostToken) socket.emit("auth", { token: hostToken });
    api("/api/state").catch(() => {});
  });
  socket.on("disconnect", () => {
    $("badge-ws").textContent = "WS: megszakadt";
    $("badge-ws").className = "badge badge-error";
  });
  socket.on("state", applyState);
  socket.on("tick", applyState);
  socket.on("party", (p) => partyHost.refresh(p));

  $("btn-clear").addEventListener("click", () => {
    if (!confirm("Biztosan üríted a várólistát?")) return;
    api("/api/queue/clear", { method: "POST", body: "{}" });
  });

  $("btn-save-base-url").addEventListener("click", async () => {
    const baseUrl = $("base-url-input").value.trim();
    try {
      await api("/api/settings/base-url", { method: "POST", body: JSON.stringify({ baseUrl }) });
      alert("Mentve.");
    } catch (err) {
      alert(err.message || err);
    }
  });

  api("/api/party").then((d) => {
    if (d.baseUrl) $("base-url-input").value = d.baseUrl;
  });
})();
