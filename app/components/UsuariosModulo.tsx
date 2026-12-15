"use client";
import { useCallback, useEffect, useState } from "react";
import { ROL_TEXTO, VERDE, botonPrimario, campo, etiqueta, tarjeta } from "./ui";

interface Fila { accesoId: string; rol: string; activo: boolean; email: string; nombre: string }

export default function UsuariosModulo() {
  const [items, setItems] = useState<Fila[]>([]);
    const [f, setF] = useState({ email: "", nombre: "", rol: "admin" });
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const d = await (await fetch("/api/usuarios")).json();
      if (d.items) setItems(d.items);
    } catch { /* silencioso */ }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  const agregar = async () => {
    setError(""); setMsg(""); setOcupado(true);
    try {
      const r = await fetch("/api/usuarios", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const d = await r.json();
      if (!r.ok) setError(d.error || "No se pudo guardar");
      else { setMsg("Rol asignado. Esa persona ya puede entrar con su correo."); setF({ ...f, email: "", nombre: "" }); cargar(); }
    } catch { setError("Error de conexión"); }
    setOcupado(false);
  };
  const [sync, setSync] = useState("");
  const [sincronizando, setSincronizando] = useState(false);
  const sincronizar = async () => {
    setSync(""); setSincronizando(true);
    try {
      const r = await fetch("/api/sincronizar", { method: "POST" });
      const d = await r.json();
      if (!r.ok) setSync(d.error || "No se pudo sincronizar");
      else {
        const i = d.informe;
        setSync(`Listo. Pueden entrar ${i.conAcceso} personas (propietarios: ${i.propietarios} unidades, residentes: ${i.residentes}). Sin acceso: ${i.sinAcceso}.${i.personasNuevas ? ` Personas nuevas: ${i.personasNuevas}.` : ""}${i.conflictos.length ? " Avisos: " + i.conflictos.join(" ") : ""}`);
      }
    } catch { setSync("Error de conexión"); }
    setSincronizando(false);
  };
  const quitar = async (accesoId: string) => {
    if (!confirm("¿Quitar este rol?")) return;
    const r = await fetch("/api/usuarios", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accesoId }) });
    const d = await r.json();
    if (!r.ok) setError(d.error || "No se pudo quitar"); else cargar();
  };

  const roles = ["admin", "consejo"];
  return (
    <div style={{ maxWidth: 820 }}>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: VERDE, margin: "0 0 4px" }}>Usuarios y roles</h2>
      <p style={{ fontSize: 13, color: "#666", margin: "0 0 16px" }}>Quién es administrador o presidente de consejo. Cada persona puede tener un solo rol.</p>

      <div style={{ ...tarjeta, marginBottom: 18 }}>
        <p style={{ fontSize: 14, fontWeight: 800, margin: "0 0 4px" }}>Acceso de propietarios y residentes</p>
        <p style={{ fontSize: 13, color: "#666", margin: "0 0 10px" }}>Solo entran al portal quienes figuran en las hojas Propietarios y Residentes del listado de votación (más los roles de la administración). Cuando cambies una hoja, pulsa sincronizar.</p>
        <button style={{ ...botonPrimario, opacity: sincronizando ? 0.6 : 1 }} disabled={sincronizando} onClick={sincronizar}>{sincronizando ? "Sincronizando..." : "Sincronizar con las hojas"}</button>
        {sync && <p style={{ fontSize: 13, color: "#222", margin: "10px 0 0" }}>{sync}</p>}
      </div>
      <div style={{ ...tarjeta, display: "grid", gap: 12, marginBottom: 18 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 }}>
          <div><label style={etiqueta}>Correo</label><input style={campo} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} placeholder="persona@correo.com" /></div>
          <div><label style={etiqueta}>Nombre (si es nueva)</label><input style={campo} value={f.nombre} onChange={e => setF({ ...f, nombre: e.target.value })} /></div>
          <div><label style={etiqueta}>Rol</label>
            <select style={campo} value={f.rol} onChange={e => setF({ ...f, rol: e.target.value })}>{roles.map(r => <option key={r} value={r}>{ROL_TEXTO[r]}</option>)}</select>
          </div>
        </div>
        {error && <p style={{ color: "#ef4444", fontSize: 13, margin: 0 }}>{error}</p>}
        {msg && <p style={{ color: VERDE, fontSize: 13, margin: 0 }}>{msg}</p>}
        <div><button style={{ ...botonPrimario, opacity: ocupado ? 0.6 : 1 }} disabled={ocupado} onClick={agregar}>Asignar rol</button></div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {items.filter(i => i.activo).map(i => (
          <div key={i.accesoId} style={{ ...tarjeta, padding: "12px 16px", display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
            <div><div style={{ fontSize: 14, fontWeight: 700, color: "#111" }}>{i.nombre}</div><div style={{ fontSize: 12, color: "#777" }}>{i.email}</div></div>
            <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
              <span style={{ fontSize: 12, fontWeight: 800, background: "#E8F5E9", color: VERDE, borderRadius: 999, padding: "3px 12px" }}>{ROL_TEXTO[i.rol] || i.rol}</span>
              <button onClick={() => quitar(i.accesoId)} style={{ background: "none", border: "none", color: "#b91c1c", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>Quitar</button>
            </div>
          </div>
        ))}
      </div>

      <h3 style={{ fontSize: 17, fontWeight: 800, color: VERDE, margin: "26px 0 8px" }}>Qué puede hacer cada rol</h3>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, background: "#fff", borderRadius: 12 }}>
          <thead>
            <tr style={{ background: "#f1f8e9", textAlign: "left" }}>
              {["Rol", "Solicitudes (PQR)", "Publicar", "Directorio y datos de la unidad", "Usuarios y roles"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 800, color: VERDE, textAlign: "left" }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {[
              ["Administrador del sistema", "Ve todas, responde y cambia estados", "Comunicados, eventos y documentos", "Completo", "Asigna y quita roles"],
              ["Administrador", "Ve todas, responde y cambia estados", "Comunicados, eventos y documentos", "Completo", "No"],
              ["Presidente de consejo", "Solo las enviadas al consejo: las ve y las responde", "Sus comunicados y su agenda (eventos)", "No", "No"],
              ["Propietario", "Crea y ve las suyas y las de su unidad", "No", "Gestiona la información de su unidad y vota si está habilitado", "No"],
              ["Residente", "Crea y ve las suyas y las de su unidad", "No", "Gestiona la información de su unidad", "No"],
            ].map(f => (
              <tr key={f[0]} style={{ borderTop: "1px solid #eee" }}>
                {f.map((c, i) => <td key={i} style={{ padding: "9px 12px", color: "#222", fontWeight: i === 0 ? 800 : 400 }}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 12, color: "#777", marginTop: 8 }}>Los propietarios y residentes entran solos con su correo registrado. Cada persona tiene un solo rol. Solo el administrador del sistema parametriza los roles.</p>
    </div>
  );
}
