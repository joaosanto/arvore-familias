-- Descarregar só o que mudou (29-12-2026): o plano grátis tem 5 GB por mês e cada visita trazia a árvore inteira com as fotografias.
-- O aparelho diz que cópia tem (p_have) e recebe só os grupos de pessoas e as fotografias que são diferentes.
-- Com "lista": true vem só a lista das fotografias; cada uma pede-se depois com tree_photos, quando aparece no ecrã.
-- Sem token: conta com acesso. Com token: link de convidado, com os mesmos cortes de guest_tree. Null = sem acesso.
create function public.tree_sync(p_token text default null, p_have jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare g public.guest_links; t public.tree; hide boolean := false; ppl jsonb; mar jsonb; rest jsonb; o jsonb; h jsonb; rh text; x jsonb; lista boolean := coalesce(p_have->>'lista', '') = 'true';
begin
  if p_token is null then if public.my_role() is null then return null; end if;
  else
    select * into g from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now());
    if not found then return null; end if;
    hide := coalesce(g.hide_living, false);
  end if;
  h := case when jsonb_typeof(p_have) = 'object' and p_have->>'hl' = hide::text then p_have else '{}'::jsonb end;
  select * into t from public.tree where id = 1;
  o := jsonb_build_object('rev', t.rev, 'hl', hide, 'can_suggest', coalesce(g.can_suggest, false));
  if h->>'rev' is distinct from t.rev::text then
    ppl := coalesce(t.data->'people', '{}'); mar := t.data->'marriages';
    if hide then
      -- familiares vivos: só o ano de nascimento e do casamento, sem notas (igual a guest_tree)
      select jsonb_object_agg(m.key, case when (select bool_and(coalesce(public.arv_past(ppl->i), false)) from unnest(string_to_array(m.key, '|')) i) then m.value
        else m.value || jsonb_build_object('date', coalesce(public.arv_year(m.value->>'date')::text, '')) end) into mar from jsonb_each(coalesce(mar, '{}')) m;
      select jsonb_object_agg(key, case when public.arv_past(value) then value else
        value || jsonb_build_object('notes', '') || case when jsonb_typeof(value->'birth') = 'object'
          then jsonb_build_object('birth', (value->'birth') || jsonb_build_object('date', coalesce(public.arv_year(value#>>'{birth,date}')::text, ''))) else '{}'::jsonb end end)
        into ppl from jsonb_each(ppl);
      ppl := coalesce(ppl, '{}');
    end if;
    with e as (select left(md5(key), 2) b, key, value from jsonb_each(ppl)),
      c as (select b, left(md5(string_agg(key || ':' || value::text, ',' order by key collate "C")), 12) s, jsonb_object_agg(key, value) d from e group by b)
    select jsonb_build_object('n', (select count(*) from e),
      'b', coalesce((select jsonb_object_agg(b, jsonb_build_object('h', s, 'd', d)) from c where s is distinct from h->'h'->>b), '{}'),
      'bg', coalesce((select jsonb_agg(k) from jsonb_object_keys(coalesce(h->'h', '{}')) k where k not in (select b from c)), '[]')) into x;
    rest := (t.data - 'people') || jsonb_build_object('marriages', coalesce(mar, '{}')); rh := left(md5(rest::text), 12);
    o := o || x || case when rh is distinct from h->>'r' then jsonb_build_object('r', jsonb_build_object('h', rh, 'd', rest)) else '{}'::jsonb end;
  end if;
  with f as (select person_id, data, left(md5(data), 12) s from public.photos)
  select o || jsonb_build_object('p', coalesce((select jsonb_object_agg(person_id, case when lista then jsonb_build_object('h', s) else jsonb_build_object('h', s, 'd', data) end) from f where s is distinct from h->'p'->>person_id), '{}'),
    'pg', coalesce((select jsonb_agg(k) from jsonb_object_keys(coalesce(h->'p', '{}')) k where k not in (select person_id from f)), '[]')) into o;
  return o;
end $$;
create function public.tree_photos(p_token text, p_ids text[]) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if p_token is null then if public.my_role() is null then return null; end if;
  elsif not exists (select 1 from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now())) then return null; end if;
  return coalesce((select jsonb_object_agg(person_id, jsonb_build_object('h', left(md5(data), 12), 'd', data)) from public.photos where person_id = any(p_ids[1:200])), '{}');
end $$;
revoke execute on function public.tree_photos(text, text[]) from public, anon, authenticated;
grant execute on function public.tree_photos(text, text[]) to anon, authenticated;
revoke execute on function public.tree_sync(text, jsonb) from public, anon, authenticated;
grant execute on function public.tree_sync(text, jsonb) to anon, authenticated;
