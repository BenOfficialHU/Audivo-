(function (global) {
  function fmt(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    const m = Math.floor(s / 60);
    return `${m}:${String(s % 60).padStart(2, "0")}`;
  }

  function mount(root, api) {
    let state = null;
    let expanded = false;
    let seeking = false;

    root.innerHTML = `
      <div class="bn-player-bar" id="bn-player-inner">
        <div class="flex items-center gap-3 max-w-5xl mx-auto">
          <img id="pb-art" class="w-12 h-12 rounded-lg object-cover bg-base-300 shrink-0 hidden" alt="" />
          <div class="min-w-0 flex-1 cursor-pointer" id="pb-meta">
            <p id="pb-title" class="font-medium truncate text-sm">—</p>
            <p id="pb-sub" class="text-xs opacity-60 truncate"></p>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button type="button" class="btn btn-ghost btn-sm btn-circle" data-act="prev" title="Előző" aria-label="Előző"><i class="fa-solid fa-backward-step"></i></button>
            <button type="button" class="btn btn-primary btn-sm btn-circle" data-act="playpause" title="Lejátszás / szünet" aria-label="Lejátszás"><i class="fa-solid fa-play" id="pb-play-icon"></i></button>
            <button type="button" class="btn btn-ghost btn-sm btn-circle" data-act="next" title="Következő" aria-label="Következő"><i class="fa-solid fa-forward-step"></i></button>
          </div>
        </div>
        <div id="pb-extra" class="hidden max-w-5xl mx-auto mt-3 space-y-2">
          <div class="flex items-center gap-2 text-xs">
            <span id="pb-time">0:00</span>
            <input id="pb-seek" type="range" min="0" max="0" value="0" class="range range-xs range-primary flex-1" />
            <span id="pb-dur">0:00</span>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button type="button" class="btn btn-xs btn-ghost gap-1" data-act="repeat" title="Ismétlés" aria-label="Ismétlés"><i class="fa-solid fa-repeat"></i> <span id="pb-repeat-label">off</span></button>
            <button type="button" class="btn btn-xs btn-ghost gap-1" data-act="shuffle" title="Véletlen" aria-label="Véletlen"><i class="fa-solid fa-shuffle"></i></button>
            <button type="button" class="btn btn-xs btn-ghost gap-1" data-act="mute" title="Némítás" aria-label="Némítás"><i class="fa-solid fa-volume-high" id="pb-mute-icon"></i></button>
            <input id="pb-vol" type="range" min="0" max="100" value="80" class="range range-primary range-xs w-28" />
            <span id="pb-vol-label" class="text-xs w-8">80</span>
            <span id="pb-provider" class="badge badge-ghost badge-sm">YouTube</span>
            <span id="pb-conn" class="badge badge-ghost badge-sm">…</span>
          </div>
          <p id="pb-error" class="text-xs text-error hidden"></p>
        </div>
      </div>
    `;

    const els = {
      inner: root.querySelector("#bn-player-inner"),
      art: root.querySelector("#pb-art"),
      title: root.querySelector("#pb-title"),
      sub: root.querySelector("#pb-sub"),
      extra: root.querySelector("#pb-extra"),
      time: root.querySelector("#pb-time"),
      dur: root.querySelector("#pb-dur"),
      seek: root.querySelector("#pb-seek"),
      vol: root.querySelector("#pb-vol"),
      volLabel: root.querySelector("#pb-vol-label"),
      conn: root.querySelector("#pb-conn"),
      error: root.querySelector("#pb-error"),
      playBtn: root.querySelector('[data-act="playpause"]'),
      playIcon: root.querySelector("#pb-play-icon"),
      repeatBtn: root.querySelector('[data-act="repeat"]'),
      repeatLabel: root.querySelector("#pb-repeat-label"),
      shuffleBtn: root.querySelector('[data-act="shuffle"]'),
      muteBtn: root.querySelector('[data-act="mute"]'),
      muteIcon: root.querySelector("#pb-mute-icon"),
    };

    function render(next) {
      state = next;
      const cur = next.current;
      els.title.textContent = cur ? cur.title : "Nincs lejátszás";
      if (cur?.artist) els.sub.textContent = cur.artist;
      else if (cur?.channelTitle) els.sub.textContent = `Csatorna: ${cur.channelTitle}`;
      else els.sub.textContent = next.status;

      if (cur?.thumbnailUrl) {
        els.art.src = cur.thumbnailUrl;
        els.art.classList.remove("hidden");
      } else {
        els.art.classList.add("hidden");
      }

      const dur = next.durationSec || cur?.durationSec || 0;
      els.time.textContent = fmt(next.positionSec);
      els.dur.textContent = fmt(dur);
      if (!seeking) {
        els.seek.max = String(Math.max(0, Math.floor(dur)));
        els.seek.value = String(Math.floor(next.positionSec || 0));
      }
      els.vol.value = String(next.volume);
      els.volLabel.textContent = String(next.volume);
      if (els.playIcon) {
        els.playIcon.className =
          next.status === "playing" || next.status === "buffering" ? "fa-solid fa-pause" : "fa-solid fa-play";
      }
      if (els.repeatLabel) els.repeatLabel.textContent = next.repeat || "off";
      els.shuffleBtn.classList.toggle("btn-active", Boolean(next.shuffle));
      if (els.muteIcon) {
        els.muteIcon.className = next.muted ? "fa-solid fa-volume-xmark" : "fa-solid fa-volume-high";
      }
      els.conn.textContent = next.connection === "online" ? "Online" : "Degradált";
      els.conn.className = `badge badge-sm ${next.connection === "online" ? "badge-success" : "badge-warning"}`;
      if (next.lastError) {
        els.error.textContent = next.lastError;
        els.error.classList.remove("hidden");
      } else els.error.classList.add("hidden");
    }

    root.querySelector("#pb-meta").addEventListener("click", () => {
      expanded = !expanded;
      els.extra.classList.toggle("hidden", !expanded);
      els.inner.classList.toggle("expanded", expanded);
    });

    root.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-act]");
      if (!btn || !api) return;
      const act = btn.dataset.act;
      if (act === "playpause") {
        if (state && (state.status === "playing" || state.status === "buffering")) api("pause");
        else api("play");
      } else if (act === "next") api("next");
      else if (act === "prev") api("previous");
      else if (act === "mute") api("mute", { muted: !(state && state.muted) });
      else if (act === "repeat") {
        const order = ["off", "all", "one"];
        const i = order.indexOf(state?.repeat || "off");
        api("repeat", { mode: order[(i + 1) % order.length] });
      } else if (act === "shuffle") api("shuffle", { enabled: !(state && state.shuffle) });
    });

    els.vol.addEventListener("change", () => api("volume", { volume: Number(els.vol.value) }));
    els.seek.addEventListener("pointerdown", () => { seeking = true; });
    els.seek.addEventListener("change", async () => {
      try {
        await api("seek", { seconds: Number(els.seek.value) });
      } finally {
        seeking = false;
      }
    });

    return { render };
  }

  global.PlayerBar = { mount };
})(window);
