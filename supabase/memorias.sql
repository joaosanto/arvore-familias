-- Histórias contadas pela família («Em memória»), por escrito ou de viva voz. Só acrescenta: uma tabela e cinco funções. Não mexe na árvore, nas fotografias nem no registo.
-- Nada se apaga: «retirar» esconde (hidden_at) e um administrador pode voltar a mostrar.
create table public.memories (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  person_id text not null check (length(person_id) between 1 and 80),
  body text not null default '' check (length(body) <= 2000),
  voice text check (voice is null or (length(voice) <= 1600000 and voice ~ '^data:audio/(mp4|webm|ogg);base64,[A-Za-z0-9+/]+=*$')),  -- até 2 minutos
  secs int check (secs is null or secs between 1 and 125),
  author text not null check (length(author) between 1 and 80),
  author_person text check (length(author_person) <= 80),   -- quem é na árvore, para se poder dizer «neta»
  by_email text, by_link text,                               -- nunca saem da base
  waiting boolean not null default false,                    -- de quem não é de confiança: espera por um administrador
  hidden_at timestamptz, hidden_by text,
  check (body <> '' or voice is not null)
);
create index memories_person on public.memories (person_id, created_at);
alter table public.memories enable row level security;
revoke all on public.memories from anon, authenticated;  -- só pelas funções

-- quem pede: null se não pode ver. e = esconde os vivos, c = pode contar, t = de confiança
create function public.mem_quem(p_token text) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare g public.guest_links; r text; m public.members;
begin
  if p_token is null then
    r := public.my_role(); if r is null then return null; end if;
    select * into m from public.members where email = lower(auth.jwt() ->> 'email');
    return jsonb_build_object('e', false, 'c', true, 't', r in ('admin', 'editor') or coalesce(m.trusted, false), 'a', r = 'admin', 'm', m.email, 'n', m.name, 'p', m.person_id);
  end if;
  select * into g from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now());
  if not found then return null; end if;
  return jsonb_build_object('e', g.hide_living, 'c', g.can_suggest, 't', g.can_suggest and g.trusted, 'a', false);
end $$;

-- a lista, sem o som (pesa) e sem emails nem links
create function public.memories_get(p_token text default null) returns jsonb language plpgsql stable security definer set search_path to '' as $$
declare q jsonb := public.mem_quem(p_token); ppl jsonb;
begin
  if q is null then return null; end if;
  if (q->>'e')::boolean and exists (select 1 from public.memories) then select data->'people' into ppl from public.tree where id = 1; end if;
  return jsonb_build_object('conta', (q->>'c')::boolean, 'l', coalesce((select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', x.id, 'p', x.person_id, 't', x.body, 's', case when x.voice is not null then coalesce(x.secs, 1) end,
      'n', x.author, 'q', x.author_person, 'at', x.created_at, 'w', case when x.waiting then true end, 'h', case when x.hidden_at is not null then true end,
      'm', case when x.by_email = q->>'m' then true end)) order by x.created_at)
    from public.memories x
    where ((not x.waiting and x.hidden_at is null) or (q->>'a')::boolean or (x.by_email = q->>'m' and x.hidden_at is null))
      and (not (q->>'e')::boolean or coalesce(public.arv_past(ppl->x.person_id), false))), '[]'));
end $$;

create function public.memory_voice(p_token text, p_id uuid) returns text language plpgsql stable security definer set search_path to '' as $$
declare q jsonb := public.mem_quem(p_token); x public.memories;
begin
  if q is null then return null; end if;
  select * into x from public.memories where id = p_id; if not found then return null; end if;
  if (x.waiting or x.hidden_at is not null) and not (q->>'a')::boolean and not coalesce(x.by_email = q->>'m', false) then return null; end if;
  if (q->>'e')::boolean and not coalesce((select public.arv_past(data->'people'->x.person_id) from public.tree where id = 1), false) then return null; end if;
  return x.voice;
end $$;

create function public.memory_add(p_token text, p_person text, p_body text, p_voice text default null, p_secs int default null, p_name text default null, p_author_person text default null) returns jsonb
language plpgsql security definer set search_path to '' as $$
declare q jsonb := public.mem_quem(p_token); b text := trim(coalesce(p_body, '')); n text; k int; pes jsonb; nova uuid;
begin
  if q is null or not (q->>'c')::boolean then raise exception 'Este acesso não pode contar histórias.'; end if;
  n := left(trim(coalesce(nullif(q->>'n', ''), p_name, '')), 80); if n = '' then raise exception 'Falta dizer quem conta.'; end if;
  if b = '' and p_voice is null then raise exception 'Falta a história.'; end if;
  if length(b) > 2000 then raise exception 'A história é comprida demais.'; end if;
  select data->'people'->p_person into pes from public.tree where id = 1;
  if pes is null or ((q->>'e')::boolean and not coalesce(public.arv_past(pes), false)) then raise exception 'Esta pessoa não está na árvore.'; end if;
  perform pg_advisory_xact_lock(hashtext('memories'));
  select count(*) into k from public.memories where created_at > now() - interval '1 day' and ((p_token is null and by_email = q->>'m') or by_link = p_token);
  if k >= 40 then raise exception 'Já foram contadas muitas histórias hoje. Continue amanhã.'; end if;
  if p_voice is not null and (select coalesce(sum(length(voice)), 0) from public.memories) > 100000000 then raise exception 'Já não há espaço para mais gravações. Conte por escrito.'; end if;
  insert into public.memories (person_id, body, voice, secs, author, author_person, by_email, by_link, waiting)
    values (p_person, b, p_voice, case when p_voice is not null then p_secs end, n, coalesce(q->>'p', left(p_author_person, 80)), q->>'m', p_token, not (q->>'t')::boolean) returning id into nova;
  return jsonb_build_object('id', nova, 'w', not (q->>'t')::boolean);
end $$;

-- retirar (quem contou ou um administrador) e voltar a mostrar ou aprovar (só um administrador)
create function public.memory_show(p_id uuid, p_show boolean) returns boolean language plpgsql security definer set search_path to '' as $$
declare q jsonb := public.mem_quem(null);
begin
  if q is null or p_show is null or (p_show and not (q->>'a')::boolean) then raise exception 'Sem permissão.'; end if;
  update public.memories set hidden_at = case when p_show then null else now() end, hidden_by = case when p_show then null else q->>'m' end, waiting = waiting and not p_show
    where id = p_id and ((q->>'a')::boolean or by_email = q->>'m');
  if not found then raise exception 'Sem permissão.'; end if;
  return true;
end $$;
revoke execute on function public.mem_quem(text), public.memories_get(text), public.memory_voice(text, uuid), public.memory_add(text, text, text, text, int, text, text), public.memory_show(uuid, boolean) from public, anon, authenticated;
grant execute on function public.memories_get(text), public.memory_voice(text, uuid), public.memory_add(text, text, text, text, int, text, text) to anon, authenticated;
grant execute on function public.memory_show(uuid, boolean) to authenticated;
notify pgrst, 'reload schema';
