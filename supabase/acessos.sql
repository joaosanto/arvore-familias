-- Quem é quem e registo de atividade (28-12-2026). Só acrescenta; não apaga nem altera dados da árvore.
-- Aplicar ANTES de publicar o index.html que o usa. A versão anterior da app continua a funcionar com isto aplicado.

alter table public.members
  add column if not exists person_id text,          -- quem esta conta diz ser na árvore; não dá nenhuma permissão
  add column if not exists last_seen timestamptz;

-- contas novas, ainda sem autorização, que pedem para entrar
create table public.access_requests (
  email text primary key,
  name text not null,
  note text,
  created_at timestamptz not null default now(),
  status text not null default 'pendente' check (status in ('pendente','aceite','recusado'))
);
alter table public.access_requests enable row level security;
revoke all on public.access_requests from anon, authenticated;
grant select on public.access_requests to authenticated;
create policy access_read on public.access_requests for select to authenticated
  using ((select public.my_role()) = 'admin' or email = lower((select auth.jwt()) ->> 'email'));

-- registo de atividade: só o administrador lê; ninguém escreve diretamente; guarda-se um ano
create table public.activity (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  action text not null check (action in ('entrou','pessoa','html','gedcom','json','alterou','pedido','acesso')),
  email text,
  name text,
  link_token text references public.guest_links(token) on delete set null,
  via text,
  person_id text,
  detail jsonb not null default '{}'
);
create index activity_at on public.activity (at desc);
create index activity_link on public.activity (link_token);
create index activity_email on public.activity (email, at desc);
alter table public.activity enable row level security;
revoke all on public.activity from anon, authenticated;
grant select on public.activity to authenticated;
create policy activity_read on public.activity for select to authenticated using ((select public.my_role()) = 'admin');

create function public.arv_name(p_person text) returns text language sql stable security definer set search_path to '' as
$$ select nullif(trim(concat(data->'people'->p_person->>'given', ' ', data->'people'->p_person->>'surname')), '') from public.tree where id = 1 $$;

-- o que a app regista: entradas, quem a pessoa diz ser e cópias descarregadas. Devolve false se não registou.
create function public.log_activity(p_action text, p_person text default null, p_token text default null) returns boolean
language plpgsql security definer set search_path to '' as $$
declare m public.members; g public.guest_links; nome text; who text;
begin
  if p_action is null or p_action not in ('entrou','pessoa','html','gedcom','json') then raise exception 'Registo inválido.'; end if;
  if p_token is not null then
    select * into g from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now());
    if not found then return false; end if;
    who := g.token;
  else
    select * into m from public.members where email = lower(auth.jwt() ->> 'email');
    if not found then return false; end if;
    who := m.email;
  end if;
  if p_person is not null then
    nome := public.arv_name(p_person);
    if nome is null and not exists (select 1 from public.tree where id = 1 and data->'people' ? p_person) then p_person := null; end if;
  end if;
  -- uma gravação de cada vez por conta ou link, para as contagens baterem certo
  perform pg_advisory_xact_lock(hashtext('arv_atividade:' || who));
  if p_token is null then
    if p_action = 'pessoa' then update public.members set person_id = p_person where email = m.email;
    elsif p_action = 'entrou' then update public.members set last_seen = now() where email = m.email; end if;
  end if;
  if (select count(*) from public.activity where at > now() - interval '1 day' and (email = m.email or link_token = g.token)) >= 200 then return false; end if;
  -- recarregar a página não conta como nova entrada
  if p_action = 'entrou' and exists (select 1 from public.activity a where a.action = 'entrou' and a.at > now() - interval '30 minutes'
    and (a.email = m.email or (a.link_token = g.token and a.person_id is not distinct from p_person))) then return false; end if;
  if p_action = 'pessoa' and p_person is null then return false; end if;
  insert into public.activity (action, email, name, link_token, via, person_id, detail)
    values (p_action, m.email, m.name, g.token, case when g.token is not null then coalesce(g.label, 'Link de convidado') end, coalesce(p_person, m.person_id),
      jsonb_strip_nulls(jsonb_build_object('pessoa', coalesce(nome, public.arv_name(m.person_id)))));
  delete from public.activity where at < now() - interval '1 year';
  return true;
end $$;

-- conta criada mas ainda sem autorização: deixa um pedido ao administrador (um por email; um pedido recusado não volta a abrir)
create function public.ask_access(p_name text, p_note text) returns text language plpgsql security definer set search_path to '' as $$
declare e text := lower(auth.jwt() ->> 'email'); st text;
begin
  if coalesce(e, '') = '' then raise exception 'Entre primeiro com a sua conta.'; end if;
  if exists (select 1 from public.members where email = e) then return 'aceite'; end if;
  p_name := left(trim(coalesce(p_name, '')), 80); p_note := nullif(left(trim(coalesce(p_note, '')), 300), '');
  if p_name = '' then raise exception 'Escreva o seu nome.'; end if;
  select status into st from public.access_requests where email = e;
  if st = 'recusado' then return st; end if;
  if st is null and (select count(*) from public.access_requests where status = 'pendente') >= 200 then raise exception 'Há muitos pedidos à espera. Tente mais tarde.'; end if;
  insert into public.access_requests (email, name, note) values (e, p_name, p_note)
    on conflict (email) do update set name = excluded.name, note = excluded.note, status = 'pendente';
  if st is distinct from 'pendente' then insert into public.activity (action, email, name) values ('acesso', e, p_name); end if;
  return 'pendente';
