import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { auditar, contexto } from "@/lib/contexto";

const ROLES_STAFF = ["sistema", "admin", "consejo"];
const ROLES_ASIGNABLES = ["admin", "consejo"];

// Quienes tienen roles de la administracion (no propietarios ni residentes).
export async function GET(req: NextRequest) {
  const c = await contexto(req);
  if (!c?.sistema) return NextResponse.json({ error: "Solo el administrador del sistema parametriza los roles" }, { status: 403 });
  const { data, error } = await getSupabase().from("accesos")
    .select("id, rol, activo, personas(id, email, nombre, activo)").in("rol", ROLES_STAFF).order("creado_en");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const items = ((data || []) as any[]).map((a) => {
    const p = Array.isArray(a.personas) ? a.personas[0] : a.personas;
    return { accesoId: a.id, rol: a.rol, activo: a.activo, email: p?.email, nombre: p?.nombre };
  });
  return NextResponse.json({ items });
}

// Da un rol de la administracion a un correo (crea la persona si no existe).
export async function POST(req: NextRequest) {
  const c = await contexto(req);
  if (!c?.sistema) return NextResponse.json({ error: "Solo el administrador del sistema parametriza los roles" }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const email = String(b.email || "").trim().toLowerCase();
  const nombre = String(b.nombre || "").trim();
  const rol = String(b.rol || "");
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: "Correo no valido" }, { status: 400 });
  if (!ROLES_ASIGNABLES.includes(rol)) return NextResponse.json({ error: "Rol no valido" }, { status: 400 });
  const sb = getSupabase();
  let { data: p } = await sb.from("personas").select("id, nombre").ilike("email", email).maybeSingle();
  if (!p) {
    if (nombre.length < 2) return NextResponse.json({ error: "Escribe el nombre de la persona" }, { status: 400 });
    const ins = await sb.from("personas").insert({ email, nombre }).select("id, nombre").single();
    if (ins.error) return NextResponse.json({ error: ins.error.message }, { status: 500 });
    p = ins.data;
  }
  const { data: otros } = await sb.from("accesos").select("rol").eq("persona_id", p!.id).eq("activo", true).neq("rol", rol);
  if (otros?.length) {
    const nombres: Record<string, string> = { sistema: "administrador del sistema", admin: "administrador", consejo: "presidente de consejo", propietario: "propietario", residente: "residente" };
    return NextResponse.json({ error: `Esa persona ya tiene el rol de ${otros.map((o) => nombres[o.rol as string] || o.rol).join(" y ")}. Cada persona solo puede tener un rol.` }, { status: 400 });
  }
  const { data: ya } = await sb.from("accesos").select("id").eq("persona_id", p!.id).eq("rol", rol).is("unidad_id", null).maybeSingle();
  if (ya) await sb.from("accesos").update({ activo: true }).eq("id", ya.id);
  else {
    const ins = await sb.from("accesos").insert({ persona_id: p!.id, rol });
    if (ins.error) return NextResponse.json({ error: ins.error.message }, { status: 500 });
  }
  await auditar(c.personaId, "usuario.rol", { email, rol });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const c = await contexto(req);
  if (!c?.sistema) return NextResponse.json({ error: "Solo el administrador del sistema parametriza los roles" }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const sb = getSupabase();
  const { data: a } = await sb.from("accesos").select("id, rol, persona_id").eq("id", String(b.accesoId || "")).maybeSingle();
  if (!a || !ROLES_STAFF.includes(a.rol)) return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  if (a.rol === "sistema") return NextResponse.json({ error: "El rol sistema no se quita desde aqui" }, { status: 400 });
  await sb.from("accesos").update({ activo: false }).eq("id", a.id);
  await auditar(c.personaId, "usuario.quitar_rol", { acceso: a.id, rol: a.rol });
  return NextResponse.json({ ok: true });
}
