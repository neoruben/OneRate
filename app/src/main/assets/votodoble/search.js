/* Buscador propio: busca en IMDb, empareja con FilmAffinity y vota en las dos webs a la vez.
   Reutiliza el background.js de la extensión (searchImdb, findFa, startVote). */
'use strict';

const api = globalThis.browser || globalThis.chrome;
const send = msg => api.runtime.sendMessage(msg);
const $ = sel => document.querySelector(sel);
const main = $('#main');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const poster = url => `<div class="poster" style="${url ? `background-image:url('${esc(url)}')` : ''}"></div>`;

const thumb = url => `<div class="thumb" style="${url ? `background-image:url('${esc(url)}')` : ''}"></div>`;

// ---------------------------------------------------------------- idioma
// Inglés por defecto; español solo si el móvil está en español
const LANG = /^es\b/i.test(navigator.language || '') ? 'es' : 'en';
document.documentElement.lang = LANG;
const TEXT = {
  en: {
    menu: 'Menu', searchPh: 'Search for a movie or series', search: 'Search', navSearch: 'Search movie',
    accounts: 'Your accounts', checking: 'Checking…', support: 'Support the project',
    coffee: 'Buy me a coffee', opensBrowser: 'Opens in your browser',
    hint: 'Tap an account to open the site and sign in or out. Come back here with the back gesture.',
    legal: 'Unofficial app. Not affiliated with, sponsored or endorsed by FilmAffinity, IMDb or Letterboxd. Those service names are trademarks of their respective owners and are used only to indicate compatibility. Ratings are sent with your own account on each site.',
    intro: 'Type a title and rate it on FilmAffinity, IMDb and Letterboxd at once.',
    searching: 'Searching', noResults: 'Nothing found with that title.',
    checkingAccounts: 'Checking your accounts', back: '‹ Results',
    noAccounts: 'You are not signed in to any site.<br>Open the ☰ menu and sign in to FilmAffinity, IMDb or Letterboxd.',
    where3: 'on all three sites', where2: 'on both sites', where1: s => `on ${s}`,
    findingMovie: 'Finding the movie', yourRating: 'Your rating', pickRating: 'Pick a rating',
    faMissing: 'Choose the movie on FilmAffinity', rate: (n, w) => `Rate ${n} ${w}`,
    notOnLb: 'This movie is not on Letterboxd', sameAsImdb: 'Same movie as on IMDb',
    notOnFa: 'Can’t find it on FilmAffinity.', notSure: 'Not sure which one it is:', pickMovie: 'Choose the movie',
    voting: 'Rating', waiting: 'Waiting', done: 'Rated', error: 'Error',
    signedIn: 'Signed in', signedOut: 'Not signed in', unknown: 'Couldn’t check',
    votes: 'votes', noAvg: 'No average rating yet', github: 'Source code on GitHub', version: 'Version',
    trivia: 'Did you know?', triviaNext: 'Tap for another',
    clearSearch: 'Clear search', closeMenu: 'Close menu', manage: 'Manage',
    connected: 'Signed in', disconnected: 'Sign in',
    resultsCount: n => (n === 1 ? '1 result' : `${n} results`),
  },
  es: {
    menu: 'Menú', searchPh: 'Busca una película o serie', search: 'Buscar', navSearch: 'Buscar película',
    accounts: 'Tus cuentas', checking: 'Comprobando…', support: 'Apoya el proyecto',
    coffee: 'Invítame a un café', opensBrowser: 'Se abre en tu navegador',
    hint: 'Toca una cuenta para abrir la web e iniciar o cerrar sesión. Vuelve aquí con el gesto de atrás.',
    legal: 'App no oficial. No está afiliada, patrocinada ni respaldada por FilmAffinity, IMDb ni Letterboxd. Los nombres de esos servicios son marcas de sus respectivos propietarios y se usan solo para indicar compatibilidad. Los votos se envían con tu propia sesión en cada web.',
    intro: 'Escribe un título y vota a la vez en FilmAffinity, IMDb y Letterboxd.',
    searching: 'Buscando', noResults: 'No he encontrado nada con ese título.',
    checkingAccounts: 'Comprobando tus cuentas', back: '‹ Resultados',
    noAccounts: 'No tienes sesión iniciada en ninguna web.<br>Abre el menú ☰ e inicia sesión en FilmAffinity, IMDb o Letterboxd.',
    where3: 'en las tres webs', where2: 'en las dos webs', where1: s => `en ${s}`,
    findingMovie: 'Buscando la película', yourRating: 'Tu nota', pickRating: 'Elige una nota',
    faMissing: 'Falta la película en FilmAffinity', rate: (n, w) => `Votar ${n} ${w}`,
    notOnLb: 'Esta película no está en Letterboxd', sameAsImdb: 'Misma película que en IMDb',
    notOnFa: 'No la encuentro en FilmAffinity.', notSure: 'No estoy seguro de cuál es:', pickMovie: 'Elige la película',
    voting: 'Votando', waiting: 'Esperando', done: 'Votado', error: 'Error',
    signedIn: 'Sesión iniciada', signedOut: 'Sin iniciar sesión', unknown: 'No se pudo comprobar',
    votes: 'votos', noAvg: 'Aún sin nota media', github: 'Código fuente en GitHub', version: 'Versión',
    trivia: '¿Sabías que…?', triviaNext: 'Toca para otra',
    clearSearch: 'Borrar búsqueda', closeMenu: 'Cerrar menú', manage: 'Gestionar',
    connected: 'Activa', disconnected: 'Sin sesión',
    resultsCount: n => (n === 1 ? '1 resultado' : `${n} resultados`),
  },
}[LANG];
const T = (k, ...a) => (typeof TEXT[k] === 'function' ? TEXT[k](...a) : TEXT[k]);

