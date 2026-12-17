-- A note about the day before a Night, in his words ("13-hour shift,
-- stressed all day"), so an unusual day can be logged and still be read in
-- context. Mood on waking is no longer asked; its column stays, unused.

alter table public.sleep_entries
  add column day_note text;
