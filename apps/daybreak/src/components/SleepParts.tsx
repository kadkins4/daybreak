import {
  AWAKE_SPANS,
  DRINK_COUNTS,
  ENERGY_LEVELS,
  SLEEP_RANGES,
  WAKE_COUNTS,
  WAKE_REASONS,
  formatClock,
  hoursLine,
  nearestQuarter,
  matchSupplements,
  sleepHours,
  parseTimeField,
  timeFieldValue,
  TIME_STEP_MINUTES,
  type SleepEntry,
  type SleepPatch,
  type SleepRange,
  type KnownSupplement,
  type NightMark,
  type Supplement,
  type WakeReason,
} from "@daybreak/core";
import {
  createElement,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Platform, Pressable, Text, TextInput, View } from "react-native";

import { useSky } from "@/lib/sky";
import { color, font } from "@/lib/ui";

import { Icon } from "./Icon";
import { MarkIcon } from "./MarkIcon";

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
  mark,
  children,
}: {
  name: string;
  hint?: string;
  /** The icon this answer shows as in the list of Nights. */
  mark?: NightMark;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        {mark ? <MarkIcon mark={mark} size={16} /> : null}
        <Text
          style={{ fontFamily: font.medium, fontSize: 14, color: color.muted }}
        >
          {name}
          {hint ? (
            <Text style={{ fontFamily: font.regular }}> · {hint}</Text>
          ) : null}
        </Text>
      </View>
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
  mark,
  chosen,
  pill,
  role,
  onPress,
}: {
  title: string;
  mark?: NightMark;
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
        flexDirection: "row",
        gap: 8,
        alignItems: "center",
        justifyContent: "center",
        borderColor: chosen ? accent(0.55) : color.border,
        backgroundColor: chosen ? accent(0.2) : "rgba(255,255,255,0.06)",
      }}
    >
      {mark ? <MarkIcon mark={mark} size={18} /> : null}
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
  options: readonly { value: T; title: string; mark?: NightMark }[];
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
          mark={option.mark}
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
  options: readonly { value: T; title: string; mark?: NightMark }[];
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
            mark={option.mark}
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

const named = <T extends string | number>(names: readonly [T, string][]) =>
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

/** Yes and No, with the icon the answer shows as in the list of Nights. */
const yesNo = (yes?: NightMark, no?: NightMark) => [
  { value: true, title: "Yes", mark: yes },
  { value: false, title: "No", mark: no },
];

const HOURS = Array.from({ length: 24 }, (_, hour) => ({
  value: String(hour),
  title: `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`,
}));
const QUARTERS = Array.from({ length: 60 / TIME_STEP_MINUTES }, (_, at) => ({
  value: String(at * TIME_STEP_MINUTES),
  title: `:${String(at * TIME_STEP_MINUTES).padStart(2, "0")}`,
}));

const pickerStyle = {
  ...input,
  paddingTop: 0,
  paddingBottom: 0,
  paddingLeft: 12,
  paddingRight: 12,
  borderStyle: "solid",
  boxSizing: "border-box",
  height: 48,
  minHeight: 48,
  minWidth: 0,
  margin: 0,
  colorScheme: "dark",
  fontFamily: "Inter_400Regular, system-ui, sans-serif",
  appearance: "none",
  WebkitAppearance: "none",
} as const;

