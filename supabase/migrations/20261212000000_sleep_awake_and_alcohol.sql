-- Time awake in the night, so the hours can show time asleep beside time in
-- bed, and roughly when he woke, in his words. Alcohol joins the Evening
-- Check: how many drinks (3 means three or more) and when the last one was.

alter table public.sleep_entries
  add column awake_minutes integer check (awake_minutes between 0 and 1439),
  add column wake_times text,
  add column alcohol_drinks integer check (alcohol_drinks between 0 and 3),
  add column last_alcohol integer check (last_alcohol between 0 and 1439);
