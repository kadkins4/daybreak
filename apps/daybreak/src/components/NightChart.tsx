import {
  NIGHT_MARKS,
  addDays,
  formatNightSpan,
  nightBar,
  nightLogged,
  nightMarks,
  sleepLine,
  sleepRow,
  type DayKey,
  type NightMark,
  type SleepEntry,
} from "@daybreak/core";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";

import { color, font } from "@/lib/ui";

import { MarkIcon, PARAMS } from "./MarkIcon";
import { mutedText } from "./SleepParts";

type Spacing = "plain" | "bubble" | "border";
const SPACING = (PARAMS.get("space") ?? "plain") as Spacing;

type Fit = "wrap" | "shrink" | "compact" | "snake";
const FIT = (PARAMS.get("fit") ?? "wrap") as Fit;

/** One mark in a Night's row, with room around it. */
function Mark({ mark, box = 28 }: { mark: NightMark; box?: number }) {
  const icon = (
    <MarkIcon
      mark={mark}
      size={SPACING === "plain" ? 18 : Math.round(box * 0.58)}
    />
  );
  if (SPACING === "plain") return icon;
  return (
    <View
      style={{
        width: box,
        height: box,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: SPACING === "bubble" ? box / 2 : Math.round(box * 0.28),
        ...(SPACING === "bubble"
          ? { backgroundColor: color.chip }
          : { borderWidth: 1, borderColor: color.border }),
      }}
    >
      {icon}
    </View>
  );
}

/** A Night's marks, laid out to fit the width they have. */
function MarkRow({ marks }: { marks: NightMark[] }) {
  const [width, setWidth] = useState(0);
  const plain = SPACING === "plain";
  const fit = plain ? "wrap" : FIT;
  let box = 28;
  let gap = plain ? 12 : 6;
  if (fit === "compact") {
    box = 22;
    gap = 4;
  }
  if (fit === "shrink" && width && marks.length) {
    // Full size until they stop fitting, then smaller, down to 20.
    gap = 4;
    box = Math.max(
      20,
      Math.min(
        28,
        Math.floor((width - gap * (marks.length - 1)) / marks.length)
      )
    );
  }
  const lines: NightMark[][] = [];
  if (fit === "snake" && width) {
    const perLine = Math.max(1, Math.floor((width + gap) / (box + gap)));
    for (let at = 0; at < marks.length; at += perLine) {
      lines.push(marks.slice(at, at + perLine));
    }
  } else {
    lines.push(marks);
  }
  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{ gap, minHeight: 20 }}
    >
      {lines.map((line, index) => (
        <View
          key={index}
          style={{
            // A snake runs back from the right on every second line.
            flexDirection: index % 2 ? "row-reverse" : "row",
            flexWrap: fit === "wrap" ? "wrap" : "nowrap",
            alignItems: "center",
            gap,
          }}
        >
          {line.map((mark) => (
            <Mark key={mark} mark={mark} box={box} />
          ))}
        </View>
      ))}
    </View>
  );
}

const MARK_NAMES = Object.fromEntries(NIGHT_MARKS) as Record<NightMark, string>;

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Sat" and "11/28": the evening the Night starts. */
function evening(night: DayKey) {
  const day = addDays(night, -1);
  const [year, month, date] = day.split("-").map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, date)).getUTCDay();
  return { weekday: DAY_NAMES[weekday], date: `${month}/${date}` };
}

const DATE_WIDTH = 44;
const HOURS_WIDTH = 46;
const BAR_HEIGHT = 12;
/** Ticks on the chart: 8 pm, midnight, 4 am, 8 am, noon. */
const TICKS = ["8p", "12a", "4a", "8a", "12p"];

