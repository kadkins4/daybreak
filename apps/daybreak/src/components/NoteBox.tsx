import {
  deviceTimeZone,
  patchesForSaid,
  readSaid,
  saidLine,
  type DayKey,
} from "@daybreak/core";
import { useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { useTickHabits } from "@/lib/tick-habits";
import { color, font, tile, web } from "@/lib/ui";

import { Icon } from "./Icon";
import { PLACEHOLDER, TextButton, mutedText } from "./SleepParts";

/**
 * Takes a note about the day, typed or spoken through the keyboard's own
 * microphone, and shows what it understood before anything is saved.
 */
export function NoteBox({ day }: { day: DayKey }) {
  const { now, accent } = useSky();
  const sleep = useSleep();
  const tickHabits = useTickHabits();
  const [text, setText] = useState("");
  const [focused, setFocused] = useState(false);
  // Lines taken out, by their words, so editing the note keeps them out.
  const [removed, setRemoved] = useState<string[]>([]);
  const [saved, setSaved] = useState("");

  const said = useMemo(() => readSaid(text), [text]);
  const facts = said.facts
    .map((fact) => ({ fact, line: saidLine(fact) }))
    .filter(({ line }) => !removed.includes(line));
  const rest = said.rest.filter((line) => !removed.includes(line));
  const lines = [
    ...facts.map(({ line }) => ({ line, note: false })),
    ...rest.map((line) => ({ line, note: true })),
  ];

  const save = () => {
    const patches = patchesForSaid(
      facts.map(({ fact }) => fact),
      rest,
      day,
      now,
      deviceTimeZone(),
      sleep.entries,
      sleep.days
    );
    for (const [night, patch] of Object.entries(patches.nights)) {
      sleep.save(night, patch);
    }
    if (Object.keys(patches.day).length > 0) sleep.saveDay(day, patches.day);
    tickHabits(
      day,
      facts.flatMap(({ fact }) =>
        fact.kind === "walk" || fact.kind === "workout" ? [fact.kind] : []
      )
    );
    setSaved(`Saved: ${lines.map(({ line }) => line).join(", ")}`);
    setText("");
    setRemoved([]);
  };

  // A note needs the saved answers under it, so nothing is written over.
  const loading = sleep.status === "loading";

  return (
    <View
      style={[
        tile(24),
        { padding: 6, gap: 10, borderColor: accent(focused ? 0.9 : 0.45) },
      ]}
    >
      <TextInput
        aria-label="A note about your day"
        value={text}
        onChangeText={(next) => {
          setText(next);
          setSaved("");
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={!loading}
        placeholder="What happened? Type it or say it"
        placeholderTextColor={PLACEHOLDER}
        multiline
        style={{
          minHeight: text ? 76 : 48,
          paddingHorizontal: 12,
          paddingVertical: 13,
          fontFamily: font.regular,
          fontSize: 16,
          lineHeight: 22,
          color: color.text,
          textAlignVertical: "top",
          // The box around it lights up instead.
          ...web({ outlineStyle: "none" }),
        }}
        {...({ rows: text ? 3 : 1 } as object)}
      />
      {lines.length > 0 ? (
        <View style={{ paddingHorizontal: 10, paddingBottom: 8, gap: 4 }}>
          {lines.map(({ line, note }, index) => (
            <View
              key={`${line}-${index}`}
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <Icon
                name={note ? "note" : "check"}
                size={16}
                color={note ? color.muted : accent()}
              />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={{
                    fontFamily: font.medium,
                    fontSize: 15,
                    color: color.text,
                  }}
                >
                  {line}
                </Text>
                {note ? (
                  <Text style={{ ...mutedText, fontSize: 12 }}>
                    Kept as a note about the day
                  </Text>
                ) : null}
              </View>
              <Pressable
                onPress={() => setRemoved([...removed, line])}
                accessibilityRole="button"
                accessibilityLabel={`Leave out: ${line}`}
                style={{
                  width: 44,
                  height: 44,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="close" size={16} color={color.muted} />
              </Pressable>
            </View>
          ))}
          <TextButton title="Save" filled onPress={save} />
        </View>
      ) : null}
      {saved ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{ ...mutedText, paddingHorizontal: 12, paddingBottom: 8 }}
        >
          {saved}
        </Text>
      ) : null}
    </View>
  );
}
