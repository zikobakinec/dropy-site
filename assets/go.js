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

  // Copies text inside the tap (Safari only allows it then), then opens url.
  function copyThenGo(text, url) {
    var gone = false;
    function go() {
      if (gone) return;
      gone = true;
      location.href = url;
    }
    try {
      var span = document.createElement("span");
      span.textContent = text;
      span.style.cssText = "position:fixed;top:0;opacity:0;white-space:pre;-webkit-user-select:text;user-select:text";
      document.body.appendChild(span);
      var range = document.createRange();
      range.selectNodeContents(span);
      var sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand("copy");
      sel.removeAllRanges();
      document.body.removeChild(span);
    } catch (e) {}
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(go, go);
        setTimeout(go, 500);
        return;
      }
    } catch (e) {}
    go();
  }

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

    // iPhone + invite (2026-11-30, owner: "Android kimi sadə olsun"): the App
    // Store can't carry the code, so the page shows one "App Store-dan yüklə"
    // button. Tapping it copies the invite link and opens the App Store; on
    // its first launch the new app reads the link once and reports who
    // invited it (Dropy.az src/lib/invite-clipboard.ts, migration 0128).
    // Copying needs a tap, so no automatic jump here.
    if (isIOS && r && kind === "invite") {
      var link = "https://dropy.az/a/?r=" + r;
      var setup = function () {
        var box = document.getElementById("ios-invite");
        var plain = document.getElementById("plain");
        var get = document.getElementById("ios-get");
        if (box) box.hidden = false;
        if (plain) plain.hidden = true;
        if (get) get.addEventListener("click", function (e) {
          e.preventDefault();
          copyThenGo(link, IOS);
        });
      };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
      else setup();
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
