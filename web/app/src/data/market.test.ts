import { afterEach, describe, expect, it, vi } from "vitest";
import { marketBrowse } from "./market";
import { rpc } from "./rest";

vi.mock("./rest", () => ({ rpc: vi.fn(async () => []) }));
afterEach(() => vi.clearAllMocks());

const asked = () => vi.mocked(rpc).mock.calls[0]![1] as Record<string, unknown>;

// 2026-12-24: «jacobs», «yumurta» showed nothing on the site, though the markets had them.
describe("market products", () => {
  it("are asked for by the words typed in the search box", async () => {
    await marketBrowse({ storeId: null, subcategoryId: null, sort: "discount", page: 0, query: "jacobs" });
    expect(asked()).toMatchObject({ p_query: "jacobs", p_page: 0, p_store_id: null });
  });

  it("are all listed when nothing is typed", async () => {
    await marketBrowse({ storeId: null, subcategoryId: null, sort: "discount", page: 0 });
    expect(asked().p_query).toBeNull();
  });
});
