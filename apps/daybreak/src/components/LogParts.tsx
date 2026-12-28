import {
  DRINK_COUNTS,
  ENERGY_LEVELS,
  deviceTimeZone,
  knownSupplements,
  mealTimeNow,
  minutesIntoDay,
  nearestQuarter,
  nightAfter,
  nightForMorning,
  usualMeal,
  weekdayOf,
  weightAverage,
  workoutOn,
  workoutNames,
  type DayKey,
  type LogRow,
  type MealSlot,
  type Move,
  type SleepEntry,
} from "@daybreak/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { usePlans } from "@/lib/plans";
import { useStartWorkout } from "@/lib/start-workout";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { useRemoveMove, useTickHabits } from "@/lib/tick-habits";

import {
  Choice,
  Field,
  MorningForm,
  SavedText,
  SupplementsForm,
  TextButton,
  TimeField,
  mutedText,
  named,
  tidy,
  yesNo,
} from "./SleepParts";

const half = { flexDirection: "row", gap: 8 } as const;

/** The time now to the nearest quarter hour, when a day is today. */
function useTimeOn(day: DayKey): number | null {
  const { now, today } = useSky();
  return day === today
    ? nearestQuarter(minutesIntoDay(now, deviceTimeZone()))
    : null;
}

function WeightForm({ day }: { day: DayKey }) {
  const { days, saveDay } = useSleep();
  const weight = days[day]?.weight ?? null;
  const average = weightAverage(days, day);
  return (
    <Field name="Weight" hint="pounds">
      <View style={{ ...half, alignItems: "center" }}>
        <SavedText
          label="Weight in pounds"
          value={weight === null ? "" : String(weight)}
          onSave={(text) => {
            const pounds = Math.round(Number(text) * 10) / 10;
            if (text === "") saveDay(day, { weight: null });
            else if (pounds >= 60 && pounds <= 600) {
              saveDay(day, { weight: pounds });
            }
          }}
          placeholder="170.5"
          maxLength={5}
          decimal
          width={120}
        />
        {average === null ? null : (
          <Text style={{ ...mutedText, flex: 1 }}>
            7-day average {average} lb
          </Text>
        )}
      </View>
    </Field>
  );
}

function MealForm({ day, slot }: { day: DayKey; slot: MealSlot }) {
  const { days, saveDay } = useSleep();
  const clock = useTimeOn(day);
  const now = clock === null ? null : mealTimeNow(slot, clock);
  const meals = days[day]?.meals ?? [];
  const meal = meals.find((item) => item.slot === slot);
  const usual = usualMeal(days, slot, day);
  const others = meals.filter((item) => item.slot !== slot);
  const save = (note: string, minutes: number | null) =>
    saveDay(day, { meals: [...others, { slot, note, minutes }] });
  return (
    <View style={{ gap: 12 }}>
      {usual && meal?.note !== usual ? (
        <View style={{ flexDirection: "row" }}>
          <TextButton
            title={`The usual: ${usual}`}
            onPress={() => save(usual, meal ? meal.minutes : now)}
          />
        </View>
      ) : null}
      <SavedText
        label="What you had"
        value={meal?.note ?? ""}
        onSave={(note) => save(note, meal ? meal.minutes : now)}
        placeholder="Eggs and toast"
        maxLength={200}
      />
      {meal ? (
        <View style={{ ...half, alignItems: "center" }}>
          <TimeField
            label="When you ate"
            value={meal.minutes}
            onChange={(minutes) => save(meal.note, minutes)}
          />
          <TextButton
            title="Remove"
            onPress={() => saveDay(day, { meals: others })}
          />
        </View>
      ) : null}
    </View>
  );
}

const STARTERS = ["Lift", "Yoga"];

