// Test data for local work, unit tests and the Playwright screenshots
// (VITE_DATA=fixtures). Never part of the production build: data/source.ts
// imports it only when that variable is set. Store names are invented on
// purpose, so a screenshot can never be read as a real store's offer.
import type { CampaignRow } from "../lib/campaign";
import type { CategoryRow, StoreRow, SubcategoryRow } from "./types";

type Cat = { slug: string; icon: string; name: string; subs: [string, string][]; items: string[] };

const CATS: Cat[] = [
  { slug: "market", icon: "ShoppingCart", name: "Market", subs: [["sud-mehsullari", "Süd məhsulları və yumurta"], ["meyve-terevez", "Meyvə-tərəvəz"], ["cay-qehve", "Çay və qəhvə"], ["ickiler", "İçkilər"]], items: ["Kərə yağı 82%, 200 q", "Türk qəhvəsi, 250 q", "Qara çay, 500 q", "Təbii mineral su, 6 × 1.5 l", "Qaymaq 20%, 400 q", "Alma suyu, 1 l"] },
  { slug: "elektronika", icon: "Smartphone", name: "Elektronika", subs: [["elektronika-telefon", "Telefonlar"], ["elektronika-komputer", "Noutbuk və kompüterlər"], ["audio-qulaqliq", "Audio və qulaqlıqlar"], ["elektronika-televizor", "Televizorlar"]], items: ["Smartfon 256 GB, qara", "Simsiz qulaqlıq, səs-küy azaldan", "Noutbuk 15.6\", 16 GB RAM", "Smart televizor 55\" 4K", "Planşet 11\", 128 GB", "Bluetooth kalonka"] },
  { slug: "meiset-texnikasi", icon: "WashingMachine", name: "Məişət texnikası", subs: [["boyuk-meiset", "Böyük məişət texnikası"], ["kicik-metbex-texnikasi", "Kiçik mətbəx texnikası"], ["tozsoran-temizlik", "Tozsoran və təmizlik texnikası"]], items: ["Paltaryuyan maşın 8 kq", "Robot tozsoran", "Soyuducu No Frost, 360 l", "Elektrik çaydan 1.7 l", "Blender dəsti", "Mikrodalğalı soba 25 l"] },
  { slug: "ev-ve-bag", icon: "Sofa", name: "Ev və bağ", subs: [["mebel", "Mebel"], ["ev-tekstili", "Ev tekstili"], ["qab-qacaq", "Qab-qacaq və mətbəx"]], items: ["Künc divanı, boz", "Yataq dəsti, pambıq", "Qazan dəsti, 8 hissə", "Yemək masası, 6 nəfərlik", "Pərdə dəsti", "Çini boşqab dəsti"] },
  { slug: "geyim", icon: "Shirt", name: "Geyim və ayaqqabı", subs: [["geyim-qadin", "Qadın geyimi"], ["geyim-kisi", "Kişi geyimi"], ["geyim-ayaqqabi", "Ayaqqabı"]], items: ["Qadın palto, yun", "Kişi gödəkçə, su keçirməyən", "Dəri çəkmə", "Trikotaj sviter", "Cins şalvar, düz kəsim", "Qış ayaqqabısı"] },
  { slug: "gozellik", icon: "Sparkles", name: "Gözəllik və baxım", subs: [["parfumeriya", "Parfümeriya"], ["makiyaj", "Makiyaj"], ["uz-beden-baximi", "Üz və bədən baxımı"]], items: ["Ətir, 100 ml", "Nəmləndirici üz kremi", "Tuş, həcm verən", "Şampun və balzam dəsti", "Dodaq boyası, mat", "Günəşdən qoruyucu krem SPF 50"] },
  { slug: "sehiyye", icon: "HeartPulse", name: "Sağlamlıq", subs: [["vitamin-elave-qida", "Vitamin və qida əlavələri"], ["gozluk-optika", "Optika"]], items: ["D3 vitamini, 60 kapsul", "Günəş eynəyi", "Omega-3, 90 kapsul", "Tonometr"] },
  { slug: "usaq-mehsullari", icon: "Baby", name: "Uşaq aləmi", subs: [["oyuncaqlar", "Oyuncaqlar"], ["usaq-geyimleri", "Uşaq geyimi"]], items: ["Konstruktor dəsti, 500 hissə", "Uşaq kombinezonu", "Yumşaq oyuncaq ayı", "Uşaq arabası"] },
  { slug: "idman", icon: "Dumbbell", name: "İdman və istirahət", subs: [["idman-ayaqqabisi", "İdman ayaqqabısı"], ["fitnes-avadanligi", "Trenajor və fitnes avadanlığı"]], items: ["Qaçış ayaqqabısı", "Yoga xalçası", "Qantel dəsti, 10 kq", "Velosiped, 26\""] },
  { slug: "restoran", icon: "UtensilsCrossed", name: "Restoran və kafe", subs: [["pizza", "Pizza"], ["burger-fast-food", "Burger və fast-food"]], items: ["İkinci pizza hədiyyə", "Ailə menyusu, 4 nəfərlik", "Burger kombo", "Səhər yeməyi menyusu"] },
  { slug: "avtomobil", icon: "Car", name: "Avtomobil", subs: [["shin-diskler", "Şin və disklər"], ["avtokimya", "Avtokimya və baxım"]], items: ["Qış şinləri, 4 ədəd", "Mühərrik yağı 5W-30, 4 l", "Videoreqistrator"] },
  { slug: "eylence", icon: "Ticket", name: "Əyləncə və hobbi", subs: [["kitab-sub", "Kitablar"], ["kino-teatr", "Kino və teatr"]], items: ["Bestseller roman", "Kino bileti, 2 nəfər", "Stolüstü oyun"] },
  { slug: "heyvanlar", icon: "PawPrint", name: "Ev heyvanları", subs: [["pisik-mehsullari", "Pişik yemi və məhsulları"]], items: ["Pişik yemi, 2 kq", "İt üçün yataq"] },
  { slug: "seyahet-turizm", icon: "Plane", name: "Səyahət", subs: [["tur-paketleri", "Turlar"]], items: ["Qəbələ turu, 2 gecə", "Şəki turu, həftəsonu"] },
  { slug: "diger", icon: "Ellipsis", name: "Digər", subs: [], items: ["Hədiyyə kartı"] },
];

