// Un solo desplazamiento a la vez. Un toque o la rueda devuelven el control al lector.
export function createMotion(view, currentPage, settled) {
  let frame = null;
  let fade = null;
  const quiet = () =>
    view.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const moving = () => frame !== null;
  function cancel() {
    if (moving()) view.cancelAnimationFrame(frame);
    frame = null;
    fade?.cancel();
    fade = null;
  }
  function clearSelection() {
    const selection = view.getSelection?.();
    if (selection && !selection.isCollapsed) selection.removeAllRanges();
  }
  function move(top, animate = false) {
    cancel();
    const maxY = Math.max(
      0,
      view.document.documentElement.scrollHeight - view.innerHeight,
    );
    const end = Math.max(0, Math.min(top, maxY));
    const start = view.scrollY,
      distance = end - start;
    if (!animate || quiet() || Math.abs(distance) < 5) {
      view.scrollTo(0, end);
      return;
    }
    // En los saltos largos evitamos el paso acelerado de muchas páginas.
    if (Math.abs(distance) > 1.35 * view.innerHeight) {
      view.scrollTo(0, end);
      fade = currentPage().animate?.([{ opacity: 0.48 }, { opacity: 1 }], {
        duration: 230,
        easing: 'ease-out',
      });
      return;
    }
    const duration = Math.min(340, 190 + Math.abs(distance) * 0.2);
    const begin = view.performance.now();
    function step(now) {
      const t = Math.max(0, Math.min((now - begin) / duration, 1));
      const eased = t * t * (3 - 2 * t);
      view.scrollTo(0, start + distance * eased);
      frame = t < 1 ? view.requestAnimationFrame(step) : null;
      if (!moving()) settled();
    }
    frame = view.requestAnimationFrame(step);
  }
  for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown'])
    view.addEventListener(type, cancel, { passive: true });
  return { move, cancel, clearSelection, quiet, moving };
}