function MoveForm({
  day,
  kind,
  index,
  onDone,
}: {
  day: DayKey;
  kind: Move["kind"];
  /** Which one in the day's list, or null to add one. */
  index: number | null;
  onDone: () => void;
}) {
  const { days, saveDay } = useSleep();
  const now = useTimeOn(day);
  const tickHabits = useTickHabits();
  const removeMove = useRemoveMove();
  const router = useRouter();
  const { today } = useSky();
  const { workouts } = usePlans();
  const start = useStartWorkout();
  const openSession = (id: string) =>
    router.push(`/workouts/session?day=${day}&id=${id}`);
  const moves = days[day]?.moves ?? [];
  const saved = index === null ? undefined : moves[index];
  const [draft, setDraft] = useState<Move>({
    kind,
    name: kind === "walk" ? "Walk" : "",
    length: null,
    minutes: now,
  });
  const move = saved ?? draft;
  // One already in the Log saves as it changes. A new one waits for Add.
  const change = (patch: Partial<Move>) =>
    saved
      ? saveDay(day, {
          moves: moves.map((item, at) =>
            at === index ? { ...item, ...patch } : item
          ),
        })
      : setDraft((current) => ({ ...current, ...patch }));
  const plan = workoutOn(workouts.rows, weekdayOf(day));
  const known = [
    ...new Set([
      ...workouts.rows
        .filter((item) => !item.archived)
        .map((item) => item.name),
      ...workoutNames(days),
    ]),
  ];
  const names = [
    ...known,
    ...STARTERS.filter(
      (name) => !known.some((item) => item.toLowerCase() === name.toLowerCase())
    ),
  ].slice(0, 8);

  return (
    <View style={{ gap: 16 }}>
      {saved?.session ? (
        <TextButton
          title={saved.session.open ? "Carry on" : "See the sets"}
          filled
          onPress={() => openSession(saved.session!.id)}
        />
      ) : kind === "workout" && !saved && plan && day === today ? (
        <View style={{ gap: 8 }}>
          <TextButton
            title={`Start ${plan.name}`}
            filled
            onPress={() => openSession(start(plan, day))}
          />
          <Text style={mutedText}>Or log one that is already done.</Text>
        </View>
      ) : null}
      {kind === "workout" ? (
        <Field name="Which one">
          <View style={{ gap: 8 }}>
            <Choice
              label="Which workout"
              options={names.map((name) => ({ value: name, title: name }))}
              value={move.name || null}
              onChange={(name) => name && change({ name })}
              pill
            />
            <SavedText
              label="Another workout"
              value={names.includes(move.name) ? "" : move.name}
              onSave={(name) => name && change({ name })}
              // The Add button waits on a name, so it hears each letter.
              onType={saved ? undefined : (name) => change({ name })}
              placeholder="Something else"
              maxLength={60}
            />
          </View>
        </Field>
      ) : null}
      <Field name="Started">
        <View style={half}>
          <TimeField
            label="Started"
            value={move.minutes}
            onChange={(minutes) => change({ minutes })}
          />
          <View style={{ flex: 1 }} />
        </View>
      </Field>
      <Field name="How long" hint="minutes">
        <Choice
          label="How long, in minutes"
          options={(kind === "walk" ? [10, 20, 30, 45] : [20, 45, 60, 75]).map(
            (value) => ({ value, title: String(value) })
          )}
          value={move.length}
          onChange={(length) => change({ length })}
        />
      </Field>
      <View style={half}>
        {saved ? (
          <TextButton
            title="Remove"
            onPress={() => {
              removeMove(day, saved);
              onDone();
            }}
          />
        ) : (
          <TextButton
            title={`Add ${kind === "walk" ? "walk" : "workout"}`}
            filled
            disabled={!draft.name}
            onPress={() => {
              saveDay(day, { moves: [...moves, draft] });
              tickHabits(day, [draft.kind]);
              onDone();
            }}
          />
        )}
      </View>
    </View>
  );
}

