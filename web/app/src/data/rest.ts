// Plain fetch against Supabase's REST API for the public reads, so the home
// page does not load supabase-js (~45 KB gzip). supabase-js comes in only with
// sign-in (data/auth.ts).
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "ApiError";
  }
}

const TIMEOUT_MS = 20_000;

function headers(token?: string): Record<string, string> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) throw new ApiError("Supabase ünvanı və ya açarı təyin edilməyib (VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY).");
  return { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token ?? SUPABASE_ANON_KEY}`, Accept: "application/json" };
}

/** GET /rest/v1/<table>?<query> as JSON. `query` is a PostgREST query string. */
export async function restGet<T>(table: string, query: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const url = `${SUPABASE_URL}/rest/v1/${table}?${new URLSearchParams(query).toString()}`;
  const res = await fetch(url, { headers: headers(), signal: signal ?? AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new ApiError(`${table}: HTTP ${res.status}`, res.status);
  return (await res.json()) as T;
}

/** POST /rest/v1/rpc/<fn>. `keepalive`: still sent when the click leaves the page. */
export async function rpc<T>(fn: string, body: unknown, signal?: AbortSignal, keepalive = false): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { ...headers(), "Content-Type": "application/json" },
    body: JSON.stringify(body),
    keepalive,
    signal: signal ?? AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new ApiError(`${fn}: HTTP ${res.status}`, res.status);
  return (await res.json()) as T;
}
