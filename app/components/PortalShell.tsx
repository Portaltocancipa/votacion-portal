"use client";
import { ReactNode, useState } from "react";
import { ROL_TEXTO, Yo } from "./ui";

export interface Tab { key: string; etiqueta: string; deshabilitado?: boolean; nota?: string }
export interface Seccion { key: string; etiqueta: string; icono: "comunicacion" | "unidad" | "solicitudes" | "admin"; tabs: Tab[] }

function Icono({ n }: { n: Seccion["icono"] }) {
  const p = { width: 26, height: 26, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (n === "comunicacion") return <svg {...p}><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12.5h5" /></svg>;
  if (n === "unidad") return <svg {...p}><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></svg>;
  if (n === "solicitudes") return <svg {...p}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></svg>;
  return <svg {...p}><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M9 9v11" /></svg>;
}

const AMARILLO = "#F4B63F";

export default function PortalShell(props: {
  yo: Yo | null; nombre: string; vista: string; secciones: Seccion[]; onNav: (k: string) => void; onSalir: () => void; children: ReactNode;
}) {
  const { yo, nombre, vista, secciones, onNav, onSalir, children } = props;
  const [menu, setMenu] = useState(false);
  const activa = secciones.find(s => s.tabs.some(t => t.key === vista)) || secciones[0];
  const iniciales = nombre.split(" ").filter(Boolean).slice(0, 2).map(p => p[0]?.toUpperCase()).join("") || "?";
  const roles = (yo?.roles || []).map(r => ROL_TEXTO[r] || r);
  const unidades = Array.from(new Set((yo?.unidades || []).map(u => u.codigo)));

  return (
    <div className="sh-root">
      <style>{`
        .sh-root{min-height:100vh;background:#faf9f7;display:flex;font-family:Lato,system-ui,-apple-system,sans-serif;color:#222}
        .sh-rail{width:96px;flex-shrink:0;padding:16px 0 16px 16px}
        .sh-pill{background:#fff;border-radius:22px;box-shadow:0 2px 14px rgba(0,0,0,.08);padding:14px 6px;position:sticky;top:16px;display:flex;flex-direction:column;align-items:center;gap:6px}
        .sh-logo{width:64px;height:64px;border-radius:50%;background:#fff;box-shadow:0 1px 8px rgba(0,0,0,.12);display:flex;align-items:center;justify-content:center;margin-bottom:8px;text-align:center;font-size:10px;font-weight:900;color:#1B5E20;line-height:1.1;padding:6px}
        .sh-sec{width:100%;border:none;background:none;padding:10px 2px;border-radius:14px;cursor:pointer;text-align:center;color:#555}
        .sh-sec .ic{display:flex;justify-content:center}
        .sh-sec .tx{font-size:11px;display:block;margin-top:3px}
        .sh-sec:hover{background:#f6f4ef}
        .sh-sec.on{background:#fdf3d9;color:#222;font-weight:800}
        .sh-col{flex:1;min-width:0;display:flex;flex-direction:column}
        .sh-bar{display:flex;align-items:center;gap:18px;padding:18px 28px 6px;flex-wrap:wrap}
        .sh-name{font-size:18px;font-weight:800;margin-right:6px}
        .sh-tabs{display:flex;gap:6px;flex-wrap:wrap}
        .sh-tab{border:none;background:none;padding:8px 16px;border-radius:999px;font-size:15px;color:#333;cursor:pointer;font-family:inherit}
        .sh-tab:hover{background:#f0ede6}
        .sh-tab.on{background:${AMARILLO};font-weight:800;color:#222}
        .sh-tab[disabled]{opacity:.4;cursor:not-allowed}
        .sh-user{margin-left:auto;position:relative}
        .sh-ubtn{display:flex;align-items:center;gap:10px;border:none;background:none;cursor:pointer;font-size:15px;color:#222;font-family:inherit}
        .sh-av{width:38px;height:38px;border-radius:50%;background:#e8c9d4;display:flex;align-items:center;justify-content:center;font-size:13px;color:#444}
        .sh-drop{position:absolute;right:0;top:46px;background:#fff;border-radius:14px;box-shadow:0 8px 30px rgba(0,0,0,.15);padding:12px;min-width:230px;z-index:20}
        .sh-main input:not([type=checkbox]):not([type=radio]),.sh-main select,.sh-main textarea{border:1px solid #cfcfcf !important;border-radius:10px !important;background:#fff;font-family:inherit}
        .sh-main input:focus,.sh-main select:focus,.sh-main textarea:focus{border-color:#12A66A !important;box-shadow:0 0 0 2px rgba(18,166,106,.15)}
        .sh-main button[style*="rgb(27, 94, 32)"][style*="background"]{background:#12A66A !important;border-color:#12A66A !important}
        .sh-main h2[style*="rgb(27, 94, 32)"],.sh-main h3[style*="rgb(27, 94, 32)"]{color:#222 !important}
        .sh-main p[style*="rgb(230, 81, 0)"]{color:#777 !important}
        .sh-main{padding:14px 28px 40px;max-width:1180px;width:100%;box-sizing:border-box}
        @media (max-width:760px){
          .sh-root{flex-direction:column}
          .sh-rail{width:auto;padding:10px 10px 0}
          .sh-pill{flex-direction:row;justify-content:space-around;padding:6px;position:static}
          .sh-logo{display:none}
          .sh-sec{padding:6px 4px}
          .sh-sec .ic svg{width:22px;height:22px}
          .sh-bar{padding:12px 14px 4px;gap:8px}
          .sh-main{padding:10px 14px 40px}
          .sh-tab{padding:6px 12px;font-size:14px}
        }
      `}</style>

      <aside className="sh-rail">
        <div className="sh-pill">
          <div className="sh-logo">El Portal<br />Tocancipá</div>
          {secciones.map(s => (
            <button key={s.key} className={"sh-sec" + (activa.key === s.key ? " on" : "")} onClick={() => onNav(s.tabs.find(t => !t.deshabilitado)?.key || s.tabs[0].key)}>
              <span className="ic"><Icono n={s.icono} /></span><span className="tx">{s.etiqueta}</span>
            </button>
          ))}
        </div>
      </aside>

      <div className="sh-col">
        <div className="sh-bar">
          <span className="sh-name">Agrupación El Portal</span>
          {activa.tabs.length > 1 && (
            <div className="sh-tabs">
              {activa.tabs.map(t => (
                <button key={t.key} className={"sh-tab" + (vista === t.key ? " on" : "")} disabled={t.deshabilitado} title={t.nota} onClick={() => onNav(t.key)}>{t.etiqueta}</button>
              ))}
            </div>
          )}
          <div className="sh-user">
            <button className="sh-ubtn" onClick={() => setMenu(!menu)}>
              <span className="sh-av">{iniciales}</span>{nombre.split(" ")[0]} {nombre.split(" ")[1] ? nombre.split(" ")[1] : ""}
            </button>
            {menu && (
              <div className="sh-drop">
                <div style={{ fontSize: 13, fontWeight: 800 }}>{nombre}</div>
                <div style={{ fontSize: 12, color: "#777", margin: "2px 0 10px" }}>{[roles.join(" · "), unidades.length ? "Unidad " + unidades.join(", ") : ""].filter(Boolean).join(" · ")}</div>
                <button onClick={onSalir} style={{ width: "100%", background: "#fdf3d9", border: "none", borderRadius: 10, padding: "9px", fontWeight: 800, cursor: "pointer", color: "#222" }}>Cerrar sesión</button>
              </div>
            )}
          </div>
        </div>
        <main className="sh-main">{children}</main>
      </div>
    </div>
  );
}
