import {
  checkFilled,
  deviceTimeZone,
  dueCheck,
  formatClock,
  formatNight,
  minutesIntoDay,
  nightForEvening,
  nightForMorning,
  nightLogged,
  nightsInRange,
  sleepLine,
  sleepRow,
  type DayKey,
  type SleepCheck,
  type SleepEntry,
  type SleepRange,
} from "@daybreak/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Glow } from "@/components/Glow";
import { Icon } from "@/components/Icon";
import { RoundButton } from "@/components/RoundButton";
import {
  AfternoonForm,
  EveningForm,
  MorningForm,
  RangeSwitch,
  TextButton,
  mutedText,
  rangeTitle,
} from "@/components/SleepParts";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { usePageTitle } from "@/lib/title";
import { color, font, label, tile } from "@/lib/ui";

const TITLES: Record<SleepCheck, string> = {
  evening: "Evening Check",
  morning: "Morning Check",
  afternoon: "Afternoon Check",
};

/** What a filled check says when it is closed. */
function summary(entry: SleepEntry | undefined, check: SleepCheck): string {
  if (!entry || !checkFilled(entry, check)) return "Not filled";
  const row = sleepRow(entry.day, entry);
  const paralysis =
    entry.paralysisOrDreams === null
      ? ""
      : entry.paralysisOrDreams
        ? `Paralysis or dreams${entry.paralysisNote ? `: ${entry.paralysisNote}` : ""}`
        : "No paralysis or dreams";
  const parts =
    check === "evening"
      ? [
          row.caffeine && `Caffeine ${row.caffeine.toLowerCase()}`,
          `Wind-down ${row.windDown.toLowerCase()}`,
          row.supplements,
        ]
      : check === "morning"
        ? [
            sleepLine(entry),
            row.nightWakings,
            row.wakeState,
            row.mood,
            paralysis,
          ]
        : [
            `Dip ${row.energyDip}`,
            row.nap && `Nap ${row.nap.toLowerCase()}`,
            row.note,
          ];
  return parts.filter(Boolean).join(" · ");
}

