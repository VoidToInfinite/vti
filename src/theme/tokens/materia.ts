/**
 * Los tres materiales de la landing E: papel (aprender), serigrafía
 * (imaginar) y pixel (jugar). Un solo árbol para los dos temas: cambia la
 * tinta, no la estructura. `GlobalStyles` publica cada rol como variable CSS
 * bajo `data-theme`, así que el tema se aplica antes de hidratar.
 */
export interface MateriaColors {
  /** Titulares y botón. */
  readonly ink: string;
  /** Texto corrido. */
  readonly body: string;
  /** Acento de lectura: enlaces y titulares menores. */
  readonly violet: string;
  /** Papel. Se publica como `--c-bg`, no como variable de la portada. */
  readonly paper: string;
  /** Texto sobre ink. */
  readonly inverse: string;
  /** Sombra dura del pixel. */
  readonly shadow: string;
  /** Sombra dura de los rótulos sobre papel. */
  readonly shadowSoft: string;
  /** Foco y tinta azul legible. */
  readonly accent: string;
  /** Renglones. */
  readonly line: string;
  /** Lienzo sin imprimir. */
  readonly canvas: string;
  /** Plancha de Imagina. */
  readonly plateA: string;
  /** Plancha de la declaración. */
  readonly plateB: string;
  /** Cuadro de diálogo. */
  readonly card: string;
  /** Cielo del nivel. */
  readonly sky: string;
  /** Barra sin desenfoque. */
  readonly solid: string;
  /** Barra de cristal. */
  readonly glass: string;
  /** Filo del cristal. */
  readonly edge: string;
  /** Fondo de los controles de la barra. */
  readonly track: string;
}

export const materiaLight: MateriaColors = {
  ink: "oklch(0.258 0.115 282.1)",
  body: "oklch(0.376 0.126 290.2)",
  violet: "oklch(0.550 0.247 291.3)",
  paper: "oklch(0.965 0.015 306.4)",
  inverse: "oklch(1.000 0 0)",
  shadow: "oklch(0.258 0.115 282.1)",
  shadowSoft: "oklch(0.853 0.076 303.7)",
  accent: "oklch(0.462 0.264 267.9)",
  line: "oklch(0.843 0.042 299.2)",
  canvas: "oklch(0.968 0.005 275.0)",
  plateA: "oklch(0.690 0.218 0.8)",
  plateB: "oklch(0.462 0.264 267.9)",
  card: "oklch(0.980 0.025 89.2)",
  sky: "oklch(0.491 0.218 280.5)",
  solid: "oklch(0.962 0.018 300.1)",
  glass: "oklch(1.000 0 0 / 0.68)",
  edge: "oklch(1.000 0 0 / 0.7)",
  track: "oklch(0.258 0.115 282.1 / 0.1)",
};

export const materiaDark: MateriaColors = {
  ink: "oklch(0.958 0.023 299.4)",
  body: "oklch(0.825 0.062 296.5)",
  violet: "oklch(0.754 0.143 295.7)",
  paper: "oklch(0.205 0.066 288.4)",
  inverse: "oklch(0.258 0.115 282.1)",
  shadow: "oklch(0.151 0.063 284.6)",
  shadowSoft: "oklch(0.342 0.135 289.3)",
  accent: "oklch(0.720 0.146 275.7)",
  line: "oklch(0.413 0.117 288.3)",
  canvas: "oklch(0.201 0.085 285.5)",
  plateA: "oklch(0.462 0.264 267.9)",
  plateB: "oklch(0.491 0.179 356.5)",
  card: "oklch(0.249 0.104 283.4)",
  sky: "oklch(0.162 0.067 280.2)",
  solid: "oklch(0.223 0.085 286.1)",
  glass: "oklch(0.198 0.078 286.8 / 0.68)",
  edge: "oklch(1.000 0 0 / 0.16)",
  track: "oklch(1.000 0 0 / 0.1)",
};

/** Tintas que no cambian con el tema. */
export const materiaInk = {
  blue: "oklch(0.462 0.264 267.9)",
  pink: "oklch(0.690 0.218 0.8)",
  cream: "oklch(0.980 0.025 89.2)",
  bone: "oklch(0.968 0.005 275.0)",
} as const;

type MateriaRole = Exclude<keyof MateriaColors, "paper">;

const roles = Object.keys(materiaLight).filter(
  (role) => role !== "paper",
) as MateriaRole[];

function cssName(role: MateriaRole): string {
  return `--e-${role.toLowerCase()}`;
}

/** Declaraciones CSS de un tema, para `GlobalStyles`. */
export function materiaDeclarations(colors: MateriaColors): string {
  return roles.map((role) => `${cssName(role)}: ${colors[role]};`).join(" ");
}

/** Lo que consumen los componentes: `materia.ink` es `var(--e-ink)`. */
export const materia = Object.fromEntries(
  roles.map((role) => [role, `var(${cssName(role)})`]),
) as unknown as Readonly<Record<MateriaRole, string>>;