// Mensajes que llegan en español desde la extensión (fondo y webs): se traducen si la app va en inglés
const MSG_EN = [
  [/^Tienes que iniciar sesión en (.+)$/, 'You need to sign in to $1'],
  [/^No has iniciado sesión en FilmAffinity$/, 'You are not signed in to FilmAffinity'],
  [/^(\S+) respondió (\d+)$/, '$1 returned error $2'],
  [/^FilmAffinity \(Cloudflare\) ha bloqueado la búsqueda$/, 'FilmAffinity (Cloudflare) blocked the search'],
  [/^No encuentro la película en Letterboxd$/, 'Can’t find the movie on Letterboxd'],
  [/^No se pudo ejecutar el voto en Letterboxd$/, 'Couldn’t send the rating to Letterboxd'],
  [/^Letterboxd no dio el token para votar$/, 'Letterboxd didn’t provide a rating token'],
  [/^URL no válida$/, 'Invalid URL'],
  [/^La página no respondió a tiempo$/, 'The page didn’t respond in time'],
  [/^Se cerró la pestaña$/, 'The tab was closed'],
  [/^Sin pestaña$/, 'No tab'],
  [/^Sin respuesta$/, 'No response'],
  [/^Ya tenía esa nota$/, 'Rating unchanged'],
  [/^No se abrió la ventana de votar$/, 'The rating window didn’t open'],
  [/^FilmAffinity no confirmó el voto$/, 'FilmAffinity didn’t confirm the rating'],
  [/^No encuentro el botón de calificar$/, 'Can’t find the rate button'],
  [/^No se abrió la ventana de calificar.*$/, 'The rating window didn’t open (signed in to IMDb?)'],
  [/^No se activó el botón «Calificar»$/, 'The “Rate” button didn’t activate'],
  [/^IMDb no confirmó el voto.*$/, 'IMDb didn’t confirm the rating (signed in?)'],
  [/^La extensión no tiene permiso.*$/, 'The app doesn’t have permission to access these sites'],
];
const tmsg = m => {
  if (!m || LANG === 'es') return m;
  for (const [re, en] of MSG_EN) if (re.test(m)) return m.replace(re, en);
  return m;
};

