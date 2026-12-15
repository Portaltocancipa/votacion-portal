import { randomBytes, scryptSync, timingSafeEqual } from "crypto";

// Clave guardada como scrypt con sal propia: formato "scrypt$sal$hash".
export function cifrarClave(clave: string): string {
  const sal = randomBytes(16);
  return `scrypt$${sal.toString("hex")}$${scryptSync(clave, sal, 32).toString("hex")}`;
}

export function claveCorrecta(clave: string, guardada: string | null | undefined): boolean {
  if (!guardada) return false;
  const [tipo, sal, hash] = guardada.split("$");
  if (tipo !== "scrypt" || !sal || !hash) return false;
  const calculado = scryptSync(clave, Buffer.from(sal, "hex"), 32);
  const esperado = Buffer.from(hash, "hex");
  return calculado.length === esperado.length && timingSafeEqual(calculado, esperado);
}
