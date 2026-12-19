-- =====================================================================
-- The Cube del Alma · reservas y códigos manuales (se ejecuta DESPUÉS de schema.sql)
-- Supabase → SQL Editor → New query → pegar → Run. Se puede ejecutar varias veces.
-- =====================================================================

-- ---------- Códigos de premio generados a mano desde el panel ----------
alter table public.tiradas add column if not exists manual boolean not null default false;

-- Crea un código válido para un premio de la ruleta (solo el admin). No cuenta como tirada en las estadísticas.
create or replace function public.generar_codigo(p_premio text) returns text
language plpgsql security definer set search_path = public as $$
declare cod text; alfabeto text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
begin
  if not public.is_admin() then raise exception 'solo el panel puede generar códigos'; end if;
  if not exists (
    select 1 from public.ruleta r, jsonb_array_elements(r.premios) x
    where r.id = 1 and x->>'t' = p_premio and coalesce((x->>'win')::int, 0) = 1
  ) then raise exception 'ese premio no está en la ruleta'; end if;
  loop
    cod := 'CUBE-';
    for i in 1..5 loop cod := cod || substr(alfabeto, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from public.tiradas where codigo = cod);
  end loop;
  insert into public.tiradas (premio, gana, codigo, manual) values (left(p_premio, 80), true, cod, true);
  return cod;
end; $$;
revoke all on function public.generar_codigo(text) from public;
grant execute on function public.generar_codigo(text) to authenticated;

-- ---------- Ajustes de reservas por local ----------
create table if not exists public.reservas_config (
  local text primary key check (local in ('day', 'fusion', 'font')),
  activa boolean not null default true,                 -- false = la web no deja reservar en este local
  aforo_franja int not null default 30 check (aforo_franja between 1 and 500), -- personas máx. por media hora
  max_personas int not null default 12 check (max_personas between 1 and 60),  -- grupo máx. por la web
  cerrados date[] not null default '{}',                -- días concretos sin reservas (festivos, cierres)
  cerrados_semana int[] not null default '{}',          -- días de la semana cerrados siempre (0 = domingo … 6 = sábado)
  aviso text not null default '' check (char_length(aviso) <= 200),           -- mensaje en el formulario
  updated_at timestamptz not null default now()
);
insert into public.reservas_config (local) values ('day'), ('fusion'), ('font') on conflict do nothing;
alter table public.reservas_config enable row level security;
drop policy if exists "reservas_config: lectura pública" on public.reservas_config;
create policy "reservas_config: lectura pública" on public.reservas_config for select using (true);
drop policy if exists "reservas_config: edita admin" on public.reservas_config;
create policy "reservas_config: edita admin" on public.reservas_config for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- ---------- Reservas ----------
create table if not exists public.reservas (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  codigo text not null unique check (codigo ~ '^R-[A-Z0-9]{5}$'),  -- para el cliente (cancelar, avisar)
  local text not null check (local in ('day', 'fusion', 'font')),
  fecha date not null,
  hora time not null,                       -- de madrugada (Font), la fecha es la del día del turno
  personas int not null check (personas between 1 and 60),
  nombre text not null check (char_length(nombre) between 2 and 80),
  telefono text not null check (char_length(telefono) between 6 and 20),
  email text not null default '' check (char_length(email) <= 120),
  notas text not null default '' check (char_length(notas) <= 300),          -- alergias / peticiones del cliente
  estado text not null default 'confirmada'            -- 'nueva' ya no se usa: toda reserva queda hecha al momento
    check (estado in ('nueva', 'confirmada', 'sentada', 'no_vino', 'cancelada')),
  origen text not null default 'web' check (origen in ('web', 'telefono', 'local')),
  mesa text not null default '' check (char_length(mesa) <= 20),
  nota_interna text not null default '' check (char_length(nota_interna) <= 300)
);
create index if not exists reservas_dia_idx on public.reservas (local, fecha, hora);
create index if not exists reservas_created_idx on public.reservas (created_at desc);
alter table public.reservas enable row level security;
drop policy if exists "reservas: admin todo" on public.reservas;
create policy "reservas: admin todo" on public.reservas for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop trigger if exists reservas_updated on public.reservas;
create trigger reservas_updated before update on public.reservas for each row execute function public.tocar_updated_at();
do $$ begin
  alter publication supabase_realtime add table public.reservas;
exception when duplicate_object then null; end $$;


-- ---------- Cambios del 19-12-2026 (para proyectos donde ya existían las tablas) ----------
alter table public.reservas_config add column if not exists cerrados_semana int[] not null default '{}';
alter table public.reservas alter column estado set default 'confirmada';
update public.reservas set estado = 'confirmada' where estado = 'nueva';

-- Horas en las que se puede reservar (cada media hora). Mismo horario que reservas/reservas.js.
create or replace function public.horas_reserva(p_local text) returns time[]
language sql immutable as $$
  select array(
    select t::time from generate_series('2000-01-01 12:00'::timestamp, '2000-01-01 16:00', interval '30 min') t
    union all
    select t::time from generate_series('2000-01-01 19:00'::timestamp, '2000-01-01 23:30', interval '30 min') t
    union all
    select '00:00'::time
    union all
    select t::time from generate_series('2000-01-01 00:30'::timestamp, '2000-01-01 04:00', interval '30 min') t
      where p_local = 'font'
    order by 1
  );
$$;

