import {
  addDays,
  formatNight,
  planDay,
  starterWeek,
  weekStart,
  weekdayOf,
  workoutOn,
  type Workout,
} from "@daybreak/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { ListRow } from "@/components/ListRow";
import { Screen } from "@/components/Screen";
import { Choice, TextButton, mutedText } from "@/components/SleepParts";
import { newId } from "@/lib/id";
import { usePlans, useWorkoutHabit } from "@/lib/plans";
import { useStartWorkout } from "@/lib/start-workout";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { usePageTitle } from "@/lib/title";
import { label, tile } from "@/lib/ui";

const REST = "rest";

function size(workout: Workout): string {
  const count = workout.exercises.length;
  if (count === 0) return "Just a time";
  return `${count} ${count === 1 ? "exercise" : "exercises"}`;
}

/** The week's plan and every Workout. */
export default function Workouts() {
  usePageTitle("Workouts · Daybreak");
  const router = useRouter();
  const { today } = useSky();
  const { days } = useSleep();
  const { workouts } = usePlans();
  const habitDone = useWorkoutHabit();
  const start = useStartWorkout();
  const [open, setOpen] = useState<number | null>(null);

  const mine = workouts.rows.filter((item) => !item.archived);
  const monday = weekStart(today);
  const moves = days[today]?.moves ?? [];
  const going = moves.find((move) => move.session?.open);
  const planned = workoutOn(mine, weekdayOf(today));
  const doneOn = (day: string) =>
    (days[day]?.moves ?? []).some(
      (move) => move.kind === "workout" && !move.session?.open
    ) || habitDone(day);

  const openSession = (id: string) =>
    router.push(`/workouts/session?day=${today}&id=${id}`);
  const create = () => {
    const workout: Workout = {
      id: newId(),
      name: "New workout",
      days: [],
      exercises: [],
      amrapMinutes: null,
      position: Math.max(0, ...workouts.rows.map((item) => item.position)) + 1,
      archived: false,
    };
    workouts.save(workout);
    router.push(`/workouts/edit?id=${workout.id}`);
  };

  const all = (
    <>
      {mine.length > 0 ? (
        <>
          <Text style={label}>My workouts</Text>
          <View
            style={[tile(26), { paddingVertical: 8, paddingHorizontal: 14 }]}
          >
            {mine.map((item) => (
              <ListRow
                key={item.id}
                icon="dumbbell"
                title={item.name}
                note={size(item)}
                onPress={() => router.push(`/workouts/edit?id=${item.id}`)}
              />
            ))}
          </View>
        </>
      ) : null}
      {workouts.status === "ready" ? (
        <TextButton title="New workout" onPress={create} />
      ) : null}
    </>
  );

  return (
    <Screen title="Workouts" detail="Your week" aside={all}>
      {workouts.status === "error" ? (
        <Text style={mutedText}>
          Your workouts could not be loaded. Check the connection and reload.
        </Text>
      ) : null}
      {workouts.status === "ready" && mine.length === 0 ? (
        <View style={[tile(26), { padding: 16, gap: 12 }]}>
          <Text style={mutedText}>
            Nothing planned yet. Start from a sample week of three lifts and hot
            yoga, then change anything in it.
          </Text>
          <TextButton
            title="Use the sample week"
            filled
            onPress={() => workouts.save(...starterWeek(newId))}
          />
        </View>
      ) : null}

      {mine.length > 0 ? (
        <View style={[tile(26), { paddingVertical: 8, paddingHorizontal: 14 }]}>
          {Array.from({ length: 7 }, (_, offset) => {
            const weekday = offset + 1;
            const day = addDays(monday, offset);
            const workout = workoutOn(mine, weekday);
            const isToday = day === today;
            const done = day <= today && doneOn(day);
            return (
              <View key={weekday}>
                <ListRow
                  icon={done ? "check" : workout ? "dumbbell" : "moon"}
                  lead={formatNight(day).split(" ")[0]}
                  title={workout?.name ?? "Rest"}
                  detail={
                    [isToday && "Today", done && "Done"]
                      .filter(Boolean)
                      .join(" · ") || undefined
                  }
                  lit={isToday}
                  quiet={!workout}
                  end={open === weekday ? "up" : "down"}
                  open={open === weekday}
                  onPress={() => setOpen(open === weekday ? null : weekday)}
                />
                {open === weekday ? (
                  <View style={{ paddingTop: 4, paddingBottom: 14 }}>
                    <Choice
                      label={`What falls on ${formatNight(day)}`}
                      options={[
                        ...mine.map((item) => ({
                          value: item.id,
                          title: item.name,
                        })),
                        { value: REST, title: "Rest" },
                      ]}
                      value={workout?.id ?? REST}
                      onChange={(id) => {
                        if (id === null) return;
                        workouts.save(
                          ...planDay(
                            workouts.rows,
                            weekday,
                            id === REST ? null : id
                          )
                        );
                        setOpen(null);
                      }}
                      pill
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}

      {going ? (
        <TextButton
          title={`Carry on with ${going.name}`}
          filled
          onPress={() => openSession(going.session!.id)}
        />
      ) : planned ? (
        <TextButton
          title={`Start ${planned.name}${doneOn(today) ? " again" : ""}`}
          filled={!doneOn(today)}
          onPress={() => openSession(start(planned, today))}
        />
      ) : null}
    </Screen>
  );
}
