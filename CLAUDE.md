# Daybreak

A personal app for health and focus, formerly called Daybreak. See `README.md` for layout and commands, and
`apps/daybreak/AGENTS.md` for Expo rules (Expo changes often, so read its docs
before touching Expo APIs).

## Docs

- `GLOSSARY.md`: the project's language. Use these terms, and update it when
  a new term is settled.
- `docs/adr/`: decisions that are hard to reverse, one short file each.
- `docs/journey-spec.md` and `docs/journey-tickets.md`: what is being built
  now. Work one ticket at a time and mark it done in the file.
- `docs/coffee-shop-spec.md` and `docs/coffee-shop-tickets.md`: the coffee
  shop Mode for Journey. Being built now.
- `docs/sleep-spec.md` and `docs/sleep-tickets.md`: the Sleep Log, a record
  of Kenny's sleep for his doctor. Built. It records and adds up, and gives
  no advice.
- `docs/health-spec.md` and `docs/health-tickets.md`: the Log, Workouts and
  Health. Built. This repo is public, so keep personal health and
  work details out of the docs.
- `docs/journey-test.md`: Kenny's checklist for testing Journey by hand.
- `docs/milestone-one-spec.md` and `docs/milestone-one-tickets.md`: Today
  and Habits. Finished.
- `docs/design.md`: how Daybreak looks and how Today is laid out. Build
  screens to this.
- `docs/later.md`: parked ideas. Don't build these.

## Conventions

- pnpm workspace. Use `pnpm`, never `npm` or `yarn`.
- Add Expo-related packages with versions from
  `node_modules/expo/bundledNativeModules.json` so they match the SDK.
- Shared logic goes in `packages/core` with Vitest tests. UI stays in
  `apps/daybreak`.
- Prettier settings match the portfolio repo: double quotes, semicolons,
  80 columns.
- Run `pnpm verify` before calling a ticket done.

## Language

Use the project's terms: Daybreak, Device, Today, Habit, Task, Journey, Mode,
Morning Drive, Quick Bits, Ambient, Dark, Companion App, Focus Guidance,
Sleep Log, Night, Evening Check, Morning Check, Afternoon Check, Doctor View,
Appointment Notes, Log, Evening Reminder, Health, Workout, Weekly Target,
Weekly Check-in, Freeze, Theme, Mention.