-- Plazas libres por hora para un local y día (la web pinta las horas llenas). No devuelve datos personales.
create or replace function public.disponibilidad(p_local text, p_fecha date)
returns table (hora time, libres int)
language sql stable security definer set search_path = public as $$
  select h, greatest(c.aforo_franja - coalesce((
      select sum(r.personas) from public.reservas r
      where r.local = p_local and r.fecha = p_fecha and r.hora = h and r.estado <> 'cancelada'
    ), 0), 0)::int
  from public.reservas_config c, unnest(public.horas_reserva(p_local)) h
  where c.local = p_local and c.activa and not (p_fecha = any (c.cerrados))
    and not (extract(dow from p_fecha)::int = any (c.cerrados_semana))
  order by h;
$$;
grant execute on function public.disponibilidad(text, date) to anon, authenticated;

-- La web reserva solo con esta función: valida todo en el servidor y devuelve el código de la reserva.
create or replace function public.reservar(
  p_local text, p_fecha date, p_hora time, p_personas int,
  p_nombre text, p_telefono text, p_email text default '', p_notas text default ''
) returns json
language plpgsql security definer set search_path = public as $$
declare
  c public.reservas_config; libres int; cod text; alfabeto text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  tel text := regexp_replace(coalesce(p_telefono, ''), '[^0-9+]', '', 'g');
  hoy date := (now() at time zone 'Europe/Madrid')::date;
  ahora time := (now() at time zone 'Europe/Madrid')::time;
begin
  select * into c from public.reservas_config where local = p_local;
  if c is null then return json_build_object('error', 'local'); end if;
  if not c.activa then return json_build_object('error', 'cerrado', 'mensaje', c.aviso); end if;
  if p_fecha is null or p_fecha < hoy or p_fecha > hoy + 365 then return json_build_object('error', 'fecha'); end if;
  if p_fecha = any (c.cerrados) or extract(dow from p_fecha)::int = any (c.cerrados_semana) then
    return json_build_object('error', 'dia_cerrado');
  end if;
  if p_hora is null or not (p_hora = any (public.horas_reserva(p_local))) then return json_build_object('error', 'hora'); end if;
  if p_fecha = hoy and p_hora > '05:00' and p_hora < ahora + interval '30 min' then return json_build_object('error', 'hora_pasada'); end if;
  if p_personas is null or p_personas < 1 or p_personas > c.max_personas then
    return json_build_object('error', 'personas', 'max', c.max_personas);
  end if;
  if char_length(trim(coalesce(p_nombre, ''))) < 2 then return json_build_object('error', 'nombre'); end if;
  if tel !~ '^(\+?34)?[6789][0-9]{8}$' and tel !~ '^\+[0-9]{8,15}$' then return json_build_object('error', 'telefono'); end if;
  if coalesce(p_email, '') <> '' and p_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then return json_build_object('error', 'email'); end if;
  -- evita duplicados y abusos: como mucho 2 reservas activas del mismo teléfono el mismo día
  if (select count(*) from public.reservas where telefono = tel and fecha = p_fecha and estado <> 'cancelada') >= 2 then
    return json_build_object('error', 'repetida');
  end if;
  select coalesce(d.libres, 0) into libres from public.disponibilidad(p_local, p_fecha) d where d.hora = p_hora;
  if coalesce(libres, 0) < p_personas then return json_build_object('error', 'completo', 'libres', coalesce(libres, 0)); end if;
  loop
    cod := 'R-';
    for i in 1..5 loop cod := cod || substr(alfabeto, 1 + floor(random() * 32)::int, 1); end loop;
    exit when not exists (select 1 from public.reservas where codigo = cod);
  end loop;
  insert into public.reservas (codigo, local, fecha, hora, personas, nombre, telefono, email, notas)
  values (cod, p_local, p_fecha, p_hora, p_personas, left(trim(p_nombre), 80), tel, left(trim(coalesce(p_email, '')), 120), left(trim(coalesce(p_notas, '')), 300));
  return json_build_object('ok', true, 'codigo', cod);
end; $$;
revoke all on function public.reservar(text, date, time, int, text, text, text, text) from public;
grant execute on function public.reservar(text, date, time, int, text, text, text, text) to anon, authenticated;

-- El cliente cancela con su código y su teléfono (para el enlace del correo, más adelante).
create or replace function public.cancelar_reserva(p_codigo text, p_telefono text) returns json
language plpgsql security definer set search_path = public as $$
declare n int; tel text := regexp_replace(coalesce(p_telefono, ''), '[^0-9+]', '', 'g');
begin
  update public.reservas set estado = 'cancelada'
  where codigo = upper(trim(p_codigo)) and right(telefono, 9) = right(tel, 9)
    and estado in ('nueva', 'confirmada') and fecha >= (now() at time zone 'Europe/Madrid')::date;
  get diagnostics n = row_count;
  return json_build_object('ok', n = 1);
end; $$;
revoke all on function public.cancelar_reserva(text, text) from public;
grant execute on function public.cancelar_reserva(text, text) to anon, authenticated;

select 'ok' as reservas;

-- ---------- 19-12-2026: el panel puede borrar tiradas (lista de premios repartidos) ----------
drop policy if exists "tiradas: admin borra" on public.tiradas;
create policy "tiradas: admin borra" on public.tiradas for delete to authenticated using (public.is_admin());
select 'ok' as borrar_tiradas;
