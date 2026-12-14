-- 001_base: unidades, personas, accesos (roles), configuracion, auditoria, errores, notificaciones.
-- Modelo: una PERSONA (un correo) puede tener varios ACCESOS (propietario de 4 apartamentos, por ejemplo).
-- Cada acceso es un rol sobre una unidad (propietario/residente) o un rol de la administracion (sin unidad).

create table public.unidades (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo ~ '^[1-8][1-5][0-9]{2}$'),  -- igual que propietarios.unidad (ej. 5401)
  torre text not null,
  piso text not null,
  apto text not null,
  activa boolean not null default true
);

create table public.personas (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id) on delete set null,
  email text not null,
  nombre text not null,
  saludo text,
  telefono text,
  activo boolean not null default true,
  recibe_correos boolean not null default true,      -- comunicados y eventos (los avisos de PQR siempre llegan)
  autorizo_datos_version text,
  autorizo_datos_en timestamptz,
  creado_en timestamptz not null default now()
);
create unique index personas_email_unico on public.personas (lower(email));

create table public.accesos (
  id uuid primary key default gen_random_uuid(),
  persona_id uuid not null references public.personas (id) on delete cascade,
  rol text not null check (rol in ('sistema', 'admin', 'consejo', 'tesoreria', 'vigilancia', 'propietario', 'residente')),
  unidad_id uuid references public.unidades (id),
  activo boolean not null default true,
  creado_en timestamptz not null default now(),
  check ((rol in ('propietario', 'residente')) = (unidad_id is not null))
);
create unique index accesos_unico on public.accesos (persona_id, rol, coalesce(unidad_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index accesos_persona on public.accesos (persona_id) where activo;

create table public.config (
  clave text primary key,
  valor jsonb not null,
  actualizado_en timestamptz not null default now()
);

create table public.auditoria (
  id bigint generated always as identity primary key,
  en timestamptz not null default now(),
  persona_id uuid references public.personas (id) on delete set null,
  accion text not null,
  detalle jsonb not null default '{}'::jsonb
);
create index auditoria_en on public.auditoria (en desc);

create table public.errores (
  id bigint generated always as identity primary key,
  en timestamptz not null default now(),
  referencia text not null,
  origen text not null,
  detalle text
);
create index errores_en on public.errores (en desc);

-- Cola de correos: los RPC solo encolan; una funcion programada los envia (y registra fallos).
create table public.notificaciones (
  id bigint generated always as identity primary key,
  persona_id uuid references public.personas (id) on delete set null,
  email text not null,
  tipo text not null,
  asunto text not null,
  cuerpo text not null,
  enlace text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'enviado', 'error')),
  intentos int not null default 0,
  error text,
  creado_en timestamptz not null default now(),
  enviado_en timestamptz
);
create index notificaciones_pendientes on public.notificaciones (creado_en) where estado = 'pendiente';

-- ---------------------------------------------------------------- funciones de apoyo

create or replace function public.persona_actual() returns uuid
language sql stable security definer set search_path = public as $$
  select id from public.personas where auth_user_id = auth.uid() and activo limit 1
$$;

create or replace function public.tiene_rol(p_roles text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.accesos a
    where a.persona_id = public.persona_actual() and a.activo and a.rol = any (p_roles)
  )
$$;

create or replace function public.mis_unidades() returns setof uuid
language sql stable security definer set search_path = public as $$
  select a.unidad_id from public.accesos a
  where a.persona_id = public.persona_actual() and a.activo and a.unidad_id is not null
$$;

create or replace function public.mi_rol_en(p_unidad uuid) returns text
language sql stable security definer set search_path = public as $$
  select a.rol from public.accesos a
  where a.persona_id = public.persona_actual() and a.activo and a.unidad_id = p_unidad
  order by (a.rol = 'propietario') desc limit 1
$$;

create or replace function public.cfg(p_clave text) returns jsonb
language sql stable security definer set search_path = public as $$
  select valor from public.config where clave = p_clave
$$;

