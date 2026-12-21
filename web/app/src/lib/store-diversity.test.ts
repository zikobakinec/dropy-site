import { describe, it, test, expect } from "vitest";
import { pickAcrossStores, spreadStores, topPerStore } from "./store-diversity";

type Item = { id: string; storeSlug: string; discount: number };
const item = (id: string, storeSlug: string, discount = 0): Item => ({ id, storeSlug, discount });

describe("pickAcrossStores", () => {
  it("takes one item per store in turn before any store gets a second slot", () => {
    const items = [item("r1", "richmen"), item("r2", "richmen"), item("r3", "richmen"), item("b1", "bravo"), item("o1", "oba")];
    expect(pickAcrossStores(items, 3).map((i) => i.id)).toEqual(["r1", "b1", "o1"]);
  });

  it("fills remaining slots from stores that still have items once every store is used", () => {
    const items = [item("r1", "richmen"), item("r2", "richmen"), item("r3", "richmen"), item("b1", "bravo")];
    expect(pickAcrossStores(items, 4).map((i) => i.id)).toEqual(["r1", "b1", "r2", "r3"]);
  });

  it("keeps each store's own order and returns everything when under the limit", () => {
    const items = [item("a1", "a"), item("b1", "b"), item("a2", "a")];
    expect(pickAcrossStores(items, 10).map((i) => i.id)).toEqual(["a1", "b1", "a2"]);
  });
});

describe("topPerStore", () => {
  it("keeps only a store's highest discounts, best first", () => {
    const items = [item("r1", "richmen", 30), item("r2", "richmen", 66), item("r3", "richmen", 45), item("r4", "richmen", 50)];
    expect(topPerStore(items, 3).map((i) => i.id)).toEqual(["r2", "r4", "r3"]);
  });

  it("returns a small store's items untouched", () => {
    const items = [item("b1", "bravo", 10), item("b2", "bravo", 20)];
    expect(topPerStore(items, 3).map((i) => i.id)).toEqual(["b2", "b1"]);
  });
});

describe("spreadStores", () => {
  const ids = (items: Item[]) => items.map((i) => i.id);

  it("breaks up a run of one store's items with the next other store", () => {
    const items = [item("e1", "era"), item("e2", "era"), item("e3", "era"), item("a1", "arizon"), item("r1", "rossmann")];
    expect(ids(spreadStores(items))).toEqual(["e1", "a1", "e2", "r1", "e3"]);
  });

  it("keeps the original order when no two neighbours share a store", () => {
    const items = [item("a1", "a"), item("b1", "b"), item("a2", "a"), item("c1", "c")];
    expect(ids(spreadStores(items))).toEqual(["a1", "b1", "a2", "c1"]);
  });

  it("keeps every item, putting a single store's leftovers at the end", () => {
    const items = [item("e1", "era"), item("e2", "era"), item("e3", "era"), item("b1", "bravo")];
    expect(ids(spreadStores(items))).toEqual(["e1", "b1", "e2", "e3"]);
  });

  it("returns an empty list unchanged", () => {
    expect(spreadStores([])).toEqual([]);
  });
});


// The versions before the 2026-12-16 speed-up, kept as the reference: the
// new ones must give exactly the same order.
type Ref = { storeSlug: string; id: number };
function oldPickAcrossStores<T extends { storeSlug: string }>(items: T[], limit: number): T[] {
  const queues = new Map<string, T[]>();
  for (const item of items) {
    const queue = queues.get(item.storeSlug);
    if (queue) queue.push(item);
    else queues.set(item.storeSlug, [item]);
  }
  const picked: T[] = [];
  while (picked.length < limit) {
    let tookAny = false;
    for (const queue of queues.values()) {
      const next = queue.shift();
      if (!next) continue;
      picked.push(next);
      tookAny = true;
      if (picked.length === limit) break;
    }
    if (!tookAny) break;
  }
  return picked;
}
function oldSpreadStores<T extends { storeSlug: string }>(items: T[]): T[] {
  const queues = new Map<string, { index: number; item: T }[]>();
  items.forEach((item, index) => {
    const queue = queues.get(item.storeSlug);
    if (queue) queue.push({ index, item });
    else queues.set(item.storeSlug, [{ index, item }]);
  });
  const out: T[] = [];
  let previous: string | undefined;
  while (out.length < items.length) {
    let bestStore: string | undefined;
    let bestIndex = Infinity;
    let fallbackStore: string | undefined;
    for (const [store, queue] of queues) {
      const head = queue[0];
      if (!head) continue;
      if (store === previous) {
        fallbackStore = store;
        continue;
      }
      if (head.index < bestIndex) {
        bestIndex = head.index;
        bestStore = store;
      }
    }
    const store = bestStore ?? fallbackStore!;
    out.push(queues.get(store)!.shift()!.item);
    previous = store;
  }
  return out;
}

/** 13k deals over ~120 stores, a few big ones (like OBA, Bravo) and runs of one store. */
function syntheticDeals(n: number, seed: number): Ref[] {
  let x = seed;
  const rand = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
  const out: Ref[] = [];
  while (out.length < n) {
    const r = rand();
    const store = r < 0.3 ? `big-${Math.floor(rand() * 3)}` : r < 0.6 ? `mid-${Math.floor(rand() * 20)}` : `small-${Math.floor(rand() * 100)}`;
    const run = rand() < 0.1 ? 1 + Math.floor(rand() * 15) : 1;
    for (let i = 0; i < run && out.length < n; i++) out.push({ storeSlug: store, id: out.length });
  }
  return out;
}

describe("same order as before the speed-up (13k synthetic deals)", () => {
  const ids = (list: Ref[]) => list.map((d) => d.id);
  it.each([1, 2, 3])("spreadStores, seed %i", (seed) => {
    const deals = syntheticDeals(13_000, seed);
    expect(ids(spreadStores(deals))).toEqual(ids(oldSpreadStores(deals)));
  });
  it("spreadStores with one store only, and two stores", () => {
    const one = syntheticDeals(500, 4).map((d) => ({ ...d, storeSlug: "only" }));
    expect(ids(spreadStores(one))).toEqual(ids(oldSpreadStores(one)));
    const two = syntheticDeals(2_000, 5).map((d) => ({ ...d, storeSlug: d.id % 7 === 0 ? "a" : "b" }));
    expect(ids(spreadStores(two))).toEqual(ids(oldSpreadStores(two)));
  });
  it.each([0, 1, 7, 60, 500, 13_000, 20_000])("pickAcrossStores, limit %i", (limit) => {
    const deals = syntheticDeals(13_000, 6);
    expect(ids(pickAcrossStores(deals, limit))).toEqual(ids(oldPickAcrossStores(deals, limit)));
  });
});
