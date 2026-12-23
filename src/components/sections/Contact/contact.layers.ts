/** Lazo de tres materias que se junta al entrar. `from` es el desfase inicial. */
export const INFINITY_PARTS = [
  { src: "claro/infinito-rosa", skin: "light", from: "0% -14%", ink: true },
  { src: "claro/infinito-azul", skin: "light", from: "0% 12%", ink: true },
  { src: "oscuro/infinito-tinta", skin: "dark", from: "0% -14%" },
  { src: "comun/infinito-pixel", skin: "shared", from: "9% -6%", pixel: true },
  { src: "claro/infinito-papel", skin: "light", from: "-9% 6%" },
  { src: "oscuro/infinito-papel", skin: "dark", from: "-9% 6%" },
] as const satisfies readonly {
  readonly src: string;
  readonly skin: "light" | "dark" | "shared";
  readonly from: string;
  readonly ink?: boolean;
  readonly pixel?: boolean;
}[];

export const CHANNELS = [
  { key: "community", link: "discord" },
  { key: "code", link: "github" },
  { key: "profile", link: "linkedin" },
] as const;
