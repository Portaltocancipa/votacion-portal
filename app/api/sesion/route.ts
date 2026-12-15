import { NextRequest, NextResponse } from "next/server";
import { verificarCodigo } from "@/lib/codigos";
import { getSupabase } from "@/lib/supabase";
import { cookieBorrada, cookieSesion, crearToken, sesionDe } from "@/lib/sesion";

// Quien esta conectado y con que roles.
export async function GET(req: NextRequest) {
  const s = sesionDe(req);
  if (!s) return NextResponse.json({ sesion: null });
  const supabase = getSupabase();
  const { data: accesos } = await supabase
    .from("accesos")
    .select("rol, unidades(codigo)")
    .eq("persona_id", s.personaId)
    .eq("activo", true);
  const unidades = (accesos || [])
    .filter((a: any) => a.unidades?.codigo)
    .map((a: any) => ({ rol: a.rol, unidad: a.unidades.codigo }));
  return NextResponse.json({ sesion: { email: s.email, nombre: s.nombre, roles: s.roles, unidades } });
}

// Inicio de sesion con el codigo que llega al correo (POST /api/sesion/codigo lo envia).
export async function POST(req: NextRequest) {
  const { correo, codigo } = await req.json().catch(() => ({}));
  const email = String(correo || "").trim().toLowerCase();
  if (!email || !codigo) return NextResponse.json({ error: "Correo y codigo requeridos" }, { status: 400 });
  const supabase = getSupabase();

  try {
    const r = await verificarCodigo(email, String(codigo));
    if (r !== "ok") {
      const msg = r === "incorrecto" ? "Codigo incorrecto" : r === "bloqueado" ? "Demasiados intentos. Pide un codigo nuevo." : "El codigo vencio. Pide uno nuevo.";
      return NextResponse.json({ error: msg }, { status: 401 });
    }

    const { data: persona } = await supabase.from("personas").select("id, nombre, activo, puede_entrar").ilike("email", email).maybeSingle();
    if (!persona || !persona.activo || !persona.puede_entrar) return NextResponse.json({ error: "Este correo no tiene acceso al portal" }, { status: 403 });

    const { data: accesos } = await supabase.from("accesos").select("rol").eq("persona_id", persona.id).eq("activo", true);
    const roles = Array.from(new Set((accesos || []).map((a: any) => a.rol as string)));
    const res = NextResponse.json({ ok: true, nombre: persona.nombre, roles });
    res.headers.append("Set-Cookie", cookieSesion(crearToken({ personaId: persona.id, email, nombre: persona.nombre, roles })));
    return res;
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.headers.append("Set-Cookie", cookieBorrada);
  return res;
}
