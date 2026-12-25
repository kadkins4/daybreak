-- The Weekly Check-in: how a week went against the goals for its quarter.

create table public.week_checks (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The week's Monday, such as "2027-01-04".
  id text not null,
  -- A list of { id, text, kept }, one for each goal answered.
  answers jsonb not null default '[]' check (jsonb_typeof(answers) = 'array'),
  -- The one thing to change in the week that follows.
  change text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

alter table public.week_checks enable row level security;

create policy "Owner can do everything with their week checks"
  on public.week_checks for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Signed-out requests get nothing, even before row level security applies.
revoke all on public.week_checks from anon;
grant select, insert, update, delete on public.week_checks to authenticated;

-- Live sync between screens.
alter table public.week_checks replica identity full;
alter publication supabase_realtime add table public.week_checks;
