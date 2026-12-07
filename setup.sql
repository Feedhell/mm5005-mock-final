create table if not exists public.scores (
  board text not null,
  uid text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (board, uid),
  constraint data_small check (octet_length(data::text) < 30000)
);
alter table public.scores enable row level security;
create policy "read all" on public.scores for select to anon using (true);
create policy "insert" on public.scores for insert to anon with check (true);
create policy "update" on public.scores for update to anon using (true) with check (true);
grant select, insert, update on public.scores to anon;
