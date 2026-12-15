alter table public.contenidos add column if not exists adjuntos jsonb not null default '[]'::jsonb;
insert into storage.buckets (id, name, public) values ('portal-archivos', 'portal-archivos', true) on conflict (id) do nothing;
