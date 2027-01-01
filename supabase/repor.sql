-- Repor uma alteração a partir do registo (28-12-2026). Corre depois de registo.sql.
-- undo guarda o valor exato de antes (a) e de depois (d); batch junta tudo o que mudou na mesma gravação.
alter table public.change_log add column undo jsonb, add column batch bigint, add column revert_of bigint, add column reverted_at timestamptz,
  add column can_undo boolean generated always as (undo is not null) stored;
create index change_log_batch on public.change_log (batch);

drop function public.arv_log(text,text,text,jsonb,text);
create or replace function public.arv_log(p_kind text, p_id text, p_name text, p_fields jsonb, p_who text, p_undo jsonb) returns void language plpgsql security definer set search_path to '' as $$
declare q public.change_requests; rid text := nullif(current_setting('arvore.pedido', true), ''); quem text := coalesce(lower(auth.jwt() ->> 'email'), p_who);
begin
  if rid is not null then select * into q from public.change_requests where id = rid::uuid; end if;
  insert into public.change_log (kind, person_id, person_name, fields, email, name, via, decided_by, request_id, undo, batch, revert_of)
  values (p_kind, p_id, coalesce(nullif(trim(p_name), ''), 'Sem nome'), p_fields,
    case when q.id is null then quem else q.by_email end,
    case when q.id is null then (select m.name from public.members m where m.email = quem) else q.by_name end,
    q.via, case when q.id is null then null else coalesce(p_who, quem) end, q.id,
    p_undo, txid_current(), nullif(current_setting('arvore.repoe', true), '')::bigint);
end $$;

create or replace function public.arv_log_fields() returns trigger language plpgsql security definer set search_path to '' as $$
declare u jsonb; a jsonb := coalesce(old.data->'people', '{}'); b jsonb := coalesce(new.data->'people', '{}'); ppl jsonb; r record; d jsonb; n int; x text;
begin
  select count(*) into n from jsonb_each(a) o full join jsonb_each(b) w on w.key = o.key where w.value is distinct from o.value;
  if n > 300 then perform public.arv_log('muitas', null, n || ' pessoas', '{}', new.updated_by, null);
  else
    -- só os nomes de que o registo precisa (pais, cônjuges e casamentos do que mudou): passar a árvore toda a arv_flat, pessoa a pessoa, levava minutos
    with m as (select o.value ov, w.value nv from jsonb_each(a) o full join jsonb_each(b) w on w.key = o.key where w.value is distinct from o.value),
      p as (select ov v from m where ov is not null union all select nv from m where nv is not null),
      ids as (select v->>'father' i from p union select v->>'mother' from p
        union select jsonb_array_elements_text(case when jsonb_typeof(v->'spouses') = 'array' then v->'spouses' else '[]' end) from p
        union select unnest(string_to_array(coalesce(w.key, o.key), '|')) from jsonb_each(coalesce(old.data->'marriages', '{}')) o
          full join jsonb_each(coalesce(new.data->'marriages', '{}')) w on w.key = o.key where w.value is distinct from o.value)
    select coalesce(jsonb_object_agg(e.key, jsonb_build_object('given', e.value->'given', 'surname', e.value->'surname')), '{}') into ppl
      from jsonb_each(a || b) e where e.key in (select i from ids where i is not null);
    for r in select coalesce(w.key, o.key) id, o.value ov, w.value nv from jsonb_each(a) o full join jsonb_each(b) w on w.key = o.key where w.value is distinct from o.value loop
      d := public.arv_diff(case when r.ov is null then '{}' else public.arv_flat(r.ov, ppl) end, case when r.nv is null then '{}' else public.arv_flat(r.nv, ppl) end);
      if r.ov is not null and r.nv is not null and d = '{}'::jsonb then continue; end if;
      -- só o que mudou, tal como estava guardado, para se poder repor
      select jsonb_build_object('t', 'p', 'k', r.id, 'a', case when r.ov is null then null else coalesce(jsonb_object_agg(k, r.ov->k) filter (where r.ov ? k), '{}') end,
        'd', case when r.nv is null then null else coalesce(jsonb_object_agg(k, r.nv->k) filter (where r.nv ? k), '{}') end) into u
        from (select jsonb_object_keys(coalesce(r.ov, '{}')) k union select jsonb_object_keys(coalesce(r.nv, '{}'))) x where r.ov->k is distinct from r.nv->k;
      perform public.arv_log(case when r.ov is null then 'novo' when r.nv is null then 'saiu' else 'mudou' end, r.id, concat(coalesce(r.nv, r.ov)->>'given', ' ', coalesce(r.nv, r.ov)->>'surname'), d, new.updated_by, u);
    end loop;
    for r in select coalesce(w.key, o.key) id, o.value ov, w.value nv from jsonb_each(coalesce(old.data->'marriages', '{}')) o full join jsonb_each(coalesce(new.data->'marriages', '{}')) w on w.key = o.key where w.value is distinct from o.value limit 300 loop
      select coalesce(jsonb_object_agg('casamento.' || k, v), '{}') into d from jsonb_each(public.arv_diff(
        (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each_text(coalesce(r.ov, '{}')) where value <> ''), (select coalesce(jsonb_object_agg(key, value), '{}') from jsonb_each_text(coalesce(r.nv, '{}')) where value <> ''))) e(k, v);
      if d = '{}'::jsonb then continue; end if;
      select string_agg(trim(concat(ppl->i->>'given', ' ', ppl->i->>'surname')), ' e ' order by o) into x from unnest(string_to_array(r.id, '|')) with ordinality u(i, o);
      perform public.arv_log('mudou', split_part(r.id, '|', 1), x, d, new.updated_by, jsonb_build_object('t', 'm', 'k', r.id, 'a', r.ov, 'd', r.nv));
    end loop;
  end if;
  delete from public.change_log where at < now() - interval '1 year';
  return null;
