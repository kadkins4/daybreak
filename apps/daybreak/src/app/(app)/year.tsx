import {
  planYear,
  type Goal,
  type Quarter,
  type YearPlan,
} from "@daybreak/core";
import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";

import { Icon } from "@/components/Icon";
import { RoundButton } from "@/components/RoundButton";
import { Screen } from "@/components/Screen";
import {
  Choice,
  Field,
  SavedText,
  TextButton,
  mutedText,
} from "@/components/SleepParts";
import { newId } from "@/lib/id";
import { usePlans } from "@/lib/plans";
import { useSky } from "@/lib/sky";
import { usePageTitle } from "@/lib/title";
import { color, font, label, tile } from "@/lib/ui";

const ALL_YEAR = 0;
const WHEN: { value: Quarter | typeof ALL_YEAR; title: string }[] = [
  { value: ALL_YEAR, title: "Year" },
  { value: 1, title: "Q1" },
  { value: 2, title: "Q2" },
  { value: 3, title: "Q3" },
  { value: 4, title: "Q4" },
];
const GROUPS: [Quarter | null, string][] = [
  [1, "January to March"],
  [2, "April to June"],
  [3, "July to September"],
  [4, "October to December"],
  [null, "All year"],
];

/** The year's Theme, and the goals under it. */
export default function Year() {
  usePageTitle("Goals · Daybreak");
  const { today, accent } = useSky();
  const { years } = usePlans();
  const [shift, setShift] = useState(0);
  const year = String(Number(planYear(today)) + shift);
  const plan: YearPlan = years.rows.find((item) => item.id === year) ?? {
    id: year,
    theme: "",
    goals: [],
  };
  const latest = useRef(plan);
  latest.current = plan;
  const save = (patch: Partial<YearPlan>) =>
    years.save({ ...latest.current, ...patch });
  const saveGoal = (id: string, patch: Partial<Goal>) =>
    save({
      goals: latest.current.goals.map((goal) =>
        goal.id === id ? { ...goal, ...patch } : goal
      ),
    });

  const [open, setOpen] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [when, setWhen] = useState<Quarter | typeof ALL_YEAR>(1);
  // Counts goals added, so the field empties for the next one.
  const [added, setAdded] = useState(0);

  return (
    <Screen
      title={year}
      detail="Theme and goals"
      back="/health"
      right={
        <>
          <RoundButton
            icon="left"
            label="The year before"
            size={44}
            onPress={() => setShift(shift - 1)}
          />
          <RoundButton
            icon="right"
            label="The year after"
            size={44}
            onPress={() => setShift(shift + 1)}
          />
        </>
      }
    >
      {years.status === "loading" ? (
        <Text style={mutedText}>Loading</Text>
      ) : (
        <View key={year} style={{ gap: 14 }}>
          {years.status === "error" ? (
            <Text style={mutedText}>
              Your goals could not be loaded. Check the connection and reload.
            </Text>
          ) : null}
          <View style={[tile(26), { padding: 16 }]}>
            <Field name="Theme" hint="a word or a short phrase">
              <SavedText
                label={`Theme for ${year}`}
                value={plan.theme}
                onSave={(theme) => save({ theme })}
                placeholder="Not chosen yet"
                maxLength={80}
              />
            </Field>
          </View>

          {GROUPS.map(([quarter, name]) => {
            const goals = plan.goals.filter((goal) => goal.quarter === quarter);
            if (goals.length === 0) return null;
            return (
              <View key={name} style={{ gap: 8 }}>
                <Text style={label}>{name}</Text>
                <View
                  style={[
                    tile(26),
                    { paddingVertical: 6, paddingHorizontal: 12 },
                  ]}
                >
                  {goals.map((goal) => (
                    <View key={goal.id}>
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 8,
                          minHeight: 52,
                        }}
                      >
                        <Pressable
                          onPress={() =>
                            saveGoal(goal.id, { done: !goal.done })
                          }
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: goal.done }}
                          accessibilityLabel={goal.text}
                          style={{
                            width: 44,
                            height: 44,
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <View
                            style={{
                              width: 26,
                              height: 26,
                              borderRadius: 13,
                              borderWidth: 1.5,
                              borderColor: goal.done ? accent() : color.muted,
                              backgroundColor: goal.done
                                ? accent()
                                : "transparent",
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            {goal.done ? (
                              <Icon
                                name="check"
                                size={15}
                                color={color.accentInk}
                              />
                            ) : null}
                          </View>
                        </Pressable>
                        <Pressable
                          onPress={() =>
                            setOpen(open === goal.id ? null : goal.id)
                          }
                          accessibilityRole="button"
                          accessibilityState={{ expanded: open === goal.id }}
                          accessibilityLabel={`Change ${goal.text}`}
                          style={{
                            flex: 1,
                            minHeight: 44,
                            justifyContent: "center",
                          }}
                        >
                          <Text
                            style={{
                              fontFamily: font.medium,
                              fontSize: 15,
                              color: goal.done ? color.muted : color.text,
                            }}
                          >
                            {goal.text}
                          </Text>
                        </Pressable>
                      </View>
                      {open === goal.id ? (
                        <View style={{ gap: 10, paddingBottom: 14 }}>
                          <SavedText
                            label="Goal"
                            value={goal.text}
                            onSave={(next) =>
                              next && saveGoal(goal.id, { text: next })
                            }
                            maxLength={200}
                          />
                          <Choice
                            label="When"
                            options={WHEN}
                            value={goal.quarter ?? ALL_YEAR}
                            onChange={(next) =>
                              next !== null &&
                              saveGoal(goal.id, { quarter: next || null })
                            }
                          />
                          <TextButton
                            title="Remove"
                            onPress={() => {
                              setOpen(null);
                              save({
                                goals: latest.current.goals.filter(
                                  (other) => other.id !== goal.id
                                ),
                              });
                            }}
                          />
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              </View>
            );
          })}

          <View style={[tile(26), { padding: 16, gap: 12 }]}>
            <Field
              name="A goal"
              hint={
                plan.goals.length === 0
                  ? "three a quarter is plenty"
                  : undefined
              }
            >
              <SavedText
                key={added}
                label="New goal"
                value={text}
                onSave={setText}
                onType={setText}
                placeholder="One planned thing with friends a month"
                maxLength={200}
              />
            </Field>
            <Choice
              label="When"
              options={WHEN}
              value={when}
              onChange={(next) => next !== null && setWhen(next)}
            />
            <TextButton
              title="Add goal"
              filled
              disabled={!text.trim()}
              onPress={() => {
                save({
                  goals: [
                    ...latest.current.goals,
                    {
                      id: newId(),
                      text: text.trim(),
                      quarter: when || null,
                      done: false,
                    },
                  ],
                });
                setText("");
                setAdded(added + 1);
              }}
            />
          </View>
        </View>
      )}
    </Screen>
  );
}
