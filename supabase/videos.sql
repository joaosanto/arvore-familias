-- Vídeos da família (YouTube, «não listados»), ligados a uma ou mais pessoas.
-- Só acrescenta: duas tabelas e cinco funções. Não mexe na árvore, nas fotografias nem no registo. Aplicar ANTES de publicar a página.
-- Dois públicos:
--   'familia'  toda a família dos vídeos, com conta ou por link, depois de dizer quem é na árvore. As outras raízes da árvore não veem.
--   'direta'   só as contas que um administrador marcar (video_viewers). Por link nunca.
-- Dizer quem se é não é uma prova: em 'familia' isso basta, por escolha dele; em 'direta' não.
-- A quem não pode ver, a base não diz que há vídeos. Nada se apaga: «retirar» esconde (hidden_at) e um administrador pode voltar a mostrar.
create table public.videos (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  yt text not null check (yt ~ '^[A-Za-z0-9_-]{11}$'),
  title text not null check (length(title) between 1 and 120),
  year int check (year between 1890 and 2200),
  people text[] not null check (cardinality(people) between 1 and 40),
  who text not null default 'direta' check (who in ('familia', 'direta')),
  secs int check (secs between 1 and 36000),
  cover text check (length(cover) <= 90000 and cover ~ '^data:image/jpeg;base64,[A-Za-z0-9+/]+=*$'),  -- capa guardada aqui, para não pedir nada ao YouTube antes de se carregar
  by_email text, hidden_at timestamptz
);
create unique index videos_yt on public.videos (yt);
create table public.video_viewers (email text primary key references public.members(email) on update cascade on delete cascade, added_at timestamptz not null default now());
alter table public.videos enable row level security;
alter table public.video_viewers enable row level security;
revoke all on public.videos, public.video_viewers from public, anon, authenticated;  -- só pelas funções

-- É da família dos vídeos? Quem descende dos avós (ou pais) de alguém que aparece num vídeo 'familia', e os cônjuges, menos os divorciados.
-- Lê só as fichas de que precisa: sobe a partir dos vídeos (2 gerações) e a partir da pessoa (até 9), e vê se se encontram.
create function public.video_familia(p_person text) returns boolean language plpgsql stable security definer set search_path to '' as $$
declare P jsonb; M jsonb; raiz text[]; g text[]; v text[]; x text; i int;
begin
  if coalesce(p_person, '') = '' then return false; end if;
  select array_agg(distinct u) into raiz from public.videos w, unnest(w.people) u where w.who = 'familia' and w.hidden_at is null;
  if raiz is null then return false; end if;
  select data->'people', data->'marriages' into P, M from public.tree where id = 1;
  if not coalesce(P ? p_person, false) then return false; end if;
  g := raiz;
  for i in 1..2 loop
    select array_agg(distinct a) into g from unnest(g) k, lateral (values (P->k->>'father'), (P->k->>'mother')) z(a) where P ? a;
    exit when g is null; raiz := raiz || g;
  end loop;
  -- a própria pessoa e quem casou com ela
  select array_agg(distinct o) into v from (select p_person o union all
    select e.o from jsonb_array_elements_text(case when jsonb_typeof(P->p_person->'spouses') = 'array' then P->p_person->'spouses' else '[]' end) e(o)
    where P ? e.o and coalesce(M->(least(e.o collate "C", p_person collate "C") || '|' || greatest(e.o collate "C", p_person collate "C"))->>'status', '') <> 'divorciados') q;
  for i in 0..9 loop
    if v && raiz then return true; end if;
    select array_agg(distinct a) into v from unnest(v) k, lateral (values (P->k->>'father'), (P->k->>'mother')) z(a) where P ? a;
    exit when v is null;
  end loop;
  return false;
end $$;

