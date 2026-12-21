// Copied from dropy-aqreqator apps/mobile/src/lib/store-diversity.ts so the site lists, sorts and
// searches exactly like the app. Keep the two in step when one changes.

// Keeps big-catalog stores (Richmen, Arzum Beauty — dozens of discounted
// products each) from filling the feed with one brand, top to bottom
// (user feedback 2026-09-26). Feeds mix stores and show only a few of a
// store's best deals; the store's own page still lists everything.

type StoreItem = { storeSlug: string };

/**
 * Up to `limit` items, taking one per store in turn (stores in order of
 * first appearance, each store's items in their given order) before any
 * store gets a second slot.
 */
export function pickAcrossStores<T extends StoreItem>(items: T[], limit: number): T[] {
  const queues = new Map<string, T[]>();
  for (const item of items) {
    const queue = queues.get(item.storeSlug);
    if (queue) queue.push(item);
    else queues.set(item.storeSlug, [item]);
  }
  // A read position per queue instead of queue.shift(), which copies the
  // array on every call; stores that run out leave the round list.
  let round = [...queues.values()];
  let pos = 0;
  const picked: T[] = [];
  while (picked.length < limit && round.length > 0) {
    for (const queue of round) {
      picked.push(queue[pos]!);
      if (picked.length === limit) break;
    }
    pos++;
    round = round.filter((queue) => pos < queue.length);
  }
  return picked;
}

/** A single store's `n` biggest discounts, best first. */
export function topPerStore<T extends StoreItem & { discount: number }>(items: T[], n: number): T[] {
  return [...items].sort((a, b) => b.discount - a.discount).slice(0, n);
}

/**
 * Reorders `items` so that no two neighbours share a store while another
 * store still has items left. Otherwise keeps the given order: each next
 * slot takes the earliest remaining item whose store differs from the
 * previous card's. Used for search results, where the ranking matters but
 * a run of one store's cards doesn't (user report, 2026-10-15).
 */
export function spreadStores<T extends StoreItem>(items: T[]): T[] {
  // Per-store lists of original indexes, each read through a position. A
  // min-heap holds one entry per store that has items left, keyed by the
  // index of that store's next item: the top is the store with the earliest
  // remaining item. O(n log s) for n items in s stores (was O(n·s)).
  const lists = new Map<string, number[]>();
  items.forEach((item, index) => {
    const list = lists.get(item.storeSlug);
    if (list) list.push(index);
    else lists.set(item.storeSlug, [index]);
  });
  type Entry = { store: string; list: number[]; pos: number };
  const heap: Entry[] = [];
  const key = (e: Entry) => e.list[e.pos]!;
  const push = (e: Entry) => {
    heap.push(e);
    let i = heap.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (key(heap[parent]!) <= key(heap[i]!)) break;
      [heap[parent], heap[i]] = [heap[i]!, heap[parent]!];
      i = parent;
    }
  };
  const pop = (): Entry | undefined => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0 && last) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < heap.length && key(heap[l]!) < key(heap[m]!)) m = l;
        if (r < heap.length && key(heap[r]!) < key(heap[m]!)) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i]!, heap[m]!];
        i = m;
      }
    }
    return top;
  };
  for (const [store, list] of lists) push({ store, list, pos: 0 });

  const out: T[] = [];
  let previous: string | undefined;
  while (heap.length > 0) {
    let entry = pop()!;
    // The earliest item is the previous card's store: take the next store's
    // earliest instead, if any store is left (otherwise the run can't be helped).
    if (entry.store === previous && heap.length > 0) {
      const other = pop()!;
      push(entry);
      entry = other;
    }
    out.push(items[entry.list[entry.pos]!]!);
    previous = entry.store;
    entry.pos++;
    if (entry.pos < entry.list.length) push(entry);
  }
  return out;
}
