import { NextRequest, NextResponse } from "next/server";
import { auditar, contexto } from "@/lib/contexto";
import { sincronizarHojas } from "@/lib/sincronizarHojas";

// Lee las hojas Propietarios y Residentes y deja el acceso al portal exactamente como estan ahi.
export async function POST(req: NextRequest) {
  const c = await contexto(req);
  if (!c?.sistema) return NextResponse.json({ error: "Solo el administrador del sistema sincroniza el acceso" }, { status: 403 });
  try {
    const informe = await sincronizarHojas();
    await auditar(c.personaId, "acceso.sincronizar", { ...informe });
    return NextResponse.json({ ok: true, informe });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "No se pudo sincronizar" }, { status: 500 });
  }
}
