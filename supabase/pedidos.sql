-- Pedidos de modificação por link (24-12-2026). Só acrescenta; não apaga nem altera dados da árvore.

alter table public.guest_links
  add column if not exists can_suggest boolean not null default false,
  add column if not exists trusted boolean not null default false,
  add column if not exists hide_living boolean not null default true;

alter table public.members add column if not exists trusted boolean not null default false;
alter table public.members drop constraint if exists members_role_check;
alter table public.members add constraint members_role_check check (role in ('viewer','approver','editor','admin'));

create table public.tree_settings (
  id integer primary key default 1 check (id = 1),
  auto_accept boolean not null default false
);
insert into public.tree_settings (id) values (1);
alter table public.tree_settings enable row level security;
revoke all on public.tree_settings from anon, authenticated;
grant select, update on public.tree_settings to authenticated;
create policy settings_read on public.tree_settings for select to authenticated using ((select public.my_role()) in ('admin','editor','approver'));
create policy settings_write on public.tree_settings for update to authenticated using ((select public.my_role()) = 'admin') with check ((select public.my_role()) = 'admin');

create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('edit','add','text')),
  person_id text not null,
  person_name text,
  payload jsonb not null,
  before jsonb,
  source text,
  by_name text not null,
  by_email text,
  link_token text references public.guest_links(token) on delete set null,
  via text,
  status text not null default 'pendente' check (status in ('pendente','aceite','parcial','recusado')),
  auto boolean not null default false,
  accepted text[],
  decided_by text,
  decided_at timestamptz,
  answer text
);
create index change_requests_status on public.change_requests (status, created_at desc);
create index change_requests_link on public.change_requests (link_token);
alter table public.change_requests enable row level security;
revoke all on public.change_requests from anon, authenticated;
grant select on public.change_requests to authenticated;
create policy requests_read on public.change_requests for select to authenticated
  using ((select public.my_role()) in ('admin','editor','approver') or by_email = lower((select auth.jwt()) ->> 'email'));

-- ---------- ajudas internas (ninguém as chama de fora) ----------
create function public.arv_year(t text) returns integer language sql immutable set search_path to '' as
$$ select substring(t from '(\d{4})')::integer $$;

