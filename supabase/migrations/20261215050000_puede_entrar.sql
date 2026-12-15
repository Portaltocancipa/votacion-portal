-- Quien puede entrar al portal: solo los que aparecen en las hojas "Propietarios" y "Residentes"
-- del Listado Correos para Votacion, mas los roles de la administracion.
alter table public.personas add column if not exists puede_entrar boolean not null default false;
