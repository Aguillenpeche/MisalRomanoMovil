import { createMotion } from './movimiento.js';
import { prepareText } from './texto.js';
import {
  $,
  $$,
  el,
  escape,
  plain,
  fold,
  svg,
  btn,
  tool,
  link,
  clamp,
  now,
  adjacent,
  formatDate,
  fullDate,
} from './utilidades.js';
import { feed, chooseDay, merge, dayMarkup } from './lecturas.js';
import { createPlayer, SCREEN_READER, voiceId, spanishVoices } from './voz.js';
import { createInstaller } from './instalacion.js';
import { routeInfo } from './rutas.js';

const root = document.documentElement,
  body = document.body,
  modal = el('dialogo');
const ns = 'misal-movil-1:' + new URL('./', location.href).pathname + ':';
function read(k, def) {
  try {
    const v = JSON.parse(localStorage.getItem(ns + k));
    return v ?? def;
  } catch {
    return def;
  }
}
function keep(k, v) {
  try {
    localStorage.setItem(ns + k, JSON.stringify(v));
  } catch {
    notice('No se han podido guardar los cambios en este navegador.');
  }
}
let today = now(),
  selected = today,
  cache = read('dias', {}),
  bookmarks = read('marcas', []),
  last = read('ultima', null);
let prefs = {
  theme: 'azul',
  scale: 1,
  line: 1.62,

  align: 'justify',
  source: 'cr',
  rate: 1,
  voice: '',
  ...read('ajustes-original', {}),
};
let chosen = read('preparacion', {});
if (chosen.day !== today) chosen = { day: today, pf: '', pe: '' };
let key = '',
  page,
  reading = false,
  focusMode = false,
  lock = null,
  gettingLock = false,
  timer,
  saveTimer,
  frame = 0,
  readyPos = false,
  seq = 0;
const routes = new Map($$('.pg').map((s) => [s.dataset.key, s]));
const categories = {
  index: 'La Santa Misa',
  prefacios: 'Prefacios',
  plegarias: 'Plegarias eucarísticas',
  lecturas: 'Lecturas',
};
const title = (k) =>
  categories[k] ||
  (/^pe0[1-4]$/.test(k) ? 'Plegaria ' : '') +
    plain($('.ph h1', routes.get(k))?.textContent);
const listPF = $$('.pref').map((n) => ({
  label: $('h2', n).textContent,
  href: n.closest('.pg').dataset.key + '/' + n.id,
}));
const listPE = [...routes.keys()]
  .filter((k) => k.startsWith('pe'))
  .map((href) => ({ href, label: title(href) }));
function dismissNotice() {
  clearTimeout(timer);
  el('aviso').textContent = '';
}
function notice(t) {
  clearTimeout(timer);
  el('aviso').textContent = t;
  timer = setTimeout(dismissNotice, 3200);
}
function hide() {
  player.stopPreview();
  if (modal.open) modal.close();
  body.classList.remove('modal-open');
  modal.replaceChildren();
}
function sheet(name, html) {
  player.stopPreview();
  dismissNotice();
  clearSelection();
  closePrefs();
  modal.innerHTML = `<div class="modal-header"><h2 id="modal-heading">${escape(name)}</h2>${tool('close', 'Cerrar', 'x')}</div><div class="modal-content">${html}</div>`;
  body.classList.add('modal-open');
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  $('.modal-header button', modal).focus({ preventScroll: true });
}
modal.addEventListener('cancel', (e) => {
  e.preventDefault();
  hide();
});
modal.addEventListener('click', (e) => {
  if (e.target === modal) {
    const r = modal.getBoundingClientRect();
    if (
      e.clientY < r.top ||
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY > r.bottom
    )
      hide();
  }
});
const label = (s) => `<p class="smalltitle">${s}</p>`;

const panel = el('ajustes'),
  aa = $('.aa'),
  backLink = $('.bar .back');
const appleMobile =
  /iPad/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    ? 'iPad'
    : /iPhone|iPod/.test(navigator.userAgent)
      ? 'iPhone'
      : '';
const webSpeech = Boolean(
  window.speechSynthesis && window.SpeechSynthesisUtterance,
);
const canListen = webSpeech || Boolean(appleMobile);
if (!webSpeech && appleMobile) prefs.voice = SCREEN_READER;
const player = createPlayer({
  continuous: Boolean(appleMobile),
  showScreen,
  previewStatus,
  notice,
  scrollInto,
  currentPage: () => page,
  preferences: () => prefs,
});
const installer = createInstaller({
  idleHome: () =>
    key === 'index' &&
    !document.hidden &&
    !modal.open &&
    panel.hidden &&
    !player.active() &&
    scrollY === 0,
  sheet,
  label,
  hide,
  cachedDates: () => Object.keys(cache).filter((k) => preferred(k)),
});
const motion = createMotion(
  window,
  () => page,
  () => {
    updateBar();
    registerPosition();
  },
);
const { quiet, clearSelection } = motion;
const jumpCard = (route, name, help) =>
  `<div class="list contextual"><a class="row" href="#${escape(route)}"><span class="t">${escape(name)}<small>${escape(help)}</small></span><span class="ch" aria-hidden="true">›</span></a></div>`;

