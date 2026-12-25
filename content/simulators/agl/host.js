/* Runs one simulator of the airfield-lighting course on a page of its own, in place of the course's app.js.
   Two parts: "boot" runs before the course's scripts, AGL_HOST.start() after them (see the generated pages).

   Consent (docs/ARCHITECTURE.md, "Cookies and consent"): the language choice (agl-lang) is kept in the browser only
   while the visitor allows the "functional" category. Without it the scripts get a storage that forgets.
   src/lib/simulatorApps.test.ts keeps POLICY in step with POLICY_VERSION. */
(function () {
  "use strict";
  var POLICY = "2026-12-22";
  var PROTOCOL = "electricademy.sim.v1"; // packages/sim-sdk

  function functional() {
    try {
      var r = JSON.parse(localStorage.getItem("electricademy.consent") || "null");
      return !!r && r.schema === 1 && r.policyVersion === POLICY && Date.now() < Date.parse(r.expiresAt) && !!r.choices && r.choices.functional === true;
    } catch (e) { return false; }
  }
  if (!functional()) {
    var kept = {};
    Object.defineProperty(window, "localStorage", { configurable: true, value: {
      getItem: function (k) { return Object.prototype.hasOwnProperty.call(kept, k) ? kept[k] : null; },
      setItem: function (k, v) { kept[k] = String(v); },
      removeItem: function (k) { delete kept[k]; }
    } });
  }

  var embedded = window.parent !== window;
  if (embedded) document.documentElement.classList.add("embedded");

  window.AGL_HOST = {
    start: function (cfg) {
      function send(type, extra) {
        if (embedded) window.parent.postMessage(Object.assign({ protocol: PROTOCOL, simulator: cfg.slug, type: type }, extra), location.origin);
      }
      AGL.HE.STATIC = (AGL.HE.STATIC || []).concat(cfg.text);
      cfg.init.forEach(function (name) { AGL["init" + name](); });
      AGL.initLang();
      // on a phone these scroll sideways or down and have nothing inside that takes the keyboard focus
      document.querySelectorAll("#airfield, #sim-log, .table-wrap").forEach(function (el) { el.tabIndex = 0; });
      // the course's 3D viewers draw again on this event, once their size is known
      document.dispatchEvent(new Event("agl:lesson"));
      // sent by the fault games when the circuit is back in service (added by the sync script)
      document.addEventListener("agl:done", function (e) { send("completed", { module: cfg.levels[e.detail.diff] }); });
      send("ready");
    }
  };
})();
