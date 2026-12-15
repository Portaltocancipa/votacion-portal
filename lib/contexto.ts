import { NextRequest } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { sesionDe } from "@/lib/sesion";

export interface Ctx {
  personaId: string;
  email: string;
  nombre: string;
  roles: string[];
  unidades: { id: string; codigo: string; rol: string }[];
  ver: boolean;      // ve todas las PQR (sistema, admin, consejo)
  gestiona: boolean; // responde y cambia estados (sistema, admin)
  admin: boolean;    // administra usuarios (sistema, admin)
  sistema: boolean;
  staff: boolean;                 // cualquier rol de la administracion (ve el directorio)
  categorias: string[] | null;    // categorias de PQR que ve ademas de las suyas (tesoreria, vigilancia)
}

// Que categorias de PQR ve cada rol limitado.
const CATEGORIAS_ROL: Record<string, string[]> = {
  tesoreria: ["Contabilidad"],
  vigilancia: ["Seguridad", "Parqueaderos", "Solicitud de acceso", "Solicitud de obra o trasteo", "Solicitud de salida, ingreso o trasteo", "Solicitud de obra o trabajo"],
};

// Roles y unidades se leen frescos de la base en cada llamada: asignar o quitar un rol
// surte efecto sin esperar a que la persona vuelva a iniciar sesion.
export async function contexto(req: NextRequest): Promise<Ctx | null> {
  const s = sesionDe(req);
  if (!s) return null;
  const sb = getSupabase();
  const { data: p } = await sb.from("personas").select("id, email, nombre, activo").eq("id", s.personaId).maybeSingle();
  if (!p || !p.activo) return null;
  const { data: acc } = await sb.from("accesos").select("rol, unidad_id, unidades(codigo)").eq("persona_id", p.id).eq("activo", true);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const filas = (acc || []) as any[];
  const roles = Array.from(new Set(filas.map((a) => a.rol as string)));
  const unidades = filas
    .filter((a) => a.unidad_id && a.unidades)
    .map((a) => ({ id: a.unidad_id as string, codigo: (Array.isArray(a.unidades) ? a.unidades[0] : a.unidades).codigo as string, rol: a.rol as string }));
  const sistema = roles.includes("sistema");
  const admin = sistema || roles.includes("admin");
  const ver = admin || roles.includes("consejo");
  const cats = Array.from(new Set(roles.flatMap((r) => CATEGORIAS_ROL[r] || [])));
  return {
    personaId: p.id, email: p.email, nombre: p.nombre, roles, unidades,
    ver, gestiona: admin, admin, sistema,
    staff: ver || roles.some((r) => r === "tesoreria" || r === "vigilancia"),
    categorias: !ver && cats.length ? cats : null,
  };
}

export function ticket(numero: number): string {
  return "PQR-" + String(numero).padStart(4, "0");
}

export async function auditar(personaId: string, accion: string, detalle: Record<string, unknown> = {}) {
  await getSupabase().from("auditoria").insert({ persona_id: personaId, accion, detalle }).then(() => null, () => null);
}
