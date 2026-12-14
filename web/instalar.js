'use strict';
// La web como app en el móvil (14-12-2026). Va en todas las páginas (lo mete pagina() en tools/web.py):
//
// - Pone en marcha el service worker (sw.js), que es lo que permite instalarla y recibir ROMs compartidas.
// - En el móvil enseña los recuadros [data-instalar]: con el botón «Instalar la app» donde el navegador lo ofrece
//   (Chrome, Edge, Samsung Internet), o cómo hacerlo a mano (iPhone y los demás).
// - En el móvil, los botones de descargar el programa (data-goatcounter-click="descarga-…"), que es para Windows y
//   Linux, llevan a Parchear en el navegador y se cuentan como «movil-descarga-…».
// - Cuenta en GoatCounter: app-movil/abierta (la app instalada abierta, una vez por sesión), app-movil/instalar
//   (botón pulsado), app-movil/instalada y app-movil/compartido (lo cuenta parchear.js).
(() => {
  const yo = document.currentScript && document.currentScript.src;
  if (!yo) return;
  const raiz = new URL('./', yo).href;
  const html = document.documentElement;
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const movil = ios || /Android|Mobile/i.test(ua);
  const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (movil) html.classList.add('movil');
  if (app) html.classList.add('en-app');

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
    navigator.serviceWorker.register(raiz + 'sw.js').catch(() => { });

  // estadisticas.js va con async: si aún no ha cargado, se espera un poco.
  function cuenta(ev, n = 0) {
    const gc = window.goatcounter;
    if (gc && gc.count) { try { gc.count({path: 'app-movil/' + ev, title: ev, event: true}); } catch (e) { } }
    else if (n < 20) setTimeout(() => cuenta(ev, n + 1), 500);
  }
  window.cuentaAppMovil = cuenta;

  if (app) {
    try { if (!sessionStorage.getItem('app-movil')) { sessionStorage.setItem('app-movil', '1'); cuenta('abierta'); } } catch (e) { }
  }

  if (!movil) return;

  // Los botones del programa para Windows y Linux, en el móvil: a Parchear.
  function botonesDescarga() {
    for (const a of document.querySelectorAll('a[data-goatcounter-click^="descarga-"]')) {
      const clic = a.dataset.goatcounterClick;
      if (/-linux$/.test(clic)) { a.style.display = 'none'; continue; }
      a.href = raiz + 'parchear/';
      a.dataset.goatcounterClick = 'movil-' + clic;
      a.title = 'El programa es para Windows y Linux; en el móvil, la web parchea tu ROM en el navegador';
      a.textContent = clic === 'descarga-cabecera' ? 'Parchear' : 'Parchear en el móvil';
    }
  }

  let aviso = null;
  function mostrar(modo) {
    if (app) return;
    for (const c of document.querySelectorAll('[data-instalar]')) { c.hidden = false; c.dataset.modo = modo; }
  }
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); aviso = e; mostrar('boton'); });
  window.addEventListener('appinstalled', () => {
    cuenta('instalada');
    for (const c of document.querySelectorAll('[data-instalar]')) c.hidden = true;
  });
  document.addEventListener('click', async e => {
    const b = e.target.closest && e.target.closest('[data-instalar-boton]');
    if (!b || !aviso) return;
    cuenta('instalar');
    const p = aviso;
    aviso = null;
    p.prompt();
    try { await p.userChoice; } catch (err) { }
  });

  function listo() {
    botonesDescarga();
    if (ios) mostrar('ios');
    // Firefox y otros no ofrecen el botón: si en unos segundos el navegador no lo ha dado, se explica a mano.
    else setTimeout(() => { if (!aviso) mostrar('manual'); }, 2500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', listo); else listo();
})();
