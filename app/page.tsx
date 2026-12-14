"use client";
import { useState, useEffect } from "react";
import RegistroModulo from "./components/RegistroModulo";
import ParqueaderoModulo from "./components/ParqueaderoModulo";
import MascotasModulo from "./components/MascotasModulo";
import BicicletasModulo from "./components/BicicletasModulo";
import MudanzaModulo from "./components/MudanzaModulo";

const VERDE = "#1B5E20";
const NARANJA = "#E65100";
const VERDE_LIGHT = "#2E7D32";

type Fase = "bienvenida" | "menu" | "encuestas" | "registro" | "mudanza" | "gracias";
type RegistroTab = "residentes" | "propietarios" | "vehiculos" | "bicicletas";

const REGISTRO_TABS: { key: RegistroTab; label: string }[] = [
  { key: "residentes", label: "Residentes" },
  { key: "propietarios", label: "Propietarios" },
  { key: "vehiculos", label: "Vehículos" },
  { key: "bicicletas", label: "Bicicletas" },
];

interface Votante {
  nombre: string;
  cantidad: number;
  correo: string;
  unidades: string[];
  puedeVotar: boolean;
}

interface Encuesta {
  id: string;
  pregunta: string;
  opciones: string[];
  tipo: "unica" | "multiple";
  yaRespondio: boolean;
  seleccion: string[];
  enviando: boolean;
  respondida: boolean;
  error: string;
}

