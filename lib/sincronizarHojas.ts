import { getSupabase } from "@/lib/supabase";

// Fuente de verdad del acceso al portal: "Listado Correos para Votacion" (hojas Propietarios y Residentes).
const HOJA_ID = "1JlRcWXd2Jct7K94OH5C6BVJY86dd_E5YxGmraNJAbEU";
const GID_PROPIETARIOS = "0";
const GID_RESIDENTES = "1333831429";
const STAFF = ["sistema", "admin", "consejo"];

function parseCsv(texto: string): string[][] {
  const filas: string[][] = []; let fila: string[] = []; let campo = ""; let comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (comillas) {
      if (ch === '"') { if (texto[i + 1] === '"') { campo += '"'; i++; } else comillas = false; } else campo += ch;
    } else if (ch === '"') comillas = true;
    else if (ch === ",") { fila.push(campo); campo = ""; }
    else if (ch === "\n") { fila.push(campo); filas.push(fila); fila = []; campo = ""; }
    else if (ch !== "\r") campo += ch;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

async function leerHoja(gid: string) {
  const r = await fetch(`https://docs.google.com/spreadsheets/d/${HOJA_ID}/export?format=csv&gid=${gid}`, { cache: "no-store", redirect: "follow" });
  if (!r.ok) throw new Error("No se pudo leer la hoja de Google (¿sigue compartida por enlace?)");
  const filas = parseCsv(await r.text());
  const enc = filas[0].map((h) => h.trim().toLowerCase());
  const col = (n: string) => enc.indexOf(n);
  return filas.slice(1).map((f) => ({
    unidad: (f[col("unidad")] || "").trim(), nombre: (f[col("nombre")] || "").trim(),
    correo: (f[col("correo")] || "").trim().toLowerCase(), habilitado: (f[col("habilitado")] || "").trim().toUpperCase(),
  })).filter((f) => /^[1-8][1-5]\d{2}$/.test(f.unidad));
}

export interface InformeSync { propietarios: number; residentes: number; personasNuevas: number; conAcceso: number; sinAcceso: number; conflictos: string[]; }

export async function sincronizarHojas(): Promise<InformeSync> {
  const sb = getSupabase();
  const [props, resis] = await Promise.all([leerHoja(GID_PROPIETARIOS), leerHoja(GID_RESIDENTES)]);
  const informe: InformeSync = { propietarios: 0, residentes: 0, personasNuevas: 0, conAcceso: 0, sinAcceso: 0, conflictos: [] };

  const { data: unidades } = await sb.from("unidades").select("id, codigo");
  const idUnidad = new Map((unidades || []).map((u: { id: string; codigo: string }) => [u.codigo, u.id]));
  const { data: staffRows } = await sb.from("accesos").select("persona_id").in("rol", STAFF).eq("activo", true);
  const staff = new Set((staffRows || []).map((a: { persona_id: string }) => a.persona_id));

  const habilitadas = new Set<string>();
  const cargar = async (filas: typeof props, rol: "propietario" | "residente") => {
    for (const f of filas) {
      if (!f.correo || !/^\S+@\S+\.\S+$/.test(f.correo)) continue;
      const uid = idUnidad.get(f.unidad);
      if (!uid) continue;
      let { data: p } = await sb.from("personas").select("id, activo").ilike("email", f.correo).maybeSingle();
      if (!p) {
        const ins = await sb.from("personas").insert({ email: f.correo, nombre: f.nombre || f.correo, origen: "hoja_" + rol }).select("id, activo").single();
        if (ins.error) { informe.conflictos.push(`${f.correo}: ${ins.error.message}`); continue; }
        p = ins.data; informe.personasNuevas++;
      }
      if (staff.has(p.id)) { informe.conflictos.push(`${f.correo} (unidad ${f.unidad}) tiene un rol de la administración: no puede ser ${rol}.`); continue; }
      habilitadas.add(p.id);
      const habil = rol === "propietario" && f.habilitado !== "NO";
      const { data: ya } = await sb.from("accesos").select("id").eq("persona_id", p.id).eq("rol", rol).eq("unidad_id", uid).maybeSingle();
      const cambios = { activo: true, ...(rol === "propietario" ? { habilitado_voto: habil, nombre_voto: f.nombre } : {}) };
      if (ya) await sb.from("accesos").update(cambios).eq("id", ya.id);
      else await sb.from("accesos").insert({ persona_id: p.id, rol, unidad_id: uid, ...cambios });
      if (rol === "propietario") {
        // el derecho a votar de esa unidad es solo de quien figura en la hoja
        await sb.from("accesos").update({ habilitado_voto: false }).eq("rol", "propietario").eq("unidad_id", uid).neq("persona_id", p.id);
        informe.propietarios++;
      } else informe.residentes++;
    }
  };
  await cargar(props, "propietario");
  await cargar(resis, "residente");

  // Acceso al portal: solo hojas + roles de la administracion.
  const permitidos = [...habilitadas, ...staff];
  await sb.from("personas").update({ puede_entrar: false }).eq("puede_entrar", true);
  if (permitidos.length) await sb.from("personas").update({ puede_entrar: true }).in("id", permitidos);
  informe.conAcceso = permitidos.length;
  const { count } = await sb.from("personas").select("id", { count: "exact", head: true }).eq("puede_entrar", false);
  informe.sinAcceso = count || 0;
  return informe;
}
