// Saved deals (favorites) and followed stores (follows) for a signed-in user:
// the same tables and rules as the app (dropy-aqreqator apps/mobile/src/lib/app-state.ts).
// RLS "own_rows" lets a user read and write only their own rows.
//  - On sign-in, what was saved on this device while signed out goes up first
//    (upsert, duplicates ignored), then the server's set replaces the local one.
//  - A failed read is not an empty set: the local copy is kept.
//  - follows store store_id; the site works with store slugs, like the app.
import type { SupabaseClient } from "@supabase/supabase-js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type Saved = { favorites: string[]; follows: string[] };

export async function uploadLocal(db: SupabaseClient, userId: string, local: Saved): Promise<void> {
  const favIds = local.favorites.filter((id) => UUID.test(id));
  if (favIds.length > 0) {
    const { error } = await db
      .from("favorites")
      .upsert(favIds.map((campaign_id) => ({ user_id: userId, campaign_id })), { onConflict: "user_id,campaign_id", ignoreDuplicates: true });
    if (error) console.warn("favorites upload failed:", error.message);
  }
  if (local.follows.length > 0) {
    const { data: stores } = await db.from("stores").select("id").in("slug", local.follows);
    const rows = ((stores as { id: string }[] | null) ?? []).map((s) => ({ user_id: userId, store_id: s.id }));
    if (rows.length > 0) {
      const { error } = await db.from("follows").upsert(rows, { onConflict: "user_id,store_id", ignoreDuplicates: true });
      if (error) console.warn("follows upload failed:", error.message);
    }
  }
}

/** The server's saved set, or null when it could not be read (keep the local copy then). */
export async function readServer(db: SupabaseClient, userId: string): Promise<Saved | null> {
  try {
    const [fav, fol] = await Promise.all([
      db.from("favorites").select("campaign_id").eq("user_id", userId),
      db.from("follows").select("stores ( slug )").eq("user_id", userId),
    ]);
    if (fav.error || fol.error || !Array.isArray(fav.data) || !Array.isArray(fol.data)) return null;
    return {
      favorites: (fav.data as { campaign_id: string }[]).map((r) => r.campaign_id),
      follows: (fol.data as unknown as { stores: { slug: string } | null }[]).map((r) => r.stores?.slug).filter((s): s is string => !!s),
    };
  } catch {
    return null;
  }
}

export async function setFavorite(db: SupabaseClient, userId: string, campaignId: string, on: boolean): Promise<void> {
  if (!UUID.test(campaignId)) return;
  const { error } = on
    ? await db.from("favorites").insert({ user_id: userId, campaign_id: campaignId })
    : await db.from("favorites").delete().eq("user_id", userId).eq("campaign_id", campaignId);
  // 23505 = already saved on another device: the row is there, which is what we wanted.
  if (error && error.code !== "23505") throw new Error(error.message);
}

export async function setFollow(db: SupabaseClient, userId: string, storeSlug: string, on: boolean): Promise<void> {
  const { data: store } = await db.from("stores").select("id").eq("slug", storeSlug).maybeSingle();
  const storeId = (store as { id: string } | null)?.id;
  if (!storeId) return;
  const { error } = on
    ? await db.from("follows").insert({ user_id: userId, store_id: storeId })
    : await db.from("follows").delete().eq("user_id", userId).eq("store_id", storeId);
  if (error && error.code !== "23505") throw new Error(error.message);
}

/** Local list toggle, newest first. */
export function toggled(list: string[], value: string, on: boolean): string[] {
  return on ? [value, ...list.filter((v) => v !== value)] : list.filter((v) => v !== value);
}
