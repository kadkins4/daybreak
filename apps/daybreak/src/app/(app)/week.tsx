import {
  FIRST_DAY,
  WEEKLY_TARGET,
  addDays,
  answerPromise,
  averageSlept,
  checkInWeek,
  dayLine,
  formatHours,
  formatNight,
  habitShortName,
  isDone,
  keptLine,
  planYear,
  sessionsInWeek,
  weekDays,
  weekGoals,
  weekPromises,
  weekStart,
  type DayKey,
  type KeptAnswer,
  type WeekCheck,
} from "@daybreak/core";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import { Icon, habitIcon, type IconName } from "@/components/Icon";
import { RoundButton } from "@/components/RoundButton";
import { Screen } from "@/components/Screen";
import {
  Choice,
  Field,
  SavedText,
  TextButton,
  mutedText,
  named,
} from "@/components/SleepParts";
import { useDaybreakData } from "@/lib/daybreak-data";
import { usePlans, useWorkoutHabit } from "@/lib/plans";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { usePageTitle } from "@/lib/title";
import { color, font, label, tile } from "@/lib/ui";

const KEPT = named<KeptAnswer>([
  ["yes", "Yes"],
  ["partly", "Partly"],
  ["no", "No"],
  ["not_due", "Not due"],
]);

/** One line of the week's numbers, with a dot for each day it happened. */
function Count({
  icon,
  name,
  value,
  dots,
}: {
  icon: IconName;
  name: string;
  value: string;
  /** Monday to Sunday. */
  dots?: boolean[];
}) {
  const { accent } = useSky();
  return (
    <View
      accessible
      accessibilityLabel={`${name}, ${value}`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 40,
      }}
    >
      <Icon name={icon} size={17} color={color.muted} />
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          minWidth: 0,
          fontFamily: font.medium,
          fontSize: 15,
          color: color.text,
        }}
      >
        {name}
      </Text>
      {dots ? (
        <View style={{ flexDirection: "row", gap: 5 }}>
          {dots.map((full, index) => (
            <View
              key={index}
              style={{
                width: 9,
                height: 9,
                borderRadius: 5,
                backgroundColor: full ? accent() : color.pip,
              }}
            />
          ))}
        </View>
      ) : null}
      <Text
        style={{
          minWidth: 58,
          textAlign: "right",
          fontFamily: font.semibold,
          fontSize: 14,
          color: color.text,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

/** What was logged in a week: sleep, workouts and Habits. */
function Numbers({ week }: { week: DayKey }) {
  const { today } = useSky();
  const { habits, countFor } = useDaybreakData();
  const { entries, days } = useSleep();
  const habitDone = useWorkoutHabit();

  const past = weekDays(week, today);
  const all = Array.from({ length: 7 }, (_, index) => addDays(week, index));
  const slept = averageSlept(past.map((day) => dayLine(day, entries, days)));
  const trained = (day: DayKey) =>
    habitDone(day) ||
    (days[day]?.moves ?? []).some(
      (move) => move.kind === "workout" && !move.session?.open
    );

  return (
    <View style={[tile(26), { paddingVertical: 8, paddingHorizontal: 16 }]}>
      <Count
        icon="dumbbell"
        name="Workouts"
        value={`${sessionsInWeek(week, days, habitDone)} of ${WEEKLY_TARGET}`}
        dots={all.map(trained)}
      />
      {habits
        // The Workout Habit is already in the line above.
        .filter((habit) => habitIcon(habit.name) !== "bolt")
        .map((habit) => {
          const done = all.map((day) => isDone(habit, countFor(habit.id, day)));
          return (
            <Count
              key={habit.id}
              icon={habitIcon(habit.name)}
              name={habitShortName(habit)}
              value={`${done.filter(Boolean).length} of ${past.length}`}
              dots={done}
            />
          );
        })}
      <Count
        icon="moon"
        name="Average sleep"
        value={slept === null ? "–" : formatHours(slept)}
      />
    </View>
  );
}

/** The questions for one week. Every answer saves itself. */
function Questions({ week }: { week: DayKey }) {
  const router = useRouter();
  const { today } = useSky();
  const { years, checks } = usePlans();
  const saved = checks.rows.find((row) => row.id === week);
  const check: WeekCheck = saved ?? { id: week, answers: [], change: "" };
  const latest = useRef(check);
  latest.current = check;
  const save = (next: WeekCheck) => {
    // Kept at once, so two quick answers do not undo each other.
    latest.current = next;
    checks.save(next);
  };

  const promises = weekPromises(weekGoals(week, years.rows), saved);
  // In December the goals being written are for the coming year.
  const planned = years.rows.find((plan) => plan.id === planYear(today));
  const ahead =
    planned !== undefined &&
    planned.goals.length > 0 &&
    planned.id > addDays(week, 6).slice(0, 4);

  return (
    <>
      <Text style={label}>Did I keep my promises?</Text>
      <View style={[tile(26), { padding: 16, gap: 18 }]}>
        {years.status === "error" ? (
          <Text style={mutedText}>
            Your goals could not be loaded. Check the connection and reload.
          </Text>
        ) : promises.length === 0 ? (
          <View style={{ gap: 12, alignItems: "flex-start" }}>
            <Text style={mutedText}>
              {ahead
                ? `Your ${planned.id} goals show here from the first week of ${planned.id}.`
                : "Your goals for the quarter show here, one question each. There are none for this week yet."}
            </Text>
            <TextButton
              title={ahead ? "See goals" : "Add goals"}
              onPress={() => router.push("/year")}
            />
          </View>
        ) : (
          promises.map((promise) => {
            const line = keptLine(promise.id, week, checks.rows);
            return (
              <View key={promise.id} style={{ gap: 8 }}>
                <Text
                  style={{
                    fontFamily: font.semibold,
                    fontSize: 16,
                    lineHeight: 22,
                    color: color.text,
                  }}
                >
                  {promise.text}
                </Text>
                <Choice
                  label={promise.text}
                  options={KEPT}
                  value={promise.kept}
                  onChange={(kept) =>
                    save(answerPromise(latest.current, promise, kept))
                  }
                />
                {line ? <Text style={mutedText}>{line}</Text> : null}
              </View>
            );
          })
        )}
      </View>

      <View style={[tile(26), { padding: 16 }]}>
        <Field name="One thing to change next week">
          <SavedText
            label="One thing to change next week"
            value={check.change}
            onSave={(change) => save({ ...latest.current, change })}
            placeholder="Small enough to do"
            maxLength={200}
          />
        </Field>
      </View>
    </>
  );
}

/** The Weekly Check-in: what the week held, and whether goals were kept. */
export default function Week() {
  usePageTitle("Weekly check-in · Daybreak");
  const { today } = useSky();
  const { years, checks } = usePlans();
  // Null follows the week that is due, so a new day moves it along.
  const [chosen, setChosen] = useState<DayKey | null>(null);
  const due = checkInWeek(today);
  const week = chosen ?? due;
  const change = checks.rows.find(
    (row) => row.id === addDays(week, -7)
  )?.change;

  return (
    <Screen
      title="Check-in"
      detail={`${formatNight(week)} to ${formatNight(addDays(week, 6))}`}
      right={
        <>
          <RoundButton
            icon="left"
            label="The week before"
            size={44}
            disabled={week <= weekStart(FIRST_DAY)}
            onPress={() => setChosen(addDays(week, -7))}
          />
          <RoundButton
            icon="right"
            label="The week after"
            size={44}
            disabled={week >= weekStart(today)}
            onPress={() => setChosen(addDays(week, 7))}
          />
        </>
      }
      aside={
        week > due ? (
          <Text style={mutedText}>
            The questions for this week open Sunday.
          </Text>
        ) : years.status === "loading" || checks.status === "loading" ? (
          <Text style={mutedText}>Loading</Text>
        ) : checks.status === "error" ? (
          <Text style={mutedText}>
            Your check-ins could not be loaded. Check the connection and reload.
          </Text>
        ) : (
          // Keyed, so text still being typed is saved to its own week.
          <Questions key={week} week={week} />
        )
      }
    >
      {change ? (
        <View style={[tile(26), { padding: 16, gap: 4 }]}>
          <Text style={label}>The change for this week</Text>
          <Text
            style={{
              fontFamily: font.semibold,
              fontSize: 16,
              lineHeight: 22,
              color: color.text,
            }}
          >
            {change}
          </Text>
        </View>
      ) : null}
      <Numbers week={week} />
    </Screen>
  );
}
