"use client";
import { useCallback, useEffect, useState } from "react";
import { NARANJA, VERDE, botonPrimario, botonSecundario, campo, etiqueta, fecha, tarjeta } from "./ui";

type Tipo = "comunicado" | "evento" | "documento";
interface Item { id: string; titulo: string; cuerpo: string | null; url: string | null; lugar: string | null; fecha_evento: string | null; autor_nombre: string | null; creado_en: string }

const TEXTOS: Record<Tipo, { titulo: string; sub: string; nuevo: string; vacio: string; icono: string }> = {
  comunicado: { titulo: "Comunicados", sub: "Avisos de la administración y del consejo.", nuevo: "Publicar comunicado", vacio: "Aún no hay comunicados.", icono: "📣" },
  evento: { titulo: "Eventos", sub: "Asambleas, reuniones y actividades de la copropiedad.", nuevo: "Crear evento", vacio: "No hay eventos programados.", icono: "📅" },
  documento: { titulo: "Documentos", sub: "Manual de convivencia, actas, circulares y formatos.", nuevo: "Agregar documento", vacio: "Aún no hay documentos.", icono: "📁" },
};

export default function ContenidoModulo({ tipo }: { tipo: Tipo }) {
  const T = TEXTOS[tipo];
  const [items, setItems] = useState<Item[]>([]);
  const [puede, setPuede] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [abierto, setAbierto] = useState(false);
  const [f, setF] = useState({ titulo: "", cuerpo: "", url: "", lugar: "", fecha_evento: "" });
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const d = await (await fetch("/api/contenidos?tipo=" + tipo)).json();
      if (d.items) { setItems(d.items); setPuede(!!d.puedePublicar); }
    } catch { /* silencioso */ }
    setCargando(false);
  }, [tipo]);
  useEffect(() => { cargar(); }, [cargar]);

  const guardar = async () => {
    setError(""); setOcupado(true);
    try {
      const r = await fetch("/api/contenidos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo, ...f }) });
      const d = await r.json();
      if (!r.ok) setError(d.error || "No se pudo guardar");
      else { setAbierto(false); setF({ titulo: "", cuerpo: "", url: "", lugar: "", fecha_evento: "" }); cargar(); }
    } catch { setError("Error de conexión"); }
    setOcupado(false);
  };
  const quitar = async (id: string) => {
    if (!confirm("¿Quitar esta publicación?")) return;
    await fetch("/api/contenidos/" + id, { method: "DELETE" });
    cargar();
  };

  return (
    <div style={{ maxWidth: 820 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: VERDE, margin: 0 }}>{T.icono} {T.titulo}</h2>
          <p style={{ fontSize: 13, color: "#666", margin: "2px 0 0" }}>{T.sub}</p>
        </div>
        {puede && !abierto && <button style={botonPrimario} onClick={() => setAbierto(true)}>+ {T.nuevo}</button>}
      </div>

      {abierto && (
        <div style={{ ...tarjeta, display: "flex", flexDirection: "column", gap: 12, marginBottom: 16 }}>
          <div><label style={etiqueta}>Título</label><input style={campo} maxLength={200} value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} /></div>
          {tipo === "evento" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div><label style={etiqueta}>Fecha y hora</label><input type="datetime-local" style={campo} value={f.fecha_evento} onChange={e => setF({ ...f, fecha_evento: e.target.value })} /></div>
              <div><label style={etiqueta}>Lugar</label><input style={campo} maxLength={200} value={f.lugar} onChange={e => setF({ ...f, lugar: e.target.value })} /></div>
            </div>
          )}
          {tipo === "documento" && <div><label style={etiqueta}>Enlace del documento (Drive u otro, con permiso de ver)</label><input style={campo} placeholder="https://..." value={f.url} onChange={e => setF({ ...f, url: e.target.value })} /></div>}
          <div><label style={etiqueta}>{tipo === "documento" ? "Descripción (opcional)" : "Detalle"}</label><textarea style={{ ...campo, minHeight: 100, resize: "vertical" }} maxLength={5000} value={f.cuerpo} onChange={e => setF({ ...f, cuerpo: e.target.value })} /></div>
          {tipo === "comunicado" && <div><label style={etiqueta}>Enlace (opcional)</label><input style={campo} placeholder="https://..." value={f.url} onChange={e => setF({ ...f, url: e.target.value })} /></div>}
          {error && <p style={{ color: "#ef4444", fontSize: 13, margin: 0 }}>{error}</p>}
          <div style={{ display: "flex", gap: 10 }}>
            <button style={{ ...botonPrimario, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={guardar}>Publicar</button>
            <button style={botonSecundario} onClick={() => { setAbierto(false); setError(""); }}>Cancelar</button>
          </div>
        </div>
      )}

      {cargando && <p style={{ fontSize: 13, color: "#888" }}>Cargando...</p>}
      {!cargando && items.length === 0 && <div style={{ ...tarjeta, textAlign: "center", color: "#666", fontSize: 14 }}>{T.vacio}</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {items.map(it => (
          <div key={it.id} style={tarjeta}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: "#111" }}>{it.titulo}</div>
              {puede && <button onClick={() => quitar(it.id)} style={{ background: "none", border: "none", color: "#b91c1c", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Quitar</button>}
            </div>
            <div style={{ fontSize: 12, color: "#777", margin: "3px 0 8px" }}>
              {tipo === "evento" && it.fecha_evento ? <b style={{ color: NARANJA }}>{fecha(it.fecha_evento, true)}{it.lugar ? ` · ${it.lugar}` : ""}</b> : <>Publicado {fecha(it.creado_en)}</>}
              {it.autor_nombre ? ` · ${it.autor_nombre}` : ""}
            </div>
            {it.cuerpo && <p style={{ fontSize: 14, color: "#222", whiteSpace: "pre-wrap", margin: "0 0 8px", lineHeight: 1.55 }}>{it.cuerpo}</p>}
            {it.url && <a href={it.url} target="_blank" rel="noopener noreferrer" style={{ color: NARANJA, fontWeight: 800, fontSize: 13 }}>{tipo === "documento" ? "Abrir documento →" : "Ver enlace →"}</a>}
          </div>
        ))}
      </div>
    </div>
  );
}
