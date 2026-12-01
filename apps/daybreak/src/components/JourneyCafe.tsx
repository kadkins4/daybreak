import { airportFor, formatCountdown, secondsFlownAt } from "@daybreak/core";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CafeScene } from "@/components/CafeScene";
import { RoundButton } from "@/components/RoundButton";
import type { CafeLayers } from "@/lib/cafeSound";
import { flightNow } from "@/lib/clock";
import { useJourneys, type Journey } from "@/lib/journey";
import { color, font, label, tile, web } from "@/lib/ui";

// The room keeps its own colors, so its buttons do too.
const LAVENDER = "#a9b8ff";
const INK = "#1b1630";

const LAYERS: { name: keyof CafeLayers; title: string; spoken: string }[] = [
  { name: "rain", title: "Rain", spoken: "Rain" },
  { name: "fire", title: "Fire", spoken: "Fireplace" },
  { name: "music", title: "Music", spoken: "Quiet music" },
  { name: "street", title: "Street", spoken: "Street noise with the door" },
];

function StripButton({
  name,
  filled,
  onPress,
}: {
  name: string;
  filled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => ({
        flex: 1,
        height: 44,
        borderRadius: 22,
        paddingHorizontal: 10,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: filled ? LAVENDER : color.chip,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <Text
        numberOfLines={1}
        style={{
          fontFamily: font.semibold,
          fontSize: 15,
          color: filled ? INK : color.text,
        }}
      >
        {name}
      </Text>
    </Pressable>
  );
}

/** A stay at the coffee shop, sitting or paused: the room and the strip. */
export function JourneyCafe({
  journey,
  onMinimize,
}: {
  journey: Journey;
  onMinimize: () => void;
}) {
  const insets = useSafeAreaInsets();
  const {
    pause,
    resume,
    endEarly,
    soundOn,
    toggleSound,
    cafeLayers,
    toggleCafeLayer,
    waiting,
  } = useJourneys();
  const [leaving, setLeaving] = useState(false);
  const [stripHeight, setStripHeight] = useState(220);
  const [, redraw] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => redraw((count) => count + 1), 250);
    return () => clearInterval(timer);
  }, []);

  const paused = journey.status === "paused";
  const seconds = secondsFlownAt(journey, flightNow());
  const left = journey.plannedSeconds - seconds;
  const city = airportFor(journey.origin)?.city;
  const bottom = insets.bottom + 16;

  return (
    <View style={{ flex: 1, backgroundColor: INK }}>
      <CafeScene
        rain={cafeLayers.rain}
        fire={cafeLayers.fire}
        paused={paused}
        floor={bottom + stripHeight + 14}
      />

      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: insets.top + 12,
          left: insets.left + 12,
          right: insets.right + 12,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
        }}
      >
        <RoundButton
          icon="down"
          label="Minimize. The time keeps running"
          onPress={onMinimize}
        />
        <Text
          numberOfLines={1}
          style={[label, { flex: 1, fontSize: 11, color: "#d9d2ff" }]}
        >
          {city ? `A café in ${city}` : "The coffee shop"}
        </Text>
        <RoundButton
          icon={soundOn ? "sound" : "mute"}
          label={soundOn ? "Sound is on. Mute" : "Sound is off. Turn on"}
          onPress={toggleSound}
        />
      </View>

      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: insets.left + 12,
          right: insets.right + 12,
          bottom,
          alignItems: "center",
        }}
      >
        <View
          onLayout={(event) => setStripHeight(event.nativeEvent.layout.height)}
          style={[
            tile(26),
            {
              width: "100%",
              maxWidth: 520,
              padding: 16,
              gap: 12,
              backgroundColor: "rgba(27,22,48,0.82)",
            },
          ]}
        >
          <View style={{ alignItems: "center" }}>
            <Text style={[label, { fontSize: 11 }]}>
              {paused ? "Paused" : "Time left"}
            </Text>
            <Text
              accessibilityRole="timer"
              style={[
                { fontFamily: font.semibold, fontSize: 40, color: color.text },
                web({ fontVariantNumeric: "tabular-nums" }),
              ]}
            >
              {formatCountdown(left)}
            </Text>
          </View>

          <View
            accessibilityRole="progressbar"
            accessibilityValue={{
              min: 0,
              max: 100,
              now: Math.round((seconds / journey.plannedSeconds) * 100),
            }}
            style={{
              height: 4,
              borderRadius: 2,
              backgroundColor: color.pip,
              overflow: "hidden",
            }}
          >
            <View
              style={{
                width: `${(seconds / journey.plannedSeconds) * 100}%`,
                height: 4,
                borderRadius: 2,
                backgroundColor: LAVENDER,
              }}
            />
          </View>

          {journey.focus && !leaving ? (
            <Text
              numberOfLines={2}
              style={{
                fontFamily: font.medium,
                fontSize: 15,
                color: color.text,
                textAlign: "center",
              }}
            >
              {journey.focus}
            </Text>
          ) : null}

          {waiting > 0 && !leaving ? (
            <Text
              accessibilityLiveRegion="polite"
              style={{
                fontFamily: font.regular,
                fontSize: 13,
                color: color.muted,
                textAlign: "center",
              }}
            >
              Offline. This session is kept and sent when you reconnect.
            </Text>
          ) : null}

          {leaving ? (
            <>
              <Text
                style={{
                  fontFamily: font.regular,
                  fontSize: 14,
                  lineHeight: 20,
                  color: color.text,
                  textAlign: "center",
                }}
              >
                Leave now and your {Math.floor(seconds / 60)} focus minutes are
                kept.
              </Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <StripButton
                  name={paused ? "Go back" : "Stay"}
                  filled
                  onPress={() => setLeaving(false)}
                />
                <StripButton name="Leave now" onPress={endEarly} />
              </View>
            </>
          ) : (
            <>
              <View
                accessibilityLabel="Sounds"
                style={{ flexDirection: "row", gap: 6 }}
              >
                {LAYERS.map(({ name, title, spoken }) => {
                  const on = cafeLayers[name];
                  return (
                    <Pressable
                      key={name}
                      onPress={() => toggleCafeLayer(name)}
                      accessibilityRole="switch"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={spoken}
                      style={({ pressed }) => ({
                        flex: 1,
                        height: 34,
                        borderRadius: 17,
                        alignItems: "center",
                        justifyContent: "center",
                        borderWidth: 1,
                        borderColor: on ? LAVENDER : color.border,
                        backgroundColor: on
                          ? "rgba(169,184,255,0.18)"
                          : "transparent",
                        opacity: pressed ? 0.7 : 1,
                      })}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: font.medium,
                          fontSize: 13,
                          color: on ? color.text : color.muted,
                        }}
                      >
                        {title}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {paused ? (
                  <StripButton name="Resume" filled onPress={resume} />
                ) : (
                  <StripButton name="Pause" onPress={pause} />
                )}
                <StripButton name="Leave" onPress={() => setLeaving(true)} />
              </View>
            </>
          )}
        </View>
      </View>
    </View>
  );
}
