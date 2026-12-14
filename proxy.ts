import { NextRequest, NextResponse } from "next/server";
import { sesionDe } from "@/lib/sesion";

// Todo lo que usan propietarios y residentes exige una sesion con codigo de correo.
// Ademas, el correo que viaja en la consulta o en el cuerpo debe ser el de la sesion
// (nadie puede ver ni cambiar datos de otro correo). Quedan fuera: el inicio de sesion,
// el keepalive, los resultados y el panel de administracion (que tienen su propia clave).
export async function proxy(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;
  if (pathname.startsWith("/api/sesion") || pathname.startsWith("/api/keepalive") || pathname.startsWith("/api/admin") || pathname.startsWith("/api/resultados")) {
    return NextResponse.next();
  }
  const s = sesionDe(req);
  if (!s) return NextResponse.json({ error: "Sesion no iniciada" }, { status: 401 });

  const q = searchParams.get("correo");
  if (q && q.trim().toLowerCase() !== s.email) return NextResponse.json({ error: "No autorizado" }, { status: 403 });

  if (req.method !== "GET" && req.method !== "HEAD" && (req.headers.get("content-type") || "").includes("json")) {
    const body = await req.clone().json().catch(() => null);
    const c = body && typeof body === "object" ? (body as any).correo : undefined;
    if (typeof c === "string" && c.trim().toLowerCase() !== s.email) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
