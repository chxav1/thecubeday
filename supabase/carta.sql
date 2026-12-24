-- =====================================================================
-- The Cube del Alma · la carta, editable desde el panel (/admin → Carta)
-- Ejecutar DESPUÉS de schema.sql y, a continuación, carta-inicial.sql (mete los platos que ya había).
-- Se puede ejecutar varias veces: no borra platos ni traducciones.
--
-- Cómo funciona
--   · carta_grupos: los apartados (Vinos, Nachos…) dentro de las 4 secciones fijas.
--   · carta_platos: un plato por fila. Las opciones van en jsonb con el mismo formato que cartas/menu.js.
--   · carta_textos: traducciones, una fila por texto en español. '' = se deja en español a propósito.
--   · carta_version: sube sola con cada cambio. La web la mira cada pocos segundos y, si ha subido, pide la carta entera.
-- =====================================================================

create table if not exists public.carta_grupos (
  id text primary key check (id ~ '^[a-z0-9-]{1,80}$'),
  seccion text not null check (seccion in ('bebidas', 'aperitivos', 'arepas', 'postres')),
  nombre text not null check (char_length(nombre) between 1 and 60 and nombre !~ '[<>]'),       -- nombre interno: la portada enlaza con él
  titulo text not null check (char_length(titulo) between 1 and 60 and titulo !~ '[<>]'),       -- el que se lee en la carta
  antetitulo text not null default '' check (char_length(antetitulo) <= 60 and antetitulo !~ '[<>]'),
  nota text not null default '' check (char_length(nota) <= 140 and nota !~ '[<>]'),
  foto text check (char_length(foto) <= 300 and foto ~ '^[A-Za-z0-9/_.:%-]+$'),
  creador boolean not null default false,        -- enseña el botón "Crea tu propia arepa"
  orden int not null default 0
);

create table if not exists public.carta_platos (
  k text primary key check (k ~ '^[a-z0-9-]{1,80}$'),
  grupo text not null references public.carta_grupos (id),
  nombre text not null check (char_length(nombre) between 1 and 80 and nombre !~ '[<>]'),
  descripcion text not null default '' check (char_length(descripcion) <= 300 and descripcion !~ '[<>]'),
  precio numeric(6,2) check (precio >= 0),       -- null = sin precio a la vista
  foto text check (char_length(foto) <= 300 and foto ~ '^[A-Za-z0-9/_.:%-]+$'),   -- ruta en img/ sin .webp, o URL completa si se subió desde el panel
  entera boolean not null default false,         -- foto sin recortar (latas y botellas)
  veggie boolean not null default false,
  vegano boolean not null default false,
  opciones jsonb not null default '[]'::jsonb
    check (jsonb_typeof(opciones) = 'array' and char_length(opciones::text) <= 20000 and opciones::text !~ '[<>]'),
  estado text not null default 'visible' check (estado in ('visible', 'agotado', 'oculto')),
  orden int not null default 0
);
create index if not exists carta_platos_grupo on public.carta_platos (grupo, orden);

create table if not exists public.carta_textos (
  es text primary key check (char_length(es) between 1 and 300),
  tr jsonb not null default '{}'::jsonb check (jsonb_typeof(tr) = 'object' and char_length(tr::text) <= 6000 and tr::text !~ '[<>]')
);

create table if not exists public.carta_version (
  id int primary key default 1 check (id = 1),
  v bigint not null default 1
);
insert into public.carta_version (id) values (1) on conflict do nothing;

create or replace function public.carta_sube_version() returns trigger
language plpgsql security definer set search_path = public as $$
begin update public.carta_version set v = v + 1 where id = 1; return null; end; $$;
revoke all on function public.carta_sube_version() from public;
do $$ declare t text; begin
  foreach t in array array['carta_grupos', 'carta_platos', 'carta_textos'] loop
    execute format('drop trigger if exists carta_version on public.%I', t);
    execute format('create trigger carta_version after insert or update or delete on public.%I for each statement execute function public.carta_sube_version()', t);
  end loop;
end $$;

