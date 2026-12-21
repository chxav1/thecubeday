-- =====================================================================
-- The Cube Games · puntos y canjes de verdad
-- Ejecutar DESPUÉS de schema.sql, reservas.sql y empleados.sql (si se vuelve a ejecutar empleados.sql, repetir este).
-- Se puede ejecutar varias veces: no borra puntos, premios ni canjes.
--
-- Cómo funciona
--   · Cada móvil es un jugador. Guarda una clave secreta; aquí solo se guarda su huella (sha256). Sin nombres ni emails.
--   · Los puntos los suma la base de datos, con topes por día y comprobando que la partida duró lo suficiente.
--   · Quim decide premios, precios y CUÁNTOS se pueden canjear por semana: ese es el gasto máximo, pase lo que pase.
--   · Los canjes empiezan CERRADOS (juegos_ajustes.abierto = false). Se abren desde el panel.
-- =====================================================================

create table if not exists public.juegos_ajustes (
  id int primary key default 1 check (id = 1),
  abierto boolean not null default false,
  canjes_semana int not null default 1 check (canjes_semana between 1 and 20),   -- por jugador
  caduca_dias int not null default 30 check (caduca_dias between 1 and 365)
);
insert into public.juegos_ajustes (id) values (1) on conflict do nothing;

create table if not exists public.juegos_jugadores (
  id uuid primary key default gen_random_uuid(),
  huella text not null unique,
  puntos int not null default 0 check (puntos >= 0),
  creado timestamptz not null default now(),
  visto timestamptz not null default now()
);

create table if not exists public.juegos_partidas (
  id uuid primary key default gen_random_uuid(),
  jugador uuid not null references public.juegos_jugadores (id) on delete cascade,
  juego text not null check (juego in ('ajedrez', 'carrera', 'catatumbo')),
  empieza timestamptz not null default now(),
  termina timestamptz
);
create index if not exists juegos_partidas_abiertas on public.juegos_partidas (jugador, juego) where termina is null;

create table if not exists public.juegos_movimientos (
  id bigint generated always as identity primary key,
  jugador uuid not null references public.juegos_jugadores (id) on delete cascade,
  juego text not null,          -- ajedrez, carrera, catatumbo o canje
  tipo text not null,
  puntos int not null,
  dia date not null default (now() at time zone 'Europe/Madrid')::date,
  creado timestamptz not null default now()
);
create index if not exists juegos_mov_dia on public.juegos_movimientos (jugador, juego, dia);

create table if not exists public.juegos_premios (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (char_length(nombre) between 2 and 60),
  detalle text not null default '' check (char_length(detalle) <= 140),
  dibujo text not null default 'arepa' check (dibujo in ('arepa', 'tequenos', 'empanada', 'bebida', 'menu', 'regalo')),
  coste int not null check (coste between 1 and 1000000),
  por_semana int not null default 0 check (por_semana between 0 and 1000),        -- 0 = agotado
  activo boolean not null default true,
  orden int not null default 0
);
-- la lista que ya se enseñaba en la portada; Quim la cambia en su panel
insert into public.juegos_premios (nombre, detalle, dibujo, coste, por_semana, orden)
select * from (values
  ('Ración de tequeños', 'Seis tequeños con su salsa', 'tequenos', 1500, 5, 1),
  ('Arepa a elegir', 'La que quieras de la carta', 'arepa', 3000, 5, 2),
  ('Menú para dos', 'Dos platos y dos bebidas', 'menu', 6000, 1, 3)
) v where not exists (select 1 from public.juegos_premios);

create table if not exists public.juegos_canjes (
  id uuid primary key default gen_random_uuid(),
  jugador uuid references public.juegos_jugadores (id) on delete set null,
  premio_id uuid references public.juegos_premios (id) on delete set null,
  premio text not null,
  coste int not null,
  codigo text not null unique check (codigo ~ '^CUBE-[A-Z0-9]{5}$'),
  creado timestamptz not null default now(),
  caduca timestamptz not null,
  canjeado_at timestamptz
);
create index if not exists juegos_canjes_semana on public.juegos_canjes (premio_id, creado);

