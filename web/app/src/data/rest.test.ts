import { afterEach, describe, expect, it, vi } from "vitest";

const DB = "https://db.supabase.co";
async function load() {
  vi.resetModules();
  vi.stubEnv("VITE_SUPABASE_URL", DB);
  vi.stubEnv("VITE_SUPABASE_ANON_KEY", "public");
  vi.stubEnv("DEV", false);
  const asked: [string, RequestInit | undefined][] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => (asked.push([url, init]), Response.json([])));
  return { ...(await import("./rest")), asked };
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

// Owner, 2026-12-23: nobody should be able to pull our database. It answers
// only what comes through api.dropy.az. Without headers of our own the browser
// sends one request and not two (no OPTIONS first).
describe("reads of the site", () => {
  it("go through our own gate, without a key and without headers", async () => {
    const { restGet, rpc, asked } = await load();
    await restGet("stores", { select: "id,name", limit: "1" });
    await rpc("market_browse", { p_page: 1 });
    expect(asked.map(([url]) => url)).toEqual(["https://api.dropy.az/rest/v1/stores?select=id%2Cname&limit=1", "https://api.dropy.az/rest/v1/rpc/market_browse"]);
    expect(asked.map(([, init]) => init?.headers)).toEqual([undefined, undefined]);
    expect([asked[1]![1]?.method, asked[1]![1]?.body]).toEqual(["POST", '{"p_page":1}']);
  });

  it("of somebody signed in go there too; the sign-in itself and photos do not", async () => {
    const { viaGate } = await load();
    expect(viaGate(`${DB}/rest/v1/favorites?select=campaign_id`)).toBe("https://api.dropy.az/rest/v1/favorites?select=campaign_id");
    for (const url of [`${DB}/auth/v1/token`, `${DB}/storage/v1/object/a`, "https://other.supabase.co/rest/v1/stores"]) expect(viaGate(url)).toBe(url);
  });
});
