-- Corrigir ligações e retirar pessoas por quem não edita (link ou conta), sem ninguém ter de aprovar (30-12-2026).
-- Só para links e contas de confiança; dos outros fica um recado à espera. Tudo passa pelo registo e o dono pode repor.
create function public.corrige_ligacao(p_token text, p_name text, p_email text, p_person text, p_acao text, p_outro text default null, p_mais text[] default '{}') returns jsonb
language plpgsql security definer set search_path to '' set statement_timeout to '15s' as $$
declare g public.guest_links; eu public.members; q public.change_requests; t jsonb; ppl jsonb; mar jsonb; p jsonb; o jsonb; x jsonb; m jsonb := '{}'; r record; i text; k text; lado text; ids text[]; vis text[]; fila text[]; txt text; antes text;
  e text := nullif(lower(trim(coalesce(p_email, ''))), ''); de_conf boolean; via text; nome text := left(trim(coalesce(p_name, '')), 80);
begin
  if p_token is null then
    select * into eu from public.members where email = lower(auth.jwt() ->> 'email');
    if not found then raise exception 'Sem acesso.'; end if;
    de_conf := eu.trusted or eu.role in ('admin', 'editor'); via := 'Conta da família'; nome := coalesce(nullif(eu.name, ''), 'Alguém da família'); e := null;
  else
    select * into g from public.guest_links where token = p_token and can_suggest and not revoked and (expires_at is null or expires_at > now());
    if not found then raise exception 'Este link já não aceita pedidos.'; end if;
    de_conf := g.trusted; via := coalesce(g.label, 'Link de convidado');
  end if;
  if nome = '' then raise exception 'Escreva o seu nome.'; end if;
  if e is not null and (length(e) > 200 or e !~ '^[^@\s<>",;:]+@[^@\s<>",;:]+\.[^@\s<>",;:]+$') then raise exception 'Esse email não parece certo.'; end if;
  if p_acao is null or p_acao not in ('retirar', 'father', 'mother', 'spouse', 'semspouse') then raise exception 'Pedido inválido.'; end if;

  select data into t from public.tree where id = 1 for update;
  ppl := t->'people'; mar := coalesce(t->'marriages', '{}'); p := ppl->p_person; p_outro := nullif(p_outro, ''); o := ppl->p_outro;
  if p is null or p_outro is not null and o is null then raise exception 'Uma destas pessoas já não está na árvore.'; end if;
  if p_outro = p_person or p_acao in ('spouse', 'semspouse') and o is null then raise exception 'Pedido inválido.'; end if;
  if (select count(*) from public.change_requests where created_at > now() - interval '1 day' and (link_token = p_token or by_email = eu.email)) >= 100
    or p_acao = 'retirar' and (select count(*) from public.change_requests where created_at > now() - interval '1 day' and (link_token = p_token or by_email = eu.email) and payload ? 'retirou') >= 20
  then raise exception 'Já houve muitas mudanças hoje. Tente amanhã.'; end if;

  txt := case p_acao when 'retirar' then 'Retirar esta pessoa da árvore.' when 'spouse' then 'Ligar como casal a ' || public.arv_nome(o) || '.' when 'semspouse' then 'Não é casal com ' || public.arv_nome(o) || '.'
    else case when o is null then 'Retirar ' || case p_acao when 'father' then 'o pai' else 'a mãe' end || ' que está na ficha.' else case p_acao when 'father' then 'O pai' else 'A mãe' end || ' é ' || public.arv_nome(o) || '.' end end;
  insert into public.change_requests (kind, person_id, person_name, payload, before, by_name, by_email, link_token, via, contact_email)
    values ('text', p_person, public.arv_nome(p), jsonb_build_object('text', txt) || case when p_acao = 'retirar' then '{"retirou": "sim"}'::jsonb else '{}' end, '{}', nome, eu.email, g.token, via, e) returning * into q;
  if not de_conf then return jsonb_build_object('id', q.id, 'status', 'pendente'); end if;

  if p_acao = 'retirar' then
    for r in select key, value from jsonb_each(ppl) where key <> p_person and (value->>'father' = p_person or value->>'mother' = p_person or jsonb_typeof(value->'spouses') = 'array' and value->'spouses' ? p_person) loop
      x := r.value;
      if x->>'father' = p_person then x := jsonb_set(x, '{father}', 'null'); end if;
      if x->>'mother' = p_person then x := jsonb_set(x, '{mother}', 'null'); end if;
      if jsonb_typeof(x->'spouses') = 'array' then x := jsonb_set(x, '{spouses}', (x->'spouses') - p_person); end if;
      m := m || jsonb_build_object(r.key, x);
    end loop;
    ppl := ppl - p_person;
    select coalesce(jsonb_object_agg(key, value), '{}') into mar from jsonb_each(mar) where not p_person = any(string_to_array(key, '|'));
  elsif p_acao in ('father', 'mother') then
    lado := case p_acao when 'father' then 'mother' else 'father' end; antes := p->>p_acao; if not ppl ? coalesce(antes, '') then antes := null; end if;
    if o is not null and o->>'sex' = (case p_acao when 'father' then 'F' else 'M' end) then raise exception 'Essa pessoa não pode ser %.', case p_acao when 'father' then 'o pai' else 'a mãe' end; end if;
    ids := array[p_person] || case when o is null then '{}'::text[] else coalesce(p_mais, '{}') end;
    if cardinality(ids) > 21 then raise exception 'Pedido demasiado grande.'; end if;
    if o is not null then -- os pais, avós… de quem vai ser pai ou mãe: nenhum pode ser um dos filhos
      vis := array[p_outro]; fila := vis;
      while cardinality(fila) > 0 loop
        select coalesce(array_agg(distinct v), '{}') into fila from unnest(fila) f, lateral (values (ppl->f->>'father'), (ppl->f->>'mother')) z(v) where v is not null and ppl ? v and not v = any(vis);
        vis := vis || fila;
      end loop;
      if ids && vis then raise exception 'Essa pessoa descende desta: não pode ser pai ou mãe.'; end if;
    end if;
    foreach i in array ids loop
      x := ppl->i;
      -- os outros só mudam se forem irmãos com a mesma falta ou a mesma pessoa errada
      if x is null or i <> p_person and not (nullif(x->>p_acao, '') is not distinct from nullif(p->>p_acao, '') and (p->>lado is not null and x->>lado is not distinct from p->>lado or antes is not null)) then raise exception 'Uma destas pessoas mudou entretanto. Abra a ficha outra vez.'; end if;
      m := m || jsonb_build_object(i, jsonb_set(x, array[p_acao], coalesce(to_jsonb(p_outro), 'null')));
    end loop;
    if o is not null then foreach i in array ids loop
      if public.arv_clean(ppl, i) and not public.arv_clean(ppl || m, i) then raise exception 'As datas não batem certo com esta ligação. Corrija primeiro a data que estiver errada.'; end if; end loop; end if;
  else
    if p_acao = 'spouse' and coalesce(p->'spouses', '[]') ? p_outro then raise exception 'Já estão ligados como casal.'; end if;
    if p_acao = 'semspouse' and exists (select 1 from jsonb_each(ppl) z where z.value->>'father' in (p_person, p_outro) and z.value->>'mother' in (p_person, p_outro)) then raise exception 'Têm filhos em comum. Corrija primeiro os pais dos filhos.'; end if;
    m := jsonb_build_object(p_person, jsonb_set(p, '{spouses}', (coalesce(p->'spouses', '[]') - p_outro) || case p_acao when 'spouse' then jsonb_build_array(p_outro) else '[]' end),
      p_outro, jsonb_set(o, '{spouses}', (coalesce(o->'spouses', '[]') - p_person) || case p_acao when 'spouse' then jsonb_build_array(p_person) else '[]' end));
    if p_acao = 'semspouse' then mar := mar - (p_person || '|' || p_outro) - (p_outro || '|' || p_person); end if;
  end if;
  if ppl || m = t->'people' then raise exception 'Já estava assim.'; end if;

  perform set_config('arvore.pedido', q.id::text, true); -- para o registo saber quem foi
  if p_acao = 'retirar' then delete from public.photos where person_id = p_person; end if; -- fica guardada em photos_history
  update public.tree set data = t || jsonb_build_object('people', ppl || m, 'marriages', mar), rev = greatest(rev + 1, (extract(epoch from clock_timestamp()) * 1000)::bigint), updated_at = now(), updated_by = 'regra automática' where id = 1;
  perform set_config('arvore.pedido', '', true);
  update public.change_requests set status = 'aceite', auto = true, accepted = array['text'], decided_by = 'regra automática', decided_at = now() where id = q.id;
  return jsonb_build_object('id', q.id, 'status', 'aceite');
end $$;
create function public.arv_nome(p jsonb) returns text language sql immutable set search_path to '' as $$ select coalesce(nullif(trim(concat(p->>'given', ' ', p->>'surname')), ''), 'Sem nome') $$;
revoke execute on function public.arv_nome(jsonb) from public, anon, authenticated;
revoke execute on function public.corrige_ligacao(text, text, text, text, text, text, text[]) from public, anon, authenticated;
grant execute on function public.corrige_ligacao(text, text, text, text, text, text, text[]) to anon, authenticated;
