-- Recortes das fotografias (31-12-2026): máscara pequena que separa a pessoa do fundo, para a Constelação em tamanho real.
-- Só acrescenta: uma tabela e uma função de leitura. As fotografias não mudam. Sem ela, a página mostra os retratos com moldura.
create table public.photo_masks (
  person_id text primary key check (length(person_id) between 1 and 80),
  de text not null check (de ~ '^[0-9a-f]{12}$'),   -- marca da imagem de onde se tirou (a que se mostra: melhorada ou original). Se mudar, a máscara deixa de servir
  data text not null check (data ~ '^data:image/(png|webp);base64,[A-Za-z0-9+/=]+$' and length(data) < 40000),
  cara real not null check (cara > 0 and cara <= 1), -- altura da cara em partes da altura da fotografia
  updated_at timestamptz not null default now()
);
alter table public.photo_masks enable row level security;
revoke all on public.photo_masks from anon, authenticated;  -- só pela função
-- as máscaras das pessoas pedidas, só para quem pode ver as fotografias. Null = sem acesso
create function public.fotos_recortes(p_token text default null, p_ids text[] default null) returns jsonb language plpgsql stable security definer set search_path to '' as $$
begin
  if p_token is null then if public.my_role() is null then return null; end if;
  elsif not exists (select 1 from public.guest_links where token = p_token and not revoked and (expires_at is null or expires_at > now())) then return null; end if;
  return coalesce((select jsonb_object_agg(k.person_id, jsonb_build_object('m', k.data, 'h', k.cara))
    from public.photo_masks k join public.photos f using (person_id) left join public.photo_better b on b.person_id = k.person_id and b.usar and b.de = left(md5(f.data), 12)
    where k.person_id = any(p_ids[1:200]) and k.de = left(md5(coalesce(b.data, f.data)), 12)), '{}');
end $$;
revoke execute on function public.fotos_recortes(text, text[]) from public, anon, authenticated;
grant execute on function public.fotos_recortes(text, text[]) to anon, authenticated;
-- gravar recortes: só administradores, e só os que foram feitos da fotografia que está agora à vista. [{id,de,m,h}] -> quantos entraram
create function public.fotos_recortes_guardar(p_lista jsonb) returns int language plpgsql security definer set search_path to '' as $$
declare n int;
begin
  if public.my_role() is distinct from 'admin' then raise exception 'Só administradores.' using errcode = '42501'; end if;
  if jsonb_typeof(p_lista) is distinct from 'array' or jsonb_array_length(p_lista) > 100 then raise exception 'Lista inválida.'; end if;
  insert into public.photo_masks as k (person_id, de, data, cara)
    select f.person_id, l.x->>'de', l.x->>'m', (l.x->>'h')::real from jsonb_array_elements(p_lista) l(x)
      join public.photos f on f.person_id = l.x->>'id' left join public.photo_better b on b.person_id = f.person_id and b.usar and b.de = left(md5(f.data), 12)
      where l.x->>'de' = left(md5(coalesce(b.data, f.data)), 12)
  on conflict (person_id) do update set de = excluded.de, data = excluded.data, cara = excluded.cara, updated_at = now();
  get diagnostics n = row_count; return n;
end $$;
revoke execute on function public.fotos_recortes_guardar(jsonb) from public, anon, authenticated;
grant execute on function public.fotos_recortes_guardar(jsonb) to authenticated;
notify pgrst, 'reload schema';
