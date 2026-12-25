import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";

import { readJson, writeJson } from "./storage";
import { supabase } from "./supabase";

type Row = { id: string };
/** Rows by id changed here and not sent yet. Null means deleted. */
type Pending<T> = Record<string, T | null>;

export interface RowStore<T extends Row> {
  status: "loading" | "ready" | "error";
  rows: T[];
  /** Add a row, or replace one with the same id. */
  save: (...rows: T[]) => void;
  remove: (id: string) => void;
  /** How many changes are waiting for a connection. Zero while online. */
  waiting: number;
}

/**
 * True when the backend said a value itself is bad, so sending it again can
 * never work. A "not allowed" answer is different: that is what a signed-out
 * screen gets, and the change must be kept until the next sign-in.
 */
export function badValue(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" && /^(22|23)[0-9A-Z]{3}$/.test(code);
}

function lay<T extends Row>(rows: readonly T[], pending: Pending<T>): T[] {
  const left = rows.filter((row) => !(row.id in pending));
  return [...left, ...Object.values(pending).filter((row) => row !== null)];
}

/**
 * A small table of whole rows with the Sleep Log's rules: a change shows at
 * once, is kept on this screen until it is sent, and arrives on the others.
 * `columns` maps each field to its column.
 */
export function useRowStore<T extends Row>(
  table: string,
  userId: string,
  columns: Record<keyof T & string, string>
): RowStore<T> {
  const [status, setStatus] = useState<RowStore<T>["status"]>("loading");
  const [saved, setSaved] = useState<T[]>([]);
  const [pending, setPendingState] = useState<Pending<T>>({});
  const [offline, setOffline] = useState(false);
  const pendingRef = useRef<Pending<T>>({});
  const sending = useRef(false);
  const hasData = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const snapshotKey = `daybreak.${table}.snapshot.${userId}`;
  const pendingKey = `daybreak.${table}.outbox.${userId}`;

  const setPending = useCallback(
    (next: Pending<T>) => {
      pendingRef.current = next;
      setPendingState(next);
      void writeJson(pendingKey, next);
    },
    [pendingKey]
  );

  const send = useCallback(async () => {
    if (sending.current) return;
    sending.current = true;
    for (;;) {
      const [id] = Object.keys(pendingRef.current);
      if (id === undefined) break;
      const row = pendingRef.current[id];
      const { error } = row
        ? await supabase.from(table).upsert(
            {
              user_id: userId,
              ...Object.fromEntries(
                Object.entries(columns).map(([field, column]) => [
                  column,
                  row[field as keyof T],
                ])
              ),
              updated_at: new Date().toISOString(),
            },
            { onConflict: "user_id,id" }
          )
        : await supabase.from(table).delete().eq("id", id);
      if (error && !badValue(error)) {
        // No connection, most likely. Keep the change and try again shortly.
        setOffline(true);
        sending.current = false;
        if (retry.current) clearTimeout(retry.current);
        retry.current = setTimeout(() => void send(), 5000);
        return;
      }
      if (!error) setSaved((current) => lay(current, { [id]: row }));
      // Changed again while sending: the newer row still has to go.
      if (pendingRef.current[id] === row) {
        const left = { ...pendingRef.current };
        delete left[id];
        setPending(left);
      }
    }
    sending.current = false;
    setOffline(false);
  }, [table, userId, columns, setPending]);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase
      .from(table)
      .select(Object.values(columns).join(", "));
    if (error) {
      if (!hasData.current) setStatus("error");
      return;
    }
    const rows = data as unknown as Record<string, unknown>[];
    setSaved(
      rows.map(
        (row) =>
          Object.fromEntries(
            Object.entries(columns).map(([field, column]) => [
              field,
              row[column as string],
            ])
          ) as T
      )
    );
    hasData.current = true;
    setStatus("ready");
  }, [table, columns]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [snapshot, waiting] = await Promise.all([
        readJson<T[]>(snapshotKey),
        readJson<Pending<T>>(pendingKey),
      ]);
      if (cancelled) return;
      if (waiting) {
        pendingRef.current = { ...waiting, ...pendingRef.current };
        setPendingState(pendingRef.current);
      }
      if (snapshot) {
        setSaved(snapshot);
        hasData.current = true;
        setStatus("ready");
      }
      await refresh();
      void send();
    })();
    return () => {
      cancelled = true;
      if (retry.current) clearTimeout(retry.current);
    };
  }, [snapshotKey, pendingKey, refresh, send]);

  useEffect(() => {
    if (status === "ready") void writeJson(snapshotKey, saved);
  }, [status, saved, snapshotKey]);

  // Live sync, and a catch-up when the connection or the page comes back.
  useEffect(() => {
    let subscribedBefore = false;
    const channel = supabase
      .channel(`${table}-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        () => void refresh()
      )
      .subscribe((state) => {
        if (state !== "SUBSCRIBED") return;
        if (subscribedBefore) void refresh();
        subscribedBefore = true;
      });
    const wake = () => {
      void send();
      void refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") wake();
    };
    if (Platform.OS === "web") {
      window.addEventListener("online", wake);
      document.addEventListener("visibilitychange", onVisible);
    }
    return () => {
      void supabase.removeChannel(channel);
      if (Platform.OS === "web") {
        window.removeEventListener("online", wake);
        document.removeEventListener("visibilitychange", onVisible);
      }
    };
  }, [table, userId, refresh, send]);

  const rows = useMemo(() => lay(saved, pending), [saved, pending]);
  return useMemo(
    () => ({
      status,
      rows,
      save(...changed) {
        const next = { ...pendingRef.current };
        for (const row of changed) next[row.id] = row;
        setPending(next);
        void send();
      },
      remove(id) {
        setPending({ ...pendingRef.current, [id]: null });
        void send();
      },
      waiting: offline ? Object.keys(pending).length : 0,
    }),
    [status, rows, offline, pending, setPending, send]
  );
}
