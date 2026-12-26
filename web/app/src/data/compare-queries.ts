// The questions about other stores' prices, as hooks: the app's
// use-compare-list.ts, use-price-compare.ts and use-phone-prices.ts.
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useCallback } from "react";
import { shortDealId } from "../lib/compare-list";
import { buildDeviceComparison, deviceQuery, type DevicePriceRow } from "../lib/device-compare";
import { buildComparison, cheapestBuyable, phoneQuery, type PhoneComparison, type PhonePriceRow, type PriceComparison } from "../lib/phone-compare";
import { compareSource, type ProductAsk } from "./compare";

const STALE_MS = 30 * 60_000;

type ListFilter = { shelf?: string | null; sub?: string | null; text?: string; enabled?: boolean; pageSize: number };

/** The products at least two stores sell, each with its lowest price. */
export function useCompareList({ shelf = null, sub = null, text = "", enabled = true, pageSize }: ListFilter) {
  const q = text.trim();
  return useInfiniteQuery({
    queryKey: ["compare-list", shelf, sub, q.toLocaleLowerCase("az"), pageSize],
    enabled,
    staleTime: STALE_MS,
    initialPageParam: 0,
    queryFn: ({ pageParam }) => compareSource.list({ shelf, sub, text: q, page: pageParam, pageSize }),
    getNextPageParam: (last, pages) => (last.length < pageSize ? undefined : pages.length),
  });
}

/** In how many stores a deal's product is sold, its own with them; below zero when this deal is the cheapest; undefined when only here. */
export function useComparedStores(dealId: string): number | undefined {
  return useQuery({
    queryKey: ["compared-deals"],
    staleTime: 60 * 60_000,
    // Every card on the page asks: a failed answer is not asked for again by each of them.
    retry: 1,
    retryOnMount: false,
    queryFn: compareSource.stores,
    select: useCallback((map: Record<string, number>) => map[shortDealId(dealId)], [dealId]),
  }).data;
}

/** The nearest products at other stores, for a deal that has no equal there. */
export function useSimilarProducts(dealId: string) {
  return useQuery({ queryKey: ["similar-products", dealId], staleTime: STALE_MS, queryFn: () => compareSource.similar(dealId) });
}

export type PriceAsk = { text?: string | null; campaignId?: string | null; productKey?: string | null };

/** The question for product_prices, or null when it is a phone's or no question at all. */
function productAsk(ask: PriceAsk): ProductAsk | null {
  if (ask.productKey) return { p_key: ask.productKey };
  if (ask.campaignId) return { p_campaign: ask.campaignId };
  const q = deviceQuery(ask.text);
  return q ? { p_text: q } : null;
}

/**
 * Every store's price for the product a search text names, a deal is
 * (campaignId; a phone's deal by its title) or a product key stands for:
 * phones from phone_prices, everything else from product_prices. Nothing when
 * there is none; an error just hides the block.
 */
export function usePriceCompare(ask: PriceAsk): { data: PriceComparison | null | undefined; isPending: boolean; isError: boolean; isFetching: boolean; refetch: () => unknown } {
  const product = productAsk(ask);
  const { text } = ask;
  const phone = product ? null : phoneQuery(text);
  const phones = useQuery<PhonePriceRow[], Error, PhoneComparison | null>({
    queryKey: ["phone-prices", phone?.toLowerCase() ?? ""],
    enabled: phone != null,
    staleTime: STALE_MS,
    queryFn: () => compareSource.phones(phone!),
    select: (rows) => buildComparison(rows, text),
  });
  const products = useQuery<DevicePriceRow[], Error, PriceComparison | null>({
    queryKey: ["product-prices", product],
    enabled: product != null,
    staleTime: STALE_MS,
    queryFn: () => compareSource.products(product!),
    select: buildDeviceComparison,
  });
  return product ? products : phones;
}

/** One product with the store that has it cheapest, or null when fewer than two stores sell it. */
export function oneProduct(data: PriceComparison | null | undefined) {
  const v = data?.variants.find((x) => x.key === data.defaultKey);
  const best = v ? cheapestBuyable(v) : null;
  return data && v && best && v.offers.length >= 2 ? { data, v, best } : null;
}

/** How many of the products found a search shows before «Hamısına baxın». */
const IN_SEARCH = 12;

/**
 * What a search text brings up: one product's own prices (a phone, a device,
 * or the only thing found), else the products several stores sell. null when
 * neither is there.
 */
export function useSearchCompare(q: string) {
  const asked = usePriceCompare({ text: q });
  const own = oneProduct(asked.data);
  // A phone's or a device's own comparison is on its way: not two blocks in a row.
  const waits = (deviceQuery(q) != null || phoneQuery(q) != null) && asked.isPending && !asked.isError;
  const items = useCompareList({ text: q, pageSize: IN_SEARCH, enabled: q.length >= 2 && !own && !waits }).data?.pages[0] ?? [];
  if (own) return { kind: "one" as const, ...own };
  if (items.length === 0) return null;
  return { kind: "list" as const, items, total: items[0]!.total };
}

export function useOfferPage(url: string | null) {
  return useQuery({ queryKey: ["offer-page", url], enabled: !!url, staleTime: STALE_MS, queryFn: () => compareSource.offer(url!) });
}

export function useMissingPriceStores() {
  return useQuery({ queryKey: ["missing-price-stores"], staleTime: STALE_MS, queryFn: compareSource.missing });
}
