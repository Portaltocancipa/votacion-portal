-- PQR (peticiones, quejas, reclamos y sugerencias) y contenidos (comunicados, eventos, documentos).
create table public.categorias_pqr (
  id serial primary key,
  nombre text not null unique,
  tipo text not null default 'NORMAL' check (tipo in ('NORMAL', 'OBRA', 'SALIDA')),
  activa boolean not null default true,
  orden int not null default 0
);
insert into public.categorias_pqr (nombre, tipo, orden) values
  ('Contabilidad','NORMAL',1), ('Convivencia','NORMAL',2), ('Mantenimiento','NORMAL',3),
  ('Zonas comunes','NORMAL',4), ('Administración','NORMAL',5), ('Seguridad','NORMAL',6),
  ('Parqueaderos','NORMAL',7), ('Solicitud de acceso','NORMAL',8), ('Comunicado al consejo','NORMAL',9),
  ('Aseo','NORMAL',10), ('Otro','NORMAL',11),
  ('Solicitud de obra o trabajo','OBRA',12),
  ('Solicitud de salida, ingreso o trasteo','SALIDA',13);

create table public.pqr (
  id uuid primary key default gen_random_uuid(),
  numero int generated always as identity unique,
  persona_id uuid not null references public.personas (id),
  email text not null,
  nombre text not null,
  unidad text,
  categoria_id int references public.categorias_pqr (id),
  categoria text not null,
  titulo text not null check (char_length(titulo) between 3 and 150),
  descripcion text not null check (char_length(descripcion) between 3 and 4000),
  datos jsonb not null default '{}'::jsonb,
  estado text not null default 'Pendiente' check (estado in ('Pendiente','Procesando','Resuelto','Cancelado')),
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  cerrado_en timestamptz,
  resolucion text
);
create index pqr_persona on public.pqr (persona_id, creado_en desc);
create index pqr_unidad on public.pqr (unidad);
create index pqr_estado on public.pqr (estado, creado_en desc);

create table public.pqr_comentarios (
  id bigint generated always as identity primary key,
  pqr_id uuid not null references public.pqr (id) on delete cascade,
  persona_id uuid references public.personas (id) on delete set null,
  nombre text not null,
  rol text not null,
  texto text not null check (char_length(texto) between 1 and 2000),
  estado_nuevo text,
  creado_en timestamptz not null default now()
);
create index pqr_comentarios_pqr on public.pqr_comentarios (pqr_id, creado_en);

create table public.contenidos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('comunicado','evento','documento')),
  titulo text not null check (char_length(titulo) between 3 and 200),
  cuerpo text,
  url text,
  lugar text,
  fecha_evento timestamptz,
  autor_id uuid references public.personas (id) on delete set null,
  autor_nombre text,
  activo boolean not null default true,
  creado_en timestamptz not null default now()
);
create index contenidos_tipo on public.contenidos (tipo, creado_en desc) where activo;

alter table public.categorias_pqr enable row level security;
alter table public.pqr enable row level security;
alter table public.pqr_comentarios enable row level security;
alter table public.contenidos enable row level security;
revoke all on public.categorias_pqr, public.pqr, public.pqr_comentarios, public.contenidos from anon, authenticated;
