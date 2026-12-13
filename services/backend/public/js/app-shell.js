(function () {
  const shell = document.getElementById("bn-shell");
  const html = document.documentElement;
  const toggle = document.getElementById("btn-sidebar-toggle");
  const mobile = document.getElementById("btn-sidebar-mobile");
  const rightClose = document.getElementById("btn-right-close");
  const rightToggle = document.getElementById("btn-right-toggle");

  // Audivo themes — respect user preference / localStorage
  try {
    const stored = localStorage.getItem("audivo-theme");
    if (stored === "audivo-dark" || stored === "audivo-light") {
      html.setAttribute("data-theme", stored);
    } else if (!html.getAttribute("data-theme")?.startsWith("audivo-")) {
      html.setAttribute("data-theme", "audivo-dark");
    }
    localStorage.removeItem("bn-theme");
  } catch (_) {
    if (!html.getAttribute("data-theme")?.startsWith("audivo-")) {
      html.setAttribute("data-theme", "audivo-dark");
    }
  }

  function closeMobileSidebar() {
    shell?.classList.remove("sidebar-open");
  }

  toggle?.addEventListener("click", () => {
    if (window.matchMedia("(min-width: 1024px)").matches) {
      shell?.classList.toggle("collapsed");
    } else {
      shell?.classList.toggle("sidebar-open");
    }
  });
  mobile?.addEventListener("click", () => shell?.classList.toggle("sidebar-open"));
  shell?.addEventListener("click", (e) => {
    if (e.target === shell && shell.classList.contains("sidebar-open")) closeMobileSidebar();
  });

  function setRightOpen(open) {
    shell?.classList.toggle("with-right", open);
    const panel = document.getElementById("bn-right-panel");
    if (panel) panel.hidden = !open;
    try {
      localStorage.setItem("bn-right-open", open ? "1" : "0");
    } catch (_) {}
  }

  rightClose?.addEventListener("click", () => setRightOpen(false));
  rightToggle?.addEventListener("click", () => setRightOpen(!shell?.classList.contains("with-right")));

  try {
    const xl = window.matchMedia("(min-width: 1280px)").matches;
    const saved = localStorage.getItem("bn-right-open");
    if (saved === "0") setRightOpen(false);
    else setRightOpen(xl);
  } catch (_) {
    setRightOpen(window.matchMedia("(min-width: 1280px)").matches);
  }

  window.matchMedia("(min-width: 1280px)").addEventListener("change", (ev) => {
    if (!ev.matches) setRightOpen(false);
    else if (localStorage.getItem("bn-right-open") !== "0") setRightOpen(true);
  });

  document.getElementById("btn-nav-back")?.addEventListener("click", () => history.back());
  document.getElementById("btn-nav-forward")?.addEventListener("click", () => history.forward());

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
})();
