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


// ---------------------------------------------------------------------------------------
// Documentos: lee la carpeta publica de Drive y devuelve su arbol (carpetas y archivos).
// La app lo pide con GET ?accion=documentos&secret=... (la misma clave MAILER_SECRET).
// Para cambiar la carpeta que se muestra, cambia este ID.
var CARPETA_DOCUMENTOS = '12tO7kC6Vf3Z_PbTR_imCYH6ZsBMt5MgK'; // "4 Documentos y Circulares 2026 Publico"

function doGet(e) {
  var p = (e && e.parameter) || {};
  var secret = PropertiesService.getScriptProperties().getProperty('MAILER_SECRET');
  if (!secret || p.secret !== secret) return json_({ error: 'no autorizado' });
  if (p.accion === 'documentos') {
    var cache = CacheService.getScriptCache();
    var guardado = cache.get('docs_v1');
    if (guardado) return ContentService.createTextOutput(guardado).setMimeType(ContentService.MimeType.JSON);
    var texto = JSON.stringify(arbol_(DriveApp.getFolderById(CARPETA_DOCUMENTOS), 0));
    if (texto.length < 90000) cache.put('docs_v1', texto, 300);
    return ContentService.createTextOutput(texto).setMimeType(ContentService.MimeType.JSON);
  }
  return json_({ error: 'accion no valida' });
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function arbol_(carpeta, nivel) {
  var nodo = { id: carpeta.getId(), nombre: carpeta.getName(), carpetas: [], archivos: [] };
  var subs = carpeta.getFolders();
  while (subs.hasNext()) {
    var f = subs.next();
    nodo.carpetas.push(nivel < 3 ? arbol_(f, nivel + 1) : { id: f.getId(), nombre: f.getName(), carpetas: [], archivos: [] });
  }
  var archivos = carpeta.getFiles();
  while (archivos.hasNext()) {
    var a = archivos.next();
    nodo.archivos.push({ id: a.getId(), nombre: a.getName(), tipo: a.getMimeType(), url: a.getUrl(), modificado: a.getLastUpdated().toISOString(), tamano: a.getSize() });
  }
  nodo.carpetas.sort(function (x, y) { return x.nombre.localeCompare(y.nombre); });
  nodo.archivos.sort(function (x, y) { return y.modificado.localeCompare(x.modificado); });
  return nodo;
}


// Se corre UNA vez a mano desde el editor para que Google pida el permiso de Drive.
function autorizarDrive() {
  var c = DriveApp.getFolderById(CARPETA_DOCUMENTOS);
  Logger.log('Carpeta: ' + c.getName());
}