-- ---------- Permisos: todos leen (menos lo escondido), solo Quim cambia ----------
alter table public.carta_grupos enable row level security;
alter table public.carta_platos enable row level security;
alter table public.carta_textos enable row level security;
alter table public.carta_version enable row level security;
revoke all on public.carta_grupos, public.carta_platos, public.carta_textos, public.carta_version from anon, authenticated;
grant select on public.carta_grupos, public.carta_platos, public.carta_textos, public.carta_version to anon, authenticated;
grant insert, update, delete on public.carta_grupos, public.carta_platos, public.carta_textos to authenticated;

drop policy if exists "carta: se lee" on public.carta_grupos;
create policy "carta: se lee" on public.carta_grupos for select using (true);
drop policy if exists "carta: edita admin" on public.carta_grupos;
create policy "carta: edita admin" on public.carta_grupos for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "carta: se lee" on public.carta_platos;
create policy "carta: se lee" on public.carta_platos for select using (estado <> 'oculto' or public.is_admin());
drop policy if exists "carta: edita admin" on public.carta_platos;
create policy "carta: edita admin" on public.carta_platos for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "carta: se lee" on public.carta_textos;
create policy "carta: se lee" on public.carta_textos for select using (true);
drop policy if exists "carta: edita admin" on public.carta_textos;
create policy "carta: edita admin" on public.carta_textos for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "carta: se lee" on public.carta_version;
create policy "carta: se lee" on public.carta_version for select using (true);

-- ---------- La carta entera de una vez, con los nombres que usa cartas/carta.js ----------
create or replace function public.carta_publica() returns json
language sql stable set search_path = public as $$
  select json_build_object(
    'v', (select v from carta_version where id = 1),
    'g', coalesce((
      select json_agg(json_build_object(
        'cat', g.seccion, 'name', g.nombre, 'title', g.titulo, 'kind', g.antetitulo, 'tip', g.nota, 'banner', g.foto, 'builder', g.creador,
        'items', coalesce((
          select json_agg(json_build_object('k', p.k, 'n', p.nombre, 'p', p.precio, 'd', p.descripcion, 'img', p.foto, 'pk', p.entera,
            'veg', p.veggie, 'vegan', p.vegano, 'opts', p.opciones, 'out', p.estado = 'agotado') order by p.orden, p.k)
          from carta_platos p where p.grupo = g.id and p.estado <> 'oculto'), '[]'::json)
      ) order by g.orden, g.id) from carta_grupos g), '[]'::json),
    't', coalesce((select json_object_agg(es, tr) from carta_textos), '{}'::json));
$$;
revoke all on function public.carta_publica() from public;
grant execute on function public.carta_publica() to anon, authenticated;

-- Guarda el orden de una lista de golpe. Con RLS: si no es Quim, no cambia nada.
create or replace function public.carta_ordena(p_tabla text, p_ids text[]) returns void
language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'sin permiso'; end if;
  if p_tabla = 'platos' then
    update carta_platos t set orden = x.o from unnest(p_ids) with ordinality x(id, o) where t.k = x.id;
  else
    update carta_grupos t set orden = x.o from unnest(p_ids) with ordinality x(id, o) where t.id = x.id;
  end if;
end; $$;
revoke all on function public.carta_ordena(text, text[]) from public, anon;
grant execute on function public.carta_ordena(text, text[]) to authenticated;

-- ---------- Fotos de los platos (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('carta', 'carta', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];
drop policy if exists "carta: sube admin" on storage.objects;
create policy "carta: sube admin" on storage.objects for insert to authenticated with check (bucket_id = 'carta' and public.is_admin());
drop policy if exists "carta: ve admin" on storage.objects;
create policy "carta: ve admin" on storage.objects for select to authenticated using (bucket_id = 'carta' and public.is_admin());
drop policy if exists "carta: borra admin" on storage.objects;
create policy "carta: borra admin" on storage.objects for delete to authenticated using (bucket_id = 'carta' and public.is_admin());

notify pgrst, 'reload schema';
select 'carta lista' as estado, (select count(*) from public.carta_platos) as platos;