/**
 * A clock time in quarter hours. On the web it is two pickers, the hour and
 * then :00, :15, :30 or :45, which on a phone open short wheels instead of
 * sixty minutes. Elsewhere it is typed as 24 hour "22:30" and rounded. A time
 * saved to the minute before shows at its nearest quarter hour, and stays as
 * saved until it is changed.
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
    const shown = value === null ? null : nearestQuarter(value);
    const hour = shown === null ? null : Math.floor(shown / 60);
    const quarter = shown === null ? 0 : shown % 60;
    const picker = (
      name: string,
      selected: string,
      options: { value: string; title: string }[],
      onPick: (picked: string) => void,
      flex: number,
      disabled = false
    ) =>
      createElement(
        "select",
        {
          "aria-label": name,
          value: selected,
          disabled,
          onChange: (event: { target: { value: string } }) =>
            onPick(event.target.value),
          style: {
            ...pickerStyle,
            flex,
            width: "100%",
            opacity: disabled ? 0.5 : 1,
          },
        },
        options.map((option) =>
          createElement(
            "option",
            { key: option.value, value: option.value },
            option.title
          )
        )
      );
    return (
      <View
        style={{
          flex: 1,
          minWidth: 0,
          height: 48,
          flexDirection: "row",
          gap: 6,
        }}
      >
        {picker(
          `${label} hour`,
          hour === null ? "" : String(hour),
          [{ value: "", title: "--" }, ...HOURS],
          (picked) =>
            onChange(picked === "" ? null : Number(picked) * 60 + quarter),
          3
        )}
        {picker(
          `${label} minutes`,
          String(quarter),
          QUARTERS,
          (picked) => {
            if (hour !== null) onChange(hour * 60 + Number(picked));
          },
          2,
          hour === null
        )}
      </View>
    );
  }
  return (
    <TextInput
      aria-label={label}
      value={typed}
      onChangeText={(text) => {
        setTyped(text);
        const minutes = parseTimeField(text);
        onChange(minutes === null ? null : nearestQuarter(minutes));
      }}
      placeholder="22:30"
      placeholderTextColor={PLACEHOLDER}
      inputMode="numeric"
      style={[input, { flex: 1 }]}
    />
  );
}

/** A text field that saves when he leaves it, or when it goes away. */
function SavedText({
  label,
  value,
  onSave,
  placeholder,
  maxLength,
  numeric,
  multiline,
  width,
}: {
  label: string;
  value: string;
  onSave: (text: string) => void;
  placeholder?: string;
  maxLength?: number;
  numeric?: boolean;
  multiline?: boolean;
  width?: number;
}) {
  const [text, setText] = useState(value);
  const latest = useRef({ text, value, onSave });
  latest.current = { text, value, onSave };
  const focused = useRef(false);

  // A value saved on another screen shows here, unless he is typing.
  useEffect(() => {
    if (!focused.current) setText(value);
  }, [value]);

  const save = () => {
    const now = latest.current;
    if (now.text.trim() !== now.value) now.onSave(now.text.trim());
  };
  // Closing the card or leaving the screen never loses what was typed.
  useEffect(() => save, []);

  return (
    <TextInput
      aria-label={label}
      value={text}
      onChangeText={(next) => setText(numeric ? next.replace(/\D/g, "") : next)}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        save();
      }}
      placeholder={placeholder}
      placeholderTextColor={PLACEHOLDER}
      maxLength={maxLength}
      inputMode={numeric ? "numeric" : undefined}
      multiline={multiline}
      style={[
        input,
        width ? { width } : null,
        multiline
          ? { height: 88, paddingVertical: 12, textAlignVertical: "top" }
          : null,
      ]}
    />
  );
}

interface FormProps {
  entry: SleepEntry | undefined;
  /** Saves at once. There is no Save button: each answer saves itself. */
  onSave: (patch: SleepPatch) => void;
}

const tidy = (list: Supplement[]) =>
  list
    .map((item) => ({
      name: item.name.trim(),
      dose: item.dose.trim(),
      minutes: item.minutes,
    }))
    .filter((item) => item.name);

