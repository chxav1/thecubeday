-- =====================================================================
-- The Cube del Alma · base de datos del panel (Supabase)
-- Ejecutar UNA vez en Supabase → SQL Editor → New query → Run.
-- Antes: crear el usuario de Quim en Authentication → Users → Add user
-- (con "Auto Confirm User") y poner su email abajo, en la última sección.
-- =====================================================================

-- ---------- Administradores: solo ellos pueden escribir ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

drop policy if exists "admins se ven a sí mismos" on public.admins;
create policy "admins se ven a sí mismos" on public.admins
  for select to authenticated using (user_id = auth.uid());

-- ---------- Ruleta: una sola fila con la configuración ----------
create table if not exists public.ruleta (
  id int primary key default 1 check (id = 1),
  activa boolean not null default true,          -- false = la ruleta sale en pausa en la web
  dias int not null default 3 check (dias between 0 and 60), -- días entre tiradas por persona
  premios jsonb not null default '[]'::jsonb,    -- [{t, emoji, win, c, f, w}]
  mensaje_pausa text not null default 'Volvemos pronto con premios nuevos.',
  updated_at timestamptz not null default now()
);
alter table public.ruleta enable row level security;
drop policy if exists "ruleta: lectura pública" on public.ruleta;
create policy "ruleta: lectura pública" on public.ruleta for select using (true);
drop policy if exists "ruleta: edita admin" on public.ruleta;
create policy "ruleta: edita admin" on public.ruleta for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Tiradas: las crea girar(), el panel las ve en directo ----------
create table if not exists public.tiradas (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  premio text not null check (char_length(premio) <= 80),
  gana boolean not null default false,
  codigo text check (codigo is null or codigo ~ '^CUBE-[A-Z0-9]{5}$'),
  canjeado_at timestamptz
);
create index if not exists tiradas_created_idx on public.tiradas (created_at desc);
create unique index if not exists tiradas_codigo_idx on public.tiradas (codigo) where codigo is not null;
alter table public.tiradas enable row level security;
drop policy if exists "tiradas: admin ve y canjea" on public.tiradas;
create policy "tiradas: admin ve y canjea" on public.tiradas for select to authenticated using (public.is_admin());
drop policy if exists "tiradas: admin canjea" on public.tiradas;
create policy "tiradas: admin canjea" on public.tiradas for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- La tirada se decide aquí, en el servidor: la web solo anima la ruleta hasta el premio que devuelve.
-- Así los códigos CUBE-XXXXX solo los crea la base de datos y el panel puede comprobarlos y canjearlos.
create or replace function public.girar() returns json
language plpgsql security definer set search_path = public as $$
declare
  cfg public.ruleta;
  total numeric; r numeric; acc numeric := 0;
  idx int := 0; elegido jsonb; cod text; alfabeto text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  select * into cfg from public.ruleta where id = 1;
  if cfg is null or not cfg.activa then
    return json_build_object('pausa', true);
  end if;
  select coalesce(sum(greatest((x->>'w')::numeric, 0)), 0) into total from jsonb_array_elements(cfg.premios) x;
  if total <= 0 then return json_build_object('pausa', true); end if;
  r := random() * total;
  for elegido, idx in select e, (o - 1)::int from jsonb_array_elements(cfg.premios) with ordinality as t(e, o) loop
    acc := acc + greatest((elegido->>'w')::numeric, 0);
    exit when r < acc;
  end loop;
  if coalesce((elegido->>'win')::int, 0) = 1 then
    loop
      cod := 'CUBE-';
      for i in 1..5 loop cod := cod || substr(alfabeto, 1 + floor(random() * 32)::int, 1); end loop;
      exit when not exists (select 1 from public.tiradas where codigo = cod);
    end loop;
  end if;
  insert into public.tiradas (premio, gana, codigo)
  values (left(elegido->>'t', 80), coalesce((elegido->>'win')::int, 0) = 1, cod);
  return json_build_object('i', idx, 'premio', elegido->>'t', 'gana', coalesce((elegido->>'win')::int, 0) = 1, 'codigo', cod);
end; $$;
revoke all on function public.girar() from public;
grant execute on function public.girar() to anon, authenticated;

