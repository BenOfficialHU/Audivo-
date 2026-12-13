/**
 * Font Awesome Kit loader with Free CDN fallback.
 * Kit domain allowlist must include music.bnetwork.hu, localhost, 127.0.0.1.
 * Does not disable CSP; only loads FA Free assets.
 */
(function () {
  var KIT = "https://kit.fontawesome.com/4a8178a3e0.js";
  var FALLBACK_CSS = "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.5.2/css/all.min.css";
  var loaded = false;

  function markOk() {
    loaded = true;
    document.documentElement.classList.add("fa-ready");
    document.documentElement.classList.remove("fa-fallback");
  }

  function injectFallback() {
    if (loaded || document.getElementById("bn-fa-fallback")) return;
    var link = document.createElement("link");
    link.id = "bn-fa-fallback";
    link.rel = "stylesheet";
    link.href = FALLBACK_CSS;
    link.crossOrigin = "anonymous";
    link.referrerPolicy = "no-referrer";
    document.head.appendChild(link);
    document.documentElement.classList.add("fa-fallback");
    console.info("[BNetwork] Font Awesome Kit unreachable — using Free CDN fallback. Add this origin to the Kit domain list.");
  }

  function loadKit() {
    var s = document.createElement("script");
    s.src = KIT;
    s.crossOrigin = "anonymous";
    s.async = true;
    s.onload = function () {
      // Kit injects CSS asynchronously; give it a moment then verify.
      setTimeout(function () {
        var probe = document.createElement("i");
        probe.className = "fa-solid fa-play";
        probe.style.cssText = "position:absolute;left:-9999px;font-size:16px;";
        document.body.appendChild(probe);
        var before = window.getComputedStyle(probe, "::before").getPropertyValue("content");
        document.body.removeChild(probe);
        if (before && before !== "none" && before !== '""' && before !== "normal") markOk();
        else injectFallback();
      }, 400);
    };
    s.onerror = injectFallback;
    document.head.appendChild(s);
    setTimeout(function () {
      if (!loaded) injectFallback();
    }, 2500);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", loadKit);
  else loadKit();
})();
