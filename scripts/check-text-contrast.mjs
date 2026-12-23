#!/usr/bin/env node
/**
 * Contraste WCAG 1.4.3 del texto, ejemplos de los campos incluidos, sobre lo
 * que de verdad tiene detrás: papel, ilustración o la barra de cristal (cada
 * 50 px de scroll). `hours` repite la página a esas horas locales, porque
 * `/que-es` cambia de composición con la hora. Alcance: las páginas y anchos de
 * `SCOPE`, en los dos temas y con movimiento reducido. `motion` repite la barra
 * con el parallax en marcha, que mueve lo que tiene detrás. No mira iconos,
 * letra ampliada, menús abiertos, errores del formulario, el texto que pasa
 * por debajo de la barra ni el del cuerpo con el parallax en marcha.
 *
 *   node scripts/check-text-contrast.mjs            comprueba (sin navegador)
 *   node scripts/check-text-contrast.mjs --update --base=http://localhost:4173
 *
 * `--update` mide en Chrome el build servido y reescribe
 * `text-contrast-census.json`: por cada tema, zona, tinta y umbral guarda la
 * pieza peor, con la luminancia del fondo en el percentil 5 de contraste. La
 * comprobación cruza ese fondo con el valor ACTUAL de cada tinta en los
 * tokens, así que cambiar un color sin volver a medir se nota en `ci`.
 *
 * Un rótulo pixel lleva contorno (`pixelShadow`): su contraste es el de la
 * tinta con el contorno que la rodea, no con el paisaje de detrás.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const CENSUS = join(HERE, "text-contrast-census.json");
const TOKENS = join(HERE, "../src/theme/tokens");
const THEMES = {
    light: ["materiaLight", "semanticLight"],
    dark: ["materiaDark", "semanticDark"],
};

/** Lo que mide `--update`. La portada inglesa cambia el largo de cada línea. */
export const SCOPE = [
    { path: "/", widths: [375, 768, 1440], motion: true },
    { path: "/en", widths: [375, 1440], motion: true },
    { path: "/que-es", widths: [375, 768, 1440], hours: [0, 1] },
    { path: "/en/what-is", widths: [375, 1440], hours: [0, 1] },
    { path: "/privacidad", widths: [375, 1440] },
];

/** Páginas abiertas a la vez: más cargan la máquina sin acabar antes. */
const PARALLEL = 4;

export function thresholdFor(px, weight) {
    return px >= 24 || (px >= 18.66 && weight >= 700) ? 3 : 4.5;
}

/** Tintas por tema, leídas de `materia.ts` y de los literales de `semantic.ts`. */
export function readInks() {
    const source = ["materia.ts", "semantic.ts"]
        .map((file) => readFileSync(join(TOKENS, file), "utf8"))
        .join("\n");
    const block = (name) => {
        const body = source.match(
            new RegExp(`const ${name}[^=]*= \\{([^}]+)\\}`),
        )?.[1];
        if (!body) throw new Error(`Los tokens ya no declaran ${name}`);
        return Object.fromEntries(
            [...body.matchAll(/(\w+): "(oklch\([^)]+\))"/g)].map((m) => [
                m[1],
                m[2],
            ]),
        );
    };
    const fixed = block("materiaInk");
    return Object.fromEntries(
        Object.entries(THEMES).map(([theme, [materia, semantic]]) => [
            theme,
            { ...block(materia), ...fixed, ...block(semantic) },
        ]),
    );
}

export function luminance(oklch) {
    const [L, C, H] = oklch.match(/[\d.]+/g).map(Number);
    const a = C * Math.cos((H * Math.PI) / 180);
    const b = C * Math.sin((H * Math.PI) / 180);
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const clamp = (v) => Math.min(1, Math.max(0, v));
    return (
        0.2126 * clamp(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s) +
        0.7152 *
            clamp(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s) +
        0.0722 * clamp(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)
    );
}