end $$;

create function public.decide_access(p_email text, p_role text) returns text language plpgsql security definer set search_path to '' as $$
declare q public.access_requests;
begin
  if coalesce(public.my_role(), '') <> 'admin' then raise exception 'Só o administrador decide quem entra.'; end if;
  select * into q from public.access_requests where email = p_email and status = 'pendente' for update;
  if not found then return 'ja'; end if;
  if p_role is null then update public.access_requests set status = 'recusado' where email = p_email; return 'recusado'; end if;
  if p_role not in ('viewer','approver','editor') then raise exception 'Acesso inválido.'; end if;
  insert into public.members (email, role, name) values (q.email, p_role, q.name) on conflict (email) do nothing;
  update public.access_requests set status = 'aceite' where email = p_email;
  return 'aceite';
end $$;

-- ---------- alterações à árvore ----------
-- junta à última linha da mesma pessoa (30 minutos), porque a app grava sozinha a cada mudança; guarda no máximo 100 nomes por tipo
create function public.arv_act_change(who text, k text, m jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare a public.activity; o jsonb;
begin
  if m is null or m = '{}'::jsonb then return; end if;
  who := coalesce(who, 'desconhecido');
  select * into a from public.activity where action = 'alterou' and email = who and at > now() - interval '30 minutes' order by at desc limit 1 for update;
  if not found then insert into public.activity (action, email, name) values ('alterou', who, (select name from public.members where email = who)) returning * into a; end if;
  if k = 'mudou' then m := m - array(select jsonb_object_keys(coalesce(a.detail->'novo', '{}'))); end if;
  o := coalesce(a.detail->k, '{}') || m;
  update public.activity set at = now(), detail = a.detail || jsonb_build_object(k,
      (select coalesce(jsonb_object_agg(key, value), '{}') from (select key, value from jsonb_each(o) limit 100) x))
    || case when (select count(*) from jsonb_object_keys(o)) > 100 then jsonb_build_object('mais', true) else '{}' end where id = a.id;
end $$;

create function public.arv_log_tree() returns trigger language plpgsql security definer set search_path to '' as $$
declare who text := coalesce(lower(auth.jwt() ->> 'email'), new.updated_by); r record;
begin
  for r in select t.k, jsonb_object_agg(t.id, t.nome) m from (
      select case when o.key is null then 'novo' when n.key is null then 'saiu' else 'mudou' end k, coalesce(n.key, o.key) id,
        coalesce(nullif(trim(concat(coalesce(n.value, o.value)->>'given', ' ', coalesce(n.value, o.value)->>'surname')), ''), 'Sem nome') nome
      from jsonb_each(coalesce(old.data->'people', '{}')) o full join jsonb_each(coalesce(new.data->'people', '{}')) n on n.key = o.key
      where n.value is distinct from o.value) t group by t.k order by case t.k when 'novo' then 0 else 1 end loop
    perform public.arv_act_change(who, r.k, r.m);
  end loop;
  return null;
exception when others then return null; -- o registo nunca pode impedir uma gravação da árvore
end $$;
create trigger tree_activity after update of data on public.tree for each row when (old.data is distinct from new.data) execute function public.arv_log_tree();

create function public.arv_log_photo() returns trigger language plpgsql security definer set search_path to '' as $$
declare id text; who text := lower(auth.jwt() ->> 'email');
begin
  if tg_op = 'DELETE' then id := old.person_id; else id := new.person_id; end if;
  if tg_op = 'UPDATE' and new.data is not distinct from old.data then return null; end if;
  perform public.arv_act_change(coalesce(who, 'regra automática'), 'foto', jsonb_build_object(id, coalesce(public.arv_name(id), 'Sem nome')));
  return null;
exception when others then return null;
end $$;
create trigger photos_activity after insert or update or delete on public.photos for each row execute function public.arv_log_photo();

create function public.arv_log_request() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  insert into public.activity (action, email, name, link_token, via, detail)
    values ('pedido', new.by_email, new.by_name, new.link_token, case when new.link_token is not null then new.via end, jsonb_build_object('sobre', new.person_name));
  return null;
exception when others then return null;
end $$;
create trigger requests_activity after insert on public.change_requests for each row execute function public.arv_log_request();

revoke execute on function public.arv_name(text), public.arv_act_change(text,text,jsonb), public.arv_log_tree(), public.arv_log_photo(), public.arv_log_request(),
  public.log_activity(text,text,text), public.ask_access(text,text), public.decide_access(text,text) from public, anon, authenticated;
grant execute on function public.log_activity(text,text,text) to anon, authenticated;
grant execute on function public.ask_access(text,text), public.decide_access(text,text) to authenticated;
