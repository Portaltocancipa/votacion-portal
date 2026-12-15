"use client";
import { useCallback, useEffect, useState } from "react";
import { CATEGORIAS_ANUNCIO, CATEGORIA_CONSEJO_ANUNCIO, Yo, botonPrimario, botonSecundario, campo, etiqueta, fecha, iniciales, tarjeta } from "./ui";

type Tipo = "comunicado" | "evento" | "documento";
interface Item { id: string; titulo: string; cuerpo: string | null; url: string | null; lugar: string | null; fecha_evento: string | null; autor_nombre: string | null; creado_en: string; categoria: string | null; adjuntos: { nombre: string; url: string; tipo: string }[] }

const TEXTOS: Record<Tipo, { sub: string; nuevo: string; vacio: string }> = {
  comunicado: { sub: "Noticias y comunicados de la administración y del consejo.", nuevo: "Nuevo artículo", vacio: "Aún no hay anuncios." },
  evento: { sub: "Asambleas, reuniones y actividades de la copropiedad.", nuevo: "Nuevo evento", vacio: "No hay eventos programados." },
  documento: { sub: "Manual de convivencia, actas, circulares y formatos.", nuevo: "Nuevo documento", vacio: "Aún no hay documentos." },
};

export default function ContenidoModulo({ tipo, yo }: { tipo: Tipo; yo: Yo | null }) {
  const T = TEXTOS[tipo];
  const [items, setItems] = useState<Item[]>([]);
  const [puede, setPuede] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [abierto, setAbierto] = useState(false);
  const [cat, setCat] = useState<string>("");
  const [q, setQ] = useState("");
  const [f, setF] = useState({ titulo: "", cuerpo: "", url: "", lugar: "", fecha_evento: "", categoria: CATEGORIA_CONSEJO_ANUNCIO });
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [adjuntos, setAdjuntos] = useState<{ nombre: string; url: string; tipo: string }[]>([]);
  const [subiendo, setSubiendo] = useState(false);
  const categoriasPermitidas = yo?.admin ? CATEGORIAS_ANUNCIO : [CATEGORIA_CONSEJO_ANUNCIO];

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const d = await (await fetch("/api/contenidos?tipo=" + tipo)).json();
      if (d.items) { setItems(d.items); setPuede(!!d.puedePublicar); }
    } catch { /* silencioso */ }
    setCargando(false);
  }, [tipo]);
  useEffect(() => { cargar(); }, [cargar]);
  useEffect(() => { setF(x => ({ ...x, categoria: yo?.admin ? "Noticias y anuncios" : CATEGORIA_CONSEJO_ANUNCIO })); }, [yo?.admin]);

  const guardar = async () => {
    setError(""); setOcupado(true);
    try {
      const r = await fetch("/api/contenidos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo, ...f, adjuntos }) });
      const d = await r.json();
      if (!r.ok) setError(d.error || "No se pudo guardar");
      else { setAbierto(false); setAdjuntos([]); setF({ ...f, titulo: "", cuerpo: "", url: "", lugar: "", fecha_evento: "" }); cargar(); }
    } catch { setError("Error de conexión"); }
    setOcupado(false);
  };
  const subir = async (archivos: FileList | null) => {
    if (!archivos?.length) return;
    setError(""); setSubiendo(true);
    for (const a of Array.from(archivos)) {
      if (adjuntos.length >= 5) { setError("Máximo 5 adjuntos"); break; }
      const fd = new FormData(); fd.append("archivo", a);
      try {
        const r = await fetch("/api/contenidos/adjunto", { method: "POST", body: fd });
        const d = await r.json();
        if (!r.ok) setError(d.error || "No se pudo subir el archivo");
        else setAdjuntos(prev => [...prev, d.adjunto]);
      } catch { setError("Error de conexión al subir el archivo"); }
    }
    setSubiendo(false);
  };
  const quitar = async (id: string) => {
    if (!confirm("¿Quitar esta publicación?")) return;
    await fetch("/api/contenidos/" + id, { method: "DELETE" });
    cargar();
  };

  const visibles = items.filter(i => (!cat || i.categoria === cat) && (!q.trim() || (i.titulo + " " + (i.cuerpo || "")).toLowerCase().includes(q.trim().toLowerCase())));

  if (abierto) {
    return (
      <div style={{ maxWidth: 820 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <h2 style={{ fontSize: 20, fontWeight: 800, margin: 0 }}>{T.nuevo}</h2>
          <div style={{ display: "flex", gap: 8 }}>
            <button style={botonSecundario} onClick={() => { setAbierto(false); setError(""); }}>Cancelar</button>
            <button style={{ ...botonPrimario, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={guardar}>Guardar</button>
          </div>
        </div>
        <div style={{ ...tarjeta, display: "flex", flexDirection: "column", gap: 14 }}>
          {tipo === "comunicado" && (
            <div><label style={etiqueta}>Categoría</label>
              <select style={campo} value={f.categoria} onChange={e => setF({ ...f, categoria: e.target.value })} disabled={!yo?.admin}>
                {categoriasPermitidas.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
          )}
          <div><label style={etiqueta}>Título</label><input style={campo} maxLength={200} value={f.titulo} onChange={e => setF({ ...f, titulo: e.target.value })} /></div>
          {tipo === "evento" && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div><label style={etiqueta}>Fecha y hora</label><input type="datetime-local" style={campo} value={f.fecha_evento} onChange={e => setF({ ...f, fecha_evento: e.target.value })} /></div>
              <div><label style={etiqueta}>Lugar</label><input style={campo} maxLength={200} value={f.lugar} onChange={e => setF({ ...f, lugar: e.target.value })} /></div>
            </div>
          )}
          {tipo === "documento" && <div><label style={etiqueta}>Enlace del documento (Drive u otro, con permiso de ver)</label><input style={campo} placeholder="https://..." value={f.url} onChange={e => setF({ ...f, url: e.target.value })} /></div>}
          <div><label style={etiqueta}>{tipo === "documento" ? "Descripción (opcional)" : "Contenido"}</label><textarea style={{ ...campo, minHeight: 160, resize: "vertical" }} maxLength={5000} value={f.cuerpo} onChange={e => setF({ ...f, cuerpo: e.target.value })} /></div>
          {tipo !== "documento" && (
            <div>
              <label style={etiqueta}>Adjuntos (PDF, JPG o PNG, hasta 4 MB cada uno)</label>
              <input type="file" multiple accept="application/pdf,image/jpeg,image/png" onChange={e => { subir(e.target.files); e.target.value = ""; }} />
              {subiendo && <p style={{ fontSize: 12, color: "#888", margin: "6px 0 0" }}>Subiendo...</p>}
              {adjuntos.map((a, i) => (
                <div key={a.url} style={{ fontSize: 13, color: "#222", marginTop: 6, display: "flex", gap: 10, alignItems: "center" }}>
                  <span>{a.nombre}</span>
                  <button type="button" onClick={() => setAdjuntos(adjuntos.filter((_, j) => j !== i))} style={{ background: "none", border: "none", color: "#b91c1c", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Quitar</button>
                </div>
              ))}
            </div>
          )}
          {tipo === "comunicado" && <div><label style={etiqueta}>Enlace (opcional)</label><input style={campo} placeholder="https://..." value={f.url} onChange={e => setF({ ...f, url: e.target.value })} /></div>}
          {error && <p style={{ color: "#ef4444", fontSize: 13, margin: 0 }}>{error}</p>}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
        <input style={{ ...campo, maxWidth: 300, borderRadius: 12 }} placeholder="Buscar..." value={q} onChange={e => setQ(e.target.value)} />
        {puede && <button style={botonPrimario} onClick={() => setAbierto(true)}>{T.nuevo}</button>}
      </div>

      {tipo === "comunicado" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12, marginBottom: 18 }}>
          {CATEGORIAS_ANUNCIO.map(c => (
            <button key={c} onClick={() => setCat(cat === c ? "" : c)}
              style={{ height: 84, borderRadius: 16, border: cat === c ? "2px solid #F4B63F" : "2px solid transparent", cursor: "pointer", fontSize: 15, fontWeight: 800, color: "#222", textAlign: "center", padding: 10,
                background: cat === c ? "linear-gradient(135deg,#fde9b8,#f6d98a)" : "linear-gradient(135deg,#f1efe9,#e2ded4)", boxShadow: "0 2px 10px rgba(0,0,0,.08)" }}>
              {c}
            </button>
          ))}
        </div>
      )}

      {cargando && <p style={{ fontSize: 13, color: "#888" }}>Cargando...</p>}
      {!cargando && visibles.length === 0 && <div style={{ ...tarjeta, textAlign: "center", color: "#666", fontSize: 14 }}>{T.vacio}</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        {visibles.map(it => (
          <div key={it.id} style={{ ...tarjeta, padding: "20px 24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
              <div style={{ fontSize: 12, color: "#777" }}>{tipo === "evento" && it.fecha_evento ? fecha(it.fecha_evento, true) + (it.lugar ? ` · ${it.lugar}` : "") : it.categoria || (tipo === "documento" ? "Documento" : "")}</div>
              {puede && <button onClick={() => quitar(it.id)} style={{ background: "none", border: "none", color: "#b91c1c", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Quitar</button>}
            </div>
            <div style={{ fontSize: 19, fontWeight: 800, color: "#222", margin: "2px 0 8px" }}>{it.titulo}</div>
            {it.cuerpo && <p style={{ fontSize: 15, color: "#333", whiteSpace: "pre-wrap", margin: "0 0 12px", lineHeight: 1.6 }}>{it.cuerpo}</p>}
            {(it.adjuntos || []).filter(a => a.tipo.startsWith("image/")).map(a => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={a.url} src={a.url} alt={a.nombre} style={{ maxWidth: "100%", borderRadius: 12, margin: "4px 0 12px", display: "block" }} />
            ))}
            {(it.adjuntos || []).filter(a => !a.tipo.startsWith("image/")).map(a => (
              <div key={a.url} style={{ margin: "0 0 8px" }}><a href={a.url} target="_blank" rel="noopener noreferrer" style={{ color: "#0a8bd6", fontWeight: 800, fontSize: 14 }}>{a.nombre}</a></div>
            ))}
            {it.url && <a href={it.url} target="_blank" rel="noopener noreferrer" style={{ color: "#0a8bd6", fontWeight: 800, fontSize: 14 }}>{tipo === "documento" ? "Abrir documento" : "Ver enlace"}</a>}
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14 }}>
              <span style={{ width: 32, height: 32, borderRadius: "50%", background: "#cfe8d4", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "#355" }}>{iniciales(it.autor_nombre)}</span>
              <span style={{ fontSize: 13, color: "#555" }}>{it.autor_nombre || "Administración"} · {fecha(it.creado_en)}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