export function contrast(a, b) {
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function checkCensus(
    census = JSON.parse(readFileSync(CENSUS, "utf8")),
    inks = readInks(),
) {
    return census.map((piece) => {
        const ink = inks[piece.theme][piece.ink];
        if (!ink) {
            throw new Error(
                `El censo pide la tinta «${piece.ink}», que los tokens ya no declaran: vuelve a medir con --update.`,
            );
        }
        const ratio = contrast(luminance(ink), piece.surface);
        const threshold = thresholdFor(piece.px, piece.weight);
        return { ...piece, ratio, threshold, ok: ratio >= threshold };
    });
}

/** Corre en la página: marca y devuelve cada línea de texto visible. */
function collectText() {
    const pen = Object.assign(document.createElement("canvas"), {
        width: 1,
        height: 1,
    }).getContext("2d", { willReadFrequently: true });
    const rgb = (color) => {
        pen.clearRect(0, 0, 1, 1);
        pen.fillStyle = color;
        pen.fillRect(0, 0, 1, 1);
        return [...pen.getImageData(0, 0, 1, 1).data];
    };
    /** Fuera de la caja de un ancestro que recorta, el texto no se ve. */
    const clipped = (element, rect) => {
        for (let box = element; box; box = box.parentElement) {
            if (getComputedStyle(box).overflowX === "visible") continue;
            const { left, right } = box.getBoundingClientRect();
            const seen =
                Math.min(rect.right, right) - Math.max(rect.left, left);
            if (seen < 3) return true;
        }
        return false;
    };
    const pieces = [];
    const walker = document.createTreeWalker(
        document.body,
        NodeFilter.SHOW_TEXT,
    );
    while (walker.nextNode()) {
        const node = walker.currentNode;
        const element = node.parentElement;
        const text = node.textContent.trim();
        const style = getComputedStyle(element);
        if (
            !text ||
            /^(SCRIPT|STYLE|NOSCRIPT)$/.test(element.tagName) ||
            style.visibility === "hidden" ||
            element.closest("[inert],[aria-hidden=true]")
        ) {
            continue;
        }
        const zone = element.closest("header")
            ? "barra"
            : location.pathname.startsWith("/privacidad") &&
                !element.closest("footer")
              ? "legal"
              : (element.closest("section[id]")?.id ??
                element.closest("footer,section")?.tagName.toLowerCase() ??
                (element.closest("main") ? "intro" : "otra"));
        const range = document.createRange();
        range.selectNodeContents(node);
        const shadows = style.textShadow.match(/oklch\([^)]+\)/g) ?? [];
        for (const rect of range.getClientRects()) {
            const offscreen = rect.right < 1 || rect.bottom + scrollY < 1;
            if (rect.width < 3 || rect.height < 6 || offscreen) continue;
            if (clipped(element, rect)) continue;
            pieces.push({
                zone,
                text: text.slice(0, 32),
                color: style.color,
                ink: rgb(style.color),
                outline: shadows.length >= 5 ? shadows[0] : null,
                px: parseFloat(style.fontSize),
                weight: Number(style.fontWeight),
                box: [rect.x, rect.y + scrollY, rect.width, rect.height],
            });
        }
    }
    for (const field of document.querySelectorAll("[placeholder]")) {
        const style = getComputedStyle(field, "::placeholder");
        const rect = field.getBoundingClientRect();
        pieces.push({
            zone: field.closest("section[id]")?.id ?? "otra",
            text: field.placeholder.slice(0, 32),
            color: style.color,
            ink: rgb(style.color),
            outline: null,
            px: parseFloat(style.fontSize),
            weight: Number(style.fontWeight),
            box: [rect.x, rect.y + scrollY, rect.width, rect.height],
        });
    }
    return pieces;
}

/**
 * Corre en la página: luminancia del fondo en el percentil 5 de contraste. Con
 * `inked` (la misma captura con el texto pintado) solo cuentan los píxeles que
 * ocupa cada letra; sin ella, la caja entera de la línea.
 */
