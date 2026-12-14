'use strict';
// Favoritos y listas en la web, como en el programa: el corazón de cada tarjeta y de la ficha, «Guardar en una
// lista» en la ficha, la fila «Tus favoritos» de la portada y la página Mis listas. Se guardan en el
// navegador (localStorage), con copia en JSON para llevarlas a otro navegador. Va en todas las páginas.
(function () {
  const CLAVE = 'listas';
  const FAV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.6 4 7 4c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8C19.5 15.4 12 20 12 20z"/></svg>';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const $ = id => document.getElementById(id);
  // Cómo llegar a la raíz del sitio desde esta página: lo dice el enlace del icono.
  const icono = document.querySelector('link[rel="icon"]');
  const RAIZ = icono ? icono.getAttribute('href').replace(/icono\.svg$/, '') : '';
  // Las rutas de las fichas de esta web («juego/snes/chrono-trigger/»). Lo que no lo sea (una copia de las
  // listas preparada con «javascript:…») no se enlaza: en la portada RAIZ está vacía y se ejecutaría al pulsar.
  const RUTA_FICHA = /^juego\/[a-z0-9-]+\/[a-z0-9-]+\/$/;
  const nuevoId = () => 'l' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  let datos = cargar();
  function cargar() {
    try {
      const d = JSON.parse(localStorage.getItem(CLAVE) || 'null');
      if (d && Array.isArray(d.listas)) return d;
    } catch (e) { }
    return {v: 1, listas: [{id: 'fav', nombre: 'Favoritos', juegos: []}]};
  }
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(datos)); }
    catch (e) { aviso('No se ha podido guardar en este navegador (¿ventana privada o sin espacio?).'); }
  }
  const lista = id => datos.listas.find(l => l.id === id);
  function fav() {
    let f = lista('fav');
    if (!f) { f = {id: 'fav', nombre: 'Favoritos', juegos: []}; datos.listas.unshift(f); }
    return f;
  }
  const enLista = (l, r) => l.juegos.some(j => j.r === r);

  function aviso(texto) {
    let t = $('aviso-listas');
    if (!t) { t = document.createElement('div'); t.id = 'aviso-listas'; t.className = 'aviso-flot'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = texto;
    t.classList.add('ver');
    clearTimeout(t._t);
    t._t = setTimeout(() => t.classList.remove('ver'), 2600);
  }

  // Lo que se guarda de un juego: su página, el título, el sistema y hasta tres direcciones de portada
  // (absolutas, para que valgan desde cualquier página).
  function datosDe(el) {
    let p = el.dataset.port ? el.dataset.port.split(' ') : [];
    if (!p.length) {
      const img = el.querySelector('img');
      if (img) p = [img.getAttribute('src'), ...(img.dataset.alt || '').split(' ')];
    }
    p = p.filter(Boolean).map(u => { try { return new URL(u, location.href).href; } catch (e) { return ''; } }).filter(Boolean).slice(0, 3);
    return {r: el.dataset.ruta, t: el.dataset.titulo || '', s: el.dataset.sis || '', sn: el.dataset.sisn || el.dataset.sis || '', p};
  }

  function alternarFav(el) {
    const j = datosDe(el), f = fav();
    const i = f.juegos.findIndex(x => x.r === j.r);
    if (i >= 0) f.juegos.splice(i, 1); else f.juegos.unshift(j);
    guardar();
    if (i < 0) contarFav(j.r);
    marcar();
    aviso(i >= 0 ? `Quitado de Favoritos: ${j.t}` : `Guardado en Favoritos: ${j.t}`);
    if ($('listas')) pintarListas();
  }

  // Cuántas veces se guarda cada juego en Favoritos: al guardarlo se manda a GoatCounter el evento anónimo
  // «favorito-<sistema>/<juego>», una sola vez por navegador y juego (los ya contados se apuntan aparte, así que
  // quitarlo y volver a ponerlo no suma). La web lee esas cifras cada día y las pone en la ficha (tools/web.py,
  // favoritos_fichas). Sin GoatCounter (bloqueado, o aún sin cargar) no se manda nada ni se apunta como contado.
  const CONTADOS = 'favoritos-contados';
  function contados() {
    try {
      const c = JSON.parse(localStorage.getItem(CONTADOS) || '[]');
      if (Array.isArray(c)) return c;
    } catch (e) { }
    return [];
  }
  function contarFav(r) {
    const gc = window.goatcounter;
    if (!RUTA_FICHA.test(r || '') || !gc || typeof gc.count !== 'function') return false;
    const c = contados();
    if (c.includes(r)) return false;
    gc.count({path: 'favorito-' + r.slice('juego/'.length, -1), title: 'Guardado en Favoritos', event: true});
    c.push(r);
    try { localStorage.setItem(CONTADOS, JSON.stringify(c)); } catch (e) { }
    return true;
  }
  // Los favoritos de antes de que empezara la cuenta (o de otra pestaña) también cuentan: unos pocos en cada
  // página, separados, para no mandar de golpe los de quien tenga muchos.
  function contarPendientes() {
    const c = contados();
    const pend = fav().juegos.map(j => j.r).filter(r => RUTA_FICHA.test(r || '') && !c.includes(r)).slice(0, 5);
    pend.forEach((r, k) => setTimeout(() => contarFav(r), k * 400));
  }

  // Corazones al día (también los de las tarjetas que llegan después, por el observador de abajo).
  function marcar() {
    const f = fav();
    document.querySelectorAll('[data-ruta]').forEach(el => {
      const b = el.querySelector('.fav');
      if (!b) return;
      const on = enLista(f, el.dataset.ruta);
      b.setAttribute('aria-pressed', on);
      b.title = on ? 'Quitar de Favoritos' : 'Añadir a Favoritos';
      b.setAttribute('aria-label', b.title);
    });
    const nav = $('nav-listas');
    if (nav) nav.textContent = f.juegos.length ? `Mis listas (${f.juegos.length})` : 'Mis listas';
  }

  function tarjeta(j, quitarDe) {
    const img = j.p && j.p.length ? `<img loading="lazy" src="${esc(j.p[0])}" data-alt="${esc(j.p.slice(1).join(' '))}" alt="" referrerpolicy="no-referrer" onerror="sig(this)" onload="this.classList.add('ok')">` : '';
    return `<li class="tarjeta${quitarDe ? ' con-acc' : ''}" data-ruta="${esc(j.r)}" data-sis="${esc(j.s)}" data-sisn="${esc(j.sn)}" data-titulo="${esc(j.t)}" data-port="${esc((j.p || []).join(' '))}">
      <a href="${esc(RAIZ + (RUTA_FICHA.test(j.r) ? j.r : ''))}"><span class="port${img ? '' : ' sin'}">${img}<span class="ph">${esc(j.t)}</span></span><span class="cuerpo"><span class="t">${esc(j.t)}</span><span class="m">${esc(j.sn || j.s)}</span></span></a>
      ${quitarDe ? `<div class="acc"><button type="button" class="btn" data-quitar="${esc(quitarDe)}" data-r="${esc(j.r)}">Quitar</button></div>` : ''}
      <button type="button" class="fav" aria-pressed="false" aria-label="Añadir a Favoritos">${FAV}</button></li>`;
  }

  // ---------------------------------------------------------------- «Guardar en una lista» (ficha del juego)
  function menuListas(boton) {
    const el = boton.closest('[data-ruta]');
    let m = $('menu-listas');
    if (m) { m.remove(); return; }
    m = document.createElement('div');
    m.id = 'menu-listas';
    m.className = 'menu-listas';
    const r = el.dataset.ruta;
    const pinta = () => {
      m.innerHTML = `<p class="muted">Guardar en…</p>${datos.listas.map(l => `<label><input type="checkbox" data-lista="${esc(l.id)}" ${enLista(l, r) ? 'checked' : ''}> ${esc(l.nombre)}</label>`).join('')}
        <form class="nueva"><input type="text" placeholder="Nueva lista" aria-label="Nombre de la lista nueva" maxlength="40"><button class="btn" type="submit">Crear</button></form>`;
    };
    pinta();
    boton.after(m);
    m.addEventListener('change', e => {
      const l = lista(e.target.dataset.lista);
      if (!l) return;
      const i = l.juegos.findIndex(x => x.r === r);
      if (e.target.checked && i < 0) l.juegos.unshift(datosDe(el));
      if (!e.target.checked && i >= 0) l.juegos.splice(i, 1);
      guardar();
      marcar();
      aviso(e.target.checked ? `Guardado en ${l.nombre}` : `Quitado de ${l.nombre}`);
    });
    m.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      const nombre = m.querySelector('input[type="text"]').value.trim();
      if (!nombre) return;
      const l = {id: nuevoId(), nombre, juegos: [datosDe(el)]};
      datos.listas.push(l);
      guardar();
      pinta();
      aviso(`Lista «${nombre}» creada con este juego.`);
    });
    setTimeout(() => document.addEventListener('click', function fuera(e) {
      if (!m.contains(e.target) && e.target !== boton) { m.remove(); document.removeEventListener('click', fuera); }
    }), 0);
  }

  // ---------------------------------------------------------------- página Mis listas
  function pintarListas() {
    const c = $('listas');
    if (!c) return;
    const total = datos.listas.reduce((n, l) => n + l.juegos.length, 0);
    c.innerHTML = datos.listas.map(l => `<section class="lista-b" data-lista="${esc(l.id)}">
      <div class="lista-h"><h2>${esc(l.nombre)}</h2><span class="muted">${l.juegos.length === 1 ? '1 juego' : l.juegos.length + ' juegos'}</span>
        ${l.id === 'fav' ? '' : `<button type="button" class="btn ghost" data-renombrar="${esc(l.id)}">Cambiar el nombre</button><button type="button" class="btn ghost" data-borrar="${esc(l.id)}">Borrar la lista</button>`}</div>
      ${l.juegos.length ? `<ul class="tarjetas">${l.juegos.map(j => tarjeta(j, l.id)).join('')}</ul>`
        : `<p class="muted">${l.id === 'fav' ? 'Todavía no tienes favoritos. Pulsa el corazón de cualquier juego para guardarlo aquí.' : 'Esta lista está vacía. En la ficha de un juego, pulsa «Guardar en una lista».'}</p>`}
    </section>`).join('') + `
    <section class="lista-b"><div class="lista-h"><h2>Nueva lista</h2></div>
      <form class="nueva" id="nueva-lista"><input type="text" placeholder="Nombre de la lista" aria-label="Nombre de la lista" maxlength="40"><button class="btn" type="submit">Crear</button></form></section>
    <section class="lista-b"><div class="lista-h"><h2>Copia de seguridad</h2></div>
      <p class="muted">Las listas viven en este navegador. Descarga una copia para llevarlas a otro o por si borras los datos del navegador.</p>
      <div class="acciones-l"><button type="button" class="btn" id="exportar" ${total ? '' : 'disabled'}>Descargar copia (JSON)</button><label class="btn">Restaurar copia <input type="file" id="importar" accept=".json,application/json" hidden></label></div></section>`;
    marcar();
    c.querySelectorAll('[data-quitar]').forEach(b => b.onclick = () => {
      const l = lista(b.dataset.quitar);
      if (!l) return;
      l.juegos = l.juegos.filter(j => j.r !== b.dataset.r);
      guardar(); pintarListas();
    });
    c.querySelectorAll('[data-renombrar]').forEach(b => b.onclick = () => {
      const l = lista(b.dataset.renombrar);
      const nombre = prompt('Nombre de la lista', l.nombre);
      if (nombre && nombre.trim()) { l.nombre = nombre.trim().slice(0, 40); guardar(); pintarListas(); }
    });
    c.querySelectorAll('[data-borrar]').forEach(b => b.onclick = () => {
      const l = lista(b.dataset.borrar);
      if (confirm(`¿Borrar la lista «${l.nombre}»${l.juegos.length ? ` con sus ${l.juegos.length} juegos` : ''}?`)) {
        datos.listas = datos.listas.filter(x => x.id !== l.id); guardar(); pintarListas();
      }
    });
    $('nueva-lista').onsubmit = e => {
      e.preventDefault();
      const nombre = e.target.querySelector('input').value.trim();
      if (!nombre) return;
      datos.listas.push({id: nuevoId(), nombre: nombre.slice(0, 40), juegos: []});
      guardar(); pintarListas();
    };
    $('exportar').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 1)], {type: 'application/json'}));
      a.download = `biblioteca-listas-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    $('importar').onchange = async e => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (!d || !Array.isArray(d.listas)) throw new Error('no es una copia de las listas');
        // Se juntan con las que ya hay: la misma lista (por nombre) suma sus juegos sin repetir.
        for (const l of d.listas) {
          if (!l || !Array.isArray(l.juegos)) continue;
          let mia = l.id === 'fav' ? fav() : datos.listas.find(x => x.id !== 'fav' && x.nombre === l.nombre);
          if (!mia) { mia = {id: nuevoId(), nombre: String(l.nombre || 'Lista').slice(0, 40), juegos: []}; datos.listas.push(mia); }
          // Solo rutas de fichas de esta web (RUTA_FICHA).
          for (const j of l.juegos) if (j && typeof j.r === 'string' && RUTA_FICHA.test(j.r) &&!enLista(mia, j.r)) mia.juegos.push({r: j.r, t: String(j.t || ''), s: String(j.s || ''), sn: String(j.sn || ''), p: Array.isArray(j.p) ? j.p.filter(u => /^https?:\/\//.test(u)).slice(0, 3) : []});
        }
        guardar(); pintarListas(); aviso('Copia restaurada.');
      } catch (err) { aviso('No se pudo leer la copia: ' + err.message); }
      e.target.value = '';
    };
  }

  // ---------------------------------------------------------------- portada: Tus favoritos
  function favoritosInicio() {
    const c = $('favoritos-inicio');
    if (!c) return;
    const f = fav();
    if (!f.juegos.length) { c.innerHTML = ''; return; }
    c.innerHTML = `<section class="bloque"><div class="lista-h"><h2>Tus favoritos</h2><a class="suave" href="${esc(RAIZ)}mis-listas/">Mis listas</a></div>
      <ul class="tarjetas">${f.juegos.slice(0, 12).map(j => tarjeta(j)).join('')}</ul></section>`;
  }

  // ---------------------------------------------------------------- ficha: ¿te ha servido?
  // Al pulsar el enlace de una traducción en la ficha (su página o su descarga), si el juego no está en Favoritos se
  // pregunta «¿Te ha servido? Guárdalo en Favoritos». Una sola vez por juego y navegador, y nunca sin poder apuntarlo.
  const PREGUNTADOS = 'favoritos-preguntados';
  const DESCARGA = '.trad a.btn:not(.tienda)';
  function preguntados() {
    try {
      const p = JSON.parse(localStorage.getItem(PREGUNTADOS) || '[]');
      if (Array.isArray(p)) return p;
    } catch (e) { }
    return [];
  }
  function cerrarPregunta() {
    const c = $('pregunta-fav');
    if (!c) return;
    c.classList.remove('ver');
    setTimeout(() => c.remove(), 250);
  }
  function preguntarFav() {
    const el = document.querySelector('.juego-acciones[data-ruta]');
    const r = el && el.dataset.ruta;
    if (!RUTA_FICHA.test(r || '') || enLista(fav(), r) || $('pregunta-fav')) return;
    const p = preguntados();
    if (p.includes(r)) return;
    p.push(r);
    try { localStorage.setItem(PREGUNTADOS, JSON.stringify(p.slice(-500))); } catch (e) { return; }
    const c = document.createElement('div');
    c.id = 'pregunta-fav';
    c.className = 'pregunta-fav';
    c.setAttribute('role', 'dialog');
    c.setAttribute('aria-label', 'Guardar en Favoritos');
    c.innerHTML = `<p>¿Te ha servido? Guárdalo en Favoritos</p>
      <button type="button" class="btn primario" data-pregunta="si">${FAV}Guardar en Favoritos</button>
      <button type="button" class="btn ghost" data-pregunta="no">Ahora no</button>`;
    document.body.append(c);
    requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('ver')));
  }
  function respuesta(boton) {
    const el = document.querySelector('.juego-acciones[data-ruta]');
    if (boton.dataset.pregunta === 'si' && el && !enLista(fav(), el.dataset.ruta)) alternarFav(el);
    cerrarPregunta();
  }

  // ---------------------------------------------------------------- lo que dicen los jugadores
  // Dos preguntas en cada traducción de la ficha (tools/web.py, votos_html): hasta dónde has jugado con ella y si
  // encontraste fallos. Cada respuesta es el evento anónimo «voto-<sistema>/<juego>/<grupo>/<respuesta>» de
  // GoatCounter, una sola vez por navegador, traducción y pregunta. La web suma las cifras cada día (votos_fichas).
  const VOTADOS = 'votos-dados';
  function votados() {
    try {
      const v = JSON.parse(localStorage.getItem(VOTADOS) || '{}');
      if (v && typeof v === 'object' && !Array.isArray(v)) return v;
    } catch (e) { }
    return {};
  }
  function marcarVotos() {
    const v = votados();
    document.querySelectorAll('.voto[data-voto]').forEach(c => {
      c.querySelectorAll('.voto-q').forEach(q => {
        const r = v[c.dataset.voto + '|' + q.dataset.q];
        q.classList.toggle('hecho', !!r);
        q.querySelectorAll('button[data-r]').forEach(b => {
          b.setAttribute('aria-pressed', b.dataset.r === r);
          b.disabled = !!r;
          let s = b.querySelector('.voto-mia');
          if (b.dataset.r === r && !s) {
            s = document.createElement('span');
            s.className = 'sr voto-mia';
            s.textContent = ' (tu respuesta)';
            b.querySelector('.voto-t').append(s);
          }
        });
      });
      // Pie: invitación mientras falte alguna pregunta por contestar; si ya están las dos, las gracias.
      const g = c.querySelector('.voto-gracias');
      if (g && !g.dataset.fijo && c.querySelectorAll('.voto-q:not(.hecho)').length === 0)
        g.textContent = '¡Gracias por contestar!';
    });
  }
  function votar(b) {
    const c = b.closest('.voto[data-voto]'), q = b.closest('.voto-q');
    if (!c || !q) return;
    const k = c.dataset.voto + '|' + q.dataset.q, v = votados();
    if (v[k]) return;
    const gc = window.goatcounter, g = c.querySelector('.voto-gracias');
    if (!gc || typeof gc.count !== 'function') {
      g.textContent = 'No se ha podido enviar tu respuesta: puede que un bloqueador de anuncios lo impida.';
      return;
    }
    gc.count({path: 'voto-' + c.dataset.voto + '/' + b.dataset.r, title: b.textContent, event: true});
    v[k] = b.dataset.r;
    try { localStorage.setItem(VOTADOS, JSON.stringify(v)); } catch (e) { }
    marcarVotos();
    g.dataset.fijo = '1';
    g.textContent = '¡Gracias! Tu respuesta se suma a la ficha en un día como mucho.';
    if (b.dataset.r === 'textos' || b.dataset.r === 'cuelga') {
      const a = document.querySelector('.juego-acciones a[href^="mailto:"]');
      if (a) {
        g.append(' ¿Nos cuentas qué pasa y en qué parte? ');
        const l = document.createElement('a');
        l.href = a.href;
        l.textContent = 'Avisar de un problema';
        g.append(l);
        g.append('; se lo haremos llegar a su autor si podemos.');
      }
    }
  }

  // ---------------------------------------------------------------- arranque
  document.addEventListener('click', e => {
    const vb = e.target.closest('.voto button[data-r]');
    if (vb) { votar(vb); return; }
    const b = e.target.closest('.fav');
    if (b) {
      e.preventDefault();
      const el = b.closest('[data-ruta]');
      if (el) alternarFav(el);
      return;
    }
    const q = e.target.closest('[data-pregunta]');
    if (q) { respuesta(q); return; }
    if (e.target.closest(DESCARGA)) setTimeout(preguntarFav, 400);
    const g = e.target.closest('#guardar-lista');
    if (g) { e.preventDefault(); menuListas(g); }
  });
  // Abrir el enlace con el botón central también es una descarga; Escape cierra la pregunta.
  document.addEventListener('auxclick', e => { if (e.button === 1 && e.target.closest(DESCARGA)) setTimeout(preguntarFav, 400); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrarPregunta(); });
  const listo = () => {
    favoritosInicio();
    pintarListas();
    marcar();
    marcarVotos();
    setTimeout(contarPendientes, 3000);  // con tiempo para que cargue estadisticas.js, que va con async
    // Las tarjetas que pinta JavaScript más tarde (buscador, Mis juegos) también llevan corazón.
    let t = null;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(marcar, 50); }).observe(document.body, {childList: true, subtree: true});
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', listo); else listo();
  window.Listas = {datos: () => datos};
})();
