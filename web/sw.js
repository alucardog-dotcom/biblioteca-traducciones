'use strict';
// El service worker de la web (14-12-2026): lo que hace falta para instalarla como app en el móvil (PWA).
//
// - Red primero, siempre: las páginas y los ficheros de Parchear se piden a la red, y solo si no hay conexión se sirve
//   la última copia guardada. Así nunca se queda nadie con una web vieja.
// - Solo guarda las páginas que se visitan (las últimas MAX_PAGINAS) y lo que usa Parchear; las portadas, las capturas y
//   lo que no es de la propia web no pasan por aquí.
// - Recibe las ROMs que se comparten con la app desde el gestor de archivos de Android (share_target del manifiesto):
//   las deja en la caché «bt-compartido» y abre Parchear, que las recoge (recibirCompartido en parchear.js).
//
// Para cambiar cómo funciona basta con tocar este fichero: el navegador lo vuelve a pedir al abrir cada página y, si
// ha cambiado, lo pone en marcha. VERSION solo hace falta subirla para tirar lo guardado.

const VERSION = 'bt-1';
const COMPARTIDO = 'bt-compartido';
const BASE = new URL(self.registration.scope).pathname;  // «/» en bibliotecadetraducciones.com
const NUCLEO = new Set(['parchear/', 'parchear/motor.js', 'parchear/parchear.js', 'catalogo/parches.json', 'estilo.css', 'listas.js',
  'instalar.js', 'icono.svg', 'manifest.webmanifest'].map(p => BASE + p));
const MAX_PAGINAS = 40;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== VERSION && k !== COMPARTIDO) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (u.origin !== location.origin) return;
  if (r.method === 'POST' && u.pathname === BASE + 'parchear/recibir') { e.respondWith(recibir(r)); return; }
  if (r.method !== 'GET') return;
  const pagina = r.mode === 'navigate';
  if (pagina || NUCLEO.has(u.pathname)) e.respondWith(redPrimero(e, u, pagina));
});

async function redPrimero(e, u, pagina) {
  const clave = u.origin + u.pathname;  // sin ?q=…: una sola copia de cada página
  try {
    const res = await fetch(e.request);
    if (res.ok && res.type === 'basic') {
      const copia = res.clone();
      e.waitUntil(caches.open(VERSION).then(async c => { await c.put(clave, copia); if (pagina) await recortar(c); }).catch(() => {}));
    }
    return res;
  } catch (err) {
    const c = await caches.open(VERSION);
    const guardada = await c.match(clave);
    if (guardada) return guardada;
    if (!pagina) throw err;
    return sinConexion();
  }
}

// Deja solo las últimas MAX_PAGINAS páginas visitadas (lo de NUCLEO no cuenta).
async function recortar(c) {
  const paginas = (await c.keys()).filter(r => !NUCLEO.has(new URL(r.url).pathname));
  for (const r of paginas.slice(0, Math.max(0, paginas.length - MAX_PAGINAS))) await c.delete(r);
}

function sinConexion() {
  return new Response(`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Sin conexión</title><body style="margin:0;padding:32px 20px;background:#0F131A;color:#E8EAEE;font:17px/1.6 system-ui,sans-serif">
<h1 style="font-size:1.4rem">Sin conexión</h1><p>Esta página no está guardada en el móvil. Vuelve a intentarlo cuando tengas internet.</p>
<p><a style="color:#F2C94C" href="${BASE}parchear/">Ir a Parchear</a></p></body></html>`, {headers: {'Content-Type': 'text/html; charset=utf-8'}});
}

// Una ROM compartida con la app: se guarda tal cual (sigue siendo del móvil, nada sale de él) y se abre Parchear.
async function recibir(r) {
  try {
    const f = (await r.formData()).getAll('rom').find(x => x && typeof x === 'object');
    if (f) {
      const c = await caches.open(COMPARTIDO);
      await c.put(BASE + 'parchear/compartido', new Response(f, {headers: {'Content-Type': 'application/octet-stream', 'X-Nombre': encodeURIComponent(f.name || 'rom')}}));
    }
  } catch (e) { }
  return Response.redirect(BASE + 'parchear/?compartido=1', 303);
}
