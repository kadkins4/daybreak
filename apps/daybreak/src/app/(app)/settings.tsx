import { useRouter } from "expo-router";
import { Pressable, Text, View } from "react-native";

import { EveningReminder } from "@/components/EveningReminder";
import { ListRow } from "@/components/ListRow";
import { Screen } from "@/components/Screen";
import { SignOutButton } from "@/components/SignOutButton";
import { Choice, Field, TextButton, mutedText } from "@/components/SleepParts";
import { useDaybreakData } from "@/lib/daybreak-data";
import { useSession } from "@/lib/session";
import { useSettings } from "@/lib/settings";
import { useSky } from "@/lib/sky";
import { usePageTitle } from "@/lib/title";
import { color, font, label, tile } from "@/lib/ui";

const CLOCKS = [
  { value: 12, title: "9:15 PM" },
  { value: 24, title: "2115" },
] as const;
const UNITS = [
  { value: "F", title: "°F" },
  { value: "C", title: "°C" },
] as const;

/** Settings: how this screen shows things, the reminder and the account. */
export default function Settings() {
  usePageTitle("Settings · Daybreak");
  const router = useRouter();
  const settings = useSettings();
  const { habits } = useDaybreakData();
  const { weather, weatherIsFallback, locate } = useSky();
  const { session } = useSession();

  return (
    <Screen title="Settings">
      <View style={[tile(26), { paddingVertical: 6, paddingHorizontal: 14 }]}>
        <ListRow
          icon="list"
          title="Habits"
          detail={`${habits.length} on Today. Add, change or put in order`}
          onPress={() => router.push("/habits")}
        />
      </View>

      <View style={[tile(26), { padding: 16, gap: 16 }]}>
        <Text style={label}>On this screen</Text>
        <Field name="Times">
          <Choice
            label="Times"
            options={CLOCKS}
            value={settings.clock}
            // Tapping the chosen one again keeps it.
            onChange={(clock) => clock && settings.change({ clock })}
          />
        </Field>
        <Field name="Temperature">
          <Choice
            label="Temperature"
            options={UNITS}
            value={settings.temperature}
            onChange={(temperature) =>
              temperature && settings.change({ temperature })
            }
          />
        </Field>
        <Field name="Weather">
          <Text
            style={{
              fontFamily: font.regular,
              fontSize: 16,
              color: color.text,
            }}
          >
            {weather ? weather.place : "Not loaded yet"}
          </Text>
          {weather && weatherIsFallback ? (
            <Pressable
              onPress={locate}
              accessibilityRole="button"
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <Text
                style={{
                  fontFamily: font.medium,
                  fontSize: 15,
                  color: color.text,
                  textDecorationLine: "underline",
                }}
              >
                Use my location
              </Text>
            </Pressable>
          ) : null}
        </Field>
      </View>

      <EveningReminder />

      <View
        style={[tile(26), { padding: 16, gap: 12, alignItems: "flex-start" }]}
      >
        <Text style={label}>Account</Text>
        <Text style={mutedText}>Signed in as {session?.user.email}</Text>
        <SignOutButton />
      </View>
    </Screen>
  );
}
