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

**Evening Check**

- Last caffeine or stimulant: a time, or "None today".
- Screen-free wind-down (15 to 20 minutes before lights out): yes or no.
- Supplements: any number, each with a name, a dose and a time. The list starts as a copy of the last Night's, so an unchanged routine is zero typing.

**Morning Check**

- Lights-out time and wake time. Hours slept are worked out and shown ("10:30 PM to 4:30 AM, 6.0 hrs"). Lights out starts at the last Night's time. Wake starts at the time now.
- Paralysis or intense dreams at sleep onset: yes or no, with a short note if yes.
- Slept straight through: yes or no. If no, three more questions appear:
  - How often he woke: once, a few times, or many. Optional. No exact count, because he should not have to keep one in his head at night.
  - What woke him, any number of: bathroom, noise, dream or nightmare, discomfort, no clear reason, other. "No clear reason" is its own choice because it is the pattern he is looking for. "Other" has no text box, so the reasons stay countable. Anything specific goes in the Afternoon Check note.
  - Back to sleep easily: yes or no.
- Wake-up state: wide awake or groggy.
- Mood on waking, one of: refreshed, fine, frustrated, anxious. One choice, not several, so the Nights can be counted by mood.

Starting sleep position was on the first list and was removed on 2026-11-30: he shifts around to get comfortable and would not remember it. The database column stays, unused.

**Afternoon Check**

- Afternoon energy dip: 1 to 5.
- Nap: yes or no, and rough minutes if yes.
- Note: one optional line for anything else.

Every field is optional in the database. A check counts as filled once its main field is set: wind-down for the Evening Check, both times for the Morning Check, the energy dip for the Afternoon Check.

## Rules

- **A Night is named by the date he wakes up.** Sunday's Night holds Saturday evening's check, the sleep that ended Sunday morning, and Sunday's Afternoon Check. It sits beside Sunday's Habits.
- **The Sleep Log does not use the 4:00 am rollover**, because he often wakes near it. It uses the calendar date and noon:
  - The Morning Check and Afternoon Check are for today's calendar date.
  - The Evening Check is for tomorrow's date from noon on, and for today's date before noon (so a check filled at 1:00 am still lands on the Night he is about to sleep).
- **Hours slept** run from lights out to wake, crossing midnight when wake is the earlier clock time.
- **Which check is due** (the Sleep button on Today):
  - Before noon: the Morning Check, unless it is before 3:00 am and this Night has no Evening Check yet.
  - From 6:00 pm: tonight's Evening Check.
  - Otherwise, the first unfilled of: Morning Check, Afternoon Check, Evening Check.
  - "Logged" when nothing is due.
- **Offline:** a change is kept on the screen that made it and sent when the connection returns. Changes are per field, and the last one sent wins. A change is also kept, not dropped, when the backend answers "not allowed", which is what a signed-out screen gets.

## Screens

- **Today:** a full-width Sleep button under Morning Drive and Journey, with the due check as its second line.
- **Sleep Log (`/sleep`):** the due check open at the top, the other checks for the same Nights below it as collapsed rows, then the Nights as a list (date, lights out to wake, hours, and small marks for paralysis or dreams, waking in the night, groggy, mood, and the energy dip). A switch picks 7, 14, 30 or all Nights, and starts on 14. "All" goes back to the first Night with anything logged. Tapping a Night opens its three checks.
- **Doctor View (`/sleep/doctor`):** the same 7, 14, 30 or all switch, opening on what the Sleep Log had chosen, then numbers across the Nights logged in that range (average hours, average lights-out and wake times, Nights with paralysis or dreams, Nights groggy, Nights slept straight through, each reason for waking counted, Nights he got back to sleep easily, each mood counted, average energy dip, Nights with a nap, Nights with a wind-down), then the Appointment Notes box, then one card per logged Night. Print gives a black-on-white landscape page with the numbers, the notes and a table of every Night in the range, blank where nothing was logged. Share hands the same content over as text.

## Data

- **Sleep entry:** one row per user per Night (the wake date). Last caffeine time or none, wind-down, supplements (a list), position, lights-out time, wake time, paralysis or dreams and its note, wake state, slept through, how often he woke, the reasons, back to sleep easily, mood, energy dip, nap and its minutes, note. Clock times are stored as minutes since midnight.
- **Appointment Notes:** one text value in Settings.
- Rows are locked to their owner with row level security. This is health information: it never goes to an outside service.

## Out of scope

- Reminders or notifications to fill a check.
- Charts, scores, targets or advice.
- CSV export.
- A calendar view of Nights (parked in `docs/later.md`).
- Linking a Night to that day's Habits on screen (the dates line up so this can come later).

## Done when

- Kenny can fill each check on his phone in under a minute, see two weeks at a glance, and print or share the Doctor View.
- Shared logic has passing tests for the Night a moment belongs to, hours across midnight, the due check, and the numbers.
- `pnpm verify` passes and the migration is applied.
