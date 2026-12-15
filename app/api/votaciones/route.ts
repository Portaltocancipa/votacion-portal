import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { auditar, contexto } from "@/lib/contexto";
import { resultadosVotacion } from "@/lib/resultadosVotacion";
import { validarEncuestaNueva } from "@/lib/encuestas";

// Gestion de encuestas para sistema, administrador y consejo.
export async function GET(req: NextRequest) {
  const c = await contexto(req);
  if (!c?.votaciones) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  try { return NextResponse.json({ encuestas: await resultadosVotacion() }); }
  catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : "Error" }, { status: 500 }); }
}

export async function POST(req: NextRequest) {
  const c = await contexto(req);
  if (!c?.votaciones) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const err = validarEncuestaNueva(b);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  const { data, error } = await getSupabase().from("encuestas")
    .insert({ pregunta: String(b.pregunta).trim(), opciones: (b.opciones as string[]).map((o) => o.trim()), tipo: b.tipo === "multiple" ? "multiple" : "unica", activa: b.activa ?? true })
    .select("id").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await auditar(c.personaId, "encuesta.crear", { id: data.id });
  return NextResponse.json({ ok: true, id: data.id });
}
