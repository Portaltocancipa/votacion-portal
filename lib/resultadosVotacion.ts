import { getSupabase } from "@/lib/supabase";

export interface ResultadoEncuesta {
  id: string; pregunta: string; tipo: string; activa: boolean; creada: string;
  opciones: { opcion: string; votos: number; porcentaje: number }[];
  personasHanVotado: number; unidadesVotaron: number; totalUnidades: number; faltan: number;
  detalle: { nombre: string; unidades: string; opciones: string[]; cantidad: number; fecha: string }[];
}

// Resultados ponderados por unidad (cada unidad habilitada = 1 voto). Total = unidades habilitadas en la base.
export async function resultadosVotacion(id?: string): Promise<ResultadoEncuesta[]> {
  const sb = getSupabase();
  const [{ count }, { data: encs }] = await Promise.all([
    sb.from("accesos").select("id", { count: "exact", head: true }).eq("rol", "propietario").eq("activo", true).eq("habilitado_voto", true),
    id ? sb.from("encuestas").select("*").eq("id", id) : sb.from("encuestas").select("*").order("created_at", { ascending: false }),
  ]);
  const total = count || 0;
  const out: ResultadoEncuesta[] = [];
  for (const e of encs ?? []) {
    const { data: rs } = await sb.from("respuestas_encuesta").select("*").eq("encuesta_id", e.id).order("created_at", { ascending: false });
    const opcs: string[] = Array.isArray(e.opciones) ? e.opciones : [];
    const conteo: Record<string, number> = {};
    opcs.forEach((o) => { conteo[o] = 0; });
    let unidades = 0;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const r of (rs ?? []) as any[]) {
      const peso = r.cantidad || 1;
      unidades += peso;
      (r.opciones_elegidas ?? []).forEach((o: string) => { conteo[o] = (conteo[o] || 0) + peso; });
    }
    const base = unidades || 1;
    out.push({
      id: e.id, pregunta: e.pregunta, tipo: e.tipo, activa: e.activa, creada: e.created_at,
      opciones: Object.entries(conteo).map(([opcion, votos]) => ({ opcion, votos, porcentaje: Math.round((votos / base) * 1000) / 10 })),
      personasHanVotado: (rs ?? []).length, unidadesVotaron: unidades, totalUnidades: total, faltan: Math.max(0, total - unidades),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      detalle: ((rs ?? []) as any[]).map((r) => {
        let un = "";
        try { un = (JSON.parse(r.unidad) as { unidad: string }[]).map((d) => d.unidad).join(", "); } catch { un = String(r.unidad || ""); }
        return { nombre: r.nombre, unidades: un, opciones: r.opciones_elegidas ?? [], cantidad: r.cantidad || 1, fecha: r.created_at };
      }),
    });
  }
  return out;
}
