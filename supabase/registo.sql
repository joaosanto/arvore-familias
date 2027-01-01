-- Registo das alterações, campo a campo: o que estava e o que ficou (28-12-2026). Corre depois de email-pedidos.sql.
-- Só o administrador lê; ninguém escreve diretamente; guarda-se um ano, como a atividade.
create table public.change_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  kind text not null check (kind in ('novo','mudou','saiu','foto','muitas')),
  person_id text,
  person_name text,
  fields jsonb not null default '{}',       -- {"campo": [antes, depois]}
  email text,
  name text,
  via text,
  decided_by text,
  request_id uuid references public.change_requests(id) on delete set null
);
create index change_log_at on public.change_log (at desc);
create index change_log_request on public.change_log (request_id);
alter table public.change_log enable row level security;
revoke all on public.change_log from anon, authenticated;
grant select on public.change_log to authenticated;
create policy change_log_read on public.change_log for select to authenticated using ((select public.my_role()) = 'admin');

-- os dados de uma pessoa em texto; pai, mãe e cônjuges pelo nome
create function public.arv_flat(p jsonb, ppl jsonb) returns jsonb language sql stable set search_path to '' as $$
  select coalesce(jsonb_object_agg(k, v) filter (where v <> ''), '{}') from (
    select f k, coalesce(public.arv_get(p, f), '') v from unnest(array['given','surname','sex','birth.date','birth.place','death.date','death.place','dead','loss','notes']) f
    union all select f, coalesce(trim(concat(ppl->(p->>f)->>'given', ' ', ppl->(p->>f)->>'surname')), '') from unnest(array['father','mother']) f
    union all select 'spouses', coalesce((select string_agg(trim(concat(ppl->x->>'given', ' ', ppl->x->>'surname')), ', ' order by n)
      from jsonb_array_elements_text(case when jsonb_typeof(p->'spouses') = 'array' then p->'spouses' else '[]' end) with ordinality s(x, n)), '')) t $$;

create function public.arv_diff(o jsonb, n jsonb) returns jsonb language sql immutable set search_path to '' as $$
  select coalesce(jsonb_object_agg(k, jsonb_build_array(left(coalesce(o->>k, ''), 3000), left(coalesce(n->>k, ''), 3000))), '{}')
  from (select jsonb_object_keys(o) k union select jsonb_object_keys(n)) x where o->>k is distinct from n->>k $$;

create function public.arv_log(p_kind text, p_id text, p_name text, p_fields jsonb, p_who text) returns void language plpgsql security definer set search_path to '' as $$
declare q public.change_requests; rid text := nullif(current_setting('arvore.pedido', true), ''); quem text := coalesce(lower(auth.jwt() ->> 'email'), p_who);
begin
  if rid is not null then select * into q from public.change_requests where id = rid::uuid; end if;
  insert into public.change_log (kind, person_id, person_name, fields, email, name, via, decided_by, request_id)
  values (p_kind, p_id, coalesce(nullif(trim(p_name), ''), 'Sem nome'), p_fields,
    case when q.id is null then quem else q.by_email end,
    case when q.id is null then (select m.name from public.members m where m.email = quem) else q.by_name end,
    q.via, case when q.id is null then null else coalesce(p_who, quem) end, q.id);
end $$;

create function public.arv_log_fields() returns trigger language plpgsql security definer set search_path to '' as $$
declare a jsonb := coalesce(old.data->'people', '{}'); b jsonb := coalesce(new.data->'people', '{}'); ppl jsonb; r record; d jsonb; n int; x text;
begin
  select count(*) into n from jsonb_each(a) o full join jsonb_each(b) w on w.key = o.key where w.value is distinct from o.value;
  if n > 300 then perform public.arv_log('muitas', null, n || ' pessoas', '{}', new.updated_by);
  else
    ppl := a || b;
    for r in select coalesce(w.key, o.key) id, o.value ov, w.value nv from jsonb_each(a) o full join jsonb_each(b) w on w.key = o.key where w.value is distinct from o.value loop
      d := public.arv_diff(case when r.ov is null then '{}' else public.arv_flat(r.ov, ppl) end, case when r.nv is null then '{}' else public.arv_flat(r.nv, ppl) end);
      if r.ov is not null and r.nv is not null and d = '{}'::jsonb then continue; end if;
      perform public.arv_log(case when r.ov is null then 'novo' when r.nv is null then 'saiu' else 'mudou' end, r.id, concat(coalesce(r.nv, r.ov)->>'given', ' ', coalesce(r.nv, r.ov)->>'surname'), d, new.updated_by);
    end loop;
    for r in select coalesce(w.key, o.key) id, o.value ov, w.value nv from jsonb_each(coalesce(old.data->'marriages', '{}')) o full join jsonb_each(coalesce(new.data->'marriages', '{}')) w on w.key = o.key where w.value is distinct from o.value limit 300 loop
      select coalesce(jsonb_object_agg('casamento.' || k, v), '{}') into d from jsonb_each(public.arv_diff(
        (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each_text(coalesce(r.ov, '{}')) where value <> ''), (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each_text(coalesce(r.nv, '{}')) where value <> ''))) e(k, v);
      if d = '{}'::jsonb then continue; end if;
      select string_agg(trim(concat(ppl->i->>'given', ' ', ppl->i->>'surname')), ' e ' order by o) into x from unnest(string_to_array(r.id, '|')) with ordinality u(i, o);
      perform public.arv_log('mudou', split_part(r.id, '|', 1), x, d, new.updated_by);
    end loop;
  end if;
  delete from public.change_log where at < now() - interval '1 year';
  return null;
