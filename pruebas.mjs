// Ejecutar con node --test pruebas.mjs desde la raíz del proyecto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createMotion } from './movimiento.js';
import { runInNewContext } from 'node:vm';
import { routeInfo } from './rutas.js';
import { chooseDay, dayMarkup, merge, psalm } from './lecturas.js';
import { fold, fullDate, adjacent } from './utilidades.js';

const file = (path) => readFileSync(new URL(path, import.meta.url));
const html = file('index.html').toString();
const sha = (data) => createHash('sha256').update(data).digest('hex');
test('El iPhone usa la barra de estado normal y la cabecera se pinta desde el inicio', () => {
  const head = html.slice(0, html.indexOf('</head>'));
  const tags =
    head.match(
      /<meta\b[^>]*name="apple-mobile-web-app-status-bar-style"[^>]*>/gi,
    ) || [];
  assert.equal(tags.length, 1);
  assert.match(tags[0], /content="default"/);
  assert.match(head, /name="viewport"[^>]+viewport-fit=cover/);
  assert.match(html, /<header id="barra" class="bar">/);
  const css = file('misal.css').toString() + file('movil.css').toString();
  const barRules = [...css.matchAll(/(?:^|\n)\s*\.bar\s*\{([^}]*)\}/g)]
    .map((m) => m[1])
    .join(' ');
  assert.match(barRules, /position:\s*fixed/);
  assert.match(barRules, /background-color:\s*var\(--navy\)/);
  assert.doesNotMatch(barRules, /(?:filter|mask-image)\s*:/);
});
test('El bloque litúrgico coincide con MisalRomano en fa13f6d', () => {
  const chapter = html
    .slice(
      html.indexOf('<section class="pg " id="p-prefacios"'),
      html.indexOf('<section class="pg " id="p-lecturas"'),
    )
    .trim();
  assert.equal(
    sha(chapter),
    '6ab81238f89d93d5d54a76d339c4fb10a04a21b239f6267e596fe3e578b5b6dc',
  );
  assert.equal((chapter.match(/class="pref"/g) || []).length, 93);
  assert.equal(
    Object.keys(routeInfo).filter((k) => /^pe\d\d$/.test(k)).length,
    10,
  );
});
test('Enlaces internos, destinos únicos y rutas de navegación', () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  for (const [k, v] of Object.entries(routeInfo)) {
    assert(ids.includes('p-' + k), k);
    if (v.back) assert(Object.hasOwn(routeInfo, v.back[0]));
  }
  for (const [, p, a] of html.matchAll(
    /<a [^>]*href="#([\w-]+)(?:\/([\w-]+))?"/g,
  )) {
    if (p === 'contenido') continue;
    assert(Object.hasOwn(routeInfo, p), p);
    if (a) assert(ids.includes(a), p + '/' + a);
  }
});
test('La búsqueda tolera tildes y guiones de separación y las fechas respetan los cambios de mes', () => {
  assert.equal(
    fold('℟ Dios mi\u00adsericordioso. Ámén'),
    'dios misericordioso amen',
  );
  assert(!fullDate('2026-02-29'));
  assert.equal(adjacent('2026-12-31', 1), '2027-01-01');
});
test('Las lecturas de un día no se presentan en otra fecha y los errores de red no borran los datos', () => {
  const store = {};
  const first = {
    titulo: 'A',
    lecturas: [{ tipo: 'Salmo', texto: ['Texto de prueba'] }],
  };
  const second = { ...first, titulo: 'B' };
  const day = '2026-12-13';
  merge(store, { dias: { [day]: { ...first, mcd: second } } }, true, []);
  assert.equal(chooseDay(store, day, 'mcd').titulo, 'B');
  assert.equal(chooseDay(store, day, 'cr').titulo, 'A');
  assert.equal(chooseDay(store, adjacent(day, -1), 'cr'), null);
  assert.throws(() =>
    merge(store, { dias: { [day]: { lecturas: [] } } }, true, []),
  );
  assert.equal(chooseDay(store, day, 'cr').titulo, 'A');
  const view = dayMarkup({
    day: { ...first, titulo: '<img onerror=x>' },
    date: day,
    today: day,
    source: 'cr',
    mcd: false,
  });
  assert(!view.includes('<img'));
  const lines = [{ r: 'Texto' }, 'de respuesta\nEstrofa'];
  assert.deepEqual(psalm(lines), [{ r: 'Texto\nde respuesta' }, 'Estrofa']);
  assert.equal(lines[0].r, 'Texto');
});
test('Arranque sin red, módulos disponibles y aislamiento de las demás aplicaciones', async () => {
  const base = 'https://aguillenpeche.github.io/MisalRomanoMovil/';
  const data = new Map(),
    stores = new Map(),
    handlers = {};
  const storage = {
    addAll: async (requests) => {
      for (const r of requests) {
        const path = new URL(r.url).pathname.split('/').pop() || 'index.html';
        data.set(r.url, file(path));
      }
    },
    match: async (href) => data.get(href),
    keys: async () => [...data.keys()].map((url) => ({ url })),
  };
  const caches = {
    open: async (n) => {
      stores.set(n, storage);
      return storage;
    },
    keys: async () => Array.from(stores.keys()),
    delete: async (n) => stores.delete(n),
  };
  stores.set('otra-app', {});
  stores.set('misal-movil:' + base + ':anterior', {});
  const self = {
    registration: { scope: base },
    skipWaiting: async () => {},
    addEventListener: (name, fn) => (handlers[name] = fn),
    clients: { claim: async () => {} },
  };
  runInNewContext(file('sw.js').toString(), {
    Request,
    URL,
    caches,
    self,
    fetch: () => {
      throw Error('Sin conexión');
    },
  });
  let task;
  for (const name of ['install', 'activate']) {
    handlers[name]({ waitUntil: (p) => (task = p) });
    await task;
  }
  assert(stores.has('otra-app'));
  assert.equal(stores.size, 2);
  for (const path of [
    base,
    base + 'index.html',
    base + '?inicio',
    ...data.keys(),
  ]) {
    let got;
    handlers.fetch({
      request: new Request(path),
      respondWith: (p) => (got = p),
    });
    const bytes = await got;
    assert(bytes?.length > 0, path);
    if (path.endsWith('.js'))
      for (const [, dep] of bytes
        .toString()
        .matchAll(/from ['"](\.\/.+?\.js)['"]/g))
        assert(data.has(new URL(dep, base).href), dep);
  }
  assert(data.has(base + 'misal.js'));
  for (const path of [
    'https://aguillenpeche.github.io/Cesta-compra/',
    'https://aguillenpeche.github.io/MisalRomano/lecturas.json',
  ])
    handlers.fetch({
      request: new Request(path),
      respondWith: () => assert.fail('Fuera de alcance'),
    });
});

function reader() {
  let reduced = false,
    callback,
    id = 0,
    fadeCount = 0,
    arrivals = 0;
  const events = {};
  const selection = {
    isCollapsed: false,
    removeAllRanges() {
      this.isCollapsed = true;
    },
  };
  const page = {
    animate() {
      fadeCount++;
      return { cancel() {} };
    },
  };
  const view = {
    document: { documentElement: { scrollHeight: 5000 } },
    innerHeight: 800,
    scrollY: 100,
    getSelection: () => selection,
    matchMedia: () => ({ matches: reduced }),
    performance: { now: () => 0 },
    scrollTo(x, y) {
      this.scrollY = y;
    },
    requestAnimationFrame(fn) {
      callback = fn;
      return id++;
    },
    cancelAnimationFrame() {
      callback = null;
    },
    addEventListener(type, fn) {
      events[type] = fn;
    },
  };
  return {
    motion: createMotion(
      view,
      () => page,
      () => arrivals++,
    ),
    view,
    events,
    selection,
    tick: (time) => callback?.(time),
    reduce: () => {
      reduced = true;
    },
    fades: () => fadeCount,
    arrivals: () => arrivals,
  };
}
test('El salto corto es gradual, llega al destino y admite interrupciones táctiles', () => {
  const r = reader();
  r.motion.move(600, true);
  assert(r.motion.moving());
  r.tick(145);
  assert.equal(r.view.scrollY, 350);
  r.tick(290);
  assert.equal(r.view.scrollY, 600);
  assert.equal(r.arrivals(), 1);
  assert(!r.motion.moving());
  r.motion.move(120, true);
  r.tick(90);
  const position = r.view.scrollY;
  r.events.touchstart();
  r.tick(310);
  assert.equal(r.view.scrollY, position);
  assert(!r.motion.moving());
  assert.equal(r.arrivals(), 1);
});
test('Un salto largo no recorre capítulos y respeta la reducción de movimiento', () => {
  const r = reader();
  r.motion.move(9000, true);
  assert.equal(r.view.scrollY, 4200);
  assert.equal(r.fades(), 1);
  assert(!r.motion.moving());
  r.reduce();
  r.motion.move(-100, true);
  r.motion.move(330, true);
  assert.equal(r.view.scrollY, 330);
  assert.equal(r.fades(), 1);
  assert(!r.motion.moving());
});
test('Al navegar se limpia la selección y se conservan los textos del índice', () => {
  const r = reader();
  r.motion.clearSelection();
  assert(r.selection.isCollapsed);
  const portada = html.slice(
    html.indexOf('id="p-index"'),
    html.indexOf('id="p-prefacios"'),
  );
  for (const frase of [
    'Oración de los fieles',
    'Oración después de la comunión',
  ])
    assert(portada.includes(frase));
  assert.doesNotMatch(
    file('misal.js').toString(),
    /classList\.add\(['"]highlight['"]/,
  );
});
