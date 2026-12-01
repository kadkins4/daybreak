# Coffee Shop Spec

**Status:** settled on 2026-11-30. Tickets are in `docs/coffee-shop-tickets.md`.

## Goal

Kenny taps Journey, picks the coffee shop instead of a flight, sets any length, and focuses with quiet café sound in the background. It needs no map and no connection, so it works anywhere Daybreak opens.

Terms in capitals are defined in `GLOSSARY.md`.

## In scope

- A second Mode for Journey: coffee shop.
- Any length, set with the same hours and minutes picker as a flight.
- An optional focus line, the same as on a ticket.
- Café sound made in the browser: low chatter that cannot be made out, cups clinking now and then, and a door that opens at random.
- Extra sound layers he can switch on: rain, a fireplace, quiet music, and street noise when the door opens.
- One drawn room to look at, with the time left.
- Pause, resume and ending early.
- The same sync and offline behavior as a flight.

## Out of scope

- Miles, airports and routes. A coffee shop session goes nowhere.
- Recorded audio, until Kenny has some to try.
- More than one café scene.
- Train, and the window-seat view for flights.
- Everything in `docs/later.md`.

## What Kenny can do

1. Tap Journey on Today and choose between a flight and the coffee shop.
2. Set how long to stay, and type what he is focusing on if he wants to.
3. Sit down and hear the café, with the time left on screen.
4. Switch rain on or off, and mute everything.
5. Minimize to Today, where the Journey button shows the time left.
6. Pause and resume.
7. Leave early, or stay until the time is up and see a short summary.
8. See the same session on a second screen.

## Rules

- **Length** is anything from 5 minutes up, in 5 minute steps, the same as a Round Trip.
- **Where it is.** The café is in the city of the Current Airport, so the screen can say "A café in Santa Ana". It never changes the Current Airport.
- **Miles.** None. Focus minutes are kept and counted.
- **Leaving early** ends the session at once. There is no Diversion, because there is nowhere else to land. Focus minutes so far are kept.
- **One Journey at a time** still holds: a coffee shop session and a flight cannot run together.
- **Pause** stops the clock and the sound. A session left paused is ended at the 4:00 am rollover, as a flight is.
- **Sound** is made in the browser so it plays with no connection. Chatter is shaped noise with no words in it. Cups and the door play at random gaps, never on a beat, and never louder than the chatter. A screen that joins a session already running starts muted.
- **Sound layers** are remembered on each screen.
- **Offline.** Everything works on a screen that has opened Daybreak before. Changes are sent when the connection is back.

## Changes to what exists

- **Glossary:** Mode is defined as "the kind of travel a Journey uses". That becomes the setting a Journey takes place in: airplane, coffee shop, and later train.
- **Database:** the `journeys` table only allows the airplane Mode and expects either a destination or a heading. Both rules are loosened for the coffee shop.
- **Journey screen:** the map opens as it does now, with a way to choose the coffee shop from it.

## Decided on 2026-11-30

- **Chatter** starts as sound made in the browser. Kenny may record or find real café sound later, and it replaces the made-up chatter if it sounds better.
- **Where it is picked:** a chip on the Journey map, next to "Any length".
- **Sound layers on day one:** rain, a fireplace, quiet music, and street noise when the door opens. Each has its own switch.
- **Totals:** focus minutes in all is added as a third total next to Miles and airports visited. A coffee shop session adds to that one only.
- **What is on screen:** the drawn lofi room (mock C): a window onto a city at night, a desk with a laptop and a cup, a plant, a cat and a lamp, in its own purple colors. Rain shows on the window and the fire shows in the room when those layers are on. It does not follow the sun colors.
