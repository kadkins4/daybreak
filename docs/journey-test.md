# Journey test run

One pass through everything in Journey that has not been checked by a person
on real screens. Tick each box, and write what went wrong next to any that
fail.

Use https://my-daybreak.vercel.app signed in as yourself, on the laptop and
the phone at the same time. Sound on, volume up.

Do not add `?fly=60` while signed in as yourself. It saves times ahead of the
real clock. For the sped-up checks at the end, use the test login.

## Before you start

- [ ] Open Daybreak once with a connection after the latest deploy, on each
      screen. That saves the copy it uses to open offline.
- [ ] The laptop and the phone both show Today.

## First setup

- [ ] Open Journey from Today. It asks "Where are you?" or offers the airport
      nearest you.
- [ ] The Current Airport it settles on is right.
- [ ] The phone shows the same Current Airport after a refresh.

## Picking a flight

- [ ] Tap an airport on the map. The card shows minutes and miles that look
      right.
- [ ] Open "Any length". The hour and minute wheels scroll by touch on the
      phone and stop on a value.
- [ ] The wheels scroll with a trackpad or mouse wheel on the laptop.
- [ ] Choosing a length offers a Round Trip of exactly that length first, then
      airports close to it.

## Ticket and takeoff

- [ ] "Get ticket" opens the boarding pass. Type a focus line.
- [ ] "Punch ticket" starts the flight and you hear the takeoff roar.
- [ ] The other screen switches to the flight by itself within a few seconds,
      and it is muted.

## In the air

- [ ] The engine settles into a steady hum after takeoff.
- [ ] A cabin chime plays in the first minute, and again every few minutes.
- [ ] The sound is pleasant enough to work to for 20 minutes. Note anything
      harsh or that loops in a way you can hear.
- [ ] The map moves smoothly. Note any stutter, and on which screen.
- [ ] Roads and town names are readable and not too bright.
- [ ] The compass button switches to heading up and back. The choice is kept
      after a refresh.
- [ ] A tap on the map shows the whole route for a few seconds, then goes
      back.
- [ ] The mute button stops the sound and brings it back.
- [ ] The countdown on both screens matches to the second.

## Minimize

- [ ] The arrow at the top left goes back to Today and the sound keeps
      playing.
- [ ] Today's Journey button reads "In flight" with the minutes left.
- [ ] Tapping it goes back to the flight.

## Pause

- [ ] "Pause" stops the countdown and the sound on this screen.
- [ ] The other screen shows "Paused" at the same time left.
- [ ] Today's button reads "Paused".
- [ ] Refresh while paused. It is still paused at the same time.
- [ ] "Resume" from the other screen starts both again.

## Landing

Fly one short flight to the end. Baltimore to Philadelphia is 23 minutes.

- [ ] The strip says it is landing in the last 45 seconds.
- [ ] It lands at 0:00 with a landing chime and the sound fades out.
- [ ] The summary shows the route, minutes, Miles and totals.
- [ ] The other screen shows the summary too.
- [ ] Today's button reads "Landed" with the city.
- [ ] "Fly again" opens the map at the airport you landed at.
- [ ] Close the tab during a flight and open it after the landing time. It
      shows the summary, and the Current Airport has moved.

## Ending early

- [ ] "End flight" names the airport you will land at and the Miles. The
      airport is one you have passed and is near the route.
- [ ] "Keep flying" goes back with nothing changed.
- [ ] "Land now" ends it. The summary says "Diverted to" that airport.
- [ ] End a flight in its first minute. It lands where it took off with 0
      Miles.

## Round Trip

- [ ] Pick a 10 minute Round Trip. The map shows out, one U-turn and back.
- [ ] The strip says outbound, then turning, then inbound.
- [ ] It lands where it took off, adds Miles, and the Current Airport stays
      the same.

## Have you moved?

After a real trip, open Journey more than 100 miles from where you last took
off.

- [ ] It asks "Have you moved?" and offers the airport nearest you.
- [ ] "Move" changes the Current Airport.
- [ ] "Stay" keeps it, and it does not ask again for that place.

## Overnight

- [ ] Pause a flight and leave it until after 4:00 am. The next morning it
      has ended as a Diversion and Today's button is back to "Journey".

## No connection

Open Daybreak first, then turn wifi off.

- [ ] Turn off wifi during a flight. The countdown keeps going and the map
      keeps what it has already drawn.
- [ ] Pause with wifi off. The strip says "Offline. This flight is kept and
      sent when you reconnect."
- [ ] Turn wifi back on. The note goes away and the other screen shows the
      pause.
- [ ] With wifi off, open Journey from Today and punch a ticket. The flight
      runs on plain dark ground with the route, the airports and the plane.
- [ ] Today says "Offline" with the number of changes waiting.
- [ ] Turn wifi back on. The real map comes back and the other screen shows
      the flight.
- [ ] Land a flight with wifi off, then turn it on. The Miles and the
      Current Airport are right on the other screen.
- [ ] Close Daybreak fully, turn on airplane mode and open it from the home
      screen. It opens on Today with your Habits, and you are still signed
      in.
- [ ] In airplane mode, tap a Habit and fly a short Round Trip. Both work.
- [ ] Leave airplane mode on for more than an hour, then open Daybreak
      again. You are still signed in.
- [ ] Turn airplane mode off. The "Offline" note goes away within a few
      seconds and the other screen shows the Habit tap and the flight.

## The Device

- [ ] The flight runs smoothly on the Device's screen.
- [ ] Buttons are big enough to hit by touch.

## Coffee shop

- [ ] The "Café" chip on the Journey map opens a card with the length wheels
      and a focus line.
- [ ] "Sit down" opens the drawn room and the café sound starts.
- [ ] The chatter sounds like people in a room and no word can be made out.
      Note it if it sounds like static or a waterfall.
- [ ] A cup clinks now and then, and the door opens with a bell every minute
      or so. Neither is louder than the chatter.
- [ ] Rain, Fire, Music and Street each change the sound when switched. Rain
      and Fire also show in the room.
- [ ] The switches are still set the same way after a refresh.
- [ ] Pause stops the clock, the sound and the movement in the room.
- [ ] Today's button reads "At the café" with the time left.
- [ ] The other screen shows the same session.
- [ ] "Leave" asks first, then ends it with the focus minutes kept.
- [ ] A session that runs out shows "Time's up" with no Miles, and the
      Current Airport has not moved.
- [ ] It all works in airplane mode.

## With the test login only

Sign in as the test user on localhost, add `?fly=60` on one screen.

- [ ] A sped-up flight lands and shows the summary on that screen.
