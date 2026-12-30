import {
  FIRST_DAY,
  WEEKLY_TARGET,
  addDays,
  averageSlept,
  formatHours,
  formatNight,
  lastVisit,
  lastWeek,
  mentionsSince,
  nextWorkout,
  planYear,
  runLine,
  sessionsInWeek,
  weekRun,
  weekStart,
  weightAverage,
  type DayLine,
} from "@daybreak/core";
import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { Icon, type IconName } from "@/components/Icon";
import { ListRow } from "@/components/ListRow";
import { Screen } from "@/components/Screen";
import { mutedText } from "@/components/SleepParts";
import { usePlans, useWorkoutHabit } from "@/lib/plans";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { usePageTitle } from "@/lib/title";
import { color, font, label, tile } from "@/lib/ui";

/** Sleep keeps one cool color, so it reads apart from the day's marks. */
const SLEEP = "#a9b8ff";
const HOURS: [string, number][] = [
  ["8p", 0],
  ["12a", 4],
  ["6a", 10],
  ["12p", 16],
  ["6p", 22],
];
const MARKS: Record<DayLine["marks"][number]["kind"], [IconName, string]> = {
  walk: ["walk", "walk"],
  workout: ["dumbbell", "workout"],
  caffeine: ["cup", "last caffeine"],
};
const LEAD = 32;
const TAIL = 30;

/** One day from 8 pm the evening before to midnight. */
function Line({ line, onPress }: { line: DayLine; onPress: () => void }) {
  const { accent } = useSky();
  const weekday = formatNight(line.day).split(" ")[0];
  const slept = line.slept === null ? "–" : (line.slept / 60).toFixed(1);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[
        formatNight(line.day),
        line.slept === null ? "sleep not logged" : `slept ${slept} hours`,
        ...line.marks.map(({ kind }) => MARKS[kind][1]),
      ].join(", ")}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 44,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Text
        style={{
          width: LEAD,
          fontFamily: font.semibold,
          fontSize: 13,
          color: color.text,
        }}
      >
        {weekday}
      </Text>
      <View style={{ flex: 1, height: 24, justifyContent: "center" }}>
        <View
          style={{
            height: 12,
            borderRadius: 6,
            backgroundColor: "rgba(255,255,255,0.07)",
          }}
        />
        {line.sleep ? (
          <View
            style={{
              position: "absolute",
              left: `${line.sleep.start * 100}%`,
              width: `${(line.sleep.end - line.sleep.start) * 100}%`,
              height: 12,
              borderRadius: 6,
              backgroundColor: SLEEP,
            }}
          />
        ) : null}
        {line.marks.map(({ kind, at }, index) => (
          <View
            key={index}
            style={{
              position: "absolute",
              left: `${at * 100}%`,
              marginLeft: -11,
              width: 22,
              height: 22,
              borderRadius: 7,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: kind === "caffeine" ? "#2a2522" : accent(),
            }}
          >
            <Icon
              name={MARKS[kind][0]}
              size={14}
              color={kind === "caffeine" ? color.text : color.accentInk}
            />
          </View>
        ))}
      </View>
      <Text
        style={{
          width: TAIL,
          textAlign: "right",
          fontFamily: font.semibold,
          fontSize: 14,
          color: line.slept === null ? color.muted : SLEEP,
        }}
      >
        {slept}
      </Text>
    </Pressable>
  );
}

