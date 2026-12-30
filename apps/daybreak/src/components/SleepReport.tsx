import {
  sleepRow,
  type DayKey,
  type SleepEntry,
  type SleepRow,
} from "@daybreak/core";
import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";

import { useSleep } from "@/lib/sleep";
import { color, font, label, tile } from "@/lib/ui";

import { PLACEHOLDER, input, mutedText } from "./SleepParts";

const cell = { fontFamily: font.regular, fontSize: 15, color: color.text };

/** The numbers across the Nights in range. */
export function SleepNumbers({ lines }: { lines: [string, string][] }) {
  return lines.map(([name, value]) => (
    <View key={name} style={{ flexDirection: "row", gap: 12 }}>
      <Text style={{ ...mutedText, flex: 1 }}>{name}</Text>
      <Text style={{ ...cell, fontFamily: font.semibold }}>{value}</Text>
    </View>
  ));
}

/**
 * The Appointment Notes, saved a moment after typing stops. While nothing is
 * being typed the box shows the saved notes, so text that arrives from
 * another screen is never written over.
 */
export function AppointmentNotes() {
  const { notes, setNotes } = useSleep();
  const [typed, setTyped] = useState<string | null>(null);
  useEffect(() => {
    if (typed === null) return;
    const timer = setTimeout(() => {
      setNotes(typed);
      setTyped(null);
    }, 1000);
    return () => clearTimeout(timer);
  }, [typed, setNotes]);
  return (
    <TextInput
      aria-label="Appointment Notes"
      value={typed ?? notes}
      onChangeText={setTyped}
      onBlur={() => {
        if (typed === null) return;
        setNotes(typed);
        setTyped(null);
      }}
      multiline
      placeholder="What you have tried, and your questions."
      placeholderTextColor={PLACEHOLDER}
      style={{
        ...input,
        height: undefined,
        minHeight: 120,
        padding: 14,
        textAlignVertical: "top",
      }}
    />
  );
}

const PARTS: [keyof SleepRow, string][] = [
  ["lightsOut", "Lights out"],
  ["wake", "Woke up"],
  ["hours", "Hours asleep"],
  ["inBed", "Hours in bed"],
  ["duringNight", "Sleep paralysis or intense dream"],
  ["dreams", "Dreams"],
  ["nightWakings", "Night wakings"],
  ["wakeState", "Wake-up state"],
  ["energy", "Afternoon energy"],
  ["nap", "Nap"],
  ["caffeine", "Last caffeine"],
  ["alcohol", "Alcohol"],
  ["windDown", "Wind-down"],
  ["supplements", "Supplements"],
  ["dayNote", "About the day"],
  ["note", "Note"],
];

/** One logged Night in words, as the doctor reads it. */
export function NightCard({ day, entry }: { day: DayKey; entry: SleepEntry }) {
  const row = sleepRow(day, entry);
  return (
    <View style={[tile(24), { padding: 16, gap: 6 }]}>
      <Text style={label}>{row.night}</Text>
      {PARTS.filter(([key]) => row[key] !== "").map(([key, name]) => (
        <View key={key} style={{ flexDirection: "row", gap: 12 }}>
          <Text style={{ ...mutedText, width: 130 }}>{name}</Text>
          <Text style={{ ...cell, flex: 1 }}>{row[key]}</Text>
        </View>
      ))}
    </View>
  );
}
