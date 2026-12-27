import { afterEach, expect, it, vi } from "vitest";
import { marketBrowse } from "./market";
import { rpc } from "./rest";

vi.mock("./rest", () => ({ rpc: vi.fn(async () => []) }));
afterEach(() => vi.clearAllMocks());

it("one market product is looked up by its name in its own market", async () => {
  await marketBrowse({ storeId: "s1", query: "Jacobs Monarch 95 q" });
  expect(vi.mocked(rpc).mock.calls[0]).toEqual(["market_browse", expect.objectContaining({ p_query: "Jacobs Monarch 95 q", p_page: 0, p_store_id: "s1" })]);
});
