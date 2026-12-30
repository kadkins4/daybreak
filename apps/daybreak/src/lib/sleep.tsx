import {
  emptyDayEntry,
  emptySleepEntry,
  sameValue,
  type DayEntry,
  type DayKey,
  type DayPatch,
  type Move,
  type SleepEntry,
  type SleepPatch,
  type SyncRow,
} from "@daybreak/core";
import { createContext, useContext, useMemo, type ReactNode } from "react";

import { newId } from "./id";
import { together, useTable } from "./sync";
import { SLEEP_COLUMNS, fromColumns, toColumns } from "./tables";

const toNight = (row: SyncRow, day: DayKey): SleepEntry => ({
  ...emptySleepEntry(day),
  ...fromColumns(row, SLEEP_COLUMNS),
});

const toDay = (row: SyncRow, day: DayKey): DayEntry => {
  const { weight, meals, moves } = row as DayPatch;
  return {
    ...emptyDayEntry(day),
    weight: weight ?? null,
    meals: meals ?? null,
    moves: moves ?? null,
  };
};

const toNotes = (row: SyncRow) => (row.appointment_notes as string) ?? "";

/** Gives new walks and workouts an id. Older ones stay as they are. */
const named = (moves: Move[], before: Move[] | null | undefined): Move[] =>
  moves.map((move) =>
    move.id || move.session || before?.some((item) => sameValue(item, move))
      ? move
      : { ...move, id: newId() }
  );

export interface SleepData {
  status: "loading" | "ready" | "error";
  /** Every Night held, with unsent changes on top. */
  entries: Record<DayKey, SleepEntry>;
  /** Change fields of a Night. Shows at once, and is sent when it can be. */
  save: (day: DayKey, patch: SleepPatch) => void;
  /** Weight, food and movement by day, with unsent changes on top. */
  days: Record<DayKey, DayEntry>;
  saveDay: (day: DayKey, patch: DayPatch) => void;
  /** Appointment Notes. */
  notes: string;
  setNotes: (text: string) => void;
  /** How many changes are waiting for a connection. Zero while online. */
  waiting: number;
}

const SleepContext = createContext<SleepData | null>(null);

/** Nights, the Log and Appointment Notes. */
export function SleepProvider({
  userId,
  children,
}: {
  userId: string;
  children: ReactNode;
}) {
  const nights = useTable("sleep_entries", toNight);
  const log = useTable("day_entries", toDay);
  const settings = useTable("settings", toNotes);

  const value = useMemo<SleepData>(
    () => ({
      status: together(nights.status, log.status, settings.status),
      entries: nights.items,
      save: (day, patch) =>
        nights.sync.save(day, toColumns(patch, SLEEP_COLUMNS)),
      days: log.items,
      saveDay: (day, patch) =>
        log.sync.save(day, {
          ...patch,
          ...(patch.moves
            ? { moves: named(patch.moves, log.items[day]?.moves) }
            : null),
        }),
      notes: settings.items[userId] ?? "",
      setNotes: (text) =>
        settings.sync.save(userId, { appointment_notes: text }),
      waiting: nights.waiting + log.waiting + settings.waiting,
    }),
    [nights, log, settings, userId]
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
