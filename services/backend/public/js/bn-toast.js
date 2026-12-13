(function (global) {
  const ICONS = {
    success: "fa-circle-check",
    error: "fa-circle-exclamation",
    warning: "fa-triangle-exclamation",
    info: "fa-circle-info",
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
    el.className = "bn-toast-host";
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
    const icon = ICONS[type] || ICONS.info;
    alert.className = `bn-toast bn-toast--${type}`;
    alert.setAttribute("role", type === "error" ? "alert" : "status");
    alert.innerHTML = `
      <i class="fa-solid ${icon} bn-toast__icon" aria-hidden="true"></i>
      <div class="bn-toast__body">
        ${opts.title ? `<div class="bn-toast__title">${escapeHtml(opts.title)}</div>` : ""}
        <div class="bn-toast__msg">${escapeHtml(message)}</div>
      </div>
      <button type="button" class="bn-toast__close" aria-label="Bezár">
        <i class="fa-solid fa-xmark"></i>
      </button>
    `;
    const close = () => {
      alert.classList.add("is-leaving");
      setTimeout(() => alert.remove(), 180);
    };
    alert.querySelector(".bn-toast__close")?.addEventListener("click", close);
    wrap.appendChild(alert);
    const timer = setTimeout(close, duration);
    alert.addEventListener("mouseenter", () => clearTimeout(timer), { once: true });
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
