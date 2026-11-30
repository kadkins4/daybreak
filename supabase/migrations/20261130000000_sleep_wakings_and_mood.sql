-- Morning Check additions: whether he slept through, and if not how often he
-- woke, why, and whether he got back to sleep easily. Also his mood on waking.
-- Starting sleep position is no longer asked. Its column stays, unused.

alter table public.sleep_entries
  add column slept_through boolean,
  add column wake_count text check (wake_count in ('once', 'few', 'many')),
  add column wake_reasons text[] check (
    wake_reasons <@ array['bathroom', 'noise', 'dream', 'discomfort', 'none', 'other']
  ),
  add column back_to_sleep boolean,
  add column mood text check (mood in ('refreshed', 'fine', 'frustrated', 'anxious'));
