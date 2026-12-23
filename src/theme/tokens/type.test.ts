import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { type as typo } from "./type";

describe("type tokens", () => {
  it("familias apuntan a variables CSS self-hosted", () => {
    expect(typo.fontBody).toBe("var(--font-body)");
    expect(typo.fontPaper).toBe("var(--font-paper)");
    expect(typo.fontPrint).toBe("var(--font-print)");
    expect(typo.fontPixel).toBe("var(--font-pixel)");
  });

  it("los rangos de titular descienden en tamaño y sin empates", () => {
    const titulares = Object.keys(typo.scale).filter((k) => /^h\d$/.test(k));
    expect(titulares).toEqual(["h1", "h2"]);

    const tamanos = titulares.map((k) =>
      parseFloat(typo.scale[k as keyof typeof typo.scale].size),
    );
    expect(tamanos).toEqual([...tamanos].sort((a, b) => b - a));
    expect(new Set(tamanos).size).toBe(tamanos.length);
  });

  it("la numeración de los titulares es CONTIGUA desde h1, sin huecos", () => {
    const niveles = Object.keys(typo.scale)
      .filter((k) => /^h\d$/.test(k))
      .map((k) => Number(k.slice(1)))
      .sort((a, b) => a - b);

    expect(
      niveles,
      "la escala de titulares tiene un hueco en la numeración: el enésimo rango no se llama hN, así que miente sobre el nivel que representa",
    ).toEqual(niveles.map((_, i) => i + 1));
  });
});

/*
 * Un peldaño sin consumidor es un nombre que nadie pinta. Se busca por las dos
 * vías reales, `scale.<peldaño>` y `variant="<peldaño>"`, con los comentarios
 * despojados para que citarlo en prosa no cuente como usarlo.
 */
describe("cada peldaño de la escala tiene consumidor real (crítica externa #17)", () => {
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
      fuente: f,
    }))
    .filter(
      ({ ruta }) =>
        ruta !== "src/theme/tokens/type.ts" && // la fuente, no un consumidor
        !ruta.endsWith(".test.ts") &&
        !ruta.endsWith(".test.tsx"),
    )
    .map(({ ruta, fuente }) => ({
      ruta,
      texto: despojar(readFileSync(fuente, "utf-8")),
    }));

  function consumidoresDe(peldano: string): string[] {
    const patron = new RegExp(`\\bscale\\.${peldano}\\b|variant="${peldano}"`);
    return ficheros.filter((f) => patron.test(f.texto)).map((f) => f.ruta);
  }

  /* Sonda positiva, mismo criterio que `vocabulary-consumers.test.ts`: si el
     mecanismo estuviera roto (raíz equivocada, regex mal escrita, despojo
     demasiado agresivo) el bloque de abajo podría pasar por vacuidad al no
     encontrar NADA. Este test confirma que el instrumento ve las dos vías de
     consumo sobre dos peldaños de consumidor conocido. */
  it("sonda positiva: el censo ve las dos vías de consumo", () => {
    expect(ficheros.length).toBeGreaterThan(50);
    // vía `variant="..."`
    expect(consumidoresDe("h1")).toContain(
      "src/components/sections/NotFound/NotFoundContent.tsx",
    );
    // vía `scale....`
    expect(consumidoresDe("overline")).toContain(
      "src/components/legal/legalPage.parts.tsx",
    );
  });

  for (const peldano of Object.keys(typo.scale)) {
    it(`${peldano} lo consume al menos un fichero de producción`, () => {
      const consumidores = consumidoresDe(peldano);
      expect(
        consumidores,
        `type.scale.${peldano}: cero consumidores reales -- migra un consumidor o retira el peldaño (y baja el recuento de la escala en el mismo cambio, regla 40)`,
      ).not.toHaveLength(0);
    });
  }
});

describe("DESIGN.md §4 no puede contradecir a la escala", () => {
  const designMd = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "..",
    "..",
    "DESIGN.md",
  );

  /** La línea de §3.2 que enumera la escala, con su cifra y sus nombres. */
  function censoDocumentado(): { cifra: number; nombres: string[] } {
    const texto = readFileSync(designMd, "utf-8");
    const linea = /^(\d+) variantes \(([^)]+)\), cada una con/m.exec(texto);
    expect(
      linea,
      "DESIGN.md §4 dejó de enumerar la escala en la forma que este candado lee: si la sección se reescribe, este test se reescribe con ella (regla 40), no se borra",
    ).not.toBeNull();
    const nombres = Array.from(linea![2].matchAll(/`([^`]+)`/g)).map(
      (m) => m[1],
    );
    return { cifra: Number(linea![1]), nombres };
  }

  it("nombra exactamente los mismos peldaños que type.scale, en el mismo orden", () => {
    expect(censoDocumentado().nombres).toEqual(Object.keys(typo.scale));
  });

  it("la cifra que encabeza la lista es el recuento real de la escala", () => {
    const { cifra, nombres } = censoDocumentado();
    expect(cifra).toBe(Object.keys(typo.scale).length);
    // Y la cifra tiene que casar con su propia lista, no solo con el código:
    // una línea que dijera "12 variantes (a, b)" mentiría en la mitad que el
    // assert de arriba no mira.
    expect(cifra).toBe(nombres.length);
  });
});
