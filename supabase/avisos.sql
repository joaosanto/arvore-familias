-- Email ao administrador quando alguém da família muda alguma coisa (28-12-2026). Corre depois de repor.sql.
-- De 5 em 5 minutos junta o que houve de novo num só email. O envio é da função supabase/functions/arvore-avisos.
alter table public.tree_settings add column if not exists avisar boolean not null default true;
create table public.notice_state (
  id integer primary key default 1 check (id = 1),
  token text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  last_log bigint not null default 0,
  last_at timestamptz not null default now()
);
alter table public.notice_state enable row level security;
revoke all on public.notice_state from anon, authenticated;
insert into public.notice_state (last_log) select coalesce(max(id), 0) from public.change_log;

-- o que falta avisar; não conta o que o próprio administrador fez
create function public.arv_news() returns jsonb language sql stable security definer set search_path to '' as $$
  with s as (select * from public.notice_state where id = 1), adm as (select email from public.members where role = 'admin'),
  l as (select c.* from public.change_log c, s where c.id > s.last_log and c.revert_of is null and coalesce(c.email, '') <> 'Pesquisa, através do Claude' and coalesce(c.email, '') not in (select email from adm)),
  q as (select r.* from public.change_requests r, s where r.created_at > s.last_at and r.status = 'pendente' and coalesce(r.by_email, '') not in (select email from adm)),
  a as (select x.* from public.access_requests x, s where x.created_at > s.last_at and x.status = 'pendente')
  select case when not (select avisar from public.tree_settings where id = 1) or not (exists (select 1 from l) or exists (select 1 from q) or exists (select 1 from a)) then null else jsonb_build_object(
    'ate_log', greatest((select last_log from s), (select max(id) from l)),
    'ate', greatest((select last_at from s), (select max(created_at) from q), (select max(created_at) from a)),
    'total', (select count(*) from l),
    'mudou', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'pessoa', person_name, 'quem', coalesce(name, email), 'fields', fields) order by id) from (select * from l order by id limit 40) y), '[]'),
    'pedidos', coalesce((select jsonb_agg(jsonb_build_object('kind', kind, 'pessoa', person_name, 'quem', by_name, 'texto', payload->>'text') order by created_at) from q), '[]'),
    'acessos', coalesce((select jsonb_agg(jsonb_build_object('quem', name, 'nota', note) order by created_at) from a), '[]')) end $$;

create function public.arv_notice(p_token text) returns jsonb language plpgsql security definer set search_path to '' as $$
begin
  if not exists (select 1 from public.notice_state where id = 1 and token = p_token) then raise exception 'Sem acesso.'; end if;
  return coalesce(public.arv_news(), '{}');
end $$;
create function public.arv_notice_done(p_token text, p_log bigint, p_at timestamptz) returns void language plpgsql security definer set search_path to '' as $$
begin
  update public.notice_state set last_log = greatest(last_log, p_log), last_at = greatest(last_at, p_at) where id = 1 and token = p_token;
  if not found then raise exception 'Sem acesso.'; end if;
end $$;
-- quem liga os avisos não recebe o que ficou para trás enquanto estiveram desligados
create function public.arv_notice_on() returns trigger language plpgsql security definer set search_path to '' as $$
begin update public.notice_state set last_log = greatest(last_log, (select coalesce(max(id), 0) from public.change_log)), last_at = now() where id = 1; return null; end $$;
create trigger settings_notice after update of avisar on public.tree_settings for each row when (new.avisar and not old.avisar) execute function public.arv_notice_on();

revoke execute on function public.arv_news(), public.arv_notice(text), public.arv_notice_done(text,bigint,timestamptz), public.arv_notice_on() from public, anon, authenticated;
do $$ begin if exists (select 1 from pg_roles where rolname = 'service_role') then
  grant execute on function public.arv_notice(text), public.arv_notice_done(text,bigint,timestamptz) to service_role; end if; end $$;
