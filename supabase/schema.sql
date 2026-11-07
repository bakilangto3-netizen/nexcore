-- Run this script in the Supabase SQL Editor to enable per-account cloud saves.
-- This table stores only game progress, not passwords or sensitive account data.

create table if not exists public.game_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  coins numeric not null default 84 check (coins >= 0),
  cores integer not null default 9 check (cores >= 1),
  clock numeric not null default 2.6 check (clock >= 0),
  cooling integer not null default 2 check (cooling >= 0),
  power integer not null default 1 check (power >= 1),
  total_earned numeric not null default 84 check (total_earned >= 0),
  total_clicks integer not null default 0 check (total_clicks >= 0),
  updated_at timestamptz not null default now()
);

alter table public.game_saves enable row level security;

drop policy if exists "Players can read their own save" on public.game_saves;
create policy "Players can read their own save"
  on public.game_saves for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Players can create their own save" on public.game_saves;
create policy "Players can create their own save"
  on public.game_saves for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Players can update their own save" on public.game_saves;
create policy "Players can update their own save"
  on public.game_saves for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
