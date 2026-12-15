export interface VotanteDetalle {
  unidad: string;
  nombre: string;
  cantidad: number;
}

export interface Votante {
  nombre: string;
  cantidad: number;
  correo: string;
  unidades: string[];
  detalles: VotanteDetalle[];
  habilitado: boolean;
  token: string;
}

// Parser de una fila CSV que respeta campos entre comillas (incluida una
// coma literal dentro del campo, ej. "García, Juan") y comillas escapadas
// ("") dentro de un campo entre comillas. Un split(",") simple corría las
// columnas de esa fila cuando un nombre o unidad traía una coma, pudiendo
// corromper su token/habilitado/unidad.
function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      cols.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  cols.push(cur.trim());
  return cols;
}

export async function getAllUnidades(): Promise<string[]> {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  if (!sheetId) throw new Error("Falta GOOGLE_SHEET_ID");

  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("No se pudo leer el Sheet");

  const text = await res.text();
  const lines = text.trim().split("\n");

  const unidades = new Set<string>();
  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const [, unidad] = cols;
    if (unidad) unidades.add(unidad);
  }

  return Array.from(unidades).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

async function buscarVotanteSheet(correo: string): Promise<Votante | null> {
  const sheetId = process.env.GOOGLE_SHEET_ID;
  if (!sheetId) throw new Error("Falta GOOGLE_SHEET_ID");

  const url = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error("No se pudo leer el Sheet");

  const text = await res.text();
  const lines = text.trim().split("\n");

  const detalles: VotanteDetalle[] = [];

  let habilitado = true;
  let token = "";

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    // Columnas: ID, Unidad, Nombre, Correo, Cantidad, Habilitado, Token
    // La columna "Cantidad" en el Sheet se llena con el total de unidades que
    // representa ese correo, repetido en cada una de sus filas (no "1 por
    // fila"). Sumarla tal cual eleva el peso al cuadrado cuando un correo
    // tiene varias filas (ej. 3 filas con "3" cada una -> 9 en vez de 3).
    // Cada fila = una unidad = 1 voto; el total es la cantidad de filas.
    const [, unidad, nombre, correoSheet, , habilitadoStr, tokenStr] = cols;
    if (correoSheet?.toLowerCase() === correo.toLowerCase()) {
      detalles.push({ unidad, nombre, cantidad: 1 });
      if (habilitadoStr?.toLowerCase() === "no") habilitado = false;
      if (!token && tokenStr) token = tokenStr.trim();
    }
  }

  if (detalles.length === 0) return null;

  return {
    nombre: detalles[0].nombre,
    correo,
    cantidad: detalles.length,
    unidades: detalles.map(d => d.unidad).filter(Boolean),
    detalles,
    habilitado,
    token,
  };
}

// Antes solo /api/validar (el login) revisaba el token; votar y crear/editar/
// borrar residentes, propietarios, parqueadero, mascotas y bicicletas solo
// pedían el correo, que es público/adivinable. Esta función centraliza la
// verificación para que esas acciones también exijan el token correcto.
//
// Importante: si la fila de esa persona en el Sheet no tiene token asignado,
// se niega el acceso (antes se permitía sin más, lo que dejaba esa cuenta
// completamente abierta a cualquiera que supiera el correo). Si hay cuentas
// legítimas sin token, hay que asignarles uno en el Sheet.
export async function verificarToken(correo: string, _token?: string): Promise<boolean> {
  // La identidad ya la valida proxy.ts: exige sesion (codigo enviado al correo) y que el
  // correo de la peticion sea el de la sesion. El token fijo del Sheet ya no se usa.
  return !!correo && correo.trim().length > 0;
}

// Listado de votacion: ahora vive en la base (personas + accesos con habilitado_voto).
// El Sheet queda solo como respaldo para quien aun no este cargado.
export async function buscarVotante(correo: string): Promise<Votante | null> {
  const { getSupabase } = await import("@/lib/supabase");
  const sb = getSupabase();
  const { data: p } = await sb.from("personas").select("id, nombre, activo").ilike("email", correo).maybeSingle();
  if (p && p.activo) {
    const { data: acc } = await sb.from("accesos").select("habilitado_voto, nombre_voto, unidades(codigo)").eq("persona_id", p.id).eq("rol", "propietario").eq("activo", true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const filas = ((acc || []) as any[]).map((a) => ({ unidad: (Array.isArray(a.unidades) ? a.unidades[0] : a.unidades)?.codigo as string, hab: !!a.habilitado_voto, nombre: a.nombre_voto as string | null }));
    if (filas.length) {
      const votan = filas.filter((f) => f.hab);
      return {
        nombre: votan[0]?.nombre || p.nombre,
        correo,
        cantidad: votan.length,
        unidades: filas.map((f) => f.unidad).filter(Boolean),
        detalles: votan.map((f) => ({ unidad: f.unidad, nombre: f.nombre || p.nombre, cantidad: 1 })),
        habilitado: votan.length > 0,
        token: "",
      };
    }
  }
  return buscarVotanteSheet(correo);
}
