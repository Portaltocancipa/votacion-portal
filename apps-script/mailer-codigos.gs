// Envio de codigos de acceso por correo para El Portal.
// Se publica como Aplicacion web (Implementar > Nueva implementacion > Aplicacion web,
// ejecutar como "Yo", acceso "Cualquier persona"). La app llama a esta URL con una
// clave compartida; sin la clave no envia nada.
//
// Una sola vez: Configuracion del proyecto > Propiedades de la secuencia de comandos >
// agregar MAILER_SECRET con el mismo valor que en Vercel.
function doPost(e) {
  var salida = ContentService.createTextOutput();
  try {
    var d = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty('MAILER_SECRET');
    if (!secret || d.secret !== secret) return salida.setContent('error: no autorizado');
    if (!/^\S+@\S+\.\S+$/.test(d.to || '')) return salida.setContent('error: correo');
    GmailApp.sendEmail(d.to, d.subject || 'Codigo de acceso', 'Tu codigo de acceso', { htmlBody: d.html, name: 'El Portal de Tocancipa' });
    return salida.setContent('ok');
  } catch (err) {
    return salida.setContent('error: ' + err.message);
  }
}
