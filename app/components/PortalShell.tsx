"use client";
import { ReactNode } from "react";
import { NARANJA, ROL_TEXTO, VERDE, Yo } from "./ui";

export interface ItemNav { key: string; etiqueta: string; icono: string; deshabilitado?: boolean; nota?: string }

export default function PortalShell(props: {
  yo: Yo | null; nombre: string; vista: string; items: ItemNav[]; onNav: (k: string) => void; onSalir: () => void; children: ReactNode;
}) {
  const { yo, nombre, vista, items, onNav, onSalir, children } = props;
  const roles = (yo?.roles || []).filter(r => r !== "propietario" && r !== "residente");
  const base = (yo?.roles || []).filter(r => r === "propietario" || r === "residente");
  const etiquetas = [...roles, ...base].map(r => ROL_TEXTO[r] || r);
  const unidades = Array.from(new Set((yo?.unidades || []).map(u => u.codigo)));
  return (
    <div className="sh-root">
      <style>{`
        .sh-root{min-height:100vh;background:#f3f6f3;display:flex;flex-direction:column;font-family:system-ui,sans-serif}
        .sh-top{background:${VERDE};color:#fff;padding:12px 20px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:4px solid ${NARANJA}}
        .sh-body{display:flex;flex:1;min-height:0}
        .sh-side{width:236px;background:#fff;border-right:1px solid #e5e7eb;padding:14px 10px;flex-shrink:0}
        .sh-item{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:none;background:none;padding:11px 12px;border-radius:10px;font-size:14px;font-weight:600;color:#222;cursor:pointer;margin-bottom:2px}
        .sh-item:hover{background:#f1f8e9}
        .sh-item.on{background:#E8F5E9;color:${VERDE};font-weight:800}
        .sh-item[disabled]{opacity:.45;cursor:not-allowed}
        .sh-main{flex:1;min-width:0;padding:24px;max-width:1040px;width:100%;margin:0 auto}
        .sh-sep{font-size:11px;font-weight:800;color:#888;text-transform:uppercase;letter-spacing:.08em;margin:14px 12px 6px}
        @media (max-width:860px){
          .sh-body{flex-direction:column}
          .sh-side{width:auto;border-right:none;border-bottom:1px solid #e5e7eb;display:flex;overflow-x:auto;padding:8px;gap:4px}
          .sh-item{width:auto;white-space:nowrap;margin:0}
          .sh-sep{display:none}
          .sh-main{padding:16px}
        }
      `}</style>
      <header className="sh-top">
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, opacity: .75, letterSpacing: ".12em", textTransform: "uppercase" }}>Agrupación El Portal · Tocancipá</div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>Portal de la copropiedad</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ textAlign: "right", lineHeight: 1.25 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>{nombre}</div>
            <div style={{ fontSize: 11, opacity: .8 }}>{[etiquetas.join(" · "), unidades.length ? "Unidad " + unidades.join(", ") : ""].filter(Boolean).join(" · ")}</div>
          </div>
          <button onClick={onSalir} style={{ background: "#fff", color: NARANJA, border: "none", borderRadius: 8, padding: "8px 14px", fontSize: 13, fontWeight: 800, cursor: "pointer" }}>Salir</button>
        </div>
      </header>
      <div className="sh-body">
        <nav className="sh-side">
          {items.map((it, i) => (
            <div key={it.key} style={{ display: "contents" }}>
              {it.key === "usuarios" && <div className="sh-sep">Administración</div>}
              <button className={"sh-item" + (vista === it.key ? " on" : "")} disabled={it.deshabilitado} title={it.nota} onClick={() => onNav(it.key)}>
                <span style={{ fontSize: 17, width: 22, textAlign: "center" }}>{it.icono}</span>{it.etiqueta}
              </button>
              {i === -1 && null}
            </div>
          ))}
        </nav>
        <main className="sh-main">{children}</main>
      </div>
    </div>
  );
}