// Textos fijos de la página
document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = T(el.dataset.i18n); });
document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = T(el.dataset.i18nPh); });
document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', T(el.dataset.i18nAria)); });

let results = [];
let searchSeq = 0;

// ---------------------------------------------------------------- búsqueda
// Al abrir, la caja de búsqueda muestra la portada de OneRate; sube en cuanto hay resultados o una ficha
const setHome = on => document.body.classList.toggle('home', on);
const setDetail = on => document.body.classList.toggle('dv-open', on);
const qInput = $('#q');
const qClear = $('#q-clear');
const syncClear = () => { if (qClear) qClear.hidden = !qInput.value.length; };

function paintHomeAccounts(st) {
  [['fa', 'FilmAffinity'], ['imdb', 'IMDb'], ['lb', 'Letterboxd']].forEach(([k]) => {
    const pill = $(`#hp-${k}`);
    const lbl = $(`#hp-st-${k}`);
    if (!pill || !lbl) return;
    const v = st && st[k];
    pill.className = 'home-pill ' + (v === true ? 'on' : v === false ? 'off' : '');
    lbl.textContent = v === true ? T('connected') : v === false ? T('disconnected') : T('checking');
  });
}

function showHome() {
  setDetail(false);
  setHome(true);
  main.className = '';
  main.innerHTML = `
    <div class="home-panel">
      <div class="home-accts-card">
        <div class="home-accts-hd">
          <span>${esc(T('accounts'))}</span>
          <button type="button" id="home-manage">${esc(T('manage'))}</button>
        </div>
        <div class="home-pills">
          <button type="button" class="home-pill" id="hp-fa"><span class="hp-name">FilmAffinity</span><span class="hp-st" id="hp-st-fa">${esc(T('checking'))}</span></button>
          <button type="button" class="home-pill" id="hp-imdb"><span class="hp-name">IMDb</span><span class="hp-st" id="hp-st-imdb">${esc(T('checking'))}</span></button>
          <button type="button" class="home-pill" id="hp-lb"><span class="hp-name">Letterboxd</span><span class="hp-st" id="hp-st-lb">${esc(T('checking'))}</span></button>
        </div>
      </div>
    </div>`;
  $('#home-manage').addEventListener('click', () => setDrawer(true));
  main.querySelectorAll('.home-pill').forEach(el => el.addEventListener('click', () => setDrawer(true)));
  getLogins().then(paintHomeAccounts);
}

async function doSearch(q, { quiet = false } = {}) {
  const seq = ++searchSeq;
  if (!quiet) { setHome(false); setDetail(false); main.className = ''; main.innerHTML = `<div class="msg">${T('searching')} ${DOTS}</div>`; }
  const r = await send({ type: 'searchImdb', q }).catch(e => ({ error: e.message }));
  if (seq !== searchSeq) return;          // ya se escribió otra cosa
  setHome(false);
  setDetail(false);
  main.className = '';
  if (r.error) { main.innerHTML = `<div class="msg err">${esc(tmsg(r.error))}</div>`; return; }
  results = r.items || [];
  if (!results.length) { main.innerHTML = `<div class="msg">${T('noResults')}</div>`; return; }
  showList();
}

// Resultados mientras escribes (con una pequeña pausa para no buscar en cada letra)
let typingTimer = null;
qInput.addEventListener('input', () => {
  syncClear();
  clearTimeout(typingTimer);
  const q = qInput.value.trim();
  if (q.length < 2) {
    ++searchSeq;
    if (!q) { results = []; showHome(); }
    return;
  }
  typingTimer = setTimeout(() => doSearch(q, { quiet: results.length > 0 }), 300);
});

