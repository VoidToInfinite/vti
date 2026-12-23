import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

export interface ProductionSource {
  readonly path: string;
  /** Fuente sin comentarios: citar algo en prosa no cuenta como usarlo. */
  readonly code: string;
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(?<!:)\/\/.*$/gm, "");
}

/** Todo `.ts`/`.tsx` de producción de `src/` y `app/`. */
export function productionSources(): ProductionSource[] {
  const root = process.cwd();
  return ["src", "app"].flatMap((folder) =>
    readdirSync(join(root, folder), { recursive: true, encoding: "utf8" })
      .map((file) => `${folder}/${file.replace(/\\/g, "/")}`)
      .filter(
        (path) =>
          /\.tsx?$/.test(path) &&
          !/\.test\.tsx?$/.test(path) &&
          !path.startsWith("src/test/"),
      )
      .map((path) => ({
        path,
        code: stripComments(readFileSync(join(root, path), "utf8")),
      })),
  );
}