const ART: Record<string, string> = {
  ShoppingCart: "market", Smartphone: "elektronika", WashingMachine: "meiset", Sofa: "ev", Shirt: "geyim", Sparkles: "gozellik",
  HeartPulse: "saglam", Baby: "usaq", Dumbbell: "idman", UtensilsCrossed: "restoran", Car: "avto", Ticket: "eylence", PawPrint: "heyvan", Plane: "seyahet", Ellipsis: "diger",
};

const STORES: { slug: string; name: string; cats: string[] }[] = [
  { slug: "narinc-market", name: "Narınc Market", cats: ["market"] },
  { slug: "xezer-elektronika", name: "Xəzər Elektronika", cats: ["elektronika", "meiset-texnikasi"] },
  { slug: "bulvar-geyim", name: "Bulvar Geyim", cats: ["geyim"] },
  { slug: "gilas-kosmetika", name: "Gilas Kosmetika", cats: ["gozellik"] },
  { slug: "qala-mebel", name: "Qala Mebel", cats: ["ev-ve-bag"] },
  { slug: "nar-texno", name: "Nar Texno", cats: ["elektronika"] },
  { slug: "sahil-aptek", name: "Sahil Aptek", cats: ["sehiyye", "gozellik"] },
  { slug: "badam-oyuncaq", name: "Badam Oyuncaq", cats: ["usaq-mehsullari"] },
  { slug: "zirve-idman", name: "Zirvə İdman", cats: ["idman", "geyim"] },
  { slug: "tendir-pizza", name: "Təndir Pizza", cats: ["restoran"] },
  { slug: "yol-avto", name: "Yol Avto", cats: ["avtomobil"] },
  { slug: "kitabxana-plus", name: "Kitabxana Plus", cats: ["eylence"] },
  { slug: "pati-dukan", name: "Pati Dükan", cats: ["heyvanlar"] },
  { slug: "seyyah-tur", name: "Səyyah Tur", cats: ["seyahet-turizm"] },
  { slug: "mavi-market", name: "Mavi Market", cats: ["market", "ev-ve-bag"] },
  { slug: "ipek-geyim", name: "İpək Geyim", cats: ["geyim"] },
  { slug: "ulduz-texnika", name: "Ulduz Texnika", cats: ["meiset-texnikasi", "elektronika"] },
  { slug: "hediyye-evi", name: "Hədiyyə Evi", cats: ["diger", "eylence"] },
];