if (qClear) {
  qClear.addEventListener('click', () => {
    clearTimeout(typingTimer);
    ++searchSeq;
    qInput.value = '';
    syncClear();
    results = [];
    showHome();
    qInput.focus();
  });
}

$('#f').addEventListener('submit', ev => {
  ev.preventDefault();
  syncClear();
  clearTimeout(typingTimer);
  const q = qInput.value.trim();
  if (!q) return;
  qInput.blur();
  doSearch(q);
});

function showList() {
  setHome(false);
  setDetail(false);
  main.className = '';
  main.innerHTML = `
    <div class="res-hd">${esc(T('resultsCount', results.length))}</div>
    <div class="results">${results.map((it, i) => `
      <div class="item" data-i="${i}">
        ${poster(it.image)}
        <div class="item-meta">
          <div class="t">${esc(it.title)}</div>
          <div class="s">${esc([it.year, it.kind].filter(Boolean).join(' · '))}</div>
          ${it.cast ? `<div class="s cast">${esc(it.cast)}</div>` : ''}
        </div>
        <span class="chev" aria-hidden="true">›</span>
      </div>`).join('')}
    </div>`;
  main.querySelectorAll('.item').forEach(el =>
    el.addEventListener('click', () => showMovie(results[+el.dataset.i])));
  main.scrollTop = 0;
}

// ---------------------------------------------------------------- ficha y voto
// Puntitos animados de "cargando"
const DOTS = '<span class="dots"><i></i><i></i><i></i></span>';
const NAMES = { imdb: 'IMDb', fa: 'FilmAffinity', lb: 'Letterboxd' };
// Cabecera de cada web en la ficha: su logo (hecho con CSS, sin imágenes) y una línea de su color
const LOGO = {
  imdb: '<span class="logo imdb">IMDb</span>',
  fa: '<span class="logo fa">FILMAFFINITY</span>',
  lb: '<span class="logo lb" aria-label="Letterboxd"><i></i><i></i><i></i><b>Letterboxd</b></span>',
};

// Nota media de cada web, en su propia escala (IMDb y FilmAffinity sobre 10, Letterboxd sobre 5)
const compact = new Intl.NumberFormat(LANG, { notation: 'compact', maximumFractionDigits: 1 });
function showAvg(site, r) {
  const el = $(`#avg-${site}`);
  if (!el) return;                       // ya se salió de la ficha
  const a = r && r.avg;
  if (!a) { el.className = 'avg none'; el.textContent = r && r.error ? '' : T('noAvg'); return; }
  const n = a.avg.toLocaleString(LANG, { minimumFractionDigits: 1, maximumFractionDigits: 2 });
  el.className = 'avg';
  el.innerHTML = `<div class="avg-score"><span class="avg-star">★</span><span class="avg-num">${esc(n)}</span><span class="avg-max">/${esc(a.max)}</span></div>`
    + (a.count ? `<div class="avg-votes">${esc(compact.format(a.count))} ${esc(T('votes'))}</div>` : '');
}
const loadAvg = (site, id) => {
  const el = $(`#avg-${site}`);
  if (el) { el.className = 'avg none'; el.innerHTML = DOTS; }
  return send({ type: site === 'imdb' ? 'avgImdb' : 'avgFa', id }).then(r => showAvg(site, r), () => showAvg(site, null));
};

// Estado de sesión, consultado una vez y reutilizado (el menú lo refresca al abrirse)
let loginPromise = null, loginAt = 0;
const getLogins = (fresh = false) => {
  // Se vuelve a consultar si se pide o si han pasado más de 30 s (p. ej. al volver de iniciar sesión)
  if (!loginPromise || fresh || Date.now() - loginAt > 30000) {
    loginAt = Date.now();
    loginPromise = send({ type: 'loginStatus' }).catch(() => ({}));
  }
  return loginPromise;
};
// Para la ficha: antes de esconder una web por «sin sesión» se comprueba otra vez, por si fue un fallo pasajero.
// Si se confirma, no se repite en cada película.
const confirmedOff = new Set();
async function getLoginsForMovie() {
  let st = await getLogins();
  const sites = ['imdb', 'fa', 'lb'];
  if (sites.some(k => st[k] === false && !confirmedOff.has(k))) st = await getLogins(true);
  sites.forEach(k => (st[k] === false ? confirmedOff.add(k) : confirmedOff.delete(k)));
  return st;
}
addEventListener('pageshow', () => getLogins(true).then(paintHomeAccounts));
showHome();

