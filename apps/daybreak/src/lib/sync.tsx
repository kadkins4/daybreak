import {
  createSync,
  type Sync,
  type SyncRow,
  type SyncState,
} from "@daybreak/core";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { Platform } from "react-native";

import { tableBackend } from "./backend";
import { bringOldSaves } from "./old-saves";
import { readJson, writeJson } from "./storage";
import { supabase } from "./supabase";
import { TABLES, type TableName } from "./tables";

type Syncs = Record<TableName, Sync>;
const NAMES = Object.keys(TABLES) as TableName[];

const keyOf = (table: TableName, row: SyncRow) =>
  TABLES[table].key.map((column) => row[column]).join("|");

function createSyncs(userId: string): Syncs {
  const syncs = {} as Syncs;
  for (const table of NAMES) {
    const { after, ...rules } = TABLES[table];
    syncs[table] = createSync({
      ...rules,
      backend: tableBackend(table, userId),
      storage: { read: readJson, write: writeJson },
      copyName: `daybreak.sync.${table}.copy.${userId}`,
      outboxName: `daybreak.sync.${table}.outbox.${userId}`,
      keyOf: (row) => keyOf(table, row),
      stamp: rules.version.includes("updated_at")
        ? () => ({ updated_at: new Date().toISOString() })
        : undefined,
      before: after && (() => syncs[after].send()),
    });
  }
  return syncs;
}

/** Hears what other screens change in one table. */
function listen(syncs: Syncs, table: TableName, userId: string) {
  const { along } = TABLES[table];
  let subscribedBefore = false;
  return supabase
    .channel(`${table}-${userId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table },
      (payload) => {
        const removed = payload.eventType === "DELETE";
        const row: SyncRow = removed ? payload.old : payload.new;
        syncs[table].heard(keyOf(table, row), removed ? null : row);
        if (along) void syncs[along].pull();
      }
    )
    .subscribe((state) => {
      if (state !== "SUBSCRIBED") return;
      // After a dropped connection, catch up on anything missed.
      if (subscribedBefore) void syncs[table].pull();
      subscribedBefore = true;
    });
}

const SyncContext = createContext<Syncs | null>(null);

/** Saves and fetches everything of one person's, for the whole app. */
export function SyncProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const [syncs] = useState(() => createSyncs(userId));

  useEffect(() => {
    let stopped = false;
    const all = Object.values(syncs);
    void bringOldSaves(userId).then(() => {
      if (stopped) return;
      for (const sync of all) void sync.start();
    });
    // Settings has no live changes. It is looked at along with Journeys.
    const channels = NAMES.filter((table) => table !== "settings").map(
      (table) => listen(syncs, table, userId)
    );
    // When the connection or the page comes back, send and catch up.
    const wake = () => {
      for (const sync of all) sync.wake();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") wake();
    };
    if (Platform.OS === "web") {
      window.addEventListener("online", wake);
      document.addEventListener("visibilitychange", onVisible);
    }
    return () => {
      stopped = true;
      for (const sync of all) sync.stop();
      for (const channel of channels) void supabase.removeChannel(channel);
      if (Platform.OS === "web") {
        window.removeEventListener("online", wake);
        document.removeEventListener("visibilitychange", onVisible);
      }
    };
  }, [syncs, userId]);

  return <SyncContext.Provider value={syncs}>{children}</SyncContext.Provider>;
}

export interface Table<T> extends Omit<SyncState, "rows"> {
  /** Every row by its key, with this screen's changes on top. */
  items: Readonly<Record<string, T>>;
  sync: Sync;
}

/**
 * One table, with each row made into what the screens use. `toItem` must not
 * change between draws: a row that has not changed is not made again.
 */
export function useTable<T>(
  table: TableName,
  toItem: (row: SyncRow, key: string) => T
): Table<T> {
  const syncs = useContext(SyncContext);
  if (!syncs) throw new Error("useTable must be used inside SyncProvider");
  const sync = syncs[table];
  const state = useSyncExternalStore(
    sync.subscribe,
    sync.getState,
    sync.getState
  );
  const [made] = useState(() => new WeakMap<SyncRow, T>());
  const { rows, status, waiting } = state;
  const items = useMemo(() => {
    const next: Record<string, T> = {};
    for (const [key, row] of Object.entries(rows)) {
      if (!made.has(row)) made.set(row, toItem(row, key));
      next[key] = made.get(row)!;
    }
    return next;
  }, [rows, made, toItem]);
  return useMemo(
    () => ({ status, waiting, items, sync }),
    [status, waiting, items, sync]
  );
}

/** One answer for several tables: an error or a wait in any counts. */
export function together(...all: SyncState["status"][]): SyncState["status"] {
  if (all.includes("error")) return "error";
  return all.includes("loading") ? "loading" : "ready";
}
