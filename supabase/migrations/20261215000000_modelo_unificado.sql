-- Modelo unificado: una PERSONA (con o sin correo) y sus ACCESOS (rol sobre una unidad).
-- propietarios / residentes siguen siendo la ficha detallada (documento, matricula, etc.)
-- y ahora apuntan a la persona con persona_id.
alter table public.personas alter column email drop not null;
drop index if exists public.personas_email_unico;
create unique index personas_email_unico on public.personas (lower(email)) where email is not null;
alter table public.personas
  add column if not exists tipo_documento text,
  add column if not exists numero_documento text,
  add column if not exists fecha_nacimiento date,
  add column if not exists origen text;
create index if not exists personas_documento on public.personas (numero_documento) where numero_documento is not null;

-- habilitado_voto: aparece en el listado oficial de votacion (antes el Sheet) y puede votar por esa unidad.
alter table public.accesos
  add column if not exists habilitado_voto boolean not null default false,
  add column if not exists es_contacto_principal boolean not null default false;

alter table public.propietarios add column if not exists persona_id uuid references public.personas (id);
alter table public.residentes add column if not exists persona_id uuid references public.personas (id);
create index if not exists propietarios_persona on public.propietarios (persona_id);
create index if not exists residentes_persona on public.residentes (persona_id);

-- Carga: cada fila de propietarios/residentes (tenga o no correo) pasa a ser persona + acceso.
do $$
declare
  t text; r record; pid uuid; uid uuid; rol_ text; doc text; mail text; nom text;
begin
  foreach t in array array['propietarios','residentes'] loop
    rol_ := case t when 'propietarios' then 'propietario' else 'residente' end;
    for r in execute format('select id, unidad, correo, tipo_documento, numero_documento, nombres, apellidos, telefono, fecha_nacimiento, es_contacto_principal from public.%I where not eliminado order by created_at', t) loop
      mail := nullif(lower(btrim(coalesce(r.correo,''))), '');
      doc  := nullif(upper(btrim(coalesce(r.numero_documento,''))), '');
      nom  := btrim(coalesce(r.nombres,'') || ' ' || coalesce(r.apellidos,''));
      pid := null;
      if mail is not null then select id into pid from public.personas where lower(email) = mail limit 1; end if;
      if pid is null and doc is not null then select id into pid from public.personas where numero_documento = doc limit 1; end if;
      if pid is null then
        insert into public.personas (email, nombre, telefono, tipo_documento, numero_documento, fecha_nacimiento, origen)
        values (mail, coalesce(nullif(nom,''), 'Sin nombre'), r.telefono, r.tipo_documento, doc, r.fecha_nacimiento, t) returning id into pid;
      else
        update public.personas set
          telefono = coalesce(telefono, r.telefono), tipo_documento = coalesce(tipo_documento, r.tipo_documento),
          numero_documento = coalesce(numero_documento, doc), fecha_nacimiento = coalesce(fecha_nacimiento, r.fecha_nacimiento)
        where id = pid;
      end if;
      execute format('update public.%I set persona_id = $1 where id = $2', t) using pid, r.id;
      insert into public.unidades (codigo, torre, piso, apto) values (r.unidad, substr(r.unidad,1,1), substr(r.unidad,2,1), substr(r.unidad,3,2)) on conflict (codigo) do nothing;
      select id into uid from public.unidades where codigo = r.unidad;
      insert into public.accesos (persona_id, rol, unidad_id, es_contacto_principal)
      values (pid, rol_, uid, coalesce(r.es_contacto_principal, false))
      on conflict (persona_id, rol, (coalesce(unidad_id, '00000000-0000-0000-0000-000000000000'::uuid)))
      do update set es_contacto_principal = accesos.es_contacto_principal or excluded.es_contacto_principal;
    end loop;
  end loop;
end $$;
