import {
  applyDayPatches,
  applySleepPatches,
  emptyDayEntry,
  emptySleepEntry,
  mergeChanges,
  type DayEntry,
  type DayKey,
  type DayPatch,
  type Move,
  type SleepEntry,
  type SleepPatch,
  type Supplement,
} from "@daybreak/core";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Platform } from "react-native";

import { newId } from "./id";
import { badValue } from "./rows";
import { readJson, writeJson } from "./storage";
import { supabase } from "./supabase";

type Field = keyof SleepPatch;

/** Each field of a Night and the column it is saved in. */
const COLUMNS: Record<Field, string> = {
  noCaffeine: "no_caffeine",
  lastCaffeine: "last_caffeine",
  windDown: "wind_down",
  supplements: "supplements",
  alcoholDrinks: "alcohol_drinks",
  lastAlcohol: "last_alcohol",
  dayNote: "day_note",
  position: "position",
  lightsOut: "lights_out",
  wake: "wake",
  paralysisOrDreams: "paralysis_or_dreams",
  paralysisNote: "paralysis_note",
  sleepParalysis: "sleep_paralysis",
  intenseDream: "intense_dream",
  dreams: "dreams",
  wakeState: "wake_state",
  sleptThrough: "slept_through",
  wakeCount: "wake_count",
  wakeReasons: "wake_reasons",
  backToSleep: "back_to_sleep",
  awakeMinutes: "awake_minutes",
  wakeTimes: "wake_times",
  mood: "mood",
  energyDip: "energy_dip",
  energy: "energy",
  napped: "napped",
  napMinutes: "nap_minutes",
  away: "away",
  note: "note",
};
const FIELDS = Object.keys(COLUMNS) as Field[];

type Row = Record<string, unknown> & { day: DayKey };
type Entries = Record<DayKey, SleepEntry>;
type Days = Record<DayKey, DayEntry>;

/** The answers kept on the day itself. Each column has its field's name. */
const DAY_FIELDS: (keyof DayPatch)[] = ["weight", "meals", "moves"];

/** Changes made on this screen that have not reached the backend yet. */
interface Outbox {
  entries: Record<DayKey, SleepPatch>;
  /** Weight, food and movement. Missing on a copy saved by an older version. */
  days?: Record<DayKey, DayPatch>;
  /** Appointment Notes, when they have been edited. */
  notes?: string;
  /**
   * What each changed list held before it was changed here, so what another
   * screen did to it meanwhile can be told apart and kept.
   */
  bases?: Record<string, Record<string, unknown>>;
}

/** Answers that are lists, by column. Two screens can each add to one. */
const LISTS = ["meals", "moves", "supplements"];
type Table = "sleep_entries" | "day_entries";
const baseKey = (table: Table, day: DayKey) => `${table}|${day}`;

const EMPTY: Outbox = { entries: {} };

function toEntry(row: Row): SleepEntry {
  const entry = emptySleepEntry(row.day) as unknown as Record<string, unknown>;
  for (const field of FIELDS) entry[field] = row[COLUMNS[field]] ?? null;
  return entry as unknown as SleepEntry;
}

function toRow(patch: SleepPatch): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  for (const field of FIELDS) {
    if (field in patch) row[COLUMNS[field]] = patch[field];
  }
  return row;
}

const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);

async function fetchEntries(): Promise<Entries> {
  const { data, error } = await supabase
    .from("sleep_entries")
    .select(["day", ...Object.values(COLUMNS)].join(", "))
    .order("day", { ascending: false })
    .limit(400);
  if (error) throw error;
  const entries: Entries = {};
  for (const row of data as unknown as Row[]) entries[row.day] = toEntry(row);
  return entries;
}

async function fetchDays(): Promise<Days> {
  const { data, error } = await supabase
    .from("day_entries")
    .select(["day", ...DAY_FIELDS].join(", "))
    .order("day", { ascending: false })
    .limit(400);
  if (error) throw error;
  const days: Days = {};
  for (const row of data as unknown as DayEntry[]) {
    days[row.day] = { ...emptyDayEntry(row.day), ...row };
  }
  return days;
}

