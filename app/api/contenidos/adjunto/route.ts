import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { getSupabase } from "@/lib/supabase";
import { contexto } from "@/lib/contexto";

const TIPOS: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" };
const MAX = 4 * 1024 * 1024; // limite de las funciones de Vercel (4,5 MB por peticion)

// Sube un adjunto (PDF o imagen) para un comunicado o evento. Solo quienes pueden publicar.
export async function POST(req: NextRequest) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  if (!c.publica.length) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const form = await req.formData().catch(() => null);
  const file = form?.get("archivo");
  if (!(file instanceof File)) return NextResponse.json({ error: "Falta el archivo" }, { status: 400 });
  const ext = TIPOS[file.type];
  if (!ext) return NextResponse.json({ error: "Solo se permiten PDF, JPG o PNG" }, { status: 400 });
  if (file.size > MAX) return NextResponse.json({ error: "El archivo pesa mas de 4 MB. Reducelo e intenta de nuevo." }, { status: 400 });
  const limpio = file.name.replace(/\.[^.]+$/, "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9_-]+/g, "-").slice(0, 60) || "archivo";
  const ruta = `contenidos/${randomUUID()}-${limpio}.${ext}`;
  const sb = getSupabase();
  const { error } = await sb.storage.from("portal-archivos").upload(ruta, Buffer.from(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const { data } = sb.storage.from("portal-archivos").getPublicUrl(ruta);
  return NextResponse.json({ ok: true, adjunto: { nombre: file.name, url: data.publicUrl, tipo: file.type } });
}
