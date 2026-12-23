import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { color } from "./color";

/* Con la rampa completa, 20 de los 24 pasos no los leía nadie (crítica #29).
 * Los comentarios se quitan antes de buscar: una cita en prosa no es un uso. */
describe("cada color de estado tiene consumidor real", () => {
  const raiz = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  const EXTENSIONES = new Set([".ts", ".tsx"]);

  function recorrer(dir: string, out: string[] = []): string[] {
    for (const entrada of readdirSync(dir)) {
      const completo = join(dir, entrada);
      if (statSync(completo).isDirectory()) recorrer(completo, out);
      else if (EXTENSIONES.has(extname(completo))) out.push(completo);
    }
    return out;
  }

  function despojar(fuente: string): string {
    return fuente
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/(?<!:)\/\/.*$/gm, "");
  }

  const ficheros = [
    ...recorrer(join(raiz, "src")),
    ...recorrer(join(raiz, "app")),
  ]
    .map((f) => ({
      ruta: f.slice(raiz.length + 1).replace(/\\/g, "/"),
      texto: despojar(readFileSync(f, "utf-8")),
    }))
    .filter(
      ({ ruta }) =>
        ruta !== "src/theme/tokens/color.ts" &&
        !ruta.endsWith(".test.ts") &&
        !ruta.endsWith(".test.tsx"),
    );

  it("la lista de ficheros no está vacía", () => {
    expect(ficheros.length).toBeGreaterThan(50);
  });

  const pasos = Object.entries(color).flatMap(([nombre, rampa]) =>
    Object.keys(rampa).map((paso) => `color.${nombre}[${paso}]`),
  );

  it.each(pasos)("%s lo lee código de producción", (uso) => {
    expect(ficheros.some(({ texto }) => texto.includes(uso))).toBe(true);
  });
});