/** Before bed: caffeine, alcohol, wind-down and the day. */
export function EveningForm({
  entry,
  onSave,
  lastSupplements,
}: FormProps & { lastSupplements: Supplement[] }) {
  // The Supplements list starts as a copy of the last Night's. The first
  // answer of this check keeps that copy too, so an unchanged routine needs
  // no typing even when the Supplements card is never opened.
  const copied = entry?.supplements == null;
  const save = (patch: SleepPatch) =>
    onSave(
      copied && !("supplements" in patch) && lastSupplements.length > 0
        ? { ...patch, supplements: tidy(lastSupplements) }
        : patch
    );

  return (
    <View style={{ gap: 16 }}>
      <Field name="Last caffeine or stimulant">
        <View style={{ flexDirection: "row", gap: 8 }}>
          <TimeField
            label="Last caffeine or stimulant"
            value={entry?.noCaffeine ? null : (entry?.lastCaffeine ?? null)}
            onChange={(minutes) =>
              save({
                lastCaffeine: minutes,
                ...(minutes !== null ? { noCaffeine: null } : {}),
              })
            }
          />
          <View style={{ flex: 1 }}>
            <Choice
              label="No caffeine today"
              options={[{ value: true, title: "None today" }]}
              value={entry?.noCaffeine ?? null}
              onChange={(value) =>
                save({
                  noCaffeine: value,
                  ...(value ? { lastCaffeine: null } : {}),
                })
              }
            />
          </View>
        </View>
      </Field>

      <Field name="Alcohol" mark="alcohol" hint="drinks this evening">
        <Choice
          label="Alcohol, drinks this evening"
          options={named(DRINK_COUNTS)}
          value={entry?.alcoholDrinks ?? null}
          onChange={(alcoholDrinks) =>
            save({
              alcoholDrinks,
              // A time only means something when there was a drink.
              ...(alcoholDrinks ? {} : { lastAlcohol: null }),
            })
          }
        />
      </Field>
      {entry?.alcoholDrinks ? (
        <Field name="Last drink">
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TimeField
              label="Last drink"
              value={entry.lastAlcohol}
              onChange={(lastAlcohol) => save({ lastAlcohol })}
            />
            <View style={{ flex: 1 }} />
          </View>
        </Field>
      ) : null}

      <Field name="Screen-free wind-down" hint="15 to 20 minutes">
        <Choice
          label="Screen-free wind-down"
          options={yesNo("windDown")}
          value={entry?.windDown ?? null}
          onChange={(windDown) => save({ windDown })}
        />
      </Field>

      <Field name="About the day" mark="dayNote">
        <SavedText
          label="About the day"
          value={entry?.dayNote ?? ""}
          onSave={(dayNote) => save({ dayNote: dayNote || null })}
          placeholder="A long shift, a stressful day, travel"
          maxLength={500}
          multiline
        />
      </Field>
    </View>
  );
}

