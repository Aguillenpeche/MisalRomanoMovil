// Ejecutar con node --test pruebas.mjs desde la raíz del proyecto.
import { configurarGestos } from './gestos.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createMotion } from './movimiento.js';
import { createPlayer, SCREEN_READER } from './voz.js';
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
  assert.match(barRules, /background-color:\s*var\(--paper\)/);
  assert.doesNotMatch(barRules, /(?:filter|mask-image)\s*:/);
});
test('La portada ofrece la preparación, los marcadores y las lecturas con la fuente local', () => {
  const portada = html.slice(
    html.indexOf('id="p-index"'),
    html.indexOf('id="p-prefacios"'),
  );
  for (const action of ['calendar', 'prepare', 'saved'])
    assert(portada.includes('data-action="' + action + '"'));
  assert.match(portada, /href="#lecturas"/);
  assert.doesNotMatch(portada, /<img\b/);
  assert.match(html, /rel="preload" href="manrope\.woff2"/);
  assert.match(
    file('misal.css').toString(),
    /font-family:"Manrope";src:url\(manrope\.woff2\)/,
  );
  assert.doesNotMatch(
    html,
    /#creditos|id="p-creditos"|licencias\.txt|inter-.*?\.woff/,
  );
  assert(!Object.hasOwn(routeInfo, 'creditos'));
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
test('Las flechas y la fecha preceden al título y no dependen de su extensión', () => {
  for (const titulo of [
    'Feria',
    'Domingo de la Santísima Trinidad y una celebración de título largo',
  ]) {
    const markup = dayMarkup({
      day: { titulo, lecturas: [] },
      date: '2026-12-14',
      today: '2026-12-14',
    });
    assert.match(
      markup,
      /class="dia-control"[\s\S]*Día anterior[\s\S]*date-button[\s\S]*Día siguiente[\s\S]*<h1>/,
    );
  }
  const code = file('misal.js').toString();
  assert.match(code, /el\('calendario-form'\)\.onsubmit/);
  assert.doesNotMatch(code, /el\('pickday'\)\.onchange/);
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
  for (const asset of ['misal.js', 'manrope.woff2', 'signos.woff'])
    assert(data.has(base + asset), asset);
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

// El teléfono puede entregar la lista de voces después de la primera frase.
function fakePlayer(t, id = '', continuous = false) {
  const output = [],
    messages = [],
    screens = [],
    statuses = [];
  const prefs = { voice: id, rate: 1 };
  const synth = {
    voices: [],
    getVoices() {
      return this.voices;
    },
    speak(s) {
      output.push(s);
    },
    cancel() {
      output.at(-1)?.onerror?.({ error: 'canceled' });
    },
    pause() {
      this.paused = true;
    },
    resume() {
      this.paused = false;
    },
  };
  class Utterance {
    constructor(text) {
      this.text = text;
    }
  }
  const slots = {
    player: { replaceChildren() {} },
    barra: { offsetHeight: 55 },
    listen: {},
  };
  const texts = [
    'El Señor esté con vosotros.',
    'Y con tu espíritu.',
    'Levantemos el corazón.',
  ];
  const nodes = texts.map((textContent) => {
    const classes = new Set();
    return {
      textContent,
      getClientRects: () => [{}],
      getBoundingClientRect: () => ({ top: 200, bottom: 260 }),
      classList: {
        contains: (k) => classes.has(k),
        add: (k) => classes.add(k),
        remove: (k) => classes.delete(k),
      },
    };
  });
  const doc = {
    querySelectorAll: () => nodes,
    querySelector: () => nodes.find((n) => n.classList.contains('speaking')),
    getElementById: (k) => slots[k],
  };
  const globals = {
    window: { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance },
    SpeechSynthesisUtterance: Utterance,
    document: doc,
    innerHeight: 850,
  };
  for (const [key, value] of Object.entries(globals)) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => {
      if (old) Object.defineProperty(globalThis, key, old);
      else delete globalThis[key];
    });
  }
  const player = createPlayer({
    continuous,
    notice: (s) => messages.push(s),
    preferences: () => prefs,
    currentPage: () => doc,
    scrollInto: () => {},
    showScreen: (text, sample) => screens.push({ text, sample }),
    previewStatus: (playing, error) => statuses.push({ playing, error }),
  });
  return { player, synth, output, messages, screens, statuses, texts, nodes };
}
const firstLocal = {
  name: 'Local',
  lang: 'es-ES',
  voiceURI: 'local',
  localService: true,
};
const chosenVoice = {
  name: 'Voz elegida',
  lang: 'es-ES',
  voiceURI: 'elegida',
  localService: true,
};

test('Voz del teléfono no impone la primera voz española al cargar la lista entre frases', (t) => {
  const { player, synth, output } = fakePlayer(t);
  player.play();
  assert.equal(output.length, 1);
  synth.voices = [firstLocal, chosenVoice];
  output[0].onend();
  assert.equal(output.length, 2);
  player.pause();
  player.pause();
  player.move(1);
  assert.equal(output.length, 4);
  for (const sentence of output) {
    assert.equal(sentence.lang, 'es-ES');
    assert.equal(sentence.voice, undefined);
  }
  player.stop();
  output.at(-1).onend();
  assert.equal(output.length, 4);
});
test('Una voz elegida se conserva ante cambios del catálogo, pausas y saltos', (t) => {
  const { player, synth, output } = fakePlayer(t, 'elegida');
  synth.voices = [firstLocal, chosenVoice];
  player.play();
  synth.voices = [firstLocal];
  output[0].onend();
  player.pause();
  player.pause();
  player.move(-1);
  assert.equal(output.length, 4);
  for (const part of output) assert.equal(part.voice, chosenVoice);
  player.stop();
});
test('Una voz explícita que falta no se sustituye y se puede reintentar', (t) => {
  const { player, synth, output, messages, statuses } = fakePlayer(
    t,
    'elegida',
  );
  synth.voices = [firstLocal];
  player.play();
  assert.match(messages[0], /no está disponible/);
  assert.equal(player.active(), false);
  player.testVoice();
  assert.match(statuses.at(-1).error, /no está disponible/);
  assert.equal(output.length, 0);
  synth.voices.push(chosenVoice);
  player.play();
  assert.equal(output[0].voice, chosenVoice);
  player.stop();
});
test('Probar voz reproduce dos frases y descarta los eventos tras cerrar la prueba', (t) => {
  const { player, synth, output, statuses } = fakePlayer(t);
  player.testVoice();
  synth.voices = [firstLocal];
  output[0].onend();
  assert.equal(output.length, 2);
  assert.ok(output.every((s) => s.voice === undefined));
  output[1].onend();
  assert.equal(statuses.at(-1).playing, false);
  player.testVoice();
  player.stopPreview();
  output[2].onend();
  assert.equal(output.length, 3);
  assert.equal(player.active(), false);
});
test('Leer pantalla deja el audio al iPhone y conserva el texto de los párrafos', (t) => {
  const { player, output, screens, texts } = fakePlayer(t, SCREEN_READER);
  player.testVoice();
  player.play();
  assert.equal(screens[0].sample, true);
  assert.deepEqual(screens[1].text, texts);
  assert.equal(output.length, 0);
  assert.equal(player.active(), false);
});
test('En iPhone las dos frases de prueba forman una única locución', (t) => {
  const { player, synth, output, texts } = fakePlayer(t, '', true);
  player.testVoice();
  assert.equal(output[0].text, texts.slice(0, 2).join(' '));
  synth.voices = [firstLocal];
  output[0].onend();
  assert.equal(output.length, 1);
  assert.equal(output[0].voice, undefined);
});
test('En iPhone toda la lectura suena de una vez sin reiniciar al pausar ni al pasar de párrafo', (t) => {
  const { player, synth, output, texts, nodes } = fakePlayer(t, '', true);
  player.play();
  const part = output[0];
  assert.equal(part.text, texts.join('\n\n'));
  assert.ok(nodes[0].classList.contains('speaking'));
  synth.voices = [firstLocal];
  part.onboundary({ charIndex: part.text.indexOf(texts[1]) });
  assert.ok(nodes[1].classList.contains('speaking'));
  player.pause();
  assert.ok(synth.paused);
  player.pause();
  assert.equal(synth.paused, false);
  part.onboundary({ charIndex: part.text.indexOf(texts[2]) });
  assert.ok(nodes[2].classList.contains('speaking'));
  part.onend();
  assert.equal(output.length, 1);
  assert.equal(part.voice, undefined);
  assert.equal(player.active(), false);
});
test('Saltar manualmente en una lectura continua respeta la voz y descarta los eventos anteriores', (t) => {
  const { player, synth, output, texts } = fakePlayer(t, 'elegida', true);
  synth.voices = [chosenVoice];
  player.play();
  synth.voices = [firstLocal];
  player.move(1);
  assert.equal(output[1].text, texts.slice(1).join('\n\n'));
  output[0].onboundary({ charIndex: 10000 });
  output[0].onend();
  assert.equal(output[1].voice, chosenVoice);
  player.move(1);
  assert.equal(output[2].text, texts[2]);
  player.stop();
});
test('La fecha mostrada se actualiza al girar el selector sin abrir otra lectura', () => {
  const script = file('misal.js').toString();
  const fragment = script.slice(
    script.indexOf('function calendar()'),
    script.indexOf('async function refreshLock()'),
  );
  const listeners = {};
  const elements = {
    pickday: {
      value: '2026-12-14',
      addEventListener: (key, fn) => (listeners[key] = fn),
    },
    'valor-fecha': {},
    'calendario-form': {},
  };
  const nav = [];
  runInNewContext(fragment + '\ncalendar();', {
    key: 'index',
    today: '2026-12-14',
    cache: {},
    adjacent,
    fullDate,
    el: (id) => elements[id],
    sheet: (_, html) => {
      assert.match(html, /class="fecha-visible" aria-hidden="true"/);
    },
    btn: () => '',
    formatDate: (x) => x,
    svg: () => '',
    preferred: () => null,
    escape: (x) => x,
    follow: (href) => nav.push(href),
  });
  assert.equal(elements['valor-fecha'].textContent, '14/12/2026');
  elements.pickday.value = '2026-09-23';
  listeners.input();
  listeners.change();
  assert.equal(elements['valor-fecha'].textContent, '23/09/2026');
  assert.deepEqual(nav, []);
  elements['calendario-form'].onsubmit({ preventDefault() {} });
  assert.deepEqual(nav, ['lecturas/2026-09-23']);
});

test('El gesto de pinza no amplía la página y el desplazamiento con un dedo sigue libre', () => {
  const eventos = new EventTarget();
  configurarGestos(eventos);
  function permitido(tipo, dedos, cancelable = true) {
    const evento = new Event(tipo, { cancelable });
    if (dedos !== undefined) evento.touches = Array(dedos).fill({});
    return eventos.dispatchEvent(evento);
  }
  for (const tipo of ['touchstart', 'touchmove']) {
    assert.equal(permitido(tipo, 1), true);
    assert.equal(permitido(tipo, 2), false);
    assert.equal(permitido(tipo, 3), false);
    assert.equal(permitido(tipo, 1), true);
    assert.equal(permitido(tipo, 2, false), true);
  }
  for (const tipo of ['gesturestart', 'gesturechange'])
    assert.equal(permitido(tipo), false);
  for (const tipo of [
    'touchend', 'touchcancel', 'click', 'pointermove', 'wheel', 'keydown',
  ]) assert.equal(permitido(tipo), true);
});

test('El texto de lectura no se selecciona y los campos de escritura se pueden editar', () => {
  function sePuedeSeleccionar(tagName, nodoTexto = false) {
    const elemento = new EventTarget();
    elemento.tagName = tagName;
    if (nodoTexto) {
      elemento.nodeType = 3;
      elemento.parentElement = { tagName };
    }
    configurarGestos(elemento);
    return elemento.dispatchEvent(new Event('selectstart', { cancelable: true }));
  }
  for (const etiqueta of ['P', 'SPAN', 'A', 'BUTTON', 'H1', 'LABEL']) {
    assert.equal(sePuedeSeleccionar(etiqueta), false);
    assert.equal(sePuedeSeleccionar(etiqueta, true), false);
  }
  assert.equal(sePuedeSeleccionar('INPUT'), true);
  assert.equal(sePuedeSeleccionar('TEXTAREA', true), true);
});
