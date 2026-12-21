import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { readServer, setFavorite, setFollow, toggled, uploadLocal } from "./sync";

type Call = { table: string; op: string; args: unknown[] };

/** A tiny stand-in for supabase-js's query builder: records calls, answers from `answers[table]`. */
function fakeDb(answers: Record<string, { data?: unknown; error?: { message: string; code?: string } | null }> = {}) {
  const calls: Call[] = [];
  const db = {
    from(table: string) {
      const result = () => Promise.resolve({ data: answers[table]?.data ?? null, error: answers[table]?.error ?? null });
      const chain: Record<string, unknown> = {};
      for (const op of ["select", "insert", "upsert", "delete", "eq", "in"]) {
        chain[op] = (...args: unknown[]) => {
          calls.push({ table, op, args });
          return chain;
        };
      }
      chain.maybeSingle = () => result();
      chain.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => result().then(res, rej);
      return chain;
    },
  };
  return { db: db as unknown as SupabaseClient, calls };
}

const U = "11111111-1111-4111-8111-111111111111";

describe("sync", () => {
  it("uploads device saves on sign-in: uuids only, follows by store id, duplicates ignored", async () => {
    const { db, calls } = fakeDb({ stores: { data: [{ id: "s1" }] } });
    await uploadLocal(db, "u1", { favorites: [U, "mock-1"], follows: ["bravo"] });
    const fav = calls.find((c) => c.table === "favorites" && c.op === "upsert")!;
    expect(fav.args[0]).toEqual([{ user_id: "u1", campaign_id: U }]);
    expect(fav.args[1]).toEqual({ onConflict: "user_id,campaign_id", ignoreDuplicates: true });
    const fol = calls.find((c) => c.table === "follows" && c.op === "upsert")!;
    expect(fol.args[0]).toEqual([{ user_id: "u1", store_id: "s1" }]);
  });

  it("reads the server set (follows as slugs)", async () => {
    const { db } = fakeDb({ favorites: { data: [{ campaign_id: U }] }, follows: { data: [{ stores: { slug: "bravo" } }, { stores: null }] } });
    expect(await readServer(db, "u1")).toEqual({ favorites: [U], follows: ["bravo"] });
  });

  it("a failed read is null, not an empty set", async () => {
    const { db } = fakeDb({ favorites: { error: { message: "timeout" } }, follows: { data: [] } });
    expect(await readServer(db, "u1")).toBeNull();
  });

  it("save/unsave writes one row; an existing row is fine", async () => {
    const { db, calls } = fakeDb({ favorites: { error: { message: "dup", code: "23505" } } });
    await expect(setFavorite(db, "u1", U, true)).resolves.toBeUndefined();
    expect(calls.find((c) => c.op === "insert")!.args[0]).toEqual({ user_id: "u1", campaign_id: U });
    const del = fakeDb();
    await setFavorite(del.db, "u1", U, false);
    expect(del.calls.filter((c) => c.op === "eq").map((c) => c.args)).toEqual([["user_id", "u1"], ["campaign_id", U]]);
  });

  it("follow looks the store id up by slug; unknown store does nothing", async () => {
    const { db, calls } = fakeDb({ stores: { data: { id: "s9" } } });
    await setFollow(db, "u1", "bravo", true);
    expect(calls.find((c) => c.table === "follows" && c.op === "insert")!.args[0]).toEqual({ user_id: "u1", store_id: "s9" });
    const none = fakeDb({ stores: { data: null } });
    await setFollow(none.db, "u1", "nope", true);
    expect(none.calls.some((c) => c.table === "follows")).toBe(false);
  });

  it("toggled keeps newest first", () => {
    expect(toggled(["a", "b"], "c", true)).toEqual(["c", "a", "b"]);
    expect(toggled(["a", "b"], "a", false)).toEqual(["b"]);
  });
});
