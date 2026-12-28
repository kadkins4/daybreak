import {
  amrapLeft,
  knownExercises,
  lastAmrap,
  lastTime,
  lastTimeLine,
  roundsLabel,
  setLabel,
  swapExercise,
  exerciseLine,
  type DayKey,
  type Session,
  type SessionExercise,
} from "@daybreak/core";
import { useEffect, useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";

import { usePlans } from "@/lib/plans";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { color, font, tile } from "@/lib/ui";
import { useAmrapSound, useScreenAwake } from "@/lib/workoutSound";

import { LinkField, NumberField } from "./ExerciseForm";
import { Icon } from "./Icon";
import { RoundButton } from "./RoundButton";
import { Field, SavedText, TextButton, mutedText } from "./SleepParts";

const title = {
  fontFamily: font.semibold,
  fontSize: 16,
  color: color.text,
} as const;

/** A set to tap when it is done. A second tap takes it back. */
function SetButton({
  label,
  spoken,
  done,
  onPress,
}: {
  label: string;
  spoken: string;
  done: boolean;
  onPress: () => void;
}) {
  const { accent } = useSky();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={spoken}
      style={({ pressed }) => ({
        flexGrow: 1,
        flexBasis: 72,
        minHeight: 48,
        borderRadius: 14,
        borderWidth: 1,
        borderColor: done ? accent(0.55) : color.border,
        backgroundColor: done ? accent(0.24) : "rgba(255,255,255,0.06)",
        flexDirection: "row",
        gap: 6,
        alignItems: "center",
        justifyContent: "center",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {done ? <Icon name="check" size={14} color={accent()} /> : null}
      <Text
        style={{ fontFamily: font.medium, fontSize: 14, color: color.text }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

type Panel = "edit" | "swap" | "link" | null;

/** Something else in place of an exercise, or nothing, for today only. */
function SwapPanel({
  session,
  exercise,
  change,
  onDone,
}: {
  session: Session;
  exercise: SessionExercise;
  change: (update: (session: Session) => Session) => void;
  onDone: () => void;
}) {
  const { days } = useSleep();
  const { workouts } = usePlans();
  const known = knownExercises(workouts.rows, days);
  const swapTo = (name: string) => {
    const link =
      known.find((item) => item.name.toLowerCase() === name.toLowerCase())
        ?.link ?? null;
    change((now) => swapExercise(now, exercise.id, name, link));
    onDone();
  };
  const others = known
    .filter(
      ({ name }) =>
        !session.exercises.some(
          (item) => item.name.toLowerCase() === name.toLowerCase()
        )
    )
    .slice(0, 6);
  return (
    <View style={{ gap: 10 }}>
      {exercise.instead ? (
        <TextButton
          title={`Back to ${exercise.instead}`}
          onPress={() => swapTo(exercise.instead!)}
        />
      ) : null}
      <Field name={`Instead of ${exercise.name}`} hint="today only">
        <SavedText
          label={`Instead of ${exercise.name}`}
          value=""
          onSave={(name) => name && swapTo(name)}
          placeholder="Landmine press"
          maxLength={60}
        />
      </Field>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {others.map(({ name }) => (
          <TextButton key={name} title={name} onPress={() => swapTo(name)} />
        ))}
      </View>
      <TextButton
        title="Skip it today"
        onPress={() => {
          change((now) => ({
            ...now,
            exercises: now.exercises.map((item) =>
              item.id === exercise.id
                ? { ...item, out: true, done: item.done.map(() => null) }
                : item
            ),
          }));
          onDone();
        }}
      />
    </View>
  );
}

/** One exercise of a session: its sets, its video, and swapping it. */
export function ExerciseCard({
  day,
  session,
  exercise,
  change,
}: {
  day: DayKey;
  session: Session;
  exercise: SessionExercise;
  /** Changes the session, from however it stands now. */
  change: (update: (session: Session) => Session) => void;
}) {
  const { accent } = useSky();
  const { days } = useSleep();
  const [panel, setPanel] = useState<Panel>(null);
  const toggle = (next: Panel) => setPanel(panel === next ? null : next);

  const patch = (next: (item: SessionExercise) => Partial<SessionExercise>) =>
    change((now) => ({
      ...now,
      exercises: now.exercises.map((item) =>
        item.id === exercise.id ? { ...item, ...next(item) } : item
      ),
    }));
  const last =
    exercise.kind === "sets"
      ? lastTime(days, exercise.name, day, session.id)
      : null;
  const plan = { reps: exercise.reps, weight: exercise.weight };

  return (
    <View style={[tile(26), { padding: 14, gap: 12 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Pressable
          onPress={() => toggle("edit")}
          accessibilityRole="button"
          accessibilityState={{ expanded: panel === "edit" }}
          accessibilityLabel={`Change the weight or reps of ${exercise.name}`}
          style={{ flex: 1, minWidth: 0, minHeight: 44 }}
        >
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              alignItems: "center",
              columnGap: 8,
            }}
          >
            <Text style={title}>{exercise.name}</Text>
            {exercise.instead || exercise.added ? (
              <View
                style={{
                  borderRadius: 10,
                  paddingHorizontal: 9,
                  paddingVertical: 2,
                  backgroundColor: accent(),
                }}
              >
                <Text
                  style={{
                    fontFamily: font.semibold,
                    fontSize: 12,
                    color: color.accentInk,
                  }}
                >
                  {exercise.added ? "Added" : "Trying it"}
                </Text>
              </View>
            ) : null}
          </View>
          <Text style={{ ...mutedText, fontSize: 13 }}>
            {exercise.instead
              ? `Instead of ${exercise.instead}, today only`
              : last
                ? lastTimeLine(last)
                : exerciseLine(exercise)}
          </Text>
        </Pressable>
        <RoundButton
          icon="play"
          label={
            exercise.link
              ? `Watch ${exercise.name}`
              : `Add a video to ${exercise.name}`
          }
          size={44}
          onPress={() =>
            exercise.link ? void Linking.openURL(exercise.link) : toggle("link")
          }
        />
        <RoundButton
          icon="swap"
          label={`Swap ${exercise.name}`}
          size={44}
          onPress={() => toggle("swap")}
        />
      </View>

      {panel === "link" ? (
        <LinkField
          value={exercise.link}
          onChange={(link) => {
            patch(() => ({ link }));
            if (link) setPanel(null);
          }}
        />
      ) : null}
      {panel === "swap" ? (
        <SwapPanel
          session={session}
          exercise={exercise}
          change={change}
          onDone={() => setPanel(null)}
        />
      ) : null}
      {panel === "edit" ? (
        <View style={{ gap: 10 }}>
          {exercise.kind === "time" ? (
            <NumberField
              name="Minutes"
              value={exercise.minutes}
              most={120}
              onChange={(minutes) => patch(() => ({ minutes }))}
            />
          ) : (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <NumberField
                name="Weight"
                hint="lb"
                value={exercise.weight}
                most={1500}
                decimal
                onChange={(weight) => patch(() => ({ weight }))}
              />
              <NumberField
                name="Reps"
                value={exercise.reps}
                most={500}
                onChange={(reps) => reps && patch(() => ({ reps }))}
              />
            </View>
          )}
          <Text style={{ ...mutedText, fontSize: 13 }}>
            {exercise.kind === "time"
              ? "For today."
              : "For the sets you tap next. Sets already done stay as they are."}
          </Text>
        </View>
      ) : null}

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {exercise.done.map((set, index) => (
          <SetButton
            key={index}
            done={set !== null}
            label={
              set
                ? exercise.kind === "time"
                  ? "Done"
                  : setLabel(set)
                : exercise.kind === "time"
                  ? exerciseLine(exercise)
                  : setLabel(plan)
            }
            spoken={`${exercise.name}, set ${index + 1}, ${setLabel(set ?? plan)}`}
            onPress={() =>
              patch((item) => ({
                done: item.done.map((other, at) =>
                  at === index ? (other ? null : plan) : other
                ),
              }))
            }
          />
        ))}
        {exercise.kind === "sets" && exercise.done.length < 10 ? (
          <RoundButton
            icon="plus"
            label={`Another set of ${exercise.name}`}
            size={44}
            onPress={() => patch((item) => ({ done: [...item.done, null] }))}
          />
        ) : null}
      </View>
    </View>
  );
}

/** What is left on the AMRAP's clock, in seconds. Null before it starts. */
function useAmrapClock(amrap: NonNullable<Session["amrap"]>): number | null {
  const [, redraw] = useState(0);
  const left = amrapLeft(amrap, Date.now());
  const running = left !== null && left > 0;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => redraw((count) => count + 1), 500);
    return () => clearInterval(timer);
  }, [running]);
  return left;
}

/** The AMRAP: its exercises, its clock and the rounds. */
export function AmrapCard({
  day,
  session,
  change,
}: {
  day: DayKey;
  session: Session;
  change: (update: (session: Session) => Session) => void;
}) {
  const { days } = useSleep();
  const amrap = session.amrap!;
  const left = useAmrapClock(amrap);
  const running = session.open && left !== null && left > 0;
  const sound = useAmrapSound(amrap, session.open);
  useScreenAwake(running);
  const [swapping, setSwapping] = useState<string | null>(null);
  const patch = (next: Partial<typeof amrap>) =>
    change((now) => ({ ...now, amrap: { ...now.amrap!, ...next } }));
  const items = session.exercises.filter(
    (item) => item.kind === "amrap" && !item.out
  );
  const last = lastAmrap(days, session.workoutId, day, session.id);
  const clock =
    left === null
      ? null
      : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  const counter = (
    name: string,
    value: number,
    onChange: (value: number) => void
  ) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <TextButton
        title="−"
        spoken={`One fewer ${name}`}
        disabled={value === 0}
        onPress={() => onChange(value - 1)}
      />
      <Text
        accessibilityLiveRegion="polite"
        style={{ ...title, flex: 1, fontSize: 18, textAlign: "center" }}
      >
        {name === "round" ? roundsLabel(value, 0) : `+ ${value} reps`}
      </Text>
      <TextButton
        title="+"
        spoken={`One more ${name}`}
        onPress={() => onChange(value + 1)}
      />
    </View>
  );
  return (
    <View style={[tile(26), { padding: 14, gap: 12 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={title}>AMRAP, {amrap.minutes} minutes</Text>
          <Text style={{ ...mutedText, fontSize: 13 }}>
            {last ?? "As many rounds as you can"}
          </Text>
        </View>
        {clock ? (
          <Text
            accessibilityRole="timer"
            style={{ ...title, fontSize: 24, fontVariant: ["tabular-nums"] }}
          >
            {left === 0 ? "Time" : clock}
          </Text>
        ) : null}
        <RoundButton
          icon={sound.muted ? "mute" : "sound"}
          label={sound.muted ? "Sound is off. Turn on" : "Sound is on. Mute"}
          size={44}
          onPress={sound.toggle}
        />
        <TextButton
          title={clock ? "Restart" : "Start"}
          onPress={() => {
            sound.started();
            patch({ startedAt: new Date().toISOString() });
          }}
        />
      </View>
      <View style={{ gap: 2 }}>
        {items.map((item) => (
          <View
            key={item.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              minHeight: 44,
            }}
          >
            <Text
              style={{
                flex: 1,
                fontFamily: font.regular,
                fontSize: 15,
                color: color.text,
              }}
            >
              {item.reps} {item.name}
              {item.weight === null ? "" : `, ${item.weight} lb`}
              {item.instead ? (
                <Text style={mutedText}> instead of {item.instead}</Text>
              ) : null}
            </Text>
            {item.link ? (
              <RoundButton
                icon="play"
                label={`Watch ${item.name}`}
                size={36}
                onPress={() => void Linking.openURL(item.link!)}
              />
            ) : null}
            <RoundButton
              icon="swap"
              label={`Swap ${item.name}`}
              size={36}
              onPress={() => setSwapping(swapping === item.id ? null : item.id)}
            />
          </View>
        ))}
      </View>
      {items
        .filter((item) => item.id === swapping)
        .map((item) => (
          <SwapPanel
            key={item.id}
            session={session}
            exercise={item}
            change={change}
            onDone={() => setSwapping(null)}
          />
        ))}
      {counter("round", amrap.rounds, (rounds) => patch({ rounds }))}
      {counter("rep", amrap.reps, (reps) => patch({ reps }))}
    </View>
  );
}
