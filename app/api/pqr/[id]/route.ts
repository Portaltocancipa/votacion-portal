import { NextRequest, NextResponse } from "next/server";
import { getSupabase } from "@/lib/supabase";
import { auditar, CATEGORIA_CONSEJO, contexto, Ctx, ticket } from "@/lib/contexto";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function gestiona(c: Ctx, r: any) { return c.gestiona || (c.consejo && r.categoria === CATEGORIA_CONSEJO); }
import { enviarCorreo } from "@/lib/codigos";

const ESTADOS = ["Pendiente", "Procesando", "Resuelto", "Cancelado"];

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function puedeVer(c: Ctx, r: any) {
  return c.ver || (c.categorias?.includes(r.categoria) ?? false) || r.persona_id === c.personaId || (r.unidad && c.unidades.some((u) => u.codigo === r.unidad));
}

async function cargar(id: string) {
  const sb = getSupabase();
  const { data: r } = await sb.from("pqr").select("*").eq("id", id).maybeSingle();
  return r;
}

export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  const { id } = await props.params;
  const r = await cargar(id);
  if (!r || !puedeVer(c, r)) return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  const { data: coms } = await getSupabase().from("pqr_comentarios").select("id, nombre, rol, texto, estado_nuevo, creado_en").eq("pqr_id", id).order("creado_en");
  return NextResponse.json({
    pqr: { id: r.id, ticket: ticket(r.numero), nombre: r.nombre, email: c.staff || gestiona(c, r) ? r.email : undefined, unidad: r.unidad, categoria: r.categoria,
      titulo: r.titulo, descripcion: r.descripcion, datos: r.datos, estado: r.estado, creado_en: r.creado_en, actualizado_en: r.actualizado_en,
      cerrado_en: r.cerrado_en, resolucion: r.resolucion, esMia: r.persona_id === c.personaId },
    comentarios: coms || [],
    puede: { gestionar: gestiona(c, r), retirar: r.persona_id === c.personaId && r.estado === "Pendiente" },
  });
}

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const c = await contexto(req);
  if (!c) return NextResponse.json({ error: "Sesion no valida" }, { status: 401 });
  const { id } = await props.params;
  const r = await cargar(id);
  if (!r || !puedeVer(c, r)) return NextResponse.json({ error: "No encontrada" }, { status: 404 });
  const b = await req.json().catch(() => ({}));
  const texto = String(b.texto || "").trim();
  const sb = getSupabase();
  const rolMostrado = c.gestiona ? "Administración" : c.consejo ? "Consejo" : r.persona_id === c.personaId ? "Solicitante" : "Unidad";
  const t = ticket(r.numero);

  const avisar = async (asunto: string, cuerpo: string) => {
    if (r.persona_id === c.personaId) return;
    if (r.email) await enviarCorreo(r.email, asunto, `<div style="font-family:Arial,sans-serif;max-width:520px"><h3 style="color:#1B5E20;margin:0 0 8px">${t} · ${r.titulo.replace(/</g, "&lt;")}</h3>${cuerpo}<p style="color:#777;font-size:12px">Entra a El Portal para ver el detalle.</p></div>`).catch(() => null);
  };

  if (b.accion === "comentar") {
    if (texto.length < 1 || texto.length > 2000) return NextResponse.json({ error: "Escribe un mensaje (maximo 2000 caracteres)" }, { status: 400 });
    if (r.estado === "Cancelado") return NextResponse.json({ error: "La solicitud esta cancelada" }, { status: 400 });
    await sb.from("pqr_comentarios").insert({ pqr_id: id, persona_id: c.personaId, nombre: c.nombre, rol: rolMostrado, texto });
    await sb.from("pqr").update({ actualizado_en: new Date().toISOString() }).eq("id", id);
    await avisar(`Nuevo mensaje en ${t}`, `<p style="white-space:pre-wrap">${texto.replace(/</g, "&lt;")}</p>`);
    return NextResponse.json({ ok: true });
  }

  if (b.accion === "estado") {
    if (!gestiona(c, r)) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    const estado = String(b.estado || "");
    if (!ESTADOS.includes(estado)) return NextResponse.json({ error: "Estado no valido" }, { status: 400 });
    if ((estado === "Resuelto" || estado === "Cancelado") && texto.length < 3) {
      return NextResponse.json({ error: "Escribe la respuesta o el motivo para cerrar la solicitud" }, { status: 400 });
    }
    const ahora = new Date().toISOString();
    const cierra = estado === "Resuelto" || estado === "Cancelado";
    await sb.from("pqr").update({ estado, actualizado_en: ahora, cerrado_en: cierra ? ahora : null, resolucion: cierra ? texto : null }).eq("id", id);
    await sb.from("pqr_comentarios").insert({ pqr_id: id, persona_id: c.personaId, nombre: c.nombre, rol: rolMostrado, texto: texto || `Estado: ${estado}`, estado_nuevo: estado });
    await auditar(c.personaId, "pqr.estado", { ticket: t, estado });
    await avisar(`${t}: ${estado}`, `<p>Estado: <b>${estado}</b></p>${texto ? `<p style="white-space:pre-wrap">${texto.replace(/</g, "&lt;")}</p>` : ""}`);
    return NextResponse.json({ ok: true });
  }

  if (b.accion === "retirar") {
    if (r.persona_id !== c.personaId || r.estado !== "Pendiente") return NextResponse.json({ error: "Solo puedes retirar tus solicitudes pendientes" }, { status: 403 });
    const ahora = new Date().toISOString();
    await sb.from("pqr").update({ estado: "Cancelado", actualizado_en: ahora, cerrado_en: ahora, resolucion: "Retirada por el solicitante" }).eq("id", id);
    await sb.from("pqr_comentarios").insert({ pqr_id: id, persona_id: c.personaId, nombre: c.nombre, rol: rolMostrado, texto: "Solicitud retirada por el solicitante", estado_nuevo: "Cancelado" });
    await auditar(c.personaId, "pqr.retirar", { ticket: t });
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Accion no valida" }, { status: 400 });
}
