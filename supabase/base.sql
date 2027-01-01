-- Tabelas de partida: árvore, fotografias, contas e links. Corre em primeiro; a ordem toda está em montar.mjs.
create table public.tree (id integer primary key check (id=1), data jsonb not null default '{}', rev bigint not null default 0, updated_at timestamptz not null default now(), updated_by text);
create table public.photos (person_id text primary key, data text not null, updated_at timestamptz not null default now());
create table public.photos_history (id bigint generated always as identity primary key, person_id text not null, data text not null, saved_at timestamptz not null default now(), saved_by text);
create table public.members (email text primary key check (email=lower(email)), role text not null constraint members_role_check check (role = any(array['viewer','editor','admin'])), name text, added_at timestamptz not null default now());
create table public.guest_links (token text primary key default replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''), label text, expires_at timestamptz, revoked boolean not null default false, created_at timestamptz not null default now(), created_by text default lower(auth.jwt()->>'email'));
create table public.tree_history (id bigserial primary key, data jsonb not null, rev bigint, saved_at timestamptz not null default now(), saved_by text);
alter table tree enable row level security; alter table photos enable row level security; alter table members enable row level security; alter table guest_links enable row level security; alter table tree_history enable row level security;
create function public.my_role() returns text language sql stable security definer set search_path to 'public' as $$ select role from public.members where email = lower(auth.jwt() ->> 'email') $$;
create policy a on tree for select to public using (my_role() is not null); create policy b on tree for update to public using (my_role() in ('editor','admin')) with check (my_role() in ('editor','admin'));
create policy c on members for select to public using (email = lower(auth.jwt()->>'email') or my_role()='admin');
create policy d on guest_links for all to public using (my_role()='admin') with check (my_role()='admin');
create policy e on photos for select to public using (my_role() is not null);
create policy e2 on photos for insert to public with check (my_role() in ('editor','admin')); create policy e3 on photos for update to public using (my_role() in ('editor','admin')) with check (my_role() in ('editor','admin')); create policy e4 on photos for delete to public using (my_role() in ('editor','admin'));
create policy c2 on members for insert to public with check (my_role()='admin'); create policy c3 on members for update to public using (my_role()='admin') with check (my_role()='admin'); create policy c4 on members for delete to public using (my_role()='admin');
create policy h on tree_history for select to public using (my_role()='admin');
create table public.user_views (email text primary key default lower(auth.jwt()->>'email'), views jsonb not null default '[]', updated_at timestamptz not null default now());
alter table user_views enable row level security; create policy v on user_views for all to public using (email = lower(auth.jwt()->>'email')) with check (email = lower(auth.jwt()->>'email'));
grant select,insert,update,delete on user_views to authenticated;
create function public.save_tree(p_data jsonb, p_old_rev bigint, p_new_rev bigint) returns bigint language plpgsql set search_path to 'public' as $$ declare n int; begin
 update public.tree set data = p_data, rev = p_new_rev, updated_at = now(), updated_by = lower(auth.jwt() ->> 'email') where id = 1 and rev = p_old_rev; get diagnostics n = row_count; if n = 0 then return -1; end if; return p_new_rev; end $$;
grant select, update on tree to authenticated; grant select,insert,update,delete on photos, members, guest_links to authenticated; grant select on tree_history to authenticated;
create function public.snapshot_tree() returns trigger language plpgsql security definer set search_path to 'public' as $$ begin
 if old.data <> '{}'::jsonb and not exists (select 1 from public.tree_history where saved_at > now() - interval '1 hour') then insert into public.tree_history(data, rev, saved_by) values (old.data, old.rev, old.updated_by);
  delete from public.tree_history where id not in (select id from public.tree_history order by id desc limit 60); end if; return new; end $$;
create trigger tree_snapshot before update on tree for each row execute function snapshot_tree();
create function public.snapshot_photo() returns trigger language plpgsql security definer set search_path to '' as $$ begin
 if tg_op = 'DELETE' or new.data is distinct from old.data then insert into public.photos_history (person_id, data, saved_by) values (old.person_id, old.data, lower(auth.jwt() ->> 'email')); end if; return null; end $$;
create trigger photos_snapshot after update or delete on photos for each row execute function snapshot_photo();
create function public.guest_tree(p_token text) returns jsonb language sql as $$ select null::jsonb $$;
insert into public.tree(id) values (1);
-- Uma base Supabase nova dá tudo a toda a gente por defeito: aqui fica só o que é preciso
alter table public.photos_history enable row level security; create policy ph on public.photos_history for select to authenticated using (my_role()='admin');
revoke all on public.tree, public.tree_history, public.photos, public.photos_history, public.members, public.guest_links, public.user_views from anon, authenticated;
grant select, update on public.tree to authenticated; grant select on public.tree_history, public.photos_history to authenticated;
grant select, insert, update, delete on public.photos, public.members, public.guest_links, public.user_views to authenticated;
revoke all on function public.my_role(), public.save_tree(jsonb, bigint, bigint), public.snapshot_tree(), public.snapshot_photo() from public, anon, authenticated;
grant execute on function public.my_role(), public.save_tree(jsonb, bigint, bigint) to authenticated;
