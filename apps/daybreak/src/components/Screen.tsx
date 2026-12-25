import { useRouter, type Href } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { color, font } from "@/lib/ui";

import { Glow } from "./Glow";
import { RoundButton } from "./RoundButton";
import { mutedText } from "./SleepParts";

/** One scrolling column with a way back, a title and a line under it. */
export function Screen({
  title,
  detail,
  back = "/",
  right,
  children,
}: {
  title: string;
  detail?: string;
  /** Where Back goes when the screen was opened from an address. */
  back?: Href;
  right?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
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
              router.canGoBack() ? router.back() : router.replace(back)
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
              {title}
            </Text>
            {detail ? <Text style={mutedText}>{detail}</Text> : null}
          </View>
          {right}
        </View>
        {children}
      </ScrollView>
    </View>
  );
}