-- pessoa do passado: com falecimento registado ou nascida há mais de 100 anos
create function public.arv_past(p jsonb) returns boolean language sql stable set search_path to '' as
$$ select jsonb_typeof(p->'death') = 'object' or coalesce(public.arv_year(p#>>'{birth,date}') < extract(year from now())::int - 100, false) $$;

create function public.arv_get(p jsonb, f text) returns text language sql immutable set search_path to '' as
$$ select case when f = 'dead' then case when jsonb_typeof(p->'death') = 'object' then 'sim' else '' end
  when f = 'sex' then case when p->>'sex' in ('M','F') then p->>'sex' else '' end
  else coalesce(p #>> string_to_array(f, '.'), '') end $$;

-- aplica um campo a uma pessoa; as notas são sempre acrescentadas, nunca substituídas
create function public.arv_set(p jsonb, f text, v text) returns jsonb language plpgsql immutable set search_path to '' as $$
declare e text;
begin
  if f = 'dead' then
    return case when jsonb_typeof(p->'death') = 'object' then p else jsonb_set(p, '{death}', '{"date":"","place":""}') end;
  elsif f = 'notes' then
    return jsonb_set(p, '{notes}', to_jsonb(case when coalesce(p->>'notes','') = '' then v else (p->>'notes') || E'\n' || v end));
  elsif f in ('given','surname','sex') then
    return jsonb_set(p, array[f], to_jsonb(v));
  end if;
  e := split_part(f, '.', 1);
  if jsonb_typeof(p->e) is distinct from 'object' then p := jsonb_set(p, array[e], '{"date":"","place":""}'); end if;
  return jsonb_set(p, string_to_array(f, '.'), to_jsonb(v));
end $$;

-- a regra automática só aceita se não houver nenhuma contradição de anos
create function public.arv_clean(ppl jsonb, pid text) returns boolean language plpgsql stable set search_path to '' as $$
declare p jsonb := ppl->pid; b int; d int; now_y int := extract(year from now())::int; r record; x int; y int;
begin
  b := public.arv_year(p#>>'{birth,date}'); d := public.arv_year(p#>>'{death,date}');
  if coalesce(p#>>'{birth,date}','') <> '' and b is null then return false; end if;
  if coalesce(p#>>'{death,date}','') <> '' and d is null then return false; end if;
  if b > now_y or d > now_y or b < 1500 or d < 1500 or d < b or d - b > 108 then return false; end if;
  if b is not null and jsonb_typeof(p->'death') is distinct from 'object' and now_y - b > 105 then return false; end if;
  for r in select k.key as kind, ppl->(k.value) as q from jsonb_each_text(jsonb_build_object('father', p->>'father', 'mother', p->>'mother')) k where k.value is not null loop
    x := public.arv_year(r.q#>>'{birth,date}'); y := public.arv_year(r.q#>>'{death,date}');
    if b - x < 13 or b - x > (case r.kind when 'mother' then 52 else 75 end) then return false; end if;
    if b > y + (case r.kind when 'mother' then 0 else 1 end) then return false; end if;
  end loop;
  for r in select c.value as q, c.value->>'mother' = pid as mum from jsonb_each(ppl) c where pid in (c.value->>'father', c.value->>'mother') loop
    x := public.arv_year(r.q#>>'{birth,date}');
    if x - b < 13 or x - b > (case when r.mum then 52 else 75 end) then return false; end if;
    if x > d + (case when r.mum then 0 else 1 end) then return false; end if;
  end loop;
  return true;
end $$;

-- aplica um pedido à árvore. Quem chama já verificou as permissões e tem a linha da árvore bloqueada.
create function public.arv_apply(q public.change_requests, fields text[], who text) returns void language plpgsql security definer set search_path to '' as $$
declare t jsonb; ppl jsonb; p jsonb; n jsonb; f text; nid text; rel text; other text; o jsonb;
begin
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
  else return; end if;
  update public.tree set data = jsonb_set(t, '{people}', ppl), rev = greatest(rev + 1, (extract(epoch from clock_timestamp()) * 1000)::bigint), updated_at = now(), updated_by = who where id = 1;
end $$;

-- valida e guarda um pedido; aplica-o logo se a regra automática o permitir
create function public.arv_add(p_kind text, p_person text, p_payload jsonb, p_source text, p_name text, p_email text, p_token text, p_via text, p_trusted boolean)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare ppl jsonb; p jsonb; k text; v text; clean jsonb := '{}'; bef jsonb := '{}'; q public.change_requests; allowed text[]; fs text[]; ok boolean; t2 jsonb;
begin
  p_name := left(trim(coalesce(p_name,'')), 80);
  if p_name = '' then raise exception 'Escreva o seu nome.'; end if;
  if p_kind not in ('edit','add','text') then raise exception 'Pedido inválido.'; end if;
  if jsonb_typeof(p_payload) is distinct from 'object' or length(p_payload::text) > 900000 then raise exception 'Pedido demasiado grande.'; end if;
  -- uma gravação de cada vez, também para a contagem dos limites
  select data->'people' into ppl from public.tree where id = 1 for update;
  p := ppl->p_person;
  if p is null then raise exception 'Esta pessoa já não está na árvore.'; end if;
  if (select count(*) from public.change_requests where status = 'pendente' and (link_token = p_token or by_email = p_email)) >= 40
    or (select count(*) from public.change_requests where created_at > now() - interval '1 day' and (link_token = p_token or by_email = p_email)) >= 100
  then raise exception 'Já há muitos pedidos à espera. Tente mais tarde.'; end if;

  allowed := case p_kind when 'text' then array['text'] when 'add' then array['rel','given','surname','sex','birth.date','birth.place','death.date','death.place','dead','notes','photo']
    else array['given','surname','sex','birth.date','birth.place','death.date','death.place','dead','notes','photo'] end;
  for k, v in select key, trim(value) from jsonb_each_text(p_payload) loop
    if not k = any(allowed) then raise exception 'Pedido inválido.'; end if;
    if coalesce(v,'') = '' then continue; end if;
    if k = 'photo' then
      if v !~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' then raise exception 'Fotografia inválida.'; end if;
    elsif k = 'sex' then if v not in ('M','F') then raise exception 'Pedido inválido.'; end if;
    elsif k = 'dead' then v := 'sim';
    elsif k = 'rel' then if v not in ('father','mother','spouse','child') then raise exception 'Pedido inválido.'; end if;
    else v := left(v, case when k in ('notes','text') then 3000 else 150 end); end if;
    -- a um convidado não se diz que «acertou» na data escondida de um familiar vivo
    if p_kind = 'edit' and k <> 'photo' and k <> 'notes' and v = public.arv_get(p, k) and (p_token is null or public.arv_past(p)) then continue; end if;
    clean := clean || jsonb_build_object(k, v);
    if p_kind = 'edit' and k <> 'photo' then bef := bef || jsonb_build_object(k, public.arv_get(p, k)); end if;
  end loop;
  if clean - 'rel' = '{}'::jsonb then raise exception 'Não há nada de novo neste pedido.'; end if;
  if p_kind = 'add' and not (clean ? 'rel' and clean ? 'given') then raise exception 'Escreva o nome da pessoa.'; end if;

  insert into public.change_requests (kind, person_id, person_name, payload, before, source, by_name, by_email, link_token, via)
  values (p_kind, p_person, trim(concat(p->>'given', ' ', p->>'surname')), clean, bef, nullif(left(trim(coalesce(p_source,'')), 1000), ''), p_name, p_email, p_token, p_via) returning * into q;

  if p_kind = 'edit' and p_trusted and (select auto_accept from public.tree_settings where id = 1) then
    select array_agg(key) into fs from jsonb_object_keys(clean) key;
    ok := true; t2 := p;
    foreach k in array fs loop
      if k = 'photo' then ok := ok and not exists (select 1 from public.photos where person_id = p_person);
      else ok := ok and public.arv_get(p, k) = ''; t2 := public.arv_set(t2, k, clean->>k); end if;
    end loop;
    if ok and public.arv_clean(jsonb_set(ppl, array[p_person], t2), p_person) then
      perform public.arv_apply(q, fs, 'regra automática');
      update public.change_requests set status = 'aceite', auto = true, accepted = fs, decided_by = 'regra automática', decided_at = now() where id = q.id;
      return jsonb_build_object('id', q.id, 'status', 'aceite');
    end if;
  end if;
  return jsonb_build_object('id', q.id, 'status', 'pendente');
end $$;

-- ---------- o que a app chama ----------
create or replace function public.guest_tree(p_token text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare g public.guest_links; t public.tree; ppl jsonb; mar jsonb;
begin
  select * into g from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now());
  if not found then return null; end if;
  select * into t from public.tree where id = 1;
  if g.hide_living then
    -- familiares vivos: só o ano de nascimento e do casamento, sem notas
    select jsonb_object_agg(key, case when public.arv_past(value) then value else
      value || jsonb_build_object('notes', '') || case when jsonb_typeof(value->'birth') = 'object'
        then jsonb_build_object('birth', (value->'birth') || jsonb_build_object('date', coalesce(public.arv_year(value#>>'{birth,date}')::text, ''))) else '{}'::jsonb end end)
      into ppl from jsonb_each(t.data->'people');
    select jsonb_object_agg(m.key, case when (select bool_and(coalesce(public.arv_past(t.data->'people'->x), false)) from unnest(string_to_array(m.key, '|')) x) then m.value
      else m.value || jsonb_build_object('date', coalesce(public.arv_year(m.value->>'date')::text, '')) end)
      into mar from jsonb_each(coalesce(t.data->'marriages', '{}')) m;
    t.data := t.data || jsonb_build_object('people', coalesce(ppl, '{}'), 'marriages', coalesce(mar, '{}'));
  end if;
  return jsonb_build_object('data', t.data, 'rev', t.rev, 'can_suggest', g.can_suggest, 'hide_living', g.hide_living,
    'photos', coalesce((select jsonb_object_agg(person_id, data) from public.photos), '{}'));
end $$;

create function public.guest_request(p_token text, p_name text, p_kind text, p_person text, p_payload jsonb, p_source text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare g public.guest_links;
begin
  select * into g from public.guest_links where token = p_token and can_suggest and not revoked and (expires_at is null or expires_at > now());
  if not found then raise exception 'Este link já não aceita pedidos.'; end if;
  return public.arv_add(p_kind, p_person, p_payload, p_source, p_name, null, g.token, coalesce(g.label, 'Link de convidado'), g.trusted);
end $$;

create function public.member_request(p_kind text, p_person text, p_payload jsonb, p_source text) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare m public.members;
begin
  select * into m from public.members where email = lower(auth.jwt() ->> 'email');
  if not found then raise exception 'Sem acesso.'; end if;
  return public.arv_add(p_kind, p_person, p_payload, p_source, coalesce(nullif(m.name,''), m.email), m.email, null, 'Conta da família', m.trusted);
end $$;

-- o convidado só vê a resposta aos pedidos feitos neste aparelho (sabe os números) e com este link
create function public.guest_request_status(p_token text, p_ids uuid[]) returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'status', status, 'answer', answer)), '[]')
  from public.change_requests where link_token = p_token and id = any(p_ids[1:100])
    and exists (select 1 from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now())) $$;

-- aceitar (todos os campos ou só alguns) ou recusar (lista vazia)
create function public.decide_request(p_id uuid, p_fields text[], p_answer text, p_rev bigint) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare q public.change_requests; r bigint; fs text[]; total int; who text := lower(auth.jwt() ->> 'email'); st text;
begin
  if coalesce(public.my_role(), '') not in ('admin','editor','approver') then raise exception 'Sem permissão para decidir pedidos.'; end if;
  select rev into r from public.tree where id = 1 for update;
  select * into q from public.change_requests where id = p_id for update;
  if not found then raise exception 'Pedido não encontrado.'; end if;
  if q.status <> 'pendente' then return jsonb_build_object('status', 'ja', 'by', q.decided_by); end if;
  select array_agg(k), (select count(*) from jsonb_object_keys(q.payload - 'rel')) into fs, total from jsonb_object_keys(q.payload - 'rel') k where k = any(coalesce(p_fields, '{}'));
  if coalesce(array_length(fs, 1), 0) = 0 then st := 'recusado';
  else
    if r is distinct from p_rev then return jsonb_build_object('status', 'mudou'); end if;
    if q.kind = 'add' and not 'given' = any(fs) then raise exception 'Para acrescentar a pessoa é preciso aceitar o nome.'; end if;
    perform public.arv_apply(q, fs, who);
    st := case when array_length(fs, 1) = total then 'aceite' else 'parcial' end;
  end if;
  update public.change_requests set status = st, accepted = fs, decided_by = who, decided_at = now(), answer = nullif(left(trim(coalesce(p_answer,'')), 500), '') where id = p_id;
  return jsonb_build_object('status', st, 'rev', (select rev from public.tree where id = 1));
end $$;

revoke execute on function public.arv_year(text), public.arv_past(jsonb), public.arv_get(jsonb,text), public.arv_set(jsonb,text,text), public.arv_clean(jsonb,text),
  public.arv_apply(public.change_requests,text[],text), public.arv_add(text,text,jsonb,text,text,text,text,text,boolean) from public, anon, authenticated;
revoke execute on function public.guest_tree(text), public.guest_request(text,text,text,text,jsonb,text), public.guest_request_status(text,uuid[]),
  public.member_request(text,text,jsonb,text), public.decide_request(uuid,text[],text,bigint) from public, anon, authenticated;
grant execute on function public.guest_tree(text), public.guest_request(text,text,text,text,jsonb,text), public.guest_request_status(text,uuid[]) to anon, authenticated;
grant execute on function public.member_request(text,text,jsonb,text), public.decide_request(uuid,text[],text,bigint) to authenticated;
