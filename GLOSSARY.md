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
Daybreak's home screen: the day's weather, Habits, three Tasks, events, and taps to start Morning Drive or a Journey.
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
One entry in the Sleep Log, named by the date he wakes up. Sunday's Night holds Saturday evening's check, the sleep that ended Sunday morning, and Sunday's Afternoon Check.
_Avoid_: sleep session, day (for a sleep entry)

**Evening Check**:
The part of a Night filled before bed: last caffeine, wind-down, supplements and starting position.

**Morning Check**:
The part of a Night filled on waking: lights-out and wake times, paralysis or intense dreams, and wake-up state.

**Afternoon Check**:
The part of a Night filled later that day: the energy dip, any nap, and a note.

**Doctor View**:
The screen that shows the last 14 Nights as numbers and a table, with the Appointment Notes above, for printing or sharing.
_Avoid_: export, report

**Appointment Notes**:
Free text Kenny writes for the appointment (what he has tried, his questions). Printed at the top of the Doctor View.
_Avoid_: talking points

### Journeys

**Journey**:
A timed focus session presented as a trip in a chosen travel mode, with its own sound and visuals, logged with route, length and Miles. In airplane Mode a Journey is a flight between two airports.
_Avoid_: focus session, timer, pomodoro

**Mode**:
The kind of travel a Journey uses. Airplane comes first, then train.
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
