/** Paradas del mapa, en unidades del lienzo de 1440. */
/** `arrow`: punto de la ruta pintada y giro de la flecha que llega a la parada. */
export const JOURNEY_STOPS = [
  { key: "discover", x: 52, y: 220, arrow: [0, 0, 0] },
  { key: "learn", x: 500, y: 164, arrow: [404, 161, 0] },
  { key: "imagine", x: 956, y: 228, arrow: [880, 102, 0] },
  { key: "create", x: 1004, y: 612, arrow: [1189, 430, 90] },
  { key: "share", x: 548, y: 556, arrow: [897, 570, 180] },
  { key: "evolve", x: 92, y: 628, arrow: [454, 470, 180] },
] as const;
