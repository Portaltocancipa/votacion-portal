import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { claveCorrecta } from "@/lib/clave";
import { cookieSesion, crearToken } from "@/lib/sesion";

const MAX_INTENTOS = 5;
const BLOQUEO_MIN = 15;

// Ingreso con clave: solo para personas que tienen una clave asignada (hoy, el administrador del sistema).
export async function POST(req: NextRequest) {
  const { correo, clave } = await req.json().catch(() => ({}));
  const email = String(correo || "").trim().toLowerCase();
  if (!email || !clave) return NextResponse.json({ error: "Escribe tu correo y tu clave" }, { status: 400 });
  const sb = getSupabase();
  const llave = "clave:" + email;
  const { data: intento } = await sb.from("intentos_login").select("*").eq("correo", llave).maybeSingle();
  if (intento?.bloqueado_hasta && new Date(intento.bloqueado_hasta) > new Date()) {
    return NextResponse.json({ error: "Demasiados intentos. Intenta de nuevo en unos minutos." }, { status: 429 });
  }
  const { data: p } = await sb.from("personas").select("id, nombre, activo, puede_entrar, clave_hash").ilike("email", email).maybeSingle();
  if (!p || !p.activo || !p.puede_entrar || !claveCorrecta(String(clave), p.clave_hash)) {
    const n = (intento?.intentos || 0) + 1;
    await sb.from("intentos_login").upsert({ correo: llave, intentos: n, bloqueado_hasta: n >= MAX_INTENTOS ? new Date(Date.now() + BLOQUEO_MIN * 60000).toISOString() : null });
    return NextResponse.json({ error: "Correo o clave incorrectos" }, { status: 401 });
  }
  if (intento) await sb.from("intentos_login").delete().eq("correo", llave);
  const { data: acc } = await sb.from("accesos").select("rol").eq("persona_id", p.id).eq("activo", true);
  const roles = Array.from(new Set((acc || []).map((a: { rol: string }) => a.rol)));
  await sb.from("auditoria").insert({ persona_id: p.id, accion: "login.clave", detalle: {} });
  const res = NextResponse.json({ ok: true, nombre: p.nombre, roles });
  res.headers.append("Set-Cookie", cookieSesion(crearToken({ personaId: p.id, email, nombre: p.nombre, roles })));
  return res;
}
