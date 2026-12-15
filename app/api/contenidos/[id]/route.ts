import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { auditar, contexto } from "@/lib/contexto";

export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  const { id } = await props.params;
  const { data: fila } = await getSupabase().from("contenidos").select("tipo").eq("id", id).maybeSingle();
  if (!fila || !c.publica.includes(fila.tipo)) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const { error } = await getSupabase().from("contenidos").update({ activo: false }).eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  await auditar(c.personaId, "contenido.quitar", { id });
  return NextResponse.json({ ok: true });
}