/** Small deterministic PRNG (mulberry32) so every run shows the same cards. */
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The first digits differ too, as in real ids: other stores' counts are keyed by them (lib/compare-list.ts).
const uuid = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-${String(n).padStart(12, "0")}`;

export const fixtureCategories: CategoryRow[] = CATS.map((c, i) => ({ id: uuid(9000 + i), slug: c.slug, name_az: c.name, icon: c.icon }));

export const fixtureSubcategories: SubcategoryRow[] = CATS.flatMap((c, i) => [
  ...c.subs.map(([slug, name], j) => ({ id: uuid(9100 + i * 10 + j), slug, name_az: name, category_id: uuid(9000 + i) })),
  ...(c.subs.length ? [{ id: uuid(9100 + i * 10 + 9), slug: `${c.slug}-diger`, name_az: "Digər", category_id: uuid(9000 + i) }] : []),
]);

export const fixtureStores: StoreRow[] = STORES.map((s, i) => ({
  id: uuid(8000 + i),
  slug: s.slug,
  name: s.name,
  short_name: s.name.split(" ")[0]!,
  description: `${s.name} — test məlumatı.`,
  is_partner: i % 4 === 0,
  followers_count: 120 + i * 37,
  logo_url: null,
  website_url: `https://example.com/${s.slug}`,
  online_only: i % 3 === 0,
  address: i % 3 === 0 ? null : "Bakı",
  categories: { slug: s.cats[0]! },
}));

export function fixtureFeed(now: number = Date.now(), count = 180): CampaignRow[] {
  const r = rng(7);
  const rows: CampaignRow[] = [];
  for (let i = 0; i < count; i++) {
    const store = STORES[i % STORES.length]!;
    const catSlug = store.cats[Math.floor(r() * store.cats.length)];
    const cat = CATS.find((c) => c.slug === catSlug)!;
    const item = cat.items[Math.floor(r() * cat.items.length)]!;
    const sub = cat.subs.length ? cat.subs[Math.floor(r() * cat.subs.length)]! : null;
    const pct = [10, 15, 20, 25, 30, 35, 40, 50, 60, 70][Math.floor(r() * 10)]!;
    const old = Math.round((5 + r() * (cat.slug === "elektronika" || cat.slug === "meiset-texnikasi" ? 2400 : 180)) * 100) / 100;
    const price = Math.round(old * (1 - pct / 100) * 100) / 100;
    const hasPrice = r() > 0.25;
    const kind = r();
    const startDays = -Math.floor(r() * 20);
    const endHours = Math.floor(6 + r() * 24 * 30);
    rows.push({
      id: uuid(i + 1),
      title: kind > 0.9 ? `${cat.name}: seçilmiş məhsullara ${pct}% endirim` : item,
      description: `${item}. Endirim ${store.name} mağazalarında və onlayn sifarişdə keçərlidir. Bu, test məlumatıdır.`,
      discount_type: kind > 0.93 ? "bogo" : "percent",
      discount_value: kind > 0.93 ? null : String(pct),
      discount_label: kind > 0.93 ? "2 al 1 ödə" : hasPrice ? `${old} ₼ → ${price} ₼` : null,
      price: hasPrice ? price : null,
      old_price: hasPrice ? old : null,
      start_date: new Date(now + startDays * 86_400_000).toISOString(),
      end_date: new Date(now + endHours * 3_600_000).toISOString(),
      end_date_estimated: r() > 0.8,
      is_featured: i % 23 === 0,
      source_type: "scrape",
      source_url: `https://example.com/${store.slug}/${i + 1}`,
      image_url: `${import.meta.env.BASE_URL ?? "/app/"}icons-3d/${ART[cat.icon]}.webp`,
      image_urls: null,
      created_at: new Date(now - Math.floor(r() * 14 * 86_400_000)).toISOString(),
      stores: { slug: store.slug, name: store.name, short_name: store.name.split(" ")[0]!, is_partner: i % 4 === 0, logo_url: null },
      categories: { slug: cat.slug },
      subcategories: sub ? { slug: sub[0] } : null,
      campaign_locations: [{ label: r() > 0.3 ? "Bakı" : "Gəncə", lat: null, lng: null }],
    });
  }
  return rows;
}
