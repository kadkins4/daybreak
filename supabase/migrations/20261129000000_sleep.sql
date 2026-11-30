-- Sleep Log: one row per user per Night. The day is the date he wakes up,
-- worked out on the screen that filled the check. Clock times are minutes
-- since midnight. Every answer is optional, so a check can be saved alone.
-- Every row belongs to one user and is locked to them with row level security.

create table public.sleep_entries (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  -- Evening Check
  no_caffeine boolean,
  last_caffeine integer check (last_caffeine between 0 and 1439),
  wind_down boolean,
  -- A list of { name, dose, minutes }.
  supplements jsonb check (supplements is null or jsonb_typeof(supplements) = 'array'),
  position text check (position in ('side', 'back')),
  -- Morning Check
  lights_out integer check (lights_out between 0 and 1439),
  wake integer check (wake between 0 and 1439),
  paralysis_or_dreams boolean,
  paralysis_note text,
  wake_state text check (wake_state in ('awake', 'groggy')),
  -- Afternoon Check
  energy_dip integer check (energy_dip between 1 and 5),
  napped boolean,
  nap_minutes integer check (nap_minutes between 0 and 1439),
  note text,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- Appointment Notes, printed at the top of the Doctor View.
alter table public.settings add column appointment_notes text;

alter table public.sleep_entries enable row level security;

create policy "Owner can do everything with their sleep entries"
  on public.sleep_entries for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Signed-out requests get nothing, even before row level security applies.
revoke all on public.sleep_entries from anon;
grant select, insert, update, delete on public.sleep_entries to authenticated;

-- Live sync between screens.
alter table public.sleep_entries replica identity full;
alter publication supabase_realtime add table public.sleep_entries;