function setup() {
  for (const [k, s] of routes) {
    if (/^(c|pe|pf)\d+$/.test(k)) s.classList.add('chapter');
  }
  el('c03-h1').insertAdjacentHTML('afterend', '<div id="ir-lect"></div>');
  el('l05-prefacio').insertAdjacentHTML(
    'beforebegin',
    '<div id="ir-pf"></div>',
  );
  el('l05-pe').insertAdjacentHTML('beforebegin', '<div id="ir-pe"></div>');
  $$('.chapter').forEach((section) => {
    const k = section.dataset.key;
    $$('p.tx,p.vr,p.rub,p.note,.bul li,p.psub,h2', section).forEach((n, j) => {
      if (!n.id) n.id = 't-' + k + '-' + j;
      if (n.querySelector('br')) n.classList.add('verso');
    });
  });
  $$('span.m[title]').forEach((n) => {
    n.setAttribute('role', 'img');
    n.setAttribute('aria-label', n.title);
  });
  home();
  shortcuts();
}
function home() {
  el('celebracion-hoy').textContent =
    preferred(today)?.titulo || 'Primera lectura, salmo y Evangelio';
  $('#fecha-inicio span').textContent = formatDate(today, true);
  el('fecha-inicio').setAttribute(
    'aria-label',
    formatDate(today, true) + '. Abrir el calendario',
  );
  el('inst').hidden = installer.installed();
}

function apply() {
  root.classList.toggle('azul', prefs.theme === 'azul');
  root.classList.toggle('noche', prefs.theme === 'noche');
  root.classList.toggle('just', prefs.align === 'justify');
  root.style.setProperty('--fs', prefs.scale);
  root.style.setProperty('--tlh', prefs.line);
  $('meta[name=theme-color]').content =
    prefs.theme === 'noche'
      ? '#0E151F'
      : prefs.theme === 'claro'
        ? '#FAF6EF'
        : '#13243A';
  for (const b of $$('[data-f],[data-n],[data-j],[data-lf]', panel)) {
    const { f, n, j, lf } = b.dataset;
    const on =
      f !== undefined
        ? Number(f) === Math.sign(prefs.scale - 1)
        : n !== undefined
          ? { z: 'azul', 0: 'claro', 1: 'noche' }[n] === prefs.theme
          : j !== undefined
            ? Number(j) === Number(prefs.align === 'justify')
            : lf === prefs.source;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
  }
}
function closePrefs() {
  panel.hidden = true;
  aa.setAttribute('aria-expanded', 'false');
}
function prefsPanel() {
  if (!panel.hidden) {
    closePrefs();
    return;
  }
  hide();
  panel.hidden = false;
  aa.setAttribute('aria-expanded', 'true');
}
function change(b) {
  const n = reading ? atTop() : null,
    before = n?.getBoundingClientRect().top;
  const { f, n: theme, j, lf } = b.dataset;
  if (f !== undefined)
    prefs.scale =
      +f === 0
        ? 1
        : clamp(
            Math.round(100 * prefs.scale + 8 * Number(f)) / 100,
            0.88,
            1.56,
          );
  if (theme !== undefined)
    prefs.theme = { z: 'azul', 0: 'claro', 1: 'noche' }[theme];
  if (j !== undefined) prefs.align = +j ? 'justify' : 'left';
  if (lf !== undefined) {
    player.stop();
    prefs.source = lf;
    paintDays(true);
  }
  if (b.id === 'interlinea') prefs.line = Number(b.value);
  if (b.id === 'ritmo') {
    player.stopPreview();
    prefs.rate = Number(b.value);
  }
  if (b.id === 'voz' && b.value !== prefs.voice) {
    player.stop();
    prefs.voice = b.value;
    previewStatus(false);
    renderVoices();
  }
  apply();
  keep('ajustes-original', prefs);
  if (n && n.isConnected)
    window.scrollBy(0, n.getBoundingClientRect().top - before);
}
// «Leer pantalla» usa el lector de accesibilidad del sistema, que el usuario
// inicia con su gesto. Presenta el texto sin controles entre los párrafos.
function showScreen(paragraphs, preview = false) {
  sheet(
    'Leer pantalla',
    '<p class="lead">Desliza dos dedos hacia abajo desde el borde superior de la pantalla.</p>' +
      '<article class="texto-voz" lang="es-ES">' +
      paragraphs.map((t) => '<p>' + escape(t) + '</p>').join('') +
      '</article>' +
      (preview
        ? btn('advanced', 'Volver a los ajustes', 'chevron-left', 'btn full')
        : btn('close', 'Cerrar', 'check', 'btn full')),
  );
}
function previewLabel() {
  if (prefs.voice === SCREEN_READER) return 'Probar Leer pantalla';
  return appleMobile ? 'Probar lectura continua' : 'Probar voz';
}
function previewStatus(playing, error = '') {
  const button = el('probar-voz');
  if (!button) return;
  button.innerHTML =
    svg(playing ? 'square' : 'volume-2') +
    (playing ? 'Detener prueba' : previewLabel());
  el('aviso-voz').textContent = error;
}
function voiceOptions() {
  const options = [];
  if (webSpeech) options.push(['', 'Voz del teléfono']);
  if (appleMobile)
    options.push([SCREEN_READER, 'Leer pantalla (' + appleMobile + ')']);
  if (webSpeech)
    for (const v of spanishVoices(window.speechSynthesis)) {
      const id = voiceId(v);
      if (!options.some(([k]) => k === id))
        options.push([id, v.name + ' · ' + v.lang]);
    }
  const missing =
    Boolean(prefs.voice) && !options.some(([k]) => k === prefs.voice);
  if (missing) options.push([prefs.voice, 'Voz guardada · no disponible']);
  return { options, missing };
}
function renderVoices() {
  const select = el('voz');
  if (!select) return;
  const { options, missing } = voiceOptions();
  select.innerHTML = options
    .map(
      ([id, text]) => `<option value="${escape(id)}">${escape(text)}</option>`,
    )
    .join('');
  select.value = prefs.voice;
  if (!missing && el('aviso-voz').textContent && prefs.voice)
    el('aviso-voz').textContent = '';
  const native = prefs.voice === SCREEN_READER;
  if (el('ritmo')) el('ritmo').disabled = native;
  const hint = el('ayuda-voz');
  if (native) {
    hint.textContent =
      'En Ajustes → Accesibilidad → Lectura y voz, activa «Leer pantalla» y elige la voz en «Voces». Al abrir el texto, desliza dos dedos desde arriba. El dispositivo controla la velocidad.';
  } else if (missing) {
    hint.textContent =
      'La voz guardada aún no está disponible. Espera a que se cargue o elige otra voz.';
  } else if (appleMobile && !prefs.voice) {
    hint.textContent =
      'Si no escuchas la voz de Siri que has elegido, prueba «Leer pantalla» en este menú.';
  } else hint.textContent = '';
}
window.speechSynthesis?.addEventListener?.('voiceschanged', renderVoices);

