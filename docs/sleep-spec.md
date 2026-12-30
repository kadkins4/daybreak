# Sleep Log Spec

## Goal

Kenny logs his sleep for 10 to 14 days and brings the log to his doctor. Each check takes under a minute on his phone. Daybreak records what he enters and adds it up. It gives no advice and draws no conclusions.

Terms in capitals are defined in `GLOSSARY.md`.

## What Kenny can do

1. Open the Sleep Log from a Sleep button on Today. The button says which check is due.
2. Fill the Evening Check before bed.
3. Fill the Morning Check on waking, and see the hours slept worked out.
4. Fill the Afternoon Check later that day.
5. See the last 7, 14 or 30 Nights, or all of them, at a glance and tap any Night to fix it.
6. Open the Doctor View: the numbers for the same choice of Nights, his Appointment Notes, and one row per Night. Print it or save it as a PDF, or share it as text.
7. Do all of it with no connection. Entries are kept and sent later.

## The three checks

There is no Save button. Each answer saves the moment it is given. Text saves when he leaves the field. The two times depend on each other, so they save as a pair once both are set.

A time is one field, written the way chosen in Settings ("9:15 PM" or "2115"). Tapping it opens two wheels, the hour and the quarter hour, each spun on its own. Reports always use AM and PM.

**Evening Check**

- Last caffeine or stimulant: a time, or "None today".
- Alcohol: none, 1, 2 or 3+ drinks that evening, and optionally the time of the last one.
- Screen-free wind-down (15 to 20 minutes before lights out): yes or no.
- About the day: the Day Note, free text about the day before this Night ("13-hour shift, stressed all day"). It lets him log an unusual day without worrying it spoils the record, because the context sits beside it.

**Supplements**

Its own card above the Evening Check, for everything taken through the day before the sleep, not only at bedtime. A 9:00 am multivitamin and a 10:00 pm magnesium go on the same Night.

- Any number, each with a name, an amount and a time.
- The name is written "Name (Brand)", e.g. "Multivitamin (Sports Research)", so the doctor sees exactly what he took. Tapping the name lists every supplement he has logged before, newest first, and typing narrows the list. Picking one fills the name and the amount he took last time.
- The amount is free text in his words: "1 pill", "5 g", "200 mg".
- The list starts as a copy of the last Night's. Any change to it, or the first answer of the Evening Check, keeps that copy, so an unchanged routine is zero typing.

**Morning Check**

- Lights-out time and wake time. Hours slept are worked out and shown ("10:30 PM to 4:30 AM, 6.0 hrs"). Lights out starts at the last Night's time and wake starts at the time now. Those starting times are not saved until he changes one or taps "These are right", so opening the check never logs a Night he did not confirm.
- Slept straight through: yes or no. If no, five more questions appear:
  - How often he woke: once, a few times, or many. Optional. No exact count, because he should not have to keep one in his head at night.
  - Awake for about: under 15 min, 30 min, 1 hr, 2 hrs or 3+ hrs, all wakings together. Optional. His best guess.
  - Roughly when: one short optional line in his words ("2am, 4:30"). It is shown as written and never read as times.
  - What woke him, any number of: bathroom, noise, dream or nightmare, discomfort, sleep paralysis, no clear reason, other. "No clear reason" is its own choice because it is the pattern he is looking for. "Other" has no text box, so the reasons stay countable.
  - Back to sleep easily: yes or no.
- During the night, any of: sleep paralysis, intense dream. These show whether or not he slept through, because paralysis while falling asleep does not always wake him. Marking sleep paralysis as a reason for waking marks it here too.
- Dreams he remembers: optional free text.
- Wake-up state: wide awake or groggy.
- Note about the night: one line for anything else about the Night.

**Afternoon Check**

- Afternoon energy: low, usual or high.
- Nap: yes or no, and rough minutes if he knows them.

Every answer is optional, so the form does not say so on each field. Every field is optional in the database. A check counts as filled once its main field is set: wind-down for the Evening Check, both times for the Morning Check, energy or the nap answer for the Afternoon Check.

Changed on 2026-12-17: the Day Note was added to the Evening Check, because he stopped logging during a stressful stretch rather than record Nights he could not explain. Mood on waking was removed, because wake-up state covers it; its column stays, unused. The "optional" and "pick any" hints were taken off the fields.

Changed on 2026-12-17: supplements moved out of the Evening Check into their own card, because he takes them through the day. The name field lists the supplements he has taken before and brings back the last amount. Nothing changed in the database.

Changed on 2026-12-17: the list of Nights became a chart with icons, so a run of Nights reads at a glance. Mood has no icon, since it is no longer asked; a Day Note has one.

Changed on 2026-12-12: time awake, roughly when, and alcohol were added, because a Night with an hour awake in the middle showed the same hours as a Night slept through.

Changed on 2026-11-30 after his first night with it: starting sleep position was removed (he shifts around and would not remember it), "paralysis or intense dreams" with its note became the two marks and the dreams text, and the 1 to 5 energy dip became three levels. The old database columns stay, unused.

## Rules

