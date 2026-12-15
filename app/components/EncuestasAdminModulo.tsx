"use client";
import { useCallback, useEffect, useState } from "react";
import { botonPrimario, botonSecundario, campo, etiqueta, fecha, tarjeta } from "./ui";

interface Res {
  id: string; pregunta: string; tipo: string; activa: boolean; creada: string;
  opciones: { opcion: string; votos: number; porcentaje: number }[];
  personasHanVotado: number; unidadesVotaron: number; totalUnidades: number; faltan: number;
  detalle: { nombre: string; unidades: string; opciones: string[]; cantidad: number; fecha: string }[];
}

export default function EncuestasAdminModulo() {
  const [lista, setLista] = useState<Res[]>([]);
  const [cargando, setCargando] = useState(true);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [nueva, setNueva] = useState(false);
  const [f, setF] = useState({ pregunta: "", tipo: "unica", activa: true, opciones: ["", ""] });
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const d = await (await fetch("/api/votaciones")).json();
      if (d.encuestas) setLista(d.encuestas); else setError(d.error || "No se pudo cargar");
    } catch { setError("Error de conexión"); }
    setCargando(false);
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const llamar = async (url: string, metodo: string, cuerpo?: unknown) => {
    setError(""); setOcupado(true);
    try {
      const r = await fetch(url, { method: metodo, headers: { "Content-Type": "application/json" }, body: cuerpo ? JSON.stringify(cuerpo) : undefined });
      const d = await r.json();
      if (!r.ok) { setError(d.error || "No se pudo completar"); setOcupado(false); return false; }
    } catch { setError("Error de conexión"); setOcupado(false); return false; }
    setOcupado(false); await cargar(); return true;
  };

  const crear = async () => {
    const opciones = f.opciones.map(o => o.trim()).filter(Boolean);
    if (!f.pregunta.trim()) return setError("Escribe la pregunta");
    if (opciones.length < 2) return setError("Se necesitan al menos 2 opciones");
    if (await llamar("/api/votaciones", "POST", { pregunta: f.pregunta, tipo: f.tipo, activa: f.activa, opciones })) {
      setNueva(false); setF({ pregunta: "", tipo: "unica", activa: true, opciones: ["", ""] });
    }
  };

  if (nueva) {
    return (
      <div style={{ maxWidth: 760 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>Nueva encuesta</h2>
          <div style={{ display: "flex", gap: 8 }}>
            <button style={botonSecundario} onClick={() => { setNueva(false); setError(""); }}>Cancelar</button>
            <button style={{ ...botonPrimario, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={crear}>Guardar</button>
          </div>
        </div>
        <div style={{ ...tarjeta, display: "flex", flexDirection: "column", gap: 14 }}>
          <div><label style={etiqueta}>Pregunta</label><textarea style={{ ...campo, minHeight: 80, resize: "vertical" }} value={f.pregunta} onChange={e => setF({ ...f, pregunta: e.target.value })} /></div>
          <div><label style={etiqueta}>Tipo de respuesta</label>
            <select style={campo} value={f.tipo} onChange={e => setF({ ...f, tipo: e.target.value })}><option value="unica">Una sola opción</option><option value="multiple">Varias opciones</option></select>
          </div>
          <div>
            <label style={etiqueta}>Opciones</label>
            {f.opciones.map((o, i) => (
              <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                <input style={campo} value={o} placeholder={`Opción ${i + 1}`} onChange={e => setF({ ...f, opciones: f.opciones.map((x, j) => j === i ? e.target.value : x) })} />
                {f.opciones.length > 2 && <button style={{ ...botonSecundario, color: "#b91c1c", borderColor: "#b91c1c" }} onClick={() => setF({ ...f, opciones: f.opciones.filter((_, j) => j !== i) })}>Quitar</button>}
              </div>
            ))}
            <button style={botonSecundario} onClick={() => setF({ ...f, opciones: [...f.opciones, ""] })}>Agregar opción</button>
          </div>
          <label style={{ fontSize: 14, display: "flex", gap: 8, alignItems: "center" }}><input type="checkbox" checked={f.activa} onChange={e => setF({ ...f, activa: e.target.checked })} /> Publicar activa (los propietarios podrán votar)</label>
          {error && <p style={{ color: "#ef4444", fontSize: 13, margin: 0 }}>{error}</p>}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <p style={{ fontSize: 13, color: "#666", margin: 0 }}>Crea encuestas, actívalas o inactívalas, revisa los resultados y descárgalos en Excel.</p>
        <div style={{ display: "flex", gap: 8 }}>
          {lista.length > 0 && <a href="/api/votaciones/descargar" style={{ ...botonSecundario, textDecoration: "none", display: "inline-block" }}>Descargar todo</a>}
          <button style={botonPrimario} onClick={() => setNueva(true)}>Nueva encuesta</button>
        </div>
      </div>
      {error && <p style={{ color: "#ef4444", fontSize: 13 }}>{error}</p>}
      {cargando && <p style={{ fontSize: 13, color: "#888" }}>Cargando...</p>}
      {!cargando && lista.length === 0 && <div style={{ ...tarjeta, textAlign: "center", color: "#666" }}>Aún no hay encuestas.</div>}

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {lista.map(e => (
          <div key={e.id} style={tarjeta}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 12, color: "#777" }}>{e.tipo === "multiple" ? "Varias opciones" : "Una opción"} · creada {fecha(e.creada)}</div>
                <div style={{ fontSize: 17, fontWeight: 800, color: "#222", margin: "2px 0 4px" }}>{e.pregunta}</div>
                <div style={{ fontSize: 13, color: "#555" }}>
                  <b>{e.unidadesVotaron}</b> de {e.totalUnidades} unidades han votado · faltan {e.faltan}
                </div>
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "flex-start", flexWrap: "wrap" }}>
                <span style={{ fontSize: 11, fontWeight: 800, padding: "4px 12px", borderRadius: 6, background: e.activa ? "#3FB37F" : "#bbb", color: "#fff" }}>{e.activa ? "Activa" : "Inactiva"}</span>
                <button style={botonSecundario} disabled={ocupado} onClick={() => llamar("/api/votaciones/" + e.id, "PUT", { activa: !e.activa })}>{e.activa ? "Inactivar" : "Activar"}</button>
                <button style={botonSecundario} onClick={() => setAbierta(abierta === e.id ? null : e.id)}>{abierta === e.id ? "Ocultar resultados" : "Resultados"}</button>
                <a href={"/api/votaciones/descargar?id=" + e.id} style={{ ...botonSecundario, textDecoration: "none", display: "inline-block" }}>Descargar</a>
                <button style={{ ...botonSecundario, color: "#b91c1c", borderColor: "#b91c1c" }} disabled={ocupado}
                  onClick={() => { if (confirm("¿Eliminar esta encuesta y todas sus respuestas? No se puede deshacer.")) llamar("/api/votaciones/" + e.id, "DELETE"); }}>Eliminar</button>
              </div>
            </div>

            {abierta === e.id && (
              <div style={{ marginTop: 16, borderTop: "1px solid #eee", paddingTop: 14 }}>
                {e.opciones.map(o => (
                  <div key={o.opcion} style={{ marginBottom: 10 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "#222", marginBottom: 3 }}><span>{o.opcion}</span><b>{o.votos} · {o.porcentaje}%</b></div>
                    <div style={{ height: 10, background: "#eee", borderRadius: 6 }}><div style={{ width: `${Math.min(100, o.porcentaje)}%`, height: 10, background: "#12A66A", borderRadius: 6 }} /></div>
                  </div>
                ))}
                <p style={{ fontSize: 13, fontWeight: 800, margin: "16px 0 6px" }}>Quién votó ({e.detalle.length})</p>
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                    <thead><tr>{["Votante", "Unidades", "Respuesta", "Fecha"].map(h => <th key={h} style={{ textAlign: "left", padding: "8px 10px", fontWeight: 800 }}>{h}</th>)}</tr></thead>
                    <tbody>
                      {e.detalle.length === 0 && <tr><td colSpan={4} style={{ padding: 10, color: "#888" }}>Aún no hay respuestas.</td></tr>}
                      {e.detalle.map((d, i) => (
                        <tr key={i} style={{ borderTop: "1px solid #eee" }}>
                          <td style={{ padding: "8px 10px" }}>{d.nombre}</td><td style={{ padding: "8px 10px" }}>{d.unidades}</td>
                          <td style={{ padding: "8px 10px" }}>{d.opciones.join(", ")}</td><td style={{ padding: "8px 10px", whiteSpace: "nowrap" }}>{fecha(d.fecha, true)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
