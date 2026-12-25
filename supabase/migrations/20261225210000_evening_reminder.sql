-- The Evening Reminder: one notification in the evening, only when the Log
-- has nothing for the day. A job here looks every five minutes and calls the
-- evening-reminder function when one is due, and the function sends it.

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- One row per screen that asked for the reminder.
create table public.evening_reminders (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- Where the screen's browser maker takes notifications for it. Only the
  -- known ones, because the function sends a request to this address.
  endpoint text not null check (
    endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'
  ),
  -- The screen's keys, so that only it can read what is sent.
  p256dh text not null,
  auth text not null,
  -- Minutes since midnight in the screen's time zone, 5:00 to 11:00 pm.
  minutes integer not null default 1260 check (minutes between 1020 and 1380),
  -- A zone the database does not know is refused here.
  time_zone text not null check (
    (timestamptz '2026-01-01 00:00Z' at time zone time_zone) is not null
  ),
  -- The last day a reminder went out, so there is never a second one.
  last_sent_day date,
  updated_at timestamptz not null default now(),
  primary key (user_id, endpoint)
);

alter table public.evening_reminders enable row level security;

create policy "Owner can do everything with their evening reminders"
  on public.evening_reminders for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Signed-out requests get nothing, even before row level security applies.
revoke all on public.evening_reminders from anon;
grant select, insert, update, delete on public.evening_reminders
  to authenticated, service_role;

-- What the job and the function share. One row, and no screen can read it.
-- The function fills in its address and its keys the first time it is used,
-- so there is nothing to set by hand.
create table public.reminder_server (
  only_row boolean primary key default true check (only_row),
  -- Proves to the function that the job is the one calling.
  token text not null
    default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  url text,
  public_key text,
  private_key text
);

alter table public.reminder_server enable row level security;
revoke all on public.reminder_server from anon, authenticated;
grant select, update on public.reminder_server to service_role;
insert into public.reminder_server default values;

-- True when an answer holds something. An emptied list or note does not.
create function public.any_answer(answers jsonb)
returns boolean language sql immutable set search_path = ''
as $$
  select exists (
    select 1 from jsonb_each(answers)
    where value not in ('null', '[]', '""')
  );
$$;

-- True when the Log has anything for a day. As in packages/core/src/log.ts,
-- what comes before the next sleep is kept on tomorrow's Night.
create function public.day_is_logged(owner uuid, log_day date)
returns boolean language sql stable set search_path = ''
as $$
  with evening as (
    select array[
      'no_caffeine', 'last_caffeine', 'wind_down', 'supplements',
      'alcohol_drinks', 'last_alcohol', 'day_note', 'position'
    ] as fields
  )
  select exists (
    select 1 from public.day_entries as d
    where d.user_id = owner and d.day = log_day
      and public.any_answer(to_jsonb(d) - array['user_id', 'day', 'updated_at'])
  ) or exists (
    select 1 from public.sleep_entries as n, evening
    where n.user_id = owner and n.day = log_day
      and public.any_answer(
        to_jsonb(n) - array['user_id', 'day', 'updated_at'] - evening.fields
      )
  ) or exists (
    select 1 from public.sleep_entries as n, evening
    where n.user_id = owner and n.day = log_day + 1
      and (
        -- No supplements is an answer too, and is saved as an empty list.
        n.supplements is not null
        or public.any_answer((
          select jsonb_object_agg(key, value) from jsonb_each(to_jsonb(n))
          where key = any (evening.fields)
        ))
      )
  );
$$;

-- Reminders to send at a moment: within the hour after their time, not sent
-- yet that day, and nothing in the Log. The day changes at 4:00 am.
create function public.due_evening_reminders(moment timestamptz)
returns setof public.evening_reminders
language sql stable set search_path = ''
as $$
  select r.*
  from public.evening_reminders as r
  cross join lateral (
    select moment at time zone r.time_zone as clock
  ) as here
  cross join lateral (
    select (here.clock - interval '4 hours')::date as today,
      extract(hour from here.clock) * 60 + extract(minute from here.clock)
        as minutes
  ) as local
  where local.minutes >= r.minutes
    and local.minutes < r.minutes + 60
    and r.last_sent_day is distinct from local.today
    and not public.day_is_logged(r.user_id, local.today);
$$;

-- Marks what is due as sent and hands it to the function. It runs as the
-- owner, so the function itself never needs to read the Log.
create function public.claim_evening_reminders()
returns setof public.evening_reminders
language sql volatile security definer set search_path = ''
as $$
  update public.evening_reminders as r
  set last_sent_day =
    ((now() at time zone r.time_zone) - interval '4 hours')::date
  from public.due_evening_reminders(now()) as due
  where r.user_id = due.user_id and r.endpoint = due.endpoint
    and r.last_sent_day is not distinct from due.last_sent_day
  returning r.*;
$$;

-- Calls the function, and only when there is something to send.
create function public.ring_evening_reminders()
returns void language sql volatile set search_path = ''
as $$
  select net.http_post(
    url := server.url || '/functions/v1/evening-reminder',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-reminder-token', server.token
    ),
    body := '{"action": "send"}'::jsonb
  )
  from public.reminder_server as server
  where server.url is not null
    and exists (select 1 from public.due_evening_reminders(now()));
$$;

revoke all on function public.any_answer(jsonb),
  public.day_is_logged(uuid, date),
  public.due_evening_reminders(timestamptz),
  public.claim_evening_reminders(),
  public.ring_evening_reminders()
  from public, anon, authenticated;
grant execute on function public.claim_evening_reminders() to service_role;

select cron.schedule(
  'evening-reminder',
  '*/5 * * * *',
  'select public.ring_evening_reminders()'
);