function advanced() {
  const select = (id, t, options, value) =>
    `<label>${t}<select id="${id}">${options.map(([v, name]) => `<option value="${escape(v)}" ${v === value ? 'selected' : ''}>${escape(name)}</option>`).join('')}</select></label>`;
  sheet(
    'Interlineado y voz',
    select(
      'interlinea',
      'Interlineado',
      [
        [1.45, 'Ajustado'],
        [1.62, 'Original'],
        [1.85, 'Amplio'],
      ],
      prefs.line,
    ) +
      (webSpeech
        ? select(
            'ritmo',
            'Velocidad de lectura',
            [
              [0.8, 'Pausada'],
              [1, 'Normal'],
              [1.2, 'Rápida'],
            ],
            prefs.rate,
          )
        : '') +
      (canListen
        ? '<label>Voz en español<select id="voz" aria-describedby="ayuda-voz"></select></label>' +
          '<p class="lead" id="ayuda-voz"></p><p class="lead" id="aviso-voz" role="status"></p>' +
          '<button type="button" class="indice-link" data-action="probar" id="probar-voz">' +
          svg('volume-2') +
          previewLabel() +
          '</button>'
        : '<p class="lead">El navegador no ofrece lectura en voz alta.</p>') +
      btn('close', 'Listo', 'check', 'btn full'),
  );
  renderVoices();
  for (const b of $$('select', modal)) b.onchange = () => change(b);
}
function more() {
  const savedHere = reading && bookmarks.some((b) => b.href === point().href);
  const option = (action, t, icon) => btn(action, t, icon, 'indice-link');
  let html = option('search', 'Buscar en el misal', 'search');
  if (reading)
    html += option(
      'mark',
      savedHere ? 'Quitar marcador' : 'Guardar marcador',
      savedHere ? 'bookmark-check' : 'bookmark',
    );
  if (!reading && last && validRoute(last.href))
    html += link(last.href, 'Continuar en ' + last.label);
  html +=
    option('saved', 'Marcadores', 'bookmark') +
    option('jump', 'Índice de la Misa', 'list');
  if (reading && canListen && (key !== 'lecturas' || preferred(selected)))
    html += option(
      'voice',
      player.active() ? 'Detener la lectura' : 'Escuchar desde aquí',
      'volume-2',
    );
  html +=
    option('calendar', 'Calendario de lecturas', 'calendar-days') +
    option('prepare', 'Preparar la Misa', 'book-marked') +
    option('install', 'Instalación y uso sin conexión', 'download');
  sheet('Misal Romano', html);
}
function renderDay() {
  const d = preferred(selected),
    mcd = Boolean(d && cache[selected]?.mcd === d);
  el('lect').innerHTML = dayMarkup({
    day: d,
    date: selected,
    today,
    mcd,
    source: prefs.source,
    audio: canListen,
    loading: fetching,
  });
  $$('.lx p', el('lect')).forEach((n, i) => (n.id = 'v-' + selected + '-' + i));
  const fallback = el('lectfb'),
    link = $('a', fallback);
  fallback.hidden = selected !== today;
  const useMcd = d ? mcd : prefs.source === 'mcd';
  link.href = useMcd
    ? 'https://www.misadecadadia.es/read.html'
    : 'https://www.ciudadredonda.org/evangelio-lecturas-hoy/';
  link.firstChild.textContent = useMcd
    ? 'Ver en La Misa de cada día'
    : 'Ver en Ciudad Redonda';
}
function setFocus(on, announce = false) {
  focusMode = on;
  root.classList.toggle('misa', on);
  const b = el('focus');
  b.setAttribute('aria-pressed', String(on));
  $('small', b).hidden = !on;
  b.setAttribute('aria-label', on ? 'Salir del modo En Misa' : 'En Misa');
  b.hidden = !on && key === 'index';
  if (announce)
    notice(
      on
        ? navigator.wakeLock
          ? 'Modo «En Misa» activado.'
          : 'Modo «En Misa» activado. La pantalla puede bloquearse.'
        : 'Modo «En Misa» desactivado.',
    );
  refreshLock();
}

