import { color } from "./color";
import { materiaDark, materiaLight } from "./materia";

/**
 * Roles que consumen barra, pie, legales, 404 y formulario. Desde la landing E
 * salen de `materia.ts`: así las páginas sin arte comparten tinta con la home.
 * Los contrastes de texto se comprueban en `semantic.test.ts`.
 */
export interface SemanticColors {
  bg: string;
  surface: string;
  surfaceSunken: string;
  border: string;
  borderStrong: string;
  text: string;
  textMuted: string;
  textSubtle: string;
  brand: string;
  brandSolid: string;
  brandText: string;
  focus: string;
  onBrand: string;
  warning: string;
  error: string;
}

export const semanticLight: SemanticColors = {
  bg: materiaLight.paper,
  surface: "oklch(1 0 0)",
  surfaceSunken: "oklch(0.93 0.028 303)",
  border: materiaLight.line,
  borderStrong: "oklch(0.6 0.1 295)",
  text: materiaLight.ink,
  textMuted: materiaLight.body,
  textSubtle: "oklch(0.45 0.11 291)",
  brand: materiaLight.violet,
  brandSolid: materiaLight.ink,
  brandText: "oklch(0.5 0.24 291)",
  focus: materiaLight.accent,
  onBrand: materiaLight.inverse,
  warning: color.warning[800],
  error: color.error[700],
};

export const semanticDark: SemanticColors = {
  bg: materiaDark.paper,
  surface: materiaDark.card,
  surfaceSunken: "oklch(0.17 0.06 286)",
  border: materiaDark.line,
  borderStrong: "oklch(0.6 0.12 292)",
  text: materiaDark.ink,
  textMuted: materiaDark.body,
  textSubtle: "oklch(0.76 0.08 294)",
  brand: materiaDark.violet,
  brandSolid: materiaDark.ink,
  brandText: materiaDark.violet,
  focus: materiaDark.accent,
  onBrand: materiaDark.inverse,
  warning: color.warning[500],
  error: color.error[500],
};

type SemanticRole = keyof SemanticColors;
const roles = Object.keys(semanticLight) as SemanticRole[];

export function semanticDeclarations(colors: SemanticColors): string {
  return roles.map((role) => `--c-${role}: ${colors[role]};`).join(" ");
}

/** Lo que consumen los componentes: una variable por papel. El tema cambia el
 *  valor en `GlobalStyles`, también antes de hidratar y sin JavaScript. */
export const semantic = Object.fromEntries(
  roles.map((role) => [role, `var(--c-${role})`]),
) as unknown as SemanticColors;