-- a quem não pode ver devolve null, sem dizer que há vídeos
create function public.videos_get(p_token text default null, p_person text default null) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare r text; eu text; adm boolean := false; tudo boolean := false; fam boolean; quem text := p_person;
begin
  if p_token is not null then
    if not exists (select 1 from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now())) then return null; end if;
  else
    r := public.my_role(); if r is null then return null; end if;
    eu := lower(auth.jwt() ->> 'email'); adm := r = 'admin';
    tudo := adm or exists (select 1 from public.video_viewers v where v.email = eu);
    if quem is null then select person_id into quem from public.members where email = eu; end if;
  end if;
  fam := tudo or public.video_familia(quem);
  if not fam then return null; end if;
  return jsonb_build_object('adm', adm,
    'l', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', v.id, 'yt', v.yt, 't', v.title, 'a', v.year, 'p', v.people, 's', v.secs, 'c', v.cover, 'd', case when v.who = 'direta' then true end, 'h', case when v.hidden_at is not null then true end)) order by v.year nulls last, v.created_at)
      from public.videos v where adm or (v.hidden_at is null and (tudo or v.who = 'familia'))), '[]'),
    'q', case when adm then (select jsonb_agg(jsonb_build_object('e', m.email, 'n', m.name, 'p', m.person_id, 'adm', m.role = 'admin', 'v', m.role = 'admin' or x.email is not null) order by m.name) from public.members m left join public.video_viewers x on x.email = m.email) end);
end $$;

create function public.video_save(p_id uuid, p_yt text, p_title text, p_year int, p_people text[], p_who text default 'direta') returns uuid language plpgsql security definer set search_path to '' as $$
declare L text[]; nova uuid;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Sem permissão.'; end if;
  if p_yt is null or p_yt !~ '^[A-Za-z0-9_-]{11}$' then raise exception 'O link não é de um vídeo do YouTube.'; end if;
  if p_who is null or p_who not in ('familia', 'direta') then raise exception 'Falta escolher quem vê.'; end if;
  if trim(coalesce(p_title, '')) = '' then raise exception 'Falta o título.'; end if;
  select array_agg(distinct x) into L from unnest(p_people) x, public.tree t where t.id = 1 and t.data->'people' ? x;
  if L is null then raise exception 'Falta escolher as pessoas.'; end if;
  if exists (select 1 from public.videos where yt = p_yt and id is distinct from p_id) then raise exception 'Este vídeo já está na árvore.'; end if;
  if p_id is null then insert into public.videos (yt, title, year, people, who, by_email) values (p_yt, left(trim(p_title), 120), p_year, L, p_who, lower(auth.jwt() ->> 'email')) returning id into nova;
  else update public.videos set secs = case when yt = p_yt then secs end, cover = case when yt = p_yt then cover end, who = p_who, yt = p_yt, title = left(trim(p_title), 120), year = p_year, people = L where id = p_id returning id into nova; end if;
  if nova is null then raise exception 'Este vídeo já não existe.'; end if;
  return nova;
end $$;

create function public.video_show(p_id uuid, p_show boolean) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if public.my_role() is distinct from 'admin' or p_show is null then raise exception 'Sem permissão.'; end if;
  update public.videos set hidden_at = case when p_show then null else now() end where id = p_id;
  if not found then raise exception 'Este vídeo já não existe.'; end if; return true;
end $$;

create function public.video_viewer(p_email text, p_ve boolean) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if public.my_role() is distinct from 'admin' or p_ve is null then raise exception 'Sem permissão.'; end if;
  if not exists (select 1 from public.members where email = lower(p_email)) then raise exception 'Esta conta não existe.'; end if;
  if p_ve then insert into public.video_viewers (email) values (lower(p_email)) on conflict do nothing; else delete from public.video_viewers where email = lower(p_email); end if;
  return true;
end $$;
revoke execute on function public.video_familia(text), public.videos_get(text, text), public.video_save(uuid, text, text, int, text[], text), public.video_show(uuid, boolean), public.video_viewer(text, boolean) from public, anon, authenticated;
grant execute on function public.videos_get(text, text) to anon, authenticated;
grant execute on function public.video_save(uuid, text, text, int, text[], text), public.video_show(uuid, boolean), public.video_viewer(text, boolean) to authenticated;
-- a capa, já pequena; aplicado à parte como `arvore_videos_capa`
create function public.video_cover(p_id uuid, p_cover text) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Sem permissão.'; end if;
  update public.videos set cover = p_cover where id = p_id;
  if not found then raise exception 'Este vídeo já não existe.'; end if; return true;
end $$;
revoke execute on function public.video_cover(uuid, text) from public, anon, authenticated;
grant execute on function public.video_cover(uuid, text) to authenticated;
notify pgrst, 'reload schema';
