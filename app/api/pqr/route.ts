import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { auditar, CATEGORIA_CONSEJO, contexto, ticket } from "@/lib/contexto";
import { enviarCorreo } from "@/lib/codigos";

const ESTADOS = ["Pendiente", "Procesando", "Resuelto", "Cancelado"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function publica(r: any) {
  return { id: r.id, ticket: ticket(r.numero), numero: r.numero, nombre: r.nombre, unidad: r.unidad, categoria: r.categoria,
    titulo: r.titulo, descripcion: r.descripcion, datos: r.datos, estado: r.estado, creado_en: r.creado_en,
    actualizado_en: r.actualizado_en, cerrado_en: r.cerrado_en, resolucion: r.resolucion };
}

export async function GET(req: NextRequest) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  const sb = getSupabase();
  const estado = req.nextUrl.searchParams.get("estado");
  const mias = req.nextUrl.searchParams.get("mias") === "1";
  let q = sb.from("pqr").select("*").order("creado_en", { ascending: false }).limit(300);
  if (!c.ver || mias) {
    const codigos = c.unidades.map((u) => u.codigo);
    const partes = [`persona_id.eq.${c.personaId}`];
    if (codigos.length) partes.push(`unidad.in.(${codigos.join(",")})`);
    if (!mias && c.categorias?.length) partes.push(`categoria.in.(${c.categorias.map((x) => `"${x}"`).join(",")})`);
    q = q.or(partes.join(","));
  }
  if (estado && ESTADOS.includes(estado)) q = q.eq("estado", estado);
  const { data, error } = await q;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const conteo: Record<string, number> = { Pendiente: 0, Procesando: 0, Resuelto: 0, Cancelado: 0 };
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (data || []).forEach((r: any) => { conteo[r.estado] = (conteo[r.estado] || 0) + 1; });
  return NextResponse.json({ pqr: (data || []).map(publica), conteo });
}

export async function POST(req: NextRequest) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const titulo = String(b.titulo || "").trim();
  const descripcion = String(b.descripcion || "").trim();
  if (titulo.length < 3 || titulo.length > 150) return NextResponse.json({ error: "El titulo debe tener entre 3 y 150 caracteres" }, { status: 400 });
  if (descripcion.length < 3 || descripcion.length > 4000) return NextResponse.json({ error: "Describe tu solicitud (hasta 4000 caracteres)" }, { status: 400 });

  const sb = getSupabase();
  const { data: cat } = await sb.from("categorias_pqr").select("id, nombre").eq("id", Number(b.categoria_id)).eq("activa", true).maybeSingle();
  if (!cat) return NextResponse.json({ error: "Elige una categoria" }, { status: 400 });

  let unidad: string | null = b.unidad ? String(b.unidad) : null;
  if (!c.ver) {
    if (!c.unidades.length) return NextResponse.json({ error: "Tu usuario no tiene una unidad asociada. Comunicate con la administracion." }, { status: 403 });
    if (!unidad) unidad = c.unidades[0].codigo;
    if (!c.unidades.some((u) => u.codigo === unidad)) return NextResponse.json({ error: "Esa unidad no es tuya" }, { status: 403 });
  } else if (unidad && !/^[1-8][1-5]\d{2}$/.test(unidad)) {
    return NextResponse.json({ error: "Unidad no valida" }, { status: 400 });
  }

  const datos = b.datos && typeof b.datos === "object" ? b.datos : {};
  const { data, error } = await sb.from("pqr").insert({
    persona_id: c.personaId, email: c.email, nombre: c.nombre, unidad, categoria_id: cat.id, categoria: cat.nombre,
    titulo, descripcion, datos,
  }).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await auditar(c.personaId, "pqr.crear", { ticket: ticket(data.numero), categoria: cat.nombre });

  // Avisos por correo (no bloquean la respuesta si fallan).
  try {
    const rolesAviso = cat.nombre === CATEGORIA_CONSEJO ? ["consejo"] : ["admin", "sistema"];
    const { data: staff } = await sb.from("accesos").select("personas(email, activo)").in("rol", rolesAviso).eq("activo", true);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const correos = Array.from(new Set(((staff || []) as any[]).map((a) => (Array.isArray(a.personas) ? a.personas[0] : a.personas)).filter((p) => p?.activo && p.email).map((p) => p.email as string)));
    const t = ticket(data.numero);
    const base = `<div style="font-family:Arial,sans-serif;max-width:520px"><h3 style="color:#1B5E20;margin:0 0 8px">${t} · ${cat.nombre}</h3><p style="margin:0 0 6px"><b>${titulo.replace(/</g, "&lt;")}</b></p><p style="color:#444;white-space:pre-wrap">${descripcion.slice(0, 600).replace(/</g, "&lt;")}</p><p style="color:#777;font-size:12px">${c.nombre}${unidad ? " · Unidad " + unidad : ""}</p></div>`;
    await Promise.all([
      enviarCorreo(c.email, `Recibimos tu solicitud ${t}`, base),
      ...correos.filter((e) => e.toLowerCase() !== c.email.toLowerCase()).slice(0, 8).map((e) => enviarCorreo(e, `Nueva PQR ${t}: ${titulo}`, base)),
    ].map((p) => p.catch(() => null)));
  } catch { /* sin correo no se pierde la PQR */ }

  return NextResponse.json({ ok: true, pqr: publica(data) });
}