exception when others then return null; -- o registo nunca pode impedir uma gravação da árvore
end $$;

create or replace function public.arv_log_photo_change() returns trigger language plpgsql security definer set search_path to '' as $$
declare pid text;
begin
  if tg_op = 'DELETE' then pid := old.person_id; else pid := new.person_id; end if;
  if tg_op = 'UPDATE' and new.data is not distinct from old.data then return null; end if;
  perform public.arv_log('foto', pid, public.arv_name(pid), jsonb_build_object('photo', case tg_op when 'INSERT' then '["","nova"]'::jsonb when 'DELETE' then '["tinha",""]'::jsonb else '["tinha","outra"]'::jsonb end),
    case when nullif(current_setting('arvore.pedido', true), '') is not null then 'regra automática' end,
    jsonb_build_object('t', 'f', 'k', pid, 'a', case when tg_op <> 'INSERT' then md5(old.data) end, 'd', case when tg_op <> 'DELETE' then md5(new.data) end));
  return null;
exception when others then return null;
end $$;

-- Só o dono da árvore repõe, mesmo que haja outros administradores (28-12-2026). A tabela não se vê nem se muda pela página.
create table public.tree_owner (email text primary key check (email = lower(email)));
alter table public.tree_owner enable row level security;
revoke all on public.tree_owner from anon, authenticated;
-- quem é o dono vem de familia.json: ver montar.mjs
create function public.can_revert() returns boolean language sql stable security definer set search_path to '' as $$
  select coalesce(public.my_role(), '') = 'admin' and exists (select 1 from public.tree_owner where email = lower(auth.jwt() ->> 'email')) $$;

