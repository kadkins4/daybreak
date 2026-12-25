import { Stack } from "expo-router";

import { useMemo } from "react";

import { DaybreakDataProvider } from "@/lib/daybreak-data";
import { JourneyProvider, databaseStore } from "@/lib/journey";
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
  if (!session || !journeys) return null;
  return (
    <DaybreakDataProvider userId={session.user.id}>
      <SkyProvider>
        <JourneyProvider store={journeys} cacheKey={session.user.id}>
          <SleepProvider userId={session.user.id}>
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
              <Stack.Screen name="log" options={{ title: "Log · Daybreak" }} />
              <Stack.Screen
                name="sleep/index"
                options={{ title: "Sleep · Daybreak" }}
              />
              <Stack.Screen
                name="sleep/doctor"
                options={{ title: "Sleep log · Daybreak" }}
              />
            </Stack>
          </SleepProvider>
        </JourneyProvider>
      </SkyProvider>
    </DaybreakDataProvider>
  );
}
