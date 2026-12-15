import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { auditar, contexto } from "@/lib/contexto";
import { resultadosVotacion } from "@/lib/resultadosVotacion";

// Excel con el resumen y el detalle de las respuestas. ?id= una encuesta; sin id, todas.
export async function GET(req: NextRequest) {
  const c = await contexto(req);
  if (!c?.votaciones) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const id = req.nextUrl.searchParams.get("id") || undefined;
  const lista = await resultadosVotacion(id);
  if (!lista.length) return NextResponse.json({ error: "No encontrada" }, { status: 404 });

  const resumen: (string | number)[][] = [["Pregunta", "Opción", "Votos (unidades)", "Porcentaje", "Unidades que votaron", "Unidades habilitadas", "Faltan"]];
  lista.forEach((e) => e.opciones.forEach((o) => resumen.push([e.pregunta, o.opcion, o.votos, o.porcentaje + "%", e.unidadesVotaron, e.totalUnidades, e.faltan])));
  const detalle: (string | number)[][] = [["Pregunta", "Votante", "Unidades", "Votos", "Respuesta", "Fecha"]];
  lista.forEach((e) => e.detalle.forEach((d) => detalle.push([e.pregunta, d.nombre, d.unidades, d.cantidad, d.opciones.join(" | "), new Date(d.fecha).toLocaleString("es-CO", { timeZone: "America/Bogota" })])));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(resumen), "Resumen");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(detalle), "Detalle");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  await auditar(c.personaId, "encuesta.descargar", { id: id || "todas" });
  return new NextResponse(new Uint8Array(buf), { headers: {
    "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition": `attachment; filename="resultados-votaciones${id ? "" : "-todas"}.xlsx"`,
  } });
}
