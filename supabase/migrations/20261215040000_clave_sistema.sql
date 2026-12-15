-- Clave fija (cifrada) solo para quien la tenga asignada, p. ej. el administrador del sistema.
alter table public.personas add column if not exists clave_hash text;
