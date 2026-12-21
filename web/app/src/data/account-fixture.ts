// Test sign-in for VITE_DATA=fixtures: any e-mail, code 123456. Nothing leaves the browser.
import type { Saved } from "../lib/sync";
import type { AccountBackend, User } from "./account";

const KEY = "dropy-fixture-user";
const SAVED = "dropy-fixture-saved";
const read = (): Saved => JSON.parse(localStorage.getItem(SAVED) ?? '{"favorites":[],"follows":[]}') as Saved;
const write = (s: Saved) => localStorage.setItem(SAVED, JSON.stringify(s));

export const fixtureAccount: AccountBackend = {
  hasStoredSession: () => !!localStorage.getItem(KEY),
  async restore() {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  },
  onSignedOut: () => () => {},
  async sendCode(email) {
    if (!email.includes("@")) throw new Error("bad email");
  },
  async verifyCode(email, code) {
    if (code !== "123456") throw Object.assign(new Error("Token has expired or is invalid"), { code: "otp_expired" });
    const user: User = { id: "fixture-user", email, name: "Test istifadəçi" };
    localStorage.setItem(KEY, JSON.stringify(user));
    return user;
  },
  async google() {
    throw new Error("Google test rejimində yoxdur");
  },
  async signOut() {
    localStorage.removeItem(KEY);
  },
  readSaved: async () => read(),
  async uploadLocal(_id, local) {
    const s = read();
    write({ favorites: [...new Set([...local.favorites, ...s.favorites])], follows: [...new Set([...local.follows, ...s.follows])] });
  },
  async setFavorite(_id, campaign, on) {
    const s = read();
    write({ ...s, favorites: on ? [campaign, ...s.favorites.filter((x) => x !== campaign)] : s.favorites.filter((x) => x !== campaign) });
  },
  async setFollow(_id, slug, on) {
    const s = read();
    write({ ...s, follows: on ? [slug, ...s.follows.filter((x) => x !== slug)] : s.follows.filter((x) => x !== slug) });
  },
  async deleteAccount() {
    localStorage.removeItem(KEY);
    localStorage.removeItem(SAVED);
  },
};
