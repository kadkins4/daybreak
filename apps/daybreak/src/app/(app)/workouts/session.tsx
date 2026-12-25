import {
  DEFAULT_AMRAP_MINUTES,
  deviceTimeZone,
  exercisesToKeep,
  fitSession,
  formatNight,
  minutesIntoDay,
  nextName,
  sessionChanged,
  toSessionExercise,
  type DayKey,
  type Exercise,
  type Move,
  type Session,
  type SessionLimit,
} from "@daybreak/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import {
  ExerciseForm,
  NumberField,
  newExercise,
} from "@/components/ExerciseForm";
import { Screen } from "@/components/Screen";
import { AmrapCard, ExerciseCard } from "@/components/SessionParts";
import { Choice, TextButton, mutedText } from "@/components/SleepParts";
import { newId } from "@/lib/id";
import { usePlans } from "@/lib/plans";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { useTickHabits } from "@/lib/tick-habits";
import { usePageTitle } from "@/lib/title";
import { color, font, tile } from "@/lib/ui";

const LIMITS = [
  { value: 20, title: "20 min" },
  { value: 45, title: "45 min" },
  { value: 0, title: "No limit" },
];

type Keep = "once" | "new" | "change";

/** Doing a Workout. Every tap is saved on the day it belongs to. */
export default function DoWorkout() {
  usePageTitle("Workout · Daybreak");
  const { days, status } = useSleep();
  const { day = "", id } = useLocalSearchParams<{
    day?: string;
    id?: string;
  }>();
  const move = days[day]?.moves?.find((item) => item.session?.id === id);
  if (!move?.session) {
    return (
      <Screen title="Workout" back="/workouts">
        <Text style={mutedText}>
          {status === "loading" ? "Loading" : "This workout is no longer here."}
        </Text>
      </Screen>
    );
  }
  return <Doing day={day} move={move} session={move.session} />;
}

