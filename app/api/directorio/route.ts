import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { auditar, contexto } from "@/lib/contexto";

interface Persona { nombre: string; telefono?: string | null; correo?: string | null; principal?: boolean }
interface Fila { unidad: string; nombres: string; apellidos: string; telefono: string | null; correo_contacto: string | null; correo: string | null; es_contacto_principal: boolean | null }

// Directorio de la copropiedad para la administracion: unidades con sus propietarios,
// residentes y registros. Datos personales: solo roles de la administracion, y queda en auditoria.
export async function GET(req: NextRequest) {
  const c = await contexto(req);
  if (!c?.staff) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const sb = getSupabase();
  const [pr, rs, pq, ma, bi, un] = await Promise.all([
    sb.from("propietarios").select("unidad, nombres, apellidos, telefono, correo_contacto, correo, es_contacto_principal").eq("eliminado", false),
    sb.from("residentes").select("unidad, nombres, apellidos, telefono, correo_contacto, correo, es_contacto_principal").eq("eliminado", false),
    sb.from("parqueaderos").select("unidad, numero_parqueadero, placa, tipo_vehiculo").eq("eliminado", false),
    sb.from("mascotas").select("unidad").eq("eliminado", false),
    sb.from("bicicletas").select("unidad").eq("eliminado", false),
    sb.from("unidades").select("codigo").eq("activa", true),
  ]);
  const verContacto = c.ver; // vigilancia y tesoreria ven nombres y unidad, no correo
  const mapa = new Map<string, { unidad: string; propietarios: Persona[]; residentes: Persona[]; vehiculos: { parqueadero: string | null; placa: string | null; tipo: string | null }[]; mascotas: number; bicicletas: number }>();
  const get = (u: string) => { if (!mapa.has(u)) mapa.set(u, { unidad: u, propietarios: [], residentes: [], vehiculos: [], mascotas: 0, bicicletas: 0 }); return mapa.get(u)!; };
  (un.data || []).forEach((u: { codigo: string }) => get(u.codigo));
  const persona = (f: Fila): Persona => ({
    nombre: `${f.nombres || ""} ${f.apellidos || ""}`.trim(), telefono: f.telefono,
    correo: verContacto ? (f.correo_contacto || f.correo) : undefined, principal: !!f.es_contacto_principal,
  });
  ((pr.data || []) as Fila[]).forEach((f) => get(f.unidad).propietarios.push(persona(f)));
  ((rs.data || []) as Fila[]).forEach((f) => get(f.unidad).residentes.push(persona(f)));
  (pq.data || []).forEach((f: { unidad: string; numero_parqueadero: string | null; placa: string | null; tipo_vehiculo: string | null }) => get(f.unidad).vehiculos.push({ parqueadero: f.numero_parqueadero, placa: f.placa, tipo: f.tipo_vehiculo }));
  (ma.data || []).forEach((f: { unidad: string }) => { get(f.unidad).mascotas++; });
  (bi.data || []).forEach((f: { unidad: string }) => { get(f.unidad).bicicletas++; });
  const unidades = Array.from(mapa.values()).sort((a, b) => a.unidad.localeCompare(b.unidad, undefined, { numeric: true }));
  await auditar(c.personaId, "directorio.ver", { rol: c.roles });
  return NextResponse.json({ unidades });
}
