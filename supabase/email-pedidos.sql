-- Email de quem pede pelo link de convidado (28-12-2026). Corre depois de aceitar-tudo.sql.
-- Só quem gere a árvore o lê; não dá acesso nem se confunde com by_email, que é o das contas.
alter table public.change_requests add column if not exists contact_email text;

drop function if exists public.guest_request(text,text,text,text,jsonb,text);
create function public.guest_request(p_token text, p_name text, p_kind text, p_person text, p_payload jsonb, p_source text, p_email text default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare g public.guest_links; r jsonb; e text := nullif(lower(trim(coalesce(p_email, ''))), '');
begin
  select * into g from public.guest_links where token = p_token and can_suggest and not revoked and (expires_at is null or expires_at > now());
  if not found then raise exception 'Este link já não aceita pedidos.'; end if;
  if e is not null and (length(e) > 200 or e !~ '^[^@\s<>",;:]+@[^@\s<>",;:]+\.[^@\s<>",;:]+$') then raise exception 'Esse email não parece certo.'; end if;
  r := public.arv_add(p_kind, p_person, p_payload, p_source, p_name, null, g.token, coalesce(g.label, 'Link de convidado'), g.trusted);
  if e is not null then update public.change_requests set contact_email = e where id = (r->>'id')::uuid; end if;
  return r;
end $$;
revoke execute on function public.guest_request(text,text,text,text,jsonb,text,text) from public, anon, authenticated;
grant execute on function public.guest_request(text,text,text,text,jsonb,text,text) to anon, authenticated;
