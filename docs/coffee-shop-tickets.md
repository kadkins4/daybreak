# Coffee Shop Tickets

Five tickets that build `docs/coffee-shop-spec.md`. All five are built. They were checked on a laptop and at phone size with a local copy of the data. The sound has not been heard by anyone yet, and nothing has run signed in.

### 1. The coffee shop Mode in data (done)

- **Build:** the `journeys` table allows the coffee shop Mode with no destination and no heading. Totals count focus minutes. The Mode definition in `GLOSSARY.md` is updated.
- **Done when:** a fresh database builds from the repo, and tests pass for focus minutes across flights and coffee shop sessions.

### 2. Café sound (done)

- **Build:** chatter, cups and the door made in the browser, plus four layers with their own switches: rain, a fireplace, quiet music, and street noise while the door is open.
- **Done when:** each layer can be switched on and off while the sound plays, and the choices hold after a refresh.

### 3. Sitting down and leaving (done)

- **Build:** a session starts at any length, counts down, ends by itself when the time is up, can be paused, and can be left early. It never moves the Current Airport and earns no Miles. It syncs and works offline like a flight.
- **Done when:** a session started on one screen shows on the other, and one left early keeps its focus minutes.

### 4. The screens (done)

- **Build:** a "Coffee shop" chip on the Journey map, a card to set the length and the focus line, the lofi room with the time left and the sound switches, a summary, and Today's button.
- **Done when:** the whole session can be run on a phone, from the chip to the summary.

### 5. Docs (done)

- **Build:** the README and `docs/journey-test.md` cover the coffee shop.
- **Done when:** `pnpm verify` passes.
