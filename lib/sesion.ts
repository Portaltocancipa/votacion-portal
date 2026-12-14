import { createHmac, timingSafeEqual } from "crypto";
import { NextRequest } from "next/server";

// Sesion firmada (HMAC-SHA256) en una cookie HttpOnly. No necesita variables
// nuevas: la clave de firma se deriva de la clave de servicio de Supabase.
export const COOKIE = "portal_sesion";
const DURACION_S = 60 * 60 * 12;

export interface Sesion {
  personaId: string;
  email: string;
  nombre: string;
  roles: string[];
  exp: number;
}

function clave(): string {
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY");
  return createHmac("sha256", base).update("portal-sesion-v1").digest("hex");
}

function firmar(cuerpo: string): string {
  return createHmac("sha256", clave()).update(cuerpo).digest("base64url");
}

export function crearToken(s: Omit<Sesion, "exp">): string {
  const cuerpo = Buffer.from(JSON.stringify({ ...s, exp: Math.floor(Date.now() / 1000) + DURACION_S })).toString("base64url");
  return `${cuerpo}.${firmar(cuerpo)}`;
}

export function leerToken(token: string | undefined): Sesion | null {
  if (!token) return null;
  const [cuerpo, firma] = token.split(".");
  if (!cuerpo || !firma) return null;
  const esperada = firmar(cuerpo);
  const a = Buffer.from(firma);
  const b = Buffer.from(esperada);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const s = JSON.parse(Buffer.from(cuerpo, "base64url").toString("utf8")) as Sesion;
    return s.exp > Math.floor(Date.now() / 1000) ? s : null;
  } catch {
    return null;
  }
}

export function sesionDe(req: NextRequest): Sesion | null {
  return leerToken(req.cookies.get(COOKIE)?.value);
}

export function cookieSesion(token: string): string {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=${DURACION_S}`;
}

export const cookieBorrada = `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Secure; Max-Age=0`;

// Devuelve la sesion si tiene alguno de los roles pedidos ("sistema" siempre pasa).
export function exigirRol(req: NextRequest, roles: string[]): Sesion | null {
  const s = sesionDe(req);
  if (!s) return null;
  return s.roles.includes("sistema") || s.roles.some((r) => roles.includes(r)) ? s : null;
}
