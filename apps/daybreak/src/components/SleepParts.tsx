import {
  SLEEP_RANGES,
  WAKE_COUNTS,
  WAKE_MOODS,
  WAKE_REASONS,
  formatClock,
  formatHours,
  minutesSlept,
  parseTimeField,
  timeFieldValue,
  type SleepEntry,
  type SleepPatch,
  type SleepRange,
  type Supplement,
  type WakeReason,
} from "@daybreak/core";
import { createElement, useState, type ReactNode } from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";

import { useSky } from "@/lib/sky";
import { color, font } from "@/lib/ui";

import { Icon } from "./Icon";

const PLACEHOLDER = "rgba(189,179,168,0.5)";

const input = {
  height: 48,
  borderRadius: 14,
  borderWidth: 1,
  borderColor: color.border,
  backgroundColor: "rgba(255,255,255,0.06)",
  paddingHorizontal: 14,
  fontFamily: font.regular,
  fontSize: 16,
  color: color.text,
} as const;

export const mutedText = {
  fontFamily: font.regular,
  fontSize: 14,
  color: color.muted,
} as const;

export function Field({
  name,
  hint,
  children,
}: {
  name: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 6 }}>
      <Text
        style={{ fontFamily: font.medium, fontSize: 14, color: color.muted }}
      >
        {name}
        {hint ? (
          <Text style={{ fontFamily: font.regular }}> · {hint}</Text>
        ) : null}
      </Text>
      {children}
    </View>
  );
}

export function TextButton({
  title,
  onPress,
  filled,
  disabled,
}: {
  title: string;
  onPress: () => void;
  filled?: boolean;
  disabled?: boolean;
}) {
  const { accent } = useSky();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 18,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: filled ? accent() : color.chip,
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <Text
        style={{
          fontFamily: font.semibold,
          fontSize: 15,
          color: filled ? color.accentInk : color.text,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

/** One button in a row of choices. Pills size to their words and wrap. */
function ChoiceButton({
  title,
  chosen,
  pill,
  role,
  onPress,
}: {
  title: string;
  chosen: boolean;
  pill?: boolean;
  role: "radio" | "checkbox";
  onPress: () => void;
}) {
  const { accent } = useSky();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={{ checked: chosen }}
      style={{
        ...(pill ? { paddingHorizontal: 16 } : { flex: 1 }),
        minHeight: pill ? 44 : 48,
        borderRadius: pill ? 22 : 14,
        borderWidth: 1,
        alignItems: "center",
        justifyContent: "center",
        borderColor: chosen ? accent(0.55) : color.border,
        backgroundColor: chosen ? accent(0.2) : "rgba(255,255,255,0.06)",
      }}
    >
      <Text
        style={{ fontFamily: font.medium, fontSize: 15, color: color.text }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const row = { flexDirection: "row", gap: 8 } as const;
const pills = { ...row, flexWrap: "wrap" } as const;

/** A row of buttons where one is chosen. Tap the chosen one to clear. */
function Choice<T extends string | number | boolean>({
  label,
  options,
  value,
  onChange,
  pill,
}: {
  label: string;
  options: readonly { value: T; title: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
  pill?: boolean;
}) {
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={pill ? pills : row}
    >
      {options.map((option) => (
        <ChoiceButton
          key={String(option.value)}
          title={option.title}
          chosen={value === option.value}
          pill={pill}
          role="radio"
          onPress={() => onChange(value === option.value ? null : option.value)}
        />
      ))}
    </View>
  );
}

/** Pills where any number can be chosen. */
function MultiChoice<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; title: string }[];
  value: readonly T[];
  onChange: (value: T[]) => void;
}) {
  return (
    <View accessibilityLabel={label} style={pills}>
      {options.map((option) => {
        const chosen = value.includes(option.value);
        return (
          <ChoiceButton
            key={option.value}
            title={option.title}
            chosen={chosen}
            pill
            role="checkbox"
            onPress={() =>
              onChange(
                chosen
                  ? value.filter((item) => item !== option.value)
                  : [...value, option.value]
              )
            }
          />
        );
      })}
    </View>
  );
}

const named = <T extends string>(names: readonly [T, string][]) =>
  names.map(([value, title]) => ({ value, title }));

/** "Last 14 Nights", or "All Nights". */
export const rangeTitle = (range: SleepRange) =>
  range === "all" ? "All Nights" : `Last ${range} Nights`;

/** Picks how far back the list and the Doctor View look. */
export function RangeSwitch({
  value,
  onChange,
}: {
  value: SleepRange;
  onChange: (range: SleepRange) => void;
}) {
  return (
    <Choice
      label="How many Nights to show"
      options={SLEEP_RANGES.map((range) => ({
        value: range,
        title: range === "all" ? "All" : String(range),
      }))}
      value={value}
      // Tapping the chosen one again keeps it.
      onChange={(range) => onChange(range ?? value)}
    />
  );
}

const YES_NO = [
  { value: true, title: "Yes" },
  { value: false, title: "No" },
] as const;

/**
 * A clock time. On the web this is the browser's own time field, which on a
 * phone opens the wheel picker. Elsewhere it is typed as 24 hour "22:30".
 */
function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (minutes: number | null) => void;
}) {
  const [typed, setTyped] = useState(timeFieldValue(value));
  if (Platform.OS === "web") {
    // The box holds the height. An iPhone draws an empty time field with no
    // height of its own, so the field fills the box instead of sizing itself.
    return (
      <View style={{ flex: 1, minWidth: 0, height: 48 }}>
        {createElement("input", {
          type: "time",
          "aria-label": label,
          value: timeFieldValue(value),
          onChange: (event: { target: { value: string } }) =>
            onChange(parseTimeField(event.target.value)),
          style: {
            ...input,
            display: "block",
            borderStyle: "solid",
            boxSizing: "border-box",
            width: "100%",
            height: 48,
            minHeight: 48,
            margin: 0,
            textAlign: "left",
            colorScheme: "dark",
            fontFamily: "Inter_400Regular, system-ui, sans-serif",
            appearance: "none",
            WebkitAppearance: "none",
          },
        })}
      </View>
    );
  }
  return (
    <TextInput
      aria-label={label}
      value={typed}
      onChangeText={(text) => {
        setTyped(text);
        onChange(parseTimeField(text));
      }}
      placeholder="22:30"
      placeholderTextColor={PLACEHOLDER}
      inputMode="numeric"
      style={[input, { flex: 1 }]}
    />
  );
}

