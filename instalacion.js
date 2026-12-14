import { configurarGestos } from './gestos.js';
import { el, btn, formatDate, escape } from './utilidades.js';
export function createInstaller({ sheet, label, hide, cachedDates, idleHome }) {
  configurarGestos(document);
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
      // Solo al arrancar en la portada, sin interrumpir una lectura, un
      // diálogo ni una navegación. La primera instalación no necesita recarga.
      if (navigator.serviceWorker.controller) {
        const started = Date.now();
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          () => {
            if (
              navigator.serviceWorker.controller &&
              Date.now() - started < 12000 &&
              idleHome()
            )
              location.reload();
          },
          { once: true },
        );
      }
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
    const dates = cachedDates().sort();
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

  async function prompt() {
    if (!promptInstall) return;
    const event = promptInstall;
    promptInstall = null;
    hide();
    await event.prompt();
  }
  return { install, installed, register, prompt };
}
