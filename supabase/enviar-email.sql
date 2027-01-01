-- Enviar convites e respostas pelo Gmail do dono da árvore (29-12-2026). Corre depois de quem-esta.sql. O envio é da função supabase/functions/arvore-enviar.
-- Só o dono envia, só para emails que a árvore já conhece, e no máximo 60 por dia. Guarda para quem e quando, nunca o texto.
create table public.mail_sent (id bigint generated always as identity primary key, at timestamptz not null default now(), para text not null, tipo text not null, enviado boolean not null default false);
alter table public.mail_sent enable row level security; revoke all on public.mail_sent from anon, authenticated;
create function public.mail_begin(p_to text, p_tipo text) returns bigint language plpgsql security definer set search_path to '' as $$
declare e text := lower(trim(coalesce(p_to, ''))); i bigint;
begin
  if not public.can_revert() then raise exception 'Só o dono da árvore envia emails.'; end if;
  if p_tipo is null or p_tipo not in ('convite', 'resposta') then raise exception 'Pedido inválido.'; end if;
  if not exists (select 1 from public.members where email = e) and not exists (select 1 from public.change_requests where e in (lower(contact_email), lower(by_email))) and not exists (select 1 from public.access_requests where email = e)
    then raise exception 'A árvore não conhece este email.'; end if;
  perform pg_advisory_xact_lock(hashtext('arv_email'));
  if (select count(*) from public.mail_sent where at > now() - interval '1 day') >= 60 then raise exception 'Já saíram muitos emails hoje. Tente amanhã.'; end if;
  insert into public.mail_sent (para, tipo) values (e, p_tipo) returning id into i; return i;
end $$;
create function public.mail_done(p_id bigint) returns void language plpgsql security definer set search_path to '' as $$
begin if not public.can_revert() then raise exception 'Sem permissão.'; end if; update public.mail_sent set enviado = true where id = p_id; end $$;
revoke execute on function public.mail_begin(text, text), public.mail_done(bigint) from public, anon, authenticated;
grant execute on function public.mail_begin(text, text), public.mail_done(bigint) to authenticated;
notify pgrst, 'reload schema';
