// Tells our Sentry when something breaks (audit 2026-12-22, D19-03). No
// library: one small message per problem, nothing personal in it. The same
// file is used by the edge functions, the admin and the seller panel (a test
// compares the copies). Without an address (dsn) it does nothing.

export type Report = (error: unknown, where?: string) => Promise<void>;

type Options = {
  dsn: string | undefined;
  app: string;
  release?: string;
  send?: (url: string, init: RequestInit) => Promise<unknown>;
};

const MOST = 5;
// A lost connection and the browser's own noise are not our errors.
const NOT_OURS = /failed to fetch|load failed|networkerror|network request failed|resizeobserver loop|^script error\.?$/i;
const FROM_EXTENSION = /(?:chrome|moz|safari-web)-extension:\/\//;

export function withoutPersonal(text: string): string {
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [token]")
    .replace(/\beyJ[A-Za-z0-9_-]{8,}(?:\.[A-Za-z0-9_-]+)*/g, "[token]")
    .replace(/\b(?:sk-|sb_(?:publishable|secret)_)[A-Za-z0-9_-]{8,}/g, "[token]")
    .replace(/([?&#](?:access_token|refresh_token|token|code|apikey|api_key)=)[^&#\s]+/gi, "$1[token]")
    .replace(/\+?\d[\d\s-]{7,}\d/g, "[phone]")
    .slice(0, 1000);
}

function describeError(error: unknown): { type: string; value: string; stack: string } {
  if (error instanceof Error) return { type: error.name, value: error.message, stack: error.stack ?? "" };
  if (error && typeof error === "object") {
    const { code, message } = error as { code?: unknown; message?: unknown };
    return { type: "Error", value: [code, message].filter(Boolean).join(" ") || JSON.stringify(error), stack: "" };
  }
  return { type: "Error", value: String(error), stack: "" };
}

function framesOf(stack: string) {
  const frames = [];
  for (const line of stack.split("\n")) {
    // Chrome, Deno: "at load (file:1:2)"; Firefox, Safari: "load@file:1:2"
    const m = /^\s*at (?:async )?(?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/.exec(line) ?? /^\s*(.*?)@(.+?):(\d+):(\d+)$/.exec(line);
    if (m) frames.push({ filename: withoutPersonal(m[2]!), function: m[1] || "?", lineno: Number(m[3]), colno: Number(m[4]), in_app: true });
  }
  return frames.reverse().slice(-30);
}

export function errorReporter({ dsn, app, release, send = (url, init) => fetch(url, init) }: Options): Report {
  const address = /^https:\/\/([^@/]+)@([^/]+)\/(\d+)$/.exec(dsn ?? "");
  const said = new Set<string>();
  return async (error, where) => {
    try {
      if (!address) return;
      const { type, value, stack } = describeError(error);
      if (NOT_OURS.test(value) || FROM_EXTENSION.test(stack)) return;
      const key = `${where ?? ""} ${type} ${value}`;
      if (said.has(key) || said.size >= MOST) return;
      said.add(key);
      const [, publicKey, host, project] = address;
      const id = crypto.randomUUID().replace(/-/g, "");
      const event = {
        event_id: id,
        timestamp: Date.now() / 1000,
        platform: "javascript",
        level: "error",
        environment: "production",
        ...(release ? { release: `${app}@${release}` } : {}),
        tags: { app, ...(where ? { where } : {}) },
        exception: { values: [{ type, value: withoutPersonal(value), stacktrace: { frames: framesOf(stack) } }] },
      };
      const body = [JSON.stringify({ event_id: id, sent_at: new Date().toISOString() }), JSON.stringify({ type: "event" }), JSON.stringify(event)].join("\n");
      // Plain text: the browser then needs no permission question first.
      await send(`https://${host}/api/${project}/envelope/?sentry_key=${publicKey}&sentry_version=7`, { method: "POST", body, keepalive: true });
    } catch {
      // Reporting an error must never make another one.
    }
  };
}
