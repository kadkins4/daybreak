import type { Habit, HabitType } from "@daybreak/core";
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { Icon, habitIcon } from "@/components/Icon";
import { RoundButton } from "@/components/RoundButton";
import { Screen } from "@/components/Screen";
import {
  Field,
  PLACEHOLDER,
  TextButton,
  input,
  mutedText,
} from "@/components/SleepParts";
import { useDaybreakData, type HabitInput } from "@/lib/daybreak-data";
import { useSky } from "@/lib/sky";
import { color, font, label, tile } from "@/lib/ui";
import { usePageTitle } from "@/lib/title";

const text = { fontFamily: font.regular, fontSize: 16, color: color.text };

/** The form for adding a Habit, or changing one that exists. */
function HabitForm({
  habit,
  onSave,
  onCancel,
}: {
  habit?: Habit;
  onSave: (input: HabitInput) => Promise<string | null>;
  onCancel: () => void;
}) {
  const { accent } = useSky();
  const [name, setName] = useState(habit?.name ?? "");
  const [shortName, setShortName] = useState(habit?.shortName ?? "");
  const [type, setType] = useState<HabitType>(habit?.type ?? "complete");
  const [dailyNumber, setDailyNumber] = useState(
    String(habit?.type === "increment" ? habit.dailyNumber : 4)
  );
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const number = Math.floor(Number(dailyNumber));
  const valid =
    name.trim().length > 0 &&
    (type === "complete" || (number >= 1 && number <= 99));

  const save = async () => {
    if (!valid || busy) return;
    setBusy(true);
    const failed = await onSave({
      name,
      shortName: shortName.trim() || null,
      type,
      dailyNumber: type === "complete" ? 1 : number,
    });
    setBusy(false);
    if (failed) setProblem(failed);
  };

  return (
    <View style={{ gap: 14 }}>
      <Field name="Name">
        <TextInput
          aria-label="Name"
          value={name}
          onChangeText={setName}
          placeholder="Morning walk, 5+ minutes"
          placeholderTextColor={PLACEHOLDER}
          style={input}
        />
      </Field>
      <Field name="Short name" hint="optional, one word for Today">
        <TextInput
          aria-label="Short name"
          value={shortName}
          onChangeText={setShortName}
          placeholder="Walk"
          placeholderTextColor={PLACEHOLDER}
          maxLength={12}
          style={input}
        />
      </Field>
      {habit ? null : (
        <Field name="Type">
          <View
            accessibilityRole="radiogroup"
            style={{ flexDirection: "row", gap: 8 }}
          >
            {(["complete", "increment"] as const).map((option) => (
              <Pressable
                key={option}
                onPress={() => setType(option)}
                accessibilityRole="radio"
                accessibilityState={{ checked: type === option }}
                style={{
                  flex: 1,
                  minHeight: 48,
                  borderRadius: 14,
                  borderWidth: 1,
                  alignItems: "center",
                  justifyContent: "center",
                  borderColor: type === option ? accent(0.55) : color.border,
                  backgroundColor:
                    type === option ? accent(0.2) : "rgba(255,255,255,0.06)",
                }}
              >
                <Text
                  style={{
                    fontFamily: font.medium,
                    fontSize: 15,
                    color: color.text,
                  }}
                >
                  {option === "complete" ? "Complete once" : "Count up"}
                </Text>
              </Pressable>
            ))}
          </View>
        </Field>
      )}
      {type === "increment" ? (
        <Field name="Daily number" hint="taps to finish the day">
          <TextInput
            aria-label="Daily number"
            value={dailyNumber}
            onChangeText={(value) => setDailyNumber(value.replace(/\D/g, ""))}
            inputMode="numeric"
            maxLength={2}
            style={[input, { width: 96 }]}
          />
        </Field>
      ) : null}
      {problem ? (
        <Text
          accessibilityRole="alert"
          style={{ ...mutedText, color: "#ffb3a1" }}
        >
          {problem}
        </Text>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        <TextButton
          title={busy ? "Saving" : habit ? "Save" : "Add Habit"}
          onPress={save}
          filled
          disabled={!valid || busy}
        />
        <TextButton title="Cancel" onPress={onCancel} />
      </View>
    </View>
  );
}

function describe(habit: Habit): string {
  return habit.type === "complete"
    ? "Complete once a day"
    : `Count up to ${habit.dailyNumber} a day`;
}

export default function ManageHabits() {
  usePageTitle("Habits · Daybreak");
  const data = useDaybreakData();

  // The id of the Habit being edited, "new" while adding, or null.
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <Screen title="Habits" detail="What shows on Today" back="/settings">
      {data.habits.map((habit, index) => (
        <View key={habit.id} style={[tile(26), { padding: 16, gap: 14 }]}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: color.chip,
              }}
            >
              <Icon name={habitIcon(habit.name)} size={20} color={color.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ ...text, fontFamily: font.semibold }}>
                {habit.name}
              </Text>
              <Text style={mutedText}>
                {describe(habit)}
                {habit.shortName ? ` · "${habit.shortName}"` : ""}
              </Text>
            </View>
            <RoundButton
              size={44}
              icon="up"
              label={`Move ${habit.name} up`}
              disabled={index === 0}
              onPress={() => void data.moveHabit(habit.id, -1)}
            />
            <RoundButton
              size={44}
              icon="down"
              label={`Move ${habit.name} down`}
              disabled={index === data.habits.length - 1}
              onPress={() => void data.moveHabit(habit.id, 1)}
            />
          </View>
          {editing === habit.id ? (
            <HabitForm
              habit={habit}
              onCancel={() => setEditing(null)}
              onSave={async (input) => {
                const failed = await data.updateHabit(habit.id, {
                  name: input.name,
                  shortName: input.shortName,
                  ...(habit.type === "increment"
                    ? { dailyNumber: input.dailyNumber }
                    : {}),
                });
                if (!failed) setEditing(null);
                return failed;
              }}
            />
          ) : (
            <View style={{ flexDirection: "row", gap: 10 }}>
              <TextButton title="Edit" onPress={() => setEditing(habit.id)} />
              <TextButton
                title="Archive"
                onPress={() => void data.setArchived(habit.id, true)}
              />
            </View>
          )}
        </View>
      ))}

      <View style={[tile(26), { padding: 16, gap: 14 }]}>
        {editing === "new" ? (
          <>
            <Text style={label}>New Habit</Text>
            <HabitForm
              onCancel={() => setEditing(null)}
              onSave={async (input) => {
                const failed = await data.addHabit(input);
                if (!failed) setEditing(null);
                return failed;
              }}
            />
          </>
        ) : (
          <Pressable
            onPress={() => setEditing("new")}
            accessibilityRole="button"
            style={{
              minHeight: 44,
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
            }}
          >
            <Icon name="plus" size={20} color={color.text} />
            <Text style={{ ...text, fontFamily: font.semibold }}>
              Add a Habit
            </Text>
          </Pressable>
        )}
      </View>

      {data.archivedHabits.length > 0 ? (
        <View style={[tile(26), { padding: 16, gap: 12 }]}>
          <Text style={label}>Archived</Text>
          {data.archivedHabits.map((habit) => (
            <View
              key={habit.id}
              style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
            >
              <View style={{ flex: 1 }}>
                <Text style={text}>{habit.name}</Text>
                <Text style={mutedText}>History kept</Text>
              </View>
              <TextButton
                title="Restore"
                onPress={() => void data.setArchived(habit.id, false)}
              />
            </View>
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
