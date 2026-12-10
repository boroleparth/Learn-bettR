-- Learn-bettR step 2b: one table holds every synced row of every user.
-- Run once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.

create table if not exists public.user_rows (
  user_id    uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  tbl        text   not null check (tbl in ('cardState', 'reviewLog', 'conceptState', 'bookmarks', 'flags', 'settings')),
  key        text   not null,
  data       jsonb  not null,
  updated_at bigint not null,                -- the device's updatedAt (ms); latest wins
  server_at  timestamptz not null default clock_timestamp(),  -- set by the server, used for pulls
  primary key (user_id, tbl, key)
);

create index if not exists user_rows_pull on public.user_rows (user_id, server_at);

alter table public.user_rows enable row level security;

drop policy if exists "own rows" on public.user_rows;
create policy "own rows" on public.user_rows
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Stamp server_at, and ignore an update that is older than the stored row,
-- so a device that was offline can never overwrite newer progress.
create or replace function public.user_rows_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;
  new.server_at := clock_timestamp();
  return new;
end $$;

drop trigger if exists user_rows_stamp on public.user_rows;
create trigger user_rows_stamp before insert or update on public.user_rows
  for each row execute function public.user_rows_stamp();

-- For the owner: every user's open flags, to feed the review queue.
-- Read it in the SQL Editor:  select * from public.all_flags;
create or replace view public.all_flags with (security_invoker = true) as
  select u.email, r.data ->> 'cardId' as card_id, r.data ->> 'reason' as reason,
         to_timestamp((r.data ->> 'createdAt')::bigint / 1000) as flagged_at
  from public.user_rows r join auth.users u on u.id = r.user_id
  where r.tbl = 'flags' and not coalesce((r.data ->> 'deleted')::boolean, false)
  order by flagged_at desc;
revoke all on public.all_flags from anon, authenticated;