function shortcuts() {
  el('ir-lect').innerHTML = jumpCard(
    'lecturas',
    'Lecturas de hoy',
    preferred(today)?.titulo || formatDate(today),
  );
  for (const [name, list] of [
    ['pf', listPF],
    ['pe', listPE],
  ]) {
    const found = list.find((v) => v.href === chosen[name]);
    el('ir-' + name).innerHTML = found
      ? jumpCard(found.href, found.label, 'Elección guardada para hoy')
      : '';
  }
}
function prepare() {
  const select = (k, list, txt) =>
    `<label>${txt}<select id="sel-${k}"><option value="">Elegir durante la Misa</option>${list.map(({ href, label }) => `<option value="${href}" ${chosen[k] === href ? 'selected' : ''}>${escape(label)}</option>`).join('')}</select></label>`;
  sheet(
    'Preparar la Misa',
    `<p class="lead">${escape(preferred(today)?.titulo || formatDate(today))}</p>
 ${select('pf', listPF, 'Prefacio') + select('pe', listPE, 'Plegaria eucarística')}
 <p class="lead">Si conoces los textos que se usarán hoy, deja aquí tus accesos directos. Los encontrarás en la liturgia eucarística y en el índice.</p>
 ${btn('apply-plan', 'Guardar para hoy', 'check', 'btn principal full') + btn('begin-plan', 'Comenzar la Misa', 'cross', 'btn full')}`,
  );
}
function getPlan() {
  chosen = { day: today, pf: el('sel-pf').value, pe: el('sel-pe').value };
  keep('preparacion', chosen);
  shortcuts();
  hide();
}
function validRoute(h) {
  return (
    typeof h === 'string' &&
    routes.has(h.split('/')[0]) &&
    /^[a-z0-9/-]+$/i.test(h)
  );
}
function parse(h) {
  const [p, a = ''] = h.replace(/^#/, '').split('/');
  if (!routes.has(p)) {
    const dest = el(p)?.closest('.pg');
    if (dest) return [dest.dataset.key, p];
  }
  if (!routes.has(p)) return ['index', ''];
  return [p, a];
}
function scrollInto(n, animate = false) {
  if (!n) return;
  const details = n.closest('details');
  if (details) details.open = true;
  // Dejamos aire bajo la barra sin mostrar un fragmento del párrafo anterior.
  const box = n.getBoundingClientRect();
  const previous = n.previousElementSibling?.getBoundingClientRect();
  const gap = previous?.height ? clamp(box.top - previous.bottom, 0, 18) : 18;
  const top =
    el('barra').getBoundingClientRect().height +
    (mini && n !== mini ? mini.offsetHeight : 0) +
    gap;
  motion.move(Math.ceil(window.scrollY + box.top - top), animate);
}
function point(n = atTop()) {
  let section = n?.closest('.lx,.pref');
  let h = section?.querySelector('h2') || (n?.matches('h2') ? n : null);
  if (n && !h)
    for (const e of $$('h2[id]', page))
      if (e.compareDocumentPosition(n) & 4) h = e;
  const prefix = key === 'lecturas' ? formatDate(selected) : title(key);
  const extra = h ? plain(h.textContent) : '';
  const text = n && n !== h ? plain(n.textContent) : '';
  return {
    href: key + (n?.id ? '/' + n.id : key === 'lecturas' ? '/' + selected : ''),
    label: extra && extra !== prefix ? prefix + ' · ' + extra : prefix,
    snippet:
      text.length > 110
        ? text.slice(0, 110).replace(/\s+\S*$/, '') + '…'
        : text,
  };
}
function registerPosition() {
  if (!readyPos || !reading || modal.open) return;
  last = point();
  keep('ultima', last);
}
function jump() {
  const local = $$('nav.mini:not(.pfb) a', page).map((a) =>
    link(a.hash.slice(1), a.textContent),
  );
  const picks = [...listPF, ...listPE].filter((x) =>
    [chosen.pf, chosen.pe].includes(x.href),
  );
  sheet(
    'Índice de la Misa',
    `${local.length ? label(title(key)) + local.join('') : ''}
 ${picks.length ? label('Preparado para hoy') + picks.map((e) => link(e.href, e.label)).join('') : ''}
 ${label('Ordinario') + link('c02', title('c02')) + link('c03', title('c03')) + link('lecturas', 'Lecturas de hoy') + link('c03/c03-h5', 'Credo') + link('c04', title('c04')) + link('prefacios', 'Prefacios') + link('c04/l05-santo', 'Santo') + link('plegarias', 'Plegarias eucarísticas') + link('c05', title('c05')) + link('c06', title('c06')) + link('c07', title('c07'))}
 ${label('Opciones') + btn('search', 'Buscar en el misal', 'search', 'indice-link') + btn('prepare', 'Preparar la Misa', 'book-marked', 'indice-link') + link('index', 'Volver a la portada')}`,
  );
}

// Solo medimos el capítulo visible. Se reutilizan las referencias durante el desplazamiento.
let points = [],
  mini = null,
  entries = [],
  active = null,
  lastY = 0;
const tabs = $$('.tabs a');
const positionByTab = new Map();
function measure() {
  if (reading) prepareText(page);
  mini = $('nav.mini:not(.pfb)', page);
  entries = mini
    ? $$('a', mini)
        .map((a) => [a, el(a.hash.split('/').pop())])
        .filter(([, n]) => n)
    : [];
  active = null;
  points = reading
    ? $$(
        'h2[id],p.tx[id],p.vr[id],p.cita[id],p.rub[id],p.note[id],.bul li[id]',
        page,
      )
    : [];
}
function atTop() {
  if (!points.length || window.scrollY < 12) return null;
  const edge = el('barra').offsetHeight + (mini?.offsetHeight || 0) + 18;
  let left = 0,
    right = points.length;
  while (left < right) {
    const mid = (left + right) >> 1;
    if (points[mid].getBoundingClientRect().bottom < edge) left = mid + 1;
    else right = mid;
  }
  return points[left] || points.at(-1);
}
function updateBar() {
  frame = 0;
  if (!page) return;
  const delta = scrollY - lastY;
  if (Math.abs(delta) > 6 || scrollY < 30) {
    const canHide =
      reading &&
      scrollY > 95 &&
      scrollY + innerHeight < document.documentElement.scrollHeight - 60;
    el('focus').classList.toggle('retraido', canHide && delta > 0);
    lastY = scrollY;
  }
  if (motion.moving() || !mini || !entries.length) return;
  const limit = mini.getBoundingClientRect().bottom + 40;
  let target = entries[0][0];
  for (const [a, n] of entries) {
    if (n.getBoundingClientRect().top <= limit) target = a;
    else break;
  }
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4)
    target = entries.at(-1)[0];
  if (target === active) return;
  for (const [a] of entries) {
    a.classList.toggle('on', a === target);
    if (a === target) a.setAttribute('aria-current', 'location');
    else a.removeAttribute('aria-current');
  }
  active = target;
  const rail = $('ol', mini),
    box = target.getBoundingClientRect(),
    r = rail.getBoundingClientRect();
  if (box.left < r.left + 8 || box.right > r.right - 8) {
    rail.scrollTo({
      left:
        rail.scrollLeft +
        box.left -
        r.left -
        (rail.clientWidth - box.width) / 2,
      behavior: quiet() ? 'auto' : 'smooth',
    });
  }
}

