/**
 * Font Awesome Free CDN first (public releases must not depend on a personal Kit).
 * Optional Kit via window.AUDIVO_FA_KIT or meta[name=audivo-fa-kit].
 */
(function () {
  var FALLBACK_CSS = "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css";
  var kitMeta = document.querySelector('meta[name="audivo-fa-kit"]');
  var KIT = (window.AUDIVO_FA_KIT || (kitMeta && kitMeta.content) || "").trim();
  var loaded = false;

  function markOk() {
    loaded = true;
    document.documentElement.classList.add("fa-ready");
    document.documentElement.classList.remove("fa-fallback");
  }

  function injectFree() {
    if (document.getElementById("audivo-fa-free")) {
      markOk();
      return;
    }
    var link = document.createElement("link");
    link.id = "audivo-fa-free";
    link.rel = "stylesheet";
    link.href = FALLBACK_CSS;
    link.crossOrigin = "anonymous";
    link.referrerPolicy = "no-referrer";
    link.onload = markOk;
    document.head.appendChild(link);
    document.documentElement.classList.add("fa-fallback");
  }

  function loadKitThenFree() {
    var s = document.createElement("script");
    s.src = KIT;
    s.crossOrigin = "anonymous";
    s.async = true;
    s.onload = function () {
      setTimeout(function () {
        var probe = document.createElement("i");
        probe.className = "fa-solid fa-play";
        probe.style.cssText = "position:absolute;left:-9999px;font-size:16px;";
        document.body.appendChild(probe);
        var before = window.getComputedStyle(probe, "::before").getPropertyValue("content");
        document.body.removeChild(probe);
        if (before && before !== "none" && before !== '""' && before !== "normal") markOk();
        else injectFree();
      }, 400);
    };
    s.onerror = injectFree;
    document.head.appendChild(s);
    setTimeout(function () {
      if (!loaded) injectFree();
    }, 2500);
  }

  function boot() {
    if (KIT) loadKitThenFree();
    else injectFree();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
