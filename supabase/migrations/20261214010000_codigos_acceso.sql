-- Codigos de un solo uso para iniciar sesion (llegan al correo, vencen en 10 minutos).
create table public.codigos_acceso (
  id bigint generated always as identity primary key,
  email text not null,
  codigo_hash text not null,
  expira_en timestamptz not null,
  intentos int not null default 0,
  usado boolean not null default false,
  creado_en timestamptz not null default now()
);
create index codigos_acceso_email on public.codigos_acceso (lower(email), creado_en desc);
alter table public.codigos_acceso enable row level security;
revoke all on public.codigos_acceso from anon, authenticated;