create or replace function public.enlace_app() returns text
language sql stable security definer set search_path = public as $$
  select coalesce(valor #>> '{}', '') from public.config where clave = 'app_url'
$$;

create or replace function public.auditar(p_accion text, p_detalle jsonb default '{}'::jsonb) returns void
language sql security definer set search_path = public as $$
  insert into public.auditoria (persona_id, accion, detalle) values (public.persona_actual(), p_accion, coalesce(p_detalle, '{}'::jsonb))
$$;

create or replace function public.unidad_texto(p_unidad uuid) returns text
language sql stable security definer set search_path = public as $$
  select 'Torre ' || torre || ' - Apto ' || codigo from public.unidades where id = p_unidad
$$;

-- Encola un correo para una persona. force = true ignora la preferencia "recibe_correos".
create or replace function public.encolar(p_persona uuid, p_tipo text, p_asunto text, p_cuerpo text, p_enlace text default null, p_forzar boolean default true)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text; v_ok boolean;
begin
  select email, (activo and (p_forzar or recibe_correos)) into v_email, v_ok from public.personas where id = p_persona;
  if v_email is null or not coalesce(v_ok, false) then return; end if;
  insert into public.notificaciones (persona_id, email, tipo, asunto, cuerpo, enlace)
  values (p_persona, v_email, p_tipo, p_asunto, p_cuerpo, p_enlace);
end $$;

-- Personas con alguno de estos roles (activas).
create or replace function public.personas_con_rol(p_roles text[]) returns setof uuid
language sql stable security definer set search_path = public as $$
  select distinct a.persona_id from public.accesos a join public.personas p on p.id = a.persona_id
  where a.activo and p.activo and a.rol = any (p_roles)
$$;

create or replace function public.propietario_de(p_unidad uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select a.persona_id from public.accesos a join public.personas p on p.id = a.persona_id
  where a.unidad_id = p_unidad and a.rol = 'propietario' and a.activo and p.activo limit 1
$$;

create or replace function public.primer_nombre(p_nombre text) returns text
language sql immutable as $$
  select initcap(split_part(btrim(coalesce(p_nombre, '')), ' ', 1))
$$;

-- ---------------------------------------------------------------- seguridad por filas

alter table public.unidades enable row level security;
alter table public.personas enable row level security;
alter table public.accesos enable row level security;
alter table public.config enable row level security;
alter table public.auditoria enable row level security;
alter table public.errores enable row level security;
alter table public.notificaciones enable row level security;

create policy unidades_ver on public.unidades for select to authenticated using (true);

-- Cada quien ve su propia ficha; la administracion y el sistema ven todas.
create policy personas_ver on public.personas for select to authenticated
  using (id = public.persona_actual() or public.tiene_rol(array['sistema', 'admin']));

create policy accesos_ver on public.accesos for select to authenticated
  using (persona_id = public.persona_actual() or public.tiene_rol(array['sistema', 'admin']));

create policy config_ver on public.config for select to authenticated
  using (public.tiene_rol(array['sistema']) or clave in ('politica', 'app_url'));

create policy auditoria_ver on public.auditoria for select to authenticated using (public.tiene_rol(array['sistema']));
create policy errores_ver on public.errores for select to authenticated using (public.tiene_rol(array['sistema']));
-- notificaciones: sin politicas = solo el servicio (clave de servicio) puede leer o escribir.

revoke all on all tables in schema public from anon, authenticated;
grant select on public.unidades, public.personas, public.accesos, public.config, public.auditoria, public.errores to authenticated;

-- Las funciones de apoyo no son para el navegador, salvo las que sirven a las politicas.
revoke execute on function public.encolar(uuid, text, text, text, text, boolean) from public, anon, authenticated;
revoke execute on function public.personas_con_rol(text[]) from public, anon, authenticated;
revoke execute on function public.propietario_de(uuid) from public, anon, authenticated;
revoke execute on function public.auditar(text, jsonb) from public, anon, authenticated;
revoke execute on function public.cfg(text) from public, anon, authenticated;
revoke execute on function public.enlace_app() from public, anon, authenticated;
revoke execute on function public.unidad_texto(uuid) from public, anon, authenticated;
grant execute on function public.persona_actual() to authenticated;
grant execute on function public.tiene_rol(text[]) to authenticated;
grant execute on function public.mis_unidades() to authenticated;
grant execute on function public.mi_rol_en(uuid) to authenticated;

-- ---------------------------------------------------------------- carga inicial (solo lectura de las tablas actuales)
insert into public.unidades (codigo, torre, piso, apto)
select u, substr(u,1,1), substr(u,2,1), substr(u,3,2)
from (select unidad u from public.propietarios union select unidad from public.residentes) x
on conflict (codigo) do nothing;

-- Personas: una por correo (los precargados sin correo se vincularan cuando se registren).
insert into public.personas (email, nombre, telefono)
select distinct on (lower(correo)) lower(btrim(correo)),
       btrim(coalesce(nombres,'') || ' ' || coalesce(apellidos,'')), telefono
from (
  select correo, nombres, apellidos, telefono, 1 o, created_at from public.propietarios where not eliminado and btrim(coalesce(correo,'')) <> ''
  union all
  select correo, nombres, apellidos, telefono, 2, created_at from public.residentes where not eliminado and btrim(coalesce(correo,'')) <> ''
) s
order by lower(correo), o, created_at
on conflict do nothing;

insert into public.accesos (persona_id, rol, unidad_id)
select distinct p.id, 'propietario', u.id
from public.propietarios x join public.personas p on lower(p.email) = lower(btrim(x.correo))
join public.unidades u on u.codigo = x.unidad where not x.eliminado
on conflict do nothing;

insert into public.accesos (persona_id, rol, unidad_id)
select distinct p.id, 'residente', u.id
from public.residentes x join public.personas p on lower(p.email) = lower(btrim(x.correo))
join public.unidades u on u.codigo = x.unidad where not x.eliminado
on conflict do nothing;
