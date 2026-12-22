-- =====================================================================
-- The Cube del Alma · acceso de empleados (/emp): solo reservas y canjear códigos
-- Ejecutar DESPUÉS de schema.sql y reservas.sql. Se puede ejecutar varias veces.
-- Antes: crear el usuario de empleados en Authentication → Users (Auto Confirm)
-- y poner su email en la última sección.
-- =====================================================================

create table if not exists public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.staff enable row level security;
drop policy if exists "staff se ve a sí mismo" on public.staff;
create policy "staff se ve a sí mismo" on public.staff for select to authenticated using (user_id = auth.uid());

-- Empleado o Quim (el admin también puede todo lo de empleados)
create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (select 1 from public.staff where user_id = auth.uid());
$$;

-- ---------- Reservas: los empleados las ven, apuntan, cambian y borran ----------
drop policy if exists "reservas: admin todo" on public.reservas;
drop policy if exists "reservas: equipo todo" on public.reservas;
create policy "reservas: equipo todo" on public.reservas for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

drop policy if exists "reservas_config: edita admin" on public.reservas_config;
drop policy if exists "reservas_config: edita equipo" on public.reservas_config;
create policy "reservas_config: edita equipo" on public.reservas_config for all to authenticated
  using (public.is_staff()) with check (public.is_staff());

-- ---------- Códigos: los empleados NO ven la lista de tiradas; solo buscan un código y lo canjean ----------
create or replace function public.buscar_codigo(p_codigo text) returns json
language plpgsql stable security definer set search_path = public as $$
declare t public.tiradas;
begin
  if not public.is_staff() then raise exception 'sin permiso'; end if;
  select * into t from public.tiradas where codigo = upper(trim(p_codigo)) and gana;
  if t is null then return json_build_object('existe', false); end if;
  return json_build_object('existe', true, 'premio', t.premio, 'creado', t.created_at, 'canjeado_at', t.canjeado_at);
end; $$;

create or replace function public.canjear_codigo(p_codigo text, p_deshacer boolean default false) returns json
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_staff() then raise exception 'sin permiso'; end if;
  if p_deshacer then
    update public.tiradas set canjeado_at = null where codigo = upper(trim(p_codigo)) and gana;
  else
    update public.tiradas set canjeado_at = now() where codigo = upper(trim(p_codigo)) and gana and canjeado_at is null;
  end if;
  get diagnostics n = row_count;
  return json_build_object('ok', n = 1);
end; $$;

revoke all on function public.buscar_codigo(text) from public;
revoke all on function public.canjear_codigo(text, boolean) from public;
grant execute on function public.buscar_codigo(text) to authenticated;
grant execute on function public.canjear_codigo(text, boolean) to authenticated;

-- ---------- Usuario de empleados ----------
insert into public.staff (user_id)
select id from auth.users where email = 'CAMBIA-ESTE-EMAIL@ejemplo.com'
on conflict do nothing;
select (select count(*) from public.staff) as empleados, (select count(*) from public.admins) as admins;
