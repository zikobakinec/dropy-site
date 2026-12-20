import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { accountBackend, hasStoredSession, type User } from "../data/account";
import { toggled, type Saved } from "../lib/sync";

type Status = "anonymous" | "restoring" | "signed-in";

type AccountState = {
  user: User | null;
  status: Status;
  favorites: string[];
  follows: string[];
  isSaved: (id: string) => boolean;
  isFollowing: (slug: string) => boolean;
  toggleSaved: (id: string) => void;
  toggleFollow: (slug: string) => void;
  /** Opens the sign-in window; `reason` is a line shown above the form. */
  openLogin: (reason?: string) => void;
  closeLogin: () => void;
  login: { open: boolean; reason?: string };
  signedIn: (user: User) => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  syncError: string | null;
};

const Ctx = createContext<AccountState | null>(null);
const LOCAL = "dropy-web-saved";

function readLocal(): Saved {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL) ?? "") as Saved;
    return { favorites: Array.isArray(v.favorites) ? v.favorites : [], follows: Array.isArray(v.follows) ? v.follows : [] };
  } catch {
    return { favorites: [], follows: [] };
  }
}

/**
 * Account and saved lists. Signed out, saves stay in this browser; on sign-in
 * they are uploaded and the account's lists (shared with the app) replace them.
 */
export function AccountProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<Status>(() => (hasStoredSession() ? "restoring" : "anonymous"));
  const [saved, setSaved] = useState<Saved>(readLocal);
  const [login, setLogin] = useState<{ open: boolean; reason?: string }>({ open: false });
  const [syncError, setSyncError] = useState<string | null>(null);
  const savedRef = useRef(saved);
  savedRef.current = saved;

  useEffect(() => {
    localStorage.setItem(LOCAL, JSON.stringify(saved));
  }, [saved]);

  const loadServer = useCallback(async (u: User) => {
    const backend = await accountBackend();
    const server = await backend.readSaved(u.id);
    if (server) setSaved(server);
  }, []);

  // A stored session (or Google's return): start the auth layer right away.
  useEffect(() => {
    if (status !== "restoring") return;
    let cancelled = false;
    void (async () => {
      const backend = await accountBackend();
      const u = await backend.restore().catch(() => null);
      if (cancelled) return;
      if (!u) return setStatus("anonymous");
      const fresh = new URLSearchParams(location.search).has("code");
      if (fresh) await backend.uploadLocal(u.id, savedRef.current).catch(() => undefined);
      setUser(u);
      setStatus("signed-in");
      await loadServer(u);
      backend.onSignedOut(() => {
        setUser(null);
        setStatus("anonymous");
      });
    })();
    return () => {
      cancelled = true;
    };
  }, [status, loadServer]);

  const signedIn = useCallback(
    async (u: User) => {
      const backend = await accountBackend();
      await backend.uploadLocal(u.id, savedRef.current).catch(() => undefined);
      setUser(u);
      setStatus("signed-in");
      setLogin({ open: false });
      await loadServer(u);
    },
    [loadServer],
  );

  const write = useCallback(
    (kind: "favorites" | "follows", value: string) => {
      const on = !savedRef.current[kind].includes(value);
      setSaved((s) => ({ ...s, [kind]: toggled(s[kind], value, on) }));
      if (!user) return;
      void accountBackend()
        .then((b) => (kind === "favorites" ? b.setFavorite(user.id, value, on) : b.setFollow(user.id, value, on)))
        .then(() => setSyncError(null))
        .catch(() => {
          // Put it back as it was: the list must show what the account really has.
          setSaved((s) => ({ ...s, [kind]: toggled(s[kind], value, !on) }));
          setSyncError("Dəyişikliyi yadda saxlamaq alınmadı. İnternet bağlantısını yoxlayıb yenidən cəhd edin.");
        });
    },
    [user],
  );

  const value = useMemo<AccountState>(
    () => ({
      user,
      status,
      favorites: saved.favorites,
      follows: saved.follows,
      isSaved: (id) => saved.favorites.includes(id),
      isFollowing: (slug) => saved.follows.includes(slug),
      toggleSaved: (id) => write("favorites", id),
      toggleFollow: (slug) => write("follows", slug),
      openLogin: (reason) => setLogin({ open: true, reason }),
      closeLogin: () => setLogin({ open: false }),
      login,
      signedIn,
      signOut: async () => {
        await (await accountBackend()).signOut();
        setUser(null);
        setStatus("anonymous");
        setSaved({ favorites: [], follows: [] });
      },
      deleteAccount: async () => {
        if (!user) return;
        await (await accountBackend()).deleteAccount(user.id);
        setUser(null);
        setStatus("anonymous");
        setSaved({ favorites: [], follows: [] });
      },
      syncError,
    }),
    [user, status, saved, write, login, signedIn, syncError],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAccount(): AccountState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAccount outside AccountProvider");
  return v;
}
