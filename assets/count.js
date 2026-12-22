// How the plain pages are used (audit 2026-12-22, A6-08): the app's own
// anonymous counters. What was seen, never who saw it: no cookie, no id. The
// key is the public one the app ships with; it can only call public functions.
(function () {
  if (/bot|crawl|spider|slurp|lighthouse|headless/i.test(navigator.userAgent)) return;
  var API = "https://lzsanyxptvziidujidgi.supabase.co/rest/v1/rpc/";
  var KEY = "sb_publishable_XeQS3qdmUqrkuvFtN9CRyQ_oaA2jM2l";
  function send(fn, body) {
    try {
      fetch(API + fn, {
        method: "POST",
        keepalive: true,
        headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }).catch(function () {});
    } catch (e) {}
  }
  function web(key) {
    send("log_usage", { p_platform: "web", p_events: [{ type: "web", key: key }] });
  }
  var deal = document.body.getAttribute("data-deal");
  function ofDeal(type) {
    if (deal) send("track_events", { p_events: [{ type: type, campaign_id: deal }] });
  }
  ofDeal("open");
  var p = location.pathname;
  web(p.indexOf("/kampaniya/") === 0 ? "page_deal" : p.indexOf("/magaza/") === 0 ? "page_store" : "page_list");
  document.addEventListener("click", function (e) {
    var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
    if (!a) return;
    if (a.href.indexOf("https://apps.apple.com/") === 0) web("download_ios");
    else if (a.href.indexOf("https://play.google.com/") === 0) web("download_android");
    else if (/nofollow/.test(a.getAttribute("rel") || "")) {
      ofDeal("outbound");
      web("to_store");
    }
  });
})();
