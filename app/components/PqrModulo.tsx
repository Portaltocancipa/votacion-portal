"use client";
import { useCallback, useEffect, useState } from "react";
import { ESTADO_COLOR, NARANJA, VERDE, Yo, botonPrimario, botonSecundario, campo, etiqueta, fecha, hace, tarjeta, unidadTexto } from "./ui";

interface Cat { id: number; nombre: string; tipo: "NORMAL" | "OBRA" | "SALIDA" }
interface Pqr { id: string; ticket: string; nombre: string; unidad: string | null; categoria: string; titulo: string; descripcion: string; datos: Record<string, string>; estado: string; creado_en: string; actualizado_en: string; cerrado_en: string | null; resolucion: string | null; email?: string; esMia?: boolean }
interface Com { id: number; nombre: string; rol: string; texto: string; estado_nuevo: string | null; creado_en: string }

const ESTADOS = ["Pendiente", "Procesando", "Resuelto", "Cancelado"];

function Chip({ estado }: { estado: string }) {
  const c = ESTADO_COLOR[estado] || ESTADO_COLOR.Cancelado;
  return <span style={{ fontSize: 11, fontWeight: 800, padding: "3px 10px", borderRadius: 999, background: c.bg, color: c.fg, whiteSpace: "nowrap" }}>{estado}</span>;
}

