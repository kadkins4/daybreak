<h1 align="center">Daybreak</h1>

<p align="center">
  A personal app for health and focus.<br />
  One dark screen that shows the day and follows the sun.
</p>

<p align="center">
  <img src="docs/images/today-morning.png" alt="Today in the morning on a laptop: tasks and events on the left, the Sun Dial with the weather in the centre, and four Habits on the right, one of them finished and glowing amber" width="820" />
</p>

## What it is

Daybreak is the app I open every morning. It starts as a web app on my laptop
and phone, and it ends up living on a small touchscreen device I'm building
myself.

It's a for-fun project with two goals: make something I use every day, and
try out different AI-assisted workflows along the way.

## Today

Today is the home screen. The Sun Dial in the centre is a 24-hour ring with
noon at the top and midnight at the bottom. The sun rides the ring through
the day, and the weather sits inside it.

Habits are on the right. One tap completes a Habit or adds one to its count.
A long-press takes one back. Each Habit keeps a streak, and the day rolls
over at 4:00 am, so a late night still counts toward the day it started in.

A tap on one screen shows up on the other within a couple of seconds. Taps
made without a connection are kept and sent when it comes back. Daybreak
keeps a copy of itself on each screen, so it opens with no connection too.

Opening the app plays a short sunrise: the sun comes up over a horizon on
still water, the name appears in front of it, and the two settle into the
logo in the header.

## The Log

The Log holds a day in the order it happened: sleep, weight, meals, walks,
workouts, energy and the evening. Any part can be filled at any time. A note
such as "asleep at 10:30, up at 6:30, no drinks" is read on the screen by
fixed rules, shown for checking, and saved with one tap. What happened shows
as icons on the Sun Dial, and the week's workouts as dots beside it. An
Evening Reminder can be turned on, and comes only when the Log is empty that
day.

## Workouts and Health

A week of workouts is planned once and changed on the spot: swap an exercise
for today, add more, trim it to 20 minutes, or count rounds against a clock.
At the end the changes are kept once, as a new workout, or for good. Health
looks back on the last 7 days, the weeks in a row that met the target, the
year's theme and goals, and what to tell the doctor. A weekly check-in on
Sunday asks whether each goal was kept and picks one thing to change.

## Colors that follow the sun

Nothing on the screen is a fixed accent color. The accent, the glow at the
bottom of the screen and the background blend between six stops that are
tied to the sun's position that day, so summer and winter look different.

| Dawn      | Morning   | Midday    | Sunset    | Evening   | Late night |
| --------- | --------- | --------- | --------- | --------- | ---------- |
| `#ffb3a1` | `#ffb46b` | `#ffd166` | `#ff9480` | `#a9b8ff` | `#8fb4ff`  |

After sunset the sun becomes a moon drawn at its real phase, and finished
Habits turn blue.

<p align="center">
  <img src="docs/images/today-night.png" alt="Today at night: the accent has turned blue, a nearly full moon sits on the dial, and three finished Habits glow blue" width="820" />
</p>

## On the phone

The same screen becomes one scrolling column. The dial, the
Log, the Habit squares and Journey all fit on the first screen.

<p align="center">
  <img src="docs/images/today-phone.png" alt="Today on a phone: the Sun Dial on top, then Drive and Journey buttons, then four small Habit squares" width="300" />
</p>

## Journeys

A Journey is a focus session flown as a flight. Pick an airport on the map
and the flight there sets the length: Baltimore to Philadelphia is 23
minutes. Punch the ticket and the map follows the plane across real country
at close range, with engine sound made in the browser.

Any other length is flown as a Round Trip: out, one U-turn and back. A
flight can be paused, minimized to Today, or ended early, which lands at the
last airport it passed. The next Journey starts from wherever the last one
landed, and every screen signed in shows the same flight.

A Journey can also be spent in the coffee shop: any length, a drawn room,
and café sound with rain outside. It goes nowhere, earns no Miles and needs
no map, so it works with no connection.

## What comes next

- **Tasks and events**: Apple Reminders and calendars on Today, with a
  suggested top three for the day.
- **More Journey Modes**: train first.
- **Morning Drive**: a wake-up mix of real news shows and music.
- **The Device**: the small plugged-in screen Daybreak is headed for.

`docs/` has the spec, the design, the
decision records and the ticket list.

## How it's built

One React Native codebase (Expo) that runs as a web app in a browser and on
the Device, and later as an iPhone app. Supabase is the backend: database,
sign-in and live sync.

- `apps/daybreak` is the app.
- `packages/core` is shared logic with tests: day rollover, streaks, moon
  phase, the colors that follow the sun, and the airports and flight rules
  for Journeys.
- `supabase` holds the database migrations and the functions for weather and the
  Evening Reminder.

Weather comes from [Open-Meteo](https://open-meteo.com) and place names from
[OpenStreetMap](https://www.openstreetmap.org/copyright). Journey's map is
[MapLibre](https://maplibre.org) on [OpenFreeMap](https://openfreemap.org)
tiles, and its airports come from [OurAirports](https://ourairports.com).

## Running it

Run these from the repo root.

| Command          | What it does                                 |
| ---------------- | -------------------------------------------- |
| `pnpm install`   | Install everything                           |
| `pnpm dev`       | Start the app in a browser                   |
| `pnpm test`      | Run the shared package's tests               |
| `pnpm typecheck` | Type-check every package                     |
| `pnpm build:web` | Build the web app into `apps/daybreak/dist`  |
| `pnpm format`    | Format with Prettier                         |
| `pnpm verify`    | Format check, typecheck, tests and web build |

The app needs a Supabase project. Put its address and public key in
`apps/daybreak/.env.local`:

```
EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<publishable key>
```

Build the database and the functions from the repo:

```
pnpm dlx supabase link --project-ref <project-ref>
pnpm dlx supabase db push --remote
pnpm dlx supabase functions deploy weather --remote
pnpm dlx supabase functions deploy evening-reminder --remote
```

Every push to `main` runs the checks and deploys the web app to Vercel.

To see the colors change without waiting a day, add a test clock to the
address: `?at=2026-11-25T05:30&speed=3600` starts at 5:30 am and runs an
hour every second. To watch a Journey without waiting, add `?fly=60` and
flights run sixty times faster on that screen. It saves times ahead of the
real clock, so use it with a test login.
