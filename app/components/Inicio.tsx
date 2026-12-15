"use client";
import { useEffect, useState } from "react";
import { ESTADO_COLOR, NARANJA, VERDE, Yo, fecha, tarjeta } from "./ui";

interface Resumen { pqr: { ticket: string; titulo: string; estado: string; categoria: string; actualizado_en: string; id: string }[]; conteo: Record<string, number> }
interface Item { id: string; titulo: string; creado_en: string; fecha_evento?: string | null; cuerpo?: string | null }

export default function Inicio(props: { yo: Yo | null; nombre: string; pendientesVotacion: number; puedeVotar: boolean; onIr: (k: string) => void }) {
  const { yo, nombre, pendientesVotacion, puedeVotar, onIr } = props;
  const [res, setRes] = useState<Resumen | null>(null);
  const [coms, setComs] = useState<Item[]>([]);
  const [evs, setEvs] = useState<Item[]>([]);

  useEffect(() => {
    fetch("/api/pqr").then(r => r.json()).then(d => d.pqr && setRes(d)).catch(() => {});
    fetch("/api/contenidos?tipo=comunicado").then(r => r.json()).then(d => d.items && setComs(d.items.slice(0, 3))).catch(() => {});
    fetch("/api/contenidos?tipo=evento").then(r => r.json()).then(d => d.items && setEvs(d.items.filter((e: Item) => e.fecha_evento && new Date(e.fecha_evento) >= new Date(Date.now() - 86400000)).slice(0, 3))).catch(() => {});
  }, []);

  const abiertas = res ? (res.conteo.Pendiente || 0) + (res.conteo.Procesando || 0) : 0;
  const esStaff = !!yo?.ver;
  const unidades = Array.from(new Set((yo?.unidades || []).map(u => u.codigo)));

  const Atajo = (p: { icono: string; titulo: string; texto: string; k: string; dato?: string }) => (
    <button onClick={() => onIr(p.k)} style={{ ...tarjeta, textAlign: "left", cursor: "pointer", display: "flex", gap: 12, alignItems: "flex-start" }}>
      <span style={{ fontSize: 26 }}>{p.icono}</span>
      <span style={{ flex: 1 }}>
        <span style={{ display: "block", fontSize: 15, fontWeight: 800, color: "#111" }}>{p.titulo}</span>
        <span style={{ display: "block", fontSize: 12, color: "#666", marginTop: 2 }}>{p.texto}</span>
      </span>
      {p.dato && <span style={{ background: NARANJA, color: "#fff", borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 800 }}>{p.dato}</span>}
    </button>
  );

  return (
    <div>
      <div style={{ ...tarjeta, background: "#f1f8e9", borderColor: "#c8e6c9", marginBottom: 18 }}>
        <p style={{ fontSize: 20, fontWeight: 800, color: VERDE, margin: "0 0 4px" }}>Hola, {nombre}</p>
        <p style={{ fontSize: 13, color: "#333", margin: 0 }}>
          {unidades.length ? `Tu unidad: ${unidades.join(", ")}. ` : ""}
          {esStaff ? `Hay ${abiertas} solicitud(es) abierta(s) en la copropiedad.` : abiertas ? `Tienes ${abiertas} solicitud(es) abierta(s).` : "No tienes solicitudes abiertas."}
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(250px,1fr))", gap: 12, marginBottom: 22 }}>
        <Atajo icono="📝" titulo="Nueva solicitud (PQR)" texto="Petición, queja, reclamo o sugerencia; obras, salidas y trasteos" k="pqr" dato={abiertas ? String(abiertas) : undefined} />
        <Atajo icono="📣" titulo="Comunicados" texto="Avisos de la administración y el consejo" k="comunicados" />
        <Atajo icono="📅" titulo="Eventos" texto="Asambleas, reuniones y actividades" k="eventos" />
        <Atajo icono="📁" titulo="Documentos" texto="Manual de convivencia, actas y circulares" k="documentos" />
        <Atajo icono="🗳️" titulo="Votaciones" texto={puedeVotar ? (pendientesVotacion ? `${pendientesVotacion} pendiente(s)` : "Participa en las votaciones activas") : "No estás habilitado(a) para votar"} k="encuestas" />
        <Atajo icono="🏠" titulo="Registro de información" texto="Residentes, propietarios, vehículos y bicicletas" k="registro" />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))", gap: 14 }}>
        <div style={tarjeta}>
          <p style={{ fontSize: 12, fontWeight: 800, color: NARANJA, textTransform: "uppercase", letterSpacing: ".08em", margin: "0 0 10px" }}>{esStaff ? "Últimas solicitudes" : "Mis solicitudes"}</p>
          {!res && <p style={{ fontSize: 13, color: "#888", margin: 0 }}>Cargando...</p>}
          {res && res.pqr.length === 0 && <p style={{ fontSize: 13, color: "#888", margin: 0 }}>Aún no hay solicitudes.</p>}
          {res?.pqr.slice(0, 5).map(p => (
            <button key={p.id} onClick={() => onIr("pqr:" + p.id)} style={{ display: "flex", justifyContent: "space-between", gap: 8, width: "100%", textAlign: "left", background: "none", border: "none", borderTop: "1px solid #f0f0f0", padding: "9px 0", cursor: "pointer" }}>
              <span style={{ fontSize: 13, color: "#111" }}><b>{p.ticket}</b> · {p.titulo}</span>
              <span style={{ fontSize: 11, fontWeight: 800, padding: "2px 8px", borderRadius: 999, height: "fit-content", background: ESTADO_COLOR[p.estado]?.bg, color: ESTADO_COLOR[p.estado]?.fg }}>{p.estado}</span>
            </button>
          ))}
        </div>
        <div style={tarjeta}>
          <p style={{ fontSize: 12, fontWeight: 800, color: NARANJA, textTransform: "uppercase", letterSpacing: ".08em", margin: "0 0 10px" }}>Comunicados y eventos</p>
          {coms.length === 0 && evs.length === 0 && <p style={{ fontSize: 13, color: "#888", margin: 0 }}>Aún no hay publicaciones.</p>}
          {evs.map(e => <p key={e.id} style={{ fontSize: 13, margin: "0 0 8px", color: "#111" }}>📅 <b>{fecha(e.fecha_evento, true)}</b> · {e.titulo}</p>)}
          {coms.map(c => <p key={c.id} style={{ fontSize: 13, margin: "0 0 8px", color: "#111" }}>📣 {c.titulo} <span style={{ color: "#888" }}>({fecha(c.creado_en)})</span></p>)}
        </div>
      </div>
    </div>
  );
}
