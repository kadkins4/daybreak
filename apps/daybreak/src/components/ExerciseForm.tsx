import { readLink, type Exercise, type ExerciseKind } from "@daybreak/core";
import { useState } from "react";
import { Text, View } from "react-native";

import { newId } from "@/lib/id";

import { Choice, Field, SavedText, TextButton, mutedText } from "./SleepParts";

const KINDS: readonly { value: ExerciseKind; title: string }[] = [
  { value: "sets", title: "Sets" },
  { value: "time", title: "Time" },
  { value: "amrap", title: "AMRAP" },
];

export function newExercise(): Exercise {
  return {
    id: newId(),
    name: "",
    kind: "sets",
    sets: 3,
    reps: 10,
    weight: null,
    minutes: null,
    link: null,
  };
}

/** A number that saves when the field is left, held to a sensible range. */
export function NumberField({
  name,
  hint,
  value,
  most,
  decimal,
  live,
  onChange,
}: {
  name: string;
  hint?: string;
  value: number | null;
  most: number;
  decimal?: boolean;
  /** Heard as it is typed, for a form with a button. */
  live?: boolean;
  onChange: (value: number | null) => void;
}) {
  const read = (text: string) => {
    const number = Number(text);
    if (text === "") onChange(null);
    else if (number > 0 && number <= most) onChange(number);
  };
  return (
    <View style={{ flex: 1, minWidth: 0 }}>
      <Field name={name} hint={hint}>
        <SavedText
          label={name}
          value={value === null ? "" : String(value)}
          onSave={read}
          onType={live ? read : undefined}
          maxLength={5}
          numeric={!decimal}
          decimal={decimal}
        />
      </Field>
    </View>
  );
}

/** A link field that says so when what was pasted is not a link. */
export function LinkField({
  value,
  live,
  onChange,
}: {
  value: string | null;
  live?: boolean;
  onChange: (link: string | null) => void;
}) {
  const [bad, setBad] = useState(false);
  return (
    <Field name="Reel or video" hint="paste a link">
      <SavedText
        label="Reel or video link"
        value={value ?? ""}
        onSave={(text) => {
          const link = readLink(text);
          setBad(text !== "" && link === null);
          if (text === "" || link) onChange(link);
        }}
        onType={live ? (text) => onChange(readLink(text)) : undefined}
        placeholder="https://www.instagram.com/reel/"
        maxLength={500}
      />
      {bad ? (
        <Text accessibilityLiveRegion="polite" style={mutedText}>
          That is not a link. Copy it from the video and paste it here.
        </Text>
      ) : null}
    </Field>
  );
}

/**
 * Everything about one exercise. With `onAdd` it is a new one and waits for
 * its button. Otherwise each answer saves itself.
 */
export function ExerciseForm({
  exercise,
  onChange,
  onAdd,
}: {
  exercise: Exercise;
  onChange: (patch: Partial<Exercise>) => void;
  onAdd?: () => void;
}) {
  const live = onAdd !== undefined;
  return (
    <View style={{ gap: 14 }}>
      <Field name="Exercise">
        <SavedText
          label="Exercise name"
          value={exercise.name}
          onSave={(name) => name && onChange({ name })}
          onType={live ? (name) => onChange({ name }) : undefined}
          placeholder="Goblet squat"
          maxLength={60}
        />
      </Field>
      <Choice
        label="How it is counted"
        options={KINDS}
        value={exercise.kind}
        onChange={(kind) =>
          kind && onChange({ kind, sets: kind === "sets" ? 3 : 1 })
        }
      />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {exercise.kind === "sets" ? (
          <NumberField
            live={live}
            name="Sets"
            value={exercise.sets}
            most={10}
            onChange={(sets) => sets && onChange({ sets })}
          />
        ) : null}
        {exercise.kind === "time" ? (
          <NumberField
            live={live}
            name="Minutes"
            value={exercise.minutes}
            most={120}
            onChange={(minutes) => onChange({ minutes })}
          />
        ) : (
          <NumberField
            live={live}
            name={exercise.kind === "amrap" ? "Reps a round" : "Reps"}
            value={exercise.reps}
            most={500}
            onChange={(reps) => reps && onChange({ reps })}
          />
        )}
        {exercise.kind === "time" ? null : (
          <NumberField
            live={live}
            name="Weight"
            hint="lb"
            value={exercise.weight}
            most={1500}
            decimal
            onChange={(weight) => onChange({ weight })}
          />
        )}
      </View>
      <LinkField
        live={live}
        value={exercise.link}
        onChange={(link) => onChange({ link })}
      />
      {onAdd ? (
        <TextButton
          title="Add exercise"
          filled
          disabled={!exercise.name.trim()}
          onPress={onAdd}
        />
      ) : null}
    </View>
  );
}
