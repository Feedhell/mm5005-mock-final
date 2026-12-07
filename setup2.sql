-- Lock the leaderboard: everyone can read; a browser can only change its own row; the admin can change any row.
create table if not exists public.owners (board text not null, uid text not null, secret_hash text not null, primary key (board, uid));
alter table public.owners enable row level security;
create table if not exists public.admin_cfg (id int primary key default 1, pw_hash text not null);
alter table public.admin_cfg enable row level security;
revoke all on public.owners from anon, authenticated;
revoke all on public.admin_cfg from anon, authenticated;

drop policy if exists "insert" on public.scores;
drop policy if exists "update" on public.scores;
revoke insert, update, delete on public.scores from anon, authenticated;
delete from public.scores;  -- clears the test rows

insert into public.admin_cfg (id, pw_hash) values (1, '15f8fbc22b160d82083b3d48c99bdedf8951fbc645405b9ffdace00e3a7b6525')
on conflict (id) do update set pw_hash = excluded.pw_hash;

create or replace function public.is_admin(p_pw text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admin_cfg where pw_hash = encode(sha256(convert_to(coalesce(p_pw,''), 'UTF8')), 'hex'))
$$;

create or replace function public.save_runs(p_board text, p_uid text, p_secret text, p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare oh text; adm boolean := public.is_admin(p_secret);
begin
  if p_board is null or p_uid is null or length(p_uid) > 80 or p_data is null or octet_length(p_data::text) >= 30000 then
    raise exception 'bad input';
  end if;
  select secret_hash into oh from owners where board = p_board and uid = p_uid;
  if oh is null then
    if exists (select 1 from scores where board = p_board and uid = p_uid) then
      if not adm then raise exception 'not allowed'; end if;
    else
      if adm or p_secret is null or length(p_secret) < 32 then raise exception 'not allowed'; end if;
      insert into owners values (p_board, p_uid, encode(sha256(convert_to(p_secret, 'UTF8')), 'hex'));
    end if;
  elsif oh <> encode(sha256(convert_to(coalesce(p_secret,''), 'UTF8')), 'hex') and not adm then
    raise exception 'not allowed';
  end if;
  insert into scores (board, uid, data, updated_at) values (p_board, p_uid, p_data, now())
  on conflict (board, uid) do update set data = excluded.data, updated_at = now();
end $$;

revoke all on function public.save_runs(text, text, text, jsonb) from public;
revoke all on function public.is_admin(text) from public;
grant execute on function public.save_runs(text, text, text, jsonb) to anon;
grant execute on function public.is_admin(text) to anon;
