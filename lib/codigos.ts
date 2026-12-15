import { createHash, randomInt } from "crypto";
import { getSupabase } from "@/lib/supabase";

const VIDA_MIN = 10;
const MAX_INTENTOS = 5;
const MAX_ENVIOS_10MIN = 3;

function hash(email: string, codigo: string): string {
  return createHash("sha256").update(`${email}|${codigo}|${process.env.SUPABASE_SERVICE_ROLE_KEY}`).digest("hex");
}

// Genera y guarda un codigo de 6 digitos. Devuelve null si pidio demasiados seguidos.
export async function nuevoCodigo(email: string): Promise<string | null> {
  const sb = getSupabase();
  const desde = new Date(Date.now() - 10 * 60000).toISOString();
  const { count } = await sb.from("codigos_acceso").select("id", { count: "exact", head: true }).ilike("email", email).gte("creado_en", desde);
  if ((count || 0) >= MAX_ENVIOS_10MIN) return null;
  const codigo = String(randomInt(0, 1000000)).padStart(6, "0");
  const { error } = await sb.from("codigos_acceso").insert({
    email, codigo_hash: hash(email, codigo), expira_en: new Date(Date.now() + VIDA_MIN * 60000).toISOString(),
  });
  if (error) throw error;
  return codigo;
}

export type ResultadoCodigo = "ok" | "incorrecto" | "vencido" | "bloqueado";

export async function verificarCodigo(email: string, codigo: string): Promise<ResultadoCodigo> {
  const sb = getSupabase();
  const { data: fila } = await sb.from("codigos_acceso").select("*").ilike("email", email).eq("usado", false)
    .order("creado_en", { ascending: false }).limit(1).maybeSingle();
  if (!fila) return "vencido";
  if (new Date(fila.expira_en) < new Date()) return "vencido";
  if (fila.intentos >= MAX_INTENTOS) return "bloqueado";
  if (fila.codigo_hash !== hash(email, String(codigo).trim())) {
    await sb.from("codigos_acceso").update({ intentos: fila.intentos + 1 }).eq("id", fila.id);
    return fila.intentos + 1 >= MAX_INTENTOS ? "bloqueado" : "incorrecto";
  }
  await sb.from("codigos_acceso").update({ usado: true }).eq("id", fila.id);
  return "ok";
}

export async function enviarCorreo(to: string, subject: string, html: string): Promise<void> {
  const url = process.env.MAILER_URL;
  const secret = process.env.MAILER_SECRET;
  if (!url || !secret) throw new Error("Falta configurar el envio de correos (MAILER_URL / MAILER_SECRET)");
  const r = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain" }, redirect: "follow",
    body: JSON.stringify({ secret, to, subject, html }) });
  const t = await r.text();
  if (!r.ok || !t.includes("ok")) throw new Error("No se pudo enviar el correo");
}

export async function enviarCorreoCodigo(to: string, codigo: string): Promise<void> {
  const html = `<div style="font-family:Arial,sans-serif;max-width:420px;margin:auto;padding:24px;border:1px solid #eee;border-radius:12px">
    <p style="font-size:15px;color:#333">Tu codigo para ingresar a <b>El Portal de Tocancipa</b>:</p>
    <p style="font-size:38px;font-weight:900;letter-spacing:6px;color:#E65100;margin:12px 0">${codigo}</p>
    <p style="font-size:12px;color:#666">Vence en 10 minutos y solo sirve una vez. Si no lo pediste, ignora este correo.</p></div>`;
  await enviarCorreo(to, "Tu codigo de acceso - El Portal de Tocancipa", html);
}