function SaveRow({
  onSave,
  onCancel,
  disabled,
  hint,
}: {
  onSave: () => void;
  onCancel: () => void;
  disabled: boolean;
  hint: string;
}) {
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <TextButton title="Save" onPress={onSave} filled disabled={disabled} />
        <TextButton title="Cancel" onPress={onCancel} />
      </View>
      {disabled ? <Text style={mutedText}>{hint}</Text> : null}
    </View>
  );
}

interface FormProps {
  entry: SleepEntry | undefined;
  onSave: (patch: SleepPatch) => void;
  onCancel: () => void;
}

const text = (value: string) => value.trim() || null;

/** Before bed: caffeine, wind-down and supplements. */
export function EveningForm({
  entry,
  onSave,
  onCancel,
  lastSupplements,
}: FormProps & { lastSupplements: Supplement[] }) {
  const [noCaffeine, setNoCaffeine] = useState(entry?.noCaffeine ?? null);
  const [lastCaffeine, setLastCaffeine] = useState(entry?.lastCaffeine ?? null);
  const [windDown, setWindDown] = useState(entry?.windDown ?? null);
  const [supplements, setSupplements] = useState<Supplement[]>(
    entry?.supplements ?? lastSupplements
  );

  const change = (index: number, patch: Partial<Supplement>) =>
    setSupplements((list) =>
      list.map((item, at) => (at === index ? { ...item, ...patch } : item))
    );

  return (
    <View style={{ gap: 16 }}>
      <Field name="Last caffeine or stimulant">
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TimeField
            label="Last caffeine or stimulant"
            value={noCaffeine ? null : lastCaffeine}
            onChange={(minutes) => {
              setLastCaffeine(minutes);
              if (minutes !== null) setNoCaffeine(null);
            }}
          />
          <View style={{ flex: 1 }}>
            <Choice
              label="No caffeine today"
              options={[{ value: true, title: "None today" }]}
              value={noCaffeine}
              onChange={(value) => {
                setNoCaffeine(value);
                if (value) setLastCaffeine(null);
              }}
            />
          </View>
        </View>
      </Field>

      <Field name="Screen-free wind-down" hint="15 to 20 minutes">
        <Choice
          label="Screen-free wind-down"
          options={YES_NO}
          value={windDown}
          onChange={setWindDown}
        />
      </Field>

      <Field name="Supplements" hint="name, dose and time">
        <View style={{ gap: 12 }}>
          {supplements.map((item, index) => (
            <View key={index} style={{ gap: 8 }}>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  aria-label={`Supplement ${index + 1} name`}
                  value={item.name}
                  onChangeText={(name) => change(index, { name })}
                  placeholder="L-theanine"
                  placeholderTextColor={PLACEHOLDER}
                  style={[input, { flex: 1, minWidth: 0 }]}
                />
                <Pressable
                  onPress={() =>
                    setSupplements((list) =>
                      list.filter((_, at) => at !== index)
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Remove supplement ${index + 1}`}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 14,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: color.chip,
                  }}
                >
                  <Icon name="close" size={18} color={color.text} />
                </Pressable>
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TextInput
                  aria-label={`Supplement ${index + 1} dose`}
                  value={item.dose}
                  onChangeText={(dose) => change(index, { dose })}
                  placeholder="200 mg"
                  placeholderTextColor={PLACEHOLDER}
                  style={[input, { flex: 1, minWidth: 0 }]}
                />
                <TimeField
                  label={`Supplement ${index + 1} time`}
                  value={item.minutes}
                  onChange={(minutes) => change(index, { minutes })}
                />
              </View>
            </View>
          ))}
          <View style={{ flexDirection: "row" }}>
            <TextButton
              title="Add a supplement"
              onPress={() =>
                setSupplements((list) => [
                  ...list,
                  { name: "", dose: "", minutes: null },
                ])
              }
            />
          </View>
        </View>
      </Field>

      <SaveRow
        disabled={windDown === null}
        hint="Answer the wind-down question to save."
        onCancel={onCancel}
        onSave={() =>
          onSave({
            noCaffeine,
            lastCaffeine: noCaffeine ? null : lastCaffeine,
            windDown,
            supplements: supplements
              .map((item) => ({
                name: item.name.trim(),
                dose: item.dose.trim(),
                minutes: item.minutes,
              }))
              .filter((item) => item.name),
          })
        }
      />
    </View>
  );
}

/** On waking: the two times, night wakings, paralysis or dreams, and mood. */
export function MorningForm({
  entry,
  onSave,
  onCancel,
  lastLightsOut,
  wakeNow,
}: FormProps & {
  /** The last Night's lights-out time, to start from. */
  lastLightsOut: number | null;
  /** The time now, when this is today's Night. */
  wakeNow: number | null;
}) {
  const [lightsOut, setLightsOut] = useState(entry?.lightsOut ?? lastLightsOut);
  const [wake, setWake] = useState(entry?.wake ?? wakeNow);
  const [paralysis, setParalysis] = useState(entry?.paralysisOrDreams ?? null);
  const [paralysisNote, setParalysisNote] = useState(
    entry?.paralysisNote ?? ""
  );
  const [wakeState, setWakeState] = useState(entry?.wakeState ?? null);
  const [sleptThrough, setSleptThrough] = useState(entry?.sleptThrough ?? null);
  const [wakeCount, setWakeCount] = useState(entry?.wakeCount ?? null);
  const [wakeReasons, setWakeReasons] = useState<WakeReason[]>(
    entry?.wakeReasons ?? []
  );
  const [backToSleep, setBackToSleep] = useState(entry?.backToSleep ?? null);
  const [mood, setMood] = useState(entry?.mood ?? null);
  const woke = sleptThrough === false;
  const timed = lightsOut !== null && wake !== null;
  const copied =
    entry?.lightsOut == null && lastLightsOut !== null
      ? "starts at the last Night's time"
      : undefined;

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Field name="Lights out">
            <TimeField
              label="Lights out"
              value={lightsOut}
              onChange={setLightsOut}
            />
          </Field>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Field name="Woke up">
            <TimeField label="Woke up" value={wake} onChange={setWake} />
          </Field>
        </View>
      </View>
      <Text
        accessibilityLiveRegion="polite"
        style={{ fontFamily: font.semibold, fontSize: 16, color: color.text }}
      >
        {timed
          ? `${formatClock(lightsOut, true)} to ${formatClock(wake, true)}, ` +
            formatHours(minutesSlept(lightsOut, wake))
          : "Set both times to see the hours slept."}
        {timed && copied ? (
          <Text style={mutedText}>{`\nLights out ${copied}.`}</Text>
        ) : null}
      </Text>

      <Field name="Slept straight through">
        <Choice
          label="Slept straight through"
          options={YES_NO}
          value={sleptThrough}
          onChange={setSleptThrough}
        />
      </Field>
      {woke ? (
        <>
          <Field name="How often you woke" hint="optional">
            <Choice
              label="How often you woke"
              options={named(WAKE_COUNTS)}
              value={wakeCount}
              onChange={setWakeCount}
              pill
            />
          </Field>
          <Field name="What woke you" hint="pick any">
            <MultiChoice
              label="What woke you"
              options={named(WAKE_REASONS)}
              value={wakeReasons}
              onChange={setWakeReasons}
            />
          </Field>
          <Field name="Back to sleep easily">
            <Choice
              label="Back to sleep easily"
              options={YES_NO}
              value={backToSleep}
              onChange={setBackToSleep}
            />
          </Field>
        </>
      ) : null}

      <Field name="Paralysis or intense dreams" hint="at sleep onset">
        <Choice
          label="Paralysis or intense dreams"
          options={YES_NO}
          value={paralysis}
          onChange={setParalysis}
        />
        {paralysis ? (
          <TextInput
            aria-label="Paralysis or dreams note"
            value={paralysisNote}
            onChangeText={setParalysisNote}
            placeholder="Three words"
            placeholderTextColor={PLACEHOLDER}
            maxLength={60}
            style={[input, { marginTop: 2 }]}
          />
        ) : null}
      </Field>

      <Field name="Wake-up state">
        <Choice
          label="Wake-up state"
          options={[
            { value: "awake", title: "Wide awake" },
            { value: "groggy", title: "Groggy" },
          ]}
          value={wakeState}
          onChange={setWakeState}
        />
      </Field>

      <Field name="Mood on waking">
        <Choice
          label="Mood on waking"
          options={named(WAKE_MOODS)}
          value={mood}
          onChange={setMood}
          pill
        />
      </Field>

      <SaveRow
        disabled={!timed}
        hint="Set both times to save."
        onCancel={onCancel}
        onSave={() =>
          onSave({
            lightsOut,
            wake,
            paralysisOrDreams: paralysis,
            paralysisNote: paralysis ? text(paralysisNote) : null,
            wakeState,
            sleptThrough,
            wakeCount: woke ? wakeCount : null,
            wakeReasons: woke ? wakeReasons : null,
            backToSleep: woke ? backToSleep : null,
            mood,
          })
        }
      />
    </View>
  );
}

/** Later that day: the energy dip, a nap, and a note. */
export function AfternoonForm({ entry, onSave, onCancel }: FormProps) {
  const [energyDip, setEnergyDip] = useState(entry?.energyDip ?? null);
  const [napped, setNapped] = useState(entry?.napped ?? null);
  const [napMinutes, setNapMinutes] = useState(
    entry?.napMinutes ? String(entry.napMinutes) : ""
  );
  const [note, setNote] = useState(entry?.note ?? "");

  return (
    <View style={{ gap: 16 }}>
      <Field name="Afternoon energy dip" hint="1 barely, 5 severe">
        <Choice
          label="Afternoon energy dip"
          options={[1, 2, 3, 4, 5].map((value) => ({
            value,
            title: String(value),
          }))}
          value={energyDip}
          onChange={setEnergyDip}
        />
      </Field>

      <Field name="Nap">
        <Choice
          label="Nap"
          options={YES_NO}
          value={napped}
          onChange={setNapped}
        />
        {napped ? (
          <TextInput
            aria-label="Nap minutes"
            value={napMinutes}
            onChangeText={(value) => setNapMinutes(value.replace(/\D/g, ""))}
            placeholder="Minutes"
            placeholderTextColor={PLACEHOLDER}
            inputMode="numeric"
            maxLength={3}
            style={[input, { marginTop: 2, width: 140 }]}
          />
        ) : null}
      </Field>

      <Field name="Note" hint="optional">
        <TextInput
          aria-label="Note"
          value={note}
          onChangeText={setNote}
          placeholder="Anything else about this Night"
          placeholderTextColor={PLACEHOLDER}
          maxLength={200}
          style={input}
        />
      </Field>

      <SaveRow
        disabled={energyDip === null}
        hint="Pick the energy dip to save."
        onCancel={onCancel}
        onSave={() =>
          onSave({
            energyDip,
            napped,
            napMinutes: napped && napMinutes ? Number(napMinutes) : null,
            note: text(note),
          })
        }
      />
    </View>
  );
}
