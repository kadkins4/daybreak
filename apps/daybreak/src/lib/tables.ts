import { mergeTaps, type SleepPatch, type SyncRow } from "@daybreak/core";

/** Each field of a Night and the column it is saved in. */
export const SLEEP_COLUMNS: Record<keyof SleepPatch, string> = {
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

export const WORKOUT_COLUMNS = {
  id: "id",
  name: "name",
  days: "days",
  exercises: "exercises",
  amrapMinutes: "amrap_minutes",
  position: "position",
  archived: "archived",
};
export const YEAR_COLUMNS = { id: "id", theme: "theme", goals: "goals" };
export const MENTION_COLUMNS = {
  id: "id",
  title: "title",
  note: "note",
  started: "started",
  ended: "ended",
};
export const VISIT_COLUMNS = { id: "id", day: "day", note: "note" };
export const CHECK_COLUMNS = { id: "id", answers: "answers", change: "change" };

export const HABIT_COLUMNS = {
  id: "id",
  name: "name",
  shortName: "short_name",
  type: "type",
  dailyNumber: "daily_number",
  position: "position",
  archived: "archived",
};
const JOURNEY_COLUMNS = [
  "id",
  "mode",
  "origin",
  "destination",
  "outbound_heading",
  "planned_seconds",
  "planned_miles",
  "focus",
  "status",
  "took_off_at",
  "flown_seconds",
  "resumed_at",
  "paused_at",
  "ended_at",
  "landed_at",
  "miles_earned",
  "takeoff_latitude",
  "takeoff_longitude",
];

/** The columns for the fields that are set. */
export function toColumns(
  fields: object,
  columns: Record<string, string>
): SyncRow {
  const row: SyncRow = {};
  for (const [field, value] of Object.entries(fields)) {
    if (field in columns && value !== undefined) row[columns[field]] = value;
  }
  return row;
}

/** The fields a row holds. Null where it holds nothing. */
export function fromColumns(
  row: SyncRow,
  columns: Record<string, string>
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(columns).map(([field, column]) => [
      field,
      row[column] ?? null,
    ])
  );
}

const over = (row: SyncRow) =>
  row.status === "landed" || row.status === "diverted";

export interface TableRules {
  /** The columns that name a row, besides its owner. */
  key: string[];
  columns: string[];
  version: string[];
  changesOnly?: boolean;
  /** Only this many rows are kept, the newest first. */
  most?: number;
  /** Times to write the way this screen does, so they can be compared. */
  times?: string[];
  merge?: (
    column: string,
    base: unknown,
    ours: unknown,
    theirs: unknown
  ) => unknown;
  overtaken?: (ours: SyncRow, theirs: SyncRow) => boolean;
  /** The table that has to be sent first. */
  after?: TableName;
  /** A table with no live changes of its own, looked at along with this. */
  along?: TableName;
}

export type TableName =
  | "habits"
  | "habit_entries"
  | "sleep_entries"
  | "day_entries"
  | "workouts"
  | "year_plans"
  | "mentions"
  | "doctor_visits"
  | "week_checks"
  | "settings"
  | "journeys";

/** A small table of whole rows. */
const small = (columns: Record<string, string>): TableRules => ({
  key: ["id"],
  columns: [...Object.values(columns), "updated_at"],
  version: ["updated_at"],
});

/** How each table is saved. */
export const TABLES: Record<TableName, TableRules> = {
  habits: { key: ["id"], columns: Object.values(HABIT_COLUMNS), version: [] },
  habit_entries: {
    key: ["habit_id", "day"],
    columns: ["habit_id", "day", "count", "updated_at"],
    version: ["updated_at"],
    changesOnly: true,
    // Taps made on two screens both count.
    merge: (_column, ...counts) => {
      const [base, ours, theirs] = counts.map((count) => Number(count ?? 0));
      return mergeTaps(base, ours, theirs);
    },
    after: "habits",
  },
  sleep_entries: {
    key: ["day"],
    columns: ["day", ...Object.values(SLEEP_COLUMNS), "updated_at"],
    version: ["updated_at"],
    changesOnly: true,
    most: 400,
  },
  day_entries: {
    key: ["day"],
    columns: ["day", "weight", "meals", "moves", "updated_at"],
    version: ["updated_at"],
    changesOnly: true,
    most: 400,
  },
  workouts: small(WORKOUT_COLUMNS),
  year_plans: small(YEAR_COLUMNS),
  mentions: small(MENTION_COLUMNS),
  doctor_visits: small(VISIT_COLUMNS),
  week_checks: small(CHECK_COLUMNS),
  // One row, holding the Appointment Notes and the Current Airport.
  settings: {
    key: ["user_id"],
    columns: ["user_id", "appointment_notes", "current_airport"],
    version: [],
  },
  journeys: {
    key: ["id"],
    columns: JOURNEY_COLUMNS,
    version: ["status", "flown_seconds"],
    times: ["took_off_at", "resumed_at", "paused_at", "ended_at"],
    // A Journey ends once, and a pause or a resume counts only when no other
    // screen has paused or resumed it since.
    overtaken: (ours, theirs) => over(theirs) || !over(ours),
    // The airport first, so a screen that hears about a landing finds the
    // Current Airport already moved.
    after: "settings",
    along: "settings",
  },
};
