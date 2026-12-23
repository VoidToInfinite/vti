import { describe, expect, it } from "vitest";
import { contrastRatio } from "../src/theme/tokens/contrast";
import {
    checkCensus,
    contrast,
    luminance,
    readInks,
    thresholdFor,
} from "./check-text-contrast.mjs";

describe("contraste del texto de la home", () => {
    const rows = checkCensus();

    it("el censo cubre los dos temas y todas las zonas de la página", () => {
        const zones = (theme) =>
            [
                ...new Set(
                    rows
                        .filter((row) => row.theme === theme)
                        .map((row) => row.zone),
                ),
            ].sort();
        const expected = [
            "about",
            "barra",
            "contact",
            "features",
            "footer",
            "intro",
            "journey",
            "legal",
            "section",
            "story",
        ];
        expect(zones("light")).toEqual(expected);
        expect(zones("dark")).toEqual(expected);
    });

    it("cada tinta actual cumple su umbral sobre el fondo medido", () => {
        expect(rows.filter((row) => !row.ok)).toEqual([]);
    });

    it("una tinta más pálida que su fondo pone la comprobación en rojo", () => {
        const inks = readInks();
        inks.light.body = "oklch(0.8 0.05 290)";
        expect(
            checkCensus(undefined, inks).some(
                (row) => row.ink === "body" && !row.ok,
            ),
        ).toBe(true);
    });

    it("calcula lo mismo que contrast.ts", () => {
        const { ink, paper } = readInks().light;
        expect(contrast(luminance(ink), luminance(paper))).toBeCloseTo(
            contrastRatio(ink, paper),
            6,
        );
    });

    it("el umbral sale del tamaño y el peso, como manda WCAG", () => {
        expect(thresholdFor(24, 400)).toBe(3);
        expect(thresholdFor(23.9, 400)).toBe(4.5);
        expect(thresholdFor(18.66, 700)).toBe(3);
        expect(thresholdFor(18.66, 600)).toBe(4.5);
    });
});
