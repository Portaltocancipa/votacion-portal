import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { auditar, contexto } from "@/lib/contexto";

const TIPOS = ["comunicado", "evento", "documento"];

export async function GET(req: NextRequest) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  const tipo = req.nextUrl.searchParams.get("tipo") || "";
  if (!TIPOS.includes(tipo)) return NextResponse.json({ error: "Tipo no valido" }, { status: 400 });
  const { data, error } = await getSupabase().from("contenidos")
    .select("id, tipo, titulo, cuerpo, url, lugar, fecha_evento, autor_nombre, creado_en, categoria, adjuntos").eq("tipo", tipo).eq("activo", true)
    .order(tipo === "evento" ? "fecha_evento" : "creado_en", { ascending: tipo === "evento" }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ items: data, puedePublicar: c.publica.includes(tipo) });
}

export async function POST(req: NextRequest) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  const b = await req.json().catch(() => ({}));
  const tipo = String(b.tipo || "");
  if (!c.publica.includes(tipo)) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const titulo = String(b.titulo || "").trim();
  if (!TIPOS.includes(tipo)) return NextResponse.json({ error: "Tipo no valido" }, { status: 400 });
  if (titulo.length < 3 || titulo.length > 200) return NextResponse.json({ error: "El titulo debe tener entre 3 y 200 caracteres" }, { status: 400 });
  const url = b.url ? String(b.url).trim() : null;
  const base = `${process.env.SUPABASE_URL}/storage/v1/object/public/portal-archivos/`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const adjuntos = (Array.isArray(b.adjuntos) ? b.adjuntos : []).slice(0, 5).filter((a: any) => a && typeof a.url === "string" && a.url.startsWith(base))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((a: any) => ({ nombre: String(a.nombre || "archivo").slice(0, 120), url: a.url, tipo: String(a.tipo || "") }));
  const CATS = ["Noticias y anuncios", "Información del consejo", "Trabajos y reparaciones", "Convivencia", "Objetos perdidos"];
  const categoria = tipo === "comunicado" ? (c.admin ? String(b.categoria || "Noticias y anuncios") : "Información del consejo") : null;
  if (tipo === "comunicado" && !CATS.includes(categoria as string)) return NextResponse.json({ error: "Categoria no valida" }, { status: 400 });
  if (url && !/^https?:\/\//i.test(url)) return NextResponse.json({ error: "El enlace debe empezar por http:// o https://" }, { status: 400 });
  if (tipo === "documento" && !url) return NextResponse.json({ error: "Agrega el enlace del documento" }, { status: 400 });
  if (tipo === "evento" && !b.fecha_evento) return NextResponse.json({ error: "Indica la fecha del evento" }, { status: 400 });
  const { data, error } = await getSupabase().from("contenidos").insert({
    tipo, titulo, cuerpo: b.cuerpo ? String(b.cuerpo).slice(0, 5000) : null, url, lugar: b.lugar ? String(b.lugar).slice(0, 200) : null,
    fecha_evento: tipo === "evento" ? new Date(b.fecha_evento).toISOString() : null, autor_id: c.personaId, autor_nombre: c.nombre,
    categoria: tipo === "comunicado" ? categoria : null,
    adjuntos,
  }).select("id").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await auditar(c.personaId, "contenido.crear", { tipo, titulo });
  return NextResponse.json({ ok: true, id: data.id });
}
