(function (global) {
  const ICONS = {
    success: "fa-circle-check",
    error: "fa-circle-exclamation",
    warning: "fa-triangle-exclamation",
    info: "fa-circle-info",
  };
  const ALERT = {
    success: "alert-success",
    error: "alert-error",
    warning: "alert-warning",
    info: "alert-info",
  };

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function host() {
    let el = document.getElementById("bn-toast-host");
    if (el) return el;
    el = document.createElement("div");
    el.id = "bn-toast-host";
    // Mobile: top center (clear of player). Desktop: top end.
    el.className =
      "toast toast-top toast-center sm:toast-end z-[100] p-3 sm:p-4 max-w-[min(100vw-1.5rem,24rem)] sm:max-w-sm pointer-events-none";
    el.setAttribute("aria-live", "polite");
    el.setAttribute("aria-relevant", "additions");
    document.body.appendChild(el);
    return el;
  }

  /**
   * @param {string} message
   * @param {"success"|"error"|"warning"|"info"} [type]
   * @param {{ duration?: number, title?: string }} [opts]
   */
  function show(message, type = "info", opts = {}) {
    const duration = opts.duration ?? (type === "error" ? 4500 : 3200);
    const wrap = host();
    const alert = document.createElement("div");
    const kind = ALERT[type] || ALERT.info;
    const icon = ICONS[type] || ICONS.info;
    alert.className = `alert ${kind} shadow-lg pointer-events-auto text-sm gap-2 py-2.5 min-h-0`;
    alert.setAttribute("role", type === "error" ? "alert" : "status");
    alert.innerHTML = `
      <i class="fa-solid ${icon} shrink-0" aria-hidden="true"></i>
      <div class="min-w-0 text-left">
        ${opts.title ? `<div class="font-semibold leading-tight">${escapeHtml(opts.title)}</div>` : ""}
        <div class="leading-snug break-words">${escapeHtml(message)}</div>
      </div>
      <button type="button" class="btn btn-ghost btn-xs btn-circle shrink-0" aria-label="Bezár">
        <i class="fa-solid fa-xmark"></i>
      </button>
    `;
    const close = () => {
      alert.classList.add("opacity-0", "transition-opacity", "duration-200");
      setTimeout(() => alert.remove(), 200);
    };
    alert.querySelector("button")?.addEventListener("click", close);
    wrap.appendChild(alert);
    const timer = setTimeout(close, duration);
    alert.addEventListener(
      "mouseenter",
      () => clearTimeout(timer),
      { once: true }
    );
    return alert;
  }

  function success(message, opts) {
    return show(message, "success", opts);
  }
  function error(message, opts) {
    return show(message, "error", opts);
  }
  function warning(message, opts) {
    return show(message, "warning", opts);
  }
  function info(message, opts) {
    return show(message, "info", opts);
  }

  /** @deprecated use BnToast.show — kept for MusicSearch / PartyHost */
  function toast(message, type = "info") {
    return show(message, type === "error" ? "error" : type === "success" ? "success" : "info");
  }

  global.BnToast = { show, success, error, warning, info, toast };
})(window);