async function measureBackdrop({ image, inked, pieces }) {
    const load = async (data) => {
        const picture = new Image();
        picture.src = `data:image/png;base64,${data}`;
        await picture.decode();
        const pen = Object.assign(document.createElement("canvas"), {
            width: picture.width,
            height: picture.height,
        }).getContext("2d", { willReadFrequently: true });
        pen.drawImage(picture, 0, 0);
        return pen;
    };
    const pen = await load(image);
    const penInked = inked ? await load(inked) : null;
    const picture = pen.canvas;
    const channel = (v) =>
        v / 255 <= 0.03928
            ? v / 255 / 12.92
            : ((v / 255 + 0.055) / 1.055) ** 2.4;
    const lum = (r, g, b) =>
        0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    return pieces.map(({ box, ink }) => {
        const x = Math.max(0, Math.floor(box[0]));
        const y = Math.max(0, Math.floor(box[1]));
        const width = Math.min(picture.width - x, Math.ceil(box[2]));
        const height = Math.min(picture.height - y, Math.ceil(box[3]));
        if (width < 2 || height < 2) return null;
        const { data } = pen.getImageData(x, y, width, height);
        const glyph = penInked?.getImageData(x, y, width, height).data;
        const text = lum(...ink);
        const samples = [];
        for (let i = 0; i < data.length; i += 4) {
            if (
                glyph &&
                Math.abs(glyph[i] - data[i]) +
                    Math.abs(glyph[i + 1] - data[i + 1]) +
                    Math.abs(glyph[i + 2] - data[i + 2]) <
                    24
            ) {
                continue;
            }
            const surface = lum(data[i], data[i + 1], data[i + 2]);
            const ratio =
                (Math.max(surface, text) + 0.05) /
                (Math.min(surface, text) + 0.05);
            samples.push({ surface, ratio });
        }
        if (samples.length === 0) return text;
        samples.sort((a, b) => a.ratio - b.ratio);
        return samples[Math.floor(samples.length * 0.05)].surface;
    });
}

const HIDE_INK = `*, ::placeholder { color: transparent !important;
    -webkit-text-fill-color: transparent !important;
    text-shadow: none !important; text-decoration-color: transparent !important;
    transition: none !important; }`;

