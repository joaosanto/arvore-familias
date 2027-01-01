-- Pedidos dos convidados mais rápidos (29-12-2026). Corre depois de repor.sql e poupar.sql. Só muda a velocidade: os resultados são os mesmos.
-- Os convidados têm 3 segundos por pedido e a árvore tem mais de 5 MB, por isso cada passagem por ela conta.

-- sem datas na pessoa não há nada a comparar com os filhos: escusa de percorrer a árvore
create or replace function public.arv_clean(ppl jsonb, pid text) returns boolean language plpgsql stable set search_path to '' as $$
declare p jsonb := ppl->pid; b int; d int; now_y int := extract(year from now())::int; r record; x int; y int;
begin
  b := public.arv_year(p#>>'{birth,date}'); d := public.arv_year(p#>>'{death,date}');
  if coalesce(p#>>'{birth,date}','') <> '' and b is null then return false; end if;
  if coalesce(p#>>'{death,date}','') <> '' and d is null then return false; end if;
  if b > now_y or d > now_y or b < 1500 or d < 1500 or d < b or d - b > 108 then return false; end if;
  if b is not null and jsonb_typeof(p->'death') is distinct from 'object' and now_y - b > 105 then return false; end if;
  if b is null and d is null then return true; end if;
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

-- junta tudo o que muda em m e reconstrói a árvore uma só vez
create or replace function public.arv_apply(q public.change_requests, fields text[], who text) returns void language plpgsql security definer set search_path to '' as $$
declare t jsonb; ppl jsonb; p jsonb; n jsonb; m jsonb := '{}'; f text; nid text; rel text; other text; o jsonb;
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
    m := jsonb_build_object(q.person_id, p);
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
    m := jsonb_build_object(q.person_id, p);
    if other is not null and ppl ? other then
      o := coalesce(m->other, ppl->other); n := jsonb_set(n, '{spouses}', jsonb_build_array(other));
      m := m || jsonb_build_object(other, jsonb_set(o, '{spouses}', coalesce(o->'spouses','[]') || to_jsonb(nid)));
    end if;
    m := m || jsonb_build_object(nid, n);
    if 'photo' = any(fields) then insert into public.photos (person_id, data) values (nid, q.payload->>'photo'); end if;
  else perform set_config('arvore.pedido', '', true); return; end if;
  update public.tree set data = t || jsonb_build_object('people', ppl || m), rev = greatest(rev + 1, (extract(epoch from clock_timestamp()) * 1000)::bigint), updated_at = now(), updated_by = who where id = 1;
  perform set_config('arvore.pedido', '', true);
end $$;

-- compara a árvore de antes com a de depois uma só vez e vai buscar os nomes diretamente
create or replace function public.arv_log_fields() returns trigger language plpgsql security definer set search_path to '' as $$
declare u jsonb; a jsonb := coalesce(old.data->'people', '{}'); b jsonb := coalesce(new.data->'people', '{}'); ma jsonb := coalesce(old.data->'marriages', '{}'); mb jsonb := coalesce(new.data->'marriages', '{}');
  ch jsonb; mch jsonb := '{}'; ppl jsonb; r record; d jsonb; n int; x text;
begin
  select count(*), coalesce(jsonb_object_agg(id, jsonb_build_array(ov, nv)) filter (where i <= 300), '{}') into n, ch
    from (select coalesce(w.key, o.key) id, o.value ov, w.value nv, row_number() over () i from jsonb_each(a) o full join jsonb_each(b) w on w.key = o.key where w.value is distinct from o.value) z;
  if n > 300 then perform public.arv_log('muitas', null, n || ' pessoas', '{}', new.updated_by, null);
  else
    if ma is distinct from mb then
      select coalesce(jsonb_object_agg(id, jsonb_build_array(ov, nv)), '{}') into mch
        from (select coalesce(w.key, o.key) id, o.value ov, w.value nv from jsonb_each(ma) o full join jsonb_each(mb) w on w.key = o.key where w.value is distinct from o.value limit 300) z;
    end if;
    -- só os nomes de que o registo precisa (pais, cônjuges e casamentos do que mudou), nunca a árvore toda
    with p as (select v from jsonb_each(ch) e, jsonb_array_elements(e.value) v where jsonb_typeof(v) = 'object'),
      ids as (select v->>'father' i from p union select v->>'mother' from p
        union select jsonb_array_elements_text(case when jsonb_typeof(v->'spouses') = 'array' then v->'spouses' else '[]' end) from p
        union select unnest(string_to_array(k, '|')) from jsonb_object_keys(mch) k)
    select coalesce(jsonb_object_agg(i, jsonb_build_object('given', v->'given', 'surname', v->'surname')), '{}') into ppl
      from (select i, coalesce(b->i, a->i) v from ids where i is not null offset 0) z where v is not null;
    for r in select key id, nullif(value->0, 'null') ov, nullif(value->1, 'null') nv from jsonb_each(ch) loop
      d := public.arv_diff(case when r.ov is null then '{}' else public.arv_flat(r.ov, ppl) end, case when r.nv is null then '{}' else public.arv_flat(r.nv, ppl) end);
      if r.ov is not null and r.nv is not null and d = '{}'::jsonb then continue; end if;
      -- só o que mudou, tal como estava guardado, para se poder repor
      select jsonb_build_object('t', 'p', 'k', r.id, 'a', case when r.ov is null then null else coalesce(jsonb_object_agg(k, r.ov->k) filter (where r.ov ? k), '{}') end,
        'd', case when r.nv is null then null else coalesce(jsonb_object_agg(k, r.nv->k) filter (where r.nv ? k), '{}') end) into u
        from (select jsonb_object_keys(coalesce(r.ov, '{}')) k union select jsonb_object_keys(coalesce(r.nv, '{}'))) x where r.ov->k is distinct from r.nv->k;
      perform public.arv_log(case when r.ov is null then 'novo' when r.nv is null then 'saiu' else 'mudou' end, r.id, concat(coalesce(r.nv, r.ov)->>'given', ' ', coalesce(r.nv, r.ov)->>'surname'), d, new.updated_by, u);
    end loop;
    for r in select key id, nullif(value->0, 'null') ov, nullif(value->1, 'null') nv from jsonb_each(mch) loop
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
