'use strict';
(() => {
  const $ = (s, p = document) => p.querySelector(s),
    $$ = (s, p = document) => Array.from(p.querySelectorAll(s)),
    el = (id) => document.getElementById(id);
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
  const escape = (t) =>
    String(t ?? '').replace(
      /[<>"'&]/g,
      (k) =>
        ({
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;',
          '&': '&amp;',
        })[k],
    );
  const plain = (s) =>
    String(s || '')
      .replace(/\s+/g, ' ')
      .replace(/^[℣℟]\s*/, '')
      .trim();
  const fold = (s) =>
    plain(s)
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  const svg = (n) =>
    `<svg class="ico" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const btn = (a, t, i = '', cls = 'btn', value = '') =>
    `<button type="button" data-action="${a}" data-value="${escape(value)}" class="${cls}">${i ? svg(i) : ''}${escape(t)}</button>`;
  const tool = (a, t, i, v = '') =>
    `<button type="button" aria-label="${escape(t)}" title="${escape(t)}" data-action="${a}" data-value="${escape(v)}" class="tool">${svg(i)}</button>`;
  const link = (href, name) =>
    `<a href="#${escape(href)}" class="indice-link">${escape(name)}${svg('chevron-right')}</a>`;
  const clamp = (v, l, h) => Math.max(l, Math.min(v, h));
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (d) =>
    d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const now = () => dateKey(new Date());
  const fromDate = (key) => new Date(key + 'T12:00:00');
  const adjacent = (k, n) => {
    let d = fromDate(k);
    d.setDate(d.getDate() + n);
    return dateKey(d);
  };
  const formatDate = (k, year = false) => {
    const s = fromDate(k).toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: year ? 'numeric' : undefined,
    });
    return s[0].toUpperCase() + s.slice(1);
  };
  let today = now(),
    selected = today,
    cache = read('dias', {}),
    bookmarks = read('marcas', []),
    last = read('ultima', null);
  let prefs = {
    theme: 'papel',
    size: 20,
    line: 1.63,
    font: 'libro',
    align: 'left',
    source: 'cr',
    rate: 1,
    voice: '',
    ...read('prefs', {}),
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
    creditos: 'Créditos',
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
  const fullDate = (k) =>
    /^\d{4}-\d\d-\d\d$/.test(k || '') &&
    Number.isFinite(+fromDate(k)) &&
    dateKey(fromDate(k)) === k;
  function notice(t) {
    const a = el('aviso');
    a.textContent = t;
    clearTimeout(timer);
    timer = setTimeout(() => (a.textContent = ''), 3600);
  }
  function hide() {
    if (modal.open) modal.close();
    body.classList.remove('modal-open');
    modal.replaceChildren();
  }
  function sheet(name, html) {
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
  function apply() {
    root.dataset.tema = prefs.theme;
    root.style.setProperty('--size', prefs.size / 16 + 'rem');
    root.style.setProperty('--leading', prefs.line);
    root.style.setProperty(
      '--reading',
      prefs.font === 'libro' ? 'var(--serif)' : 'Inter,system-ui,sans-serif',
    );
    root.style.setProperty('--text-align', prefs.align);
    $('meta[name=theme-color]').content = getComputedStyle(root)
      .getPropertyValue('--bg')
      .trim();
  }
  function tabs(k, options) {
    return (
      '<div class="controls">' +
      options
        .map(
          ([v, name]) =>
            `<button type="button" data-action="choice" data-pref="${k}" data-value="${v}" class="${String(prefs[k]) === v ? 'on' : ''}" aria-pressed="${String(prefs[k]) === v}">${name}</button>`,
        )
        .join('') +
      '</div>'
    );
  }
  const label = (s) => `<p class="smalltitle">${s}</p>`;
  function preferences() {
    const scroll = modal.open ? modal.scrollTop : 0;
    const voices = (window.speechSynthesis?.getVoices() || []).filter((v) =>
      v.lang.startsWith('es'),
    );
    sheet(
      'Ajustes de lectura',
      `
 <p id="demo-lectura">Y con tu espíritu.</p>
 <div class="ajuste"><span>Tamaño · <strong>${prefs.size}</strong></span><div class="step">${tool('size', 'Reducir letra', 'minus', -1)}${btn('size', 'Aa', '', 'tool', 0)}${tool('size', 'Ampliar letra', 'plus', 1)}</div></div>
 ${
   label('Fondo') +
   tabs('theme', [
     ['papel', 'Marfil'],
     ['claro', 'Blanco'],
     ['azul', 'Azul'],
     ['noche', 'Noche'],
   ])
 }
 ${
   label('Tipografía') +
   tabs('font', [
     ['libro', 'Libro'],
     ['sans', 'Palo seco'],
   ])
 }
 ${
   label('Interlineado') +
   tabs('line', [
     ['1.45', 'Ajustado'],
     ['1.63', 'Normal'],
     ['1.9', 'Amplio'],
   ])
 }
 ${
   label('Alineación') +
   tabs('align', [
     ['left', 'Izquierda'],
     ['justify', 'Justificado'],
   ])
 }
 ${
   label('Lecturas del día') +
   tabs('source', [
     ['cr', 'Ciudad Redonda'],
     ['mcd', 'La Misa de cada día'],
   ])
 }
 ${
   window.speechSynthesis
     ? label('Velocidad de voz') +
       tabs('rate', [
         ['0.8', 'Lenta'],
         ['1', 'Normal'],
         ['1.2', 'Rápida'],
       ]) +
       `<label>Voz en español<select id="choose-voice"><option value="">Automática</option>${voices.map((v) => `<option value="${escape(v.voiceURI)}" ${v.voiceURI === prefs.voice ? 'selected' : ''}>${escape(v.name + ' · ' + v.lang)}</option>`).join('')}</select></label>`
     : ''
 }
 ${btn('install', 'Instalación y uso sin conexión', 'download', 'indice-link')}${link('creditos', 'Créditos y edición')}
 ${btn('close', 'Listo', 'check', 'btn principal full')}`,
    );
    modal.scrollTop = scroll;
    if (el('choose-voice'))
      el('choose-voice').onchange = (e) => {
        prefs.voice = e.target.value;
        keep('prefs', prefs);
      };
  }
  let settingsAnchor;
  function changePref(k, v) {
    stopVoice();
    if (k === 'size')
      prefs.size = v === '0' ? 20 : clamp(prefs.size + Number(v), 16, 34);
    else prefs[k] = ['rate', 'line'].includes(k) ? Number(v) : v;
    keep('prefs', prefs);
    apply();
    if (k === 'source') paintDays(true);
    if (reading && settingsAnchor?.id && el(settingsAnchor.id))
      scrollInto(el(settingsAnchor.id), false);
    preferences();
  }
  function home() {
    el('hoy').textContent = formatDate(today);
    const day = preferred(today),
      name = day?.titulo;
    el('celebracion').hidden = !name;
    el('celebracion').textContent = name || '';
    const r = el('retomar');
    r.hidden = !last || !validRoute(last.href);
    if (!r.hidden)
      r.innerHTML = `<a href="#${escape(last.href)}">${svg('book-marked')}<span>Continuar en <strong>${escape(last.label)}</strong></span></a>${tool('forget', 'Ocultar última posición', 'x')}`;
  }
  const jumpCard = (route, t, d) =>
    `<a class="jump-card" href="#${escape(route)}">${svg('book-open')}<span>${escape(t)}<small>${escape(d)}</small></span>${svg('chevron-right')}</a>`;
  function setup() {
    for (const [k, section] of routes) {
      if (/^(c|pe|pf)\d+$/.test(k)) section.classList.add('chapter');
      if (['plegarias', 'prefacios'].includes(k)) {
        const heading =
          k === 'prefacios' ? '93 prefacios · 17 grupos' : '10 plegarias';
        section.insertAdjacentHTML(
          'afterbegin',
          `<header class="page-title"><span class="label-top">${heading}</span><h1>${title(k)}</h1></header>
   <div class="search-box">${svg('search')}<input type="search" enterkeyhint="search" aria-label="Buscar en ${k}" placeholder="Nombre o palabras que escuchas…" id="filter-${k}"></div>
   <div class="matches" hidden></div>`,
        );
        const fields = $$('h2,.intro,.groups,.list,.recog', section).filter(
          (n) => n.parentElement === section,
        );
        el('filter-' + k).addEventListener('input', (e) => {
          const term = fold(e.target.value);
          fields.forEach((x) => (x.hidden = !!term));
          const out = $('.matches', section);
          out.hidden = !term;
          if (term) {
            const rows = (k === 'prefacios' ? listPF : listPE).filter(
              (entry) => {
                const [key, anchor] = entry.href.split('/');
                const text = fold(
                  entry.label +
                    ' ' +
                    (anchor ? el(anchor) : routes.get(key)).textContent,
                );
                return term.split(' ').every((word) => text.includes(word));
              },
            );
            out.innerHTML =
              rows.map(({ href, label }) => link(href, label)).join('') ||
              '<p class="mensaje">No hay coincidencias. Prueba con menos palabras.</p>';
          }
        });
      }
    }
    el('c03-h1').insertAdjacentHTML('afterend', '<div id="ir-lect"></div>');
    el('l05-prefacio').insertAdjacentHTML(
      'beforebegin',
      '<div id="ir-pf"></div>',
    );
    el('l05-pe').insertAdjacentHTML('beforebegin', '<div id="ir-pe"></div>');
    $('.pn', el('p-c07')).lastElementChild.outerHTML =
      '<a href="#index" class="nx"><small>Terminar</small>Volver a la portada</a>';
    for (const k of ['c02', 'c03', 'c04', 'c05', 'c06']) {
      const head = $('.ph .num', routes.get(k));
      if (head) head.textContent = 'Ordinario · ' + head.textContent;
    }
    $('#p-c04 .pfb').insertAdjacentHTML(
      'beforeend',
      link('prefacios', 'Buscar entre todos los prefacios'),
    );
    $('nav.recog', el('p-c04')).insertAdjacentHTML(
      'beforeend',
      link('plegarias', 'Ver todas las plegarias'),
    );
    $$('span.m').forEach((m) => {
      m.setAttribute('aria-label', m.title || '');
      m.setAttribute('role', 'img');
    });
    shortcuts();
    indexText();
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
    if (!routes.has(p)) return ['index', ''];
    return [p, a];
  }
  function scrollInto(n, flash = true) {
    if (!n) return;
    let dt = n.closest('details');
    if (dt) dt.open = true;
    const mini = $('nav.mini:not(.pfb)', page);
    const top =
      el('barra').getBoundingClientRect().height +
      (mini && n !== mini ? mini.offsetHeight : 0) +
      14;
    window.scrollTo(
      0,
      Math.max(
        0,
        Math.floor(window.scrollY + n.getBoundingClientRect().top - top),
      ),
    );
    if (flash && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      n.classList.remove('highlight');
      n.classList.add('highlight');
      setTimeout(() => n.classList.remove('highlight'), 2100);
    }
  }
  function atTop() {
    if (!page) return null;
    const nodes = $$(
      'h2[id],p.tx[id],p.vr[id],p.cita[id],p.rub[id],p.note[id],.bul li[id]',
      page,
    );
    const y =
      el('barra').offsetHeight +
      ($('nav.mini:not(.pfb)', page)?.offsetHeight || 0) +
      28;
    if (window.scrollY < 12) return null;
    let left = 0,
      right = nodes.length;
    while (left < right) {
      const mid = (left + right) >> 1;
      if (nodes[mid].getBoundingClientRect().bottom < y) left = mid + 1;
      else right = mid;
    }
    return nodes[left] || nodes.at(-1);
  }
  function point(n = atTop()) {
    let section = n?.closest('.lx,.pref');
    let h = section?.querySelector('h2') || (n?.matches('h2') ? n : null);
    if (n && !h)
      for (const e of $$('h2[id]', page))
        if (e.compareDocumentPosition(n) & 4) h = e;
    const prefix = key === 'lecturas' ? formatDate(selected) : title(key);
    const extra = h ? plain(h.textContent) : '';
    return {
      href:
        key + (n?.id ? '/' + n.id : key === 'lecturas' ? '/' + selected : ''),
      label: extra && extra !== prefix ? prefix + ' · ' + extra : prefix,
      snippet: n ? plain(n.textContent).slice(0, 110) : '',
    };
  }
  function registerPosition() {
    if (!readyPos || !reading || modal.open) return;
    last = point();
    keep('ultima', last);
  }
  function updateBar() {
    frame = 0;
    const max = document.documentElement.scrollHeight - window.innerHeight;
    root.style.setProperty(
      '--pg',
      reading && max > 0 ? clamp(scrollY / max, 0, 1) : 0,
    );
    if (!reading) return;
    const mini = $('nav.mini:not(.pfb)', page);
    if (mini) {
      const limit = el('barra').offsetHeight + mini.offsetHeight + 55;
      const links = $$('a', mini);
      const target = links
        .filter(
          (a) =>
            el(a.hash.split('/').pop())?.getBoundingClientRect().top <= limit,
        )
        .at(-1);
      if (target !== $('.on', mini)) {
        links.forEach((a) => a.classList.toggle('on', a === target));
        if (target) {
          const ol = $('ol', mini);
          ol.scrollLeft +=
            target.getBoundingClientRect().left -
            ol.getBoundingClientRect().left -
            (ol.clientWidth - target.offsetWidth) / 2;
        }
      }
    }
    const here = bookmarks.length ? point().href : '';
    const saved = bookmarks.some((b) => b.href === here);
    if (el('mark').getAttribute('aria-pressed') === String(saved)) return;
    el('mark').setAttribute('aria-pressed', String(saved));
    el('mark').classList.toggle('on', saved);
    el('mark').innerHTML =
      svg(saved ? 'bookmark-check' : 'bookmark') +
      '<span>' +
      (saved ? 'Guardado' : 'Guardar') +
      '</span>';
  }
  function go() {
    const [p, a] = parse(location.hash);
    clearTimeout(saveTimer);
    readyPos = false;
    const ticket = ++seq;
    if (modal.open) hide();
    stopVoice();
    (page || routes.get('index')).classList.remove('on');
    page = routes.get(p);
    key = p;
    page.classList.add('on');
    reading = page.classList.contains('chapter') || p === 'lecturas';
    if (p === 'lecturas') {
      const match = a.match(/\d{4}-\d\d-\d\d/);
      selected = match && fullDate(match[0]) ? match[0] : today;
      renderDay();
    }
    el('listen').disabled = p === 'lecturas' && !preferred(selected);
    if (p === 'index') home();
    if (
      p === 'lecturas' &&
      !preferred(selected) &&
      Date.now() - lastFetch > 60000
    )
      syncDays();
    if (!reading && focusMode) setFocus(false);
    body.classList.toggle('lectura', reading);
    el('ubicacion').textContent = title(p);
    document.title = title(p) + ' · Misal Romano';
    $$('#pestanas a').forEach((n) => {
      if (n.hash === '#' + (p === 'creditos' ? 'index' : p))
        n.setAttribute('aria-current', 'page');
      else n.removeAttribute('aria-current');
    });
    const jump = a && page.contains(el(a)) ? el(a) : null;
    if (jump) scrollInto(jump, false);
    else window.scrollTo(0, 0);
    const fix = () => {
      if (seq !== ticket) return;
      if (jump) scrollInto(jump);
      readyPos = true;
      updateBar();
      registerPosition();
    };
    if (jump)
      Promise.race([
        document.fonts.ready,
        new Promise((resolve) => setTimeout(resolve, 300)),
      ]).then(() => requestAnimationFrame(fix));
    else requestAnimationFrame(fix);
    if (reading) refreshLock();
  }
  function follow(h) {
    if (!validRoute(h)) return;
    registerPosition();
    if (modal.open) hide();
    if (location.hash !== '#' + h) {
      const previous = location.hash || '#index';
      const same = previous.split('/')[0] === ('#' + h).split('/')[0];
      if (same && key !== 'lecturas')
        history.replaceState(history.state, '', '#' + h);
      else history.pushState({ previous }, '', '#' + h);
    }
    go();
  }
  function back() {
    if (history.state?.previous) {
      registerPosition();
      history.back();
      return;
    }
    follow(
      /^pf\d/.test(key)
        ? 'prefacios'
        : /^pe\d/.test(key)
          ? 'plegarias'
          : 'index',
    );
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
 ${label('Opciones') + btn('prefs', 'Ajustes de lectura', 'type', 'indice-link') + btn('search', 'Buscar en el misal', 'search', 'indice-link') + btn('prepare', 'Preparar la Misa', 'book-marked', 'indice-link') + link('index', 'Volver a la portada')}`,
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
      $$(texts, section).forEach((n, j) => {
        if (!n.id) n.id = 't-' + k + '-' + j;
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
        x.norm === q
          ? 3
          : x.norm.startsWith(q)
            ? 2
            : x.norm.includes(q)
              ? 1
              : 0;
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
    field.select();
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
    const rows = bookmarks.map(
      (x, j) =>
        `<div class="fila"><a href="#${escape(x.href)}">${escape(x.label)}<small>${escape(x.snippet)}</small></a>${tool('delete', 'Quitar marcador', 'trash-2', j)}</div>`,
    );
    sheet(
      'Marcadores',
      (last ? label('Continuar leyendo') + link(last.href, last.label) : '') +
        label('Guardados en este dispositivo') +
        (rows.join('') ||
          '<p class="lead">Pulsa «Guardar» en la barra inferior de lectura para volver a ese párrafo.</p>'),
    );
  }

  // El repositorio original publica cada día una selección fechada.
  const feed = 'https://aguillenpeche.github.io/MisalRomano/lecturas.json';
  const validDay = (x) =>
    x &&
    Array.isArray(x.lecturas) &&
    x.lecturas.length > 0 &&
    x.lecturas.every(
      (i) =>
        i &&
        typeof i.tipo === 'string' &&
        Array.isArray(i.texto) &&
        i.texto.every((t) => typeof t === 'string' || typeof t?.r === 'string'),
    );
  function preferred(k) {
    const d = cache[k];
    return prefs.source === 'mcd' && validDay(d?.mcd)
      ? d.mcd
      : validDay(d)
        ? d
        : validDay(d?.mcd)
          ? d.mcd
          : null;
  }
  function mergeDays(data, overwrite) {
    if (!data?.dias || typeof data.dias !== 'object')
      throw Error('Datos sin fechas');
    const before = JSON.stringify(preferred(selected));
    let n = 0;
    for (const [k, d] of Object.entries(data.dias)) {
      if (!fullDate(k) || (!validDay(d) && !validDay(d?.mcd))) continue;
      n++;
      if (!cache[k] || overwrite) {
        const old = cache[k];
        const item = validDay(d) ? { ...d } : { ...old };
        if (validDay(d.mcd) || validDay(old?.mcd))
          item.mcd = validDay(d.mcd) ? d.mcd : old.mcd;
        cache[k] = item;
      }
    }
    if (!n) throw Error('Sin lecturas');
    const dates = Object.keys(cache).sort();
    for (const date of dates.slice(0, -60))
      if (
        !bookmarks.some(
          (b) => b.href.startsWith('lecturas/') && b.href.includes(date),
        )
      )
        delete cache[date];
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
      el('day-status')?.remove();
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
    if (key === 'lecturas' && repaint && !voice) {
      const pos = atTop()?.id;
      renderDay();
      const jump = pos || parse(location.hash)[1];
      if (jump && page.contains(el(jump))) scrollInto(el(jump), false);
      updateBar();
    }
  }
  function calendar() {
    const days = [
      ...new Set([...Object.keys(cache), today, adjacent(today, 1)]),
    ]
      .sort()
      .reverse();
    const rows = days
      .map(
        (k) =>
          `<a href="#lecturas/${k}" class="day-option ${k === today ? 'on' : ''}"><span>${k === today ? 'Hoy · ' : k === adjacent(today, 1) ? 'Mañana · ' : ''}${formatDate(k)}<small>${escape(preferred(k)?.titulo || 'Pendiente de actualizar')}</small></span>${svg('chevron-right')}</a>`,
      )
      .join('');
    sheet(
      'Calendario de lecturas',
      `<label>Ir a una fecha<input type="date" id="pickday" value="${key === 'lecturas' ? selected : today}" min="1900-01-01" max="2099-12-31"></label>${rows}${btn('refresh', 'Actualizar lecturas', 'refresh-cw', 'btn full')}`,
    );
    el('pickday').onchange = (e) => {
      if (fullDate(e.target.value)) follow('lecturas/' + e.target.value);
    };
  }
  function renderDay() {
    const k = selected,
      d = preferred(k),
      mcd = d && cache[k].mcd === d;
    let html = `<div class="navega-dia">${tool('day', 'Día anterior', 'chevron-left', -1)}<button class="fecha" data-action="calendar">${svg('calendar-days')}${formatDate(k, true)}${svg('chevron-down')}</button>${tool('day', 'Día siguiente', 'chevron-right', 1)}</div>`;
    const links = `<div class="linea lextra">${k !== today ? btn('today', 'Hoy', 'calendar-check', 'link') : ''}${btn('refresh', 'Actualizar lecturas', 'refresh-cw', 'link')}</div>`;
    if (!d) {
      html += `<h1 class="day-title">Lecturas del día</h1>${fetching ? '<p id="day-status" class="lead">Comprobando las lecturas…</p>' : ''}<p class="mensaje">${svg('info')}No hay lecturas guardadas para el ${fromDate(k).toLocaleDateString('es-ES')}. Puedes actualizar o elegir otro día en el calendario.</p>${links}`;
    } else {
      html += `<h1 class="day-title">${escape(d.titulo || 'Lecturas del día')}</h1>`;
      if ((prefs.source === 'mcd') !== mcd)
        html += `<p class="mensaje">Para este día se muestra la versión disponible de ${mcd ? 'La Misa de cada día' : 'Ciudad Redonda'}.</p>`;
      html +=
        '<nav class="mini" aria-label="Lecturas del día"><ol>' +
        d.lecturas
          .map(
            (v, i) =>
              `<li><a href="#lecturas/l-${k}-${i}">${escape(v.tipo.replace('Salmo responsorial', 'Salmo'))}</a></li>`,
          )
          .join('') +
        '</ol></nav>';
      const response = (t) =>
        `<p class="vr pueblo"><span class="m t" role="img" aria-label="Todos">℟</span>${escape(t)}</p>`;
      d.lecturas.forEach((v, i) => {
        const id = 'l-' + k + '-' + i;
        html += `<section class="lx" id="${id}"><div class="fila"><h2 id="h-${id}">${escape(v.tipo)}</h2>${tool('voice', 'Escuchar ' + v.tipo, 'volume-2', id)}</div><p class="cita">${escape(v.cita)}</p>`;
        for (const t of v.texto)
          html +=
            typeof t === 'string'
              ? `<p class="tx">${escape(t)}</p>`
              : response(t.r);
        if (v.fin)
          html +=
            `<p class="vr"><span class="m" role="img" aria-label="Lector">℣</span>${escape(v.fin)}</p>` +
            response(
              v.fin.includes('Señor')
                ? 'Gloria a ti, Señor Jesús.'
                : 'Te alabamos, Señor.',
            );
        html += '</section>';
      });
      html += `<p class="fuente">Lecturas de ${mcd ? 'La Misa de cada día' : 'Ciudad Redonda'} · ${fromDate(k).toLocaleDateString('es-ES')}<br>Leccionario · © Conferencia Episcopal Española.<br>La celebración puede variar según la diócesis.</p>${links}`;
    }
    if (k === today || k === adjacent(today, 1))
      html += `<p class="fuente"><a href="https://www.ciudadredonda.org/${k === today ? 'evangelio-lecturas-hoy' : 'evangelio-de-manana'}/" rel="noopener noreferrer" target="_blank">Ciudad Redonda ↗</a>${k === today ? '<a href="https://www.misadecadadia.es/read.html" rel="noopener noreferrer" target="_blank">La Misa de cada día ↗</a>' : ''}</p>`;
    el('dia').innerHTML =
      html +
      '<a class="back-lecture" href="#c03/c03-h4">Continuar en la liturgia de la Palabra</a>';
    $$('.lx p', el('dia')).forEach((n, i) => (n.id = 'v-' + k + '-' + i));
    el('listen').disabled = !d;
  }

  // Lectura en voz alta. El navegador determina qué voces hay instaladas.
  const synth = window.speechSynthesis;
  let voice = null;
  function stopVoice() {
    if (voice) {
      voice = null;
      synth?.cancel();
    }
    $('.speaking', page || document)?.classList.remove('speaking');
    el('player').hidden = true;
    el('player').replaceChildren();
    el('listen').classList.remove('on');
  }
  function chunks(text) {
    const parts = [];
    let rest = plain(text);
    while (rest.length > 165) {
      const piece = rest.slice(0, 164);
      let split = Math.max(
        piece.lastIndexOf('. '),
        piece.lastIndexOf('? '),
        piece.lastIndexOf('! '),
        piece.lastIndexOf(', '),
        piece.lastIndexOf('; '),
      );
      if (split < 65) split = piece.lastIndexOf(' ');
      if (split < 1) split = 163;
      parts.push(rest.slice(0, split + 1));
      rest = rest.slice(split + 1).trim();
    }
    if (rest) parts.push(rest);
    return parts;
  }
  function voiceControls() {
    if (!voice) return;
    el('player').hidden = false;
    el('player').innerHTML =
      tool('rewind', 'Párrafo anterior', 'skip-back') +
      tool(
        'pause',
        voice.paused ? 'Reanudar' : 'Pausar',
        voice.paused ? 'play' : 'pause',
      ) +
      tool('forward', 'Párrafo siguiente', 'skip-forward') +
      tool('stop', 'Detener', 'square');
  }
  function speakNext() {
    const state = voice;
    if (!state || state.paused) return;
    const part = state.queue[state.pos];
    if (!part) return stopVoice();
    const { node, phrase } = part;
    if (!node.classList.contains('speaking')) {
      $('.speaking', page)?.classList.remove('speaking');
      node.classList.add('speaking');
      const box = node.getBoundingClientRect();
      if (
        box.top < el('barra').offsetHeight + 61 ||
        box.bottom > innerHeight - 172
      )
        scrollInto(node, false);
    }
    const sentence = new SpeechSynthesisUtterance(phrase);
    const voices = synth.getVoices();
    const match =
      voices.find(
        (v) => v.voiceURI === prefs.voice && v.lang.startsWith('es'),
      ) ||
      voices.find(
        (v) =>
          v.lang.toLowerCase().replace('_', '-') === 'es-es' && v.localService,
      );
    if (match) sentence.voice = match;
    sentence.lang = match?.lang || 'es-ES';
    sentence.rate = prefs.rate;
    state.current = sentence;
    sentence.onend = () => {
      if (voice !== state || state.current !== sentence) return;
      state.pos++;
      speakNext();
    };
    sentence.onerror = () => {
      if (voice !== state || state.current !== sentence) return;
      stopVoice();
      notice(
        'No se pudo leer. Comprueba las voces en español del dispositivo.',
      );
    };
    synth.speak(sentence);
  }
  function startVoice(section) {
    if (!synth || !window.SpeechSynthesisUtterance) {
      notice('Este navegador no dispone de lectura en voz alta.');
      return;
    }
    if (voice && !section) {
      stopVoice();
      return;
    }
    stopVoice();
    const scope = section ? el(section) : page;
    const nodes = $$('h2,p.tx,p.vr,.bul li,p.cita,p.psub', scope).filter(
      (n) => n.getClientRects().length,
    );
    const next = section
      ? 0
      : nodes.findIndex(
          (n) =>
            n.getBoundingClientRect().bottom >= el('barra').offsetHeight + 75,
        );
    const queue = nodes.flatMap((node) =>
      chunks(node.textContent).map((phrase) => ({ node, phrase })),
    );
    if (!queue.length) return notice('No hay texto para leer.');
    const start = queue.findIndex((i) => i.node === nodes[next]);
    voice = { queue, pos: Math.max(0, start), current: null, paused: false };
    voiceControls();
    el('listen').classList.add('on');
    synth.resume();
    speakNext();
  }
  function moveVoice(n) {
    if (!voice) return;
    const { queue, pos } = voice;
    let j = pos;
    while (queue[j]?.node === queue[pos]?.node && j >= 0 && j < queue.length)
      j += n;
    if (n < 0) {
      while (j > 0 && queue[j - 1]?.node === queue[j]?.node) j--;
    }
    voice.pos = Math.max(j, 0);
    voice.current = null;
    synth.cancel();
    voice.paused = false;
    voiceControls();
    synth.resume();
    speakNext();
  }
  function pauseVoice() {
    if (!voice) return;
    voice.paused = !voice.paused;
    if (voice.paused) {
      voice.current = null;
      synth.cancel();
    } else {
      synth.resume();
      speakNext();
    }
    voiceControls();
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
  function setFocus(on) {
    focusMode = on;
    body.classList.toggle('concentrado', on);
    el('focus').innerHTML =
      svg(on ? 'minimize' : 'maximize') +
      '<span>' +
      (on ? 'Salir' : 'En Misa') +
      '</span>';
    el('focus').setAttribute('aria-pressed', String(on));
    refreshLock();
  }

  // La copia sin conexión se limita al directorio de esta aplicación.
  let promptInstall = null,
    offline = 'Preparando la copia en el dispositivo…';
  const installed = () =>
    navigator.standalone === true ||
    matchMedia('(display-mode: standalone)').matches;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    promptInstall = event;
  });
  window.addEventListener('appinstalled', () => {
    promptInstall = null;
    if (el('estado-offline')) install();
  });
  function offlineStatus(msg) {
    offline = msg;
    if (el('estado-offline')) el('estado-offline').textContent = msg;
  }
  async function register() {
    if (!('serviceWorker' in navigator) || !window.isSecureContext)
      return offlineStatus(
        'Para guardar el misal sin conexión, abre el enlace HTTPS en Safari o Chrome.',
      );
    try {
      const reg = await navigator.serviceWorker.register('./sw.js', {
        scope: './',
        updateViaCache: 'none',
      });
      const check = async () => {
        if (!reg.active || reg.active.state !== 'activated') return;
        const ch = new MessageChannel();
        ch.port1.onmessage = (e) => {
          offlineStatus(
            e.data
              ? 'Misal guardado para leer sin conexión.'
              : 'Abre de nuevo la aplicación con conexión para completar la descarga.',
          );
          ch.port1.close();
        };
        reg.active.postMessage('ready', [ch.port2]);
      };
      if (reg.installing)
        reg.installing.addEventListener('statechange', (e) => {
          if (e.target.state === 'redundant' && !reg.active)
            offlineStatus(
              'Descarga incompleta. Vuelve a abrir la aplicación con conexión.',
            );
          check();
        });
      if (reg.active) check();
      else navigator.serviceWorker.ready.then(check);
    } catch {
      offlineStatus(
        'El navegador no ha confirmado la descarga. Abre otra vez el misal con conexión.',
      );
    }
  }
  function install() {
    const intro = installed()
      ? '<p class="lead">El misal se está usando como aplicación.</p>'
      : `${promptInstall ? btn('native-install', 'Instalar en el dispositivo', 'download', 'btn principal full') : ''}
 ${label('iPhone y iPad')}<p class="lead">Abre esta página en Safari. Pulsa Compartir y elige «Añadir a pantalla de inicio». Si aparece «Abrir como app web», déjalo activado. Pulsa «Añadir».</p>
 ${label('Android')}<p class="lead">Abre esta página en Chrome. En el menú ⋮, elige «Añadir a pantalla de inicio» o «Instalar aplicación».</p>`;
    const dates = Object.keys(cache)
      .filter((k) => preferred(k))
      .sort();
    sheet(
      'Instalación y uso sin conexión',
      intro +
        `<p id="estado-offline" role="status" class="mensaje">${escape(offline)}</p>
 <p class="lead">Abre el icono con internet la primera vez. Después podrás leer el Ordinario, los prefacios y las plegarias sin cobertura. Para recibir nuevas lecturas, abre el misal con conexión.</p>
 <p class="lead">${dates.length ? 'Última fecha guardada con lecturas · ' + formatDate(dates.at(-1), true) : 'Sin lecturas diarias guardadas.'}</p>
 <p class="lead">Los marcadores, los ajustes y la posición se guardan en este dispositivo. Borrar los datos del sitio los elimina.</p>
 ${btn('close', 'Entendido', 'check', 'btn principal full')}`,
    );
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
        !voice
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
    back,
    search,
    saved,
    guide: () => follow('c01'),
    install,
    'native-install': async () => {
      if (promptInstall) {
        const p = promptInstall;
        promptInstall = null;
        hide();
        await p.prompt();
      }
    },
    prefs: () => {
      settingsAnchor = reading ? atTop() : null;
      preferences();
    },
    choice: (v, b) => changePref(b.dataset.pref, v),
    size: (v) => changePref('size', v),
    begin: () => {
      setFocus(true);
      follow('c02');
    },
    prepare,
    'apply-plan': () => {
      getPlan();
      notice('Accesos guardados para hoy.');
    },
    'begin-plan': () => {
      getPlan();
      setFocus(true);
      follow('c02');
    },
    calendar,
    day: (v) => follow('lecturas/' + adjacent(selected, Number(v))),
    today: () => follow('lecturas/' + today),
    refresh: () => {
      hide();
      syncDays(true);
    },
    jump,
    mark,
    delete: (v) => {
      bookmarks.splice(Number(v), 1);
      keep('marcas', bookmarks);
      saved();
      updateBar();
    },
    forget: () => {
      last = null;
      keep('ultima', null);
      home();
    },
    voice: startVoice,
    stop: stopVoice,
    pause: pauseVoice,
    rewind: () => moveVoice(-1),
    forward: () => moveVoice(1),
    focus: () => {
      const n = atTop();
      setFocus(!focusMode);
      if (n) scrollInto(n, false);
      updateBar();
    },
  };
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey)
      return;
    const b = e.target.closest('button[data-action]');
    if (b) {
      const fn = actions[b.dataset.action];
      if (fn) {
        e.preventDefault();
        fn(b.dataset.value || '', b);
      }
      return;
    }
    const a = e.target.closest('a[href^="#"]');
    if (!a || a.classList.contains('skip')) return;
    const h = a.getAttribute('href').slice(1);
    if (validRoute(h)) {
      e.preventDefault();
      follow(h);
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.open) {
      if (voice) stopVoice();
      else if (focusMode) setFocus(false);
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      search();
    }
  });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('hashchange', go);
  window.addEventListener(
    'scroll',
    () => {
      if (!reading || !readyPos) return;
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
    stopVoice();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) registerPosition();
    else refreshDate();
    refreshLock();
  });
  window.addEventListener('online', () => syncDays());
  apply();
  setup();
  go();
  loadDays();
  register();
})();