/** A number in a tile, with what it is above and below. */
function Figure({
  name,
  value,
  detail,
  onPress,
}: {
  name: string;
  value: string;
  detail: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${value}, ${detail}`}
      style={({ pressed }) => [
        tile(24),
        { flex: 1, padding: 16, gap: 4, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={label}>{name}</Text>
      <Text
        style={{ fontFamily: font.semibold, fontSize: 24, color: color.text }}
      >
        {value}
      </Text>
      <Text style={{ ...mutedText, fontSize: 12 }}>{detail}</Text>
    </Pressable>
  );
}

const COUNT = ["None", "One", "Two", "Three", "Four"];

/** Health: the last 7 days on one screen. Nothing is entered here. */
export default function Health() {
  usePageTitle("Health · Daybreak");
  const router = useRouter();
  const { today, accent } = useSky();
  const { entries, days, status } = useSleep();
  const { workouts, years, mentions, visits, checks } = usePlans();
  const habitDone = useWorkoutHabit();

  const lines = lastWeek(today, entries, days);
  const slept = averageSlept(lines);
  const weight = weightAverage(days, today);
  const sessions = sessionsInWeek(today, days, habitDone);
  const run = weekRun(today, days, habitDone, FIRST_DAY);
  const next = nextWorkout(
    workouts.rows,
    today,
    (day) =>
      habitDone(day) ||
      (days[day]?.moves ?? []).some(
        (move) => move.kind === "workout" && !move.session?.open
      )
  );
  const headline =
    sessions >= WEEKLY_TARGET
      ? `${sessions} workouts this week. That is a good week.`
      : `${COUNT[sessions]} of ${COUNT[WEEKLY_TARGET].toLowerCase()} workouts done.` +
        (next ? ` ${next.workout.name} is next.` : "");
  // The change picked at the last check-in is for this week.
  const change = checks.rows.find(
    (row) => row.id === addDays(weekStart(today), -7)
  )?.change;
  const year = planYear(today);
  const plan = years.rows.find((item) => item.id === year);
  const current = mentionsSince(mentions.rows, lastVisit(visits.rows, today))
    .current.length;

  const rows = (
    <>
      <View style={[tile(26), { paddingVertical: 6, paddingHorizontal: 14 }]}>
        <ListRow
          icon="dumbbell"
          title={`${sessions} of ${WEEKLY_TARGET} this week`}
          detail={runLine(run)}
          note={
            <View style={{ flexDirection: "row", gap: 6 }}>
              {Array.from({ length: WEEKLY_TARGET }, (_, index) => (
                <View
                  key={index}
                  style={{
                    width: 11,
                    height: 11,
                    borderRadius: 6,
                    backgroundColor: index < sessions ? accent() : color.pip,
                  }}
                />
              ))}
            </View>
          }
          onPress={() => router.push("/workouts")}
        />
      </View>
      <View style={[tile(26), { paddingVertical: 6, paddingHorizontal: 14 }]}>
        <ListRow
          icon="check"
          title="Weekly check-in"
          detail={change ? `This week: ${change}` : "Did I keep my promises?"}
          onPress={() => router.push("/week")}
        />
      </View>
      <View style={[tile(26), { paddingVertical: 6, paddingHorizontal: 14 }]}>
        <ListRow
          icon="target"
          title={plan?.theme || `Theme for ${year}`}
          detail={
            plan?.theme
              ? `Theme for ${year}`
              : plan?.goals.length
                ? `Not chosen yet · ${plan.goals.length} ${plan.goals.length === 1 ? "goal" : "goals"}`
                : "Not chosen yet"
          }
          onPress={() => router.push("/year")}
        />
      </View>
      <View style={[tile(26), { paddingVertical: 6, paddingHorizontal: 14 }]}>
        <ListRow
          icon="doctor"
          title="For the doctor"
          detail={
            current === 0
              ? "Nothing to mention"
              : `${current} ${current === 1 ? "thing" : "things"} to mention`
          }
          onPress={() => router.push("/doctor")}
        />
      </View>
    </>
  );

  return (
    <Screen
      title="Health"
      detail={`${formatNight(addDays(today, -6))} to ${formatNight(today)}`}
      aside={rows}
    >
      {status === "error" ? (
        <Text style={mutedText}>
          Your days could not be loaded. Check the connection and reload.
        </Text>
      ) : null}
      <Text
        style={{
          fontFamily: font.semibold,
          fontSize: 22,
          lineHeight: 29,
          color: color.text,
        }}
      >
        {headline}
      </Text>

      <View style={[tile(26), { padding: 14 }]}>
        <View
          style={{ marginLeft: LEAD + 10, marginRight: TAIL + 10, height: 18 }}
        >
          {HOURS.map(([name, hour]) => (
            <Text
              key={name}
              style={{
                position: "absolute",
                left: `${(hour / 28) * 100}%`,
                fontFamily: font.regular,
                fontSize: 11,
                color: color.muted,
              }}
            >
              {name}
            </Text>
          ))}
        </View>
        {lines.map((line) => (
          <Line
            key={line.day}
            line={line}
            onPress={() => router.push(`/log?day=${line.day}`)}
          />
        ))}
      </View>

      <View style={{ flexDirection: "row", gap: 12 }}>
        <Figure
          name="Slept"
          value={slept === null ? "–" : formatHours(slept)}
          detail="Average a night"
          onPress={() => router.push("/sleep")}
        />
        <Figure
          name="Weight"
          value={weight === null ? "–" : `${weight} lb`}
          detail="7-day average"
          onPress={() => router.push(`/log?day=${today}&open=weight`)}
        />
      </View>
    </Screen>
  );
}
