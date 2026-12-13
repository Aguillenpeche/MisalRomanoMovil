import {
  escape,
  svg,
  tool,
  btn,
  formatDate,
  fromDate,
  fullDate,
} from './utilidades.js';
// El repositorio original publica cada día una selección fechada.
export const feed = 'https://aguillenpeche.github.io/MisalRomano/lecturas.json';
export const validDay = (x) =>
  x &&
  (!x.titulo || typeof x.titulo === 'string') &&
  Array.isArray(x.lecturas) &&
  x.lecturas.length > 0 &&
  x.lecturas.every(
    (i) =>
      i &&
      typeof i.tipo === 'string' &&
      (!i.fin || typeof i.fin === 'string') &&
      Array.isArray(i.texto) &&
      i.texto.length > 0 &&
      i.texto.every((t) => typeof t === 'string' || typeof t?.r === 'string'),
  );
export function chooseDay(cache, k, source) {
  const d = cache[k];
  return source === 'mcd' && validDay(d?.mcd)
    ? d.mcd
    : validDay(d)
      ? d
      : validDay(d?.mcd)
        ? d.mcd
        : null;
}
export function merge(cache, data, overwrite, bookmarks) {
  if (!data?.dias || typeof data.dias !== 'object')
    throw Error('Datos sin fechas');

  let n = 0;
  for (const [k, d] of Object.entries(data.dias)) {
    if (!fullDate(k) || (!validDay(d) && !validDay(d?.mcd))) continue;
    n++;
    if (!cache[k] || overwrite) {
      const old = cache[k];
      const item = validDay(d) ? { ...d } : { ...old };
      if (validDay(d?.mcd) || validDay(old?.mcd))
        item.mcd = validDay(d?.mcd) ? d.mcd : old.mcd;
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
}

// Algunos salmos tienen el segundo verso de la respuesta en la línea siguiente.
// Se conserva cada palabra y nunca se modifica el documento de origen.
export function psalm(lines) {
  const out = [],
    complete = new Map();
  for (const item of lines) {
    const prev = out.at(-1);
    if (
      typeof item === 'string' &&
      prev?.r &&
      !/[.!?»”]$/.test(prev.r.trim()) &&
      /^[a-záéíóúñü]/.test(item)
    ) {
      const [end, ...rest] = item.split('\n');
      const joined = prev.r + '\n' + end;
      complete.set(prev.r, joined);
      prev.r = joined;
      if (rest.length) out.push(rest.join('\n'));
    } else
      out.push(
        typeof item === 'string' ? item : { r: complete.get(item.r) || item.r },
      );
  }
  return out;
}

export function dayMarkup({
  day: d,
  date: k,
  today,
  mcd,
  source,
  audio,
  loading,
}) {
  const calendar = `<div class="dia-control">${tool('day', 'Día anterior', 'chevron-left', -1)}<button class="date-button" data-action="calendar" aria-haspopup="dialog">${formatDate(k, true)}${svg('chevron-down')}</button>${tool('day', 'Día siguiente', 'chevron-right', 1)}</div>`;
  const refresh = `<p class="lxr">${k !== today ? btn('today', 'Hoy', '', 'lxre') : ''}${btn('refresh', 'Volver a cargar las lecturas', '', 'lxre')}</p>`;
  let html = `<header class="lxh"><p class="k">${k === today ? 'Lecturas de hoy' : 'Lecturas del día'}</p><h1>${escape(d?.titulo || 'Lecturas de la Misa')}</h1>${calendar}</header>`;
  if (!d)
    return (
      html +
      `<p class="intro" id="day-status">${loading ? 'Buscando lecturas…' : 'No hay lecturas guardadas para esta fecha. Puedes elegir otro día o volver a intentarlo con conexión.'}</p>${refresh}`
    );
  const from = mcd ? 'La Misa de cada día' : 'Ciudad Redonda';
  if ((source === 'mcd') !== mcd)
    html += `<p class="intro">Para este día se muestra la versión disponible de ${from}.</p>`;
  html +=
    '<nav class="mini" aria-label="Lecturas del día"><ol>' +
    d.lecturas
      .map(
        (v, i) =>
          `<li><a href="#lecturas/l-${k}-${i}">${escape(v.tipo.replace(' responsorial', ''))}</a></li>`,
      )
      .join('') +
    '</ol></nav>';
  if (audio)
    html += `<div class="voz"><button class="vgo" type="button" data-action="listen" id="listen">${svg('play')}Escuchar las lecturas</button></div>`;
  const text = (t) => escape(t).replace(/\n/g, '<br>');
  const response = (t) =>
    `<p class="vr pueblo"><span class="m" role="img" aria-label="Todos">℟</span>${text(t)}</p>`;
  for (const [i, v] of d.lecturas.entries()) {
    const id = 'l-' + k + '-' + i;
    html += `<section class="lx" id="${id}"><h2 id="h-${id}">${escape(v.tipo)}</h2>`;
    if (v.cita) html += `<p class="lxc cita">${escape(v.cita)}</p>`;
    if (audio)
      html += btn('voice', 'Escuchar desde aquí', 'play', 'vdesde', id);
    const salmo = v.tipo.startsWith('Salmo');
    for (const t of salmo ? psalm(v.texto) : v.texto) {
      html +=
        typeof t === 'string'
          ? `<p class="tx${salmo ? ' st verso' : t.includes('\n') ? ' vs verso' : ''}">${text(t)}</p>`
          : response(t.r);
    }
    if (v.fin)
      html +=
        `<p class="vr lxf"><span class="m" role="img" aria-label="Lector">℣</span>${escape(v.fin)}</p>` +
        response(
          v.fin.includes('Señor')
            ? 'Gloria a ti, Señor Jesús.'
            : 'Te alabamos, Señor.',
        );
    html += '</section>';
  }
  return (
    html +
    `<p class="lxs">Leccionario · © Conferencia Episcopal Española<br>${from} · ${fromDate(k).toLocaleDateString('es-ES')}</p>${refresh}`
  );
}
