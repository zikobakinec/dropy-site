// dropy.az/a/ links on a phone without Dropy.az (2026-11-12): send it to its
// store. A personal invite code (?r=XXXXXX, added by the app) is counted first
// and rides along in Google Play's install referrer, so the new install can
// report who invited it (record_referral_install). The key below is the same
// public key the app ships with; it can only call the counting functions.
(function () {
  var API = "https://lzsanyxptvziidujidgi.supabase.co/rest/v1/rpc/record_referral_click";
  var KEY = "sb_publishable_XeQS3qdmUqrkuvFtN9CRyQ_oaA2jM2l";
  var PLAY = "https://play.google.com/store/apps/details?id=az.endirim.aqreqatoru";
  var IOS = "https://apps.apple.com/az/app/id6819821532";

  window.dropyGo = function (kind) {
    var r = (new URLSearchParams(location.search).get("r") || "").toUpperCase();
    if (!/^[A-Z2-9]{6}$/.test(r)) r = "";
    var ua = navigator.userAgent || "";
    var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    var isAndroid = /Android/i.test(ua);
    var ref = "utm_source=share&utm_medium=app&utm_campaign=" + kind + (r ? "&r=" + r : "");
    var play = PLAY + "&referrer=" + encodeURIComponent(ref);

    function links() {
      var p = document.getElementById("play");
      if (p) p.href = play;
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", links);
    else links();

    // iPhone + invite (2026-11-30): the App Store can't carry the code, so
    // don't jump straight to it. Show two steps instead: install, then come
    // back and open the app from here (endirim://a/?r=CODE) — the app then
    // reports who invited it (redeem_invite_code, Dropy.az migration 0128).
    if (isIOS && r && kind === "invite") {
      var showSteps = function () {
        var box = document.getElementById("ios-invite");
        var open = document.getElementById("open-app");
        var plain = document.getElementById("plain");
        if (open) open.href = "endirim://a/?r=" + r;
        if (box) box.hidden = false;
        if (plain) plain.hidden = true;
      };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", showSteps);
      else showSteps();
      try {
        fetch(API, {
          method: "POST",
          keepalive: true,
          headers: { apikey: KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ p_code: r, p_platform: "ios" }),
        });
      } catch (e) {}
      return;
    }

    var target = isAndroid ? play : isIOS ? IOS : null;
    var done = false;
    function go() {
      if (done) return;
      done = true;
      if (target) location.replace(target);
    }
    if (!r) return go();
    try {
      fetch(API, {
        method: "POST",
        keepalive: true,
        headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ p_code: r, p_platform: isAndroid ? "android" : isIOS ? "ios" : "other" }),
      }).then(go, go);
    } catch (e) {
      go();
    }
    setTimeout(go, 800);
  };
})();
