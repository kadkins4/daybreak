import {
  SLEEP_RANGES,
  addDays,
  deviceTimeZone,
  formatNight,
  lastVisit,
  mentionLine,
  mentionText,
  mentionsSince,
  nightForMorning,
  nightLogged,
  nightsInRange,
  sleepNumberLines,
  sleepNumbers,
  sleepReportText,
  sleepRow,
  weightByMonth,
  type DayKey,
  type Mention,
  type SleepRange,
} from "@daybreak/core";
import { useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Platform, Pressable, Share, Text, View } from "react-native";

import { DateField } from "@/components/DateField";
import { ListRow } from "@/components/ListRow";
import { Screen } from "@/components/Screen";
import { SleepPrint, canPrint, printSleepLog } from "@/components/SleepPrint";
import {
  Choice,
  Field,
  RangeSwitch,
  SavedText,
  TextButton,
  mutedText,
  rangeTitle,
} from "@/components/SleepParts";
import {
  AppointmentNotes,
  NightCard,
  SleepNumbers,
} from "@/components/SleepReport";
import { newId } from "@/lib/id";
import { usePlans } from "@/lib/plans";
import { useSky } from "@/lib/sky";
import { useSleep } from "@/lib/sleep";
import { usePageTitle } from "@/lib/title";
import { color, font, label, tile } from "@/lib/ui";

/** Marks that read as good news and as still going on. */
const GONE = "#a8d8a0";
const STILL = "#f2b880";

/** The questions behind one Mention. */
function MentionForm({
  mention,
  today,
  onChange,
}: {
  mention: Mention;
  today: DayKey;
  onChange: (patch: Partial<Mention>) => void;
}) {
  return (
    <View style={{ gap: 12 }}>
      <Field name="What it is">
        <SavedText
          label="What it is"
          value={mention.title}
          onSave={(title) => title && onChange({ title })}
          onType={(title) => onChange({ title })}
          placeholder="Sore knee"
          maxLength={80}
        />
      </Field>
      <Field name="Started">
        <DateField
          label="Started"
          value={mention.started}
          latest={mention.ended ?? today}
          onChange={(started) => onChange({ started })}
        />
      </Field>
      <Choice
        label="Is it gone"
        options={[
          { value: false, title: "Still happens" },
          { value: true, title: "Gone" },
        ]}
        value={mention.ended !== null}
        onChange={(gone) => {
          if (gone !== null) onChange({ ended: gone ? today : null });
        }}
      />
      {mention.ended ? (
        <Field name="Gone by">
          <DateField
            label="Gone by"
            value={mention.ended}
            earliest={mention.started}
            latest={today}
            onChange={(ended) => onChange({ ended })}
          />
        </Field>
      ) : null}
      <Field name="In your words">
        <SavedText
          label="In your words"
          value={mention.note}
          onSave={(note) => onChange({ note })}
          onType={(note) => onChange({ note })}
          placeholder="What it felt like, and what helped"
          maxLength={1000}
          multiline
        />
      </Field>
    </View>
  );
}

