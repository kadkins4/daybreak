import { useRouter, type Href } from "expo-router";
import type { ReactNode } from "react";
import { ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { color, font } from "@/lib/ui";

import { Glow } from "./Glow";
import { NavBar, useNavSpace, useWide } from "./NavBar";
import { RoundButton } from "./RoundButton";
import { mutedText } from "./SleepParts";

/**
 * A title with a way back, over one scrolling column. A screen with more to
 * show gives an `aside`, which sits under the column on a phone and beside
 * it on a wide screen.
 */
export function Screen({
  title,
  detail,
  back = "/",
  right,
  aside,
  children,
}: {
  title: string;
  detail?: string;
  /** Where Back goes when the screen was opened from an address. */
  back?: Href;
  right?: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const nav = useNavSpace();
  const wide = useWide();
  const split = wide && Boolean(aside);
  // The same on both sides, so the column stays in the middle.
  const side = 20 + nav.left;
  return (
    <View style={{ flex: 1 }}>
      <Glow />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: split ? 1040 + side * 2 : 520 + side * 2,
          alignSelf: "center",
          paddingHorizontal: side,
          paddingTop: 20 + insets.top,
          paddingBottom: 40 + nav.bottom,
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
        {split ? (
          <View
            style={{ flexDirection: "row", alignItems: "flex-start", gap: 20 }}
          >
            <View style={{ flex: 1, minWidth: 0, gap: 14 }}>{children}</View>
            <View style={{ flex: 1, minWidth: 0, gap: 14 }}>{aside}</View>
          </View>
        ) : (
          <>
            {children}
            {aside}
          </>
        )}
      </ScrollView>
      <NavBar />
    </View>
  );
}
