import { materiaDark, materiaLight } from "./materia";

/**
 * Cristal de la barra y de sus paneles. Con «reducir transparencia» activo la
 * barra sube la opacidad a 0,88 en vez de volverse opaca (decisión D3).
 */
export interface Glass {
  blur: string;
  bg: string;
  border: string;
}

export const glassLight: Glass = {
  blur: "blur(14px) saturate(1.3)",
  bg: materiaLight.glass,
  border: `1px solid ${materiaLight.edge}`,
};

export const glassDark: Glass = {
  blur: "blur(14px) saturate(1.3)",
  bg: materiaDark.glass,
  border: `1px solid ${materiaDark.edge}`,
};
