import { Stack } from "expo-router";

import { useMemo } from "react";

import { DaybreakDataProvider } from "@/lib/daybreak-data";
import { JourneyProvider, databaseStore } from "@/lib/journey";
import { PlansProvider } from "@/lib/plans";
import { useReminderZone } from "@/lib/reminder";
import { SettingsProvider } from "@/lib/settings";
import { useSession } from "@/lib/session";
import { SkyProvider } from "@/lib/sky";
import { SleepProvider } from "@/lib/sleep";

export default function AppLayout() {
  const { session } = useSession();
  const userId = session?.user.id;
  const journeys = useMemo(
    () => (userId ? databaseStore(userId) : null),
    [userId]
  );
  useReminderZone();
  if (!session || !journeys) return null;
  return (
    <SettingsProvider>
      <DaybreakDataProvider userId={session.user.id}>
        <SkyProvider>
          <JourneyProvider store={journeys} cacheKey={session.user.id}>
            <SleepProvider userId={session.user.id}>
              <PlansProvider userId={session.user.id}>
                <Stack
                  screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: "transparent" },
                  }}
                >
                  <Stack.Screen name="index" options={{ title: "Daybreak" }} />
                  <Stack.Screen
                    name="journey"
                    options={{ title: "Journey · Daybreak" }}
                  />
                  <Stack.Screen
                    name="habits"
                    options={{ title: "Habits · Daybreak" }}
                  />
                  <Stack.Screen
                    name="log"
                    options={{ title: "Log · Daybreak" }}
                  />
                  <Stack.Screen
                    name="sleep/index"
                    options={{ title: "Sleep · Daybreak" }}
                  />
                  <Stack.Screen
                    name="sleep/doctor"
                    options={{ title: "For the doctor · Daybreak" }}
                  />
                  <Stack.Screen
                    name="settings"
                    options={{ title: "Settings · Daybreak" }}
                  />
                  <Stack.Screen
                    name="workouts/index"
                    options={{ title: "Workouts · Daybreak" }}
                  />
                  <Stack.Screen
                    name="workouts/edit"
                    options={{ title: "Edit a workout · Daybreak" }}
                  />
                  <Stack.Screen
                    name="workouts/session"
                    options={{ title: "Workout · Daybreak" }}
                  />
                  <Stack.Screen
                    name="health"
                    options={{ title: "Health · Daybreak" }}
                  />
                  <Stack.Screen
                    name="week"
                    options={{ title: "Weekly check-in · Daybreak" }}
                  />
                  <Stack.Screen
                    name="year"
                    options={{ title: "Goals · Daybreak" }}
                  />
                  <Stack.Screen
                    name="doctor"
                    options={{ title: "For the doctor · Daybreak" }}
                  />
                </Stack>
              </PlansProvider>
            </SleepProvider>
          </JourneyProvider>
        </SkyProvider>
      </DaybreakDataProvider>
    </SettingsProvider>
  );
}
