-- Heartbeat for the keep-alive workflow (.github/workflows/keep-supabase-alive.yml).
-- Run once in the Supabase SQL Editor BEFORE pushing the new workflow
-- (the workflow calls keep_alive() and fails if the function doesn't exist).
--
-- Why: the Free plan pauses a project after 7 days without "sufficient activity".
-- A daily anon read on "Reports" (and on ByteShop's products, which returns rows)
-- was not enough: both projects got the warning on 2026-12-04 and were paused on
-- 2026-12-05. A write is a real transaction, which is what Supabase staff say the
-- detector counts. The function only touches one row of its own table, so anon
-- gets no access to any app data.


-- ============================================================
-- 1. Table: a single row, no direct access for the Data API
-- ============================================================
begin;

create table if not exists public.heartbeat (
  id smallint primary key default 1 check (id = 1),   -- at most one row
  beat_at timestamptz not null default now(),
  beats bigint not null default 0
);

-- RLS on with no policies: anon/authenticated can't read or write it directly.
-- No grants either (new tables in "public" get none since 2026-10-30).
alter table public.heartbeat enable row level security;
revoke all on public.heartbeat from anon, authenticated;

insert into public.heartbeat (id) values (1)
on conflict (id) do nothing;


-- ============================================================
-- 2. Function: the only thing the workflow is allowed to call
-- ============================================================
create or replace function public.keep_alive()
returns timestamptz
language sql
security definer          -- runs as the owner, so RLS on heartbeat doesn't block it
set search_path = ''      -- recommended for security definer: no schema hijacking
as $$
  update public.heartbeat
     set beat_at = now(),
         beats = beats + 1
   where id = 1
  returning beat_at;
$$;

-- Explicit grants instead of relying on defaults: only anon (the key in the secret).
revoke execute on function public.keep_alive() from public, authenticated;
grant execute on function public.keep_alive() to anon;

commit;


-- ============================================================
-- 3. Check (run after the first workflow run)
-- ============================================================
-- select beat_at, beats from public.heartbeat;
-- beats should go up by one per workflow run.
