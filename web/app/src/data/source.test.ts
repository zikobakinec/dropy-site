import { describe, expect, it } from "vitest";
import { detailSelect, feedSelect } from "../lib/campaign";
import { fetchEdgeFeed, restSelect } from "./source";

const ok = (body: string) => new Response(body, { status: 200 });

describe("fetchEdgeFeed", () => {
  it("drops rows that ended since the edge cached them", async () => {
    const rows = [{ id: "a", end_date: "2026-12-19T00:00:00Z" }, { id: "b", end_date: "2026-12-21T00:00:00Z" }];
    const got = await fetchEdgeFeed(new Date("2026-12-20T00:00:00Z"), async () => ok(JSON.stringify(rows)));
    expect(got.map((r) => r.id)).toEqual(["b"]);
  });

  it("retries a download that stopped half way", async () => {
    let calls = 0;
    const got = await fetchEdgeFeed(new Date("2026-12-20T00:00:00Z"), async () => (++calls === 1 ? ok('[{"id":"a"') : ok("[]")));
    expect(calls).toBe(2);
    expect(got).toEqual([]);
  });

  it("asks the edge for the app's select with cover=1", async () => {
    let url = "";
    await fetchEdgeFeed(new Date(), async (u) => ((url = String(u)), ok("[]")));
    expect(url).toContain("cover=1");
    expect(decodeURIComponent(url)).toContain("stores ( slug, name, short_name, is_partner, logo_url )");
  });

  it("fails on a server error", async () => {
    await expect(fetchEdgeFeed(new Date(), async () => new Response("x", { status: 502 }))).rejects.toThrow("HTTP 502");
  });
});

describe("restSelect", () => {
  it("leaves no whitespace for PostgREST (a space after a column gave HTTP 400 on every deal page)", () => {
    for (const sel of [feedSelect(), detailSelect()]) {
      expect(restSelect(sel)).not.toMatch(/\s/);
      expect(restSelect(sel)).toContain("stores(slug,name,short_name,is_partner,logo_url)");
    }
  });
});
