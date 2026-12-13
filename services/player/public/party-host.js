(function (global) {
  const HOST_TOKEN_KEY = "bn_party_host_token";

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function notify(message, type) {
    if (global.BnToast?.show) {
      global.BnToast.show(message, type || "info");
      return;
    }
    alert(message);
  }

  function mount(root, opts = {}) {
    let party = null;
    const apiBase = String(opts.apiBase || "").replace(/\/$/, "");
    const socketUrl = String(opts.socketUrl || opts.apiBase || "").replace(/\/$/, "");
    let socket = null;

    async function api(path, options = {}) {
      const token = localStorage.getItem(HOST_TOKEN_KEY);
      const headers = {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(options.headers || {}),
      };
      if (token) headers.Authorization = `Bearer ${token}`;
      if (global.BN?.csrf) headers["X-CSRF-TOKEN"] = global.BN.csrf;
      const url = path.startsWith("http") ? path : `${apiBase}${path}`;
      const res = await fetch(url, { ...options, headers, credentials: "same-origin" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.message || data.error || res.statusText);
      return data;
    }

    function bindSocket() {
      if (socket || typeof io === "undefined" || !socketUrl) return;
      socket = io(socketUrl, { transports: ["websocket", "polling"] });
      socket.on("party", (p) => {
        if (!localStorage.getItem(HOST_TOKEN_KEY)) return;
        void refresh(p);
      });
    }

    function renderCreate() {
      root.innerHTML = `
        <div class="max-w-2xl space-y-4">
          <div class="hero bg-base-200 rounded-box">
            <div class="hero-content py-8 text-center sm:text-left flex-col sm:flex-row gap-4">
              <div class="bg-primary text-primary-content rounded-box w-14 h-14 grid place-items-center text-xl shrink-0">
                <i class="fa-solid fa-users"></i>
              </div>
              <div>
                <p class="text-xs font-semibold uppercase tracking-widest text-primary mb-1">Közös este</p>
                <h2 class="text-2xl font-bold">Party létrehozása</h2>
                <p class="py-2 text-sm opacity-70 max-w-md">A vendégek QR-rel csatlakoznak, a hang a központi hangszórón szól. Te maradsz a házigazda.</p>
              </div>
            </div>
          </div>

          <form id="party-create" class="space-y-4">
            <div class="card bg-base-200 shadow-sm">
              <div class="card-body gap-3">
                <h3 class="card-title text-base gap-2"><i class="fa-solid fa-pen-to-square text-primary"></i> Alapok</h3>
                <label class="form-control w-full">
                  <div class="label"><span class="label-text">Party neve</span></div>
                  <input name="name" class="input input-bordered w-full" placeholder="Pl. Szombat esti Party" required value="BNetwork Party" />
                </label>
                <label class="form-control w-full">
                  <div class="label"><span class="label-text">Leírás <span class="opacity-50">(opcionális)</span></span></div>
                  <textarea name="description" class="textarea textarea-bordered w-full" rows="2" placeholder="Rövid üzenet a vendégeknek…"></textarea>
                </label>
                <label class="form-control w-full max-w-xs">
                  <div class="label"><span class="label-text">PIN <span class="opacity-50">(opcionális)</span></span></div>
                  <input name="pin" class="input input-bordered w-full" placeholder="4–6 számjegy" inputmode="numeric" autocomplete="off" />
                </label>
              </div>
            </div>

            <div class="card bg-base-200 shadow-sm">
              <div class="card-body gap-3">
                <h3 class="card-title text-base gap-2"><i class="fa-solid fa-sliders text-primary"></i> Korlátok</h3>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label class="form-control">
                    <div class="label"><span class="label-text">Max vendég</span></div>
                    <input name="maxGuests" type="number" class="input input-bordered" value="40" min="1" max="200" />
                  </label>
                  <label class="form-control">
                    <div class="label"><span class="label-text">Max kérés / vendég</span></div>
                    <input name="maxRequestsPerGuest" type="number" class="input input-bordered" value="5" min="1" max="50" />
                  </label>
                  <label class="form-control">
                    <div class="label"><span class="label-text">Max hossz (mp)</span></div>
                    <input name="maxTrackDurationSec" type="number" class="input input-bordered" placeholder="üres = nincs" min="30" />
                  </label>
                </div>
              </div>
            </div>

            <div class="card bg-base-200 shadow-sm">
              <div class="card-body gap-2">
                <h3 class="card-title text-base gap-2"><i class="fa-solid fa-shield-halved text-primary"></i> Szabályok</h3>
                <label class="label cursor-pointer justify-start gap-3 rounded-box bg-base-100 px-3 py-2">
                  <input type="checkbox" name="votingEnabled" class="checkbox checkbox-primary checkbox-sm" />
                  <span class="label-text">
                    <span class="font-medium block">Szavazás</span>
                    <span class="text-xs opacity-60">A vendégek szavazhatnak a függő kérésekre</span>
                  </span>
                </label>
                <label class="label cursor-pointer justify-start gap-3 rounded-box bg-base-100 px-3 py-2">
                  <input type="checkbox" name="manual" class="checkbox checkbox-primary checkbox-sm" />
                  <span class="label-text">
                    <span class="font-medium block">Kézi jóváhagyás</span>
                    <span class="text-xs opacity-60">Te döntöd el, mi kerül a várólistára</span>
                  </span>
                </label>
                <label class="label cursor-pointer justify-start gap-3 rounded-box bg-base-100 px-3 py-2">
                  <input type="checkbox" name="allowDuplicates" class="checkbox checkbox-primary checkbox-sm" checked />
                  <span class="label-text">
                    <span class="font-medium block">Duplikátumok</span>
                    <span class="text-xs opacity-60">Ugyanaz a szám többször is kérhető</span>
                  </span>
                </label>
              </div>
            </div>

            <button type="submit" class="btn btn-primary gap-2">
              <i class="fa-solid fa-play"></i> Party indítása
            </button>
          </form>
        </div>
      `;
      root.querySelector("#party-create").addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const btn = e.target.querySelector('button[type="submit"]');
        if (btn) {
          btn.disabled = true;
          btn.innerHTML = '<span class="loading loading-spinner loading-sm"></span> Indítás…';
        }
        try {
          const data = await api("/api/party", {
            method: "POST",
            body: JSON.stringify({
              name: fd.get("name"),
              description: fd.get("description"),
              pin: fd.get("pin") || null,
              maxGuests: Number(fd.get("maxGuests")),
              maxRequestsPerGuest: Number(fd.get("maxRequestsPerGuest")),
              votingEnabled: fd.get("votingEnabled") === "on",
              approvalMode: fd.get("manual") === "on" ? "manual" : "auto",
              allowDuplicates: fd.get("allowDuplicates") === "on",
              maxTrackDurationSec: fd.get("maxTrackDurationSec")
                ? Number(fd.get("maxTrackDurationSec"))
                : null,
            }),
          });
          localStorage.setItem(HOST_TOKEN_KEY, data.hostToken);
          if (opts.onHostToken) opts.onHostToken(data.hostToken);
          party = data.party;
          bindSocket();
          await renderActive();
        } catch (err) {
          if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fa-solid fa-play"></i> Party indítása';
          }
          notify(String(err.message || err), "error");
        }
      });
    }

    async function renderActive() {
      const qr = await api("/api/party/qr").catch(() => ({ dataUrl: null, inviteUrl: party?.inviteUrl }));
      const paused = Boolean(party.requestsPaused);
      root.innerHTML = `
        <div class="max-w-4xl space-y-4">
          <div class="alert shadow-sm">
            <i class="fa-solid fa-shield-halved"></i>
            <div class="text-sm">
              <span class="font-semibold">Te vagy a házigazda.</span>
              A ház többi belépett usere (pl. telefon a wifin) csak a várólista végére tehet — a Most szól nálad marad.
            </div>
          </div>
          <div class="card bg-base-200 shadow-sm">
            <div class="card-body gap-3">
              <div class="flex flex-wrap items-start gap-3 justify-between">
                <div class="flex gap-3 min-w-0">
                  <div class="bg-primary text-primary-content rounded-box w-12 h-12 grid place-items-center shrink-0">
                    <i class="fa-solid fa-compact-disc"></i>
                  </div>
                  <div class="min-w-0">
                    <p class="text-xs font-semibold uppercase tracking-widest text-primary">Élő Party</p>
                    <h2 class="text-xl font-bold truncate">${escapeHtml(party.name)}</h2>
                    ${party.description ? `<p class="text-sm opacity-70 truncate">${escapeHtml(party.description)}</p>` : ""}
                    <div class="flex flex-wrap gap-2 mt-2">
                      <span class="badge badge-primary badge-outline gap-1"><i class="fa-solid fa-hashtag"></i>${escapeHtml(party.code)}</span>
                      <span class="badge badge-ghost gap-1"><i class="fa-solid fa-user-group"></i>${party.guestCount}/${party.maxGuests}</span>
                      ${paused ? '<span class="badge badge-warning gap-1"><i class="fa-solid fa-pause"></i>Kérések szünetelnek</span>' : ""}
                    </div>
                  </div>
                </div>
                <div class="flex flex-wrap gap-2">
                  <button type="button" class="btn btn-sm btn-ghost gap-1" id="btn-copy-link"><i class="fa-solid fa-link"></i> Link</button>
                  <button type="button" class="btn btn-sm btn-ghost gap-1" id="btn-pause-req">
                    <i class="fa-solid ${paused ? "fa-play" : "fa-pause"}"></i>
                    ${paused ? "Kérések engedélyezése" : "Kérések szüneteltetése"}
                  </button>
                  <button type="button" class="btn btn-sm btn-error btn-outline gap-1" id="btn-close-party"><i class="fa-solid fa-xmark"></i> Lezárás</button>
                </div>
              </div>
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-[minmax(15rem,18rem)_minmax(0,1fr)] items-start">
            <div class="card bg-base-200 shadow-sm">
              <div class="card-body items-center text-center gap-2">
                <h3 class="card-title text-base justify-center gap-2"><i class="fa-solid fa-qrcode text-primary"></i> Csatlakozás</h3>
                ${
                  qr.dataUrl
                    ? `<img src="${qr.dataUrl}" alt="QR" class="w-56 h-56 bg-white rounded-box p-2 shadow" />`
                    : '<p class="text-sm opacity-70">QR nem elérhető</p>'
                }
                <p class="text-xs opacity-70 break-all">${escapeHtml(qr.inviteUrl || party.inviteUrl || "")}</p>
                <p class="text-[11px] opacity-50 leading-snug">Telefonról a LAN / éles címet használd — ne localhostot. A hang a központi hangszórón szól.</p>
              </div>
            </div>

            <div class="space-y-4 min-w-0">
              <div class="card bg-base-200 shadow-sm">
                <div class="card-body gap-3">
                  <h3 class="card-title text-base gap-2"><i class="fa-solid fa-users text-primary"></i> Vendégek</h3>
                  <ul class="space-y-2" id="guest-list">
                    ${(party.guests || [])
                      .map(
                        (g) => `
                      <li class="flex items-center gap-3 rounded-box bg-base-100 px-3 py-2">
                        <div class="avatar placeholder">
                          <div class="bg-primary text-primary-content rounded-full w-8">
                            <span class="text-xs">${escapeHtml((g.displayName || "?").slice(0, 1).toUpperCase())}</span>
                          </div>
                        </div>
                        <span class="min-w-0 flex-1 truncate font-medium">${escapeHtml(g.displayName)}</span>
                        <button type="button" class="btn btn-ghost btn-xs kick-btn" data-id="${escapeHtml(g.id)}">Eltávolít</button>
                      </li>`
                      )
                      .join("") || '<li class="text-sm opacity-60 text-center py-3">Még senki sem csatlakozott — mutasd a QR-t.</li>'}
                  </ul>
                </div>
              </div>

              <div class="card bg-base-200 shadow-sm">
                <div class="card-body gap-3">
                  <h3 class="card-title text-base gap-2">
                    <i class="fa-solid fa-inbox text-primary"></i> Jóváhagyásra vár
                    <span class="badge badge-primary badge-sm ml-auto">${(party.pending || []).length}</span>
                  </h3>
                  <ul class="space-y-2" id="pending-host-list">
                    ${(party.pending || [])
                      .map(
                        (p) => `
                        <li class="flex flex-wrap items-center gap-2 rounded-box bg-base-100 p-3">
                          <div class="min-w-0 flex-1">
                            <p class="truncate font-medium">${escapeHtml(p.title)}</p>
                            <p class="text-xs opacity-60">${escapeHtml(p.guestName)} · ${(p.votes || []).length} szavazat</p>
                          </div>
                          <div class="flex gap-1">
                            <button type="button" class="btn btn-xs btn-primary approve-btn" data-id="${escapeHtml(p.id)}">OK</button>
                            <button type="button" class="btn btn-xs btn-ghost reject-btn" data-id="${escapeHtml(p.id)}">Nem</button>
                          </div>
                        </li>`
                      )
                      .join("") || '<li class="text-sm opacity-60 text-center py-3">Nincs függő kérés — minden rendben.</li>'}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;

      root.querySelector("#btn-copy-link")?.addEventListener("click", async () => {
        const url = qr.inviteUrl || party.inviteUrl;
        await navigator.clipboard.writeText(url);
        notify("Meghívólink a vágólapra másolva.", "success");
      });
      root.querySelector("#btn-pause-req")?.addEventListener("click", async () => {
        const nextPaused = !party.requestsPaused;
        const btn = root.querySelector("#btn-pause-req");
        if (btn) {
          btn.disabled = true;
          btn.innerHTML = nextPaused
            ? '<i class="fa-solid fa-play"></i> Kérések engedélyezése'
            : '<i class="fa-solid fa-pause"></i> Kérések szüneteltetése';
        }
        try {
          const data = await api("/api/party/requests/pause", {
            method: "POST",
            body: JSON.stringify({ paused: nextPaused }),
          });
          await refresh(data.party || { ...party, requestsPaused: nextPaused });
        } catch (err) {
          if (btn) {
            btn.disabled = false;
            btn.innerHTML = party.requestsPaused
              ? '<i class="fa-solid fa-play"></i> Kérések engedélyezése'
              : '<i class="fa-solid fa-pause"></i> Kérések szüneteltetése';
          }
          notify(String(err.message || err), "error");
        }
      });
      root.querySelector("#btn-close-party")?.addEventListener("click", async () => {
        if (!confirm("Lezárod a Partyt? A vendégek hozzáférése megszűnik.")) return;
        await api("/api/party/close", { method: "POST", body: "{}" });
        localStorage.removeItem(HOST_TOKEN_KEY);
        party = null;
        renderCreate();
      });
      root.querySelectorAll(".kick-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            const data = await api("/api/party/kick", {
              method: "POST",
              body: JSON.stringify({ guestId: btn.dataset.id }),
            });
            if (data.party) await refresh(data.party);
          } catch (err) {
            notify(String(err.message || err), "error");
          }
        });
      });
      root.querySelectorAll(".approve-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            const data = await api(`/api/party/pending/${btn.dataset.id}/approve`, {
              method: "POST",
              body: "{}",
            });
            if (data.party) await refresh(data.party);
          } catch (err) {
            notify(String(err.message || err), "error");
          }
        });
      });
      root.querySelectorAll(".reject-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          try {
            const data = await api(`/api/party/pending/${btn.dataset.id}/reject`, {
              method: "POST",
              body: "{}",
            });
            if (data.party) await refresh(data.party);
          } catch (err) {
            notify(String(err.message || err), "error");
          }
        });
      });
    }

    async function refresh(p) {
      party = p;
      if (!party) {
        renderCreate();
        return;
      }
      await renderActive();
    }

    bindSocket();

    api("/api/party")
      .then((d) => {
        party = d.party;
        if (party && localStorage.getItem(HOST_TOKEN_KEY)) refresh(party);
        else if (party) {
          root.innerHTML = `
            <div class="alert max-w-2xl">
              <i class="fa-solid fa-circle-info"></i>
              <div>
                <h3 class="font-bold">Aktív Party más eszközön</h3>
                <div class="text-sm">Kód: <span class="font-mono">${escapeHtml(party.code)}</span> — ezen az eszközön nincs host token.</div>
                <div class="text-xs opacity-60 break-all mt-1">${escapeHtml(party.inviteUrl || "")}</div>
              </div>
            </div>`;
        } else renderCreate();
      })
      .catch(() => renderCreate());

    return {
      refresh,
      getHostToken: () => localStorage.getItem(HOST_TOKEN_KEY),
    };
  }

  global.PartyHost = { mount, HOST_TOKEN_KEY };
})(window);