export default function PqrModulo(props: { yo: Yo | null; abrirId?: string | null }) {
  const { yo } = props;
  const [vista, setVista] = useState<"lista" | "nueva" | "detalle">(props.abrirId ? "detalle" : "lista");
  const [lista, setLista] = useState<Pqr[]>([]);
  const [conteo, setConteo] = useState<Record<string, number>>({});
  const [filtro, setFiltro] = useState("");
  const [soloMias, setSoloMias] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [detalleId, setDetalleId] = useState<string | null>(props.abrirId || null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const qs = new URLSearchParams();
    if (filtro) qs.set("estado", filtro);
    if (soloMias) qs.set("mias", "1");
    try {
      const r = await fetch("/api/pqr?" + qs.toString());
      const d = await r.json();
      if (d.pqr) { setLista(d.pqr); setConteo(d.conteo || {}); }
    } catch { /* silencioso */ }
    setCargando(false);
  }, [filtro, soloMias]);

  useEffect(() => { cargar(); }, [cargar]);

  if (vista === "nueva") return <NuevaPqr yo={yo} onCancelar={() => setVista("lista")} onCreada={(id) => { setDetalleId(id); setVista("detalle"); cargar(); }} />;
  if (vista === "detalle" && detalleId) return <DetallePqr id={detalleId} onVolver={() => { setVista("lista"); cargar(); }} />;

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 22, fontWeight: 800, color: "#222", margin: 0 }}>{yo?.puedeCrearPqr ? "Mis solicitudes (PQR)" : yo?.consejo && !yo?.ver ? "PQR enviados al consejo" : "Bandeja de PQR"}</h2>
          <p style={{ fontSize: 13, color: "#666", margin: "2px 0 0" }}>Peticiones, quejas, reclamos y sugerencias a la administración.</p>
        </div>
        {yo?.puedeCrearPqr && <button style={botonPrimario} onClick={() => setVista("nueva")}>Nuevo PQR</button>}
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14, alignItems: "center" }}>
        {["", ...ESTADOS].map(e => (
          <button key={e || "todas"} onClick={() => setFiltro(e)}
            style={{ border: `2px solid ${filtro === e ? VERDE : "#ddd"}`, background: filtro === e ? "#E8F5E9" : "#fff", color: filtro === e ? VERDE : "#444", borderRadius: 999, padding: "6px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
            {e || "Todas"}{e && conteo[e] !== undefined ? ` (${conteo[e]})` : ""}
          </button>
        ))}
        {yo?.ver && (
          <label style={{ fontSize: 13, color: "#444", display: "flex", gap: 6, alignItems: "center", marginLeft: "auto" }}>
            <input type="checkbox" checked={soloMias} onChange={e => setSoloMias(e.target.checked)} /> Solo las mías
          </label>
        )}
      </div>

      {cargando && <p style={{ fontSize: 13, color: "#888" }}>Cargando...</p>}
      {!cargando && lista.length === 0 && (
        <div style={{ ...tarjeta, textAlign: "center", color: "#666", fontSize: 14 }}>
          {filtro ? "No hay solicitudes con ese estado." : yo?.puedeCrearPqr ? "Aún no hay solicitudes. Pulsa «Nuevo PQR» para crear la primera." : "Aún no hay solicitudes."}
        </div>
      )}
      {lista.length > 0 && (
        <div style={{ ...tarjeta, padding: 0, overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: "left" }}>
                {["#", "Título", "Categoría", yo?.ver ? "Solicitante" : "Unidad", "Estado", "Actualizada"].map(h => <th key={h} style={{ padding: "16px 14px", fontWeight: 800, textAlign: "left" }}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {lista.map(p => (
                <tr key={p.id} onClick={() => { setDetalleId(p.id); setVista("detalle"); }} style={{ borderTop: "1px solid #eee", cursor: "pointer" }}>
                  <td style={{ padding: "14px", color: "#0a8bd6", fontWeight: 700, whiteSpace: "nowrap" }}>{p.ticket}</td>
                  <td style={{ padding: "14px", color: "#0a8bd6", fontWeight: 700 }}>{p.titulo}</td>
                  <td style={{ padding: "14px", color: "#222" }}>{p.categoria}</td>
                  <td style={{ padding: "14px", color: "#222" }}>{yo?.ver ? `${p.nombre}${p.unidad ? " · " + unidadTexto(p.unidad) : ""}` : unidadTexto(p.unidad)}</td>
                  <td style={{ padding: "14px" }}><Chip estado={p.estado} /></td>
                  <td style={{ padding: "14px", color: "#666", whiteSpace: "nowrap" }}>{fecha(p.actualizado_en)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function NuevaPqr(props: { yo: Yo | null; onCancelar: () => void; onCreada: (id: string) => void }) {
  const { yo } = props;
  const [cats, setCats] = useState<Cat[]>([]);
  const [catId, setCatId] = useState("");
  const [titulo, setTitulo] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const unidades = Array.from(new Set((yo?.unidades || []).map(u => u.codigo)));
  const [unidad, setUnidad] = useState(unidades[0] || "");
  const [datos, setDatos] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  useEffect(() => { fetch("/api/pqr/categorias").then(r => r.json()).then(d => Array.isArray(d) && setCats(d)).catch(() => {}); }, []);
  const cat = cats.find(c => String(c.id) === catId);
  const set = (k: string, v: string) => setDatos(prev => ({ ...prev, [k]: v }));

  const enviar = async () => {
    setError("");
    if (!cat) return setError("Elige una categoría");
    if (titulo.trim().length < 3) return setError("Escribe un título");
    if (descripcion.trim().length < 3) return setError("Describe tu solicitud");
    if (cat.tipo === "OBRA" && (!datos.ejecutor || !datos.inicio || !datos.fin)) return setError("Indica quién hace la obra y las fechas de inicio y fin");
    if (cat.tipo === "SALIDA" && (!datos.operacion || !datos.fecha)) return setError("Indica la operación y la fecha");
    setEnviando(true);
    try {
      const r = await fetch("/api/pqr", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ categoria_id: cat.id, titulo, descripcion, unidad: unidad || undefined, datos: cat.tipo === "NORMAL" ? {} : datos }) });
      const d = await r.json();
      if (!r.ok) setError(d.error || "No se pudo radicar");
      else props.onCreada(d.pqr.id);
    } catch { setError("Error de conexión. Intenta de nuevo."); }
    setEnviando(false);
  };

  return (
    <div style={{ maxWidth: 680 }}>
      <button onClick={props.onCancelar} style={{ background: "none", border: "none", color: VERDE, fontWeight: 700, fontSize: 13, cursor: "pointer", padding: 0, marginBottom: 12 }}>Volver a mis solicitudes</button>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: VERDE, margin: "0 0 14px" }}>Nueva solicitud</h2>
      <div style={{ ...tarjeta, display: "flex", flexDirection: "column", gap: 14 }}>
        <div>
          <label style={etiqueta}>Categoría</label>
          <select style={campo} value={catId} onChange={e => { setCatId(e.target.value); setDatos({}); }}>
            <option value="">Elige una categoría</option>
            {cats.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </div>
        {unidades.length > 1 && (
          <div>
            <label style={etiqueta}>Unidad</label>
            <select style={campo} value={unidad} onChange={e => setUnidad(e.target.value)}>{unidades.map(u => <option key={u} value={u}>{u}</option>)}</select>
          </div>
        )}
        {cat?.tipo === "OBRA" && (
          <div style={{ background: "#FFF8E1", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
            <div><label style={etiqueta}>Quién ejecuta la obra (nombre o empresa)</label><input style={campo} value={datos.ejecutor || ""} onChange={e => set("ejecutor", e.target.value)} /></div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div><label style={etiqueta}>Fecha de inicio</label><input type="date" style={campo} value={datos.inicio || ""} onChange={e => set("inicio", e.target.value)} /></div>
              <div><label style={etiqueta}>Fecha de finalización</label><input type="date" style={campo} value={datos.fin || ""} onChange={e => set("fin", e.target.value)} /></div>
            </div>
          </div>
        )}
        {cat?.tipo === "SALIDA" && (
          <div style={{ background: "#FFF8E1", borderRadius: 10, padding: 12, display: "grid", gap: 10 }}>
            <div>
              <label style={etiqueta}>Operación</label>
              <select style={campo} value={datos.operacion || ""} onChange={e => set("operacion", e.target.value)}>
                <option value="">Elige</option><option>Ingreso</option><option>Retiro total</option><option>Retiro parcial</option>
              </select>
            </div>
            <div><label style={etiqueta}>Fecha</label><input type="date" style={campo} value={datos.fecha || ""} onChange={e => set("fecha", e.target.value)} /></div>
          </div>
        )}
        <div><label style={etiqueta}>Título</label><input style={campo} maxLength={150} value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Resume tu solicitud en una frase" /></div>
        <div><label style={etiqueta}>Descripción</label><textarea style={{ ...campo, minHeight: 130, resize: "vertical" }} maxLength={4000} value={descripcion} onChange={e => setDescripcion(e.target.value)} placeholder="Cuéntanos con detalle: qué pasa, dónde y desde cuándo" /></div>
        {error && <p style={{ color: "#ef4444", fontSize: 13, margin: 0 }}>{error}</p>}
        <div style={{ display: "flex", gap: 10 }}>
          <button style={{ ...botonPrimario, opacity: enviando ? 0.6 : 1 }} disabled={enviando} onClick={enviar}>{enviando ? "Enviando..." : "Radicar solicitud"}</button>
          <button style={botonSecundario} onClick={props.onCancelar}>Cancelar</button>
        </div>
        <p style={{ fontSize: 11, color: "#888", margin: 0 }}>Tus datos se usan solo para atender esta solicitud (Ley 1581 de 2012). Te llegará un correo de confirmación.</p>
      </div>
    </div>
  );
}

function DetallePqr(props: { id: string; onVolver: () => void }) {
  const [pqr, setPqr] = useState<Pqr | null>(null);
  const [coms, setComs] = useState<Com[]>([]);
  const [puede, setPuede] = useState<{ gestionar: boolean; retirar: boolean }>({ gestionar: false, retirar: false });
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState("");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [noEncontrada, setNoEncontrada] = useState(false);

  const cargar = useCallback(async () => {
    const r = await fetch("/api/pqr/" + props.id);
    if (!r.ok) { setNoEncontrada(true); return; }
    const d = await r.json();
    setPqr(d.pqr); setComs(d.comentarios); setPuede(d.puede); setEstado(d.pqr.estado);
  }, [props.id]);
  useEffect(() => { cargar(); }, [cargar]);

  const accion = async (cuerpo: Record<string, string>) => {
    setError(""); setOcupado(true);
    try {
      const r = await fetch("/api/pqr/" + props.id, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cuerpo) });
      const d = await r.json();
      if (!r.ok) setError(d.error || "No se pudo guardar");
      else { setTexto(""); await cargar(); }
    } catch { setError("Error de conexión"); }
    setOcupado(false);
  };

  if (noEncontrada) return <div><button onClick={props.onVolver} style={{ background: "none", border: "none", color: VERDE, fontWeight: 700, cursor: "pointer", padding: 0 }}>Volver</button><p>No encontramos esa solicitud.</p></div>;
  if (!pqr) return <p style={{ fontSize: 13, color: "#888" }}>Cargando...</p>;
  const cerrada = pqr.estado === "Resuelto" || pqr.estado === "Cancelado";

  return (
    <div>
      <button onClick={props.onVolver} style={{ background: "none", border: "none", color: "#0a8bd6", fontWeight: 700, fontSize: 13, cursor: "pointer", padding: 0, marginBottom: 10 }}>Volver a solicitudes</button>
      <h2 style={{ fontSize: 20, fontWeight: 800, color: "#222", margin: "0 0 8px" }}>{pqr.titulo} #{pqr.ticket.replace("PQR-", "")}</h2>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 16, fontSize: 14, color: "#222" }}>
        <Chip estado={pqr.estado} />
        <span><b>{pqr.nombre}{pqr.unidad ? ` (${unidadTexto(pqr.unidad)})` : ""}</b> creó este PQR {hace(pqr.creado_en)}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 16, alignItems: "start" }}>
        <div style={{ gridColumn: "span 2", minWidth: 0 }} className="pq-main">
          <div style={{ ...tarjeta, marginBottom: 16 }}>
            <p style={{ fontSize: 12, fontWeight: 800, color: "#777", margin: "0 0 6px" }}>Descripción</p>
            <p style={{ fontSize: 15, color: "#222", whiteSpace: "pre-wrap", margin: 0, lineHeight: 1.6 }}>{pqr.descripcion}</p>
            {Object.keys(pqr.datos || {}).length > 0 && (
              <div style={{ background: "#faf5e6", borderRadius: 12, padding: "10px 14px", marginTop: 14, fontSize: 13, color: "#333", lineHeight: 1.7 }}>
                {pqr.datos.ejecutor && <div><b>Ejecuta:</b> {pqr.datos.ejecutor}</div>}
                {pqr.datos.inicio && <div><b>Inicio:</b> {pqr.datos.inicio} · <b>Fin:</b> {pqr.datos.fin}</div>}
                {pqr.datos.operacion && <div><b>Operación:</b> {pqr.datos.operacion} · <b>Fecha:</b> {pqr.datos.fecha}</div>}
              </div>
            )}
            {pqr.resolucion && <div style={{ background: "#E8F5E9", borderRadius: 12, padding: "10px 14px", marginTop: 14, fontSize: 14 }}><b>Respuesta final ({fecha(pqr.cerrado_en)}):</b> {pqr.resolucion}</div>}
          </div>

          <p style={{ fontSize: 13, fontWeight: 800, margin: "0 0 8px" }}>Conversación</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
            {coms.length === 0 && <p style={{ fontSize: 13, color: "#888", margin: 0 }}>Aún no hay mensajes.</p>}
            {coms.map(c => (
              <div key={c.id} style={{ ...tarjeta, padding: "12px 16px", background: c.rol === "Administración" ? "#f4faf0" : "#fff" }}>
                <div style={{ fontSize: 12, color: "#666", marginBottom: 4 }}><b style={{ color: "#222" }}>{c.nombre}</b> · {c.rol} · {fecha(c.creado_en, true)}{c.estado_nuevo ? <> · <Chip estado={c.estado_nuevo} /></> : null}</div>
                <div style={{ fontSize: 14, whiteSpace: "pre-wrap", color: "#222" }}>{c.texto}</div>
              </div>
            ))}
          </div>

          {!cerrada && (
            <div style={{ ...tarjeta, display: "flex", flexDirection: "column", gap: 10 }}>
              <label style={etiqueta}>{puede.gestionar ? "Responder o cambiar el estado" : "Agregar un mensaje"}</label>
              <textarea style={{ ...campo, minHeight: 90, resize: "vertical" }} maxLength={2000} value={texto} onChange={e => setTexto(e.target.value)} placeholder="Escribe tu mensaje" />
              {error && <p style={{ color: "#ef4444", fontSize: 13, margin: 0 }}>{error}</p>}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <button style={{ ...botonPrimario, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado || !texto.trim()} onClick={() => accion({ accion: "comentar", texto })}>Enviar mensaje</button>
                {puede.gestionar && (
                  <>
                    <select style={{ ...campo, width: "auto" }} value={estado} onChange={e => setEstado(e.target.value)}>{ESTADOS.map(e => <option key={e}>{e}</option>)}</select>
                    <button style={botonSecundario} disabled={ocupado || estado === pqr.estado} onClick={() => accion({ accion: "estado", estado, texto })}>Cambiar estado</button>
                  </>
                )}
                {puede.retirar && <button style={{ ...botonSecundario, color: "#b91c1c", borderColor: "#b91c1c", marginLeft: "auto" }} disabled={ocupado} onClick={() => { if (confirm("¿Retirar esta solicitud?")) accion({ accion: "retirar" }); }}>Retirar solicitud</button>}
              </div>
              {puede.gestionar && <p style={{ fontSize: 11, color: "#888", margin: 0 }}>Para marcar como Resuelto o Cancelado, el mensaje es obligatorio y queda como respuesta final.</p>}
            </div>
          )}
          {cerrada && puede.gestionar && (
            <div style={{ ...tarjeta, display: "flex", gap: 8, alignItems: "center" }}>
              <span style={{ fontSize: 13, color: "#555" }}>Solicitud cerrada.</span>
              <button style={botonSecundario} disabled={ocupado} onClick={() => accion({ accion: "estado", estado: "Procesando", texto: "Solicitud reabierta" })}>Reabrir</button>
            </div>
          )}
        </div>

        <div style={{ ...tarjeta, minWidth: 0 }}>
          <div style={{ background: "#ececec", borderRadius: 10, padding: "12px 14px", textAlign: "center", fontWeight: 800, color: "#555", fontSize: 14, marginBottom: 12 }}>{pqr.unidad ? unidadTexto(pqr.unidad) : "Sin unidad"}</div>
          <div style={{ border: "1px solid #ddd", borderRadius: 10, padding: "8px 12px", marginBottom: 10 }}>
            <div style={{ fontSize: 11, color: "#777" }}>Categoría</div>
            <div style={{ fontSize: 14, color: "#222" }}>{pqr.categoria}</div>
          </div>
          <div style={{ fontSize: 12, color: "#777", lineHeight: 1.7 }}>
            <div>Radicada: {fecha(pqr.creado_en, true)}</div>
            <div>Actualizada: {fecha(pqr.actualizado_en, true)}</div>
            {pqr.email && <div>Correo: {pqr.email}</div>}
          </div>
        </div>
      </div>
    </div>
  );
}
