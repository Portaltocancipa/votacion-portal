"use client";
import { useEffect, useMemo, useState } from "react";
import { campo, tarjeta, unidadTexto } from "./ui";

interface Persona { nombre: string; telefono?: string | null; correo?: string | null; principal?: boolean }
interface Unidad { unidad: string; propietarios: Persona[]; residentes: Persona[]; vehiculos: { parqueadero: string | null; placa: string | null; tipo: string | null }[]; mascotas: number; bicicletas: number }

export default function DirectorioModulo() {
  const [unidades, setUnidades] = useState<Unidad[]>([]);
  const [cargando, setCargando] = useState(true);
  const [q, setQ] = useState("");
  const [abierta, setAbierta] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/directorio").then(r => r.json()).then(d => { if (d.unidades) setUnidades(d.unidades); else setError(d.error || "No se pudo cargar"); }).catch(() => setError("Error de conexión")).finally(() => setCargando(false));
  }, []);

  const filtradas = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return unidades;
    return unidades.filter(u => u.unidad.includes(t) || [...u.propietarios, ...u.residentes].some(p => p.nombre.toLowerCase().includes(t)) || u.vehiculos.some(v => (v.placa || "").toLowerCase().includes(t)));
  }, [q, unidades]);

  const Lista = ({ titulo, items }: { titulo: string; items: Persona[] }) => (
    <div style={{ marginBottom: 10 }}>
      <p style={{ fontSize: 12, fontWeight: 800, color: "#777", margin: "0 0 4px" }}>{titulo} ({items.length})</p>
      {items.length === 0 && <p style={{ fontSize: 13, color: "#999", margin: 0 }}>Sin registros</p>}
      {items.map((p, i) => (
        <p key={i} style={{ fontSize: 13, color: "#222", margin: "0 0 3px" }}>
          {p.nombre}{p.principal ? " (contacto principal)" : ""}{p.telefono ? ` · ${p.telefono}` : ""}{p.correo ? ` · ${p.correo}` : ""}
        </p>
      ))}
    </div>
  );

  return (
    <div>
      <input style={{ ...campo, maxWidth: 320, borderRadius: 12, marginBottom: 14 }} placeholder="Buscar por unidad, nombre o placa" value={q} onChange={e => setQ(e.target.value)} />
      {error && <p style={{ color: "#ef4444", fontSize: 13 }}>{error}</p>}
      <div style={{ ...tarjeta, padding: 0, overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: "left" }}>
              {["Unidad", "Propietarios", "Residentes", "Vehículos", "Mascotas", "Bicicletas"].map(h => <th key={h} style={{ padding: "16px 14px", fontWeight: 800, textAlign: "left" }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {cargando && <tr><td colSpan={6} style={{ padding: 18, color: "#888" }}>Cargando...</td></tr>}
            {filtradas.map(u => (
              <>
                <tr key={u.unidad} onClick={() => setAbierta(abierta === u.unidad ? null : u.unidad)} style={{ borderTop: "1px solid #eee", cursor: "pointer" }}>
                  <td style={{ padding: "13px 14px", color: "#0a8bd6", fontWeight: 700, whiteSpace: "nowrap" }}>{unidadTexto(u.unidad)}</td>
                  <td style={{ padding: "13px 14px" }}>{u.propietarios.length}</td>
                  <td style={{ padding: "13px 14px" }}>{u.residentes.length}</td>
                  <td style={{ padding: "13px 14px" }}>{u.vehiculos.length}</td>
                  <td style={{ padding: "13px 14px" }}>{u.mascotas}</td>
                  <td style={{ padding: "13px 14px" }}>{u.bicicletas}</td>
                </tr>
                {abierta === u.unidad && (
                  <tr key={u.unidad + "d"} style={{ background: "#faf9f7" }}>
                    <td colSpan={6} style={{ padding: "14px 18px" }}>
                      <Lista titulo="Propietarios" items={u.propietarios} />
                      <Lista titulo="Residentes" items={u.residentes} />
                      <p style={{ fontSize: 12, fontWeight: 800, color: "#777", margin: "0 0 4px" }}>Vehículos ({u.vehiculos.length})</p>
                      {u.vehiculos.map((v, i) => <p key={i} style={{ fontSize: 13, color: "#222", margin: "0 0 3px" }}>{v.placa || "Sin placa"} · {v.tipo || ""}{v.parqueadero ? ` · Parqueadero ${v.parqueadero}` : ""}</p>)}
                    </td>
                  </tr>
                )}
              </>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