function Doing({
  day,
  move,
  session,
}: {
  day: DayKey;
  move: Move;
  session: Session;
}) {
  const router = useRouter();
  const { now, today } = useSky();
  const { days, saveDay } = useSleep();
  const { workouts } = usePlans();
  const tickHabits = useTickHabits();
  const [draft, setDraft] = useState<Exercise | null>(null);
  const [keep, setKeep] = useState<Keep>("once");
  const workout = workouts.rows.find((item) => item.id === session.workoutId);

  // Changes are made to the newest copy, since a field can save as it goes.
  const latest = useRef(days);
  latest.current = days;
  const saveMove = (update: (move: Move) => Move) => {
    const moves = (latest.current[day]?.moves ?? []).map((item) =>
      item.session?.id === session.id ? update(item) : item
    );
    latest.current = {
      ...latest.current,
      [day]: { ...latest.current[day], moves },
    };
    saveDay(day, { moves });
  };
  const change = (update: (session: Session) => Session) =>
    saveMove((item) =>
      item.session ? { ...item, session: update(item.session) } : item
    );

  // A session done from start to end takes its time from the clock. One left
  // open too long does not know, so it is asked.
  const passed =
    day === today && move.minutes !== null
      ? Math.round(minutesIntoDay(now, deviceTimeZone()) - move.minutes)
      : -1;
  const measured = passed >= 1 && passed <= 180 ? passed : null;
  const minutes = move.length ?? (session.open ? measured : null);

  const shown = session.exercises.filter((item) => !item.out);
  const left = session.exercises.filter((item) => item.out && !item.added);
  const changed = sessionChanged(session);

  const finish = () => {
    if (changed && keep !== "once") {
      const exercises = exercisesToKeep(session);
      if (keep === "change" && workout) {
        workouts.save({ ...workout, exercises });
      } else {
        workouts.save({
          id: newId(),
          name: nextName(
            move.name,
            workouts.rows.map((item) => item.name)
          ),
          days: [],
          exercises: exercises.map((item) => ({ ...item, id: newId() })),
          amrapMinutes: workout?.amrapMinutes ?? null,
          position:
            Math.max(0, ...workouts.rows.map((item) => item.position)) + 1,
          archived: false,
        });
      }
    }
    saveMove((item) => ({
      ...item,
      length: minutes,
      session: item.session && { ...item.session, open: false },
    }));
    tickHabits(day, ["workout"]);
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };

  const add = () => {
    if (!draft) return;
    const added = {
      ...toSessionExercise({ ...draft, name: draft.name.trim() }),
      added: true,
    };
    change((item) => ({
      ...item,
      exercises: [...item.exercises, added],
      amrap:
        item.amrap ??
        (added.kind === "amrap"
          ? {
              minutes: DEFAULT_AMRAP_MINUTES,
              rounds: 0,
              reps: 0,
              startedAt: null,
            }
          : null),
    }));
    setDraft(null);
  };

  return (
    <Screen
      title={move.name}
      detail={`${formatNight(day)}${session.open ? "" : " · Done"}`}
      back="/workouts"
    >
      {session.exercises.length > 0 ? (
        <Choice
          label="How long you have"
          options={LIMITS}
          value={session.limit ?? 0}
          onChange={(value) => {
            if (value === null) return;
            const limit: SessionLimit = value || null;
            change((item) =>
              fitSession(item, limit, workout?.amrapMinutes ?? null)
            );
          }}
        />
      ) : null}

      {shown
        .filter((item) => item.kind !== "amrap")
        .map((item) => (
          <ExerciseCard
            // A swapped exercise starts with its panels closed.
            key={`${item.id}-${item.name}`}
            day={day}
            session={session}
            exercise={item}
            change={change}
          />
        ))}
      {session.amrap && shown.some((item) => item.kind === "amrap") ? (
        <AmrapCard day={day} session={session} change={change} />
      ) : null}
      {left.length > 0 ? (
        <View style={{ gap: 8 }}>
          <Text style={mutedText}>Left out today. Tap to bring one back.</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {left.map((item) => (
              <TextButton
                key={item.id}
                title={item.name}
                onPress={() =>
                  change((now) => ({
                    ...now,
                    exercises: now.exercises.map((other) =>
                      other.id === item.id ? { ...other, out: false } : other
                    ),
                  }))
                }
              />
            ))}
          </View>
        </View>
      ) : null}

      {draft ? (
        <View style={[tile(26), { padding: 16, gap: 12 }]}>
          <ExerciseForm
            exercise={draft}
            onChange={(patch) =>
              setDraft((item) => item && { ...item, ...patch })
            }
            onAdd={add}
          />
          <TextButton title="Cancel" onPress={() => setDraft(null)} />
        </View>
      ) : (
        <TextButton
          title="Add more, or paste a reel"
          onPress={() => setDraft(newExercise())}
        />
      )}

      <View style={[tile(26), { padding: 16, gap: 12 }]}>
        {changed && session.open ? (
          <>
            <Text
              style={{
                fontFamily: font.semibold,
                fontSize: 16,
                color: color.text,
              }}
            >
              Keep today’s changes?
            </Text>
            <Choice
              label="Keep today's changes"
              options={[
                { value: "once" as Keep, title: "Just this once" },
                { value: "new" as Keep, title: "Save as a new workout" },
                ...(workout && !workout.archived
                  ? [
                      {
                        value: "change" as Keep,
                        title: `Change ${workout.name} from now on`,
                      },
                    ]
                  : []),
              ]}
              value={keep}
              onChange={(value) => value && setKeep(value)}
              pill
            />
          </>
        ) : null}
        <NumberField
          name="How long it took"
          hint="minutes"
          value={minutes}
          most={600}
          onChange={(length) => saveMove((item) => ({ ...item, length }))}
        />
        {session.open ? (
          <TextButton title="Finish" filled onPress={finish} />
        ) : null}
        <TextButton
          title="Remove from the Log"
          onPress={() => {
            saveDay(day, {
              moves: (days[day]?.moves ?? []).filter(
                (item) => item.session?.id !== session.id
              ),
            });
            if (router.canGoBack()) router.back();
            else router.replace("/workouts");
          }}
        />
      </View>
    </Screen>
  );
}