-- ---------- Permisos: nadie toca las tablas desde la web, salvo Quim ----------
alter table public.juegos_ajustes enable row level security;
alter table public.juegos_jugadores enable row level security;
alter table public.juegos_partidas enable row level security;
alter table public.juegos_movimientos enable row level security;
alter table public.juegos_premios enable row level security;
alter table public.juegos_canjes enable row level security;
revoke all on public.juegos_ajustes, public.juegos_jugadores, public.juegos_partidas, public.juegos_movimientos, public.juegos_premios, public.juegos_canjes from anon, authenticated;
grant select, update on public.juegos_ajustes to authenticated;
grant select, insert, update, delete on public.juegos_premios to authenticated;
grant select on public.juegos_canjes to authenticated;
drop policy if exists "juegos_ajustes: admin" on public.juegos_ajustes;
create policy "juegos_ajustes: admin" on public.juegos_ajustes for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "juegos_premios: admin" on public.juegos_premios;
create policy "juegos_premios: admin" on public.juegos_premios for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists "juegos_canjes: admin" on public.juegos_canjes;
create policy "juegos_canjes: admin" on public.juegos_canjes for select to authenticated using (public.is_admin());

-- ---------- Ayudas internas (no se pueden llamar desde la web) ----------
create or replace function public.juegos_tope(p_juego text) returns int
language sql immutable as $$ select case p_juego when 'ajedrez' then 6000 when 'carrera' then 300 when 'catatumbo' then 300 else 0 end $$;

create or replace function public.juegos_quien(p_clave text) returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.juegos_jugadores where p_clave is not null and huella = encode(sha256(convert_to(p_clave, 'UTF8')), 'hex');
$$;

create or replace function public.juegos_hoy(p_jugador uuid, p_juego text) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(puntos), 0)::int from public.juegos_movimientos
  where jugador = p_jugador and juego = p_juego and puntos > 0 and dia = (now() at time zone 'Europe/Madrid')::date;
$$;

create or replace function public.juegos_quedan(p_premio uuid) returns int
language sql stable security definer set search_path = public as $$
  select greatest(0, p.por_semana - (select count(*) from public.juegos_canjes c where c.premio_id = p.id and c.creado >= date_trunc('week', now() at time zone 'Europe/Madrid') at time zone 'Europe/Madrid'))::int
  from public.juegos_premios p where p.id = p_premio;
$$;

-- ---------- Lo que usa la web de juegos ----------
-- Jugador nuevo: devuelve la clave una sola vez (la guarda el móvil)
create or replace function public.juegos_alta() returns text
language plpgsql security definer set search_path = public as $$
declare k text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  insert into public.juegos_jugadores (huella) values (encode(sha256(convert_to(k, 'UTF8')), 'hex'));
  return k;
end; $$;

create or replace function public.juegos_estado(p_clave text default null) returns json
language plpgsql stable security definer set search_path = public as $$
declare j public.juegos_jugadores; a public.juegos_ajustes;
begin
  select * into a from public.juegos_ajustes where id = 1;
  select * into j from public.juegos_jugadores where id = public.juegos_quien(p_clave);
  return json_build_object(
    'jugador', j.id is not null,
    'puntos', coalesce(j.puntos, 0),
    'abierto', a.abierto,
    'canjes_semana', a.canjes_semana,
    'caduca_dias', a.caduca_dias,
    'hoy', json_build_object('ajedrez', public.juegos_hoy(j.id, 'ajedrez'), 'carrera', public.juegos_hoy(j.id, 'carrera'), 'catatumbo', public.juegos_hoy(j.id, 'catatumbo')),
    'premios', (select coalesce(json_agg(json_build_object('id', p.id, 'nombre', p.nombre, 'detalle', p.detalle, 'dibujo', p.dibujo, 'coste', p.coste, 'quedan', public.juegos_quedan(p.id)) order by p.orden, p.coste), '[]'::json) from public.juegos_premios p where p.activo),
    'canjes', (select coalesce(json_agg(c), '[]'::json) from (select premio, coste, codigo, creado, caduca, canjeado_at from public.juegos_canjes where jugador = j.id order by creado desc limit 20) c),
    'historial', (select coalesce(json_agg(m), '[]'::json) from (select juego, tipo, puntos, creado from public.juegos_movimientos where jugador = j.id order by id desc limit 20) m)
  );
end; $$;

