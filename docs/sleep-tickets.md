# Sleep Log Tickets

Six tickets that build `docs/sleep-spec.md`. All six are built. Tickets 3 to 5 were checked on a laptop at phone width, signed out, with made-up entries held on the screen. They still need Kenny's run through signed in on his phone: an entry reaching the backend and a second screen, the time pickers by touch, and Print and Share from the home screen app.

### 1. Night and sleep maths (done)

In the shared package: which Night a moment belongs to for each check, hours slept across midnight, which check is due, the numbers for the Doctor View, and laying unsent changes over saved entries.

- **Done when:** tests pass for a 4:30 am wake, a 1:00 am Evening Check, 10:30 PM to 4:30 AM giving 6.0 hrs, and the averages over a few Nights.

### 2. Sleep entries in the database (done)

A sleep entry table and an Appointment Notes column on Settings, locked to the owner, as a migration. Changes arrive live on other screens.

- **Done when:** the migration is applied and a signed-out request can read nothing.

### 3. Keeping and sending entries (done)

A Sleep Log data provider: a saved copy to open from, an outbox of per-field changes that survives a reload, sending when the connection returns, and the count of waiting changes on Today's offline notice.

- **Done when:** a check saved with no connection shows at once, survives a reload, and is sent after reconnecting.

### 4. The Sleep Log screen and the Sleep button (done)

The three checks, the last 14 Nights, editing an earlier Night, and the Sleep button on Today showing the due check.

- **Done when:** each check can be filled at 390 wide in under a minute, with time fields that open the phone's own time picker.

### 5. The Doctor View (done)

The numbers, the Appointment Notes box, the table, Print and Share.

- **Done when:** printing gives a black-on-white page with the notes above the table.

### 6. Night wakings, mood and ranges (done)

After Kenny's first night with it. Starting sleep position is removed. The Morning Check asks whether he slept straight through, and if not how often he woke, why, and whether he got back to sleep easily, then his mood on waking. The list and the Doctor View can show 7, 14, 30 or all Nights. The time fields keep their height when empty.

- **Done when:** a Night marked "woke for no clear reason" is counted on the Doctor View, and "All" still shows the first Night after day 14.
