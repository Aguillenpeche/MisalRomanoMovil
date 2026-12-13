const $ = (s, p = document) => p.querySelector(s),
  $$ = (s, p = document) => Array.from(p.querySelectorAll(s)),
  el = (id) => document.getElementById(id);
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
    .replace(/\u00ad/g, '')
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
const fullDate = (k) =>
  /^\d{4}-\d\d-\d\d$/.test(k || '') &&
  Number.isFinite(+fromDate(k)) &&
  dateKey(fromDate(k)) === k;
export {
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
  dateKey,
  now,
  fromDate,
  adjacent,
  formatDate,
  fullDate,
};
