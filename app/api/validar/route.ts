import { NextRequest, NextResponse } from "next/server";
import { buscarVotante, Votante } from "@/lib/sheet";
import { getSupabase } from "@/lib/supabase";
import { sesionDe } from "@/lib/sesion";

// Datos del votante de la persona con sesion iniciada (el codigo de acceso ya
// se valido en /api/sesion). Ya no recibe correo ni token del navegador.
export async function POST(req: NextRequest) {
  const s = sesionDe(req);
  if (!s) return NextResponse.json({ error: "Sesion no iniciada" }, { status: 401 });
  try {
    const votante = await buscarVotante(s.email);
    if (votante) {
      return NextResponse.json({ encontrado: true, tokenValido: true, votante, puedeVotar: votante.habilitado });
    }
    // Persona registrada fuera del Sheet de votacion: puede usar los modulos, no votar.
    const sb = getSupabase();
    const { data: acc } = await sb.from("accesos").select("unidades(codigo)").eq("persona_id", s.personaId).eq("activo", true);
    const unidades = Array.from(new Set((acc || []).map((a: any) => a.unidades?.codigo).filter(Boolean))) as string[];
    const v: Votante = { nombre: s.nombre, cantidad: 0, correo: s.email, unidades, detalles: [], habilitado: false, token: "" };
    return NextResponse.json({ encontrado: true, tokenValido: true, votante: v, puedeVotar: false });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