/** A name field that lists the supplements he has taken before. */
function SupplementName({
  label,
  value,
  known,
  autoFocus,
  onChange,
  onPick,
  onDone,
}: {
  label: string;
  value: string;
  known: KnownSupplement[];
  autoFocus?: boolean;
  onChange: (name: string) => void;
  onPick: (item: KnownSupplement) => void;
  onDone: () => void;
}) {
  const [open, setOpen] = useState(false);
  const picking = useRef(false);
  const exact = value.trim().toLowerCase();
  const matches = matchSupplements(known, value)
    .filter((item) => item.name.toLowerCase() !== exact)
    .slice(0, 6);

  return (
    <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
      <TextInput
        aria-label={label}
        value={value}
        autoFocus={autoFocus}
        autoCapitalize="words"
        onChangeText={onChange}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          onDone();
          // A tap on a suggestion blurs the field first on the web, so the
          // list waits a moment before it goes away.
          setTimeout(() => {
            if (!picking.current) setOpen(false);
          }, 250);
        }}
        placeholder="Name (Brand)"
        placeholderTextColor={PLACEHOLDER}
        style={input}
      />
      {open && matches.length > 0 ? (
        <View
          accessibilityRole="list"
          style={{
            borderRadius: 14,
            borderWidth: 1,
            borderColor: color.border,
            backgroundColor: color.chip,
            overflow: "hidden",
          }}
        >
          {matches.map((item) => (
            <Pressable
              key={item.name}
              onPressIn={() => (picking.current = true)}
              onPress={() => {
                picking.current = false;
                setOpen(false);
                onPick(item);
              }}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}${item.dose ? `, ${item.dose}` : ""}`}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                minHeight: 44,
                paddingHorizontal: 14,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <Text
                numberOfLines={1}
                style={{
                  flex: 1,
                  fontFamily: font.regular,
                  fontSize: 15,
                  color: color.text,
                }}
              >
                {item.name}
              </Text>
              {item.dose ? (
                <Text style={{ ...mutedText, fontSize: 13 }}>{item.dose}</Text>
              ) : null}
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Supplements taken through the day before this Night's sleep. The list
 * starts as a copy of the last Night's, and any change keeps the copy.
 */
export function SupplementsForm({
  entry,
  onSave,
  lastSupplements,
  known,
}: FormProps & {
  lastSupplements: Supplement[];
  /** Every supplement taken before this Night, with its last dose. */
  known: KnownSupplement[];
}) {
  const [supplements, setSupplements] = useState<Supplement[]>(
    entry?.supplements ?? lastSupplements
  );
  // The row just added, so its name field can take the cursor.
  const [fresh, setFresh] = useState<number | null>(null);

  const keep = (list: Supplement[]) => {
    setSupplements(list);
    onSave({ supplements: tidy(list) });
  };
  const change = (index: number, patch: Partial<Supplement>) =>
    supplements.map((item, at) =>
      at === index ? { ...item, ...patch } : item
    );
  const lastDose = (name: string) =>
    known.find((item) => item.name.toLowerCase() === name.trim().toLowerCase())
      ?.dose ?? "";
  // Names already on this Night are not offered again.
  const offered = known.filter(
    (item) =>
      !supplements.some(
        (taken) => taken.name.trim().toLowerCase() === item.name.toLowerCase()
      )
  );

  return (
    <View style={{ gap: 12 }}>
      {supplements.length === 0 ? (
        <Text style={mutedText}>None yet.</Text>
      ) : null}
      {supplements.map((item, index) => (
        <View key={index} style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <SupplementName
              label={`Supplement ${index + 1} name`}
              value={item.name}
              known={offered}
              autoFocus={fresh === index}
              onChange={(name) => setSupplements(change(index, { name }))}
              onPick={(picked) =>
                keep(
                  change(index, {
                    name: picked.name,
                    dose: picked.dose || item.dose,
                  })
                )
              }
              onDone={() =>
                // A name typed in full that he has taken before brings its
                // last dose, when no dose is set yet.
                keep(
                  item.dose.trim()
                    ? supplements
                    : change(index, { dose: lastDose(item.name) })
                )
              }
            />
            <Pressable
              onPress={() => keep(supplements.filter((_, at) => at !== index))}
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
              aria-label={`Supplement ${index + 1} amount`}
              value={item.dose}
              onChangeText={(dose) => setSupplements(change(index, { dose }))}
              onBlur={() => keep(supplements)}
              placeholder="1 pill, 5 g, 200 mg"
              placeholderTextColor={PLACEHOLDER}
              style={[input, { flex: 1, minWidth: 0 }]}
            />
            <TimeField
              label={`Supplement ${index + 1} time`}
              value={item.minutes}
              onChange={(minutes) => keep(change(index, { minutes }))}
            />
          </View>
        </View>
      ))}
      <View style={{ flexDirection: "row" }}>
        <TextButton
          title="Add a supplement"
          onPress={() => {
            setFresh(supplements.length);
            setSupplements((list) => [
              ...list,
              { name: "", dose: "", minutes: null },
            ]);
          }}
        />
      </View>
    </View>
  );
}

/** On waking: the two times, night wakings, the night's marks, and a note. */
export function MorningForm({
  entry,
  onSave,
  lastLightsOut,
  wakeNow,
}: FormProps & {
  /** The last Night's lights-out time, to start from. */
  lastLightsOut: number | null;
  /** The time now, when this is today's Night. */
  wakeNow: number | null;
}) {
  // A starting guess sits on a quarter hour, like everything he picks.
  const guess = (minutes: number | null) =>
    minutes === null ? null : nearestQuarter(minutes);
  const [lightsOut, setLightsOut] = useState(
    entry?.lightsOut ?? guess(lastLightsOut)
  );
  const [wake, setWake] = useState(entry?.wake ?? guess(wakeNow));
  const timed = lightsOut !== null && wake !== null;
  const hours = sleepHours({
    lightsOut,
    wake,
    sleptThrough: entry?.sleptThrough ?? null,
    awakeMinutes: entry?.awakeMinutes ?? null,
  });
  // The times shown are a starting guess until he changes or confirms them.
  const unsaved =
    timed && (entry?.lightsOut !== lightsOut || entry?.wake !== wake);

  // The two times depend on each other, so they are saved as a pair.
  const setTimes = (nextLightsOut: number | null, nextWake: number | null) => {
    setLightsOut(nextLightsOut);
    setWake(nextWake);
    if (nextLightsOut !== null && nextWake !== null) {
      onSave({ lightsOut: nextLightsOut, wake: nextWake });
    }
  };

  const woke = entry?.sleptThrough === false;
  const reasons = entry?.wakeReasons ?? [];
  const marks = [
    ...(entry?.sleepParalysis ? (["paralysis"] as const) : []),
    ...(entry?.intenseDream ? (["dream"] as const) : []),
  ];

  return (
    <View style={{ gap: 16 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Field name="Lights out">
            <TimeField
              label="Lights out"
              value={lightsOut}
              onChange={(minutes) => setTimes(minutes, wake)}
            />
          </Field>
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Field name="Woke up">
            <TimeField
              label="Woke up"
              value={wake}
              onChange={(minutes) => setTimes(lightsOut, minutes)}
            />
          </Field>
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <Text
          accessibilityLiveRegion="polite"
          style={{
            fontFamily: font.semibold,
            fontSize: 16,
            color: color.text,
          }}
        >
          {timed && hours
            ? `${formatClock(lightsOut, true)} to ` +
              `${formatClock(wake, true)}. ${hoursLine(hours)}`
            : "The hours show once both times are set."}
        </Text>
        {unsaved ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <TextButton
              title="These are right"
              onPress={() => setTimes(lightsOut, wake)}
              filled
            />
            <Text style={{ ...mutedText, flex: 1 }}>
              Not saved yet. Change a time, or confirm.
            </Text>
          </View>
        ) : null}
      </View>

      <Field name="Slept straight through">
        <Choice
          label="Slept straight through"
          options={yesNo("sleptThrough", "woke")}
          value={entry?.sleptThrough ?? null}
          onChange={(sleptThrough) =>
            onSave({
              sleptThrough,
              // The follow-ups only mean something when he woke.
              ...(sleptThrough === false
                ? {}
                : {
                    wakeCount: null,
                    wakeReasons: null,
                    backToSleep: null,
                    awakeMinutes: null,
                    wakeTimes: null,
                  }),
            })
          }
        />
      </Field>
      {woke ? (
        <>
          <Field name="How often you woke">
            <Choice
              label="How often you woke"
              options={named(WAKE_COUNTS)}
              value={entry?.wakeCount ?? null}
              onChange={(wakeCount) => onSave({ wakeCount })}
              pill
            />
          </Field>
          <Field name="Awake for about" hint="all together">
            <Choice
              label="Awake for about"
              options={named(AWAKE_SPANS)}
              value={entry?.awakeMinutes ?? null}
              onChange={(awakeMinutes) => onSave({ awakeMinutes })}
              pill
            />
          </Field>
          <Field name="Roughly when">
            <SavedText
              label="Roughly when you woke"
              value={entry?.wakeTimes ?? ""}
              onSave={(wakeTimes) => onSave({ wakeTimes: wakeTimes || null })}
              placeholder="2am, 4:30"
              maxLength={80}
            />
          </Field>
          <Field name="What woke you">
            <MultiChoice<WakeReason>
              label="What woke you"
              options={named(WAKE_REASONS).map((option) =>
                option.value === "none"
                  ? { ...option, mark: "noClearReason" as const }
                  : option
              )}
              value={reasons}
              onChange={(wakeReasons) =>
                onSave({
                  wakeReasons,
                  // Paralysis that woke him is also paralysis that night.
                  ...(wakeReasons.includes("paralysis")
                    ? { sleepParalysis: true }
                    : {}),
                })
              }
            />
          </Field>
          <Field name="Back to sleep easily">
            <Choice
              label="Back to sleep easily"
              options={YES_NO}
              value={entry?.backToSleep ?? null}
              onChange={(backToSleep) => onSave({ backToSleep })}
            />
          </Field>
        </>
      ) : null}

      <Field name="During the night">
        <MultiChoice
          label="During the night"
          options={[
            { value: "paralysis", title: "Sleep paralysis", mark: "paralysis" },
            { value: "dream", title: "Intense dream", mark: "dream" },
          ]}
          value={marks}
          onChange={(next) => {
            const sleepParalysis = next.includes("paralysis");
            onSave({
              sleepParalysis,
              intenseDream: next.includes("dream"),
              // Unticking it here unticks it as a reason for waking too.
              ...(!sleepParalysis && reasons.includes("paralysis")
                ? {
                    wakeReasons: reasons.filter(
                      (reason) => reason !== "paralysis"
                    ),
                  }
                : {}),
            });
          }}
        />
      </Field>

      <Field name="Dreams you remember">
        <SavedText
          label="Dreams you remember"
          value={entry?.dreams ?? ""}
          onSave={(dreams) => onSave({ dreams: dreams || null })}
          placeholder="Anything you remember"
          maxLength={500}
          multiline
        />
      </Field>

      <Field name="Wake-up state">
        <Choice
          label="Wake-up state"
          options={[
            { value: "awake", title: "Wide awake", mark: "wideAwake" },
            { value: "groggy", title: "Groggy", mark: "groggy" },
          ]}
          value={entry?.wakeState ?? null}
          onChange={(wakeState) => onSave({ wakeState })}
        />
      </Field>

      <Field name="Note about the night">
        <SavedText
          label="Note about the night"
          value={entry?.note ?? ""}
          onSave={(note) => onSave({ note: note || null })}
          placeholder="Anything else about this Night"
          maxLength={200}
        />
      </Field>
    </View>
  );
}

/** Later that day: afternoon energy and any nap. */
export function AfternoonForm({ entry, onSave }: FormProps) {
  return (
    <View style={{ gap: 16 }}>
      <Field name="Afternoon energy">
        <Choice
          label="Afternoon energy"
          options={ENERGY_LEVELS.map(([value, title]) => ({
            value,
            title,
            mark: `energy-${value}` as const,
          }))}
          value={entry?.energy ?? null}
          onChange={(energy) => onSave({ energy })}
        />
      </Field>

      <Field name="Nap">
        <Choice
          label="Nap"
          options={yesNo("nap")}
          value={entry?.napped ?? null}
          onChange={(napped) =>
            onSave({ napped, ...(napped ? {} : { napMinutes: null }) })
          }
        />
      </Field>
      {entry?.napped ? (
        <Field name="About how long" hint="minutes">
          <SavedText
            label="Nap minutes"
            value={entry.napMinutes ? String(entry.napMinutes) : ""}
            onSave={(minutes) =>
              onSave({ napMinutes: minutes ? Number(minutes) : null })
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
}
