-- Today labels each Habit with one word in capitals (WORKOUT, WATER, WALK,
-- FACE). The app does the capitals; this makes "Work out" one word, for
-- existing users and for new ones.

update public.habits set short_name = 'Workout' where short_name = 'Work out';

create or replace function public.set_up_new_user(new_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.settings (user_id) values (new_user_id)
  on conflict (user_id) do nothing;

  if not exists (select 1 from public.habits where user_id = new_user_id) then
    insert into public.habits (user_id, name, short_name, type, daily_number, position)
    values
      (new_user_id, 'Work out 20+ minutes', 'Workout', 'complete', 1, 0),
      (new_user_id, 'Water', null, 'increment', 4, 1),
      (new_user_id, 'Morning walk, 5+ minutes', 'Walk', 'complete', 1, 2),
      (new_user_id, 'Face and teeth', 'Face', 'increment', 2, 3);
  end if;
end;
$$;

revoke all on function public.set_up_new_user(uuid) from public, anon, authenticated;
