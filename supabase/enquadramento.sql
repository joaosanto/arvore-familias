-- Enquadramento das fotografias (29-12-2026): onde fica o centro e quanto se amplia, à parte da imagem. A fotografia nunca muda.
-- Só acrescenta: uma tabela e duas funções. Não mexe em nada do que já existe, nem nos gatilhos do registo.
create table public.photo_frames (
  person_id text primary key check (length(person_id) between 1 and 80),
  foto text not null check (foto ~ '^[0-9a-z]{4,20}$'),  -- marca da fotografia a que se refere: se a fotografia for trocada, o enquadramento deixa de valer
  x real not null check (x between 0 and 1), y real not null check (y between 0 and 1),  -- ponto da fotografia que fica ao centro
  z real not null check (z between 1 and 8),                                             -- ampliação: 1 = a fotografia enche a moldura
  r real not null check (r between 0.05 and 20),                                         -- largura a dividir pela altura da fotografia
  updated_at timestamptz not null default now(), updated_by text
);
alter table public.photo_frames enable row level security;
revoke all on public.photo_frames from anon, authenticated;  -- só pelas duas funções
create function public.photo_frames_get(p_token text default null) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if p_token is null then if public.my_role() is null then return null; end if;
  elsif not exists (select 1 from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now())) then return null; end if;
  return coalesce((select jsonb_object_agg(person_id, jsonb_build_object('h', foto, 'x', x, 'y', y, 'z', z, 'r', r)) from public.photo_frames), '{}');
end $$;
create function public.photo_frame_save(p_person text, p_foto text, p_x real, p_y real, p_z real, p_r real) returns boolean language plpgsql security definer set search_path to '' as $$
begin
  if coalesce(public.my_role(), '') not in ('editor', 'admin') then raise exception 'Sem permissão para acertar fotografias.'; end if;
  if not exists (select 1 from public.photos where person_id = p_person) then raise exception 'Esta pessoa já não tem fotografia.'; end if;
  insert into public.photo_frames (person_id, foto, x, y, z, r, updated_by) values (p_person, p_foto, p_x, p_y, p_z, p_r, lower(auth.jwt() ->> 'email'))
    on conflict (person_id) do update set foto = excluded.foto, x = excluded.x, y = excluded.y, z = excluded.z, r = excluded.r, updated_at = now(), updated_by = excluded.updated_by;
  return true;
end $$;
revoke execute on function public.photo_frames_get(text), public.photo_frame_save(text, text, real, real, real, real) from public, anon, authenticated;
grant execute on function public.photo_frames_get(text) to anon, authenticated;
grant execute on function public.photo_frame_save(text, text, real, real, real, real) to authenticated;
