import { $, $$, el, svg, tool, plain } from './utilidades.js';
export function createPlayer({ notice, scrollInto, currentPage, preferences }) {
  function updateButton() {
    const b = el('listen');
    if (!b) return;
    b.innerHTML =
      svg(!voice || voice.paused ? 'play' : 'pause') +
      (!voice
        ? 'Escuchar las lecturas'
        : voice.paused
          ? 'Seguir escuchando'
          : 'Pausar la lectura');
  }
  const synth = window.speechSynthesis;
  let voice = null;
  function stopVoice() {
    if (voice) {
      voice = null;
      synth?.cancel();
    }
    $('.speaking', currentPage() || document)?.classList.remove('speaking');
    el('player').hidden = true;
    el('player').replaceChildren();
    updateButton();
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
    updateButton();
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
      $('.speaking', currentPage())?.classList.remove('speaking');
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
        (v) => v.voiceURI === preferences().voice && v.lang.startsWith('es'),
      ) ||
      voices.find(
        (v) =>
          v.lang.toLowerCase().replace('_', '-') === 'es-es' && v.localService,
      );
    if (match) sentence.voice = match;
    sentence.lang = match?.lang || 'es-ES';
    sentence.rate = preferences().rate;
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
    const page = currentPage();
    const scope = section ? el(section) : page;
    if (!scope) return;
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
      chunks(node.innerText || node.textContent).map((phrase) => ({
        node,
        phrase,
      })),
    );
    if (!queue.length) return notice('No hay texto para leer.');
    const start = queue.findIndex((i) => i.node === nodes[next]);
    voice = { queue, pos: Math.max(0, start), current: null, paused: false };
    voiceControls();
    updateButton();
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

  return {
    stop: stopVoice,
    play: startVoice,
    pause: pauseVoice,
    move: moveVoice,
    active: () => Boolean(voice),
  };
}
