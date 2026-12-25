import {
  DEFAULT_AMRAP_MINUTES,
  addDays,
  exerciseLine,
  formatNight,
  type Exercise,
  type Workout,
} from "@daybreak/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Text, View } from "react-native";

import {
  ExerciseForm,
  NumberField,
  newExercise,
} from "@/components/ExerciseForm";
import { ListRow } from "@/components/ListRow";
import { RoundButton } from "@/components/RoundButton";
import { Screen } from "@/components/Screen";
import {
  Field,
  MultiChoice,
  SavedText,
  TextButton,
  mutedText,
} from "@/components/SleepParts";
import { usePlans } from "@/lib/plans";
import { usePageTitle } from "@/lib/title";
import { tile } from "@/lib/ui";

const WEEKDAYS = Array.from({ length: 7 }, (_, offset) => ({
  value: String(offset + 1),
  // Any Monday will do.
  title: formatNight(addDays("2026-12-21", offset)).split(" ")[0],
}));

/** One Workout, changed for every week. Each answer saves itself. */
export default function EditWorkout() {
  usePageTitle("Edit a workout · Daybreak");
  const { workouts } = usePlans();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const workout = workouts.rows.find((item) => item.id === id);
  if (!workout) {
    return (
      <Screen title="Workout" back="/workouts">
        <Text style={mutedText}>
          {workouts.status === "loading"
            ? "Loading"
            : "This workout is no longer here."}
        </Text>
      </Screen>
    );
  }
  return <Editor key={workout.id} workout={workout} />;
}

function Editor({ workout }: { workout: Workout }) {
  const router = useRouter();
  const { workouts } = usePlans();
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState<Exercise | null>(null);
  const { exercises } = workout;
  // A field can save as it goes away, after the row it was on has changed.
  const latest = useRef(workout);
  latest.current = workout;

  const save = (patch: Partial<Workout>) =>
    workouts.save({ ...latest.current, ...patch });
  const move = (index: number, by: -1 | 1) => {
    const next = [...exercises];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    save({ exercises: next });
  };
  const setDays = (picked: string[]) => {
    const days = picked.map(Number).sort();
    // A weekday holds one Workout, so it is taken from any other.
    workouts.save(
      { ...workout, days },
      ...workouts.rows
        .filter(
          (item) =>
            item.id !== workout.id &&
            item.days.some((day) => days.includes(day))
        )
        .map((item) => ({
          ...item,
          days: item.days.filter((day) => !days.includes(day)),
        }))
    );
  };

  return (
    <Screen
      title={workout.name}
      detail="Changes are kept for every week"
      back="/workouts"
    >
      <View style={[tile(26), { padding: 16, gap: 14 }]}>
        <Field name="Name">
          <SavedText
            label="Workout name"
            value={workout.name}
            onSave={(name) => name && save({ name })}
            maxLength={60}
          />
        </Field>
        <Field name="Falls on">
          <MultiChoice
            label="Falls on"
            options={WEEKDAYS}
            value={workout.days.map(String)}
            onChange={setDays}
          />
        </Field>
      </View>

      <View style={[tile(26), { paddingVertical: 8, paddingHorizontal: 14 }]}>
        {exercises.length === 0 ? (
          <Text style={{ ...mutedText, paddingVertical: 10 }}>
            No exercises, so this one is just a time, like a class. Add some to
            count sets.
          </Text>
        ) : null}
        {exercises.map((item, index) => (
          <View key={item.id}>
            <ListRow
              icon={item.kind === "amrap" ? "bolt" : "dumbbell"}
              title={item.name}
              detail={
                item.kind === "amrap"
                  ? `AMRAP, ${exerciseLine(item)}`
                  : exerciseLine(item)
              }
              note={item.link ? "Reel" : undefined}
              end={open === item.id ? "up" : "down"}
              open={open === item.id}
              onPress={() => setOpen(open === item.id ? null : item.id)}
            />
            {open === item.id ? (
              <View style={{ gap: 14, paddingTop: 8, paddingBottom: 16 }}>
                <ExerciseForm
                  exercise={item}
                  onChange={(patch) =>
                    save({
                      exercises: latest.current.exercises.map((other) =>
                        other.id === item.id ? { ...other, ...patch } : other
                      ),
                    })
                  }
                />
                <View style={{ flexDirection: "row", gap: 8 }}>
                  <RoundButton
                    icon="up"
                    label={`Move ${item.name} up`}
                    size={44}
                    disabled={index === 0}
                    onPress={() => move(index, -1)}
                  />
                  <RoundButton
                    icon="down"
                    label={`Move ${item.name} down`}
                    size={44}
                    disabled={index === exercises.length - 1}
                    onPress={() => move(index, 1)}
                  />
                  <View style={{ flex: 1 }} />
                  <TextButton
                    title="Remove"
                    onPress={() => {
                      setOpen(null);
                      save({
                        exercises: exercises.filter(
                          (other) => other.id !== item.id
                        ),
                      });
                    }}
                  />
                </View>
              </View>
            ) : null}
          </View>
        ))}
      </View>

      {exercises.some((item) => item.kind === "amrap") ? (
        <View style={[tile(26), { padding: 16, flexDirection: "row" }]}>
          <NumberField
            name="AMRAP length"
            hint="minutes"
            value={workout.amrapMinutes ?? DEFAULT_AMRAP_MINUTES}
            most={120}
            onChange={(amrapMinutes) => amrapMinutes && save({ amrapMinutes })}
          />
        </View>
      ) : null}

      {draft ? (
        <View style={[tile(26), { padding: 16 }]}>
          <ExerciseForm
            exercise={draft}
            onChange={(patch) => setDraft((now) => now && { ...now, ...patch })}
            onAdd={() => {
              const added = { ...draft, name: draft.name.trim() };
              save({ exercises: [...exercises, added] });
              setDraft(null);
            }}
          />
        </View>
      ) : (
        <TextButton
          title="Add an exercise"
          onPress={() => {
            setOpen(null);
            setDraft(newExercise());
          }}
        />
      )}
      <TextButton
        title="Remove this workout"
        onPress={() => {
          // Kept in the backend, so past sessions still know their plan.
          save({ archived: true, days: [] });
          if (router.canGoBack()) router.back();
          else router.replace("/workouts");
        }}
      />
    </Screen>
  );
}