function persistPage() {
  if (!page || !readyPos) return;
  registerPosition();
  positionByTab.set(key, scrollY);
  history.replaceState(
    { ...history.state, misal: true, top: scrollY },
    '',
    location.href,
  );
}
function go(kind = 'back', restore = null) {
  motion.cancel();
  dismissNotice();
  clearSelection();
  const [p, anchor] = parse(location.hash),
    oldKey = key;
  const legacy = p === 'lecturas' && /^lx\d+$/.test(anchor);
  const a = legacy
    ? 'l-' + today + '-' + (Number(anchor.slice(2)) - 1)
    : anchor;
  clearTimeout(saveTimer);
  readyPos = false;
  const ticket = ++seq;
  closePrefs();
  hide();
  player.stop();
  if (page) page.classList.remove('af-entra', 'af-vuelve', 'af-fundido', 'on');
  else routes.get('index').classList.remove('on');
  key = p;
  page = routes.get(p);
  page.classList.add('on');
  reading = page.classList.contains('chapter') || p === 'lecturas';
  if (p === 'lecturas') {
    const date = a.match(/\d{4}-\d\d-\d\d/);
    selected = date && fullDate(date[0]) ? date[0] : today;
    renderDay();
    if (!preferred(selected) && Date.now() - lastFetch > 60000) syncDays();
  }
  measure();
  if (key === 'index') home();
  body.classList.toggle('home', key === 'index');
  const route = routeInfo[p];
  let back = route.back;
  const source = history.state?.from?.split('/')[0];
  if (
    (/^p[ef]\d/.test(p) && source === 'c04') ||
    (p === 'lecturas' && source === 'c03')
  )
    back = [source, 'Volver'];
  backLink.style.visibility = back ? 'visible' : 'hidden';
  backLink.href = '#' + (back?.[0] || 'index');
  $('span', backLink).textContent = back?.[1] || 'Misa';
  $('.bt').textContent = document.title =
    p === 'lecturas' && selected !== today ? 'Lecturas' : route.t;
  for (const tab of tabs) {
    const on = tab.hash === '#' + route.cur;
    tab.classList.toggle('on', on);
    if (on) tab.setAttribute('aria-current', 'page');
    else tab.removeAttribute('aria-current');
  }
  el('focus').classList.remove('retraido');
  setFocus(focusMode);
  const target = a && page.contains(el(a)) ? el(a) : null;
  const place = () => {
    if (restore != null) window.scrollTo(0, restore);
    else if (target) scrollInto(target, false);
    else window.scrollTo(0, 0);
  };
  place();
  const start = scrollY;
  if (oldKey && p !== oldKey && !quiet()) {
    const style =
      kind === 'tab'
        ? 'af-fundido'
        : kind === 'back'
          ? 'af-vuelve'
          : 'af-entra';
    page.classList.add(style);
    page.addEventListener(
      'animationend',
      () => routes.get(p).classList.remove(style),
      { once: true },
    );
  }
  function finish() {
    if (ticket !== seq) return;
    if (Math.abs(scrollY - start) < 4 && target && restore == null)
      scrollInto(target, false);
    lastY = scrollY;
    readyPos = true;
    updateBar();
    registerPosition();
  }
  if (target && document.fonts.status !== 'loaded')
    Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, 300)),
    ]).then(() => requestAnimationFrame(finish));
  else requestAnimationFrame(finish);
}
function follow(h, kind = 'forward') {
  if (!validRoute(h)) return;
  motion.cancel();
  dismissNotice();
  clearSelection();
  hide();
  closePrefs();
  if (key === 'lecturas' && h === 'lecturas/' + selected) return;
  const previous = location.hash.slice(1) || 'index';
  const [to, anchor] = parse(h);
  persistPage();
  const same = to === key;
  if (location.hash !== '#' + h) {
    const within = same && (to !== 'lecturas' || anchor.includes(selected));
    if (within)
      history.replaceState({ ...history.state, top: null }, '', '#' + h);
    else history.pushState({ from: previous, misal: true }, '', '#' + h);
  }
  const repeatTab =
    same &&
    !anchor &&
    kind === 'tab' &&
    (to !== 'lecturas' || selected === today);
  if (repeatTab || (same && anchor && page.contains(el(anchor)))) {
    player.stop();
    if (repeatTab) motion.move(0, true);
    else scrollInto(el(anchor), true);
    if (!motion.moving()) {
      updateBar();
      registerPosition();
    }
    return;
  }
  const pos =
    !same && !anchor && to !== 'lecturas' && (kind === 'tab' || kind === 'back')
      ? positionByTab.get(to)
      : null;
  go(kind, pos);
}
function back() {
  motion.cancel();
  dismissNotice();
  clearSelection();
  if (backLink.style.visibility === 'hidden') return;
  const h = backLink.hash.slice(1);
  if (window.top === window && history.state?.from?.split('/')[0] === h) {
    persistPage();
    history.back();
  } else follow(h, 'back');
}
// El gesto de Safari se conserva. La misma acción desde el borde funciona en modo instalado.
function enableBackSwipe() {
  if (!installer.installed()) return;
  let origin = null;
  document.addEventListener(
    'touchstart',
    (e) => {
      origin = null;
      const t = e.touches[0];
      if (
        e.touches.length === 1 &&
        t.clientX < 24 &&
        !modal.open &&
        panel.hidden &&
        backLink.style.visibility !== 'hidden' &&
        !e.target.closest('nav.mini,button,select,input,summary')
      )
        origin = { x: t.clientX, y: t.clientY, at: e.timeStamp };
    },
    { passive: true },
  );
  document.addEventListener(
    'touchmove',
    (e) => {
      if (!origin) return;
      const t = e.touches[0];
      if (
        e.touches.length !== 1 ||
        Math.abs(t.clientY - origin.y) > 35 ||
        t.clientX < origin.x - 6
      )
        origin = null;
    },
    { passive: true },
  );
  document.addEventListener('touchcancel', () => (origin = null), {
    passive: true,
  });
  document.addEventListener(
    'touchend',
    (e) => {
      if (!origin) return;
      const t = e.changedTouches[0],
        dx = t.clientX - origin.x,
        dt = e.timeStamp - origin.at;
      origin = null;
      if (dx > innerWidth * 0.32 || (dx > 55 && dt < 280)) back();
    },
    { passive: true },
  );
}

