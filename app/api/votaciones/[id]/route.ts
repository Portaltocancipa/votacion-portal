import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { auditar, contexto } from "@/lib/contexto";
import { validarEncuestaParcial } from "@/lib/encuestas";

export async function PUT(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const c = await contexto(req);
  if (!c?.votaciones) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const { id } = await props.params;
  const b = await req.json().catch(() => ({}));
  const err = validarEncuestaParcial(b);
  if (err) return NextResponse.json({ error: err }, { status: 400 });
  const cambios: Record<string, unknown> = {};
  for (const k of ["pregunta", "opciones", "tipo", "activa"]) if (b[k] !== undefined) cambios[k] = b[k];
  const { error } = await getSupabase().from("encuestas").update(cambios).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await auditar(c.personaId, "encuesta.editar", { id, cambios: Object.keys(cambios) });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const c = await contexto(req);
  if (!c?.votaciones) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const { id } = await props.params;
  const { error } = await getSupabase().from("encuestas").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await auditar(c.personaId, "encuesta.borrar", { id });
  return NextResponse.json({ ok: true });
}
