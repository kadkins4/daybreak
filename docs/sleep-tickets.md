# Sleep Log Tickets

Nine tickets that build `docs/sleep-spec.md`. All nine are built. Tickets 3 to 5 were checked on a laptop at phone width, signed out, with made-up entries held on the screen. They still need Kenny's run through signed in on his phone: an entry reaching the backend and a second screen, the time pickers by touch, and Print and Share from the home screen app.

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

### 7. Saving on tap, one Night at a time (done)

After Kenny's second look. No Save button: each answer saves itself, and the two times save as a pair. The Sleep Log shows one Night at a time under a header that names the evening and the morning, with arrows to move between Nights. "Paralysis or intense dreams" becomes sleep paralysis and intense dream marks plus a dreams text, and sleep paralysis is also a reason for waking. The energy dip becomes low, usual or high. The note moves to the Morning Check. The time in a time field sits in the middle.

- **Done when:** a tap on any answer survives a reload with no Save, and an earlier Night's Evening Check can be filled from the header arrows.

### 8. Time awake and alcohol (done)

The Morning Check asks how long he was awake in the night, as a rough choice, and roughly when, in his words. Hours then show time in bed and time asleep, and the asleep figure says "about" everywhere. The Evening Check asks about alcohol: how many drinks and when the last one was. Both show on the Doctor View and in print.

- **Done when:** a Night in bed 10:30 PM to 6:30 AM with an hour awake shows "In bed 8.0 hrs, asleep about 7.0 hrs", and the Doctor View counts the Nights with alcohol.

### 9. Quarter-hour times (done)

After Kenny's third look. Every time field in the Sleep Log moves in 15 minutes: an hour picker, then :00, :15, :30 or :45, so a phone opens two short wheels instead of sixty minutes. A time saved to the minute before shows at its nearest quarter hour and stays as saved until he changes it. The starting guesses for lights out and waking sit on a quarter hour.

- **Done when:** lights out can be set to 11:45 PM with two short picks, and a Night saved at 11:07 PM shows 11:00 PM in the field.

### 10. The Day Note (done)

After Kenny stopped logging during a stressful stretch. The Evening Check gets "About the day", a free-text Day Note, so an unusual day ("13-hour shift, stressed all day") is logged with its context. It shows in the closed Evening Check, as a mark in the list of Nights, and as "About the day" on the Doctor View, in print and in the shared text, with a count of Nights that have one. Mood on waking is removed. The "optional" and "pick any" hints come off the fields.

- **Done when:** a Day Note typed on an earlier Night survives a reload and shows on that Night's Doctor View card, and mood is asked nowhere.

### 11. Supplements through the day (done)

Kenny takes supplements through the day, not only at bedtime. They move out of the Evening Check into their own card above it. The name field lists every supplement he has logged before, newest first, and picking one fills the name and the last amount. Names are written "Name (Brand)". Amounts stay free text ("1 pill", "5 g", "200 mg"). Yesterday's list is still copied forward.

- **Done when:** tapping a new supplement's name shows "Creatine (Thorne)" from an earlier Night, and picking it fills "5 g".

### 12. One time field (done)

Every time field, in the Sleep Log and the Log, is one field instead of an hour picker beside a minutes picker. It shows a 24 hour time with no colon ("0915", "2115"). Tapping it opens a panel as wide as the card, with two wheels side by side, 00 to 23 and 00, 15, 30, 45, each spun on its own and each going round past its end. An empty field starts at the time now. Done keeps the time, and so does tapping outside once a wheel has turned. Escape keeps nothing, and Clear empties the field. This replaces the two pickers from ticket 9. Times shown elsewhere, such as the Doctor View, stay as AM and PM.

- **Done when:** lights out can be set to 2115 by spinning one wheel to 21 and the other to 15.
