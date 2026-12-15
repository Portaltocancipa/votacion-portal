import { NextRequest, NextResponse } from "next/server";
import { contexto } from "@/lib/contexto";

// Documentos = la carpeta publica de Drive (Apps Script la lee con la cuenta dueña).
// Cache en memoria 5 minutos para no consultar Drive en cada clic.
let cache: { en: number; datos: unknown } | null = null;
const VIDA_MS = 5 * 60 * 1000;

export async function GET(req: NextRequest) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  if (req.nextUrl.searchParams.get("fresco") === "1" && c.admin) cache = null;
  if (cache && Date.now() - cache.en < VIDA_MS) return NextResponse.json({ arbol: cache.datos, cache: true });
  const url = process.env.MAILER_URL;
  const secret = process.env.MAILER_SECRET;
  if (!url || !secret) return NextResponse.json({ error: "Falta configurar la conexion con Drive" }, { status: 500 });
  try {
    const r = await fetch(`${url}?accion=documentos&secret=${encodeURIComponent(secret)}`, { redirect: "follow", cache: "no-store" });
    const t = await r.text();
    let d: { error?: string };
    try { d = JSON.parse(t); } catch { throw new Error("La conexion con Drive aun no esta actualizada"); }
    if (d.error) throw new Error(d.error === "accion no valida" ? "La conexion con Drive aun no esta actualizada" : d.error);
    cache = { en: Date.now(), datos: d };
    return NextResponse.json({ arbol: d });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "No se pudo leer Drive" }, { status: 502 });
  }
}