function MentionCard({ mention, today }: { mention: Mention; today: DayKey }) {
  const { mentions } = usePlans();
  // Changes wait for Save, so a half-typed title is never kept.
  const [draft, setDraft] = useState<Mention | null>(null);
  return (
    <View style={[tile(24), { padding: 16, gap: 12 }]}>
      <Pressable
        onPress={() => setDraft(draft ? null : mention)}
        accessibilityRole="button"
        accessibilityState={{ expanded: draft !== null }}
        style={{ gap: 4 }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text
            style={{
              flex: 1,
              fontFamily: font.semibold,
              fontSize: 16,
              color: color.text,
            }}
          >
            {mention.title}
          </Text>
          <Text
            style={{
              fontFamily: font.semibold,
              fontSize: 13,
              color: mention.ended ? GONE : STILL,
            }}
          >
            {mention.ended ? "Gone" : "Still happens"}
          </Text>
        </View>
        <Text style={{ ...mutedText, fontSize: 13 }}>
          {mentionLine(mention, today)}
        </Text>
        {mention.note && !draft ? (
          <Text
            style={{
              fontFamily: font.regular,
              fontSize: 14,
              lineHeight: 20,
              color: color.text,
            }}
          >
            {mention.note}
          </Text>
        ) : null}
      </Pressable>
      {draft ? (
        <>
          <MentionForm
            mention={draft}
            today={today}
            onChange={(patch) => setDraft((now) => now && { ...now, ...patch })}
          />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextButton
              title="Save"
              filled
              disabled={!draft.title.trim()}
              onPress={() => {
                mentions.save({ ...draft, title: draft.title.trim() });
                setDraft(null);
              }}
            />
            <TextButton title="Cancel" onPress={() => setDraft(null)} />
            <View style={{ flex: 1 }} />
            <TextButton
              title="Delete"
              onPress={() => mentions.remove(mention.id)}
            />
          </View>
        </>
      ) : null}
    </View>
  );
}

/** What to tell the doctor, and what goes along with it. */
export default function Doctor() {
  usePageTitle("For the doctor · Daybreak");
  const { now, today, accent } = useSky();
  const sleep = useSleep();
  const { mentions, visits } = usePlans();
  const [adding, setAdding] = useState<Mention | null>(null);
  const [showEarlier, setShowEarlier] = useState(false);
  // Opens on the range chosen in the Sleep Log.
  const asked = useLocalSearchParams<{ range?: string }>().range;
  const [nights, setNights] = useState<SleepRange>(
    () => SLEEP_RANGES.find((option) => String(option) === asked) ?? 30
  );
  const [showNights, setShowNights] = useState(false);
  const [withMentions, setWithMentions] = useState(true);
  const [withSleep, setWithSleep] = useState(true);
  const [withWeight, setWithWeight] = useState(true);
  const [shared, setShared] = useState("");

  const visit = lastVisit(visits.rows, today);
  const { current, earlier } = mentionsSince(mentions.rows, visit);
  const visitRef = useRef(visit);
  visitRef.current = visit;

  const months = weightByMonth(sleep.days, today);
  const range = nightsInRange(
    nightForMorning(now, deviceTimeZone()),
    nights,
    sleep.entries
  );
  const logged = range.filter((day) => nightLogged(sleep.entries[day]));
  const numbers = sleepNumberLines(
    sleepNumbers(logged.map((day) => sleep.entries[day]))
  );
  const sections = [
    {
      title: "Things to mention",
      lines: withMentions
        ? current.map((item) => mentionText(item, today))
        : [],
    },
    {
      title: "Weight, monthly average",
      lines: withWeight
        ? months.map(({ month, pounds }) => `${month}: ${pounds} lb`)
        : [],
    },
  ].filter(({ lines }) => lines.length > 0);

  const share = async () => {
    const text = [
      ...sections.map(({ title, lines }) =>
        [title, ...lines.map((line) => `- ${line}`)].join("\n")
      ),
      ...(withSleep
        ? [sleepReportText(range, sleep.entries, sleep.notes)]
        : []),
    ].join("\n\n");
    try {
      if (Platform.OS !== "web") {
        await Share.share({ message: text });
      } else if (navigator.share) {
        await navigator.share({ title: "For the doctor", text });
      } else {
        await navigator.clipboard.writeText(text);
        setShared("Copied. Paste it into a note or an email.");
      }
    } catch {
      // Closing the share sheet is not a problem.
    }
  };

  if (mentions.status === "loading" || sleep.status === "loading") {
    return (
      <Screen title="For the doctor" back="/health">
        <Text style={mutedText}>Loading</Text>
      </Screen>
    );
  }

  const report = (
    <>
      <View style={[tile(24), { padding: 16, gap: 8 }]}>
        <Text style={label}>Sleep, {rangeTitle(nights).toLowerCase()}</Text>
        <View style={{ marginVertical: 4 }}>
          <RangeSwitch value={nights} onChange={setNights} />
        </View>
        {logged.length === 0 ? (
          <Text style={mutedText}>No Nights logged yet.</Text>
        ) : (
          <>
            <SleepNumbers lines={numbers} />
            <TextButton
              title={showNights ? "Hide each Night" : "Show each Night"}
              onPress={() => setShowNights(!showNights)}
            />
          </>
        )}
      </View>
      {showNights
        ? logged.map((day) => (
            <NightCard key={day} day={day} entry={sleep.entries[day]} />
          ))
        : null}

      <View style={[tile(24), { padding: 16, gap: 8 }]}>
        <Text style={label}>Appointment Notes</Text>
        <AppointmentNotes />
      </View>

      <View style={[tile(24), { padding: 16, gap: 6 }]}>
        <Text style={label}>What to share</Text>
        {(
          [
            ["Things to mention", "doctor", withMentions, setWithMentions],
            ["Sleep and Appointment Notes", "moon", withSleep, setWithSleep],
            ["Weight over the year", "scale", withWeight, setWithWeight],
          ] as const
        ).map(([title, icon, on, set]) => (
          <ListRow
            key={title}
            icon={icon}
            title={title}
            detail={
              icon === "scale" && months.length === 0
                ? "No weigh-ins yet"
                : on
                  ? "Included"
                  : "Left out"
            }
            quiet={!on}
            end={on ? "check" : "plus"}
            onPress={() => set(!on)}
          />
        ))}
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <TextButton title="Share" filled onPress={() => void share()} />
        {canPrint ? <TextButton title="Print" onPress={printSleepLog} /> : null}
      </View>
      {shared ? (
        <Text accessibilityLiveRegion="polite" style={{ color: accent() }}>
          {shared}
        </Text>
      ) : null}
    </>
  );

  return (
    <Screen
      title="For the doctor"
      detail={
        visit
          ? `Since the last visit, ${formatNight(visit.day)}`
          : "Things to mention"
      }
      back="/health"
      aside={report}
    >
      {mentions.status === "error" ? (
        <Text style={mutedText}>
          Your list could not be loaded. Check the connection and reload.
        </Text>
      ) : null}
      {current.length === 0 && !adding ? (
        <Text style={mutedText}>
          Nothing yet. Add anything worth bringing up, even if it is gone by the
          visit.
        </Text>
      ) : null}
      {current.map((item) => (
        <MentionCard key={item.id} mention={item} today={today} />
      ))}
      {adding ? (
        <View style={[tile(24), { padding: 16, gap: 12 }]}>
          <MentionForm
            mention={adding}
            today={today}
            onChange={(patch) =>
              setAdding((item) => item && { ...item, ...patch })
            }
          />
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextButton
              title="Add"
              filled
              disabled={!adding.title.trim()}
              onPress={() => {
                mentions.save({ ...adding, title: adding.title.trim() });
                setAdding(null);
              }}
            />
            <TextButton title="Cancel" onPress={() => setAdding(null)} />
          </View>
        </View>
      ) : (
        <TextButton
          title="Add something"
          onPress={() =>
            setAdding({
              id: newId(),
              title: "",
              note: "",
              started: today,
              ended: null,
            })
          }
        />
      )}
      {earlier.length > 0 ? (
        <TextButton
          title={
            showEarlier
              ? "Hide earlier ones"
              : `${earlier.length} from before the last visit`
          }
          onPress={() => setShowEarlier(!showEarlier)}
        />
      ) : null}
      {showEarlier
        ? earlier.map((item) => (
            <MentionCard key={item.id} mention={item} today={today} />
          ))
        : null}
      <View style={[tile(24), { padding: 16, gap: 12 }]}>
        <Text style={label}>What they told me</Text>
        {visit ? (
          <>
            <Field name="Last visit">
              <DateField
                label="Last visit"
                value={visit.day}
                latest={today}
                onChange={(day) =>
                  visits.save({ ...(visitRef.current ?? visit), day })
                }
              />
            </Field>
            <SavedText
              key={visit.id}
              label="What they told me"
              value={visit.note}
              onSave={(note) =>
                visits.save({
                  ...(visits.rows.find((item) => item.id === visit.id) ??
                    visit),
                  note,
                })
              }
              placeholder="What to do, and when to go back"
              maxLength={2000}
              multiline
            />
          </>
        ) : (
          <Text style={mutedText}>No visit added yet.</Text>
        )}
        <TextButton
          title={visit ? "Add a new visit" : "Add your last visit"}
          onPress={() => visits.save({ id: newId(), day: today, note: "" })}
        />
      </View>

      <SleepPrint
        title="For the doctor"
        sections={sections}
        sleep={withSleep}
        range={`${formatNight(addDays(range[range.length - 1], -1))} to ${formatNight(range[0])}`}
        lines={numbers}
        notes={sleep.notes}
        rows={[...range]
          .reverse()
          .map((day) => sleepRow(day, sleep.entries[day]))}
      />
    </Screen>
  );
}
