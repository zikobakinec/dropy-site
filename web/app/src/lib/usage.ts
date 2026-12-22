import { useEffect } from "react";
import { rpc } from "../data/rest";
import { USE_FIXTURES } from "../data/config";

// How the site is used (audit A6-08), the same anonymous counters as the app:
// what was seen, never who saw it. No cookie, no id. A lost number is only a
// slightly low number.
type Send = (fn: string, body: unknown) => Promise<unknown>;

export function createCounter({ send, robot, live }: { send: Send; robot: boolean; live: boolean }) {
  let visited = false;
  const post = (fn: string, body: unknown) => {
    if (robot || !live) return;
    void send(fn, body).catch(() => undefined);
  };
  const web = (key: string) => post("log_usage", { p_platform: "web", p_events: [{ type: "web", key }] });
  return {
    visit() {
      if (visited) return;
      visited = true;
      web("visit");
    },
    deal(id: string) {
      post("track_events", { p_events: [{ type: "open", campaign_id: id }] });
      web("deal");
    },
    storePage(id: string) {
      post("track_events", { p_events: [{ type: "store_view", store_id: id }] });
      web("store_page");
    },
    /** "Mağazaya get"; from a store's own page there is no deal. */
    toStore(dealId?: string) {
      if (dealId) post("track_events", { p_events: [{ type: "outbound", campaign_id: dealId }] });
      web("to_store");
    },
    download(system: "ios" | "android") {
      web(`download_${system}`);
    },
  };
}

const robot = typeof navigator !== "undefined" && (navigator.webdriver || /bot|crawl|spider|lighthouse|headless/i.test(navigator.userAgent));

export const usage = createCounter({ send: (fn, body) => rpc(fn, body, undefined, true), robot, live: !USE_FIXTURES });

/** Counts once per deal or store shown. */
export function useSeen(what: "deal" | "storePage", id: string | undefined) {
  useEffect(() => {
    if (id) usage[what](id);
  }, [what, id]);
}