async function showMovie(it) {
  let rating = 0;
  let faChoice = null;
  main.className = 'dv';
  setHome(false);
  setDetail(true);
  main.innerHTML = `<div class="msg">${T('checkingAccounts')} ${DOTS}</div>`;

  // Solo se muestran (y se vota en) las webs donde tienes sesión iniciada
  const st = await getLoginsForMovie();
  const on = ['imdb', 'fa', 'lb'].filter(k => st[k] !== false);   // si no se pudo comprobar, se muestra igual
  if (!on.length) {
    main.innerHTML = `<button class="ghost" id="back">${T('back')}</button>
      <div class="msg">${T('noAccounts')}</div>`;
    $('#back').addEventListener('click', showList);
    return;
  }
  const has = k => on.includes(k);
  const where = on.length === 3 ? T('where3') : on.length === 2 ? T('where2') : T('where1', NAMES[on[0]]);

  main.innerHTML = `
    <div class="hero">
      <div class="hero-bg" ${it.image ? `style="background-image:url('${esc(it.image)}')"` : ''}></div>
      <img class="hero-img" id="hero-img" alt="">
      <button class="hero-back" id="back">${T('back')}</button>
      <div class="detail">
        ${poster((it.image || '').replace('_UX150_', '_UX300_'))}
        <div class="detail-meta">
          <h2>${esc(it.title)}</h2>
          <div class="s">${esc([it.year, it.kind].filter(Boolean).join(' · '))}</div>
          ${it.cast ? `<div class="s cast">${esc(it.cast)}</div>` : ''}
        </div>
      </div>
    </div>
    <div class="sites">
      ${has('imdb') ? `<div class="site imdb"><div class="site-main"><div class="site-info"><div class="hd">${LOGO.imdb}<span class="st" id="st-imdb"></span></div><div class="row">${thumb(it.image)}<div class="m">${esc(it.title)} (${esc(it.year || '?')})</div></div><div class="st-msg" id="st-msg-imdb"></div></div><div class="avg none" id="avg-imdb"></div></div></div>` : ''}
      ${has('fa') ? `<div class="site fa"><div class="site-main"><div class="site-info"><div class="hd">${LOGO.fa}<span class="st" id="st-fa"></span></div><div class="m" id="fa-m">${T('findingMovie')} ${DOTS}</div><div class="st-msg" id="st-msg-fa"></div></div><div class="avg none" id="avg-fa"></div></div><div class="site-extra" id="fa-extra"></div></div>` : ''}
      ${has('lb') ? `<div class="site lb"><div class="site-main"><div class="site-info"><div class="hd">${LOGO.lb}<span class="lbstars" id="lb-stars"></span><span class="st" id="st-lb"></span></div><div class="m" id="lb-m">${T('findingMovie')} ${DOTS}</div><div class="st-msg" id="st-msg-lb"></div></div><div class="avg none" id="avg-lb"></div></div></div>` : ''}
    </div>
    <div class="trivia-wrap" id="trivia" hidden></div>
    <div class="foot">
      <div class="foot-hd">
        <h3>${T('yourRating')}</h3>
        <div class="pick-preview" id="rating-preview"></div>
      </div>
      <div class="grid">${[...Array(10)].map((_, i) => `<button data-n="${i + 1}">${i + 1}</button>`).join('')}</div>
      <button class="primary vote" id="vote" disabled>${T('pickRating')}</button>
    </div>`;
  main.scrollTop = 0;

  $('#back').addEventListener('click', showList);
  const voteBtn = $('#vote');
  const pickPreview = $('#rating-preview');
  let voting = false;
  const refresh = () => {
    if (voting) return;
    const faMissing = has('fa') && !faChoice;
    voteBtn.disabled = !rating || faMissing;
    voteBtn.textContent = !rating ? T('pickRating')
      : faMissing ? T('faMissing')
      : T('rate', rating, where);
  };

  main.querySelectorAll('.grid button').forEach(b => b.addEventListener('click', () => {
    rating = +b.dataset.n;
    const stars = '★'.repeat(Math.floor(rating / 2)) + (rating % 2 ? '½' : '');
    if (has('lb')) $('#lb-stars').textContent = stars;
    if (pickPreview) {
      pickPreview.innerHTML = `<span class="pick-val">${rating}<small>/10</small></span>`
        + (has('lb') ? `<span class="pick-lb" aria-label="Letterboxd">${stars}</span>` : '');
    }
    main.querySelectorAll('.grid button').forEach(x => x.classList.toggle('sel', x === b));
    refresh();
  }));

  // IMDb: nota media de la ficha (no depende de las demás webs)
  if (has('imdb')) loadAvg('imdb', it.id);

  // Curiosidad corta de Wikipedia (resuelta vía Wikidata) para aprovechar el hueco libre mientras se vota (sin provocar scroll)
  send({ type: 'triviaImdb', id: it.id, lang: LANG }).then(res => {
    const wrap = $('#trivia');
    const items = res && res.items;
    if (!wrap || !items || !items.length) return;
    let idx = Math.floor(Math.random() * items.length);
    const renderTrivia = () => {
      wrap.hidden = false;
      wrap.innerHTML = `<div class="trivia-card" role="button" tabindex="0">
        <div class="trivia-hd"><span>💡 ${T('trivia')}</span>${items.length > 1 ? `<span class="t-next">${T('triviaNext')} ↻</span>` : ''}</div>
        <p class="trivia-txt">${esc(items[idx])}</p>
      </div>`;
      const card = wrap.firstElementChild;
      const txt = card.querySelector('.trivia-txt');
      // Ajusta el máximo de líneas al hueco disponible en .trivia-wrap sin provocar scroll ni estirar la caja
      const hd = card.querySelector('.trivia-hd');
      const lh = parseFloat(getComputedStyle(txt).lineHeight) || 18;
      const avail = wrap.clientHeight - 36 - (hd ? hd.offsetHeight + 4 : 0);
      const lines = Math.floor(avail / lh);
      if (lines < 2) { wrap.hidden = true; return; }
      txt.style.webkitLineClamp = String(lines);
      if (items.length > 1) card.addEventListener('click', () => { idx = (idx + 1) % items.length; renderTrivia(); });
    };
    renderTrivia();
  }, () => {});

  // Letterboxd: la ficha se abre directamente con el código de IMDb (sin buscar por título).
  // Se pide aunque no haya sesión, porque de ahí sale también el banner de la cabecera
  const lbReq = send({ type: 'lbInfo', id: it.id });
  const hero = $('#hero-img');
  lbReq.then(lb => {
    if (!lb || !lb.banner) return;       // sin banner se queda la portada desenfocada
    hero.onload = () => hero.classList.add('on');
    hero.src = lb.banner;
  }, () => {});
  if (has('lb')) lbReq.then(lb => {
    const el = $('#lb-m');
    if (!el) return;
    if (lb && lb.found) showAvg('lb', lb);
    if (lb && lb.found) el.innerHTML = `<div class="row">${thumb(lb.image)}<div>${esc(lb.title)}</div></div>`;
    else if (lb && lb.found === false) el.innerHTML = `<span class="err">${T('notOnLb')}</span>`;
    else el.textContent = T('sameAsImdb');
  }, () => { const el = $('#lb-m'); if (el) el.textContent = T('sameAsImdb'); });

  // FilmAffinity: empareja por título y año
  if (has('fa')) {
    const movie = { title: it.title, original: it.title, year: it.year, kind: it.kind };
    const fa = await send({ type: 'findFa', movie }).catch(e => ({ error: e.message }));
    const faM = $('#fa-m');
    const faExtra = $('#fa-extra');
    if (!faM) return;   // ya se salió de la ficha
    if (fa.error || !fa.candidates || !fa.candidates.length) {
      faM.innerHTML = `<span class="err">${esc(tmsg(fa.error) || T('notOnFa'))}</span>`;
    } else {
      const cands = fa.candidates.slice(0, 8);
      // Si FilmAffinity solo da una película y su año encaja (±1), se elige sola: no hace falta desplegable.
      // Con un año distinto se sigue preguntando, para no votar una película equivocada.
      const yearFits = c => !it.year || !c.year || Math.abs(parseInt(c.year, 10) - parseInt(it.year, 10)) <= 1;
      const sure = fa.confident || (cands.length === 1 && yearFits(cands[0]));
      faChoice = sure ? cands[0] : null;
      const label = c => `${c.title} (${c.year || '?'})${c.extra ? ' · ' + c.extra : ''}`;
      if (sure) {
        faM.innerHTML = `<div class="row">${thumb(cands[0].image)}<div>${esc(label(cands[0]))}</div></div>`;
        if (faExtra) faExtra.innerHTML = '';
        loadAvg('fa', cands[0].id);
      } else {
        // Desplegable propio a ancho completo (con carátulas): cerrado muestra la elegida; al tocarlo se abre la lista
        faM.textContent = T('notSure');
        if (faExtra) {
          faExtra.innerHTML = `
            <button class="dd" id="fa-dd"><span id="fa-cur">${T('pickMovie')}</span><span class="arrow">▾</span></button>
            <div class="choices" id="fa-list" hidden>${cands.map((c, i) => `<button class="choice" data-i="${i}">${thumb(c.image)}<span>${esc(label(c))}</span></button>`).join('')}</div>`;
          const dd = $('#fa-dd'), list = $('#fa-list');
          const toggle = open => { list.hidden = !open; dd.classList.toggle('open', open); };
          dd.addEventListener('click', () => toggle(list.hidden));
          faExtra.querySelectorAll('.choice').forEach(b => b.addEventListener('click', () => {
            faChoice = cands[+b.dataset.i];
            faExtra.querySelectorAll('.choice').forEach(x => x.classList.toggle('sel', x === b));
            $('#fa-cur').innerHTML = `<span class="row">${thumb(faChoice.image)}<span>${esc(label(faChoice))}</span></span>`;
            toggle(false);
            loadAvg('fa', faChoice.id);
            refresh();
          }));
        }
      }
    }
  }
  refresh();

  voteBtn.addEventListener('click', async () => {
    voting = true;
    voteBtn.disabled = true;
    voteBtn.innerHTML = `${T('voting')} ${DOTS}`;
    // El estado va en la cabecera de cada tarjeta y el motivo de un fallo, en el sitio del título:
    // así ninguna tarjeta cambia de altura y no se tapa la curiosidad
    const sites = on.map(k => ({ k, el: $(`#st-${k}`), why: $(`#st-msg-${k}`) }));
    sites.forEach(({ el, why }) => {
      el.className = 'st';
      el.innerHTML = `${T('waiting')} ${DOTS}`;
      why.textContent = '';
      const card = el.closest('.site');
      card.classList.add('voted');
      card.classList.remove('failed');
    });
    const show = (el, why, r) => {
      const ok = !!(r && r.ok);
      el.className = 'st ' + (ok ? 'ok' : 'bad');
      el.textContent = ok ? `✔ ${tmsg(r.msg) || T('done')}` : `✖ ${T('error')}`;
      why.textContent = ok ? '' : tmsg(r && (r.msg || r.error)) || '';
      el.closest('.site').classList.toggle('failed', !!why.textContent);
    };
    const urls = { imdb: it.url, fa: faChoice && faChoice.url, lb: `https://letterboxd.com/imdb/${it.id}/` };
    // Una después de otra: así solo hay una pestaña oculta a la vez
    for (const { k, el, why } of sites) {
      el.innerHTML = `${T('voting')} ${DOTS}`;
      show(el, why, await send({ type: 'startVote', site: k, url: urls[k], rating }).catch(e => ({ error: e.message })));
    }
    voting = false;
    refresh();
  });
}

