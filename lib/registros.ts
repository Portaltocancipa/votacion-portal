import { getSupabase } from "@/lib/supabase";
import { TIPOS_DOCUMENTO_SIN_CORREO } from "@/lib/edad";
import { verificarToken, buscarVotante } from "@/lib/sheet";
import { matriculaDeUnidad } from "@/lib/matriculas";

// ── CHECKLIST: agregar un campo nuevo a residentes/propietarios ────────────
// Un campo nuevo toca 4 lugares. Olvidar uno falla en silencio o revienta con
// "could not find the column ... in the schema cache" (ya pasó una vez).
//   1. supabase_registros.sql   -> alter table (columna real en la base)
//   2. este archivo             -> RegistroInput, CAMPOS_POR_TABLA, y
//                                   validarRegistro() si el campo es obligatorio
//   3. RegistroModulo.tsx       -> interface Registro, FORM_INIT, render del
//                                   input/checkbox, iniciarEdicion(), y
//                                   cualquier validación extra en guardar()
//   4. app/admin/page.tsx       -> interface RegistroAdmin, columna en la
//                                   tabla y en exportarRegistrosXLSX()
export type TablaRegistro = "residentes" | "propietarios";

export interface RegistroInput {
  correo: string;
  tipo_documento: string;
  numero_documento: string;
  nombres: string;
  apellidos: string;
  telefono?: string;
  fecha_nacimiento: string;
  numero_matricula?: string;
  direccion?: string;
  ciudad?: string;
  correo_contacto?: string;
  es_contacto_principal?: boolean;
  inmueble_arrendado?: string;
  es_titular_arriendo?: boolean;
  tiene_discapacidad?: string;
  discapacidades?: string[];
  discapacidad_otro?: string;
  unidad?: string;
}

// Columnas reales de cada tabla en Supabase (ver supabase_registros.sql).
// direccion es exclusiva de propietarios; inmueble_arrendado/es_titular_arriendo
// son exclusivas de residentes. El formulario compartido (RegistroModulo.tsx)
// puede enviar ambos conjuntos de campos sin importar el tipo, así que hay que
// filtrar aquí antes de tocar la base o Postgres rechaza el insert/update con
// "could not find the column ... in the schema cache".
const CAMPOS_COMUNES = [
  "correo", "tipo_documento", "numero_documento", "nombres", "apellidos",
  "telefono", "fecha_nacimiento", "numero_matricula", "ciudad",
  "correo_contacto", "es_contacto_principal", "unidad",
] as const;
const CAMPOS_POR_TABLA: Record<TablaRegistro, readonly string[]> = {
  residentes: [...CAMPOS_COMUNES, "inmueble_arrendado", "es_titular_arriendo", "tiene_discapacidad", "discapacidades", "discapacidad_otro"],
  propietarios: [...CAMPOS_COMUNES, "direccion"],
};

// El formulario ya fuerza MAYÚSCULAS mientras la persona escribe
// (RegistroModulo.tsx); esto asegura lo mismo del lado del servidor
// (incluye lo que llega por API directa) y es lo que deja todo
// consistente con los datos precargados de Nova, que también se
// normalizan a mayúsculas en el backfill.
function capitalizarNombre_(valor: string | undefined): string | undefined {
  if (!valor) return valor;
  return valor.trim().toUpperCase();
}

function filtrarCampos<T extends Partial<RegistroInput>>(tabla: TablaRegistro, input: T): T {
  const permitidos = CAMPOS_POR_TABLA[tabla];
  const resultado = {} as T;
  for (const campo of permitidos) {
    if (campo in input) (resultado as Record<string, unknown>)[campo] = (input as Record<string, unknown>)[campo];
  }
  return resultado;
}

