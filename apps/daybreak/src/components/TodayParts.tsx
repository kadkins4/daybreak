import {
  WEEKLY_TARGET,
  airportFor,
  formatFlightTime,
  secondsFlownAt,
  weekdayOf,
  workoutOn,
  type DayKey,
  type LogRow,
} from "@daybreak/core";
import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";

import { flightNow } from "@/lib/clock";
import { useJourneys } from "@/lib/journey";
import { usePlans } from "@/lib/plans";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { SMALL_PHONE, color, font, tile } from "@/lib/ui";

import { Icon, type IconName } from "./Icon";

/** A button to another screen, with a line on what is waiting there. */
function PlaceButton({
  icon,
  title,
  detail,
  lit,
  onPress,
}: {
  icon: IconName;
  title: string;
  detail?: string;
  /** Fills the icon chip, when something is on or due. */
  lit?: boolean;
  onPress: () => void;
}) {
  const { accent } = useSky();
  const small = useWindowDimensions().width < SMALL_PHONE;
  const chip = small ? 30 : 38;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      style={({ pressed }) => [
        tile(24),
        {
          height: 64,
          flexGrow: 1,
          flexBasis: 0,
          minWidth: 0,
          paddingHorizontal: small ? 8 : 14,
          flexDirection: "row",
          alignItems: "center",
          gap: small ? 8 : 12,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View
        style={{
          width: chip,
          height: chip,
          borderRadius: chip / 2,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: lit ? accent() : color.chip,
        }}
      >
        <Icon
          name={icon}
          size={18}
          color={lit ? color.accentInk : color.text}
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={1}
          style={{
            fontFamily: font.semibold,
            fontSize: small ? 15 : 16,
            color: color.text,
          }}
        >
          {title}
        </Text>
        {detail ? (
          <Text
            numberOfLines={1}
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
    </Pressable>
  );
}

/** What the Journey button says while a Journey is on, or just over. */
function useJourneyNote(): { title: string; detail: string } | null {
  const { active, summary } = useJourneys();
  const [, redraw] = useState(0);
  const flying = active?.status === "flying";
  useEffect(() => {
    if (!flying) return;
    const timer = setInterval(() => redraw((count) => count + 1), 5000);
    return () => clearInterval(timer);
  }, [flying]);
  if (active) {
    const left = active.plannedSeconds - secondsFlownAt(active, flightNow());
    return {
      title: !flying
        ? "Paused"
        : active.mode === "coffee_shop"
          ? "At the café"
          : "In flight",
      detail:
        left < 60
          ? "Under a minute left"
          : `${formatFlightTime(Math.ceil(left / 60))} left`,
    };
  }
  if (summary) {
    const city = airportFor(summary.landedAt ?? "")?.city;
    if (summary.mode === "coffee_shop") {
      const minutes = Math.floor(summary.flownSeconds / 60);
      return { title: "Café done", detail: `${formatFlightTime(minutes)}` };
    }
    return { title: "Landed", detail: city ? `In ${city}` : "See the summary" };
  }
  return null;
}

/** Says how a Journey is going. Shown only while one is on or just over. */
export function JourneyButton() {
  const router = useRouter();
  const note = useJourneyNote();
  if (!note) return null;
  return (
    <View style={{ flexDirection: "row" }}>
      <PlaceButton
        icon="journey"
        title={note.title}
        detail={note.detail}
        lit
        onPress={() => router.push("/journey")}
      />
    </View>
  );
}

/** Opens the Log on a day, and names the next thing to fill. */
export function LogButton({ day, rows }: { day: DayKey; rows: LogRow[] }) {
  const router = useRouter();
  const next = rows.find((row) => row.state === "next");
  const logged = rows.filter((row) => row.state === "logged").length;
  return (
    <PlaceButton
      icon="plus"
      title="Log"
      detail={
        next ? `Next: ${NEXT[next.kind] ?? next.title}` : `${logged} logged`
      }
      lit={next !== undefined}
      onPress={() => router.push(`/log?day=${day}`)}
    />
  );
}

/** Rows whose title is too long, or reads oddly, after "Next:". */
const NEXT: Partial<Record<LogRow["kind"], string>> = {
  sleep: "Last night",
  energy: "Energy",
  caffeine: "Caffeine",
  dayNote: "Your day",
};

/** Opens the week's Workouts, or the one being done. */
export function WorkoutButton() {
  const router = useRouter();
  const { today } = useSky();
  const { days } = useSleep();
  const { workouts } = usePlans();
  const moves = (days[today]?.moves ?? []).filter(
    (move) => move.kind === "workout"
  );
  const going = moves.find((move) => move.session?.open);
  const planned = workoutOn(workouts.rows, weekdayOf(today));
  const detail = going
    ? `${going.name}, carry on`
    : moves.length > 0
      ? `${moves[0].name}, done`
      : planned
        ? `Today: ${planned.name}`
        : workouts.rows.length > 0
          ? "Rest day"
          : "Plan your week";
  return (
    <PlaceButton
      icon="dumbbell"
      title="Workouts"
      detail={detail}
      lit={going !== undefined}
      onPress={() =>
        router.push(
          going
            ? `/workouts/session?day=${today}&id=${going.session!.id}`
            : "/workouts"
        )
      }
    />
  );
}

/** Opens the Weekly Check-in. Shown only while one is due. */
export function CheckInButton() {
  const router = useRouter();
  return (
    <PlaceButton
      icon="target"
      title="Weekly check-in"
      detail="Did I keep my promises?"
      lit
      onPress={() => router.push("/week")}
    />
  );
}

/**
 * The Weekly Target as dots beside the Sun Dial, two on each side, filling
 * as sessions are done. Its words are only for a screen reader.
 */
export function WeekDots({
  size,
  sessions,
  children,
}: {
  /** The dial's size. The dots follow its curve. */
  size: number;
  sessions: number;
  children: ReactNode;
}) {
  const { accent, glow } = useSky();
  const side = 26;
  const dot = 13;
  const middle = size / 2;
  const radius = middle + 12;
  const dots = Array.from({ length: WEEKLY_TARGET }, (_, index) => {
    const left = index < WEEKLY_TARGET / 2;
    const half = WEEKLY_TARGET / 2;
    const angle = (((index % half) - (half - 1) / 2) * 13 * Math.PI) / 180;
    return {
      x: side + middle + (left ? -1 : 1) * radius * Math.cos(angle),
      y: middle + radius * Math.sin(angle),
      full: index < sessions,
    };
  });
  return (
    <View
      style={{ width: size + side * 2, height: size, alignItems: "center" }}
    >
      {children}
      <View
        accessible
        role="img"
        aria-label={`${sessions} of ${WEEKLY_TARGET} sessions this week`}
        pointerEvents="none"
        style={{ position: "absolute", top: 0, right: 0, bottom: 0, left: 0 }}
      >
        {dots.map(({ x, y, full }, index) => (
          <View
            key={index}
            style={{
              position: "absolute",
              left: x - dot / 2,
              top: y - dot / 2,
              width: dot,
              height: dot,
              borderRadius: dot / 2,
              backgroundColor: full ? accent() : color.pip,
              boxShadow: full ? `0 0 12px ${glow(0.6)}` : undefined,
            }}
          />
        ))}
      </View>
    </View>
  );
}
