import {
  deviceTimeZone,
  nightForEvening,
  nightForMorning,
  nightLogged,
  nightsInRange,
  type SleepRange,
} from "@daybreak/core";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { NightChart } from "@/components/NightChart";
import { Screen } from "@/components/Screen";
import {
  RangeSwitch,
  TextButton,
  mutedText,
  rangeTitle,
} from "@/components/SleepParts";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { usePageTitle } from "@/lib/title";
import { label, tile } from "@/lib/ui";

/** Past Nights. They are filled in the Log; a tap opens the day there. */
export default function Sleep() {
  usePageTitle("Sleep · Daybreak");
  const router = useRouter();
  const { now, accent } = useSky();
  const sleep = useSleep();
  const timeZone = deviceTimeZone();
  const today = nightForMorning(now, timeZone);
  const tonight = nightForEvening(now, timeZone);

  const [range, setRange] = useState<SleepRange>(14);
  const nights = nightsInRange(
    nightLogged(sleep.entries[tonight]) ? tonight : today,
    range,
    sleep.entries
  );

  return (
    <Screen
      title="Sleep"
      detail="Past Nights"
      back="/log"
      right={
        <TextButton
          title="For the doctor"
          onPress={() => router.push(`/doctor?range=${range}`)}
        />
      }
    >
      {sleep.status === "error" ? (
        <Text style={mutedText}>
          The Sleep Log could not be loaded. Check the connection and reload.
        </Text>
      ) : null}

      <View style={[tile(26), { padding: 16, gap: 4 }]}>
        <Text style={label}>{rangeTitle(range)}</Text>
        <View style={{ marginVertical: 8 }}>
          <RangeSwitch value={range} onChange={setRange} />
        </View>
        <NightChart
          nights={nights}
          entries={sleep.entries}
          accent={accent()}
          // Tonight's Night has not been slept, so it opens on today.
          onOpen={(day) =>
            router.push(day > today ? "/log" : `/log?day=${day}&open=sleep`)
          }
        />
      </View>
    </Screen>
  );
}