export function validarRegistro(tabla: TablaRegistro, body: Partial<RegistroInput>): string | null {
  if (!body.correo) return "Falta el correo";
  if (!body.unidad) return "Selecciona la unidad";
  if (!body.tipo_documento) return "Selecciona el tipo de documento";
  if (!body.numero_documento) return "Falta el número de documento";
  if (!body.nombres) return "Faltan los nombres";
  if (!body.apellidos) return "Faltan los apellidos";
  if (!body.telefono) return "Falta el teléfono";
  if (!body.fecha_nacimiento) return "Falta la fecha de nacimiento";
  if (!TIPOS_DOCUMENTO_SIN_CORREO.includes(body.tipo_documento) && !body.correo_contacto) {
    return "Falta el correo electrónico";
  }
  // numero_matricula ya no lo diligencia la persona: se deriva del mapa fijo
  // en lib/matriculas.ts (dato oficial de la escritura), ver crearRegistro/
  // actualizarRegistro. No se valida aquí porque no llega del formulario.
  if (tabla === "propietarios") {
    if (!body.direccion) return "Falta la dirección";
    if (!body.ciudad) return "Falta la ciudad";
  }
  if (tabla === "residentes") {
    if (!body.inmueble_arrendado) return "Indica si el inmueble está arrendado";
    if (body.es_titular_arriendo && body.inmueble_arrendado !== "Sí") {
      return "El titular del arriendo solo aplica si el inmueble está arrendado";
    }
    if (!body.tiene_discapacidad) return "Indica si tiene alguna discapacidad";
    if (body.tiene_discapacidad === "Sí") {
      if (!body.discapacidades || body.discapacidades.length === 0) return "Selecciona al menos una discapacidad";
      if (body.discapacidades.includes("Otra") && !body.discapacidad_otro) return "Especifica la discapacidad en 'Otra'";
    }
  }
  return null;
}

