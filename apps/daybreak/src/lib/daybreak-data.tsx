import {
  currentStreak,
  isDone,
  type DayKey,
  type Habit,
  type HabitType,
  type SyncRow,
} from "@daybreak/core";
import { createContext, useContext, useMemo, type ReactNode } from "react";

import { newId } from "./id";
import { together, useTable } from "./sync";
import { HABIT_COLUMNS, fromColumns, toColumns } from "./tables";

export interface HabitInput {
  name: string;
  shortName: string | null;
  type: HabitType;
  dailyNumber: number;
}

export interface DaybreakData {
  status: "loading" | "ready" | "error";
  /** Active Habits in their chosen order. */
  habits: Habit[];
  archivedHabits: Habit[];
  countFor: (habitId: string, day: DayKey) => number;
  streakFor: (habit: Habit, today: DayKey) => number;
  /** Set a day's count. Shows at once, and is sent when there is a connection. */
  setCount: (habitId: string, day: DayKey, count: number) => void;
  /** How many changes are waiting for a connection. Zero while online. */
  waiting: number;
  addHabit: (input: HabitInput) => void;
  updateHabit: (id: string, input: Partial<HabitInput>) => void;
  moveHabit: (id: string, direction: -1 | 1) => void;
  setArchived: (id: string, archived: boolean) => void;
}

const DaybreakDataContext = createContext<DaybreakData | null>(null);

const entryKey = (habitId: string, day: DayKey) => `${habitId}|${day}`;
const toHabit = (row: SyncRow) =>
  fromColumns(row, HABIT_COLUMNS) as unknown as Habit;
const toCount = (row: SyncRow) => Number(row.count ?? 0);

/** Habits and how often each was done. */
export function DaybreakDataProvider({ children }: { children: ReactNode }) {
  const habits = useTable("habits", toHabit);
  const entries = useTable("habit_entries", toCount);
  const counts = entries.items;

  const all = useMemo(
    () => Object.values(habits.items).sort((a, b) => a.position - b.position),
    [habits.items]
  );

  const doneDays = useMemo(() => {
    const byId = new Map(all.map((habit) => [habit.id, habit]));
    const done = new Map<string, Set<DayKey>>();
    for (const [key, count] of Object.entries(counts)) {
      const [habitId, day] = key.split("|");
      const habit = byId.get(habitId);
      if (!habit || !isDone(habit, count)) continue;
      if (!done.has(habitId)) done.set(habitId, new Set());
      done.get(habitId)!.add(day);
    }
    return done;
  }, [all, counts]);

  const value = useMemo<DaybreakData>(() => {
    const active = all.filter((habit) => !habit.archived);
    const once = new Set(
      all.filter((habit) => habit.type === "complete").map((habit) => habit.id)
    );
    const save = (id: string, change: Partial<Habit>) =>
      habits.sync.save(id, toColumns(change, HABIT_COLUMNS));
    const end = () => Math.max(-1, ...all.map((habit) => habit.position)) + 1;

    return {
      status: together(habits.status, entries.status),
      habits: active,
      archivedHabits: all.filter((habit) => habit.archived),
      countFor(habitId, day) {
        const count = counts[entryKey(habitId, day)] ?? 0;
        // Ticked on two screens is still done once.
        return once.has(habitId) ? Math.min(1, count) : count;
      },
      streakFor: (habit, today) =>
        currentStreak(doneDays.get(habit.id) ?? [], today),
      setCount: (habitId, day, count) =>
        entries.sync.save(entryKey(habitId, day), { count }),
      waiting: habits.waiting + entries.waiting,
      addHabit: (input) => {
        const id = newId();
        save(id, {
          id,
          name: input.name.trim(),
          shortName: input.shortName?.trim() || null,
          type: input.type,
          dailyNumber: input.type === "complete" ? 1 : input.dailyNumber,
          position: end(),
          archived: false,
        });
      },
      updateHabit: (id, { name, shortName, dailyNumber }) =>
        save(id, {
          name: name?.trim(),
          shortName:
            shortName === undefined ? undefined : shortName?.trim() || null,
          dailyNumber,
        }),
      moveHabit(id, direction) {
        const index = active.findIndex((habit) => habit.id === id);
        const other = active[index + direction];
        if (index < 0 || !other) return;
        save(id, { position: other.position });
        save(other.id, { position: active[index].position });
      },
      // A restored Habit goes to the end of the list.
      setArchived: (id, archived) =>
        save(id, archived ? { archived } : { archived, position: end() }),
    };
  }, [all, counts, doneDays, habits, entries]);

  return (
    <DaybreakDataContext.Provider value={value}>
      {children}
    </DaybreakDataContext.Provider>
  );
}

export function useDaybreakData(): DaybreakData {
  const value = useContext(DaybreakDataContext);
  if (!value)
    throw new Error("useDaybreakData must be used inside DaybreakDataProvider");
  return value;
}