/** The Nights as a chart: a bar from lights out to wake, and icons. */
export function NightChart({
  nights,
  entries,
  accent,
  onOpen,
}: {
  nights: DayKey[];
  entries: Record<DayKey, SleepEntry>;
  accent: string;
  onOpen: (night: DayKey) => void;
}) {
  const [keyOpen, setKeyOpen] = useState(false);
  const used = new Set(nights.flatMap((night) => nightMarks(entries[night])));

  return (
    <View style={{ gap: SPACING === "plain" ? 6 : 4 }}>
      <View
        aria-hidden
        style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}
      >
        <View style={{ width: DATE_WIDTH }} />
        <View
          style={{
            flex: 1,
            flexDirection: "row",
            justifyContent: "space-between",
          }}
        >
          {TICKS.map((tick) => (
            <Text key={tick} style={{ ...mutedText, fontSize: 11 }}>
              {tick}
            </Text>
          ))}
        </View>
        <View style={{ width: HOURS_WIDTH }} />
      </View>

      {nights.map((night) => {
        const entry = entries[night];
        const logged = nightLogged(entry);
        const bar = nightBar(entry);
        const row = sleepRow(night, entry);
        const marks = nightMarks(entry);
        const { weekday, date } = evening(night);
        const estimated = row.hours.startsWith("about");
        const spoken = [
          formatNightSpan(night),
          sleepLine(entry) ?? (logged ? "No times yet" : "Nothing logged"),
          ...marks.map((mark) => MARK_NAMES[mark]),
        ].join(". ");
        return (
          <Pressable
            key={night}
            onPress={() => onOpen(night)}
            accessibilityRole="button"
            accessibilityLabel={`Open the Night of ${spoken}`}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 10,
              minHeight: 52,
              paddingVertical: 8,
              opacity: pressed ? 0.6 : logged ? 1 : 0.45,
            })}
          >
            <View style={{ width: DATE_WIDTH }}>
              <Text
                style={{
                  fontFamily: font.medium,
                  fontSize: 13,
                  color: color.muted,
                }}
              >
                {weekday}
              </Text>
              <Text
                style={{
                  fontFamily: font.semibold,
                  fontSize: 15,
                  color: color.text,
                }}
              >
                {date}
              </Text>
            </View>

            <View style={{ flex: 1, gap: 6 }}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
              >
                <View
                  style={{
                    flex: 1,
                    height: BAR_HEIGHT,
                    borderRadius: BAR_HEIGHT / 2,
                    backgroundColor: "rgba(255,255,255,0.06)",
                    overflow: "hidden",
                  }}
                >
                  {/* Midnight and 8 am, faint, to read the times against. */}
                  {[0.25, 0.75].map((at) => (
                    <View
                      key={at}
                      style={{
                        position: "absolute",
                        left: `${at * 100}%`,
                        top: 0,
                        bottom: 0,
                        width: 1,
                        backgroundColor: "rgba(255,255,255,0.12)",
                      }}
                    />
                  ))}
                  {bar ? (
                    <View
                      style={{
                        position: "absolute",
                        left: `${bar.start * 100}%`,
                        width: `${Math.max(bar.end - bar.start, 0.02) * 100}%`,
                        top: 0,
                        bottom: 0,
                        borderRadius: BAR_HEIGHT / 2,
                        backgroundColor: accent,
                        // A Night with time awake is not solid sleep.
                        opacity: estimated ? 0.6 : 1,
                      }}
                    />
                  ) : null}
                </View>
                <Text
                  style={{
                    width: HOURS_WIDTH,
                    textAlign: "right",
                    fontFamily: font.semibold,
                    fontSize: 16,
                    color: bar ? accent : color.muted,
                  }}
                >
                  {bar
                    ? estimated
                      ? `~${row.hours.replace("about ", "")}`
                      : row.hours
                    : "–"}
                </Text>
              </View>
              <MarkRow marks={marks} />
            </View>
          </Pressable>
        );
      })}

      {used.size ? (
        <View style={{ marginTop: 8, gap: 8 }}>
          <Pressable
            onPress={() => setKeyOpen((open) => !open)}
            accessibilityRole="button"
            accessibilityState={{ expanded: keyOpen }}
            style={{ alignSelf: "flex-start", minHeight: 32 }}
          >
            <Text style={{ ...mutedText, fontSize: 13 }}>
              {keyOpen ? "Hide the key" : "What the icons mean"}
            </Text>
          </Pressable>
          {keyOpen ? (
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                columnGap: 14,
                rowGap: 8,
              }}
            >
              {NIGHT_MARKS.filter(([mark]) => used.has(mark)).map(
                ([mark, name]) => (
                  <View
                    key={mark}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <MarkIcon mark={mark} size={16} />
                    <Text style={{ ...mutedText, fontSize: 13 }}>{name}</Text>
                  </View>
                )
              )}
              <Text style={{ ...mutedText, fontSize: 13 }}>
                ~ means asleep about, after time awake
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