create or replace function public.juegos_empieza(p_clave text, p_juego text) returns uuid
language plpgsql security definer set search_path = public as $$
declare j uuid := public.juegos_quien(p_clave); r uuid;
begin
  if j is null then raise exception 'jugador desconocido'; end if;
  perform 1 from public.juegos_jugadores where id = j for update;
  delete from public.juegos_partidas where jugador = j and ((juego = p_juego and termina is null) or empieza < now() - interval '30 days');
  insert into public.juegos_partidas (jugador, juego) values (j, p_juego) returning id into r;
  update public.juegos_jugadores set visto = now() where id = j;
  return r;
end; $$;

-- Final de partida. p_valor: metros en la carrera, entregas en Catatumbo; en ajedrez no se usa.
create or replace function public.juegos_termina(p_clave text, p_partida uuid, p_tipo text, p_valor int default 0) returns json
language plpgsql security definer set search_path = public as $$
declare j public.juegos_jugadores; g public.juegos_partidas; seg numeric; base int; hoy int; suma int; v int := greatest(0, coalesce(p_valor, 0));
begin
  select * into j from public.juegos_jugadores where id = public.juegos_quien(p_clave) for update;
  if j.id is null then raise exception 'jugador desconocido'; end if;
  update public.juegos_partidas set termina = now() where id = p_partida and jugador = j.id and termina is null returning * into g;
  if g.id is null then return json_build_object('ok', false, 'sumados', 0, 'total', j.puntos); end if;   -- partida ya cobrada o inventada
  seg := extract(epoch from now() - g.empieza);
  if g.juego = 'ajedrez' then
    base := case p_tipo when 'victoria' then case when seg >= 60 then 5000 else 0 end when 'derrota' then -5 else 0 end;
  elsif g.juego = 'carrera' then
    base := floor(least(v, seg * 45 + 100) / 100);        -- nadie corre más de unos 45 m por segundo, ni con turbo y racha
  else
    base := floor(least(v, seg / 1.6 + 1));               -- ni entrega más de una arepa cada 1,6 segundos
  end if;
  if base < 0 then
    suma := -least(j.puntos, -base); hoy := 0;
  else
    hoy := public.juegos_hoy(j.id, g.juego);
    suma := greatest(0, least(base, public.juegos_tope(g.juego) - hoy));
  end if;
  if suma <> 0 then
    insert into public.juegos_movimientos (jugador, juego, tipo, puntos) values (j.id, g.juego, left(coalesce(p_tipo, ''), 20), suma);
    update public.juegos_jugadores set puntos = puntos + suma, visto = now() where id = j.id returning puntos into j.puntos;
  end if;
  return json_build_object('ok', true, 'sumados', suma, 'total', j.puntos, 'tope', base > 0 and suma < base);
end; $$;

create or replace function public.juegos_canjea(p_clave text, p_premio uuid) returns json
language plpgsql security definer set search_path = public as $$
declare j public.juegos_jugadores; p public.juegos_premios; a public.juegos_ajustes; c text; n int; abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; fin timestamptz;
begin
  select * into a from public.juegos_ajustes where id = 1;
  if not a.abierto then return json_build_object('ok', false, 'motivo', 'cerrado'); end if;
  select * into j from public.juegos_jugadores where id = public.juegos_quien(p_clave) for update;
  if j.id is null then return json_build_object('ok', false, 'motivo', 'jugador'); end if;
  select * into p from public.juegos_premios where id = p_premio and activo for update;     -- bloquea el premio: no se pasa del cupo
  if p.id is null then return json_build_object('ok', false, 'motivo', 'premio'); end if;
  if j.puntos < p.coste then return json_build_object('ok', false, 'motivo', 'puntos'); end if;
  if public.juegos_quedan(p.id) <= 0 then return json_build_object('ok', false, 'motivo', 'agotado'); end if;
  select count(*) into n from public.juegos_canjes where jugador = j.id and creado > now() - interval '7 days';
  if n >= a.canjes_semana then return json_build_object('ok', false, 'motivo', 'semana'); end if;
  fin := now() + make_interval(days => a.caduca_dias);
  loop
    c := 'CUBE-' || (select string_agg(substr(abc, 1 + (get_byte(b, i) % 32), 1), '') from (select uuid_send(gen_random_uuid()) as b) u, generate_series(0, 4) i);
    exit when not exists (select 1 from public.tiradas where codigo = c) and not exists (select 1 from public.juegos_canjes where codigo = c);
  end loop;
  insert into public.juegos_canjes (jugador, premio_id, premio, coste, codigo, caduca) values (j.id, p.id, p.nombre, p.coste, c, fin);
  insert into public.juegos_movimientos (jugador, juego, tipo, puntos) values (j.id, 'canje', left(p.nombre, 60), -p.coste);
  update public.juegos_jugadores set puntos = puntos - p.coste, visto = now() where id = j.id returning puntos into j.puntos;
  return json_build_object('ok', true, 'codigo', c, 'premio', p.nombre, 'caduca', fin, 'total', j.puntos);
