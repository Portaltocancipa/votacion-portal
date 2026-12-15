"use client";
import { useEffect, useMemo, useState } from "react";
import { NARANJA, VERDE, campo, tarjeta } from "./ui";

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
      <p style={{ fontSize: 11, fontWeight: 800, color: NARANJA, textTransform: "uppercase", letterSpacing: ".08em", margin: "0 0 4px" }}>{titulo} ({items.length})</p>
      {items.length === 0 && <p style={{ fontSize: 13, color: "#999", margin: 0 }}>Sin registros</p>}
      {items.map((p, i) => (
        <p key={i} style={{ fontSize: 13, color: "#111", margin: "0 0 3px" }}>
          {p.nombre}{p.principal ? " ⭐" : ""}{p.telefono ? ` · ${p.telefono}` : ""}{p.correo ? ` · ${p.correo}` : ""}
        </p>
      ))}
    </div>
  );

  return (
    <div style={{ maxWidth: 900 }}>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: VERDE, margin: "0 0 4px" }}>🗂️ Directorio de la copropiedad</h2>
      <p style={{ fontSize: 13, color: "#666", margin: "0 0 14px" }}>Propietarios, residentes y registros por unidad. Datos personales: solo para uso de la administración; cada consulta queda registrada.</p>
      <input style={{ ...campo, marginBottom: 14 }} placeholder="Buscar por unidad, nombre o placa" value={q} onChange={e => setQ(e.target.value)} />
      {cargando && <p style={{ fontSize: 13, color: "#888" }}>Cargando...</p>}
      {error && <p style={{ color: "#ef4444", fontSize: 13 }}>{error}</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: 10 }}>
        {filtradas.map(u => (
          <div key={u.unidad} style={{ ...tarjeta, gridColumn: abierta === u.unidad ? "1 / -1" : undefined, padding: "14px 16px" }}>
            <button onClick={() => setAbierta(abierta === u.unidad ? null : u.unidad)} style={{ background: "none", border: "none", width: "100%", textAlign: "left", cursor: "pointer", padding: 0 }}>
              <span style={{ fontSize: 17, fontWeight: 800, color: VERDE }}>Unidad {u.unidad}</span>
              <span style={{ display: "block", fontSize: 12, color: "#666", marginTop: 2 }}>
                {u.propietarios.length} propietario(s) · {u.residentes.length} residente(s) · {u.vehiculos.length} vehículo(s) · {u.mascotas} mascota(s) · {u.bicicletas} bici(s)
              </span>
            </button>
            {abierta === u.unidad && (
              <div style={{ marginTop: 12, borderTop: "1px solid #eee", paddingTop: 12 }}>
                <Lista titulo="Propietarios" items={u.propietarios} />
                <Lista titulo="Residentes" items={u.residentes} />
                <p style={{ fontSize: 11, fontWeight: 800, color: NARANJA, textTransform: "uppercase", letterSpacing: ".08em", margin: "0 0 4px" }}>Vehículos ({u.vehiculos.length})</p>
                {u.vehiculos.map((v, i) => <p key={i} style={{ fontSize: 13, color: "#111", margin: "0 0 3px" }}>{v.placa || "Sin placa"} · {v.tipo || ""}{v.parqueadero ? ` · Parqueadero ${v.parqueadero}` : ""}</p>)}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
