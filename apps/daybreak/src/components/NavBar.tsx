import { usePathname, useRouter } from "expo-router";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useJourneys } from "@/lib/journey";
import { useSky } from "@/lib/sky";
import { color, font, noSelect, tile } from "@/lib/ui";

import { Icon, type IconName } from "./Icon";

/** From this width Daybreak uses its wide layout. */
const WIDE = 1000;
const RAIL = 76;
const BAR = 62;
const EDGE = 12;

/** True on a laptop, the Device, and a tablet held sideways. */
export const useWide = () => useWindowDimensions().width >= WIDE;

/** The space a screen leaves for the bar, so nothing ends up under it. */
export function useNavSpace(): { left: number; bottom: number } {
  const insets = useSafeAreaInsets();
  return useWide()
    ? { left: EDGE + RAIL + insets.left, bottom: insets.bottom }
    : { left: 0, bottom: BAR + EDGE + insets.bottom };
}

const PLACES: {
  href: "/" | "/log" | "/workouts" | "/journey" | "/health";
  title: string;
  icon: IconName;
  /** Where else this place is the one you are in. */
  also?: RegExp;
}[] = [
  { href: "/", title: "Today", icon: "sunrise" },
  { href: "/log", title: "Log", icon: "note", also: /^\/sleep/ },
  {
    href: "/workouts",
    title: "Workouts",
    icon: "dumbbell",
    also: /^\/workouts/,
  },
  { href: "/journey", title: "Journey", icon: "journey" },
  {
    href: "/health",
    title: "Health",
    icon: "heart",
    also: /^\/(week|year|doctor)$/,
  },
];

/**
 * The way between Daybreak's places: a bar at the foot of a phone, and a
 * rail down the left of a wide screen. Journey fills the screen, so it has
 * only its own way back.
 */
export function NavBar() {
  const router = useRouter();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const { accent } = useSky();
  const { active } = useJourneys();

  const go = (href: (typeof PLACES)[number]["href"]) => {
    if (href === path) return;
    // Back from Journey returns to where it was opened. The other places
    // take each other's spot, so Back never walks through all of them.
    if (href === "/journey" || path === "/") router.push(href);
    else router.dismissTo(href);
  };

  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        zIndex: 5,
        ...(wide
          ? {
              top: 0,
              bottom: 0,
              left: EDGE + insets.left,
              justifyContent: "center",
            }
          : {
              left: EDGE + insets.left,
              right: EDGE + insets.right,
              bottom: EDGE + insets.bottom,
              alignItems: "center",
            }),
      }}
    >
      <View
        role="navigation"
        aria-label="Places"
        style={[
          tile(26),
          { backgroundColor: "rgba(26,23,21,0.96)" },
          wide
            ? { width: RAIL, paddingVertical: 8, gap: 4 }
            : {
                width: "100%",
                maxWidth: 480,
                height: BAR,
                paddingHorizontal: 4,
                flexDirection: "row",
              },
        ]}
      >
        {PLACES.map(({ href, title, icon, also }) => {
          const here = path === href || Boolean(also?.test(path));
          const on = href === "/journey" && active !== null;
          return (
            <Pressable
              key={href}
              onPress={() => go(href)}
              accessibilityRole="link"
              accessibilityLabel={on ? `${title}, one is on` : title}
              aria-current={here ? "page" : undefined}
              style={({ pressed }) => [
                {
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 4,
                  opacity: pressed ? 0.6 : 1,
                },
                wide ? { height: 64 } : { flex: 1, minWidth: 0 },
                noSelect,
              ]}
            >
              <Icon
                name={icon}
                size={21}
                color={here || on ? accent() : color.muted}
              />
              <Text
                numberOfLines={1}
                style={[
                  {
                    fontFamily: here ? font.semibold : font.medium,
                    fontSize: 11,
                    color: here ? color.text : color.muted,
                  },
                  noSelect,
                ]}
              >
                {title}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