/** Unsent changes, with what other screens did to the same lists in them. */
function withLists<P extends object>(
  table: Table,
  patches: Record<DayKey, P>,
  saved: Record<DayKey, object>,
  { bases }: Outbox
): Record<DayKey, P> {
  return Object.fromEntries(
    Object.entries(patches).map(([day, patch]) => {
      const base = bases?.[baseKey(table, day)];
      if (!base) return [day, patch];
      const next = { ...patch } as Record<string, unknown>;
      const held = saved[day] as Record<string, unknown> | undefined;
      for (const list of Object.keys(base)) {
        if (!(list in next)) continue;
        next[list] = mergeChanges(base[list], next[list], held?.[list] ?? null);
      }
      return [day, next as P];
    })
  );
}

/** Notes what a changed list held before. The newest change counts. */
function withBase(
  bases: Outbox["bases"],
  table: Table,
  day: DayKey,
  patch: object,
  held: object | undefined
): Outbox["bases"] {
  const lists = LISTS.filter((list) => list in patch);
  if (lists.length === 0) return bases;
  const key = baseKey(table, day);
  const now = held as Record<string, unknown> | undefined;
  return {
    ...bases,
    [key]: {
      ...bases?.[key],
      ...Object.fromEntries(lists.map((list) => [list, now?.[list] ?? null])),
    },
  };
}

/** Gives new walks and workouts an id. Older ones stay as they are. */
const named = (moves: Move[], before: Move[] | null | undefined): Move[] =>
  moves.map((move) =>
    move.id || move.session || before?.some((item) => same(item, move))
      ? move
      : { ...move, id: newId() }
  );

/** What is left of a change once some of it has been sent. */
function unsent<T extends object>(pending: T | undefined, sent: T): T | null {
  const left = { ...pending } as T;
  for (const field of Object.keys(sent) as (keyof T)[]) {
    // Changed again while sending: the newer value still has to go.
    if (same(left[field], sent[field])) delete left[field];
  }
  return Object.keys(left).length > 0 ? left : null;
}

