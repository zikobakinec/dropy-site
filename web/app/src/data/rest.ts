// Plain fetch against Supabase's REST API for the public reads, so the home
// page does not load supabase-js (~45 KB gzip). supabase-js comes in only with
// sign-in (data/account.ts).
//
// No key and no headers: the gate adds the public key, and the browser sends one
// request instead of two (a header of our own makes it ask first, OPTIONS).
import { GATE_URL, SUPABASE_URL } from "./config";

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) {
    super(message);
    this.name = "ApiError";
  }
}

const TIMEOUT_MS = 20_000;

/** The database's address at our gate; sign-in and photos stay where they are. */
export const viaGate = (url: string): string => (url.startsWith(`${SUPABASE_URL}/rest/v1/`) ? GATE_URL + url.slice(SUPABASE_URL.length) : url);

/** GET /rest/v1/<table>?<query> as JSON. `query` is a PostgREST query string. */
export async function restGet<T>(table: string, query: Record<string, string>, signal?: AbortSignal): Promise<T> {
  const url = `${GATE_URL}/rest/v1/${table}?${new URLSearchParams(query).toString()}`;
  const res = await fetch(url, { signal: signal ?? AbortSignal.timeout(TIMEOUT_MS) });
  if (!res.ok) throw new ApiError(`${table}: HTTP ${res.status}`, res.status);
  return (await res.json()) as T;
}

/** POST /rest/v1/rpc/<fn>. `keepalive`: still sent when the click leaves the page. */
export async function rpc<T>(fn: string, body: unknown, signal?: AbortSignal, keepalive = false): Promise<T> {
  const res = await fetch(`${GATE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    body: JSON.stringify(body),
    keepalive,
    signal: signal ?? AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new ApiError(`${fn}: HTTP ${res.status}`, res.status);
  return (await res.json()) as T;
}
