import {
  AWAKE_SPANS,
  SLEEP_RANGES,
  WAKE_COUNTS,
  WAKE_REASONS,
  formatClock,
  hoursLine,
  nearestQuarter,
  matchSupplements,
  sleepHours,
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
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";

import { useSettings } from "@/lib/settings";
import { useSky } from "@/lib/sky";
import { color, font, noSelect, tile, web } from "@/lib/ui";

import { Icon } from "./Icon";
import { MarkIcon } from "./MarkIcon";

/** Hint text in an empty field. Faint, but readable at 5 to 1. */
export const PLACEHOLDER = "rgba(189,179,168,0.75)";

export const input = {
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
  spoken,
  onPress,
  filled,
  disabled,
}: {
  title: string;
  /** What a screen reader says, when the title is only a sign. */
  spoken?: string;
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
      accessibilityLabel={spoken}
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
export function Choice<T extends string | number | boolean>({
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
export function MultiChoice<T extends string>({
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

export const named = <T extends string | number>(
  names: readonly [T, string][]
) => names.map(([value, title]) => ({ value, title }));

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
export const yesNo = (yes?: NightMark, no?: NightMark) => [
  { value: true, title: "Yes", mark: yes },
  { value: false, title: "No", mark: no },
];

export const pickerStyle = {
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

const formatTime = (minutes: number) => formatClock(minutes, true);
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const STEPS = Array.from(
  { length: 60 / TIME_STEP_MINUTES },
  (_, at) => at * TIME_STEP_MINUTES
);
const PANEL = { height: 344, edge: 12, gap: 6 } as const;
/** The Log's column: how wide it gets, and the space at each side of it. */
const COLUMN = { max: 560, side: 20 } as const;
/** One row of a wheel, and how many rows show above and below the middle. */
const ROW = 44;
const ROWS_ASIDE = 2;
/** Enough rows that a wheel seems to go round and round. */
const WHEEL_ROWS = 240;

const twoDigits = (value: number) => String(value).padStart(2, "0");
/** 21 as "9 PM", for the 12 hour clock. */
const hourName = (hour: number) =>
  `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;

/** The numbers on a wheel. Kept apart so that spinning never redraws them. */
const WheelRows = memo(function WheelRows({
  values,
  name,
  onPick,
}: {
  values: readonly number[];
  name: (value: number) => string;
  onPick: (row: number) => void;
}) {
  return Array.from({ length: WHEEL_ROWS }, (_, row) => (
    <Pressable
      key={row}
      onPress={() => onPick(row)}
      tabIndex={-1}
      style={{
        height: ROW,
        alignItems: "center",
        justifyContent: "center",
        ...web({ scrollSnapAlign: "center" }),
      }}
    >
      <Text
        style={[
          { fontFamily: font.medium, fontSize: 22, color: color.text },
          noSelect,
        ]}
      >
        {name(values[row % values.length])}
      </Text>
    </Pressable>
  ));
});

/**
 * A wheel of numbers that spins on its own, goes round past its end, and
 * settles with one number in the middle. A tap on a number, or the arrow
 * keys, turns it too.
 */
function Wheel({
  label,
  values,
  name = twoDigits,
  value,
  onChange,
}: {
  label: string;
  values: readonly number[];
  /** What a number on the wheel reads as. */
  name?: (value: number) => string;
  value: number;
  onChange: (value: number) => void;
}) {
  const wheel = useRef<ComponentRef<typeof ScrollView>>(null);
  // Starts in the middle of the rows, with room to spin both ways.
  const [start] = useState(
    () =>
      Math.floor(WHEEL_ROWS / values.length / 2) * values.length +
      values.indexOf(value)
  );
  const middle = useRef(start);
  useLayoutEffect(() => {
    wheel.current?.scrollTo({ y: start * ROW, animated: false });
  }, [start]);
  const turnTo = useCallback((row: number) => {
    wheel.current?.scrollTo({ y: row * ROW, animated: true });
  }, []);

  return (
    <View
      role="spinbutton"
      aria-label={label}
      aria-valuemin={values[0]}
      aria-valuemax={values[values.length - 1]}
      aria-valuenow={value}
      aria-valuetext={name(value)}
      tabIndex={0}
      onKeyDown={(event) => {
        // The browser gives the key on the event itself.
        const { key } = event as unknown as { key?: string };
        const by = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0;
        if (!by) return;
        event.preventDefault();
        turnTo(middle.current + by);
      }}
      style={{ flex: 1, height: ROW * (ROWS_ASIDE * 2 + 1) }}
    >
      <ScrollView
        ref={wheel}
        tabIndex={-1}
        contentOffset={{ x: 0, y: start * ROW }}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={(event) => {
          const row = Math.round(event.nativeEvent.contentOffset.y / ROW);
          if (row === middle.current || row < 0 || row >= WHEEL_ROWS) return;
          middle.current = row;
          onChange(values[row % values.length]);
        }}
        contentContainerStyle={{ paddingVertical: ROW * ROWS_ASIDE }}
        style={web({
          scrollSnapType: "y mandatory",
          overscrollBehavior: "contain",
          maskImage:
            "linear-gradient(transparent, #000 42%, #000 58%, transparent)",
        })}
      >
        <WheelRows values={values} name={name} onPick={turnTo} />
      </ScrollView>
    </View>
  );
}

/** The two wheels, the hour and the quarter hour, and what they read. */
function TimeWheels({
  label,
  start,
  onTurn,
}: {
  label: string;
  start: number;
  onTurn: (minutes: number) => void;
}) {
  const { accent } = useSky();
  const { clock } = useSettings();
  const [hour, setHour] = useState(Math.floor(start / 60));
  const [step, setStep] = useState(start % 60);
  const time = hour * 60 + step;
  useEffect(() => onTurn(time), [onTurn, time]);
  return (
    <>
      <View
        style={{
          height: 24,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ ...mutedText, fontFamily: font.medium }}>{label}</Text>
        <Text
          aria-live="polite"
          style={{ fontFamily: font.semibold, fontSize: 16, color: color.text }}
        >
          {formatTime(time)}
        </Text>
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: ROW * ROWS_ASIDE,
            height: ROW,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: accent(0.55),
            backgroundColor: accent(0.2),
          }}
        />
        <Wheel
          label={`${label} hour`}
          values={HOURS}
          name={clock === 12 ? hourName : undefined}
          value={hour}
          onChange={setHour}
        />
        <Wheel
          label={`${label} minutes`}
          values={STEPS}
          value={step}
          onChange={setStep}
        />
      </View>
    </>
  );
}

/**
 * A time in quarter hours, shown in the chosen clock style. Tapping it opens
 * two wheels side by side, the hour and the quarter hour, each spun on its
 * own. Done keeps what they read. So does tapping outside, once a wheel has
 * been turned; Escape does not. A time saved to the minute before shows at its
 * nearest quarter hour, and stays as saved until it is changed.
 */
export function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number | null;
  onChange: (minutes: number | null) => void;
}) {
  const screen = useWindowDimensions();
  const field = useRef<ComponentRef<typeof View>>(null);
  const [panel, setPanel] = useState<{ top: number; start: number } | null>(
    null
  );
  const turned = useRef(0);
  const onTurn = useCallback((minutes: number) => {
    turned.current = minutes;
  }, []);
  const shown = value === null ? null : nearestQuarter(value);

  // As wide as the card the field is on.
  const width = Math.min(screen.width, COLUMN.max) - COLUMN.side * 2;

  // The panel sits under the field, or over it near the foot of the screen.
  const open = () =>
    field.current?.measureInWindow((_x, y, _width, height) => {
      const below = y + height + PANEL.gap;
      const fits = below + PANEL.height + PANEL.edge <= screen.height;
      const now = new Date();
      // An empty field starts its wheels at the time now.
      const start =
        shown ?? nearestQuarter(now.getHours() * 60 + now.getMinutes());
      turned.current = start;
      setPanel({
        top: Math.max(PANEL.edge, fits ? below : y - PANEL.gap - PANEL.height),
        start,
      });
    });
  const close = () => setPanel(null);
  const keep = () => {
    if (turned.current !== shown) onChange(turned.current);
    close();
  };

  return (
    <View ref={field} style={{ flex: 1, minWidth: 0 }}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${
          shown === null ? "not set" : formatTime(shown)
        }`}
        aria-haspopup="dialog"
        aria-expanded={panel !== null}
        style={{
          ...input,
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <Text
          numberOfLines={1}
          style={[
            {
              fontFamily: font.regular,
              fontSize: 16,
              color: shown === null ? PLACEHOLDER : color.text,
            },
            noSelect,
          ]}
        >
          {shown === null ? "Set time" : formatTime(shown)}
        </Text>
      </Pressable>
      <Modal visible={panel !== null} transparent onRequestClose={close}>
        <Pressable
          onPress={() => (turned.current === panel?.start ? close() : keep())}
          accessible={false}
          tabIndex={-1}
          aria-hidden
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.45)" },
          ]}
        />
        {panel ? (
          <View
            role="group"
            aria-label={label}
            style={{
              ...tile(20),
              backgroundColor: "#1a1715",
              position: "absolute",
              left: (screen.width - width) / 2,
              top: panel.top,
              width,
              height: PANEL.height,
              padding: 14,
              justifyContent: "space-between",
            }}
          >
            <TimeWheels label={label} start={panel.start} onTurn={onTurn} />
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              {value === null ? (
                <View />
              ) : (
                <TextButton
                  title="Clear"
                  spoken={`Clear ${label}`}
                  onPress={() => {
                    onChange(null);
                    close();
                  }}
                />
              )}
              <TextButton title="Done" onPress={keep} filled />
            </View>
          </View>
        ) : null}
      </Modal>
    </View>
  );
}

/** A text field that saves when he leaves it, or when it goes away. */
export function SavedText({
  label,
  value,
  onSave,
  onType,
  placeholder,
  maxLength,
  numeric,
  decimal,
  multiline,
  width,
}: {
  label: string;
  value: string;
  onSave: (text: string) => void;
  /** Hears every keystroke, for a form whose button waits on the text. */
  onType?: (text: string) => void;
  placeholder?: string;
  maxLength?: number;
  /** Digits only. */
  numeric?: boolean;
  /** Digits and a point. */
  decimal?: boolean;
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
      onChangeText={(typed) => {
        const next = numeric
          ? typed.replace(/\D/g, "")
          : decimal
            ? typed.replace(",", ".").replace(/[^\d.]/g, "")
            : typed;
        setText(next);
        onType?.(next);
      }}
      onFocus={() => (focused.current = true)}
      onBlur={() => {
        focused.current = false;
        save();
      }}
      placeholder={placeholder}
      placeholderTextColor={PLACEHOLDER}
      maxLength={maxLength}
      inputMode={numeric ? "numeric" : decimal ? "decimal" : undefined}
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

export interface FormProps {
  entry: SleepEntry | undefined;
  /** Saves at once. There is no Save button: each answer saves itself. */
  onSave: (patch: SleepPatch) => void;
}

export const tidy = (list: Supplement[]) =>
  list
    .map((item) => ({
      name: item.name.trim(),
      dose: item.dose.trim(),
      minutes: item.minutes,
    }))
    .filter((item) => item.name);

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

      <Field name="Where you slept">
        <Choice
          label="Where you slept"
          options={[
            { value: false, title: "My own bed" },
            { value: true, title: "Somewhere else" },
          ]}
          value={entry?.away ?? null}
          onChange={(away) => onSave({ away })}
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
