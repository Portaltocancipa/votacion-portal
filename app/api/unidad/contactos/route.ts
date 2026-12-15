import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { contexto } from "@/lib/contexto";

// Contactos de mi unidad: propietarios y residentes en una sola tabla (persona + acceso).
export async function GET(req: NextRequest) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  const codigos = Array.from(new Set(c.unidades.map((u) => u.codigo)));
  if (!codigos.length) return NextResponse.json({ unidades: [], contactos: [] });
  const sb = getSupabase();
  const { data, error } = await sb.from("accesos")
    .select("id, rol, activo, es_contacto_principal, unidades!inner(codigo), personas(nombre, email, telefono)")
    .in("rol", ["propietario", "residente"]).in("unidades.codigo", codigos).order("rol", { ascending: true });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const contactos = ((data || []) as any[]).map((a) => {
    const p = Array.isArray(a.personas) ? a.personas[0] : a.personas;
    const u = Array.isArray(a.unidades) ? a.unidades[0] : a.unidades;
    return { id: a.id, unidad: u?.codigo as string, nombre: p?.nombre as string, email: p?.email as string | null, telefono: p?.telefono as string | null,
      tipo: a.rol === "propietario" ? "Propietario" : "Residente", principal: !!a.es_contacto_principal, activo: !!a.activo };
  }).sort((x, y) => x.unidad.localeCompare(y.unidad) || x.tipo.localeCompare(y.tipo) || x.nombre.localeCompare(y.nombre));
  return NextResponse.json({ unidades: codigos, contactos });
}
