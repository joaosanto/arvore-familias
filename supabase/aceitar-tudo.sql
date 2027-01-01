-- Aceitar sozinho todas as entradas de confiança (28-12-2026). Corre depois de pedidos.sql e acessos.sql.
-- Só vale com tree_settings.auto_accept ligado; auto_all desligado volta à regra antiga (só dados em falta).
alter table public.tree_settings add column if not exists auto_all boolean not null default false;

create or replace function public.arv_add(p_kind text, p_person text, p_payload jsonb, p_source text, p_name text, p_email text, p_token text, p_via text, p_trusted boolean)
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

  -- tudo o que vem de quem é de confiança: correções, fotografias e pessoas novas. Fica à espera o que
  -- contradiz datas, a pessoa nova com nome que já existe na árvore e os recados.
  if p_kind in ('edit','add') and p_trusted and (select auto_accept and auto_all from public.tree_settings where id = 1) then
    select array_agg(key) into fs from jsonb_object_keys(clean - 'rel') key;
    if p_kind = 'add' and exists (select 1 from jsonb_each(ppl) e where lower(trim(concat(e.value->>'given', ' ', e.value->>'surname'))) = lower(trim(concat(clean->>'given', ' ', clean->>'surname')))) then
      return jsonb_build_object('id', q.id, 'status', 'pendente');
    end if;
    if p_kind = 'edit' and clean ? 'photo' then select data into v from public.photos where person_id = p_person;
      if v is not null then bef := bef || jsonb_build_object('photo', v); end if; end if;
    begin
      perform public.arv_apply(q, fs, 'regra automática');
      select data->'people' into ppl from public.tree where id = 1;
      if not public.arv_clean(ppl, p_person) or p_kind = 'add' and not public.arv_clean(ppl, 'p' || replace(q.id::text, '-', '')) then raise exception 'contradição'; end if;
      update public.change_requests set status = 'aceite', auto = true, accepted = fs, before = bef, decided_by = 'regra automática', decided_at = now() where id = q.id;
      return jsonb_build_object('id', q.id, 'status', 'aceite');
    exception when raise_exception then null; -- desfaz o que aplicou; o pedido fica à espera
    end;
  elsif p_kind = 'edit' and p_trusted and (select auto_accept from public.tree_settings where id = 1) then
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
