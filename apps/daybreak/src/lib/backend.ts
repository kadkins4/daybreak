import type { SyncBackend, SyncRow, WriteResult } from "@daybreak/core";

import { supabase } from "./supabase";
import { TABLES, type TableName } from "./tables";

const PAGE = 1000;
/** Postgres: a row with this key is already there. */
const TAKEN = "23505";

/**
 * True when the backend said a value itself is bad, so sending it again can
 * never work. A "not allowed" answer is different: that is what a signed-out
 * screen gets, and the change must be kept until the next sign-in.
 */
const badValue = (error: { code?: string }) =>
  /^(22|23)[0-9A-Z]{3}$/.test(error.code ?? "");

const failed = (error: { code?: string }): WriteResult => ({
  state: badValue(error) ? "refused" : "failed",
  error,
});

/** One table in Supabase, as the saving code in the core package needs it. */
export function tableBackend(table: TableName, userId: string): SyncBackend {
  const { key: keys, columns, version, most, times = [] } = TABLES[table];
  const named = (key: string) => {
    const parts = key.split("|");
    return Object.fromEntries(keys.map((column, at) => [column, parts[at]]));
  };
  const read = (row: SyncRow): SyncRow => {
    const next = { ...row };
    for (const column of times) {
      const value = next[column];
      if (value) next[column] = new Date(value as string).toISOString();
    }
    return next;
  };
  // What tells versions apart, or something to show that a row was there.
  const answer = (version.length > 0 ? version : keys).join(", ");

  return {
    async list(since) {
      const rows: SyncRow[] = [];
      for (;;) {
        const size = Math.min(PAGE, (most ?? Infinity) - rows.length);
        let query = supabase.from(table).select(columns.join(", "));
        if (since) query = query.gte("updated_at", since);
        for (const column of keys) {
          query = query.order(column, { ascending: false });
        }
        const { data, error } = await query.range(
          rows.length,
          rows.length + size - 1
        );
        if (error) throw error;
        const page = data as unknown as SyncRow[];
        rows.push(...page.map(read));
        if (page.length < size || rows.length === most) return rows;
      }
    },
    async get(wanted) {
      let query = supabase.from(table).select(columns.join(", "));
      for (const column of keys) {
        const values = new Set(wanted.map((key) => named(key)[column]));
        query = query.in(column, [...values]);
      }
      const { data, error } = await query;
      if (error) throw error;
      return (data as unknown as SyncRow[]).map(read);
    },
    async insert(key, values) {
      const { data, error } = await supabase
        .from(table)
        .insert({ user_id: userId, ...named(key), ...values })
        .select(answer);
      if (error?.code === TAKEN) return { state: "stale" };
      if (error) return failed(error);
      const [row] = data as unknown as SyncRow[];
      return { state: "saved", row: { ...named(key), ...row } };
    },
    async update(key, values, held) {
      let query = supabase.from(table).update(values).match(named(key));
      for (const column of version) query = query.eq(column, held[column]);
      const { data, error } = await query.select(answer);
      if (error) return failed(error);
      const [row] = data as unknown as SyncRow[];
      return row ? { state: "saved", row } : { state: "stale" };
    },
    async remove(key) {
      const { error } = await supabase.from(table).delete().match(named(key));
      return error ? failed(error) : { state: "saved", row: {} };
    },
  };
}
