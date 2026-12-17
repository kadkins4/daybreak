import {
  addDays,
  checkFilled,
  deviceTimeZone,
  dueCheck,
  formatClock,
  formatNight,
  formatNightSpan,
  knownSupplements,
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
  type Supplement,
} from "@daybreak/core";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState, type ComponentRef } from "react";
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
  SupplementsForm,
  TextButton,
  mutedText,
  rangeTitle,
} from "@/components/SleepParts";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { usePageTitle } from "@/lib/title";
import { color, font, label, tile } from "@/lib/ui";

/** The cards of a Night: supplements through the day, then the checks. */
type Card = "supplements" | SleepCheck;

const CARDS: Card[] = ["supplements", "evening", "morning", "afternoon"];

const TITLES: Record<Card, string> = {
  supplements: "Supplements",
  evening: "Evening Check",
  morning: "Morning Check",
  afternoon: "Afternoon Check",
};

/** When a check of a Night is filled: the evening is the day before. */
function when(check: Card, night: DayKey): string {
  if (check === "supplements") {
    return `${formatNight(addDays(night, -1))}, through the day`;
  }
  if (check === "evening") {
    return `${formatNight(addDays(night, -1))}, before bed`;
  }
  if (check === "morning") return `${formatNight(night)}, on waking`;
  return `${formatNight(night)}, later that day`;
}

/** What a filled check says when it is closed. */
function summary(entry: SleepEntry | undefined, check: SleepCheck): string {
  if (!entry || !checkFilled(entry, check)) return "Not filled";
  const row = sleepRow(entry.day, entry);
  const parts =
    check === "evening"
      ? [
          row.caffeine && `Caffeine ${row.caffeine.toLowerCase()}`,
          row.alcohol && `Alcohol ${row.alcohol.toLowerCase()}`,
          `Wind-down ${row.windDown.toLowerCase()}`,
          row.dayNote,
        ]
      : check === "morning"
        ? [
            sleepLine(entry),
            row.hours.startsWith("about") ? `In bed ${row.inBed} hrs` : "",
            row.nightWakings,
            // Paralysis that woke him is already in the line before.
            row.duringNight === "None"
              ? ""
              : row.duringNight
                  .split(", ")
                  .filter((mark) => !row.nightWakings.includes(mark))
                  .join(", "),
            row.wakeState,
          ]
        : [
            row.energy && `Energy ${row.energy.toLowerCase()}`,
            row.nap && `Nap ${row.nap.toLowerCase()}`,
          ];
  return parts.filter(Boolean).join(" · ");
}

/** What the closed Supplements card says. */
function supplementSummary(
  entry: SleepEntry | undefined,
  last: Supplement[]
): string {
  if (entry?.supplements == null) {
    return last.length > 0
      ? `Same as last Night: ${last.map((item) => item.name).join(", ")}`
      : "None logged";
  }
  return sleepRow(entry.day, entry).supplements || "None";
}