async function measureCase(
    browser,
    base,
    { path, theme, width, hour, moving },
) {
    const context = await browser.newContext({
        viewport: { width, height: 900 },
        colorScheme: theme,
        reducedMotion: moving ? "no-preference" : "reduce",
    });
    const page = await context.newPage();
    await page.addInitScript((fixed) => {
        Date.prototype.getHours = () => fixed;
    }, hour);
    await page.goto(new URL(path, base).href, { waitUntil: "networkidle" });
    const height = await page.evaluate(
        () => document.documentElement.scrollHeight,
    );
    for (let y = 0; y < height; y += 600) {
        await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
        await page.waitForTimeout(40);
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForLoadState("networkidle");
    const pieces = await page.evaluate(collectText);
    const bar = pieces.filter((piece) => piece.zone === "barra");
    const rest = pieces.filter((piece) => piece.zone !== "barra");
    const measured = [];
    const shoot = async (options) =>
        (await page.screenshot({ scale: "css", ...options })).toString(
            "base64",
        );
    const measure = async (list, options, inked) => {
        const image = await shoot(options);
        const surfaces = await page.evaluate(measureBackdrop, {
            image,
            inked,
            pieces: list,
        });
        list.forEach((piece, i) => {
            if (surfaces[i] !== null)
                measured.push({ ...piece, theme, width, surface: surfaces[i] });
        });
    };
    const barStyle = await page.addStyleTag({
        content:
            "header{visibility:hidden!important} *{text-shadow:none!important}",
    });
    const inked = await shoot({ fullPage: true });
    await barStyle.evaluate((style) => style.remove());
    await page.addStyleTag({ content: HIDE_INK });
    for (let y = 0; y < height - 900; y += 50) {
        await page.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
        await measure(bar, { clip: { x: 0, y: 0, width, height: 120 } });
    }
    if (moving) {
        await context.close();
        return measured;
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await page.addStyleTag({ content: "header{visibility:hidden!important}" });
    await measure(rest, { fullPage: true }, inked);
    await context.close();
    return measured;
}

async function updateCensus(base) {
    const { loadChromium } = await import("./check-site-surfaces.mjs");
    const browser = await (await loadChromium()).launch({ channel: "chrome" });
    const inks = readInks();
    const cases = Object.keys(THEMES).flatMap((theme) =>
        SCOPE.flatMap(({ path, widths, hours = [0], motion = false }) =>
            widths.flatMap((width) =>
                hours.flatMap((hour) =>
                    (motion ? [false, true] : [false]).map((moving) => ({
                        path,
                        theme,
                        width,
                        hour,
                        moving,
                    })),
                ),
            ),
        ),
    );
    const measured = [];
    const worker = async () => {
        for (let next = cases.pop(); next; next = cases.pop()) {
            measured.push(...(await measureCase(browser, base, next)));
        }
    };
    await Promise.all(Array.from({ length: PARALLEL }, worker));
    await browser.close();

    const worst = new Map();
    for (const piece of measured) {
        const numbers = (color) =>
            color
                .match(/[\d.]+/g)
                .map(Number)
                .join();
        const ink = Object.entries(inks[piece.theme]).find(
            ([, value]) => numbers(value) === numbers(piece.color),
        )?.[0];
        if (!ink) {
            throw new Error(
                `«${piece.text}» se pinta con ${piece.color}, que no es una tinta de los tokens`,
            );
        }
        const surface = piece.outline
            ? luminance(piece.outline)
            : piece.surface;
        const ratio = contrast(luminance(inks[piece.theme][ink]), surface);
        const threshold = thresholdFor(piece.px, piece.weight);
        const key = [piece.theme, piece.zone, ink, threshold].join("/");
        if (worst.has(key) && worst.get(key).ratio <= ratio) continue;
        worst.set(key, {
            ratio,
            row: {
                theme: piece.theme,
                zone: piece.zone,
                ink,
                px: Math.round(piece.px * 100) / 100,
                weight: piece.weight,
                surface: Math.round(surface * 1e5) / 1e5,
                width: piece.width,
                text: piece.text,
                ...(piece.outline ? { outlined: true } : {}),
            },
        });
    }
    const rows = [...worst.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, { row }]) => row);
    writeFileSync(CENSUS, `${JSON.stringify(rows, null, 4)}\n`);
}

if (
    process.argv[1] &&
    resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
    if (process.argv.includes("--update")) {
        const base = process.argv
            .find((arg) => arg.startsWith("--base="))
            ?.slice("--base=".length);
        await updateCensus(base ?? "http://localhost:4173");
    }
    const rows = checkCensus().sort(
        (a, b) => a.ratio - a.threshold - (b.ratio - b.threshold),
    );
    for (const row of rows) {
        console.log(
            `${row.ok ? "ok   " : "FALLA"} ${row.ratio.toFixed(2).padStart(5)} ≥ ${row.threshold}  ${row.theme}/${row.zone}/${row.ink} «${row.text}» (${row.width} px)`,
        );
    }
    const failed = rows.filter((row) => !row.ok).length;
    const scope = SCOPE.map(
        ({ path, widths }) => `${path} a ${widths.join(", ")} px`,
    ).join("; ");
    console.log(
        `${failed} por debajo de su umbral, entre las ${rows.length} peores combinaciones de tema, zona y tinta medidas en ${scope}. Fuera del alcance: letra ampliada, menús abiertos y errores del formulario.`,
    );
    process.exit(failed === 0 && rows.length > 0 ? 0 : 1);
}
