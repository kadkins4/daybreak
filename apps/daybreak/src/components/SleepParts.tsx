import {
  formatClock,
  formatHours,
  minutesSlept,
  parseTimeField,
  timeFieldValue,
  type SleepEntry,
  type SleepPatch,
  type Supplement,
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

/** A row of large buttons where one is chosen. Tap the chosen one to clear. */
function Choice<T extends string | number | boolean>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; title: string }[];
  value: T | null;
  onChange: (value: T | null) => void;
}) {
  const { accent } = useSky();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ flexDirection: "row", gap: 8 }}
    >
      {options.map((option) => {
        const chosen = value === option.value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(chosen ? null : option.value)}
            accessibilityRole="radio"
            accessibilityState={{ checked: chosen }}
            style={{
              flex: 1,
              minHeight: 48,
              borderRadius: 14,
              borderWidth: 1,
              alignItems: "center",
              justifyContent: "center",
              borderColor: chosen ? accent(0.55) : color.border,
              backgroundColor: chosen ? accent(0.2) : "rgba(255,255,255,0.06)",
            }}
          >
            <Text
              style={{
                fontFamily: font.medium,
                fontSize: 15,
                color: color.text,
              }}
            >
              {option.title}
            </Text>
          </Pressable>
        );
      })}
    </View>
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
    return createElement("input", {
      type: "time",
      "aria-label": label,
      value: timeFieldValue(value),
      onChange: (event: { target: { value: string } }) =>
        onChange(parseTimeField(event.target.value)),
      style: {
        ...input,
        borderStyle: "solid",
        boxSizing: "border-box",
        width: "100%",
        minWidth: 0,
        flex: 1,
        colorScheme: "dark",
        fontFamily: "Inter_400Regular, system-ui, sans-serif",
        appearance: "none",
        WebkitAppearance: "none",
      },
    });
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

/** Before bed: caffeine, wind-down, supplements and starting position. */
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
  const [position, setPosition] = useState(entry?.position ?? null);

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

      <Field name="Starting sleep position">
        <Choice
          label="Starting sleep position"
          options={[
            { value: "side", title: "Side" },
            { value: "back", title: "Back" },
          ]}
          value={position}
          onChange={setPosition}
        />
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
            position,
          })
        }
      />
    </View>
  );
}

/** On waking: the two times, paralysis or dreams, and wake-up state. */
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
