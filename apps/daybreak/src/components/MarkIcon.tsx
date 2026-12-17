import type { NightMark } from "@daybreak/core";
import { Text } from "react-native";
import Svg, { Path } from "react-native-svg";

import { color } from "@/lib/ui";

/** Line drawings for each mark, in the style of the other Daybreak icons. */
const PATHS: Record<NightMark, string> = {
  sleptThrough: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  woke: "M2.5 12S6 6 12 6s9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6zM12 9.5a2.5 2.5 0 1 0 .01 0",
  noClearReason:
    "M12 3a9 9 0 1 0 .01 0M9.5 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.9-.9 1.5v.7M12 17h.01",
  paralysis: "M6 11h12v9.5H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 14.5v2.5",
  dream:
    "M8.5 15.5h8.5a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.4 1.2A2.9 2.9 0 0 0 8.5 15.5zM6 19.5a1 1 0 1 0 .01 0",
  wideAwake:
    "M12 8a4 4 0 1 0 .01 0M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  groggy:
    "M12 3a9 9 0 1 0 .01 0M7.5 10h2.5M14 10h2.5M12 13a1.8 2.2 0 1 0 .01 0",
  "energy-low": "M3 8h15v8H3zM21 10.5v3M6.5 10.5v3",
  "energy-usual": "M3 8h15v8H3zM21 10.5v3M6.5 10.5v3M10.5 10.5v3",
  "energy-high": "M3 8h15v8H3zM21 10.5v3M6.5 10.5v3M10.5 10.5v3M14.5 10.5v3",
  nap: "M4 7h5l-5 6h5M13 12h4l-4 5h4M17 3.5h3l-3 4h3",
  alcohol: "M7 3.5h10l-1 6a4 4 0 0 1-8 0zM12 13.5v6.5M8.5 20h7",
  windDown: "M7.5 3.5h9v17h-9zM3.5 3.5l17 17",
  dayNote: "M5 3.5h10l4 4v13H5zM15 3.5v4h4M8.5 12h7M8.5 16h4.5",
};

/** The emoji for each mark, the first set Kenny used. */
export const MARK_EMOJI: Record<NightMark, string> = {
  sleptThrough: "🌙",
  woke: "👀",
  noClearReason: "❓",
  paralysis: "🔒",
  dream: "🌀",
  wideAwake: "☀️",
  groggy: "🥱",
  "energy-low": "🪫",
  "energy-usual": "🔋",
  "energy-high": "⚡",
  nap: "💤",
  alcohol: "🍺",
  windDown: "📵",
  dayNote: "📝",
};

/** Good marks read green, marks worth a second look read amber. */
const GOOD = "#a8d8a0";
const WATCH = "#f2b880";
const TONE: Partial<Record<NightMark, string>> = {
  sleptThrough: GOOD,
  wideAwake: GOOD,
  "energy-high": GOOD,
  windDown: GOOD,
  woke: WATCH,
  noClearReason: WATCH,
  paralysis: WATCH,
  groggy: WATCH,
  "energy-low": WATCH,
};

export type MarkStyle = "line" | "emoji";

// SCREENSHOT-ONLY: pick the look from the address. Removed before merging.
export const PARAMS = new URLSearchParams(
  (globalThis as { location?: { search: string } }).location?.search ?? ""
);
export const MARK_STYLE = (PARAMS.get("icons") ?? "line") as MarkStyle;

export function MarkIcon({
  mark,
  size = 18,
  variant = MARK_STYLE,
}: {
  mark: NightMark;
  size?: number;
  variant?: MarkStyle;
}) {
  if (variant === "emoji") {
    return (
      <Text aria-hidden style={{ fontSize: size - 2, lineHeight: size + 2 }}>
        {MARK_EMOJI[mark]}
      </Text>
    );
  }
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={TONE[mark] ?? color.text}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <Path d={PATHS[mark]} />
    </Svg>
  );
}