exception when others then return null; -- o registo nunca pode impedir uma gravação da árvore
end $$;
create trigger tree_change_log after update of data on public.tree for each row when (old.data is distinct from new.data) execute function public.arv_log_fields();

-- as fotografias antigas já ficam em photos_history; aqui só se diz o que aconteceu
create function public.arv_log_photo_change() returns trigger language plpgsql security definer set search_path to '' as $$
declare pid text;
begin
  if tg_op = 'DELETE' then pid := old.person_id; else pid := new.person_id; end if;
  if tg_op = 'UPDATE' and new.data is not distinct from old.data then return null; end if;
  perform public.arv_log('foto', pid, public.arv_name(pid), jsonb_build_object('photo', case tg_op when 'INSERT' then '["","nova"]'::jsonb when 'DELETE' then '["tinha",""]'::jsonb else '["tinha","outra"]'::jsonb end),
    case when nullif(current_setting('arvore.pedido', true), '') is not null then 'regra automática' end);
  return null;
exception when others then return null;
end $$;
create trigger photos_change_log after insert or update or delete on public.photos for each row execute function public.arv_log_photo_change();

create or replace function public.arv_apply(q public.change_requests, fields text[], who text) returns void language plpgsql security definer set search_path to '' as $$
declare t jsonb; ppl jsonb; p jsonb; n jsonb; f text; nid text; rel text; other text; o jsonb;
begin
  perform set_config('arvore.pedido', q.id::text, true); -- para o registo saber quem pediu
  select data into t from public.tree where id = 1;
  ppl := t->'people'; p := ppl->q.person_id;
  if p is null then raise exception 'Esta pessoa já não está na árvore.'; end if;
  if q.kind = 'edit' then
    foreach f in array fields loop
      if f = 'photo' then
        insert into public.photos (person_id, data) values (q.person_id, q.payload->>'photo')
          on conflict (person_id) do update set data = excluded.data, updated_at = now();
      else p := public.arv_set(p, f, q.payload->>f); end if;
    end loop;
    ppl := jsonb_set(ppl, array[q.person_id], p);
  elsif q.kind = 'add' then
    rel := q.payload->>'rel'; nid := 'p' || replace(q.id::text, '-', '');
    n := jsonb_build_object('id', nid, 'given', '', 'surname', '', 'sex', 'U', 'birth', null, 'death', null, 'father', null, 'mother', null, 'spouses', '[]'::jsonb, 'notes', '');
    foreach f in array fields loop
      if f not in ('rel','photo') then n := public.arv_set(n, f, q.payload->>f); end if;
    end loop;
    if rel in ('father','mother') then
      if ppl ? coalesce(p->>rel, '') then raise exception 'Esta pessoa já tem % na árvore.', case rel when 'father' then 'pai' else 'mãe' end; end if;
      n := jsonb_set(n, '{sex}', to_jsonb(case rel when 'father' then 'M' else 'F' end));
      p := jsonb_set(p, array[rel], to_jsonb(nid));
      other := p->>(case rel when 'father' then 'mother' else 'father' end);
    elsif rel = 'spouse' then other := q.person_id;
    else
      f := case when p->>'sex' = 'F' then 'mother' else 'father' end;
      n := jsonb_set(n, array[f], to_jsonb(q.person_id));
      if jsonb_array_length(coalesce(p->'spouses','[]')) = 1 and ppl ? (p->'spouses'->>0) then
        n := jsonb_set(n, array[case f when 'mother' then 'father' else 'mother' end], p->'spouses'->0); end if;
    end if;
    ppl := jsonb_set(ppl, array[q.person_id], p);
    if other is not null and ppl ? other then
      o := ppl->other; n := jsonb_set(n, '{spouses}', jsonb_build_array(other));
      ppl := jsonb_set(ppl, array[other], jsonb_set(o, '{spouses}', coalesce(o->'spouses','[]') || to_jsonb(nid)));
    end if;
    ppl := jsonb_set(ppl, array[nid], n, true);
    if 'photo' = any(fields) then insert into public.photos (person_id, data) values (nid, q.payload->>'photo'); end if;
  else perform set_config('arvore.pedido', '', true); return; end if;
  update public.tree set data = jsonb_set(t, '{people}', ppl), rev = greatest(rev + 1, (extract(epoch from clock_timestamp()) * 1000)::bigint), updated_at = now(), updated_by = who where id = 1;
  perform set_config('arvore.pedido', '', true);
end $$;

-- o que já tinha sido aceite nos pedidos
insert into public.change_log (at, kind, person_id, person_name, fields, email, name, via, decided_by, request_id)
select q.decided_at, case when q.kind = 'add' then 'novo' else 'mudou' end, case when q.kind = 'add' then 'p' || replace(q.id::text, '-', '') else q.person_id end,
  case when q.kind = 'add' then trim(concat(q.payload->>'given', ' ', q.payload->>'surname')) else q.person_name end,
  (select coalesce(jsonb_object_agg(k, case when k = 'photo' then '["","nova"]'::jsonb else jsonb_build_array(coalesce(q.before->>k, ''), q.payload->>k) end), '{}') from unnest(q.accepted) k),
  q.by_email, q.by_name, q.via, q.decided_by, q.id
from public.change_requests q where q.status in ('aceite','parcial') and q.kind in ('edit','add') order by q.decided_at;

revoke execute on function public.arv_flat(jsonb,jsonb), public.arv_diff(jsonb,jsonb), public.arv_log(text,text,text,jsonb,text), public.arv_log_fields(), public.arv_log_photo_change() from public, anon, authenticated;
