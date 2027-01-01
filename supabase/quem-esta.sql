-- Quem está na árvore agora, aviso de publicação e enquadramento das fotografias por link de confiança (29-12-2026). Corre em último.
-- Só acrescenta: duas tabelas e duas funções. Não mexe na árvore, nas fotografias nem no registo.
create table public.presencas (quem text primary key, nome text, convidado boolean not null default false, visto timestamptz not null default now());
create table public.site_aviso (id int primary key default 1 check (id = 1), publica_ate timestamptz, versao text not null default '1');
insert into public.site_aviso default values;
alter table public.presencas enable row level security; alter table public.site_aviso enable row level security;
revoke all on public.presencas, public.site_aviso from anon, authenticated;  -- só pela função
-- Cada página aberta e à vista chama isto uma vez por minuto. Quem tem conta vê todos os nomes; quem entra por link vê os de quem edita, o seu e o número dos outros. Nunca sai um email.
create function public.estou_ca(p_token text default null, p_aparelho text default null, p_nome text default null) returns jsonb language plpgsql security definer set search_path to '' as $$
declare g public.guest_links; m public.members; k text; o jsonb;
begin
  if p_token is not null then
    select * into g from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now());
    if not found or coalesce(p_aparelho, '') !~ '^[a-z0-9]{12,32}$' then return null; end if;
    k := 'l:' || left(md5(g.token), 10) || ':' || p_aparelho;
  else
    select * into m from public.members where email = lower(auth.jwt() ->> 'email');
    if not found then return null; end if;
    k := 'c:' || m.email;
  end if;
  -- um link não pode encher a tabela
  if p_token is null or exists (select 1 from public.presencas where quem = k) or (select count(*) from public.presencas where quem like 'l:' || left(md5(g.token), 10) || ':%') < 300 then
    insert into public.presencas (quem, nome, convidado) values (k, nullif(left(trim(coalesce(nullif(m.name, ''), p_nome, '')), 80), ''), p_token is not null)
      on conflict (quem) do update set nome = excluded.nome, visto = now();
  end if;
  delete from public.presencas where visto < now() - interval '1 day';
  select jsonb_build_object('n', count(*), 'links', count(*) filter (where s.convidado),
      'quem', coalesce(jsonb_agg(jsonb_build_object('nome', s.nome, 'c', s.convidado, 'ed', s.ed, 'eu', s.quem = k) order by s.quem <> k, not s.ed, s.convidado, s.nome)
        filter (where p_token is null or s.ed or s.quem = k), '[]')) into o
    from (select p.*, coalesce(x.role in ('editor', 'admin'), false) ed from public.presencas p left join public.members x on not p.convidado and p.quem = 'c:' || x.email
      where p.visto > now() - interval '150 seconds') s;
  return o || (select jsonb_build_object('publica', coalesce(publica_ate > now(), false), 'versao', versao) from public.site_aviso where id = 1)
    || jsonb_build_object('enq', case when p_token is null then m.role in ('editor', 'admin') else coalesce(g.can_suggest and g.trusted, false) end);
end $$;
-- Quem entra por um link de confiança também escolhe a parte da fotografia que se vê. A fotografia nunca muda.
create function public.guest_photo_frame(p_token text, p_person text, p_foto text, p_x real, p_y real, p_z real, p_r real) returns boolean language plpgsql security definer set search_path to '' as $$
declare g public.guest_links;
begin
  select * into g from public.guest_links where token = p_token and can_suggest and trusted and not revoked and (expires_at is null or expires_at > now());
  if not found then raise exception 'Este link não pode acertar fotografias.'; end if;
  if not exists (select 1 from public.photos where person_id = p_person) then raise exception 'Esta pessoa já não tem fotografia.'; end if;
  insert into public.photo_frames (person_id, foto, x, y, z, r, updated_by) values (p_person, p_foto, p_x, p_y, p_z, p_r, 'link: ' || coalesce(g.label, 'convidado'))
    on conflict (person_id) do update set foto = excluded.foto, x = excluded.x, y = excluded.y, z = excluded.z, r = excluded.r, updated_at = now(), updated_by = excluded.updated_by;
  return true;
end $$;
revoke execute on function public.estou_ca(text, text, text), public.guest_photo_frame(text, text, text, real, real, real, real) from public, anon, authenticated;
grant execute on function public.estou_ca(text, text, text) to anon, authenticated;
grant execute on function public.guest_photo_frame(text, text, text, real, real, real, real) to anon, authenticated;
notify pgrst, 'reload schema';
