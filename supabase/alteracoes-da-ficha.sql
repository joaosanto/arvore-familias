-- As alterações de uma pessoa, para quem pode ver a árvore (conta ou link). Nunca devolve emails.
-- Links que escondem os dados dos vivos: só as alterações de pessoas já falecidas (a mesma regra da árvore, arv_past).
create index change_log_person on public.change_log (person_id, at desc);
create index change_log_casal on public.change_log (split_part(undo->>'k', '|', 2)) where undo->>'t' = 'm';
create function public.person_log(p_token text, p_id text, p_n int default 16) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare g public.guest_links; esconde boolean := false; ppl jsonb;
begin
  if p_token is null then if public.my_role() is null then return null; end if;
  else
    select * into g from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now());
    if not found then return null; end if;
    esconde := g.hide_living;
  end if;
  if esconde then
    select data->'people' into ppl from public.tree where id = 1;
    if not coalesce(public.arv_past(ppl->p_id), false) then return '{"vivo": true, "l": []}'; end if;
  end if;
  return jsonb_build_object('l', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'at', x.at, 'kind', x.kind, 'person_id', x.person_id, 'person_name', x.person_name, 'fields', x.fields,
      'name', coalesce(x.name, case when x.email like '%@%' then 'Alguém da família' else x.email end),
      'decided_by', case when x.decided_by like '%@%' then coalesce((select m.name from public.members m where m.email = x.decided_by), 'alguém da família') else x.decided_by end,
      'revert_of', x.revert_of, 'reverted_at', x.reverted_at) order by x.at desc, x.id desc)
    from (select c.* from public.change_log c
      where (c.person_id = p_id or (c.undo->>'t' = 'm' and split_part(c.undo->>'k', '|', 2) = p_id))
        -- casamento com alguém vivo: não sai para estes links
        and (not esconde or not exists (select 1 from jsonb_object_keys(c.fields) f where f like 'casamento.%')
          or (c.undo->>'t' = 'm' and (select bool_and(coalesce(public.arv_past(ppl->i), false)) from unnest(string_to_array(c.undo->>'k', '|')) i)))
      order by c.at desc, c.id desc limit least(greatest(coalesce(p_n, 16), 1), 300)) x), '[]'));
end $$;
revoke execute on function public.person_log(text, text, int) from public, anon, authenticated;
grant execute on function public.person_log(text, text, int) to anon, authenticated;
