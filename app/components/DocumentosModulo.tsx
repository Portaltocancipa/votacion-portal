"use client";
import { useEffect, useMemo, useState } from "react";
import { campo, fecha, tarjeta } from "./ui";

interface Archivo { id: string; nombre: string; tipo: string; url: string; modificado: string; tamano?: number }
interface Carpeta { id: string; nombre: string; carpetas: Carpeta[]; archivos: Archivo[] }

function tipoTexto(t: string): string {
  if (t.includes("pdf")) return "PDF";
  if (t.includes("spreadsheet") || t.includes("excel")) return "Hoja de cálculo";
  if (t.includes("document") || t.includes("word")) return "Documento";
  if (t.includes("presentation") || t.includes("powerpoint")) return "Presentación";
  if (t.startsWith("image/")) return "Imagen";
  if (t.includes("video")) return "Video";
  return "Archivo";
}

export default function DocumentosModulo() {
  const [raiz, setRaiz] = useState<Carpeta | null>(null);
  const [ruta, setRuta] = useState<Carpeta[]>([]);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const [q, setQ] = useState("");

  useEffect(() => {
    fetch("/api/documentos").then(r => r.json()).then(d => {
      if (d.arbol) { setRaiz(d.arbol); setRuta([d.arbol]); } else setError(d.error || "No se pudo cargar");
    }).catch(() => setError("Error de conexión")).finally(() => setCargando(false));
  }, []);

  const actual = ruta[ruta.length - 1];

  // Busqueda en todo el arbol
  const todos = useMemo(() => {
    const out: (Archivo & { carpeta: string })[] = [];
    const rec = (c: Carpeta) => { c.archivos.forEach(a => out.push({ ...a, carpeta: c.nombre })); c.carpetas.forEach(rec); };
    if (raiz) rec(raiz);
    return out;
  }, [raiz]);
  const resultados = q.trim() ? todos.filter(a => a.nombre.toLowerCase().includes(q.trim().toLowerCase())) : null;

  return (
    <div>
      <input style={{ ...campo, maxWidth: 320, borderRadius: 12, marginBottom: 14 }} placeholder="Buscar documentos..." value={q} onChange={e => setQ(e.target.value)} />
      {cargando && <p style={{ fontSize: 13, color: "#888" }}>Cargando documentos...</p>}
      {error && <div style={{ ...tarjeta, color: "#b91c1c", fontSize: 14 }}>{error}</div>}

      {actual && !resultados && (
        <>
          {ruta.length > 1 && (
            <div style={{ fontSize: 14, marginBottom: 12 }}>
              {ruta.map((c, i) => (
                <span key={c.id}>
                  {i > 0 && <span style={{ color: "#999" }}> / </span>}
                  <button onClick={() => setRuta(ruta.slice(0, i + 1))} style={{ background: "none", border: "none", padding: 0, cursor: i < ruta.length - 1 ? "pointer" : "default", color: i < ruta.length - 1 ? "#0a8bd6" : "#222", fontWeight: 700, fontSize: 14 }}>
                    {i === 0 ? "Documentos" : c.nombre}
                  </button>
                </span>
              ))}
            </div>
          )}
          {actual.carpetas.length > 0 && (
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 12, marginBottom: 18 }}>
              {actual.carpetas.map(c => (
                <button key={c.id} onClick={() => setRuta([...ruta, c])}
                  style={{ height: 84, borderRadius: 16, border: "2px solid transparent", cursor: "pointer", fontSize: 15, fontWeight: 800, color: "#222", textAlign: "center", padding: 10, background: "linear-gradient(135deg,#f1efe9,#e2ded4)", boxShadow: "0 2px 10px rgba(0,0,0,.08)" }}>
                  {c.nombre.replace(/^\d+\s+/, "")}
                  <span style={{ display: "block", fontSize: 11, fontWeight: 600, color: "#666", marginTop: 4 }}>{c.archivos.length + c.carpetas.length} elemento(s)</span>
                </button>
              ))}
            </div>
          )}
          <Tabla archivos={actual.archivos} vacio="Esta carpeta no tiene archivos." />
        </>
      )}
      {resultados && <Tabla archivos={resultados} vacio="No hay documentos con ese nombre." conCarpeta />}
    </div>
  );
}

function Tabla({ archivos, vacio, conCarpeta }: { archivos: (Archivo & { carpeta?: string })[]; vacio: string; conCarpeta?: boolean }) {
  return (
    <div style={{ ...tarjeta, padding: 0, overflowX: "auto" }}>
      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
        <thead>
          <tr style={{ textAlign: "left" }}>
            {["Nombre", conCarpeta ? "Carpeta" : "Tipo", "Actualizado"].map(h => <th key={h} style={{ padding: "16px 14px", fontWeight: 800, textAlign: "left" }}>{h}</th>)}
          </tr>
        </thead>
        <tbody>
          {archivos.length === 0 && <tr><td colSpan={3} style={{ padding: 18, color: "#888" }}>{vacio}</td></tr>}
          {archivos.map(a => (
            <tr key={a.id} style={{ borderTop: "1px solid #eee" }}>
              <td style={{ padding: "13px 14px" }}><a href={a.url} target="_blank" rel="noopener noreferrer" style={{ color: "#0a8bd6", fontWeight: 700 }}>{a.nombre}</a></td>
              <td style={{ padding: "13px 14px", color: "#222" }}>{conCarpeta ? (a as { carpeta?: string }).carpeta : tipoTexto(a.tipo)}</td>
              <td style={{ padding: "13px 14px", color: "#666", whiteSpace: "nowrap" }}>{fecha(a.modificado)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
