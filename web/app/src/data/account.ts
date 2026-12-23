// Sign-in and the signed-in user's saved deals and followed stores.
// supabase-js is loaded only when needed: a stored session, a Google return
// (?code=), or the moment the sign-in window opens. Anonymous visitors never download it.
import type { SupabaseClient } from "@supabase/supabase-js";
import { readStored } from "../lib/storage";
import { readServer, setFavorite, setFollow, uploadLocal, type Saved } from "../lib/sync";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";
import { viaGate } from "./rest";

export type User = { id: string; email: string; name?: string };

export interface AccountBackend {
  /** True when a session may exist (so the backend should be started on page load). */
  hasStoredSession(): boolean;
  restore(): Promise<User | null>;
  onSignedOut(cb: () => void): () => void;
  sendCode(email: string): Promise<void>;
  verifyCode(email: string, code: string): Promise<User>;
  google(): Promise<void>;
  signOut(): Promise<void>;
  readSaved(userId: string): Promise<Saved | null>;
  uploadLocal(userId: string, local: Saved): Promise<void>;
  setFavorite(userId: string, campaignId: string, on: boolean): Promise<void>;
  setFollow(userId: string, storeSlug: string, on: boolean): Promise<void>;
  deleteAccount(userId: string): Promise<void>;
}

// Google returns here; the page must be in Supabase Auth's Redirect URLs list.
export const AUTH_REDIRECT = `${location.origin}/app/`;

let client: Promise<SupabaseClient> | null = null;
function db(): Promise<SupabaseClient> {
  client ??= import("@supabase/supabase-js").then(({ createClient }) =>
    createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce", storageKey: "dropy-web-auth" },
      global: { fetch: (input, init) => fetch(typeof input === "string" ? viaGate(input) : input, init) },
    }),
  );
  return client;
}

async function userOf(c: SupabaseClient, id: string, email: string): Promise<User> {
  const { data } = await c.from("users").select("name").eq("id", id).maybeSingle();
  return { id, email, name: (data as { name: string | null } | null)?.name ?? undefined };
}

const SESSION_KEY = "dropy-web-auth";

const live: AccountBackend = {
  hasStoredSession: () => !!readStored(SESSION_KEY) || new URLSearchParams(location.search).has("code"),
  async restore() {
    const c = await db();
    const { data } = await c.auth.getSession();
    const u = data.session?.user;
    // Drop ?code= (Google's return) from the address bar once it has been traded for a session.
    if (new URLSearchParams(location.search).has("code")) history.replaceState(history.state, "", location.pathname);
    return u ? userOf(c, u.id, u.email ?? "") : null;
  },
  onSignedOut(cb) {
    let unsub = () => {};
    void db().then((c) => {
      const { data } = c.auth.onAuthStateChange((event) => event === "SIGNED_OUT" && cb());
      unsub = () => data.subscription.unsubscribe();
    });
    return () => unsub();
  },
  async sendCode(email) {
    const c = await db();
    const { error } = await c.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
    if (error) throw error;
  },
  async verifyCode(email, code) {
    const c = await db();
    const { data, error } = await c.auth.verifyOtp({ email, token: code, type: "email" });
    if (error || !data.user) throw error ?? new Error("no user");
    return userOf(c, data.user.id, data.user.email ?? email);
  },
  async google() {
    const c = await db();
    const { error } = await c.auth.signInWithOAuth({ provider: "google", options: { redirectTo: AUTH_REDIRECT } });
    if (error) throw error;
  },
  async signOut() {
    const c = await db();
    await c.auth.signOut();
  },
  readSaved: async (id) => readServer(await db(), id),
  uploadLocal: async (id, local) => uploadLocal(await db(), id, local),
  setFavorite: async (id, campaign, on) => setFavorite(await db(), id, campaign, on),
  setFollow: async (id, slug, on) => setFollow(await db(), id, slug, on),
  async deleteAccount(userId) {
    // Same steps as the app (app-state.ts deleteAccount): list the account's
    // files, delete the account (RPC), then remove the files; file cleanup is best effort.
    const c = await db();
    const files: { bucket: string; paths: string[] }[] = [{ bucket: "avatars", paths: [`${userId}/avatar`] }];
    try {
      const { data: photos } = await c.storage.from("campaign-photos").list(userId, { limit: 1000 });
      if (photos?.length) files.push({ bucket: "campaign-photos", paths: photos.map((f) => `${userId}/${f.name}`) });
      const klub: string[] = [];
      const { data: mine } = await c.rpc("klub_my_photos");
      if (Array.isArray(mine)) klub.push(...(mine as string[]));
      const { data: klubFiles } = await c.storage.from("klub-photos").list(userId, { limit: 1000 });
      if (klubFiles) klub.push(...klubFiles.map((f) => `${userId}/${f.name}`));
      if (klub.length) files.push({ bucket: "klub-photos", paths: klub });
      const { data: store } = await c.rpc("get_my_store").maybeSingle();
      const storeId = (store as { id?: string } | null)?.id;
      if (storeId) files.push({ bucket: "store-logos", paths: [`${storeId}/logo`] });
    } catch (err) {
      console.warn("listing the account's files failed:", err);
    }
    const { error } = await c.rpc("delete_my_account");
    if (error) throw error;
    for (const { bucket, paths } of files) {
      try {
        await c.storage.from(bucket).remove(paths);
      } catch (err) {
        console.warn(`${bucket} cleanup failed:`, err);
      }
    }
    await c.auth.signOut();
  },
};

let fixtureBackend: Promise<AccountBackend> | null = null;
export function accountBackend(): Promise<AccountBackend> {
  if (import.meta.env.VITE_DATA !== "fixtures") return Promise.resolve(live);
  fixtureBackend ??= import("./account-fixture").then((m) => m.fixtureAccount);
  return fixtureBackend;
}

export const hasStoredSession = () => (import.meta.env.VITE_DATA === "fixtures" ? !!readStored("dropy-fixture-user") : live.hasStoredSession());