export async function listarPorCorreo(tabla: TablaRegistro, correo: string) {
  const supabase = getSupabase();
  const correoLower = correo.toLowerCase();

  // Además de lo diligenciado con este correo, se traen los precargados
  // (Nova/propietarios oficiales, ver supabase_registros.sql y la
  // migración 20261015000000_precarga_residentes_propietarios.sql) de las
  // mismas unidades que este correo tiene autorizadas en el Sheet de
  // votantes. Muchos de esos precargados no tienen correo guardado (Nova
  // nunca lo tuvo), así que filtrar solo por correo los dejaba invisibles
  // para el propietario/residente real de esa unidad.
  const votante = await buscarVotante(correoLower);
  // Unidades del Sheet de votantes + las asignadas en el sistema nuevo (accesos).
  const { data: pers } = await supabase.from("personas").select("id").ilike("email", correoLower).maybeSingle();
  let delSistema: string[] = [];
  if (pers) {
    const { data: acc } = await supabase.from("accesos").select("unidades(codigo)").eq("persona_id", pers.id).eq("activo", true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delSistema = ((acc || []) as any[]).map((a) => (Array.isArray(a.unidades) ? a.unidades[0] : a.unidades)?.codigo).filter(Boolean);
  }
  const unidades = Array.from(new Set([...(votante?.unidades ?? []), ...delSistema])).filter(Boolean);

  let query = supabase.from(tabla).select("*").eq("eliminado", false);
  query = unidades.length > 0
    ? query.or(`correo.eq.${correoLower},and(precargado.eq.true,unidad.in.(${unidades.map(u => `"${u}"`).join(",")}))`)
    : query.eq("correo", correoLower);

  const { data, error } = await query.order("created_at", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

async function verificarFlagUnico(tabla: TablaRegistro, campo: "es_contacto_principal" | "es_titular_arriendo", correo: string, mensajeError: string, excluirId?: string) {
  const supabase = getSupabase();
  let query = supabase.from(tabla).select("id").eq("correo", correo.toLowerCase()).eq(campo, true);
  if (excluirId) query = query.neq("id", excluirId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  if (data && data.length > 0) throw new Error(mensajeError);
}

export async function crearRegistro(tabla: TablaRegistro, input: RegistroInput, token: string | undefined) {
  if (!(await verificarToken(input.correo, token))) throw new Error("Token incorrecto");

  const supabase = getSupabase();
  if (input.es_contacto_principal) {
    await verificarFlagUnico(tabla, "es_contacto_principal", input.correo, "Ya hay un titular de comunicaciones seleccionado. Desmárcalo antes de elegir otro.");
  }
  if (tabla === "residentes" && input.es_titular_arriendo) {
    await verificarFlagUnico(tabla, "es_titular_arriendo", input.correo, "Ya hay un titular del arriendo seleccionado. Desmárcalo antes de elegir otro.");
  }

  const campos: Record<string, unknown> = filtrarCampos(tabla, { ...input, correo: input.correo.toLowerCase() });
  // numero_matricula es dato oficial de la unidad (escritura pública), no lo
  // que haya mandado el formulario: se ignora lo recibido y se deriva de la
  // unidad, así nadie puede editarlo ni a través de la API directamente.
  campos.numero_matricula = matriculaDeUnidad(input.unidad);
  campos.nombres = capitalizarNombre_(input.nombres);
  campos.apellidos = capitalizarNombre_(input.apellidos);

  const { data, error } = await supabase
    .from(tabla)
    .insert(campos)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

// Dueño real (correo coincide) o precargado de una unidad que este correo
// tiene autorizada en el Sheet de votantes ("reclamar" un precargado sin
// correo o con correo distinto, ej. el de Nova). Null-safe: existente.correo
// puede venir null en un precargado.
async function esPropietarioDelRegistro_(existente: { correo: string | null; precargado?: boolean; unidad?: string | null }, correo: string) {
  if (existente.correo && existente.correo.toLowerCase() === correo.toLowerCase()) return true;
  if (!existente.precargado || !existente.unidad) return false;
  const votante = await buscarVotante(correo.toLowerCase());
  return !!votante?.unidades.includes(existente.unidad);
}

export async function actualizarRegistro(tabla: TablaRegistro, id: string, correo: string, input: Partial<RegistroInput>, token: string | undefined) {
  if (!(await verificarToken(correo, token))) throw new Error("Token incorrecto");

  const supabase = getSupabase();
  const { data: existente, error: errBusqueda } = await supabase.from(tabla).select("correo,precargado,unidad").eq("id", id).maybeSingle();
  if (errBusqueda) throw new Error(errBusqueda.message);
  if (!existente) throw new Error("Registro no encontrado");
  if (!(await esPropietarioDelRegistro_(existente, correo))) throw new Error("No autorizado para editar este registro");
  const esReclamo = existente.precargado && (!existente.correo || existente.correo.toLowerCase() !== correo.toLowerCase());

  if (input.es_contacto_principal) {
    await verificarFlagUnico(tabla, "es_contacto_principal", correo, "Ya hay un titular de comunicaciones seleccionado. Desmárcalo antes de elegir otro.", id);
  }
  if (tabla === "residentes" && input.es_titular_arriendo) {
    await verificarFlagUnico(tabla, "es_titular_arriendo", correo, "Ya hay un titular del arriendo seleccionado. Desmárcalo antes de elegir otro.", id);
  }

  const { correo: correoInput, ...resto } = input;
  void correoInput;
  const campos: Record<string, unknown> = filtrarCampos(tabla, resto);
  // Igual que en crearRegistro: numero_matricula se deriva de la unidad, se
  // ignora lo que venga en el body. Se usa la unidad nueva si la están
  // cambiando, si no la que ya tenía el registro.
  campos.numero_matricula = matriculaDeUnidad(input.unidad ?? existente.unidad);
  if ("nombres" in campos) campos.nombres = capitalizarNombre_(input.nombres);
  if ("apellidos" in campos) campos.apellidos = capitalizarNombre_(input.apellidos);
  // Al completar un precargado pasa a ser un registro real de este correo,
  // ya no debe seguir mostrándose como precargado ni reclamable por otro.
  if (esReclamo) { campos.correo = correo.toLowerCase(); campos.precargado = false; }
  const { data, error } = await supabase.from(tabla).update(campos).eq("id", id).select().single();
  if (error) throw new Error(error.message);
  return data;
}

export async function borrarRegistro(tabla: TablaRegistro, id: string, correo: string, token: string | undefined) {
  if (!(await verificarToken(correo, token))) throw new Error("Token incorrecto");

  const supabase = getSupabase();
  const { data: existente, error: errBusqueda } = await supabase.from(tabla).select("correo,precargado,unidad").eq("id", id).maybeSingle();
  if (errBusqueda) throw new Error(errBusqueda.message);
  if (!existente) throw new Error("Registro no encontrado");
  if (!(await esPropietarioDelRegistro_(existente, correo))) throw new Error("No autorizado para borrar este registro");

  // Borrado suave: nunca se elimina de la base, solo se oculta. El admin
  // conserva el histórico completo en el reporte de "Eliminados".
  const { error } = await supabase.from(tabla).update({ eliminado: true }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function restaurarRegistro(tabla: TablaRegistro, id: string) {
  const supabase = getSupabase();
  const { error } = await supabase.from(tabla).update({ eliminado: false }).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function listarTodos(tabla: TablaRegistro, eliminados = false) {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from(tabla)
    .select("*")
    .eq("eliminado", eliminados)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}