export default function Home() {
  const [correo, setCorreo] = useState("");
  const [token, setToken] = useState("");
  const [paso, setPaso] = useState<"correo" | "codigo">("correo");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [popup, setPopup] = useState(false);
  const [popupMsg, setPopupMsg] = useState("");
  const [popupVoto, setPopupVoto] = useState(false);
  const [fase, setFase] = useState<Fase>("bienvenida");
  const [votante, setVotante] = useState<Votante | null>(null);
  const [encuestas, setEncuestas] = useState<Encuesta[]>([]);
  const [registroTab, setRegistroTab] = useState<RegistroTab>("residentes");

  // Refresca la lista de encuestas activas contra el servidor. Se usa tanto
  // al iniciar sesión como en el polling periódico de abajo, para que si el
  // admin activa/desactiva una encuesta a media asamblea, quien ya tiene la
  // página abierta la vea aparecer/desaparecer sin tener que salir y volver
  // a entrar. Al hacer merge conserva la selección en curso de cada una.
  const cargarEncuestas = async (correoActual: string) => {
    try {
      const encRes = await fetch(`/api/encuestas?correo=${encodeURIComponent(correoActual)}`);
      const encData: any[] = await encRes.json();
      if (!Array.isArray(encData)) return;
      setEncuestas(prev => {
        const porId = new Map(prev.map(e => [e.id, e]));
        return encData.map((e: any) => {
          const anterior = porId.get(e.id);
          return {
            ...e,
            seleccion: anterior?.seleccion ?? [],
            enviando: anterior?.enviando ?? false,
            respondida: e.yaRespondio,
            error: anterior?.error ?? "",
          };
        });
      });
    } catch {
      // Silencioso: si falla un refresco periódico no debe interrumpir la sesión.
    }
  };

  // Paso 1: pide el codigo que llega al correo. Paso 2: lo verifica y entra.
  const pedirCodigo = async () => {
    const c = correo.trim().toLowerCase();
    if (!c) { setError("Ingresa tu correo electrónico"); return; }
    setCargando(true); setError("");
    try {
      const res = await fetch("/api/sesion/codigo", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ correo: c }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "No se pudo enviar el código.");
      else setPaso("codigo");
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
    }
    setCargando(false);
  };

  const entrarConSesion = async () => {
    const res = await fetch("/api/validar", { method: "POST" });
    const data = await res.json();
    if (!data.encontrado) return false;
    setVotante({ ...data.votante, puedeVotar: !!data.puedeVotar });
    setCorreo(data.votante.correo);
    await cargarEncuestas(data.votante.correo);
    setFase("menu");
    return true;
  };

  const validar = async () => {
    const c = correo.trim().toLowerCase();
    const t = token.trim();
    if (!t) { setError("Ingresa el código que llegó a tu correo"); return; }
    setCargando(true); setError("");
    try {
      const res = await fetch("/api/sesion", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ correo: c, codigo: t }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Código incorrecto.");
      else if (!(await entrarConSesion())) { setPopupMsg("No encontramos tus datos. Comunícate con la administradora."); setPopup(true); }
    } catch {
      setError("Error de conexión. Intenta de nuevo.");
    }
    setCargando(false);
  };

  // Si ya hay una sesion abierta (12 h), entra directo.
  useEffect(() => {
    fetch("/api/sesion").then(r => r.json()).then(d => { if (d.sesion) entrarConSesion(); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!votante) return;
    const interval = setInterval(() => cargarEncuestas(votante.correo), 10000);
    return () => clearInterval(interval);
  }, [votante]);

  const salir = () => {
    fetch("/api/sesion", { method: "DELETE" }).catch(() => {});
    setPaso("correo"); setFase("bienvenida"); setCorreo(""); setToken(""); setVotante(null); setEncuestas([]);
  };

  const abrirVotaciones = () => {
    if (encuestas.length > 0 && encuestas.every(e => e.respondida)) setFase("gracias");
    else setFase("encuestas");
  };

  const pendientesVotacion = encuestas.filter(e => !e.respondida).length;

  const toggleOpcion = (encId: string, op: string, tipo: "unica" | "multiple") => {
    setEncuestas(prev => prev.map(e => {
      if (e.id !== encId) return e;
      if (tipo === "unica") return { ...e, seleccion: [op], error: "" };
      const sel = e.seleccion.includes(op)
        ? e.seleccion.filter(s => s !== op)
        : [...e.seleccion, op];
      return { ...e, seleccion: sel, error: "" };
    }));
  };

  const responder = async (encId: string) => {
    const enc = encuestas.find(e => e.id === encId);
    if (!enc || enc.seleccion.length === 0) {
      setEncuestas(prev => prev.map(e => e.id === encId ? { ...e, error: "Selecciona al menos una opción" } : e));
      return;
    }
    setEncuestas(prev => prev.map(e => e.id === encId ? { ...e, enviando: true, error: "" } : e));
    try {
      const res = await fetch("/api/responder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ correo: votante?.correo, token, encuesta_id: encId, opciones_elegidas: enc.seleccion }),
      });
      const data = await res.json();
      if (data.ok) {
        setEncuestas(prev => prev.map(e => e.id === encId ? { ...e, respondida: true, enviando: false } : e));
        setPopupVoto(true);
      } else {
        setEncuestas(prev => prev.map(e => e.id === encId ? { ...e, enviando: false, error: data.error || "Error al enviar" } : e));
      }
    } catch {
      setEncuestas(prev => prev.map(e => e.id === encId ? { ...e, enviando: false, error: "Error de conexión" } : e));
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: `linear-gradient(160deg, ${VERDE} 0%, #2E7D32 50%, #1B5E20 100%)`, display: "flex", alignItems: "center", justifyContent: "center", padding: 16, fontFamily: "system-ui, sans-serif" }}>

      {popup && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ background: "#fff", borderRadius: 16, padding: "32px 28px", maxWidth: 400, width: "100%", textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,0.3)" }}>
            <p style={{ fontSize: 16, color: "#111", lineHeight: 1.6, marginBottom: 24 }}>{popupMsg}</p>
            <button onClick={() => setPopup(false)} style={{ background: NARANJA, color: "#fff", border: "none", borderRadius: 8, padding: "12px 32px", fontSize: 15, fontWeight: 700, cursor: "pointer" }}>Cerrar</button>
          </div>
        </div>
      )}

      {popupVoto && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 16 }}>
          <div style={{ background: "#fff", borderRadius: 16, padding: "36px 28px", maxWidth: 400, width: "100%", textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,0.3)" }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, color: VERDE, marginBottom: 10 }}>¡Gracias por votar!</h2>
            <p style={{ fontSize: 14, color: "#111", lineHeight: 1.6, marginBottom: 28 }}>
              Su respuesta ha sido registrada exitosamente. Recuerde actualizar su información de residente y propietario en &quot;Registro de información&quot; si aún no lo ha hecho.
            </p>
            <button
              onClick={() => { setPopupVoto(false); setFase("menu"); }}
              style={{ background: NARANJA, color: "#fff", border: "none", borderRadius: 8, padding: "13px 40px", fontSize: 15, fontWeight: 800, cursor: "pointer" }}>
              Volver al menú
            </button>
          </div>
        </div>
      )}

      <div style={{ background: "#fff", borderRadius: 20, width: "100%", maxWidth: 520, boxShadow: "0 24px 80px rgba(0,0,0,0.3)", overflow: "hidden" }}>

        <div style={{ background: VERDE, padding: "28px 32px", textAlign: "center", borderBottom: `4px solid ${NARANJA}` }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "rgba(255,255,255,0.7)", letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 10 }}>
            Agrupación El Portal · Tocancipá
          </div>
          <h1 style={{ color: "#fff", fontSize: 21, fontWeight: 800, margin: 0, lineHeight: 1.3 }}>
            Sistema de Autogestión Agrupación El Portal de Tocancipá
          </h1>
          <div style={{ marginTop: 14, background: NARANJA, display: "inline-block", borderRadius: 8, padding: "7px 18px" }}>
            <span style={{ color: "#fff", fontSize: 13, fontWeight: 700 }}>
              Votaciones, Actualización y novedad de datos residentes y propietarios de la copropiedad
            </span>
          </div>
        </div>

        <div style={{ padding: "32px 32px 36px" }}>

          {fase === "bienvenida" && (
            <>
              <div style={{ background: "#f1f8e9", border: `2px solid ${VERDE_LIGHT}`, borderRadius: 12, padding: "18px 20px", marginBottom: 28 }}>
                <div style={{ fontSize: 11, fontWeight: 800, color: VERDE, textTransform: "uppercase", letterSpacing: "0.1em", marginBottom: 6 }}>
                  VALIDADOR DE ACCESO
                </div>
                <p style={{ fontSize: 13, color: "#111", margin: 0 }}>
                  Ingrese su correo y le enviaremos un código de acceso, que cambia cada vez, para ingresar al sistema.
                </p>
              </div>

              <label style={{ fontSize: 13, fontWeight: 700, color: "#111", display: "block", marginBottom: 8 }}>
                Correo electrónico
              </label>
              <input
                type="email"
                value={correo}
                onChange={e => { setCorreo(e.target.value); setError(""); }}
                onKeyDown={e => e.key === "Enter" && (paso === "correo" ? pedirCodigo() : validar())}
                placeholder="Ej: copropietario@gmail.com"
                disabled={paso === "codigo"}
                style={{ width: "100%", border: `2px solid ${error ? "#ef4444" : "#ddd"}`, borderRadius: 10, padding: "13px 16px", fontSize: 14, outline: "none", boxSizing: "border-box", marginBottom: 16, color: "#111" }}
              />

              {paso === "codigo" && (
                <>
                  <p style={{ fontSize: 13, color: "#111", margin: "0 0 8px" }}>Enviamos un código de 6 dígitos a <b>{correo.trim().toLowerCase()}</b>. Vence en 10 minutos.</p>
                  <input
                    type="text" inputMode="numeric" maxLength={6} autoFocus
                    value={token}
                    onChange={e => { setToken(e.target.value.replace(/\D/g, "")); setError(""); }}
                    onKeyDown={e => e.key === "Enter" && validar()}
                    placeholder="Código de 6 dígitos"
                    style={{ width: "100%", border: `2px solid ${error ? "#ef4444" : "#ddd"}`, borderRadius: 10, padding: "13px 16px", fontSize: 18, letterSpacing: 4, outline: "none", boxSizing: "border-box", marginBottom: 8, color: "#111" }}
                  />
                </>
              )}
              {error && <p style={{ color: "#ef4444", fontSize: 13, margin: "0 0 12px" }}>{error}</p>}

              <button
                onClick={paso === "correo" ? pedirCodigo : validar}
                disabled={cargando}
                style={{ width: "100%", background: cargando ? "#9e9e9e" : NARANJA, color: "#fff", border: "none", borderRadius: 10, padding: "14px", fontSize: 16, fontWeight: 800, cursor: cargando ? "not-allowed" : "pointer", marginTop: 8 }}>
                {cargando ? "Un momento..." : paso === "correo" ? "Enviar código" : "Ingresar"}
              </button>
              {paso === "codigo" && (
                <button onClick={() => { setPaso("correo"); setToken(""); setError(""); }}
                  style={{ width: "100%", background: "none", color: NARANJA, border: "none", padding: "12px", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                  Usar otro correo o pedir un código nuevo
                </button>
              )}
            </>
          )}

          {fase === "menu" && votante && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f1f8e9", border: `2px solid ${VERDE_LIGHT}`, borderRadius: 12, padding: "16px 18px", marginBottom: 20 }}>
                <div>
                  <p style={{ fontSize: 17, fontWeight: 800, color: VERDE, margin: "0 0 2px" }}>Hola, {votante.nombre}</p>
                  <p style={{ fontSize: 13, color: "#111", margin: 0 }}>Elige qué quieres hacer.</p>
                </div>
                <button onClick={salir}
                  style={{ background: "#fff", color: NARANJA, border: `2px solid ${NARANJA}`, borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>
                  Salir
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <button onClick={votante.puedeVotar ? abrirVotaciones : undefined} disabled={!votante.puedeVotar}
                  style={{ display: "flex", alignItems: "center", gap: 14, textAlign: "left", background: votante.puedeVotar ? "#fff" : "#f5f5f5", border: "2px solid #e5e7eb", borderRadius: 14, padding: "18px 20px", cursor: votante.puedeVotar ? "pointer" : "not-allowed", opacity: votante.puedeVotar ? 1 : 0.6 }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 15, fontWeight: 800, color: "#111", margin: 0 }}>Votaciones</p>
                    <p style={{ fontSize: 12, color: "#666", margin: "2px 0 0" }}>
                      {!votante.puedeVotar
                        ? "No estás habilitado(a) para votar. Comunícate con la administradora."
                        : pendientesVotacion > 0 ? `${pendientesVotacion} votación(es) pendiente(s)` : "Participa en las votaciones activas"}
                    </p>
                  </div>
                </button>

                <button onClick={() => setFase("registro")}
                  style={{ display: "flex", alignItems: "center", gap: 14, textAlign: "left", background: "#fff", border: "2px solid #e5e7eb", borderRadius: 14, padding: "18px 20px", cursor: "pointer" }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 15, fontWeight: 800, color: "#111", margin: 0 }}>Registro de información</p>
                    <p style={{ fontSize: 12, color: "#666", margin: "2px 0 0" }}>Residentes, propietarios, vehículos y bicicletas de tu unidad</p>
                  </div>
                </button>

                <button onClick={() => setFase("mudanza")}
                  style={{ display: "flex", alignItems: "center", gap: 14, textAlign: "left", background: "#fff", border: "2px solid #e5e7eb", borderRadius: 14, padding: "18px 20px", cursor: "pointer" }}>
                  <div style={{ flex: 1 }}>
                    <p style={{ fontSize: 15, fontWeight: 800, color: "#111", margin: 0 }}>Mudanzas</p>
                    <p style={{ fontSize: 12, color: "#666", margin: "2px 0 0" }}>Preregistra tu mudanza o la salida/ingreso de un objeto grande</p>
                  </div>
                </button>
              </div>
            </>
          )}

          {fase === "registro" && votante && (
            <>
              <button onClick={() => setFase("menu")} style={{ background: "none", border: "none", color: VERDE, fontWeight: 700, fontSize: 13, cursor: "pointer", padding: 0, marginBottom: 16 }}>
                Volver al menú
              </button>

              <p style={{ fontSize: 11, fontWeight: 800, color: NARANJA, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10 }}>
                Registro de información
              </p>

              <div style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}>
                {REGISTRO_TABS.map(t => (
                  <button key={t.key} onClick={() => setRegistroTab(t.key)}
                    style={{
                      flex: "1 1 auto", background: registroTab === t.key ? VERDE : "#fff",
                      color: registroTab === t.key ? "#fff" : "#111",
                      border: `2px solid ${registroTab === t.key ? VERDE : "#e5e7eb"}`,
                      borderRadius: 10, padding: "10px 14px", fontSize: 13, fontWeight: 700, cursor: "pointer",
                    }}>
                    {t.label}
                  </button>
                ))}
              </div>

              {registroTab === "residentes" && (
                <>
                  <RegistroModulo tipo="residentes" titulo="Registro y actualización de residentes" correo={votante.correo} unidades={votante.unidades} token={token} onVolver={() => setFase("menu")}/>
                  <MascotasModulo correo={votante.correo} unidades={votante.unidades} token={token}/>
                </>
              )}

              {registroTab === "propietarios" && (
                <RegistroModulo tipo="propietarios" titulo="Registro y actualización de propietarios" correo={votante.correo} unidades={votante.unidades} token={token} onVolver={() => setFase("menu")}/>
              )}

              {registroTab === "vehiculos" && (
                <ParqueaderoModulo correo={votante.correo} unidades={votante.unidades} token={token} onVolver={() => setFase("menu")}/>
              )}

              {registroTab === "bicicletas" && (
                <BicicletasModulo correo={votante.correo} unidades={votante.unidades} token={token} onVolver={() => setFase("menu")}/>
              )}
            </>
          )}

          {fase === "mudanza" && votante && (
            <MudanzaModulo correo={votante.correo} unidades={votante.unidades} token={token} onVolver={() => setFase("menu")}/>
          )}

          {fase === "encuestas" && votante && (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#f1f8e9", border: `2px solid ${VERDE_LIGHT}`, borderRadius: 12, padding: "16px 18px", marginBottom: 20 }}>
                <div>
                  <p style={{ fontSize: 17, fontWeight: 800, color: VERDE, margin: "0 0 2px" }}>Hola, {votante.nombre}</p>
                  <p style={{ fontSize: 13, color: "#111", margin: 0 }}>
                    Su voto vale por <strong>{votante.cantidad}</strong>.
                  </p>
                </div>
                <button onClick={() => setFase("menu")}
                  style={{ background: "#fff", color: VERDE, border: `2px solid ${VERDE}`, borderRadius: 8, padding: "8px 16px", fontSize: 13, fontWeight: 700, cursor: "pointer", flexShrink: 0 }}>
                  Menú
                </button>
              </div>

              {encuestas.length === 0 && (
                <div style={{ textAlign: "center", padding: "40px 0", color: "#111" }}>
                  <p style={{ fontSize: 14 }}>No hay votaciones activas en este momento.</p>
                </div>
              )}

              {encuestas.map(enc => (
                <div key={enc.id} style={{ border: `2px solid ${enc.respondida ? VERDE : "#e5e7eb"}`, borderRadius: 14, padding: "20px", marginBottom: 16, background: enc.respondida ? "#f1f8e9" : "#fff" }}>
                  {enc.respondida ? (
                    <div>
                      <p style={{ fontSize: 14, fontWeight: 700, color: VERDE, margin: 0 }}>{enc.pregunta}</p>
                      <p style={{ fontSize: 12, color: "#111", margin: "4px 0 0" }}>Ya respondiste esta votación · Gracias</p>
                    </div>
                  ) : (
                    <>
                      <p style={{ fontSize: 15, fontWeight: 700, color: "#111", marginBottom: 4 }}>{enc.pregunta}</p>
                      <p style={{ fontSize: 12, color: "#111", marginBottom: 14 }}>
                        {enc.tipo === "multiple" ? "Puede seleccionar varias opciones" : "Seleccione una opción"}
                      </p>
                      <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 14 }}>
                        {enc.opciones.map(op => {
                          const sel = enc.seleccion.includes(op);
                          return (
                            <label key={op} onClick={() => toggleOpcion(enc.id, op, enc.tipo)}
                              style={{ display: "flex", alignItems: "center", gap: 10, background: sel ? "#f1f8e9" : "#fafafa", border: `2px solid ${sel ? VERDE : "#e5e7eb"}`, borderRadius: 10, padding: "12px 14px", cursor: "pointer" }}>
                              <div style={{
                                width: 18, height: 18,
                                borderRadius: enc.tipo === "multiple" ? 4 : "50%",
                                border: `2px solid ${sel ? VERDE : "#ccc"}`,
                                background: sel ? VERDE : "#fff",
                                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                              }}>
                                {sel && <div style={{ width: enc.tipo === "multiple" ? 10 : 7, height: enc.tipo === "multiple" ? 10 : 7, borderRadius: enc.tipo === "multiple" ? 2 : "50%", background: "#fff" }} />}
                              </div>
                              <span style={{ fontSize: 13, fontWeight: sel ? 700 : 500, color: sel ? VERDE : "#444" }}>{op}</span>
                            </label>
                          );
                        })}
                      </div>
                      {enc.error && <p style={{ color: "#ef4444", fontSize: 13, marginBottom: 10 }}>{enc.error}</p>}
                      <button
                        onClick={() => responder(enc.id)}
                        disabled={enc.enviando || enc.seleccion.length === 0}
                        style={{ width: "100%", background: enc.seleccion.length === 0 || enc.enviando ? "#9e9e9e" : NARANJA, color: "#fff", border: "none", borderRadius: 8, padding: "12px", fontSize: 14, fontWeight: 800, cursor: enc.seleccion.length === 0 || enc.enviando ? "not-allowed" : "pointer" }}>
                        {enc.enviando ? "Enviando..." : "Confirmar respuesta"}
                      </button>
                    </>
                  )}
                </div>
              ))}
            </>
          )}

          {fase === "gracias" && (
            <div style={{ textAlign: "center", padding: "20px 0" }}>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: VERDE, marginBottom: 12 }}>¡Gracias por votar!</h2>
              <p style={{ fontSize: 15, color: "#111", lineHeight: 1.6, marginBottom: 24 }}>
                Tus respuestas han sido registradas exitosamente. Recuerda actualizar tu información de residente y propietario en &quot;Registro de información&quot; si aún no lo has hecho.
              </p>
              <button onClick={() => setFase("menu")}
                style={{ background: NARANJA, color: "#fff", border: "none", borderRadius: 10, padding: "13px 32px", fontSize: 14, fontWeight: 800, cursor: "pointer" }}>
                Volver al menú
              </button>
            </div>
          )}
        </div>

        <div style={{ background: "#f5f5f5", borderTop: "1px solid #eee", padding: "14px 32px", textAlign: "center" }}>
          <span style={{ fontSize: 11, color: "#bbb" }}>Agrupación El Portal de Tocancipá · Sistema de Autogestión 2026</span>
        </div>
      </div>
    </div>
  );
}
