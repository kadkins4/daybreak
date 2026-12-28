# Health Spec

## Goal

One place to enter a day (the Log) and one place to look back on it (Health). Logging is quicker than the Sleep Log is today, can be done in pieces through the day, and takes a spoken note as easily as a tap. Daybreak records and adds up. It gives no medical advice.

Terms in capitals are defined in `GLOSSARY.md`.

## What Kenny can do

1. Open the Log for today and fill any part of the day, in the order it happened, whenever there is a minute.
2. Say or type a note ("went to sleep at 10:30, up at 6:30, didn't drink"), check what Daybreak understood, and save it in one tap.
3. Weigh in and see the 7-day average.
4. Tap "the usual" for a meal or the supplements that rarely change.
5. Plan a week of Workouts, start today's, and change it on the spot: swap an exercise once, add more, run a shorter version, or log an AMRAP.
6. Keep a link to a video on any exercise.
7. See the last 7 days on one screen in Health, with the Weekly Target.
8. Set a Theme for the year and goals under it.
9. Keep a list of Mentions for the doctor, each with when it started and whether it is gone, and share it with the Doctor View.

## The Log

**Everything about a day is filed under that day.** The Sleep Log asks for the evening before on the next day's Night, so filling one day means moving between two. The Log hides that.

| Part of the day | What it holds                                      | Where it is saved         |
| --------------- | -------------------------------------------------- | ------------------------- |
| Last night      | Asleep, awake, the wakings, how it felt, whose bed | Today's Night             |
| Morning         | Weight, supplements, breakfast, walk               | Today; supplements below  |
| Afternoon       | Energy, nap, lunch                                 | Today's Night; food today |
| Evening         | Workout, dinner, last caffeine                     | Today; caffeine below     |
| Before bed      | Drinks, wind-down, the Day Note                    | Tomorrow's Night          |

Supplements, caffeine, drinks, wind-down and the Day Note stay on the Night that follows them, as they are now. Nothing already logged moves, and the Doctor View reads as it does today.

- The Log is one list, waking to bed. A row with a time sits at that time; an empty one waits at its usual time. One row is marked as next: last night first, then whatever came due last.
- A walk or workout in the Log ticks its Habit. Removing it takes the tick away, unless another that day still counts.
- A part of the day that has not come yet is quiet, but can still be filled.
- After midnight and before 4:00 am the Log still shows the day being finished. A wake-up time always goes to the calendar date, because an early morning is not a late night.
- Energy has four levels: low, a bit low, usual, high.
- "Not my own bed" is a mark on the night, so sleep at home and away can be compared.
- A missed day stays blank. Nothing is marked as failed.

## Spoken notes

- The note is typed or dictated with the phone keyboard's own microphone. A microphone button of Daybreak's own waits for [WebKit bug 321436](https://bugs.webkit.org/show_bug.cgi?id=321436).
- Fixed rules read it on the screen (`packages/core/src/say.ts`). Nothing is sent anywhere.
- Daybreak shows what it understood before saving. Each line can be changed or removed.
- What it could not read is kept as a note, in the words used. It never guesses a value.

## Evening Reminder

- One notification in the evening, only when the Log is empty for the day. Anything logged since waking stops it, such as the morning's sleep. A ticked Habit does not, since that is not in the Log.
- Off until it is turned on, at the bottom of the Log, for each screen on its own. Times are 7, 8, 9 or 10 pm, and it starts at 9.
- Turning it on sends one notification straight away, to show that they arrive.
- It follows the screen's time zone. It is never sent twice in a day, and one that cannot be delivered within 2 hours is dropped.
- On an iPhone it needs iOS 16.4 or later and Daybreak opened from the Home Screen.
- It passes through the browser maker's service (Apple's on an iPhone), encrypted, and holds only fixed words. No answers from the Log are in it.
- The database looks every 5 minutes (`supabase/migrations/20261225210000_evening_reminder.sql`) and calls the `evening-reminder` function only when one is due.

## Workouts

- A Workout is a named list of exercises. Each is sets and reps, a time, or part of an AMRAP.
- A day's session starts as a copy of its Workout, so changing the session never changes the Workout.
- At the end, when something changed: just this once, save as a new Workout, or change the Workout from now on.
- Each exercise shows what was done last time.
- An exercise can hold one link. Daybreak opens it where it lives and does not copy the video.
- Finishing a session ticks the Workout Habit.
- The AMRAP clock sounds as it starts, for its last three seconds and at the end. It can be muted, and the screen stays awake while it runs.

- A session is kept on the day it was done, inside that day's walks and workouts, so it saves and works offline as the Log does.
- The time there is trims a session: the AMRAP stays, then exercises in order while they fit at 2 minutes a set. One already begun is never dropped, and any can be brought back.
- A new week can start from a sample: three lifts and a class.

## Weekly Target

- A number of sessions in a week, Monday to Sunday.
- Weeks met in a row make a run. A Freeze keeps the run through a missed week, and the week does not add to it.
- A run starts with 2 Freezes. A missed week uses one by itself, and 4 weeks met earn one back, up to 2.
- No red, and no daily streak for training.
- Four sessions for now. On Today they are dots beside the Sun Dial, two on each side, with no words. A day with only its Workout Habit ticked counts as one.

## Health

- The last 7 days: one line a day from 8 pm the evening before to midnight, with sleep, workouts, walks and last caffeine on it.
- Average sleep, average weight, the Weekly Target, the Theme, and Mentions.
- Longer ranges stay on the Doctor View.

## Weekly Check-in

- One screen for a week, Monday to Sunday: workouts, days each Habit was done, and average sleep.
- Under the numbers, each open goal for the quarter and for the whole year is asked as a promise: yes, partly, no, or not due. "Not due" is for a goal that comes round less often than weekly.
- Kenny answers. Daybreak shows the numbers and does not judge a goal from them.
- From the second answer on, a goal shows how many of its last 4 answers were yes. Weeks it was not due are left out.
- One thing to change is picked for the next week, and shows on Health and on that week's check-in.
- Today offers it on Sunday, and on Monday if it was missed, until every goal is answered. With no goals, picking the change finishes it.
- A week that crosses into a new quarter goes by its Sunday.
- An answer keeps the goal's words as they were that week.

## Data

- New rows for weight and food by day, Workouts, sessions, goals, Mentions and Weekly Check-ins. The Sleep Log's table gains the fourth energy level and the "not my own bed" mark.
- Rows are locked to their owner with row level security. Health information never goes to an outside service.
- Offline works as it does in the Sleep Log.

## Out of scope for now

- Apple Health, wearables and an iPhone app.
- Reading notes with AI.
- Calorie and macro counting.
- Sharing with friends.
- Ranges past 7 days in Health, and a month view for wide screens.
- The calendar link, the import box, notes copied to Obsidian, body scan results and the year recap.