// ---------------------------------------------------------------- menú lateral
const drawer = $('#drawer'), scrim = $('#scrim');
function setDrawer(open) {
  drawer.classList.toggle('open', open);
  drawer.setAttribute('aria-hidden', String(!open));
  scrim.hidden = !open;
  if (open) checkLogins();
}
$('#burger').addEventListener('click', () => setDrawer(true));
if ($('#drawer-close')) $('#drawer-close').addEventListener('click', () => setDrawer(false));
scrim.addEventListener('click', () => setDrawer(false));
$('#nv-search').addEventListener('click', () => { setDrawer(false); if (/^#signedin=/.test(location.hash)) {
  history.replaceState(null, '', location.pathname);
  setDrawer(true);
} else {
  $('#q').focus();
} });
// Abrir una cuenta: si no tenías sesión, la app vuelve sola aquí en cuanto la inicies
async function openAccount(site, url) {
  const st = await getLogins();
  if (st[site] !== true) await send({ type: 'watchLogin', site }).catch(() => {});
  location.href = url;
}
$('#nv-fa').addEventListener('click', () => openAccount('fa', 'https://www.filmaffinity.com/es/main.html'));
$('#nv-imdb').addEventListener('click', () => openAccount('imdb', 'https://www.imdb.com/'));
$('#nv-lb').addEventListener('click', () => openAccount('lb', 'https://letterboxd.com/'));
// Ko-fi y GitHub: la app los abre fuera, en el navegador del móvil
$('#nv-kofi').addEventListener('click', () => { location.href = 'https://ko-fi.com/neoruben'; });
$('#nv-gh').addEventListener('click', () => { location.href = 'https://github.com/neoruben/OneRate'; });

