import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";

import { useSky } from "@/lib/sky";
import { color, font } from "@/lib/ui";

import { Icon, type IconName } from "./Icon";

/** A row in a tile: an icon, a title, a line under it, and a way in. */
export function ListRow({
  icon,
  lead,
  title,
  detail,
  note,
  lit,
  quiet,
  end = "right",
  open,
  onPress,
}: {
  icon: IconName;
  /** A short word before the icon, such as a weekday. */
  lead?: string;
  title: string;
  detail?: string;
  /** A few words at the right. */
  note?: ReactNode;
  lit?: boolean;
  quiet?: boolean;
  end?: IconName;
  /** Set for a row that opens where it stands. */
  open?: boolean;
  onPress: () => void;
}) {
  const { accent } = useSky();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={open === undefined ? undefined : { expanded: open }}
      accessibilityLabel={[
        lead,
        title,
        detail,
        typeof note === "string" ? note : null,
      ]
        .filter(Boolean)
        .join(", ")}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        minHeight: 52,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {lead ? (
        <Text
          style={{
            width: 34,
            fontFamily: font.semibold,
            fontSize: 14,
            color: lit ? accent() : color.muted,
          }}
        >
          {lead}
        </Text>
      ) : null}
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 18,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: lit ? accent() : color.chip,
        }}
      >
        <Icon
          name={icon}
          size={17}
          color={lit ? color.accentInk : quiet ? color.muted : color.text}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={1}
          style={{
            fontFamily: quiet ? font.regular : font.semibold,
            fontSize: 15,
            color: quiet ? color.muted : color.text,
          }}
        >
          {title}
        </Text>
        {detail ? (
          <Text
            style={{
              fontFamily: font.regular,
              fontSize: 12,
              color: color.muted,
            }}
          >
            {detail}
          </Text>
        ) : null}
      </View>
      {typeof note === "string" ? (
        <Text
          style={{ fontFamily: font.regular, fontSize: 13, color: color.muted }}
        >
          {note}
        </Text>
      ) : (
        note
      )}
      <Icon name={end} size={16} color={color.muted} />
    </Pressable>
  );
}
