import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { enviarCorreoCodigo, nuevoCodigo } from "@/lib/codigos";

// Pide un codigo de acceso. Responde siempre igual exista o no el correo,
// para no revelar quien esta registrado.
export async function POST(req: NextRequest) {
  const { correo } = await req.json().catch(() => ({}));
  const email = String(correo || "").trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Correo no valido" }, { status: 400 });
  const generico = NextResponse.json({ ok: true, mensaje: "Si el correo esta registrado, te enviamos un codigo." });
  try {
    const sb = getSupabase();
    const { data: p } = await sb.from("personas").select("id").ilike("email", email).eq("activo", true).eq("puede_entrar", true).limit(1);
    const registrado = !!p?.length;
    if (!registrado) return generico;
    const codigo = await nuevoCodigo(email);
    if (!codigo) return NextResponse.json({ error: "Pediste demasiados codigos. Espera unos minutos." }, { status: 429 });
    await enviarCorreoCodigo(email, codigo);
    return generico;
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
