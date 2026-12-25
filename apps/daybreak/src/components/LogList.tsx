import { formatClock, type LogRow, type LogRowKind } from "@daybreak/core";
import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { useSky } from "@/lib/sky";
import { color, font, tile } from "@/lib/ui";

import { Icon, type IconName } from "./Icon";

export const LOG_ICONS: Record<LogRowKind, IconName> = {
  sleep: "moon",
  weight: "scale",
  supplements: "pill",
  breakfast: "food",
  lunch: "food",
  dinner: "food",
  walk: "walk",
  workout: "dumbbell",
  energy: "energy",
  nap: "nap",
  caffeine: "cup",
  drinks: "glass",
  windDown: "screenOff",
  dayNote: "note",
};

/** The day from waking to bed. A tap opens a row where it stands. */
export function LogList({
  rows,
  open,
  onPress,
  children,
}: {
  rows: LogRow[];
  /** The id of the open row. */
  open?: string | null;
  onPress: (row: LogRow) => void;
  /** What an open row shows under it. */
  children?: (row: LogRow) => ReactNode;
}) {
  const { accent } = useSky();
  return (
    <View style={[tile(26), { paddingVertical: 6, paddingHorizontal: 10 }]}>
      {rows.map((row, index) => {
        const logged = row.state === "logged";
        const next = row.state === "next";
        const isOpen = open === row.id;
        const value = row.value ?? (row.state === "later" ? "" : "Add");
        const time = row.minutes === null ? "" : formatClock(row.minutes, true);
        return (
          <View
            key={row.id}
            style={{
              borderTopWidth: index === 0 ? 0 : 1,
              borderTopColor: "rgba(255,255,255,0.07)",
            }}
          >
            <Pressable
              onPress={() => onPress(row)}
              accessibilityRole="button"
              accessibilityState={children ? { expanded: isOpen } : undefined}
              accessibilityLabel={[
                row.title,
                time && `at ${time}`,
                row.value ?? "not logged",
                next && "next",
              ]
                .filter(Boolean)
                .join(", ")}
              style={({ pressed }) => ({
                flexDirection: "row",
                alignItems: "center",
                gap: 12,
                minHeight: 50,
                paddingHorizontal: 6,
                paddingVertical: 6,
                opacity: pressed ? 0.6 : 1,
              })}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: 1,
                  borderColor: next ? accent() : "transparent",
                  backgroundColor: logged ? accent(0.2) : color.chip,
                }}
              >
                <Icon
                  name={LOG_ICONS[row.kind]}
                  size={17}
                  color={logged || next ? accent() : color.muted}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  numberOfLines={1}
                  style={{
                    fontFamily: logged || next ? font.semibold : font.regular,
                    fontSize: 15,
                    color: logged || next ? color.text : color.muted,
                  }}
                >
                  {row.title}
                </Text>
                {time && row.value !== time ? (
                  <Text
                    style={{
                      fontFamily: font.regular,
                      fontSize: 12,
                      color: color.muted,
                    }}
                  >
                    {time}
                  </Text>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                style={{
                  maxWidth: "50%",
                  fontFamily: next ? font.semibold : font.regular,
                  fontSize: 14,
                  color: next ? accent() : logged ? color.text : color.muted,
                }}
              >
                {value}
              </Text>
            </Pressable>
            {isOpen && children ? (
              <View
                style={{
                  paddingHorizontal: 6,
                  paddingTop: 6,
                  paddingBottom: 16,
                }}
              >
                {children(row)}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}
