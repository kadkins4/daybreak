import {
  addDays,
  deviceTimeZone,
  formatNight,
  SLEEP_RANGES,
  nightForMorning,
  nightLogged,
  nightsInRange,
  sleepNumberLines,
  sleepNumbers,
  sleepReportText,
  sleepRow,
  type SleepRange,
} from "@daybreak/core";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Platform,
  ScrollView,
  Share,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glow } from "@/components/Glow";
import { RoundButton } from "@/components/RoundButton";
import { SleepPrint, canPrint, printSleepLog } from "@/components/SleepPrint";
import {
  RangeSwitch,
  TextButton,
  mutedText,
  rangeTitle,
} from "@/components/SleepParts";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { usePageTitle } from "@/lib/title";
import { color, font, label, tile } from "@/lib/ui";

/** The Doctor View: the last 14 Nights added up, the notes, and each Night. */
export default function DoctorView() {
  usePageTitle("Sleep log · Daybreak");
  const sleep = useSleep();
  // Wait for the saved notes, so the box never starts empty over them.
  if (sleep.status === "loading") {
    return (
      <View style={{ flex: 1 }}>
        <Glow />
      </View>
    );
  }
  return <Loaded />;
}

function Loaded() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { now } = useSky();
  const sleep = useSleep();

  // Opens on the range chosen in the Sleep Log.
  const asked = useLocalSearchParams<{ range?: string }>().range;
  const [range, setRange] = useState<SleepRange>(
    () => SLEEP_RANGES.find((option) => String(option) === asked) ?? 14
  );
  const days = nightsInRange(
    nightForMorning(now, deviceTimeZone()),
    range,
    sleep.entries
  );
  const logged = days.filter((day) => nightLogged(sleep.entries[day]));
  const lines = sleepNumberLines(
    sleepNumbers(logged.map((day) => sleep.entries[day]))
  );

  // What he has typed and not saved yet. Null means the box shows the saved
  // notes, so text that arrives from another screen is never written over.
  const [typed, setTyped] = useState<string | null>(null);
  const notes = typed ?? sleep.notes;
  const [shared, setShared] = useState("");
  const saveNotes = sleep.setNotes;
  // Saved a moment after typing stops.
  useEffect(() => {
    if (typed === null) return;
    const timer = setTimeout(() => {
      saveNotes(typed);
      setTyped(null);
    }, 1000);
    return () => clearTimeout(timer);
  }, [typed, saveNotes]);

  const share = async () => {
    const text = sleepReportText(days, sleep.entries, notes);
    try {
      if (Platform.OS !== "web") {
        await Share.share({ message: text });
      } else if (navigator.share) {
        await navigator.share({ title: "Sleep log", text });
      } else {
        await navigator.clipboard.writeText(text);
        setShared("Copied. Paste it into a note or an email.");
      }
    } catch {
      // Closing the share sheet is not a problem.
    }
  };

  const cell = { fontFamily: font.regular, fontSize: 15, color: color.text };

  return (
    <View style={{ flex: 1 }}>
      <Glow />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: 640,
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
            label="Back to the Sleep Log"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/sleep")
            }
          />
          <Text
            accessibilityRole="header"
            style={{
              flex: 1,
              fontFamily: font.semibold,
              fontSize: 28,
              color: color.text,
            }}
          >
            Sleep log
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <TextButton title="Share" onPress={() => void share()} />
          {canPrint ? (
            <TextButton title="Print" onPress={printSleepLog} filled />
          ) : null}
        </View>
        {shared ? <Text style={mutedText}>{shared}</Text> : null}

        <View style={[tile(26), { padding: 16, gap: 8 }]}>
          <Text style={label}>{rangeTitle(range)}</Text>
          <View style={{ marginVertical: 4 }}>
            <RangeSwitch value={range} onChange={setRange} />
          </View>
          {lines.map(([name, value]) => (
            <View key={name} style={{ flexDirection: "row", gap: 12 }}>
              <Text style={{ ...mutedText, flex: 1 }}>{name}</Text>
              <Text style={{ ...cell, fontFamily: font.semibold }}>
                {value}
              </Text>
            </View>
          ))}
        </View>

        <View style={[tile(26), { padding: 16, gap: 8 }]}>
          <Text style={label}>Appointment Notes</Text>
          <TextInput
            aria-label="Appointment Notes"
            value={notes}
            onChangeText={setTyped}
            onBlur={() => {
              if (typed === null) return;
              saveNotes(typed);
              setTyped(null);
            }}
            multiline
            placeholder="What you have tried, and your questions."
            placeholderTextColor="rgba(189,179,168,0.5)"
            style={{
              ...cell,
              minHeight: 140,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: color.border,
              backgroundColor: "rgba(255,255,255,0.06)",
              padding: 14,
              textAlignVertical: "top",
            }}
          />
        </View>

        {logged.length === 0 ? (
          <Text style={mutedText}>No Nights logged yet.</Text>
        ) : null}
        {logged.map((day) => {
          const row = sleepRow(day, sleep.entries[day]);
          const parts: [string, string][] = [
            ["Lights out", row.lightsOut],
            ["Woke up", row.wake],
            ["Hours asleep", row.hours],
            ["Hours in bed", row.inBed],
            ["Sleep paralysis or intense dream", row.duringNight],
            ["Dreams", row.dreams],
            ["Night wakings", row.nightWakings],
            ["Wake-up state", row.wakeState],
            ["Afternoon energy", row.energy],
            ["Nap", row.nap],
            ["Last caffeine", row.caffeine],
            ["Alcohol", row.alcohol],
            ["Wind-down", row.windDown],
            ["Supplements", row.supplements],
            ["About the day", row.dayNote],
            ["Note", row.note],
          ];
          return (
            <View key={day} style={[tile(26), { padding: 16, gap: 6 }]}>
              <Text style={label}>{row.night}</Text>
              {parts
                .filter(([, value]) => value !== "")
                .map(([name, value]) => (
                  <View key={name} style={{ flexDirection: "row", gap: 12 }}>
                    <Text style={{ ...mutedText, width: 130 }}>{name}</Text>
                    <Text style={{ ...cell, flex: 1 }}>{value}</Text>
                  </View>
                ))}
            </View>
          );
        })}
      </ScrollView>
      <SleepPrint
        range={`${formatNight(addDays(days[days.length - 1], -1))} to ${formatNight(days[0])}`}
        lines={lines}
        notes={notes}
        rows={[...days]
          .reverse()
          .map((day) => sleepRow(day, sleep.entries[day]))}
      />
    </View>
  );
}