/** Sets some answers of a Night or day, whatever else is on it. */
const upsertRow = (table: Table, userId: string, day: DayKey, row: object) =>
  supabase.from(table).upsert(
    {
      user_id: userId,
      day,
      ...row,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,day" }
  );

/**
 * Saves a change that has lists in it, together with what other screens did
 * to those lists since `base`. Gives back the row as it was saved. A write
 * from elsewhere between reading and saving is noticed, and it starts over.
 */
async function saveLists(
  table: Table,
  userId: string,
  day: DayKey,
  row: Record<string, unknown>,
  base: Record<string, unknown>
): Promise<{ error: unknown; row: Record<string, unknown> }> {
  const lists = LISTS.filter((column) => column in row);
  for (let tries = 0; tries < 5; tries += 1) {
    const { data, error } = await supabase
      .from(table)
      .select([...lists, "updated_at"].join(", "))
      .eq("day", day)
      .maybeSingle();
    if (error) return { error, row };
    const held = data as Record<string, unknown> | null;
    const merged = { ...row };
    for (const column of lists) {
      merged[column] = mergeChanges(
        base[column] ?? null,
        row[column],
        held?.[column] ?? null
      );
    }
    const values = { ...merged, updated_at: new Date().toISOString() };
    if (!held) {
      const { error } = await supabase
        .from(table)
        .insert({ user_id: userId, day, ...values });
      if (!error) return { error: null, row: merged };
      // Another screen just made the row.
      if (error.code === "23505") continue;
      return { error, row };
    }
    const saved = await supabase
      .from(table)
      .update(values)
      .eq("day", day)
      .eq("updated_at", held.updated_at)
      .select("day");
    if (saved.error) return { error: saved.error, row };
    if (saved.data.length > 0) return { error: null, row: merged };
  }
  return { error: new Error("The day kept changing"), row };
}

async function fetchNotes(): Promise<string> {
  const { data, error } = await supabase
    .from("settings")
    .select("appointment_notes")
    .maybeSingle();
  if (error) throw error;
  return data?.appointment_notes ?? "";
}

export interface SleepData {
  status: "loading" | "ready" | "error";
  /** Every Night held, with unsent changes on top. */
  entries: Entries;
  /** Change fields of a Night. Shows at once, and is sent when it can be. */
  save: (day: DayKey, patch: SleepPatch) => void;
  /** Weight, food and movement by day, with unsent changes on top. */
  days: Days;
  saveDay: (day: DayKey, patch: DayPatch) => void;
  /** Appointment Notes. */
  notes: string;
  setNotes: (text: string) => void;
  /** How many changes are waiting for a connection. Zero while online. */
  waiting: number;
}

const SleepContext = createContext<SleepData | null>(null);

export function SleepProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const [status, setStatus] = useState<SleepData["status"]>("loading");
  const [saved, setSaved] = useState<Entries>({});
  const [savedDays, setSavedDays] = useState<Days>({});
  const [savedNotes, setSavedNotes] = useState("");
  const [outbox, setOutboxState] = useState<Outbox>(EMPTY);
  // True after a send has failed, until one succeeds.
  const [offline, setOffline] = useState(false);

  const outboxRef = useRef<Outbox>(EMPTY);
  const sending = useRef(false);
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasData = useRef(false);

  const snapshotKey = `daybreak.sleep.snapshot.${userId}`;
  const outboxKey = `daybreak.sleep.outbox.${userId}`;

  const setOutbox = useCallback(
    (next: Outbox) => {
      outboxRef.current = next;
      setOutboxState(next);
      void writeJson(outboxKey, next);
    },
    [outboxKey]
  );

  const send = useCallback(async () => {
    if (sending.current) return;
    const batch = outboxRef.current;
    const nights = Object.keys(batch.entries);
    const days = Object.keys(batch.days ?? {});
    if (nights.length + days.length === 0 && batch.notes === undefined) return;
    sending.current = true;

    const fail = () => {
      // No connection, most likely. Keep the changes and try again shortly.
      sending.current = false;
      setOffline(true);
      if (retry.current) clearTimeout(retry.current);
      retry.current = setTimeout(() => void send(), 5000);
    };

    /** Saves one Night or day, and gives back its columns as saved. */
    const put = async (
      table: Table,
      day: DayKey,
      row: Record<string, unknown>
    ) => {
      if (!LISTS.some((column) => column in row)) {
        const { error } = await upsertRow(table, userId, day, row);
        return { error: error as unknown, row };
      }
      const base = outboxRef.current.bases?.[baseKey(table, day)] ?? {};
      return saveLists(table, userId, day, row, base);
    };
    /** Lists changed again while sending were changed from what was sent. */
    const settleBase = (
      table: Table,
      day: DayKey,
      sent: Record<string, unknown>,
      left: object | null
    ) => {
      const bases = { ...outboxRef.current.bases };
      const key = baseKey(table, day);
      if (left) {
        const lists = LISTS.filter((column) => column in sent);
        bases[key] = {
          ...bases[key],
          ...Object.fromEntries(lists.map((column) => [column, sent[column]])),
        };
      } else delete bases[key];
      return bases;
    };

    // One Night or day per request. Each sets only the fields that changed, so a
    // repeat after a lost answer does no harm.
    for (const day of nights) {
      const patch = batch.entries[day];
      const sent = toRow(patch);
      const { error, row } = await put("sleep_entries", day, sent);
      // A bad value can never be saved, so it is let go.
      if (error && !badValue(error)) return fail();
      if (!error) {
        const now =
          "supplements" in patch
            ? { ...patch, supplements: row.supplements as Supplement[] | null }
            : patch;
        setSaved((current) => applySleepPatches(current, { [day]: now }));
      }
      const pending = { ...outboxRef.current.entries };
      const left = unsent(pending[day], patch);
      if (left) pending[day] = left;
      else delete pending[day];
      const bases = settleBase("sleep_entries", day, sent, left);
      setOutbox({ ...outboxRef.current, entries: pending, bases });
    }
    for (const day of days) {
      const patch = batch.days![day];
      const { error, row } = await put("day_entries", day, { ...patch });
      if (error && !badValue(error)) return fail();
      if (!error) {
        setSavedDays((current) =>
          applyDayPatches(current, { [day]: row as DayPatch })
        );
      }
      const pending = { ...outboxRef.current.days };
      const left = unsent(pending[day], patch);
      if (left) pending[day] = left;
      else delete pending[day];
      const bases = settleBase("day_entries", day, { ...patch }, left);
      setOutbox({ ...outboxRef.current, days: pending, bases });
    }

    if (batch.notes !== undefined) {
      const { error } = await supabase
        .from("settings")
        .upsert(
          { user_id: userId, appointment_notes: batch.notes },
          { onConflict: "user_id" }
        );
      if (error && !badValue(error)) return fail();
      if (!error) setSavedNotes(batch.notes);
      if (outboxRef.current.notes === batch.notes) {
        setOutbox({ ...outboxRef.current, notes: undefined });
      }
    }

    sending.current = false;
    setOffline(false);
    if (retry.current) clearTimeout(retry.current);
    const now = outboxRef.current;
    if (
      Object.keys(now.entries).length > 0 ||
      Object.keys(now.days ?? {}).length > 0 ||
      now.notes !== undefined
    ) {
      void send();
    }
  }, [userId, setOutbox]);

  const refresh = useCallback(async () => {
    try {
      const [entries, days, notes] = await Promise.all([
        fetchEntries(),
        fetchDays(),
        fetchNotes(),
      ]);
      setSaved(entries);
      setSavedDays(days);
      setSavedNotes(notes);
      hasData.current = true;
      setStatus("ready");
    } catch {
      // Offline with a saved copy is fine. Offline with nothing is an error.
      if (!hasData.current) setStatus("error");
    }
  }, []);

  // Start from the saved copy, then load the real thing and send what waits.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [snapshot, waiting] = await Promise.all([
        readJson<{ entries: Entries; days?: Days; notes: string }>(snapshotKey),
        readJson<Outbox>(outboxKey),
      ]);
      if (cancelled) return;
      if (waiting?.entries) {
        outboxRef.current = waiting;
        setOutboxState(waiting);
      }
      if (snapshot?.entries) {
        setSaved(snapshot.entries);
        setSavedDays(snapshot.days ?? {});
        setSavedNotes(snapshot.notes ?? "");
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
  }, [snapshotKey, outboxKey, refresh, send]);

  useEffect(() => {
    if (status === "ready") {
      void writeJson(snapshotKey, {
        entries: saved,
        days: savedDays,
        notes: savedNotes,
      });
    }
  }, [status, saved, savedDays, savedNotes, snapshotKey]);

  // Live sync: an answer given on another screen arrives here.
  useEffect(() => {
    let subscribedBefore = false;
    const channel = supabase
      .channel(`sleep-${userId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sleep_entries" },
        () => void refresh()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "day_entries" },
        () => void refresh()
      )
      .subscribe((state) => {
        if (state !== "SUBSCRIBED") return;
        if (subscribedBefore) void refresh();
        subscribedBefore = true;
      });
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, refresh]);

  // When the connection or the page comes back, send and catch up.
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const wake = () => {
      void send();
      void refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") wake();
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [send, refresh]);

  const entries = useMemo(
    () =>
      applySleepPatches(
        saved,
        withLists("sleep_entries", outbox.entries, saved, outbox)
      ),
    [saved, outbox]
  );
  const days = useMemo(
    () =>
      applyDayPatches(
        savedDays,
        withLists("day_entries", outbox.days ?? {}, savedDays, outbox)
      ),
    [savedDays, outbox]
  );
  // What the backend is known to hold, for the lists changed on top of it.
  const held = useRef({ saved, savedDays });
  held.current = { saved, savedDays };

  const value = useMemo<SleepData>(
    () => ({
      status,
      entries,
      save(day, patch) {
        const pending = outboxRef.current;
        setOutbox({
          ...pending,
          bases: withBase(
            pending.bases,
            "sleep_entries",
            day,
            patch,
            held.current.saved[day]
          ),
          entries: {
            ...pending.entries,
            [day]: { ...pending.entries[day], ...patch },
          },
        });
        void send();
      },
      days,
      saveDay(day, change) {
        const patch = change.moves
          ? { ...change, moves: named(change.moves, days[day]?.moves) }
          : change;
        const pending = outboxRef.current;
        setOutbox({
          ...pending,
          bases: withBase(
            pending.bases,
            "day_entries",
            day,
            patch,
            held.current.savedDays[day]
          ),
          days: {
            ...pending.days,
            [day]: { ...pending.days?.[day], ...patch },
          },
        });
        void send();
      },
      notes: outbox.notes ?? savedNotes,
      setNotes(text) {
        setOutbox({ ...outboxRef.current, notes: text });
        void send();
      },
      waiting: offline
        ? Object.keys(outbox.entries).length +
          Object.keys(outbox.days ?? {}).length +
          (outbox.notes === undefined ? 0 : 1)
        : 0,
    }),
    [status, entries, days, outbox, savedNotes, offline, setOutbox, send]
  );

  return (
    <SleepContext.Provider value={value}>{children}</SleepContext.Provider>
  );
}

export function useSleep(): SleepData {
  const value = useContext(SleepContext);
  if (!value) throw new Error("useSleep must be used inside SleepProvider");
  return value;
}
