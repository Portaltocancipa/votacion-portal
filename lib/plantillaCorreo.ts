// Plantilla de correo del portal (mismo estilo de los avisos de Propiedata): tarjeta blanca,
// saludo, mensaje corto, boton amarillo, pie con ayuda.
export const APP_URL = "https://elportaldetocancipa.vercel.app";

export function esc(t: string): string {
  return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function plantillaCorreo(p: { saludo: string; mensaje: string; boton?: { texto: string; url: string }; cita?: string }): string {
  const boton = p.boton
    ? `<div style="margin-top:16px"><a href="${p.boton.url}" style="display:inline-block;background:#edbd4d;color:#000;text-decoration:none;border-radius:8px;padding:13px 28px;font-family:Helvetica,Arial,sans-serif;font-size:14px;letter-spacing:1px">${esc(p.boton.texto)}</a></div>`
    : "";
  const cita = p.cita
    ? `<div style="margin:14px 0 0;padding:12px 14px;background:#f6f4ef;border-radius:8px;font-size:14px;line-height:22px;color:#333;white-space:pre-wrap">${esc(p.cita)}</div>`
    : "";
  return `<div style="background:#d6d6d5;padding:0"><div style="max-width:700px;margin:0 auto;background:#fff;font-family:Helvetica,Arial,sans-serif">
  <div style="padding:22px 26px 0;text-align:center"><div style="display:inline-block;font-size:15px;font-weight:800;color:#1B5E20;letter-spacing:.04em">AGRUPACIÓN EL PORTAL</div><div style="font-size:12px;color:#777">Tocancipá</div></div>
  <div style="padding:30px 38px 34px;color:#595959;font-size:16px;line-height:28px">
    <span style="color:#000;font-weight:700">${esc(p.saludo)}</span><br><br>${p.mensaje}${cita}${boton}
    <br><br>Saludos,<br>Agrupación El Portal<br><br>
    <i style="color:#8c8c8c;font-size:13px;line-height:20px">Mensaje automático enviado desde el portal de la copropiedad. Entra y escríbele a tu administración en la sección de solicitudes (PQR).</i>
  </div>
  <div style="background:#efefef;padding:20px 16px;text-align:center;color:#000;font-size:14px">Portal de la copropiedad: <a href="${APP_URL}" style="color:#009eb7">${APP_URL.replace("https://", "")}</a></div>
</div></div>`;
}
