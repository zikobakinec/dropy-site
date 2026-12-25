import { beforeEach, describe, expect, it, vi } from "vitest";
import { PLAY_URL } from "./links";
import { createCounter } from "./usage";

const DEAL = "0f8fad5b-d9cb-469f-a165-70867728950e";

// Audit A6-08: nobody knew how many people come to the site or go on to a store.
describe("the site's anonymous counter", () => {
  const send = vi.fn(async (_fn: string, _body: unknown) => undefined);
  beforeEach(() => send.mockClear());
  const counter = (over: object = {}) => createCounter({ send, robot: false, live: true, ...over });

  it("counts a visit once per page load", () => {
    const c = counter();
    c.visit();
    c.visit();
    expect(send.mock.calls).toEqual([["log_usage", { p_platform: "web", p_events: [{ type: "web", key: "visit" }] }]]);
  });

  it("counts a deal seen and the way to its store for the store's own numbers too", () => {
    const c = counter();
    c.deal(DEAL);
    c.toStore(DEAL);
    expect(send.mock.calls).toEqual([
      ["track_events", { p_events: [{ type: "open", campaign_id: DEAL }] }],
      ["log_usage", { p_platform: "web", p_events: [{ type: "web", key: "deal" }] }],
      ["track_events", { p_events: [{ type: "outbound", campaign_id: DEAL }] }],
      ["log_usage", { p_platform: "web", p_events: [{ type: "web", key: "to_store" }] }],
    ]);
  });

  it("counts the download buttons", () => {
    const c = counter();
    c.download("ios");
    c.download("android");
    expect(send.mock.calls.map((x) => (x[1] as { p_events: { key: string }[] }).p_events[0]!.key)).toEqual(["download_ios", "download_android"]);
  });

  it("tells Google Play that the visitor came from the site", () => {
    expect(new URLSearchParams(new URL(PLAY_URL).searchParams.get("referrer")!).get("utm_source")).toBe("dropy.az");
  });

  it("counts no robots and no test pages, and never throws", async () => {
    for (const c of [counter({ robot: true }), counter({ live: false })]) {
      c.visit();
      c.deal(DEAL);
    }
    expect(send).not.toHaveBeenCalled();
    const failing = createCounter({ send: async () => { throw new Error("offline"); }, robot: false, live: true });
    expect(() => failing.visit()).not.toThrow();
    await Promise.resolve();
  });
});
