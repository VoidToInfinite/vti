/** Lo que tarda la página en asentarse tras el último giro de la rueda, en ms. */
export const SMOOTH_WHEEL_MS = 1200;

/** Dos giros más juntos que esto, sobre el mismo punto, son un solo gesto. */
export const WHEEL_GESTURE_MS = 400;

/**
 * Hace que la rueda deslice la página: cada giro mueve el destino y la página
 * lo sigue con una salida exponencial. Portado de `vti-dyon`.
 *
 * El navegador conserva el toque, el teclado, la barra de scroll, el zoom
 * (Ctrl), el scroll lateral y `prefers-reduced-motion`. Un gesto se queda con
 * quien recibió su primer giro, así que una lista que llega a su final no
 * arrastra la página. La hoja de navegación abierta ya cancela la rueda
 * (`NavSheet.tsx`) y aquí se respeta lo cancelado. Cualquier otra entrada, o un
 * scroll que no sea suyo, detiene el deslizamiento.
 *
 * `deltaMode` no se lee: así Firefox da el giro en píxeles, como los demás.
 *
 * Viaja como texto dentro del `<head>` (`SMOOTH_WHEEL_SCRIPT`): no puede usar
 * nada de fuera de su cuerpo.
 */
function installSmoothWheel(glideMs: number, gestureMs: number): void {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let from = 0;
  let to = 0;
  let began = 0;
  let seen = 0;
  let turned = -1e9;
  let x = 0;
  let y = 0;
  let ours = false;

  /**
   * Mientras se desliza, sin scroll anchoring: Firefox recoloca la página unos
   * píxeles cuando algo de arriba cambia de alto, y `step` lo tomaría por un
   * scroll ajeno y se detendría a medias.
   */
  function anchoring(value: string): void {
    document.documentElement.style.setProperty("overflow-anchor", value);
  }

  function stop(): void {
    cancelAnimationFrame(frame);
    frame = 0;
    anchoring("");
  }

  function step(): void {
    if (Math.abs(scrollY - seen) > 1) {
      stop();
      return;
    }
    const t = Math.min(1, (performance.now() - began) / glideMs);
    const eased = Math.min(1, 1.001 - Math.pow(2, -10 * t));
    scrollTo({ top: from + (to - from) * eased, behavior: "instant" });
    seen = scrollY;
    if (t < 1) frame = requestAnimationFrame(step);
    else stop();
  }

  /** Falso si bajo el puntero hay una caja que se desplaza por sí misma. */
  function pageTakes(target: EventTarget | null, down: boolean): boolean {
    let node = target instanceof Element ? target : null;
    while (
      node &&
      node !== document.body &&
      node !== document.documentElement
    ) {
      const style = getComputedStyle(node);
      if (/auto|scroll/.test(style.overflowY)) {
        const room = node.scrollHeight - node.clientHeight;
        if (room > 1 && (down ? node.scrollTop < room - 1 : node.scrollTop > 0))
          return false;
        if (style.overscrollBehaviorY && style.overscrollBehaviorY !== "auto")
          return false;
      }
      node = node.parentElement;
    }
    return true;
  }

  addEventListener(
    "wheel",
    (event) => {
      if (
        event.defaultPrevented ||
        !event.cancelable ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.metaKey ||
        reduced.matches ||
        Math.abs(event.deltaY) <= Math.abs(event.deltaX)
      )
        return;
      const now = performance.now();
      if (
        now - turned > gestureMs ||
        event.clientX !== x ||
        event.clientY !== y
      )
        ours = pageTakes(event.target, event.deltaY > 0);
      turned = now;
      x = event.clientX;
      y = event.clientY;
      if (!ours) {
        stop();
        return;
      }
      const end = document.documentElement.scrollHeight - innerHeight;
      const next = Math.max(
        0,
        Math.min(end, (frame ? to : scrollY) + event.deltaY),
      );
      if (!frame && Math.abs(next - scrollY) < 1) return;
      event.preventDefault();
      from = seen = scrollY;
      to = next;
      began = now;
      if (!frame) {
        anchoring("none");
        frame = requestAnimationFrame(step);
      }
    },
    { passive: false },
  );
  for (const type of ["keydown", "pointerdown", "touchstart", "popstate"])
    addEventListener(type, stop, { passive: true, capture: true });
}

/**
 * Script en línea del `<head>`: funciona antes de hidratar y en las tres raíces
 * del sitio, y no suma JavaScript al bundle.
 */
export const SMOOTH_WHEEL_SCRIPT = `(${installSmoothWheel.toString()})(${SMOOTH_WHEEL_MS},${WHEEL_GESTURE_MS});`;
