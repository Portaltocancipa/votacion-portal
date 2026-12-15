import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { contexto } from "@/lib/contexto";

export async function GET(req: NextRequest) {
  if (!(await contexto(req))) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  const { data, error } = await getSupabase().from("categorias_pqr").select("id, nombre, tipo").eq("activa", true).order("orden");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json(data);
}
