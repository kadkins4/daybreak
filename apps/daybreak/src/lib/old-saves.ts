/**
 * Before December 31, 2026 each part of Daybreak saved in its own way. A
 * screen that last ran then may still hold changes it never sent, and this
 * hands them to the new way. It can go once every screen has been opened.
 */
import type { DayKey, SyncRow } from "@daybreak/core";

import { journeyColumns, type Journey } from "./journey-rows";
import { readJson, removeSaved, writeJson } from "./storage";
import {
  CHECK_COLUMNS,
  MENTION_COLUMNS,
  SLEEP_COLUMNS,
  VISIT_COLUMNS,
  WORKOUT_COLUMNS,
  YEAR_COLUMNS,
  toColumns,
  type TableName,
} from "./tables";

type Rows<T = object> = Record<string, T>;
type Pending = { base: SyncRow; ours: SyncRow; removed?: true };

interface OldSleep {
  entries?: Rows;
  days?: Rows;
  notes?: string;
  bases?: Rows<SyncRow>;
}
type OldJourney =
  | { kind: "add"; item: Journey }
  | {
      kind: "change";
      id: string;
      patch: Partial<Journey>;
      onlyWhile: string[];
    }
  | { kind: "airport"; code: string };

const SMALL: [TableName, Record<string, string>][] = [
  ["workouts", WORKOUT_COLUMNS],
  ["year_plans", YEAR_COLUMNS],
  ["mentions", MENTION_COLUMNS],
  ["doctor_visits", VISIT_COLUMNS],
  ["week_checks", CHECK_COLUMNS],
];

export async function bringOldSaves(userId: string): Promise<void> {
  const found: Partial<Record<TableName, Rows<Pending>>> = {};
  const add = (table: TableName, key: string, ours: SyncRow, base: SyncRow) => {
    const rows = (found[table] ??= {});
    const before = rows[key];
    rows[key] = {
      base: { ...base, ...before?.base },
      ours: { ...before?.ours, ...ours },
    };
  };
  const done: string[] = [
    "daybreak.currentAirport",
    `daybreak.journeys.${userId}`,
  ];
  const read = <T>(name: string) => {
    const key = `daybreak.${name}.${userId}`;
    done.push(key);
    return readJson<T>(key);
  };

  await read("snapshot");
  type Tap = { habitId: string; day: DayKey; count: number; base?: number };
  const taps = await read<Rows<Tap>>("outbox");
  for (const [key, { count, base }] of Object.entries(taps ?? {})) {
    add("habit_entries", key, { count }, { count: base ?? 0 });
  }

  const slept = await read<OldSleep>("sleep.snapshot");
  const sleep = await read<OldSleep>("sleep.outbox");
  for (const [day, patch] of Object.entries(sleep?.entries ?? {})) {
    add("sleep_entries", day, toColumns(patch, SLEEP_COLUMNS), {
      ...toColumns(slept?.entries?.[day] ?? {}, SLEEP_COLUMNS),
      ...sleep?.bases?.[`sleep_entries|${day}`],
    });
  }
  for (const [day, patch] of Object.entries(sleep?.days ?? {})) {
    add("day_entries", day, patch as SyncRow, {
      ...slept?.days?.[day],
      ...sleep?.bases?.[`day_entries|${day}`],
    });
  }
  if (sleep?.notes !== undefined) {
    add("settings", userId, { appointment_notes: sleep.notes }, {});
  }

  for (const [table, columns] of SMALL) {
    const saved = await read<{ id: string }[]>(`${table}.snapshot`);
    const outbox = await read<Rows<object | null>>(`${table}.outbox`);
    for (const [id, row] of Object.entries(outbox ?? {})) {
      const base = saved?.find((item) => item.id === id) ?? {};
      if (row) {
        add(table, id, toColumns(row, columns), toColumns(base, columns));
      } else {
        (found[table] ??= {})[id] = { base: {}, ours: {}, removed: true };
      }
    }
  }

  for (const change of (await read<OldJourney[]>("journey.outbox")) ?? []) {
    if (change.kind === "airport") {
      add("settings", userId, { current_airport: change.code }, {});
    } else if (change.kind === "add") {
      add("journeys", change.item.id, journeyColumns(change.item), {});
    } else {
      // A change was only ever made to a Journey in one of these statuses.
      add("journeys", change.id, journeyColumns(change.patch), {
        status: change.onlyWhile[0],
      });
    }
  }

  await Promise.all(
    Object.entries(found).map(async ([table, rows]) => {
      const name = `daybreak.sync.${table}.outbox.${userId}`;
      await writeJson(name, { ...(await readJson<object>(name)), ...rows });
    })
  );
  await removeSaved(done);
}
