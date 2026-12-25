-- Workouts, the year's Theme and goals, Mentions and doctor visits. Each row
-- has an id made on the screen, so it can be added with no connection. A
-- day's session is not here: it is one of the day's moves in day_entries.

create table public.workouts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  name text not null,
  -- The weekdays it falls on, Monday 1 to Sunday 7.
  days integer[] not null default '{}' check (days <@ array[1, 2, 3, 4, 5, 6, 7]),
  -- A list of { id, name, kind, sets, reps, weight, minutes, link }.
  exercises jsonb not null default '[]' check (jsonb_typeof(exercises) = 'array'),
  amrap_minutes integer check (amrap_minutes between 1 and 120),
  position double precision not null default 0,
  archived boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.year_plans (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The year, such as "2027".
  id text not null,
  theme text not null default '',
  -- A list of { id, text, quarter, done }.
  goals jsonb not null default '[]' check (jsonb_typeof(goals) = 'array'),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.mentions (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  title text not null,
  note text not null default '',
  started date not null,
  -- The day it was gone. Null while it still happens.
  ended date,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.doctor_visits (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null,
  day date not null,
  -- What the doctor said.
  note text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.workouts enable row level security;
alter table public.year_plans enable row level security;
alter table public.mentions enable row level security;
alter table public.doctor_visits enable row level security;

create policy "Owner can do everything with their workouts"
  on public.workouts for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Owner can do everything with their year plans"
  on public.year_plans for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Owner can do everything with their mentions"
  on public.mentions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
create policy "Owner can do everything with their doctor visits"
  on public.doctor_visits for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Signed-out requests get nothing, even before row level security applies.
revoke all on public.workouts, public.year_plans, public.mentions,
  public.doctor_visits from anon;
grant select, insert, update, delete on public.workouts, public.year_plans,
  public.mentions, public.doctor_visits to authenticated;

-- Live sync between screens.
alter table public.workouts replica identity full;
alter table public.year_plans replica identity full;
alter table public.mentions replica identity full;
alter table public.doctor_visits replica identity full;
alter publication supabase_realtime add table public.workouts,
  public.year_plans, public.mentions, public.doctor_visits;
