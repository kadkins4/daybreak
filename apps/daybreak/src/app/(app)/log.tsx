import {
  addDays,
  deviceTimeZone,
  formatDayShort,
  formatNight,
  hasEarlierDay,
  logRows,
  minutesIntoDay,
  nightForMorning,
  weekdayOf,
  workoutOn,
  type LogRow,
} from "@daybreak/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glow } from "@/components/Glow";
import { EveningReminder } from "@/components/EveningReminder";
import { LogList } from "@/components/LogList";
import { LogEditor } from "@/components/LogParts";
import { NoteBox } from "@/components/NoteBox";
import { RoundButton } from "@/components/RoundButton";
import { TextButton, mutedText } from "@/components/SleepParts";
import { usePlans } from "@/lib/plans";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { usePageTitle } from "@/lib/title";
import { color, font, tile } from "@/lib/ui";

type Adding = "walk" | "workout";

/** The Log: one day, in the order it happened. */
export default function Log() {
  usePageTitle("Log · Daybreak");
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { now, today } = useSky();
  const sleep = useSleep();
  const { workouts } = usePlans();
  const timeZone = deviceTimeZone();
  const asked = useLocalSearchParams<{ day?: string; open?: string }>();

  // After midnight the Log stays on the day being finished. The calendar
  // date is one step on, for a wake-up before 4:00 am.
  const last = nightForMorning(now, timeZone);
  const [picked, setPicked] = useState<string | null>(
    /^\d{4}-\d{2}-\d{2}$/.test(asked.day ?? "") ? asked.day! : null
  );
  const day = picked !== null && picked <= last ? picked : today;
  const [open, setOpen] = useState<string | null>(asked.open ?? null);
  const [adding, setAdding] = useState<Adding | null>(null);

  const show = (next: string) => {
    setPicked(next);
    setOpen(null);
    setAdding(null);
  };

  const rows = logRows(
    day,
    sleep.entries,
    sleep.days,
    // A calendar date opened before 4:00 am has only just begun.
    day > today ? 4 * 60 : day === today ? minutesIntoDay(now, timeZone) : null,
    day >= today ? workoutOn(workouts.rows, weekdayOf(day))?.name : null
  );
  const logged = rows.filter((row) => row.state === "logged").length;
  const has = (kind: Adding) =>
    rows.some((row) => row.kind === kind && row.value !== null);

  return (
    <View style={{ flex: 1 }}>
      <Glow />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 560,
          alignSelf: "center",
          paddingHorizontal: 20,
          paddingTop: 20 + insets.top,
          paddingBottom: 40 + insets.bottom,
          gap: 14,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <RoundButton
            icon="left"
            label="Back"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
            }
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={{
                fontFamily: font.semibold,
                fontSize: 24,
                color: color.text,
              }}
            >
              {day === today
                ? "Today"
                : day === addDays(today, -1)
                  ? "Yesterday"
                  : formatDayShort(day)}
            </Text>
            <Text style={mutedText}>
              {day >= addDays(today, -1) && day <= today
                ? `${formatNight(day)} · `
                : ""}
              {logged} logged
            </Text>
          </View>
          <RoundButton
            icon="left"
            label="The day before"
            size={44}
            disabled={!hasEarlierDay(day)}
            onPress={() => show(addDays(day, -1))}
          />
          <RoundButton
            icon="right"
            label="The day after"
            size={44}
            disabled={day >= last}
            onPress={() => show(addDays(day, 1))}
          />
        </View>

        {sleep.status === "error" ? (
          <Text style={mutedText}>
            The Log could not be loaded. Anything you enter here is kept and
            sent when the connection is back.
          </Text>
        ) : null}

        <NoteBox key={`note-${day}`} day={day} />

        {/* A form opened before loading ends would start empty over answers
            that are already saved. */}
        {sleep.status === "loading" ? (
          <Text style={mutedText}>Loading</Text>
        ) : (
          <>
            <LogList
              key={day}
              rows={rows}
              open={open}
              onPress={(row) => {
                setAdding(null);
                setOpen(open === row.id ? null : row.id);
              }}
            >
              {(row: LogRow) => (
                <LogEditor
                  key={row.id}
                  day={day}
                  row={row}
                  onDone={() => setOpen(null)}
                />
              )}
            </LogList>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              {(["walk", "workout"] as const).filter(has).map((kind) => (
                <TextButton
                  key={kind}
                  title={`Another ${kind}`}
                  onPress={() => {
                    setOpen(null);
                    setAdding(adding === kind ? null : kind);
                  }}
                />
              ))}
              <TextButton
                title="Past nights"
                onPress={() => router.push("/sleep")}
              />
            </View>
            {adding ? (
              <View style={[tile(26), { padding: 16 }]}>
                <LogEditor
                  key={adding}
                  day={day}
                  row={{ kind: adding, index: null }}
                  onDone={() => setAdding(null)}
                />
              </View>
            ) : null}
          </>
        )}
        {day === today ? <EveningReminder /> : null}
      </ScrollView>
    </View>
  );
}