// Versión de la app: la app la pasa en la dirección (?v=1.0.1) al abrir el buscador y aquí se guarda,
// para seguir mostrándola cuando la página se recarga sin ese dato (p. ej. al volver de iniciar sesión)
(() => {
  let v = new URLSearchParams(location.search).get('v');
  try {
    if (v) localStorage.setItem('appVersion', v);
    else v = localStorage.getItem('appVersion');
  } catch (e) { /* sin almacenamiento: solo se muestra si llegó en la dirección */ }
  const el = $('#appver');
  if (v && el) { el.textContent = `OneRate · ${T('version')} ${v}`; el.hidden = false; }
})();


async function checkLogins() {
  const st = await getLogins(true);
  const put = (el, v) => {
    el.className = 'lg ' + (v === true ? 'on' : v === false ? 'off' : '');
    el.textContent = v === true ? T('signedIn') : v === false ? T('signedOut') : T('unknown');
  };
  put($('#lg-fa'), st.fa);
  put($('#lg-imdb'), st.imdb);
  put($('#lg-lb'), st.lb);
  paintHomeAccounts(st);
}

// Diferir ligeramente el foco inicial evita desincronizar el IME de GeckoView
// cuando search.html se abre justo al volver de una web externa de inicio de sesión.
addEventListener('load', () => setTimeout(() => {
  if (!drawer.classList.contains('open') && (!document.activeElement || document.activeElement === document.body)) {
    $('#q').focus();
  }
}, 150));
