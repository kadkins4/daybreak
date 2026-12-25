import type { DayKey } from "@daybreak/core";
import { createElement } from "react";
import { Platform, TextInput } from "react-native";

import { PLACEHOLDER, input, pickerStyle } from "./SleepParts";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A date. On the web it is the browser's own picker. */
export function DateField({
  label,
  value,
  earliest,
  latest,
  onChange,
}: {
  label: string;
  value: DayKey;
  earliest?: DayKey;
  latest?: DayKey;
  onChange: (day: DayKey) => void;
}) {
  const pick = (text: string) => {
    if (!DATE.test(text)) return;
    if ((earliest && text < earliest) || (latest && text > latest)) return;
    onChange(text);
  };
  if (Platform.OS === "web") {
    return createElement("input", {
      type: "date",
      "aria-label": label,
      value,
      min: earliest,
      max: latest,
      onChange: (event: { target: { value: string } }) =>
        pick(event.target.value),
      style: { ...pickerStyle, width: "100%" },
    });
  }
  return (
    <TextInput
      aria-label={label}
      defaultValue={value}
      onChangeText={pick}
      placeholder="2026-12-31"
      placeholderTextColor={PLACEHOLDER}
      style={input}
    />
  );
}