/** The questions behind one row of the Log. Every answer saves itself. */
export function LogEditor({
  day,
  row,
  onDone,
}: {
  day: DayKey;
  row: Pick<LogRow, "kind" | "index">;
  onDone: () => void;
}) {
  const { now } = useSky();
  const { entries, save } = useSleep();
  const timeZone = deviceTimeZone();
  const after = nightAfter(day);
  const night = entries[day];
  const evening = entries[after];

  /** The newest value of a field from the Nights before one. */
  const before = <T,>(until: DayKey, pick: (entry: SleepEntry) => T | null) => {
    for (const earlier of Object.keys(entries).sort().reverse()) {
      if (earlier >= until) continue;
      const value = pick(entries[earlier]);
      if (value !== null) return value;
    }
    return null;
  };

  switch (row.kind) {
    case "sleep": {
      const minutes = Math.floor(minutesIntoDay(now, timeZone));
      return (
        <MorningForm
          entry={night}
          onSave={(patch) => save(day, patch)}
          lastLightsOut={before(day, (entry) => entry.lightsOut)}
          wakeNow={
            day === nightForMorning(now, timeZone) && minutes < 12 * 60
              ? minutes
              : null
          }
        />
      );
    }
    case "weight":
      return <WeightForm day={day} />;
    case "breakfast":
    case "lunch":
    case "dinner":
      return <MealForm day={day} slot={row.kind} />;
    case "walk":
    case "workout":
      return (
        <MoveForm day={day} kind={row.kind} index={row.index} onDone={onDone} />
      );
    case "supplements": {
      const usual = tidy(before(after, (entry) => entry.supplements) ?? []);
      return (
        <View style={{ gap: 12 }}>
          {evening?.supplements == null && usual.length > 0 ? (
            <View style={{ flexDirection: "row" }}>
              <TextButton
                title="The usual, all of these"
                filled
                onPress={() => {
                  save(after, { supplements: usual });
                  onDone();
                }}
              />
            </View>
          ) : null}
          <SupplementsForm
            entry={evening}
            onSave={(patch) => save(after, patch)}
            lastSupplements={usual}
            known={knownSupplements(entries, after)}
          />
        </View>
      );
    }
    case "energy":
      return (
        <Choice
          label="Afternoon energy"
          options={ENERGY_LEVELS.map(([value, title]) => ({
            value,
            title,
            mark: `energy-${value}` as const,
          }))}
          value={night?.energy ?? null}
          onChange={(energy) => save(day, { energy })}
          pill
        />
      );
    case "nap":
      return (
        <View style={{ gap: 16 }}>
          <Choice
            label="Nap"
            options={yesNo("nap")}
            value={night?.napped ?? null}
            onChange={(napped) =>
              save(day, { napped, ...(napped ? {} : { napMinutes: null }) })
            }
          />
          {night?.napped ? (
            <Field name="About how long" hint="minutes">
              <SavedText
                label="Nap minutes"
                value={night.napMinutes ? String(night.napMinutes) : ""}
                onSave={(minutes) =>
                  save(day, { napMinutes: minutes ? Number(minutes) : null })
                }
                placeholder="Minutes"
                maxLength={3}
                numeric
                width={140}
              />
            </Field>
          ) : null}
        </View>
      );
    case "caffeine":
      return (
        <View style={half}>
          <TimeField
            label="Last caffeine or stimulant"
            value={evening?.noCaffeine ? null : (evening?.lastCaffeine ?? null)}
            onChange={(lastCaffeine) =>
              save(after, {
                lastCaffeine,
                ...(lastCaffeine !== null ? { noCaffeine: null } : {}),
              })
            }
          />
          <View style={{ flex: 1 }}>
            <Choice
              label="No caffeine today"
              options={[{ value: true, title: "None today" }]}
              value={evening?.noCaffeine ?? null}
              onChange={(noCaffeine) =>
                save(after, {
                  noCaffeine,
                  ...(noCaffeine ? { lastCaffeine: null } : {}),
                })
              }
            />
          </View>
        </View>
      );
    case "drinks":
      return (
        <View style={{ gap: 16 }}>
          <Choice
            label="Drinks this evening"
            options={named(DRINK_COUNTS)}
            value={evening?.alcoholDrinks ?? null}
            onChange={(alcoholDrinks) =>
              save(after, {
                alcoholDrinks,
                // A time only means something when there was a drink.
                ...(alcoholDrinks ? {} : { lastAlcohol: null }),
              })
            }
          />
          {evening?.alcoholDrinks ? (
            <Field name="Last drink">
              <View style={half}>
                <TimeField
                  label="Last drink"
                  value={evening.lastAlcohol}
                  onChange={(lastAlcohol) => save(after, { lastAlcohol })}
                />
                <View style={{ flex: 1 }} />
              </View>
            </Field>
          ) : null}
        </View>
      );
    case "windDown":
      return (
        <Field name="Screen-free wind-down" hint="15 to 20 minutes">
          <Choice
            label="Screen-free wind-down"
            options={yesNo("windDown")}
            value={evening?.windDown ?? null}
            onChange={(windDown) => save(after, { windDown })}
          />
        </Field>
      );
    case "dayNote":
      return (
        <SavedText
          label="About the day"
          value={evening?.dayNote ?? ""}
          onSave={(dayNote) => save(after, { dayNote: dayNote || null })}
          placeholder="A long shift, a stressful day, travel"
          maxLength={1000}
          multiline
        />
      );
  }
}
