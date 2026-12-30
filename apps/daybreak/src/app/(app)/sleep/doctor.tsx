import { Redirect, useLocalSearchParams } from "expo-router";

/** The sleep report is part of "For the doctor" now. Old links still work. */
export default function SleepReportMoved() {
  const { range } = useLocalSearchParams<{ range?: string }>();
  return <Redirect href={range ? `/doctor?range=${range}` : "/doctor"} />;
}
