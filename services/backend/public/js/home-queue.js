(function (global) {
  async function enqueue(payload, partyActive) {
    let body = { ...payload };
    if (partyActive && (body.placement === "now" || body.placement === "next")) {
      body.placement = "end";
      if (global.BnToast) {
        BnToast.info("Party aktív: a szám a várólista végére került.");
      }
    }
    const res = await fetch("/player-api/queue", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-TOKEN": (global.BN && BN.csrf) || "",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data.message || data.error || "Hiba a várólistánál";
      if (global.BnToast) BnToast.error(msg);
      throw new Error(msg);
    }
    if (data.state && global.BNPlayer) BNPlayer.render(data.state);
    if (global.BnToast) {
      BnToast.success(
        body.placement === "now"
          ? "Lejátszás indítva a központi hangszórón"
          : "Hozzáadva a várólistához"
      );
    }
    return data;
  }

  function bind(opts = {}) {
    const partyActive = Boolean(opts.partyActive);
    document.querySelectorAll(".bn-rec-play, .bn-rec-queue").forEach((btn) => {
      if (btn.dataset.bnBound) return;
      btn.dataset.bnBound = "1";
      btn.addEventListener("click", async () => {
        try {
          const raw = btn.dataset.payload || "";
          const payload = JSON.parse(decodeURIComponent(raw));
          btn.disabled = true;
          await enqueue(payload, partyActive);
        } catch (err) {
          if (global.BnToast) BnToast.error(String(err.message || err));
        } finally {
          btn.disabled = false;
        }
      });
    });
  }

  global.HomeQueue = { bind, enqueue };
})(window);
