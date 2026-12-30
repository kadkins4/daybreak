-- A Habit entry must belong to the Habit's own user. Before this, a signed-in
-- user who knew another user's Habit id could add an entry to it, which kept
-- the Habit's owner from saving that day.

delete from public.habit_entries as e
using public.habits as h
where h.id = e.habit_id and h.user_id <> e.user_id;

alter table public.habits
  add constraint habits_id_user unique (id, user_id);

alter table public.habit_entries
  drop constraint habit_entries_habit_id_fkey,
  add constraint habit_entries_habit_owner_fkey
    foreign key (habit_id, user_id)
    references public.habits (id, user_id) on delete cascade;