- **A Night is stored by the date he wakes up, and shown as the evening into the morning** ("Sat 11/28 into Sun 11/29"). Sunday's Night holds Saturday evening's check, the sleep that ended Sunday morning, and Sunday's Afternoon Check. It sits beside Sunday's Habits.
- **The Sleep Log does not use the 4:00 am rollover**, because he often wakes near it. It uses the calendar date and noon:
  - The Morning Check and Afternoon Check are for today's calendar date.
  - The Evening Check is for tomorrow's date from noon on, and for today's date before noon (so a check filled at 1:00 am still lands on the Night he is about to sleep).
- **Hours in bed** run from lights out to wake, crossing midnight when wake is the earlier clock time.
- **Hours asleep** are hours in bed less the time he said he was awake. On a Night with time awake both figures show ("In bed 8.0 hrs, asleep about 7.0 hrs"), and the asleep figure always says "about", on screen, in the shared text and in print, because it comes from a rough choice. Under 15 min takes off 10 minutes and 3+ hrs takes off 3 hours. A Night slept through, or with no time awake given, shows one plain figure as before.
- **Which check is due** (the Sleep button on Today):
  - Before noon: the Morning Check, unless it is before 3:00 am and this Night has no Evening Check yet.
  - From 6:00 pm: tonight's Evening Check.
  - Otherwise, the first unfilled of: Morning Check, Afternoon Check, Evening Check.
  - "Logged" when nothing is due.
- **Offline:** a change is kept on the screen that made it and sent when the connection returns. Changes are per field, and the last one sent wins. A change is also kept, not dropped, when the backend answers "not allowed", which is what a signed-out screen gets.

## Screens

- **Today:** a full-width Sleep button under Morning Drive and Journey, with the due check as its second line.
- **Sleep Log (`/sleep`):** one Night at a time. A header names it as the evening into the morning ("Sat 11/28 into Sun 11/29") with "Tonight", "Last night" or "An earlier Night" under it, and arrows to the Night before and after. Below it are that Night's Supplements card ("Sat 11/28, through the day") and its three checks in order, each saying when it is filled ("Sat 11/28, before bed", "Sun 11/29, on waking", "Sun 11/29, later that day"). It opens on the Night with the due check, with that check open. Then the Nights as a chart, one row per Night: the evening's day and date, a bar from lights out to wake on an 8 pm to noon scale, the hours asleep ("~" when time awake was taken off), and a row of icons for slept through or woke, no clear reason, sleep paralysis, intense dream, wide awake or groggy, energy, nap, alcohol, wind-down and a Day Note. The icons are Daybreak's own line drawings, each in a small bordered square, green for a good sign and amber for one worth a second look. They stay on one line: past about 7 they shrink to fit, down to a set size. The same icons sit on the answers in the three checks that produce them, so Low, Usual and High energy look the same in both places. A "What the icons mean" button shows the key. The icons are for Kenny; the Doctor View keeps words. Tapping one shows that Night. A switch picks 7, 14, 30 or all Nights, and starts on 14. "All" goes back to the first Night with anything logged.
- **Doctor View:** part of "For the doctor" (`/doctor`) since 2026-12-30, beside the Mentions and the last visit. `/sleep/doctor` leads there. It has the same 7, 14, 30 or all switch, opening on what the Sleep Log had chosen, then numbers across the Nights logged in that range (average hours asleep, with average hours in bed beside it once any Night has time awake, average lights-out and wake times, Nights with sleep paralysis, Nights with an intense dream, Nights groggy, Nights slept straight through, each reason for waking counted, Nights he got back to sleep easily, each energy level counted, Nights with a nap, Nights with alcohol, Nights with a wind-down, Nights with a Day Note), then the Appointment Notes box, then, when asked for, one card per logged Night, with its Day Note as "About the day". Print gives a black-on-white landscape page with the numbers, the notes and a table of every Night in the range, blank where nothing was logged. Share hands the same content over as text.

## Data

- **Sleep entry:** one row per user per Night (the wake date). Last caffeine time or none, drinks and last drink time, wind-down, supplements (a list), Day Note, lights-out time, wake time, slept through, how often he woke, minutes awake, roughly when, the reasons, back to sleep easily, sleep paralysis, intense dream, dreams, wake state, mood (no longer asked), note, afternoon energy, nap and its minutes. Clock times are stored as minutes since midnight.
- **Appointment Notes:** one text value in Settings.
- Rows are locked to their owner with row level security. This is health information: it never goes to an outside service.

## Out of scope

- Reminders to fill one check. The Evening Reminder covers the whole Log (see `docs/health-spec.md`).
- Scores, targets or advice. The Sleep Log's own list of Nights is drawn as a chart for Kenny (changed 2026-12-17); the Doctor View stays as words and numbers.
- CSV export.
- A calendar view of Nights (parked in `docs/later.md`).
- Linking a Night to that day's Habits on screen (the dates line up so this can come later).

## Done when

- Kenny can fill each check on his phone in under a minute, see two weeks at a glance, and print or share the Doctor View.
- Shared logic has passing tests for the Night a moment belongs to, hours across midnight, the due check, and the numbers.
- `pnpm verify` passes and the migration is applied.
