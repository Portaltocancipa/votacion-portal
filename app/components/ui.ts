export const VERDE = "#1B5E20";
export const VERDE_LIGHT = "#2E7D32";
export const NARANJA = "#E65100";

export interface Yo {
  nombre: string;
  email: string;
  roles: string[];
  unidades: { id: string; codigo: string; rol: string }[];
  ver: boolean;
  gestiona: boolean;
  admin: boolean;
  sistema: boolean;
  staff: boolean;
}

export const ROL_TEXTO: Record<string, string> = {
  sistema: "Sistema", admin: "Administración", consejo: "Consejo", tesoreria: "Tesorería",
  vigilancia: "Vigilancia", propietario: "Propietario", residente: "Residente",
};

export const ESTADO_COLOR: Record<string, { bg: string; fg: string }> = {
  Pendiente: { bg: "#FFF3E0", fg: "#E65100" },
  Procesando: { bg: "#E3F2FD", fg: "#1565C0" },
  Resuelto: { bg: "#E8F5E9", fg: "#1B5E20" },
  Cancelado: { bg: "#EEEEEE", fg: "#616161" },
};

export function fecha(iso?: string | null, conHora = false): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Bogota" }) +
    (conHora ? " " + d.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", timeZone: "America/Bogota" }) : "");
}

export const tarjeta: React.CSSProperties = { background: "#fff", border: "none", borderRadius: 18, padding: "18px 22px", boxShadow: "0 2px 12px rgba(0,0,0,0.07)" };
export const campo: React.CSSProperties = { width: "100%", border: "2px solid #ddd", borderRadius: 10, padding: "11px 14px", fontSize: 14, outline: "none", boxSizing: "border-box", color: "#111", background: "#fff", fontFamily: "inherit" };
export const etiqueta: React.CSSProperties = { fontSize: 13, fontWeight: 700, color: "#111", display: "block", marginBottom: 6 };
export const botonPrimario: React.CSSProperties = { background: "#12A66A", color: "#fff", border: "none", borderRadius: 10, padding: "11px 22px", fontSize: 14, fontWeight: 800, cursor: "pointer" };
export const botonSecundario: React.CSSProperties = { background: "#fff", color: "#0c7a4d", border: `2px solid #12A66A`, borderRadius: 10, padding: "9px 18px", fontSize: 13, fontWeight: 700, cursor: "pointer" };