-- Volta atrás em tudo o que essa gravação mudou. Só o faz se nada disso tiver mudado entretanto; repor também fica no registo e também se pode repor.
create function public.revert_change(p_id bigint) returns jsonb language plpgsql security definer set search_path to '' as $$
declare c public.change_log; r public.change_log; t jsonb; ppl jsonb; mar jsonb; p jsonb; k text; idk text; foto text; novos text[] := '{}'; mudou jsonb := '{"status":"mudou"}'; mexe boolean := false;
begin
  if not public.can_revert() then raise exception 'Só o dono da árvore pode repor.'; end if;
  select data into t from public.tree where id = 1 for update;
  select * into c from public.change_log where id = p_id;
  if not found then raise exception 'Essa alteração já não está no registo.'; end if;
  if c.reverted_at is not null then return '{"status":"ja"}'; end if;
  if c.undo is null then return '{"status":"sem"}'; end if;
  ppl := t->'people'; mar := coalesce(t->'marriages', '{}');
  -- primeiro confirma tudo, depois mexe
  for r in select * from public.change_log where batch = c.batch and undo is not null and reverted_at is null loop
    idk := r.undo->>'k';
    if r.undo->>'t' = 'p' then
      p := ppl->idk;
      if r.kind = 'novo' then if p is distinct from r.undo->'d' then return mudou; end if; novos := novos || idk;
      elsif r.kind = 'saiu' then if p is not null then return mudou; end if;
      else
        if p is null then return mudou; end if;
        for k in select jsonb_object_keys(r.undo->'a') union select jsonb_object_keys(r.undo->'d') loop
          if p->k is distinct from r.undo->'d'->k then return mudou; end if; end loop;
      end if;
    elsif r.undo->>'t' = 'm' then if coalesce(mar->idk, 'null') is distinct from r.undo->'d' then return mudou; end if;
    else
      select md5(data) into foto from public.photos where person_id = idk;
      if foto is distinct from r.undo->>'d' then return mudou; end if;
      if r.undo->>'a' is not null and not exists (select 1 from public.photos_history h where h.person_id = idk and md5(h.data) = r.undo->>'a') then return '{"status":"sem"}'; end if;
    end if;
  end loop;
  perform set_config('arvore.repoe', p_id::text, true);
  for r in select * from public.change_log where batch = c.batch and undo is not null and reverted_at is null loop
    idk := r.undo->>'k';
    if r.undo->>'t' = 'p' then
      mexe := true;
      if r.kind = 'novo' then ppl := ppl - idk;
      elsif r.kind = 'saiu' then ppl := jsonb_set(ppl, array[idk], r.undo->'a');
      else
        p := ppl->idk;
        for k in select jsonb_object_keys(r.undo->'a') union select jsonb_object_keys(r.undo->'d') loop
          if r.undo->'a' ? k then p := jsonb_set(p, array[k], r.undo->'a'->k); else p := p - k; end if; end loop;
        ppl := jsonb_set(ppl, array[idk], p);
      end if;
    elsif r.undo->>'t' = 'm' then
      mexe := true; if r.undo->'a' = 'null'::jsonb then mar := mar - idk; else mar := jsonb_set(mar, array[idk], r.undo->'a'); end if;
    elsif r.undo->>'a' is null then delete from public.photos where person_id = idk;
    else insert into public.photos (person_id, data) select idk, h.data from public.photos_history h where h.person_id = idk and md5(h.data) = r.undo->>'a' order by h.id desc limit 1
        on conflict (person_id) do update set data = excluded.data, updated_at = now();
    end if;
  end loop;
  -- ninguém pode ficar ligado a uma pessoa que sai, nem uma fotografia sem dono
  if novos <> '{}' and (exists (select 1 from jsonb_each(ppl) e where e.value->>'father' = any(novos) or e.value->>'mother' = any(novos) or (jsonb_typeof(e.value->'spouses') = 'array' and e.value->'spouses' ?| novos))
    or exists (select 1 from public.photos where person_id = any(novos))) then raise exception 'arvore_ligada'; end if;
  if mexe then update public.tree set data = t || jsonb_build_object('people', ppl, 'marriages', mar), rev = greatest(rev + 1, (extract(epoch from clock_timestamp()) * 1000)::bigint), updated_at = now(), updated_by = lower(auth.jwt() ->> 'email') where id = 1; end if;
  update public.change_log set reverted_at = now() where batch = c.batch and undo is not null and reverted_at is null and revert_of is distinct from p_id;
  perform set_config('arvore.repoe', '', true);
  return jsonb_build_object('status', 'ok', 'rev', (select rev from public.tree where id = 1));
exception when raise_exception then
  if sqlerrm = 'arvore_ligada' then return mudou; end if; raise;
end $$;

-- alterações de hoje, anteriores a isto: dá para repor as que ainda estão como ficaram
do $$ declare r public.change_log; t jsonb; p jsonb; a jsonb; k text; bom boolean; n bigint := 0;
begin
  select data->'people' into t from public.tree where id = 1;
  -- nas notas antigas o registo só tinha o que foi acrescentado
  update public.change_log c set fields = c.fields || jsonb_build_object('notes', jsonb_build_array(c.fields->'notes'->>0, (c.fields->'notes'->>0) || E'\n' || (c.fields->'notes'->>1)))
    where c.request_id is not null and c.kind = 'mudou' and coalesce(c.fields->'notes'->>0, '') <> '' and strpos(c.fields->'notes'->>1, c.fields->'notes'->>0) <> 1;
  for r in select * from public.change_log where kind = 'mudou' and undo is null and not exists (select 1 from jsonb_object_keys(fields) f where f in ('photo','father','mother','spouses','loss','dead') or f like 'casamento.%') order by id loop
    p := t->r.person_id; a := p; bom := p is not null; n := n - 1;
    if bom then for k in select jsonb_object_keys(r.fields) loop
      bom := bom and public.arv_get(p, k) = r.fields->k->>1;
      if k = 'notes' then a := jsonb_set(a, '{notes}', r.fields->k->0); else a := public.arv_set(a, k, r.fields->k->>0); end if; end loop; end if;
    if bom then update public.change_log set batch = n, undo = (select jsonb_build_object('t', 'p', 'k', r.person_id, 'a', jsonb_object_agg(x, a->x), 'd', jsonb_object_agg(x, p->x)) from jsonb_object_keys(p) x where a->x is distinct from p->x) where id = r.id; end if;
  end loop;
end $$;

revoke execute on function public.arv_log(text,text,text,jsonb,text,jsonb), public.revert_change(bigint), public.can_revert() from public, anon, authenticated;
grant execute on function public.revert_change(bigint), public.can_revert() to authenticated;
