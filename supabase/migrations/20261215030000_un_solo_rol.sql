-- Una persona, un solo rol de la administracion: sistema, admin o consejo son exclusivos
-- entre si y con propietario/residente. (Propietario y residente de la misma persona sí pueden convivir.)
create or replace function public.un_solo_rol() returns trigger language plpgsql as $$
begin
  if not new.activo then return new; end if;
  if new.rol in ('sistema','admin','consejo') then
    if exists (select 1 from public.accesos a where a.persona_id = new.persona_id and a.activo and a.id <> new.id) then
      raise exception 'Esta persona ya tiene otro rol. Cada persona solo puede tener un rol.';
    end if;
  elsif new.rol in ('propietario','residente') then
    if exists (select 1 from public.accesos a where a.persona_id = new.persona_id and a.activo and a.rol in ('sistema','admin','consejo')) then
      raise exception 'Esta persona tiene un rol de la administracion y no puede ser propietaria o residente.';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists un_solo_rol on public.accesos;
create trigger un_solo_rol before insert or update on public.accesos for each row execute function public.un_solo_rol();