export default function SleepLog() {
  usePageTitle("Sleep · Daybreak");
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { now, accent } = useSky();
  const sleep = useSleep();
  const timeZone = deviceTimeZone();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const minutes = minutesIntoDay(now, timeZone);
  const today = nightForMorning(now, timeZone);
  const tonight = nightForEvening(now, timeZone);
  const due = dueCheck(now, timeZone, (day) => sleep.entries[day]);

  // One Night is shown at a time. Until he picks one, it is the Night with
  // the check that is due, or the one that fits the time of day.
  const current = due?.day ?? (minutes >= 18 * 60 ? tonight : today);
  const [picked, setPicked] = useState<DayKey | null>(null);
  const night = picked ?? current;

  // The check that is open. Until he opens or closes one, it is the one that
  // is due, and nothing while the Sleep Log is still loading: a form opened
  // too early would start empty over answers that are already saved.
  const [chosen, setOpen] = useState<string | null | undefined>(undefined);
  const loading = sleep.status === "loading";
  const open =
    chosen !== undefined
      ? chosen
      : due && !loading && due.day === night
        ? `${due.check}|${due.day}`
        : null;

  // Once the Sleep Log has loaded, hold on to that Night and that open
  // check. Saving an answer changes which check is due, and time passing
  // does too, but neither may move him to another Night or close a card.
  // Only his own taps do that.
  useEffect(() => {
    if (loading) return;
    if (picked === null) setPicked(night);
    if (chosen === undefined) setOpen(open);
  }, [loading, picked, night, chosen, open]);

  const show = (day: DayKey | null) => {
    setPicked(day);
    setOpen(undefined);
  };

  // Where each card starts in the scroll, and the card to bring to the top
  // once it has opened and the page has settled around it.
  const cardTops = useRef<Record<string, number>>({});
  const bringUp = useRef<string | null>(null);
  const toTop = (key: string) => {
    const y = cardTops.current[key];
    if (y === undefined) return;
    scroll.current?.scrollTo({
      y: Math.max(0, y - insets.top - 12),
      animated: true,
    });
  };
  const toggle = (key: string) => {
    if (open === key) {
      setOpen(null);
      return;
    }
    setOpen(key);
    bringUp.current = key;
  };

  // "Tonight" is the Night not slept yet. "Last night" is the one just ended.
  const stillUp =
    minutes < 3 * 60 && !checkFilled(sleep.entries[today], "morning");
  const nickname =
    night === tonight && (tonight !== today || stillUp)
      ? "Tonight"
      : night === today
        ? "Last night"
        : "An earlier Night";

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
        ref={scroll}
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
            The Sleep Log could not be loaded. Anything you enter here is kept
            and sent when the connection is back.
          </Text>
        ) : null}

        {/* Which Night the three checks below belong to. */}
        <View style={[tile(26), { padding: 12, gap: 10 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <RoundButton
              icon="left"
              label="The Night before"
              size={44}
              onPress={() => show(addDays(night, -1))}
            />
            <View style={{ flex: 1, alignItems: "center" }}>
              <Text
                accessibilityRole="header"
                accessibilityLiveRegion="polite"
                style={{
                  fontFamily: font.semibold,
                  fontSize: 17,
                  color: color.text,
                  textAlign: "center",
                }}
              >
                {formatNightSpan(night)}
              </Text>
              <Text style={{ ...mutedText, fontSize: 13 }}>{nickname}</Text>
            </View>
            <RoundButton
              icon="right"
              label="The Night after"
              size={44}
              disabled={night >= tonight}
              onPress={() => show(addDays(night, 1))}
            />
          </View>
          {night !== current ? (
            <View style={{ alignItems: "center" }}>
              <TextButton title="Back to now" onPress={() => show(null)} />
            </View>
          ) : null}
        </View>

        {(loading ? [] : CARDS).map((check) => {
          const key = `${check}|${night}`;
          const entry = sleep.entries[night];
          const lastSupplements =
            before(night, (earlier) => earlier.supplements) ?? [];
          const filled =
            check === "supplements"
              ? (entry?.supplements?.length ?? 0) > 0
              : checkFilled(entry, check);
          const closed =
            check === "supplements"
              ? supplementSummary(entry, lastSupplements)
              : summary(entry, check);
          const save = (patch: Parameters<typeof sleep.save>[1]) =>
            sleep.save(night, patch);
          return (
            <View
              key={key}
              onLayout={(event) => {
                cardTops.current[key] = event.nativeEvent.layout.y;
                if (bringUp.current === key) {
                  bringUp.current = null;
                  toTop(key);
                }
              }}
              style={[tile(26), { padding: 16, gap: 16 }]}
            >
              <Pressable
                onPress={() => toggle(key)}
                accessibilityRole="button"
                accessibilityState={{ expanded: open === key }}
                accessibilityLabel={`${TITLES[check]}. ${when(check, night)}. ${closed}`}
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
                    name={
                      filled
                        ? "check"
                        : check === "supplements"
                          ? "pill"
                          : "moon"
                    }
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
                  <Text style={mutedText}>{when(check, night)}</Text>
                  {open === key ? null : (
                    <Text style={mutedText}>{closed}</Text>
                  )}
                </View>
                <Icon
                  name={open === key ? "up" : "down"}
                  size={18}
                  color={color.muted}
                />
              </Pressable>
              {open !== key ? null : check === "supplements" ? (
                <SupplementsForm
                  key={key}
                  entry={entry}
                  onSave={save}
                  lastSupplements={lastSupplements}
                  known={knownSupplements(sleep.entries, night)}
                />
              ) : check === "evening" ? (
                <EveningForm
                  key={key}
                  entry={entry}
                  onSave={save}
                  lastSupplements={lastSupplements}
                />
              ) : check === "morning" ? (
                <MorningForm
                  key={key}
                  entry={entry}
                  onSave={save}
                  lastLightsOut={before(night, (earlier) => earlier.lightsOut)}
                  wakeNow={night === today ? Math.floor(minutes) : null}
                />
              ) : (
                <AfternoonForm key={key} entry={entry} onSave={save} />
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
            const row = sleepRow(day, entry);
            const marks = [
              timed
                ? `${formatClock(entry.lightsOut!)} to ${formatClock(entry.wake!)}`
                : logged
                  ? "No times yet"
                  : "Nothing logged",
              row.hours.startsWith("about") ? `In bed ${row.inBed} hrs` : "",
              entry?.sleptThrough === false ? "Woke in the night" : "",
              row.duringNight === "None" ? "" : row.duringNight,
              entry?.wakeState === "groggy" ? "Groggy" : "",
              row.energy && `Energy ${row.energy.toLowerCase()}`,
              row.dayNote ? "Day note" : "",
            ].filter(Boolean);
            return (
              <Pressable
                key={day}
                onPress={() => {
                  show(day);
                  scroll.current?.scrollTo({ y: 0, animated: true });
                }}
                accessibilityRole="button"
                accessibilityLabel={`Open the Night of ${formatNightSpan(day)}`}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  minHeight: 52,
                  paddingVertical: 6,
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontFamily: font.medium,
                      fontSize: 15,
                      color: logged ? color.text : color.muted,
                    }}
                  >
                    {formatNightSpan(day)}
                  </Text>
                  <Text style={{ ...mutedText, fontSize: 13 }}>
                    {marks.join(" · ")}
                  </Text>
                </View>
                {timed ? (
                  <Text
                    style={{
                      fontFamily: font.semibold,
                      fontSize: 16,
                      color: accent(),
                    }}
                  >
                    {row.hours} hrs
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
