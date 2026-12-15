"use client";
import { useCallback, useEffect, useState } from "react";
import { ROL_TEXTO, VERDE, botonPrimario, campo, etiqueta, tarjeta } from "./ui";

interface Fila { accesoId: string; rol: string; activo: boolean; email: string; nombre: string }

export default function UsuariosModulo() {
  const [items, setItems] = useState<Fila[]>([]);
  const [altos, setAltos] = useState(false);
  const [f, setF] = useState({ email: "", nombre: "", rol: "admin" });
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const d = await (await fetch("/api/usuarios")).json();
      if (d.items) { setItems(d.items); setAltos(!!d.puedeAsignarAltos); }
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
  const quitar = async (accesoId: string) => {
    if (!confirm("¿Quitar este rol?")) return;
    const r = await fetch("/api/usuarios", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accesoId }) });
    const d = await r.json();
    if (!r.ok) setError(d.error || "No se pudo quitar"); else cargar();
  };

  const roles = altos ? ["sistema", "admin", "consejo", "tesoreria", "vigilancia"] : ["consejo", "tesoreria", "vigilancia"];
  return (
    <div style={{ maxWidth: 820 }}>
      <h2 style={{ fontSize: 22, fontWeight: 800, color: VERDE, margin: "0 0 4px" }}>Usuarios y roles</h2>
      <p style={{ fontSize: 13, color: "#666", margin: "0 0 16px" }}>Quién tiene un rol en la administración. Los propietarios y residentes entran solos con su correo registrado.</p>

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
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13, background: "#fff", border: "1px solid #e5e7eb", borderRadius: 12 }}>
          <thead>
            <tr style={{ background: "#f1f8e9", textAlign: "left" }}>
              {["Rol", "PQR", "Publicar (comunicados, eventos, documentos)", "Directorio", "Usuarios y roles"].map(h => <th key={h} style={{ padding: "10px 12px", fontWeight: 800, color: VERDE }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {[
              ["Sistema", "Ve todas, responde y cambia estados", "Sí", "Completo", "Asigna todos los roles"],
              ["Administración", "Ve todas, responde y cambia estados", "Sí", "Completo", "Asigna consejo, tesorería y vigilancia"],
              ["Consejo", "Ve todas y puede comentar", "Sí", "Completo", "No"],
              ["Tesorería", "Ve las de Contabilidad y las suyas; puede comentar", "No", "Nombres y teléfonos", "No"],
              ["Vigilancia", "Ve seguridad, parqueaderos, accesos, obras, salidas y trasteos; puede comentar", "No", "Nombres y teléfonos", "No"],
              ["Propietario", "Crea y ve las suyas y las de su unidad", "No", "No", "No"],
              ["Residente", "Crea y ve las suyas y las de su unidad", "No", "No", "No"],
            ].map(f => (
              <tr key={f[0]} style={{ borderTop: "1px solid #eee" }}>
                {f.map((c, i) => <td key={i} style={{ padding: "9px 12px", color: "#222", fontWeight: i === 0 ? 800 : 400 }}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ fontSize: 12, color: "#777", marginTop: 8 }}>Propietarios y residentes entran con su correo registrado y ven los datos de su unidad (registro de información y votaciones, según lo habilitado). Una persona puede tener varios roles.</p>
    </div>
  );
}
