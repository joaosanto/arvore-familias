-- Fotografias melhoradas (30-12-2026): a versão melhorada fica à parte; a original, em public.photos, nunca muda nem se apaga.
-- Só acrescenta: uma tabela e quatro funções. Sem ela, a página funciona e mostra as originais.
create table public.photo_better (
  person_id text primary key check (length(person_id) between 1 and 80),
  de text not null check (de ~ '^[0-9a-f]{12}$'),   -- marca da original a que se refere: se a original for trocada, a melhorada deixa de aparecer
  data text not null check (data ~ '^data:image/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$' and length(data) < 400000),
  usar boolean not null default true,                -- falso = voltou-se a usar a original (a melhorada fica guardada)
  x real not null default .5 check (x between 0 and 1), y real not null default .5 check (y between 0 and 1),
  z real not null default 1 check (z between 1 and 8), r real not null check (r between 0.05 and 20),
  updated_at timestamptz not null default now(), updated_by text
);
alter table public.photo_better enable row level security;
revoke all on public.photo_better from anon, authenticated;  -- só pelas funções
-- sem p_ids: a lista, sem imagens. Com p_ids: as imagens pedidas. Null = sem acesso
create function public.fotos_melhores(p_token text default null, p_ids text[] default null) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if p_token is null then if public.my_role() is null then return null; end if;
  elsif not exists (select 1 from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now())) then return null; end if;
  return coalesce((select jsonb_object_agg(b.person_id, case when p_ids is null
      then jsonb_build_object('h', left(md5(b.data), 12), 'de', b.de, 'u', b.usar, 'x', b.x, 'y', b.y, 'z', b.z, 'r', b.r)
      else jsonb_build_object('h', left(md5(b.data), 12), 'd', b.data) end)
    from public.photo_better b join public.photos f using (person_id)
    where left(md5(f.data), 12) = b.de and (p_ids is null or b.person_id = any(p_ids[1:200]))), '{}');
end $$;
-- só administradores: guardar uma melhorada, e escolher qual das duas se usa
create function public.foto_melhor_guardar(p_person text, p_de text, p_data text, p_x real, p_y real, p_z real, p_r real) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if coalesce(public.my_role(), '') <> 'admin' then raise exception 'Só quem administra pode guardar fotografias melhoradas.'; end if;
  if not exists (select 1 from public.photos where person_id = p_person and left(md5(data), 12) = p_de) then raise exception 'A fotografia original já não é a mesma.'; end if;
  insert into public.photo_better (person_id, de, data, x, y, z, r, updated_by) values (p_person, p_de, p_data, p_x, p_y, p_z, p_r, lower(auth.jwt() ->> 'email'))
    on conflict (person_id) do update set de = excluded.de, data = excluded.data, usar = true, x = excluded.x, y = excluded.y, z = excluded.z, r = excluded.r, updated_at = now(), updated_by = excluded.updated_by;
  return true;
end $$;
create function public.foto_melhor_usar(p_person text, p_usar boolean) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if coalesce(public.my_role(), '') <> 'admin' then raise exception 'Só quem administra pode escolher a fotografia que se usa.'; end if;
  update public.photo_better set usar = p_usar, updated_at = now(), updated_by = lower(auth.jwt() ->> 'email') where person_id = p_person;
  if not found then raise exception 'Esta pessoa não tem fotografia melhorada.'; end if;
  return true;
end $$;
-- a parte que se vê da melhorada; o enquadramento da original (photo_frames) fica como estava
create function public.foto_melhor_quadro(p_token text, p_person text, p_x real, p_y real, p_z real) returns boolean language plpgsql security definer set search_path to '' as $$
declare q text;
begin
  if p_token is null then
    if coalesce(public.my_role(), '') not in ('editor', 'admin') then raise exception 'Sem permissão para acertar fotografias.'; end if;
    q := lower(auth.jwt() ->> 'email');
  else
    select 'link: ' || coalesce(label, 'convidado') into q from public.guest_links where token = p_token and can_suggest and trusted and not revoked and (expires_at is null or expires_at > now());
    if not found then raise exception 'Este link não pode acertar fotografias.'; end if;
  end if;
  update public.photo_better set x = p_x, y = p_y, z = p_z, updated_at = now(), updated_by = q where person_id = p_person;
  if not found then raise exception 'Esta pessoa não tem fotografia melhorada.'; end if;
  return true;
end $$;
revoke execute on function public.fotos_melhores(text, text[]), public.foto_melhor_guardar(text, text, text, real, real, real, real), public.foto_melhor_usar(text, boolean), public.foto_melhor_quadro(text, text, real, real, real) from public, anon, authenticated;
grant execute on function public.fotos_melhores(text, text[]), public.foto_melhor_quadro(text, text, real, real, real) to anon, authenticated;
grant execute on function public.foto_melhor_guardar(text, text, text, real, real, real, real), public.foto_melhor_usar(text, boolean) to authenticated;
notify pgrst, 'reload schema';