// Cada texto recibe una dirección para localizarlo al abrir un marcador.
const catalogue = [];
const texts = 'p.tx,p.vr,p.rub,p.note,.bul li,p.psub,h2';
function indexText() {
  for (const section of $$('.chapter')) {
    const k = section.dataset.key;
    const name = title(k);
    catalogue.push({ href: k, label: name, text: name, norm: fold(name) });
    let sub = '';
    $$(texts, section).forEach((n) => {
      if (n.matches('h2')) sub = plain(n.textContent);
      const text = plain(n.textContent);
      if (!text) return;
      catalogue.push({
        href: k + '/' + n.id,
        label: name + (sub && sub !== text ? ' · ' + sub : ''),
        text,
        norm: fold(text),
      });
    });
  }
}
let lastQuery = '';
function search() {
  if (!catalogue.length) indexText();
  sheet(
    'Buscar en el misal',
    `<div class="search-box">${svg('search')}<input type="search" autocorrect="off" enterkeyhint="search" id="find" aria-label="Palabras del texto" placeholder="Palabras del texto…" maxlength="120"></div><div id="results"></div>`,
  );
  const field = el('find'),
    results = el('results');
  let pool = catalogue.slice();
  const date = key === 'lecturas' ? selected : today;
  preferred(date)?.lecturas.forEach((v, i) => {
    const text = [v.tipo, v.cita, ...v.texto.map((t) => t.r || t)].join(' ');
    pool.push({
      href: 'lecturas/l-' + date + '-' + i,
      label: v.tipo + ' · ' + formatDate(date),
      text,
      norm: fold(text),
    });
  });
  function update() {
    lastQuery = field.value;
    const q = fold(lastQuery);
    if (q.length < 2) {
      results.innerHTML =
        '<p class="lead">Busca una oración o escribe las palabras que acabas de oír. Puedes omitir las tildes.</p>' +
        label('Oraciones frecuentes') +
        link('c02/c02-h4', 'Gloria') +
        link('c03/c03-h5', 'Credo') +
        link('c04/l05-santo', 'Santo') +
        link('c05/c05-h1', 'Padre nuestro');
      return;
    }
    const words = q.split(' ');
    const hits = pool.filter((x) => words.every((w) => x.norm.includes(w)));
    const rank = (x) =>
      x.norm === q ? 3 : x.norm.startsWith(q) ? 2 : x.norm.includes(q) ? 1 : 0;
    hits.sort((a, b) => rank(b) - rank(a));
    results.innerHTML =
      '<p role="status" class="lead">' +
      (hits.length === 0
        ? 'Sin resultados. Prueba con menos palabras.'
        : hits.length === 1
          ? 'Un resultado'
          : hits.length > 60
            ? 'Primeros 60 de ' + hits.length + ' resultados'
            : hits.length + ' resultados') +
      '</p>' +
      hits
        .slice(0, 60)
        .map((x) => {
          const start = Math.max(0, x.norm.indexOf(words[0]) - 45);
          let excerpt =
            (start ? '…' : '') +
            x.text.slice(start, start + 155) +
            (x.text.length > start + 155 ? '…' : '');
          const strong = excerpt
            .split(/([a-záéíóúüñ0-9]+)/gi)
            .map((word) =>
              word && words.some((t) => fold(word).includes(t))
                ? '<mark>' + escape(word) + '</mark>'
                : escape(word),
            )
            .join('');
          return `<a class="result" href="#${x.href}">${strong}<small>${escape(x.label)}</small></a>`;
        })
        .join('');
    results.scrollTop = 0;
  }
  field.value = lastQuery;
  field.addEventListener('input', update);
  update();
  field.focus();
  field.setSelectionRange(field.value.length, field.value.length);
}
function mark() {
  const item = point(),
    j = bookmarks.findIndex((b) => b.href === item.href);
  if (j < 0) {
    bookmarks.unshift(item);
    notice('Marcador guardado');
  } else {
    bookmarks.splice(j, 1);
    notice('Marcador eliminado');
  }
  keep('marcas', bookmarks);
  updateBar();
}
function saved() {
  const rows = bookmarks.map((x, j) => {
    const excerpt =
      x.snippet && !x.label.endsWith(' · ' + x.snippet) && x.snippet !== x.label
        ? `<small>${escape(x.snippet)}</small>`
        : '';
    return `<div class="fila"><a href="#${escape(x.href)}">${escape(x.label)}${excerpt}</a>${tool('delete', 'Quitar marcador', 'trash-2', j)}</div>`;
  });
  sheet(
    'Marcadores',
    (last ? label('Continuar leyendo') + link(last.href, last.label) : '') +
      label('Guardados en este dispositivo') +
      (rows.join('') ||
        '<p class="lead">En la página que quieras guardar, pulsa los tres puntos y elige «Guardar marcador».</p>'),
  );
}

