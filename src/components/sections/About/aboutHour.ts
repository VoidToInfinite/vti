/**
 * Variante de «¿Qué es VoidToInfinite?» según la hora local del visitante:
 * horas pares, la figura; horas impares, el orbe (claro) o el ojo (oscuro).
 * Se decide antes de pintar y no cambia durante la visita. Sin JavaScript no
 * hay atributo y queda la figura.
 */
export const HOUR_ATTRIBUTE = "data-hour";

/** Selector CSS de las horas impares. */
export const oddHour = `:root[${HOUR_ATTRIBUTE}="odd"] &`;

export const HOUR_SCRIPT = `document.documentElement.setAttribute("${HOUR_ATTRIBUTE}",new Date().getHours()%2?"odd":"even");`;
