// Category art: the app's glossy 3D icons (apps/mobile/assets/icons-3d),
// pre-rendered to small WebP files, keyed by the category's icon name from
// the database (categories.icon), as in apps/mobile/src/lib/category-style.ts.
const ART: Record<string, string> = {
  ShoppingCart: "market",
  Smartphone: "elektronika",
  Shirt: "geyim",
  Sparkles: "gozellik",
  WashingMachine: "meiset",
  Sofa: "ev",
  Baby: "usaq",
  Dumbbell: "idman",
  Hammer: "temir",
  Wrench: "temir",
  UtensilsCrossed: "restoran",
  Ticket: "eylence",
  PawPrint: "heyvan",
  Car: "avto",
  HeartPulse: "saglam",
  Plane: "seyahet",
  Ellipsis: "diger",
};

export const PASTEL: Record<string, string> = {
  ShoppingCart: "#E4F1EC",
  Smartphone: "#E5ECF7",
  Shirt: "#F6E6EA",
  Sparkles: "#EFE8F6",
  WashingMachine: "#F5EDDC",
  Sofa: "#E8EFE6",
  Baby: "#FBE9E0",
  Dumbbell: "#E5ECF7",
  Hammer: "#EEEBE6",
  Wrench: "#EEEBE6",
  UtensilsCrossed: "#F8ECDC",
  Ticket: "#F6E6EA",
  PawPrint: "#F3EADF",
  Car: "#E7EAF0",
  HeartPulse: "#F7E5E5",
  Plane: "#E3EEF4",
  Ellipsis: "#EEEBE6",
  Landmark: "#E7EAF0",
  GraduationCap: "#EFE8F6",
};

/** URL of the category's 3D icon, or undefined (bank, education: no art). */
export function categoryArt(icon: string): string | undefined {
  const name = ART[icon];
  return name ? `${import.meta.env.BASE_URL}icons-3d/${name}.webp` : undefined;
}

export const QUICK_ART = {
  biggest: "q-fire",
  ending: "q-timer",
  new: "q-new",
  stores: "q-store",
  bell: "q-bell",
} as const;

export function quickArt(key: keyof typeof QUICK_ART): string {
  return `${import.meta.env.BASE_URL}icons-3d/${QUICK_ART[key]}.webp`;
}

/** "Geyim və ayaqqabı" → "Geyim", "Təmir-tikinti" → "Təmir" (the app's short grid label). */
export function shortCategoryName(name: string): string {
  return name.split(/\s+(?:və|и|and)\s+|[-,]/)[0]!.trim();
}