function preferred(k) {
  return chooseDay(cache, k, prefs.source);
}
function mergeDays(data, overwrite) {
  const before = JSON.stringify(preferred(selected));
  merge(cache, data, overwrite, bookmarks);
  keep('dias', cache);
  paintDays(before !== JSON.stringify(preferred(selected)));
}
let fetching = false,
  lastFetch = 0;
async function syncDays(manual = false) {
  if (fetching) {
    if (manual) notice('Buscando las lecturas…');
    return;
  }
  fetching = true;
  lastFetch = Date.now();
  if (manual) notice('Buscando las lecturas…');
  const controller = new AbortController(),
    timeout = setTimeout(() => controller.abort(), 11000);
  try {
    const res = await fetch(feed, {
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) throw Error('HTTP ' + res.status);
    const data = await res.json();
    mergeDays(data, true);
    if (manual)
      notice(
        preferred(selected)
          ? 'Lecturas disponibles en este dispositivo.'
          : 'Aún no hay lecturas para esa fecha.',
      );
  } catch {
    if (manual)
      notice('No se pudo actualizar. Se conservan las lecturas guardadas.');
  } finally {
    clearTimeout(timeout);
    fetching = false;
    if (el('day-status'))
      el('day-status').textContent =
        'No hay lecturas guardadas para esta fecha. Puedes elegir otro día o volver a intentarlo con conexión.';
  }
}
async function loadDays() {
  try {
    const res = await fetch('./lecturas-iniciales.json');
    if (res.ok) mergeDays(await res.json(), false);
  } catch {}
  await syncDays();
}
function paintDays(repaint) {
  home();
  shortcuts();
  if (key === 'lecturas' && repaint && !player.active()) {
    const pos = atTop()?.id;
    renderDay();
    measure();
    const jump = pos || parse(location.hash)[1];
    if (jump && page.contains(el(jump))) scrollInto(el(jump), false);
    updateBar();
  }
}
function calendar() {
  const current = key === 'lecturas' ? selected : today;
  const days = [
    ...new Set([...Object.keys(cache), current, today, adjacent(today, 1)]),
  ]
    .sort()
    .reverse();
  const rows = days
    .map(
      (k) =>
        `<a href="#lecturas/${k}" class="day-option" ${k === current ? 'aria-current="date"' : ''}><span>${k === today ? 'Hoy · ' : k === adjacent(today, 1) ? 'Mañana · ' : ''}${formatDate(k)}<small>${escape(preferred(k)?.titulo || 'Pendiente de actualizar')}</small></span>${svg('chevron-right')}</a>`,
    )
    .join('');
  sheet(
    'Calendario de lecturas',
    `<form id="calendario-form">
      <label for="pickday">Ir a una fecha</label>
      <div class="selector-dia">
        <div class="campo-fecha">
          <input type="date" id="pickday" value="${current}" min="1900-01-01" max="2099-12-31" required>
          <span class="fecha-visible" aria-hidden="true"><span id="valor-fecha"></span>${svg('calendar-days')}</span>
        </div>
        <button type="submit">Ir</button>
      </div>
    </form>
    <div class="dias-calendario" role="region" aria-label="Fechas de las lecturas">
      ${rows}${btn('refresh', 'Actualizar lecturas', 'refresh-cw', 'btn full')}
    </div>`,
  );
  // El campo nativo conserva la interacción y su etiqueta accesible.
  // La fecha que se ve en el móvil se centra al margen del formato de iOS.
  const input = el('pickday');
  const displayDate = () => {
    el('valor-fecha').textContent = input.value
      ? input.value.split('-').reverse().join('/')
      : 'dd/mm/aaaa';
  };
  input.addEventListener('input', displayDate);
  input.addEventListener('change', displayDate);
  displayDate();
  // El selector de iOS puede emitir varios cambios al mover sus ruedas.
  // Navegamos únicamente al confirmar la fecha.
  el('calendario-form').onsubmit = (event) => {
    event.preventDefault();
    const date = input.value;
    if (fullDate(date)) follow('lecturas/' + date);
  };
}

async function refreshLock() {
  if (!focusMode || document.hidden) {
    if (lock) {
      const pending = lock;
      lock = null;
      try {
        await pending.release();
      } catch {}
    }
    return;
  }
  if (!navigator.wakeLock || lock || gettingLock) return;
  gettingLock = true;
  try {
    const fresh = await navigator.wakeLock.request('screen');
    if (!focusMode || document.hidden) {
      await fresh.release();
      return;
    }
    lock = fresh;
    fresh.addEventListener('release', () => {
      if (lock === fresh) lock = null;
    });
  } catch {
    notice('No se ha podido mantener encendida la pantalla.');
  } finally {
    gettingLock = false;
  }
}
function refreshDate() {
  const day = now();
  if (day !== today) {
    const was = today;
    today = day;
    chosen = { day: today, pf: '', pe: '' };
    if (
      key === 'lecturas' &&
      selected === was &&
      location.hash === '#lecturas' &&
      !player.active()
    )
      go();
    else if (key !== 'lecturas') selected = today;
    home();
    shortcuts();
    syncDays();
  } else if (Date.now() - lastFetch > 1800000) syncDays();
}

const actions = {
  close: hide,
  more,
  search,
  saved,
  prefs: prefsPanel,
  advanced,
  probar: player.testVoice,
  prepare,
  jump,
  calendar,
  install: installer.install,
  'native-install': installer.prompt,
  'apply-plan': () => {
    getPlan();
    notice('Accesos guardados para hoy.');
  },
  'begin-plan': () => {
    getPlan();
    setFocus(true);
    follow('c02');
  },
  mark: () => {
    hide();
    mark();
  },
  delete: (v) => {
    bookmarks.splice(Number(v), 1);
    keep('marcas', bookmarks);
    saved();
  },
  today: () => follow('lecturas/' + today),
  day: (v) => follow('lecturas/' + adjacent(selected, Number(v))),
  refresh: () => {
    hide();
    syncDays(true);
  },
  voice: (v) => {
    hide();
    player.play(v);
  },
  listen: () => (player.active() ? player.pause() : player.play()),
  pause: player.pause,
  stop: player.stop,
  forward: () => player.move(1),
  rewind: () => player.move(-1),
  focus: () => {
    setFocus(!focusMode, true);
    updateBar();
  },
};
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)
    return;
  if (!panel.hidden && !panel.contains(e.target) && !aa.contains(e.target))
    closePrefs();
  const b = e.target.closest('button');
  if (b) {
    if (b.matches('[data-f],[data-n],[data-j],[data-lf]')) {
      change(b);
      return;
    }
    const fn = actions[b.dataset.action];
    if (fn) {
      clearSelection();
      e.preventDefault();
      fn(b.dataset.value || '', b);
    }
    return;
  }
  const a = e.target.closest('a[href^="#"]');
  if (a) {
    if (a.classList.contains('skip')) {
      e.preventDefault();
      el('contenido').focus();
      return;
    }
    e.preventDefault();
    if (a === backLink) {
      back();
      return;
    }
    follow(a.hash.slice(1), a.closest('.tabs') ? 'tab' : 'forward');
  } else if (
    reading &&
    page.contains(e.target) &&
    !e.target.closest('summary,select,input') &&
    !window.getSelection()?.toString()
  ) {
    el('focus').classList.remove('retraido');
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.open) {
    if (!panel.hidden) {
      closePrefs();
      aa.focus();
    } else if (player.active()) player.stop();
    else if (focusMode) setFocus(false);
  }
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    search();
  }
});
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
window.addEventListener('hashchange', () => go('back', history.state?.top));
window.addEventListener(
  'scroll',
  () => {
    if (!readyPos) return;
    if (!frame) frame = requestAnimationFrame(updateBar);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(registerPosition, 220);
  },
  { passive: true },
);
window.addEventListener('resize', () => {
  if (!frame) frame = requestAnimationFrame(updateBar);
});
window.addEventListener('pagehide', () => {
  registerPosition();
  player.stop();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) registerPosition();
  else refreshDate();
  refreshLock();
});
window.addEventListener('online', () => syncDays());
apply();
setup();
enableBackSwipe();
go('open');
loadDays();
installer.register();
