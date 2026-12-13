(function () {
  const csrf = window.BN_SETUP?.csrf || "";
  let step = 0;
  let unlocked = false;

  const panel = document.getElementById("bn-setup-panel");
  const errEl = document.getElementById("bn-setup-error");

  function showError(msg) {
    if (!msg) {
      errEl.classList.add("hidden");
      errEl.textContent = "";
      return;
    }
    errEl.textContent = msg;
    errEl.classList.remove("hidden");
  }

  async function api(path, body) {
    const res = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "X-CSRF-TOKEN": csrf,
      },
      body: JSON.stringify(body || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || res.statusText);
    return data;
  }

  async function get(path) {
    const res = await fetch(path, {
      credentials: "same-origin",
      headers: { Accept: "application/json", "X-CSRF-TOKEN": csrf },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || res.statusText);
    return data;
  }

  function paintSteps() {
    document.querySelectorAll("#bn-steps .step").forEach((el) => {
      const s = Number(el.dataset.step);
      el.classList.toggle("step-primary", s <= step);
    });
  }

  function render() {
    showError("");
    paintSteps();
    if (step === 0) return renderUnlock();
    if (step === 1) return renderChecks();
    if (step === 2) return renderAdmin();
    if (step === 3) return renderGeneral();
    if (step === 4) return renderMusic();
    if (step === 5) return renderAudio();
    return renderFinish();
  }

  function renderUnlock() {
    panel.innerHTML = `
      <h2 class="card-title text-lg gap-2"><i class="fa-solid fa-key text-primary"></i> Telepítési kulcs</h2>
      <p class="text-sm opacity-70">Add meg a Portainer stack <code class="text-xs">BN_SETUP_TOKEN</code> értékét. Ez egyszeri kapu a telepítőhöz.</p>
      ${
        window.BN_SETUP?.tokenRequired === false
          ? `<div class="alert alert-warning text-sm"><i class="fa-solid fa-triangle-exclamation"></i><span>Nincs beállítva BN_SETUP_TOKEN – a telepítő nem indítható biztonságosan.</span></div>`
          : ""
      }
      <label class="form-control">
        <span class="label-text">SETUP token</span>
        <input id="setup-token" type="password" class="input input-bordered" autocomplete="off" />
      </label>
      <button type="button" class="btn btn-primary" id="btn-unlock">Folytatás</button>
    `;
    document.getElementById("btn-unlock").onclick = async () => {
      try {
        await api("/setup/unlock", { setup_token: document.getElementById("setup-token").value });
        unlocked = true;
        step = 1;
        render();
      } catch (e) {
        showError(String(e.message || e));
      }
    };
  }

  function renderChecks() {
    panel.innerHTML = `
      <h2 class="card-title text-lg gap-2"><i class="fa-solid fa-heart-pulse text-primary"></i> Rendszerellenőrzés</h2>
      <div id="checks" class="space-y-2 text-sm"><span class="loading loading-spinner loading-sm"></span> Ellenőrzés…</div>
      <div class="flex gap-2 justify-end">
        <button type="button" class="btn btn-ghost btn-sm" id="btn-recheck">Újra</button>
        <button type="button" class="btn btn-primary" id="btn-next" disabled>Tovább</button>
      </div>
    `;
    const run = async () => {
      const box = document.getElementById("checks");
      try {
        const data = await get("/setup/checks");
        box.innerHTML = Object.entries(data.checks || {})
          .map(
            ([k, v]) => `
          <div class="flex items-start gap-2 p-2 rounded-lg bg-base-300/40">
            <i class="fa-solid ${v.ok ? "fa-circle-check text-success" : "fa-circle-xmark text-error"} mt-0.5"></i>
            <div><p class="font-medium">${k}</p><p class="opacity-70 text-xs">${v.message}</p></div>
          </div>`
          )
          .join("");
        document.getElementById("btn-next").disabled = !data.ok;
        if (!data.ok) showError("Javítsd a hibás ellenőrzéseket, vagy indítsd újra a konténereket.");
      } catch (e) {
        box.innerHTML = "";
        showError(String(e.message || e));
      }
    };
    document.getElementById("btn-recheck").onclick = run;
    document.getElementById("btn-next").onclick = () => {
      step = 2;
      render();
    };
    run();
  }

  function renderAdmin() {
    panel.innerHTML = `
      <h2 class="card-title text-lg gap-2"><i class="fa-solid fa-user-shield text-primary"></i> SuperAdmin</h2>
      <p class="text-sm opacity-70">Nincs beégetett jelszó – te adod meg. Minimum 8 karakter.</p>
      <label class="form-control"><span class="label-text">Megjelenítési név</span><input id="display_name" class="input input-bordered" required></label>
      <label class="form-control"><span class="label-text">E-mail</span><input id="email" type="email" class="input input-bordered" required></label>
      <label class="form-control"><span class="label-text">Jelszó</span><input id="password" type="password" class="input input-bordered" minlength="8" required></label>
      <label class="form-control"><span class="label-text">Jelszó megerősítése</span><input id="password_confirmation" type="password" class="input input-bordered" minlength="8" required></label>
      <div class="flex gap-2 justify-end">
        <button type="button" class="btn btn-ghost" id="btn-back">Vissza</button>
        <button type="button" class="btn btn-primary" id="btn-next">Tovább</button>
      </div>
    `;
    document.getElementById("btn-back").onclick = () => {
      step = 1;
      render();
    };
    document.getElementById("btn-next").onclick = async () => {
      try {
        await api("/setup/admin", {
          display_name: document.getElementById("display_name").value,
          email: document.getElementById("email").value,
          password: document.getElementById("password").value,
          password_confirmation: document.getElementById("password_confirmation").value,
        });
        step = 3;
        render();
      } catch (e) {
        showError(String(e.message || e));
      }
    };
  }

  function renderGeneral() {
    panel.innerHTML = `
      <h2 class="card-title text-lg gap-2"><i class="fa-solid fa-sliders text-primary"></i> Általános</h2>
      <label class="form-control"><span class="label-text">Rendszernév</span><input id="app_name" class="input input-bordered" value="Audivo"></label>
      <label class="form-control"><span class="label-text">Nyelv</span>
        <select id="locale" class="select select-bordered"><option value="hu" selected>Magyar</option><option value="en">English</option></select>
      </label>
      <label class="form-control"><span class="label-text">Időzóna</span><input id="timezone" class="input input-bordered" value="Europe/Budapest"></label>
      <label class="form-control"><span class="label-text">Publikus URL</span><input id="app_url" class="input input-bordered" placeholder="https://audivo.example.com" value="${location.origin}"></label>
      <label class="form-control"><span class="label-text">Téma</span>
        <select id="theme" class="select select-bordered"><option value="audivo-dark" selected>audivo-dark</option><option value="audivo-light">audivo-light</option></select>
      </label>
      <div class="flex gap-2 justify-end">
        <button type="button" class="btn btn-ghost" id="btn-back">Vissza</button>
        <button type="button" class="btn btn-primary" id="btn-next">Tovább</button>
      </div>
    `;
    document.getElementById("btn-back").onclick = () => {
      step = 2;
      render();
    };
    document.getElementById("btn-next").onclick = async () => {
      try {
        await api("/setup/general", {
          app_name: document.getElementById("app_name").value,
          locale: document.getElementById("locale").value,
          timezone: document.getElementById("timezone").value,
          app_url: document.getElementById("app_url").value,
          theme: document.getElementById("theme").value,
        });
        step = 4;
        render();
      } catch (e) {
        showError(String(e.message || e));
      }
    };
  }

  function renderMusic() {
    panel.innerHTML = `
      <h2 class="card-title text-lg gap-2"><i class="fa-brands fa-youtube text-primary"></i> Zeneforrások</h2>
      <p class="text-sm opacity-70">YouTube Data API kulcs most, Spotify később (admin). Ez a lépés átugorható.</p>
      <label class="form-control"><span class="label-text">YouTube API kulcs</span><input id="yt_key" type="password" class="input input-bordered" autocomplete="off"></label>
      <div class="flex flex-wrap gap-2 justify-between">
        <button type="button" class="btn btn-ghost" id="btn-back">Vissza</button>
        <div class="flex gap-2">
          <button type="button" class="btn btn-ghost" id="btn-skip">Kihagyás</button>
          <button type="button" class="btn btn-outline" id="btn-test">Teszt</button>
          <button type="button" class="btn btn-primary" id="btn-next">Mentés</button>
        </div>
      </div>
    `;
    document.getElementById("btn-back").onclick = () => {
      step = 3;
      render();
    };
    document.getElementById("btn-skip").onclick = async () => {
      try {
        await api("/setup/music", { skip: true });
        step = 5;
        render();
      } catch (e) {
        showError(String(e.message || e));
      }
    };
    document.getElementById("btn-test").onclick = async () => {
      try {
        await api("/setup/music", { youtube_api_key: document.getElementById("yt_key").value, test: true });
        showError("");
        alert("YouTube API OK");
      } catch (e) {
        showError(String(e.message || e));
      }
    };
    document.getElementById("btn-next").onclick = async () => {
      try {
        await api("/setup/music", { youtube_api_key: document.getElementById("yt_key").value, test: true });
        step = 5;
        render();
      } catch (e) {
        showError(String(e.message || e));
      }
    };
  }

  function renderAudio() {
    panel.innerHTML = `
      <h2 class="card-title text-lg gap-2"><i class="fa-solid fa-volume-high text-primary"></i> Hangkimenet</h2>
      <p class="text-sm opacity-70">ALSA eszközök a player konténerből. Fizikai hang validáció a NAS-on külön lépés.</p>
      <div id="audio-list" class="text-sm opacity-70">Betöltés…</div>
      <label class="form-control"><span class="label-text">ALSA eszköz</span><select id="alsa" class="select select-bordered"></select></label>
      <label class="form-control"><span class="label-text">Lejátszó neve</span><input id="player_name" class="input input-bordered" value="Audivo"></label>
      <label class="label cursor-pointer justify-start gap-2"><input id="test_tone" type="checkbox" class="checkbox checkbox-sm"><span class="label-text">Opcionális alacsony teszthangerő (nem fizikai hanggenerálás)</span></label>
      <div class="flex gap-2 justify-end">
        <button type="button" class="btn btn-ghost" id="btn-back">Vissza</button>
        <button type="button" class="btn btn-primary" id="btn-next">Tovább</button>
      </div>
    `;
    const sel = document.getElementById("alsa");
    get("/setup/audio/devices")
      .then((data) => {
        const devices = data.devices || [];
        document.getElementById("audio-list").textContent = devices.length
          ? `${devices.length} eszköz találva`
          : data.error || "Nincs listázható eszköz – használd a környezeti ALSA_DEVICE értéket.";
        sel.innerHTML = devices
          .map((d) => `<option value="${d.id}">${d.name}</option>`)
          .join("") || `<option value="">(nincs)</option>`;
        if (data.alsaDevice) sel.value = data.alsaDevice;
      })
      .catch((e) => {
        document.getElementById("audio-list").textContent = String(e.message || e);
      });
    document.getElementById("btn-back").onclick = () => {
      step = 4;
      render();
    };
    document.getElementById("btn-next").onclick = async () => {
      try {
        await api("/setup/audio", {
          alsa_device: sel.value,
          player_name: document.getElementById("player_name").value,
          test_tone: document.getElementById("test_tone").checked,
        });
        step = 6;
        render();
      } catch (e) {
        showError(String(e.message || e));
      }
    };
  }

  function renderFinish() {
    panel.innerHTML = `
      <h2 class="card-title text-lg gap-2"><i class="fa-solid fa-flag-checkered text-primary"></i> Telepítés befejezése</h2>
      <p class="text-sm opacity-70">A beállítások mentése után a telepítő véglegesen lezárul. Konténer-újraindítás nem nyitja újra.</p>
      <div class="flex gap-2 justify-end">
        <button type="button" class="btn btn-ghost" id="btn-back">Vissza</button>
        <button type="button" class="btn btn-primary" id="btn-finish">Telepítés kész</button>
      </div>
    `;
    document.getElementById("btn-back").onclick = () => {
      step = 5;
      render();
    };
    document.getElementById("btn-finish").onclick = async () => {
      try {
        const data = await api("/setup/finish", {});
        location.href = data.redirect || "/";
      } catch (e) {
        showError(String(e.message || e));
      }
    };
  }

  render();
})();
