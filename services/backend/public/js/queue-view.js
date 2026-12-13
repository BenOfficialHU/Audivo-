(function (global) {
  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmt(sec) {
    const s = Math.max(0, Math.floor(sec || 0));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  }

  function mount(root, opts) {
    let state = null;
    let dragId = null;

    function section(title, items, { draggable, now } = {}) {
      if (!items.length && !now) return "";
      const rows = items
        .map((item, idx) => {
          const sub = item.artist
            ? escapeHtml(item.artist)
            : item.channelTitle
              ? `Csatorna: ${escapeHtml(item.channelTitle)}`
              : "";
          return `
          <li class="bn-queue-item flex items-center gap-3 rounded-xl bg-base-300/40 px-2 py-2"
              data-id="${item.id}" ${draggable ? 'draggable="true"' : ""}>
            ${
              item.thumbnailUrl
                ? `<img src="${escapeHtml(item.thumbnailUrl)}" class="w-11 h-11 rounded-lg object-cover shrink-0" alt="" />`
                : `<div class="w-11 h-11 rounded-lg bg-base-300 shrink-0"></div>`
            }
            <div class="min-w-0 flex-1">
              <p class="truncate font-medium text-sm">${now ? "Most · " : idx + 1 + ". "}${escapeHtml(item.title)}</p>
              <p class="text-xs opacity-60 truncate">${sub}${item.durationSec != null ? " · " + fmt(item.durationSec) : ""}${
                item.addedBy ? " · " + escapeHtml(item.addedBy) : ""
              }</p>
            </div>
            ${
              draggable
                ? `<button type="button" class="btn btn-xs btn-ghost remove-btn" data-id="${item.id}">Törlés</button>`
                : ""
            }
          </li>`;
        })
        .join("");
      return `<div class="mb-4"><p class="text-xs uppercase tracking-wider opacity-60 mb-2">${title}</p><ul class="space-y-2">${rows}</ul></div>`;
    }

    function render(next) {
      state = next;
      const totalEl = document.getElementById("queue-total");
      if (totalEl) {
        const sec = next.queueDurationSec || 0;
        totalEl.textContent = `${next.queue.length} várakozik · összesen ~${fmt(sec)}`;
      }

      const now = next.current ? [next.current] : [];
      const upNext = next.queue.slice(0, 1);
      const rest = next.queue.slice(1);
      const hist = (next.history || []).slice(0, 10);

      root.innerHTML =
        section("Most szól", now, { now: true }) +
        section("Következő", upNext, { draggable: true }) +
        section("Várólista", rest, { draggable: true }) +
        section("Lejátszott", hist, {}) +
        (!next.current && !next.queue.length
          ? `<p class="text-sm opacity-60">A várólista üres.</p>`
          : "");
    }

    root.addEventListener("click", (e) => {
      const btn = e.target.closest(".remove-btn");
      if (!btn || !opts.onRemove) return;
      opts.onRemove(btn.dataset.id);
    });

    root.addEventListener("dragstart", (e) => {
      const li = e.target.closest(".bn-queue-item[draggable]");
      if (!li) return;
      dragId = li.dataset.id;
      li.classList.add("dragging");
    });
    root.addEventListener("dragend", (e) => {
      const li = e.target.closest(".bn-queue-item");
      if (li) li.classList.remove("dragging");
      dragId = null;
    });
    root.addEventListener("dragover", (e) => {
      e.preventDefault();
    });
    root.addEventListener("drop", (e) => {
      e.preventDefault();
      const target = e.target.closest(".bn-queue-item[draggable]");
      if (!target || !dragId || !state || !opts.onReorder) return;
      const ids = state.queue.map((q) => q.id);
      const from = ids.indexOf(dragId);
      const to = ids.indexOf(target.dataset.id);
      if (from < 0 || to < 0 || from === to) return;
      ids.splice(to, 0, ids.splice(from, 1)[0]);
      opts.onReorder(ids, state.queueVersion);
    });

    return { render };
  }

  global.QueueView = { mount };
})(window);
