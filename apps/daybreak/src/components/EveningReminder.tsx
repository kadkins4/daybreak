import { Text, View } from "react-native";

import { Choice, TextButton, mutedText } from "@/components/SleepParts";
import { useReminder, type Reminder } from "@/lib/reminder";
import { color, font, tile } from "@/lib/ui";

const TIMES = [19, 20, 21, 22].map((hour) => ({
  value: hour * 60,
  title: `${hour - 12} PM`,
}));

const EXPLAIN: Record<Exclude<Reminder["state"], "hidden">, string> = {
  homeScreen:
    "This works once Daybreak is on the Home Screen. In Safari, tap Share, " +
    "then Add to Home Screen. If it is there already, remove it and add it " +
    "again.",
  blocked:
    "Notifications are blocked for Daybreak. Allow them in this device's " +
    "settings, then open Daybreak again.",
  off: "One notification in the evening, only if the Log is empty that day.",
  on: "Comes only if the Log is empty that day.",
};

/** Turning the Evening Reminder on and off for this screen. */
export function EveningReminder() {
  const reminder = useReminder();
  const { state, busy } = reminder;
  if (state === "hidden") return null;
  return (
    <View style={[tile(26), { padding: 16, gap: 12 }]}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text
            style={{
              fontFamily: font.semibold,
              fontSize: 16,
              color: color.text,
            }}
          >
            Evening Reminder
          </Text>
          <Text style={mutedText}>{EXPLAIN[state]}</Text>
        </View>
        {state === "off" || state === "on" ? (
          <TextButton
            title={state === "on" ? "Turn off" : "Turn on"}
            spoken={`Turn ${state === "on" ? "off" : "on"} the Evening Reminder`}
            disabled={busy}
            onPress={() =>
              void (state === "on" ? reminder.turnOff() : reminder.turnOn())
            }
          />
        ) : null}
      </View>
      {state === "on" ? (
        <Choice
          label="Reminder time"
          options={TIMES}
          value={reminder.minutes}
          onChange={(minutes) => {
            if (minutes !== null) void reminder.setMinutes(minutes);
          }}
        />
      ) : null}
      {reminder.problem ? (
        <Text
          accessibilityRole="alert"
          style={{ ...mutedText, color: "#ffb3a1" }}
        >
          {reminder.problem}
        </Text>
      ) : null}
    </View>
  );
}
