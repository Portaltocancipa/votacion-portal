import { NextRequest, NextResponse } from "next/server";
import { contexto } from "@/lib/contexto";

// Quien soy, con roles y unidades leidos de la base.
export async function GET(req: NextRequest) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  return NextResponse.json({
    nombre: c.nombre, email: c.email, roles: c.roles, unidades: c.unidades,
    ver: c.ver, gestiona: c.gestiona, admin: c.admin, sistema: c.sistema, staff: c.staff, consejo: c.consejo, publica: c.publica, puedeCrearPqr: c.unidades.length > 0, votaciones: c.votaciones,
  });
}
