-- Gravar só o que mudou (29-12-2026). Corre em último. Antes, cada alteração enviava a árvore inteira (quase 8 MB) e duas pessoas a editar punham a base abaixo.
-- p_set / p_was: { people: {id: pessoa}, marriages: {chave: casamento} } depois e antes; null = não existe.
-- Devolve { rev } se ninguém gravou entretanto; { rev, juntou: true } se juntou às alterações de outra pessoa; { rev: -1 } se as duas mexeram na mesma ficha.
-- Corre com as permissões de quem chama, como save_tree: as regras da tabela decidem quem pode gravar.
create or replace function public.save_changes(p_set jsonb, p_was jsonb, p_old_rev bigint) returns jsonb
language plpgsql security invoker set search_path to '' set statement_timeout = '20s' as $$
declare t public.tree; k text; g text; d jsonb; cur jsonb; r bigint;
begin
  if jsonb_typeof(p_set) is distinct from 'object' or jsonb_typeof(p_was) is distinct from 'object' then raise exception 'Pedido inválido.'; end if;
  select * into t from public.tree where id = 1 for update;
  if not found then raise exception 'Sem permissão para gravar.'; end if;
  d := t.data;
  foreach g in array array['people', 'marriages'] loop
    if coalesce(p_set->g, '{}') = '{}'::jsonb then continue; end if;
    cur := coalesce(d->g, '{}');
    if t.rev <> p_old_rev then
      for k in select jsonb_object_keys(p_set->g) loop
        if coalesce(nullif(cur->k, 'null'), '{}') is distinct from coalesce(nullif(p_was->g->k, 'null'), '{}') then return jsonb_build_object('rev', -1); end if;
      end loop;
    end if;
    cur := (cur || (p_set->g)) - array(select e.key from jsonb_each(p_set->g) e where e.value = 'null'::jsonb);
    d := d || jsonb_build_object(g, cur);
  end loop;
  r := greatest(t.rev + 1, (extract(epoch from clock_timestamp()) * 1000)::bigint);
  update public.tree set data = d, rev = r, updated_at = now(), updated_by = lower(auth.jwt() ->> 'email') where id = 1;
  if not found then raise exception 'Sem permissão para gravar.'; end if;
  return jsonb_build_object('rev', r) || case when t.rev <> p_old_rev then '{"juntou":true}'::jsonb else '{}'::jsonb end;
end $$;
revoke execute on function public.save_changes(jsonb, jsonb, bigint) from public, anon;
grant execute on function public.save_changes(jsonb, jsonb, bigint) to authenticated;
notify pgrst, 'reload schema';