-- ---------- Blog ----------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  titulo text not null check (char_length(titulo) <= 140),
  resumen text not null default '' check (char_length(resumen) <= 300),
  cuerpo text not null default '',                -- texto con saltos de línea; **negrita** y enlaces básicos
  portada text,                                   -- URL pública de la foto de portada
  fotos jsonb not null default '[]'::jsonb,       -- galería: ["url", ...]
  etiqueta text not null default '' check (char_length(etiqueta) <= 30), -- p. ej. "Evento", "Novedad"
  publicado boolean not null default false,
  destacado boolean not null default false,       -- sale el primero en el blog
  popup boolean not null default false,           -- se abre como ventana al entrar en la web
  popup_hasta timestamptz,                        -- deja de salir a partir de esta fecha (opcional)
  boton_texto text not null default '' check (char_length(boton_texto) <= 40),
  boton_url text not null default '' check (boton_url = '' or boton_url ~ '^(https?://|/|#)'),
  publicado_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists posts_pub_idx on public.posts (publicado, publicado_at desc);
alter table public.posts enable row level security;
drop policy if exists "posts: lectura de publicados" on public.posts;
create policy "posts: lectura de publicados" on public.posts for select
  using (publicado or public.is_admin());
drop policy if exists "posts: edita admin" on public.posts;
create policy "posts: edita admin" on public.posts for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- updated_at automático
create or replace function public.tocar_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
drop trigger if exists posts_updated on public.posts;
create trigger posts_updated before update on public.posts for each row execute function public.tocar_updated_at();
drop trigger if exists ruleta_updated on public.ruleta;
create trigger ruleta_updated before update on public.ruleta for each row execute function public.tocar_updated_at();

-- ---------- Fotos del blog (Storage) ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('blog', 'blog', true, 3145728, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update set public = true, file_size_limit = 3145728,
  allowed_mime_types = array['image/webp', 'image/jpeg', 'image/png'];
drop policy if exists "blog: sube admin" on storage.objects;
create policy "blog: sube admin" on storage.objects for insert to authenticated
  with check (bucket_id = 'blog' and public.is_admin());
drop policy if exists "blog: borra admin" on storage.objects;
create policy "blog: borra admin" on storage.objects for delete to authenticated
  using (bucket_id = 'blog' and public.is_admin());
drop policy if exists "blog: actualiza admin" on storage.objects;
create policy "blog: actualiza admin" on storage.objects for update to authenticated
  using (bucket_id = 'blog' and public.is_admin());

-- ---------- Tiempo real: el panel ve las tiradas al momento ----------
do $$ begin
  alter publication supabase_realtime add table public.tiradas;
exception when duplicate_object then null; end $$;

-- ---------- Premios iniciales (los de la web actual) ----------
insert into public.ruleta (id, activa, dias, premios) values (1, true, 3, '[
  {"t":"Tequeños gratis","emoji":"🧀","win":1,"c":"#ff9500","f":"#191a1c","w":8},
  {"t":"Sin premio","emoji":"","win":0,"c":"#191a1c","f":"#e5c6a5","w":27},
  {"t":"Papelón con limón","emoji":"🍋","win":1,"c":"#fbeee0","f":"#603b2a","w":12},
  {"t":"10% de descuento","emoji":"💸","win":1,"c":"#603b2a","f":"#fbeee0","w":10},
  {"t":"Sin premio","emoji":"","win":0,"c":"#191a1c","f":"#e5c6a5","w":27},
  {"t":"Postre gratis","emoji":"🍰","win":1,"c":"#e5c6a5","f":"#191a1c","w":6},
  {"t":"Maracuyito","emoji":"🍹","win":1,"c":"#e21b1b","f":"#fbeee0","w":6},
  {"t":"Casi…","emoji":"⭐","win":0,"c":"#3e1f1f","f":"#ff9500","w":4}
]'::jsonb) on conflict (id) do nothing;

-- ---------- Quim como administrador ----------
-- Cambia el email por el del usuario que has creado en Authentication → Users.
insert into public.admins (user_id)
select id from auth.users where email = 'CAMBIA-ESTE-EMAIL@ejemplo.com'
on conflict do nothing;
-- Comprobación: debe salir 1 fila.
select count(*) as admins from public.admins;
