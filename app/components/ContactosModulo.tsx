"use client";
import { useEffect, useMemo, useState } from "react";
import { botonPrimario, campo, iniciales, tarjeta, unidadTexto } from "./ui";

interface Contacto { id: string; unidad: string; nombre: string; email: string | null; telefono: string | null; tipo: string; principal: boolean; activo: boolean }

export default function ContactosModulo(props: { onNuevo: (tipo: "propietarios" | "residentes") => void }) {
  const [filas, setFilas] = useState<Contacto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [q, setQ] = useState("");
  const [elige, setElige] = useState(false);

  useEffect(() => {
    fetch("/api/unidad/contactos").then(r => r.json()).then(d => { if (d.contactos) setFilas(d.contactos); }).catch(() => {}).finally(() => setCargando(false));
  }, []);

  const visibles = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? filas.filter(f => f.nombre.toLowerCase().includes(t) || (f.email || "").toLowerCase().includes(t)) : filas;
  }, [q, filas]);
  const unidades = Array.from(new Set(filas.map(f => f.unidad)));

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <input style={{ ...campo, maxWidth: 300, borderRadius: 12 }} placeholder="Buscar..." value={q} onChange={e => setQ(e.target.value)} />
        <div style={{ position: "relative" }}>
          <button style={botonPrimario} onClick={() => setElige(!elige)}>Nuevo contacto</button>
          {elige && (
            <div style={{ position: "absolute", right: 0, top: 46, background: "#fff", borderRadius: 14, boxShadow: "0 8px 30px rgba(0,0,0,.15)", padding: 8, minWidth: 200, zIndex: 10 }}>
              {(["propietarios", "residentes"] as const).map(t => (
                <button key={t} onClick={() => props.onNuevo(t)} style={{ display: "block", width: "100%", textAlign: "left", border: "none", background: "none", padding: "10px 12px", borderRadius: 10, cursor: "pointer", fontSize: 14, color: "#222" }}>
                  {t === "propietarios" ? "Propietario" : "Residente"}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      <div style={{ ...tarjeta, padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: "left" }}>
              {["", "Nombre", "Unidad", "Tipo", "Principal", "Estado"].map((h, i) => <th key={i} style={{ padding: "16px 14px", fontWeight: 800, textAlign: "left" }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {cargando && <tr><td colSpan={6} style={{ padding: 18, color: "#888" }}>Cargando...</td></tr>}
            {!cargando && visibles.length === 0 && <tr><td colSpan={6} style={{ padding: 18, color: "#888" }}>No hay contactos en tu unidad.</td></tr>}
            {visibles.map(f => (
              <tr key={f.id} style={{ borderTop: "1px solid #eee" }}>
                <td style={{ padding: "12px 6px 12px 14px", width: 44 }}>
                  <span style={{ width: 34, height: 34, borderRadius: "50%", background: "#e8c9d4", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "#444" }}>{iniciales(f.nombre)}</span>
                </td>
                <td style={{ padding: "12px 14px" }}>
                  <div style={{ color: "#0a8bd6", fontWeight: 700 }}>{f.nombre}</div>
                  <div style={{ fontSize: 12, color: "#666" }}>{f.email || "Sin correo registrado"}{f.telefono ? ` · ${f.telefono}` : ""}</div>
                </td>
                <td style={{ padding: "12px 14px", color: "#222" }}>{unidades.length > 1 ? unidadTexto(f.unidad) : f.unidad}</td>
                <td style={{ padding: "12px 14px", color: "#222" }}>{f.tipo}</td>
                <td style={{ padding: "12px 14px", color: "#222" }}>{f.principal ? "Sí" : ""}</td>
                <td style={{ padding: "12px 14px" }}>
                  <span style={{ fontSize: 11, fontWeight: 800, padding: "3px 10px", borderRadius: 6, background: f.activo ? "#3FB37F" : "#bbb", color: "#fff" }}>{f.activo ? "Activo" : "Inactivo"}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