end; $$;

-- ---------- Empleados: el mismo buscador de códigos sirve para la ruleta y para los juegos ----------
create or replace function public.buscar_codigo(p_codigo text) returns json
language plpgsql stable security definer set search_path = public as $$
declare t public.tiradas; c public.juegos_canjes;
begin
  if not public.is_staff() then raise exception 'sin permiso'; end if;
  select * into t from public.tiradas where codigo = upper(trim(p_codigo)) and gana;
  if t.id is not null then return json_build_object('existe', true, 'origen', 'ruleta', 'premio', t.premio, 'creado', t.created_at, 'canjeado_at', t.canjeado_at); end if;
  select * into c from public.juegos_canjes where codigo = upper(trim(p_codigo));
  if c.id is null then return json_build_object('existe', false); end if;
  return json_build_object('existe', true, 'origen', 'juegos', 'premio', c.premio, 'creado', c.creado, 'canjeado_at', c.canjeado_at, 'caduca', c.caduca, 'caducado', c.canjeado_at is null and c.caduca < now());
end; $$;

create or replace function public.canjear_codigo(p_codigo text, p_deshacer boolean default false) returns json
language plpgsql security definer set search_path = public as $$
declare n int; k text := upper(trim(p_codigo));
begin
  if not public.is_staff() then raise exception 'sin permiso'; end if;
  if p_deshacer then
    update public.tiradas set canjeado_at = null where codigo = k and gana;
  else
    update public.tiradas set canjeado_at = now() where codigo = k and gana and canjeado_at is null;
  end if;
  get diagnostics n = row_count;
  if n = 0 then
    if p_deshacer then update public.juegos_canjes set canjeado_at = null where codigo = k;
    else update public.juegos_canjes set canjeado_at = now() where codigo = k and canjeado_at is null and caduca >= now();
    end if;
    get diagnostics n = row_count;
  end if;
  return json_build_object('ok', n = 1);
end; $$;

-- Resumen para el panel de Quim
create or replace function public.juegos_resumen() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'sin permiso'; end if;
  return json_build_object(
    'jugadores', (select count(*) from public.juegos_jugadores where puntos > 0),
    'partidas_semana', (select count(*) from public.juegos_partidas where termina > now() - interval '7 days'),
    'pendientes', (select count(*) from public.juegos_canjes where canjeado_at is null and caduca >= now()),
    'canjeados', (select count(*) from public.juegos_canjes where canjeado_at is not null),
    'quedan', (select coalesce(json_object_agg(id, public.juegos_quedan(id)), '{}'::json) from public.juegos_premios));
end; $$;

-- ---------- Quién puede llamar a cada función ----------
revoke all on function public.juegos_quien(text), public.juegos_hoy(uuid, text), public.juegos_quedan(uuid), public.juegos_tope(text) from public, anon, authenticated;
revoke all on function public.juegos_alta(), public.juegos_estado(text), public.juegos_empieza(text, text), public.juegos_termina(text, uuid, text, int), public.juegos_canjea(text, uuid) from public;
grant execute on function public.juegos_alta(), public.juegos_estado(text), public.juegos_empieza(text, text), public.juegos_termina(text, uuid, text, int), public.juegos_canjea(text, uuid) to anon, authenticated;
revoke all on function public.buscar_codigo(text), public.canjear_codigo(text, boolean), public.juegos_resumen() from public, anon;
grant execute on function public.buscar_codigo(text), public.canjear_codigo(text, boolean), public.juegos_resumen() to authenticated;

select (select count(*) from public.juegos_premios) as premios, (select abierto from public.juegos_ajustes) as canjes_abiertos;
