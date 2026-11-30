-- "Paralysis or intense dreams" becomes two marks for the night, sleep
-- paralysis and an intense dream, plus any dreams he remembers in his words.
-- The 1 to 5 energy dip becomes three levels. Sleep paralysis is also a
-- reason for waking. The old columns stay, unused.

alter table public.sleep_entries
  add column sleep_paralysis boolean,
  add column intense_dream boolean,
  add column dreams text,
  add column energy text check (energy in ('low', 'usual', 'high'));

alter table public.sleep_entries
  drop constraint sleep_entries_wake_reasons_check;
alter table public.sleep_entries
  add constraint sleep_entries_wake_reasons_check check (
    wake_reasons <@ array[
      'bathroom', 'noise', 'dream', 'discomfort', 'paralysis', 'none', 'other'
    ]
  );
