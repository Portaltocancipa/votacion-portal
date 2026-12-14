import { NextRequest, NextResponse } from "next/server";
import { buscarVotante } from "@/lib/sheet";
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

    let { data: persona } = await supabase.from("personas").select("id, nombre, activo").ilike("email", email).maybeSingle();
    if (!persona) {
      const votante = await buscarVotante(email).catch(() => null);
      const [pr, rs] = await Promise.all([
        supabase.from("propietarios").select("nombres, apellidos, telefono").ilike("correo", email).eq("eliminado", false).limit(1),
        supabase.from("residentes").select("nombres, apellidos, telefono").ilike("correo", email).eq("eliminado", false).limit(1),
      ]);
      const f = pr.data?.[0] || rs.data?.[0];
      const nombre = votante?.nombre || (f ? `${f.nombres || ""} ${f.apellidos || ""}`.trim() : email);
      const ins = await supabase.from("personas").insert({ email, nombre, telefono: f?.telefono || null }).select("id, nombre, activo").single();
      if (ins.error) throw ins.error;
      persona = ins.data;
    }
    if (!persona.activo) return NextResponse.json({ error: "Acceso desactivado" }, { status: 403 });

    // Vincula sus unidades (propietario o residente) segun las tablas actuales.
    for (const [tabla, rol] of [["propietarios", "propietario"], ["residentes", "residente"]] as const) {
      const { data: filas } = await supabase.from(tabla).select("unidad").ilike("correo", email).eq("eliminado", false);
      const codigos = Array.from(new Set((filas || []).map((x: any) => x.unidad)));
      if (!codigos.length) continue;
      const { data: us } = await supabase.from("unidades").select("id").in("codigo", codigos);
      for (const u of us || []) {
        await supabase.from("accesos").upsert({ persona_id: persona.id, rol, unidad_id: u.id }, { onConflict: "persona_id,rol,unidad_id", ignoreDuplicates: true }).then(() => null, () => null);
      }
    }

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
