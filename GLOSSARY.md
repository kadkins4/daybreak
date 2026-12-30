# Daybreak

A personal app for health and focus that starts as a web app and later lives
on a small physical device. Built for one person, for fun and daily use.

## Language

**Daybreak**:
The whole system: the app plus the hardware it eventually runs on. First called Daybreak, then briefly Today.
_Avoid_: hub, dashboard, station

**Device**:
The small, lightweight, plugged-in physical unit with a screen and speaker that displays Daybreak at home.
_Avoid_: hub, display

**Companion App**:
Daybreak running as an iPhone app, which also bridges calendars and Reminders into the backend.
_Avoid_: mobile app, bridge

### Screens and states

**Today**:
Daybreak's home screen: the day's weather, Habits, the Log and the Weekly Target, and taps to start a Journey. Tasks, events and Morning Drive join later.
_Avoid_: dashboard, home

**Sun Dial**:
The 24-hour ring at the centre of Today that shows the sun or moon at the current time, the day's events, and the weather inside it.
_Avoid_: clock, ring, weather widget

**Ambient**:
The Device's idle state: still art or a clock, with almost no movement, meant to blend into the room.
_Avoid_: sleep mode, screensaver

**Dark**:
The Device's overnight state: screen fully off, entered by a "goodnight" tap and ended by the first tap the next day.
_Avoid_: sleep mode, off

### Habits and tasks

**Habit**:
A simple daily action tracked as a streak, either completed with one tap or incremented by taps toward a daily number.

**Task**:
An Apple Reminder as seen and edited through Daybreak.
_Avoid_: to-do, reminder (when talking about Daybreak's view)

**Focus Guidance**:
The AI's proposed top three priorities for the day, plus a weekly plan, drawn from tasks and calendar.

### Sleep

**Sleep Log**:
The record of Kenny's sleep, one entry per Night, kept to show a doctor. It records and adds up; it gives no advice.
_Avoid_: sleep tracker, sleep diary

**Night**:
One entry in the Sleep Log, stored by the date he wakes up and shown as the evening into the morning ("Sat 11/28 into Sun 11/29"). It holds that evening's check, the sleep, and the next day's Morning and Afternoon Checks.
_Avoid_: sleep session, day (for a sleep entry)

**Evening Check**:
The part of a Night filled before bed: last caffeine, alcohol, wind-down and the Day Note. Supplements have their own card on the Night, for everything taken through the day before the sleep.

**Day Note**:
A line or two in the Evening Check about the day before a Night, in his words ("13-hour shift, stressed all day"). It marks a Night as unusual, so it can be logged and still read in context. Shown on the Doctor View as "About the day".
_Avoid_: journal, diary

**Morning Check**:
The part of a Night filled on waking: lights-out and wake times, night wakings, sleep paralysis or an intense dream, wake-up state and a note about the night.

**Afternoon Check**:
The part of a Night filled later that day: afternoon energy and any nap.

**Doctor View**:
The sleep part of "For the doctor": the last 7, 14 or 30 Nights, or all of them, as numbers, with the Appointment Notes and a table of Nights for printing or sharing.
_Avoid_: export, report

**Appointment Notes**:
Free text Kenny writes for the appointment (what he has tried, his questions). Printed at the top of the Doctor View.
_Avoid_: talking points

### Health

**Log**:
Where a day is entered: one page per day, in the order it happened, by tap or by a spoken note. It takes over the Sleep Log's forms.
_Avoid_: check-in, form, tracker

**Evening Reminder**:
One notification in the evening, sent only when nothing is in the Log for that day. Turned on for each screen, at the bottom of the Log.
_Avoid_: alert, nag, nudge

**Health**:
The screen for looking back: the last 7 days, the Weekly Target, the Theme and Mentions. Nothing is entered on it.
_Avoid_: dashboard, stats

**Workout**:
A named, reusable list of exercises, such as Lift A or Hot yoga. One day's go at it is a session, which can differ without changing the Workout.
_Avoid_: routine, program

**Session**:
One day's go at a Workout: a copy of its exercises, with the sets done, swaps and additions.
_Avoid_: instance, log (for a Workout)

**Weekly Target**:
How many sessions make a good week. Weeks met in a row are counted; days are not.

**Freeze**:
Keeps the run of weeks going through a missed one, which does not add to it. Used by itself, and earned back by weeks met.

**Theme**:
A short phrase the year leans towards. Goals sit under it.
_Avoid_: resolution

**Weekly Check-in**:
A look back at one week, Monday to Sunday: what was logged, whether each goal for the quarter was kept, and one thing to change. Offered on Today on Sunday, and on Monday if missed.
_Avoid_: review, retro

**Mention**:
Something to bring up with the doctor, with when it started and whether it is gone.
_Avoid_: symptom, issue

### Journeys

**Journey**:
A timed focus session set in a chosen Mode, with its own sound and visuals, logged with its length and, for a trip, its route and Miles. In airplane Mode a Journey is a flight between two airports. In coffee shop Mode it is a stay in a café.
_Avoid_: focus session, timer, pomodoro

**Mode**:
The setting a Journey takes place in. Airplane is a flight between airports. Coffee shop is a stay in a café in the Current Airport's city: it goes nowhere and earns no Miles. Train comes later.
_Avoid_: theme, vehicle

**Current Airport**:
Where the next Journey takes off from: the airport nearest the user for the first Journey, and wherever the last one landed after that.
_Avoid_: home airport, location

**Round Trip**:
A Journey of any chosen length that flies out, turns around and lands where it started. It adds Miles and leaves the Current Airport unchanged.
_Avoid_: custom flight, loop

**Diversion**:
A Journey ended early. It lands at the last airport passed and earns the Miles to that point.
_Avoid_: cancel, abort

**Miles**:
The distance flown across all Journeys, kept as a running total for fun.
_Avoid_: points, score

### Morning Drive

**Morning Drive**:
A tap-started wake-up routine of short real news shows mixed between songs.
_Avoid_: alarm, daily drive, wake-up routine

**Quick Bits**:
The closing piece of Morning Drive: about a minute of rapid one-line headlines across the news categories, written and voiced by AI.
_Avoid_: summary, recap