export default function SleepLog() {
  usePageTitle("Sleep · Daybreak");
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { now, accent } = useSky();
  const sleep = useSleep();
  const timeZone = deviceTimeZone();

  const today = nightForMorning(now, timeZone);
  const tonight = nightForEvening(now, timeZone);
  const due = dueCheck(now, timeZone, (day) => sleep.entries[day]);

  // An earlier Night being fixed, or null for the checks that belong to now.
  const [fixing, setFixing] = useState<DayKey | null>(null);
  // The check that is open. Until he opens or closes one, it is the one that
  // is due, and nothing while the Sleep Log is still loading: a form opened
  // too early would start empty over answers that are already saved.
  const [chosen, setOpen] = useState<string | null | undefined>(undefined);
  const loading = sleep.status === "loading";
  const open =
    chosen !== undefined
      ? chosen
      : due && !loading
        ? `${due.check}|${due.day}`
        : null;

  const cards: { check: SleepCheck; day: DayKey }[] = fixing
    ? [
        { check: "evening", day: fixing },
        { check: "morning", day: fixing },
        { check: "afternoon", day: fixing },
      ]
    : tonight === today
      ? [
          { check: "evening", day: today },
          { check: "morning", day: today },
          { check: "afternoon", day: today },
        ]
      : [
          { check: "morning", day: today },
          { check: "afternoon", day: today },
          { check: "evening", day: tonight },
        ];

  /** The newest value of a field from the Nights before one. */
  const before = <T,>(day: DayKey, pick: (entry: SleepEntry) => T | null) => {
    for (const earlier of Object.keys(sleep.entries).sort().reverse()) {
      if (earlier >= day) continue;
      const value = pick(sleep.entries[earlier]);
      if (value !== null) return value;
    }
    return null;
  };

  const [range, setRange] = useState<SleepRange>(14);
  const nights = nightsInRange(
    nightLogged(sleep.entries[tonight]) ? tonight : today,
    range,
    sleep.entries
  );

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
            label="Back to Today"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/")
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
            Sleep
          </Text>
          <TextButton
            title="For the doctor"
            onPress={() => router.push(`/sleep/doctor?range=${range}`)}
          />
        </View>

        {sleep.status === "error" ? (
          <Text style={mutedText}>
            The Sleep Log could not be loaded. Anything you save here is kept
            and sent when the connection is back.
          </Text>
        ) : null}

        {fixing ? (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 12,
            }}
          >
            <Text style={{ ...mutedText, flex: 1 }}>
              Fixing the Night you woke {formatNight(fixing)}.
            </Text>
            <TextButton
              title="Back to now"
              onPress={() => {
                setFixing(null);
                setOpen(null);
              }}
            />
          </View>
        ) : null}

        {(loading ? [] : cards).map(({ check, day }) => {
          const key = `${check}|${day}`;
          const entry = sleep.entries[day];
          const filled = checkFilled(entry, check);
          const close = () => setOpen(null);
          const save = (patch: Parameters<typeof sleep.save>[1]) => {
            sleep.save(day, patch);
            setOpen(null);
          };
          const when =
            check === "evening"
              ? `Before the Night you wake ${formatNight(day)}`
              : `The Night you woke ${formatNight(day)}`;
          return (
            <View key={key} style={[tile(26), { padding: 16, gap: 16 }]}>
              <Pressable
                onPress={() => setOpen(open === key ? null : key)}
                accessibilityRole="button"
                accessibilityState={{ expanded: open === key }}
                accessibilityLabel={`${TITLES[check]}. ${when}. ${summary(entry, check)}`}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  minHeight: 44,
                }}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 19,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: filled ? accent() : color.chip,
                  }}
                >
                  <Icon
                    name={filled ? "check" : "moon"}
                    size={18}
                    color={filled ? color.accentInk : color.text}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: font.semibold,
                      fontSize: 17,
                      color: color.text,
                    }}
                  >
                    {TITLES[check]}
                  </Text>
                  <Text style={mutedText}>
                    {open === key ? when : summary(entry, check)}
                  </Text>
                </View>
                <Icon
                  name={open === key ? "up" : "down"}
                  size={18}
                  color={color.muted}
                />
              </Pressable>
              {open !== key ? null : check === "evening" ? (
                <EveningForm
                  entry={entry}
                  onSave={save}
                  onCancel={close}
                  lastSupplements={
                    before(day, (earlier) => earlier.supplements) ?? []
                  }
                />
              ) : check === "morning" ? (
                <MorningForm
                  entry={entry}
                  onSave={save}
                  onCancel={close}
                  lastLightsOut={before(day, (earlier) => earlier.lightsOut)}
                  wakeNow={
                    day === today
                      ? Math.floor(minutesIntoDay(now, timeZone))
                      : null
                  }
                />
              ) : (
                <AfternoonForm entry={entry} onSave={save} onCancel={close} />
              )}
            </View>
          );
        })}

        <View style={[tile(26), { padding: 16, gap: 4 }]}>
          <Text style={label}>{rangeTitle(range)}</Text>
          <View style={{ marginVertical: 8 }}>
            <RangeSwitch value={range} onChange={setRange} />
          </View>
          {nights.map((day) => {
            const entry = sleep.entries[day];
            const logged = nightLogged(entry);
            const timed = entry?.lightsOut != null && entry.wake != null;
            const marks = [
              entry?.paralysisOrDreams ? "Paralysis or dreams" : "",
              entry?.sleptThrough === false ? "Woke in the night" : "",
              entry?.wakeState === "groggy" ? "Groggy" : "",
              entry?.mood ? sleepRow(day, entry).mood : "",
              entry?.energyDip != null ? `Dip ${entry.energyDip}` : "",
            ].filter(Boolean);
            return (
              <Pressable
                key={day}
                onPress={() => {
                  setFixing(day);
                  setOpen(null);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Fix the Night you woke ${formatNight(day)}`}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  minHeight: 48,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Text
                  style={{
                    width: 82,
                    fontFamily: font.medium,
                    fontSize: 15,
                    color: logged ? color.text : color.muted,
                  }}
                >
                  {formatNight(day)}
                </Text>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: font.regular,
                      fontSize: 15,
                      color: logged ? color.text : color.muted,
                    }}
                  >
                    {timed
                      ? `${formatClock(entry.lightsOut!)} to ${formatClock(entry.wake!)}`
                      : logged
                        ? "No times yet"
                        : "Nothing logged"}
                  </Text>
                  {marks.length > 0 ? (
                    <Text style={{ ...mutedText, fontSize: 13 }}>
                      {marks.join(" · ")}
                    </Text>
                  ) : null}
                </View>
                {timed ? (
                  <Text
                    style={{
                      fontFamily: font.semibold,
                      fontSize: 16,
                      color: accent(),
                    }}
                  >
                    {sleepRow(day, entry).hours} hrs
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
