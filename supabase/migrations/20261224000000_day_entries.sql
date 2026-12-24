-- The Log: what a day holds beyond the Sleep Log. One row per user per day,
-- where the day is Daybreak's day (it changes at 4:00 am). Every answer is
-- optional. Lists are saved whole.

create table public.day_entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  -- Pounds.
  weight numeric(4, 1) check (weight between 60 and 600),
  -- A list of { slot, note, minutes }.
  meals jsonb check (meals is null or jsonb_typeof(meals) = 'array'),
  -- Walks and workouts: a list of { kind, name, length, minutes }.
  moves jsonb check (moves is null or jsonb_typeof(moves) = 'array'),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.day_entries enable row level security;

create policy "Owner can do everything with their day entries"
  on public.day_entries for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Signed-out requests get nothing, even before row level security applies.
revoke all on public.day_entries from anon;
grant select, insert, update, delete on public.day_entries to authenticated;

-- Live sync between screens.
alter table public.day_entries replica identity full;
alter publication supabase_realtime add table public.day_entries;

-- A fourth energy level, and a mark for a night away from the usual bed.
alter table public.sleep_entries
  drop constraint sleep_entries_energy_check;
alter table public.sleep_entries
  add constraint sleep_entries_energy_check
    check (energy in ('low', 'bitLow', 'usual', 'high')),
  add column away boolean;
