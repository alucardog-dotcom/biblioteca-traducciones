'use strict';
// Buscador del catálogo: carga juegos.json ([título, sistema, ruta, traducciones, un clic, palabras, portada])
// y filtra mientras escribes, sin distinguir acentos ni mayúsculas. Los juegos salen como tarjetas con su
// portada, como en el programa. La búsqueda queda en el enlace (?q=).
(function () {
  const q = document.getElementById('q'), s = document.getElementById('s'), res = document.getElementById('res');
  const cuenta = document.getElementById('cuenta'), mas = document.getElementById('mas');
  const POR_VEZ = 60;
  let juegos = [], hallados = [], vistos = 0;
  const norm = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const esc = t => String(t).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const num = n => n.toLocaleString('es-ES');
  // «IA» en la portada si todas las traducciones del juego son con IA (bit 2 de las banderas: alguna sin IA), como en web.py.
  const IA = '<span class="ia-port" title="Traducción hecha con IA o traducción automática">IA</span>';
  const soloIA = j => j[7] != null && !(j[7] & 2);
  const FAV = '<button type="button" class="fav" aria-pressed="false" aria-label="Añadir a Favoritos"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20s-7.5-4.6-9.3-9.2C1.4 7.4 3.6 4 7 4c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.6 3.4 4.3 6.8C19.5 15.4 12 20 12 20z"/></svg></button>';

  // Las direcciones de la portada, en el orden en que se prueban (las mismas que hace web.py para las
  // páginas): la puesta a mano; la de Steam, la del catálogo y la cabecera de Steam; o la de libretro, la
  // del catálogo y la pantalla de título.
  function portadas(spec) {
    if (!spec) return [];
    const tipo = spec[0], resto = spec.slice(2).split('|');
    if (tipo === 'm') return ['../' + resto[0]];
    if (tipo === 'u') return [resto[0]];
    if (tipo === 's') {
      const st = 'https://cdn.cloudflare.steamstatic.com/steam/apps/' + encodeURIComponent(resto[0]) + '/';
      return [st + 'library_600x900.jpg', resto[1], st + 'header.jpg'].filter(Boolean);
    }
    const [sis, t, nombre, pu] = resto;
    const alt = t === 'Named_Boxarts' ? 'Named_Titles' : 'Named_Snaps';
    // De GitHub: thumbnails.libretro.com se quedó vacío el 20-11-2026 (ver libretro_url() en tools/web.py).
    const thumb = tt => 'https://raw.githubusercontent.com/libretro-thumbnails/' + encodeURIComponent(sis.replace(/ /g, '_')) + '/HEAD/' + tt + '/' + encodeURIComponent(nombre.replace(/[&*/:`<>?\\|"]/g, '_')) + '.png';
    return [thumb(t), pu, thumb(alt)].filter(Boolean);
  }

  function tarjeta(j) {
    const urls = portadas(j[6]);
    const img = urls.length ? `<img loading="lazy" src="${esc(urls[0])}" data-alt="${esc(urls.slice(1).join(' '))}" alt="" referrerpolicy="no-referrer" onerror="sig(this)" onload="this.classList.add('ok')">` : '';
    const meta = [esc(SYS[j[1]] || j[1]), j[3] > 1 ? `${j[3]} traducciones` : '', j[4] ? '<b>Un clic</b>' : ''].filter(Boolean).join(' · ');
    return `<li class="tarjeta" data-ruta="${esc(j[2])}" data-sis="${esc(j[1])}" data-sisn="${esc(SYS[j[1]] || j[1])}" data-titulo="${esc(j[0])}"><a href="../${j[2]}"><span class="port${img ? '' : ' sin'}">${img}<span class="ph">${esc(j[0])}</span>${soloIA(j) ? IA : ''}</span>` +
      `<span class="cuerpo"><span class="t">${esc(j[0])}</span><span class="m">${meta}</span></span></a>${FAV}</li>`;
  }

  function pintar() {
    const trozo = hallados.slice(vistos, vistos + POR_VEZ);
    res.insertAdjacentHTML('beforeend', trozo.map(tarjeta).join(''));
    vistos += trozo.length;
    mas.hidden = vistos >= hallados.length;
  }

  // «Todas», «Manuales» o «Con IA» (paso 3 del 12-12-2026): un selector de tres posiciones en lugar del chip «Sin IA».
  // En el enlace sigue siendo f=sinia (los enlaces viejos valen) o f=conia.
  const botonesTipo = document.querySelectorAll('.filtros .seg .chip[data-tipo]');
  let tipo = '';
  // Filtros como en el programa: Un clic, Completas, Sin IA y En Steam (chips), y los juegos para adultos
  // ocultos salvo con el ajuste, que vale para toda la web (clase «adultos» en <html>, de localStorage).
  const filtro = {directa: false, completa: false, steam: false, latino: false, catalan: false, gallego: false, doblaje: false, logros: false};
  const chips = document.querySelectorAll('.filtros .chip[data-f]'), adultos = document.getElementById('adultos');
  let verAdultos = false;
  try { verAdultos = localStorage.getItem('adultos') === '1'; } catch (e) { }
  if (adultos) adultos.checked = verAdultos;
  let ocultos = 0;
  // Índice alfabético: «#» para los que empiezan por un número; con una letra puesta salen por orden alfabético.
  const botonesLetra = document.querySelectorAll('.letras .chip[data-l]');
  let letra = '';
  const inicial = n => { const c = n.replace(/^[^a-z0-9]+/, '').charAt(0); return c >= 'a' && c <= 'z' ? c : '#'; };

  // Una palabra de 4 letras o más vale también escrita junta: «megaman» encuentra «Mega Man», «spiderman» encuentra
  // «Spider-Man» y «xmen», «X-Men». Las cortas no, para no casar trozos de dos palabras («aman» en «mega man»).
  const junto = t => t.replace(/[^a-z0-9]+/g, '');
  const casa = (p, t, tj) => t.includes(p) || (p.length >= 4 && tj.includes(p));

  function filtrar() {
    const palabras = norm(q.value).split(/[^a-z0-9]+/).filter(Boolean);
    ocultos = 0;
    hallados = juegos.filter(j => {
      if (s.value && j[1] !== s.value) return false;
      if (letra && j.l !== letra) return false;
      if (!palabras.every(p => casa(p, j.t, j.tj))) return false;
      const b = j[7] || 0;
      if ((filtro.directa && !j[4]) || (filtro.completa && !(b & 1)) || (tipo === 'sinia' && !(b & 2)) || (tipo === 'conia' && !(b & 256)) || (filtro.steam && !(b & 4)) || (filtro.latino && !(b & 16)) || (filtro.catalan && !(b & 128)) || (filtro.gallego && !(b & 512)) || (filtro.doblaje && !(b & 32)) || (filtro.logros && !(b & 64))) return false;
      if (!verAdultos && (b & 8)) { ocultos++; return false; }
      return true;
    });
    // Primero los que tienen la búsqueda en el título (no solo en otro nombre o en el grupo); luego, los que tienen
    // alguna traducción que no es de IA, y los que más traducciones tienen. Sin búsqueda, los de solo IA van al final.
    const manual = j => (j[7] || 0) & 2 ? 1 : 0;
    if (palabras.length) {
      // Delante, los que tienen la búsqueda tal cual en el título; luego, escrita junta («megaman»), que puede casar
      // de rebote con dos palabras seguidas («aman» en «mega man»).
      const enTitulo = j => palabras.every(p => j.n.includes(p)) ? 2 : palabras.every(p => casa(p, j.n, j.nj)) ? 1 : 0;
      hallados.sort((a, b) => enTitulo(b) - enTitulo(a) || manual(b) - manual(a) || b[3] - a[3]);
    } else if (!letra) {
      hallados.sort((a, b) => manual(b) - manual(a));
    } else if (letra) hallados.sort((a, b) => a.n < b.n ? -1 : a.n > b.n ? 1 : 0);
    vistos = 0;
    res.innerHTML = '';
    pintar();
    const n = hallados.length, conFiltros = Object.values(filtro).some(Boolean) || !!letra || !!tipo;
    const nota = ocultos ? ` (${num(ocultos)} para adultos, ocultos)` : '';
    if (!q.value && !s.value && !conFiltros) cuenta.textContent = `${num(n)} juegos${nota}. Escribe para buscar.`;
    else if (n) cuenta.textContent = `${num(n)} ${n === 1 ? 'juego' : 'juegos'}${letra ? (letra === '#' ? ' que empiezan por un número' : ' que empiezan por ' + letra.toUpperCase()) : ''}${nota}`;
    else cuenta.textContent = ocultos ? `Solo hay juegos para adultos con esa búsqueda${nota}.` : 'No hay ningún juego con ese nombre. Prueba con menos palabras, con su nombre en inglés o sin filtros.';
    const p = new URLSearchParams();
    if (q.value) p.set('q', q.value);
    if (s.value) p.set('s', s.value);
    if (letra) p.set('l', letra === '#' ? '0' : letra);
    const fs = Object.keys(filtro).filter(k => filtro[k]).concat(tipo ? [tipo] : []);
    if (fs.length) p.set('f', fs.join(','));
    try { history.replaceState(null, '', p.toString() ? '?' + p : location.pathname); } catch (e) { }
  }

  const p = new URLSearchParams(location.search);
  if (p.get('q')) q.value = p.get('q');
  if (p.get('s')) s.value = p.get('s');
  for (const k of (p.get('f') || '').split(',')) { if (k in filtro) filtro[k] = true; else if (k === 'sinia' || k === 'conia') tipo = k; }
  botonesTipo.forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.tipo === tipo);
    b.addEventListener('click', () => {
      tipo = b.dataset.tipo;
      botonesTipo.forEach(o => o.setAttribute('aria-pressed', o.dataset.tipo === tipo));
      filtrar();
    });
  });
  if (/^[a-z0]$/.test(p.get('l') || '')) letra = p.get('l') === '0' ? '#' : p.get('l');
  botonesLetra.forEach(b => {
    b.setAttribute('aria-pressed', b.dataset.l === letra);
    b.addEventListener('click', () => {
      letra = letra === b.dataset.l ? '' : b.dataset.l;
      botonesLetra.forEach(o => o.setAttribute('aria-pressed', o.dataset.l === letra));
      filtrar();
    });
  });
  chips.forEach(c => {
    c.setAttribute('aria-pressed', filtro[c.dataset.f]);
    c.addEventListener('click', () => { filtro[c.dataset.f] = !filtro[c.dataset.f]; c.setAttribute('aria-pressed', filtro[c.dataset.f]); filtrar(); });
  });
  if (adultos) adultos.addEventListener('change', () => {
    verAdultos = adultos.checked;
    try { localStorage.setItem('adultos', verAdultos ? '1' : '0'); } catch (e) { }
    document.documentElement.classList.toggle('adultos', verAdultos);
    filtrar();
  });
  q.addEventListener('input', filtrar);
  s.addEventListener('change', filtrar);
  mas.addEventListener('click', pintar);
  cuenta.textContent = 'Cargando el catálogo…';
  fetch('juegos.json')
    .then(r => r.json())
    .then(d => {
      juegos = d.map(j => {
        const n = norm(j[0]), t = n + ' ' + j[5];
        return Object.assign(j, {n, l: inicial(n), t, nj: junto(n), tj: junto(t)});
      });
      filtrar();
    })
    .catch(() => { cuenta.textContent = 'No se pudo cargar el catálogo. Recarga la página.'; });
})();
