#!/usr/bin/env node
/**
 * Detector de anti-patrones de gobernanza horizontal (Task 24, plan premium F1-F5).
 *
 * Por que existe: las auditorias del 2026-08-08 encontraron el mismo defecto de
 * fondo repetido en cinco piezas distintas -- un literal de transicion/animacion
 * escrito a mano en vez de un token, decidido en local sin que nada mirara el
 * conjunto. El detector `detect.mjs` del skill `impeccable` ya sabia encontrar
 * ese tipo de patron, pero vivia fuera del repo y habia que acordarse de
 * correrlo a mano -- no enganchaba a nada.
 *
 * Por que este script y no vendorizar `detect.mjs`: el detector real de
 * `impeccable` (`scripts/detector/detect-antipatterns.mjs` del skill, Apache-2.0,
 * (c) Paul Bakaus) es una fachada sobre ~17 modulos que incluyen un motor de
 * navegador (getComputedStyle/getBoundingClientRect sobre DOM vivo) y un motor
 * jsdom -- justo el tipo de dependencia que el propio CLAUDE.md de este repo
 * marca como no fiable aqui ("jsdom no hace layout, no pinta y no evalua
 * @media"). Enganchar eso a `pnpm run ci` habria significado o arrastrar un
 * navegador headless al gate (deja de ser "sin red, deterministico, rapido") o
 * ejecutar solo su motor jsdom y obtener resultados que el propio repo ya sabe
 * que no representan el render real. Ademas, el vocabulario de familias que
 * este encargo pide ("transition: all", "ease-in a secas", "ghost-card en
 * reposo"...) no es 1:1 con los ids de `registry/antipatterns.mjs` -- confirma
 * que el "detector B" que ya corrio dos veces sobre este repo (ver el brief de
 * la Task 24) ya era una adaptacion, no el binario tal cual. Se opta por un
 * detector propio, minimo, sin dependencias, que cubre exactamente las
 * familias que este repo necesita vigilar -- ver la nota de alcance mas abajo
 * para las familias que se dejaron fuera y por que.
 *
 * Diseno: analisis estatico linea a linea sobre `.ts`/`.tsx` bajo `src/` y
 * `app/` (excluye `*.test.ts(x)`: los tests citan literalmente los mismos
 * patrones que aqui se vigilan -- por ejemplo "0".padStart(2, "0") en los
 * propios tests de Journey/Story -- y escanearlos solo anadiria ruido, no
 * cobertura real: el patron vive en el codigo de produccion, no en el test).
 * Los comentarios (`/* ... *\/` y `// ...`) se recortan ANTES de aplicar
 * cualquier regla: este mismo fichero de reglas se documenta citando los
 * patrones literales que vigila, y RULES.md/los docblocks del repo hacen lo
 * mismo -- sin el recorte, el detector se detectaria a si mismo y a la
 * documentacion que lo explica.
 *
 * Familias cubiertas (ver FAMILIES mas abajo): transition/transition-property
 * con `all`, curvas por PALABRA CLAVE (`ease`, `ease-in`, `ease-in-out`,
 * `ease-out`) fuera del fichero del token, `repeating-*-gradient`,
 * `!important`, texto con degradado recortado (`background-clip: text` /
 * mixin `gradientTextClip`), franja lateral decorativa (`border-left/right`
 * >=2px solid), curvas `cubic-bezier` con rebote (y fuera de [-0.1, 1.1]),
 * CUALQUIER literal `cubic-bezier(...)` escrito fuera de
 * `src/theme/tokens/motion.ts`, CUALQUIER literal de TIEMPO (`Nms`/`Ns`, cero
 * excluido) escrito fuera de ese mismo fichero, CUALQUIER duracion declarada
 * como constante numerica con nombre (`durationMs: 480`, `const HERO_FADE_MS
 * = 420`) que no derive de `motion.durationMs`, `border-radius` literal en
 * `px`/`rem`/`em`/`%` fuera de token (excluyendo `0`, que nunca es deriva de
 * escala), CUALQUIER espaciado literal `rem`/`px`/`em` -- `padding`, `margin`
 * o `gap` con todas sus variantes, cero excluido -- fuera de
 * `src/theme/tokens/`, CUALQUIER `font-size` escrito como literal
 * `rem`/`px`/`em` fuera de
 * `src/theme/tokens/` (con `clamp()`, `var()`, `calc()`, `inherit` y `1em`
 * exentos), CUALQUIER `z-index` entero -- incluidos el cero y los negativos --
 * fuera de `src/theme/tokens/zIndex.ts`, CUALQUIER RETARDO declarado fuera
 * del token -- una tabla multilinea de tiempos con los numeros sueltos en
 * sus renglones, o un campo/constante llamado `delay` con valor numerico --,
 * CUALQUIER color escrito como literal (`oklch`/`oklab`/`lch`/`lab`/`rgb`/
 * `hsl` con primer argumento numerico, o hexadecimal de 3/4/6/8 digitos)
 * fuera de `src/theme/tokens/`, kickers repetidos (componentes `*Kicker*` en
 * JSX) y numeracion decorativa de seccion (`number: "0N"`, o el ordinal
 * 1-based `String(<expr> + 1).padStart(2, "0")`).
 *
 * Octavo punto ciego cerrado (critica externa #18, 2026-09-04), y el unico
 * de la serie que no era un hueco de cobertura sino una PROMESA INCUMPLIDA
 * de este mismo docblock. La cabecera decia hacer cumplir la regla 17 de
 * RULES.md -- "Cero colores, espaciados o radios literales fuera de
 * `src/theme/tokens/`" -- con DOS de las tres magnitudes implementadas
 * (`color-literal` desde la #17, `radius-literal` desde la Task 24) y la del
 * medio a cero: `grep -c "spacing-literal"` sobre este fichero devolvia 0.
 * Dos evaluadores independientes llegaron al mismo hueco por caminos
 * distintos. Ejemplo vivo, fuera de allowlist e invisible para siempre:
 * `--nav-gap: 0.5rem` en `src/theme/GlobalStyles.tsx`, que es `space[2]`
 * byte a byte. La familia `spacing-literal` lo cierra; ver su comentario en
 * FAMILIES para el censo (diez lineas, cinco de ellas suelos de `clamp()`
 * que igualan un peldano vivo, dos escritas byte a byte en dos ficheros que
 * no se conocen), para por que `clamp()` NO se exime aqui aunque
 * `font-size-literal` si lo exima, y para sus tres limites declarados.
 *
 * En la misma revision se cerro el punto ciego de los PORCENTAJES de
 * `radius-literal`: su alternacion de unidades era `px|rem|em`, asi que un
 * `border-radius: 50%` era invisible, y ese limite -- al reves que los de
 * otras cuatro familias -- no estaba declarado en ninguna parte. Siete
 * declaraciones del repo pasaban el gate en verde por construccion. Ver el
 * comentario de la familia para la medicion, para por que el `%` no lleva
 * `\b` detras y para los dos limites que esa familia SIGUE teniendo, ahora
 * escritos.
 *
 * Sexto punto ciego cerrado (critica externa #16, 2026-09-03): el detector
 * vigilaba las dos magnitudes que el token sabia nombrar -- duracion y
 * curva -- y NINGUNA familia miraba la tercera que gobierna cualquier
 * coreografia, el RETARDO. No era un olvido del detector: hasta esa revision
 * el token TAMPOCO tenia escala de retardos, asi que no habia nada a lo que
 * mandar migrar. Medicion del evaluador de Craft: 22 de 26 retardos del repo
 * eran valores sueltos entre 80 y 1800 ms, sin escala comun, mientras las
 * duraciones si la tenian. La escala nueva es `motion.staggerMs` (tight 60,
 * base 80, loose 110, derivados del censo de lo que el repo ya escribia por
 * su cuenta en cuatro secciones distintas) y la familia `delay-const` es su
 * candado -- ver su comentario en FAMILIES para las dos formas que cubre,
 * para por que es una familia APARTE en vez de un ensanchamiento de
 * `duration-const`, y para lo que NO repite (los literales
 * `transition-delay: 850ms` ya los caza `duration-literal`, verificado sobre
 * el corpus: cero se le escapan).
 *
 * Esa familia es ademas la unica que necesita mirar mas alla de su propia
 * linea, y por eso `family.test` recibe un segundo argumento opcional con la
 * ventana de lineas del fichero (ver `scanFile`). El motor sigue siendo
 * linea a linea -- el hallazgo se reporta SIEMPRE sobre la linea que se esta
 * evaluando, y las otras trece familias ignoran ese argumento -- pero una
 * tabla multilinea se declara en un renglon y se llena en los siguientes,
 * asi que sin ventana la familia se quedaria exactamente igual de ciega que
 * `duration-const`, que es el hueco que viene a cerrar.
 *
 * Quinto punto ciego cerrado (critica externa #15, 2026-09-02): el detector
 * vigilaba movimiento con cuatro familias, mas radios, franjas, degradados de
 * texto y dos patrones de composicion -- y NI UNA propiedad de TIPOGRAFIA ni
 * de CAPA, que son los otros dos sistemas de tokens que este repo mantiene
 * escritos y cita en decenas de docblocks. Medicion del evaluador de Craft: 10
 * `font-size` literales en UI ordinaria (tres duplicando un peldano vivo de
 * `type.scale`, y uno -- el `1.15rem` del rotulo de marca -- escrito byte a
 * byte en dos cabeceras que no se conocen) y 16 `z-index` enteros al lado de
 * una escala de siete roles. Las familias `font-size-literal` y
 * `z-index-literal` cubren los dos caminos; ver sus comentarios en FAMILIES
 * para las exenciones, el porque de cada una y sus limites declarados (la
 * shorthand `font:`, el `clamp()` multilinea y el z-index interpolado desde
 * una constante con nombre).
 *
 * Lo que la familia `repeating-gradient` NO cubre, dicho aqui porque su NOMBRE
 * promete mas de lo que hace (senalado por el evaluador de Craft en la #15):
 * comprueba la funcion CSS `repeating-*-gradient(`, es decir un patron que se
 * repite DENTRO de una misma declaracion. NO detecta lo otro que ese nombre
 * sugiere -- un mismo `linear-gradient(...)`/`radial-gradient(...)` escrito
 * dos veces en ficheros distintos, que es la clase de duplicacion que la regla
 * 13 manda convertir en token. Cubrirlo de verdad exigiria un pase CRUZADO
 * entre ficheros (este motor es linea a linea, por diseno declarado arriba) y,
 * sobre el corpus real, comparar cadenas que casi siempre llevan
 * interpolaciones `${({ theme }) => ...}` dentro: dos degradados con el MISMO
 * texto pueden resolver a colores distintos segun el tema, y dos con texto
 * DISTINTO pueden resolver a lo mismo. Se prioriza precision sobre cobertura,
 * el mismo criterio con el que este fichero descarto "ghost-card en reposo",
 * y se deja el limite escrito en vez de dejar que el nombre lo tape.
 *
 * Cuarto punto ciego cerrado (critica externa #14, 2026-09-02): la familia
 * `duration-literal` que cerro el tercero (justo abajo) promete en su propio
 * docblock sancionar "POR PROCEDENCIA, NO POR VALOR", pero su regex exige el
 * sufijo `ms`/`s` PEGADO al digito -- es decir, solo ve una duracion cuando
 * ya esta escrita como tiempo CSS. En TypeScript casi nunca lo esta: se
 * declara como numero con nombre (`durationMs: 480`) y se interpola despues
 * (`${REVEAL.durationMs}ms`), donde el caracter que precede a `ms` es `}` y
 * la familia deja de coincidir. Medicion del evaluador: los seis tiempos de
 * `src/motion/vocabulary.ts` gobernaban transiciones reales de la interfaz y
 * pasaban el gate en verde por construccion; el censo propio encontro 86
 * declaraciones asi en el repo. La familia `duration-const` cubre ese camino
 * -- ver su comentario en FAMILIES para el criterio de nombre, la forma de
 * valor que cuenta, la exencion del cero y el unico limite declarado (la
 * tabla de retardos multilinea).
 *
 * Tercer punto ciego cerrado (critica externa #13, 2026-08-18): el detector
 * vigilaba las dos mitades de una regla de movimiento a medias. La regla 48
 * dice "duracion, curva", y hasta esta revision habia TRES familias mirando
 * curvas (`overshoot`, `easing-literal`, `easing-keyword`) y NI UNA mirando
 * duraciones -- ni un solo `ms` en todo el fichero. La medicion del
 * evaluador: 22 duraciones distintas en codigo real, 15 fuera de la escala de
 * siete pasos de `motion.duration`, y once de esas quince en `Wormhole.tsx`,
 * cuya excepcion de arte de marca (regla 17) era legitima pero NO estaba
 * declarada en ninguna parte, precisamente porque no habia familia que la
 * pidiera. La familia `duration-literal` cierra el hueco y, al hacerlo,
 * convierte esas excepciones tacitas en excepciones escritas.
 *
 * Punto ciego cerrado (critica externa #8, 2026-08-17): hasta esa revision la
 * UNICA familia de curvas era `overshoot`, que solo dispara cuando la curva
 * REBOTA (algun punto de control con y fuera de [-0.1, 1.1]) -- pero su
 * mensaje de fallo prometia vigilar "curvas fuera de token" en general. La
 * medicion: habia CUATRO curvas monotonas fuera de token en produccion
 * (`Sol.tsx` EASE_ENTRANCE, `sectionBeam.layers.ts` SECTION_BEAM_EASING,
 * `Story.tsx` STORY_STATEMENT_EASING y la curva propia de
 * `src/motion/vocabulary.ts`, consumida por REVEAL y por PRESS), las cuatro
 * invisibles para el detector y las cuatro pasando el gate en verde. La
 * familia `easing-literal` cubre ahora ese hueco y `overshoot` se queda
 * prometiendo exactamente lo que comprueba: el REBOTE, no la procedencia.
 * Una curva de rebote NUEVA escrita fuera del token dispara las DOS familias
 * a la vez (dos hallazgos sobre la misma linea, por dos motivos distintos:
 * rebota, y no nace en el token) -- es deliberado, y sancionarla exigiria
 * entonces una entrada por cada motivo.
 *
 * Segundo punto ciego cerrado (critica externa #9, 2026-08-17): el parrafo de
 * arriba cerro el hueco de los literales `cubic-bezier(...)`, pero dejo
 * intacto el de las PALABRAS CLAVE. La unica familia que las miraba,
 * `ease-in-bare`, exigia `ease-in` SUELTO -- es decir, eximia por
 * construccion `ease-in-out`, `ease-out` y `ease` a secas. La medicion del
 * evaluador: 23 reglas del CSS servido llevaban una curva por palabra clave
 * fuera de token, y NINGUNA era `ease-in` suelto, asi que las 23 pasaban el
 * gate en verde. `ease-in-bare` se SUSTITUYE por `easing-keyword`, un
 * superconjunto estricto que cubre las cuatro formas; ver su comentario en
 * FAMILIES para el porque de sustituir en vez de anadir al lado, para por que
 * `linear` queda fuera, y para el catalogo de falsos positivos descartados
 * uno a uno sobre el corpus real (`easing`, `EASE_ENTRANCE`, `decrease`,
 * `linear-gradient`).
 *
 * Nota sobre `numbering`/padStart (fix de revision, 2026-08-12): la primera
 * version aceptaba CUALQUIER `.padStart(2, "0")` como numeracion decorativa.
 * Es demasiado generico -- formatear una hora (`String(hours).padStart(2,
 * "0")`) o una pagina no tiene nada que ver con el anti-patron y habria
 * disparado en falso el dia que alguien lo escribiera. Se acota al idioma
 * EXACTO que usaba el unico consumidor real que el repo tuvo (`Journey.tsx`,
 * `stepOrdinal`, retirado el 2026-08-18 con su sancion; ver la lapida en la
 * allowlist): un `String(...)` cuyo argumento sea una expresion `+ 1`
 * (el "indice de array pasa a ordinal 1-based") encadenado con
 * `.padStart(2, "0")`. Un `String(hours).padStart(2, "0")` sin el `+ 1`
 * dentro de `String(...)` ya no coincide. La regla se conserva sin
 * consumidores: lo que vigila es que ese idioma no VUELVA sin decidirlo.
 *
 * Familias descartadas explicitamente (no se detectan, documentado por que):
 * - "ghost-card en reposo" (borde fino + sombra ancha EN REPOSO, no solo en
 *   :hover): distinguir "declarado en la base" de "declarado solo dentro de
 *   un `&:hover { ... }` anidado" exige sabor real de anidamiento CSS. Un
 *   contador de llaves linea a linea NO sirve aqui porque las plantillas de
 *   styled-components de este repo interpolan JS (`${({ theme }) => ...}`)
 *   cuyas propias llaves de desestructuracion no tienen nada que ver con el
 *   anidamiento CSS -- un contador ingenuo desincroniza la profundidad real.
 *   El repo YA tiene el patron legitimo "borde fino en la base + sombra SOLO
 *   en :hover" (Card.tsx, Story.tsx ScCard, ambos via `theme.data.elevation`),
 *   que es exactamente lo que un chequeo sin ese contexto marcaria en falso
 *   en cuanto alguien escriba una sombra literal en vez de via token. Se
 *   prioriza precision sobre cobertura (encargo de la Task 24): mejor no
 *   cubrir esta familia que envenenar el gate con falsos positivos sobre un
 *   patron ya sancionado.
 * - Colores/tipografia/spacing "genericos de IA" (paleta violeta, cream
 *   palette, fuentes sobreusadas, jerarquia tipografica plana...): son los
 *   otros ~25 antipatrones de `impeccable`, pensados para auditorias de
 *   sesion, no para un gate que corre en cada commit. Quedan fuera de esta
 *   tarea (que pide "las familias que hoy estan a cero" + "las sancionadas",
 *   no el catalogo completo del skill).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SCAN_DIRS = ["src", "app"];
const SCANNABLE_EXT_RE = /\.(tsx?|css)$/i;
const TEST_FILE_RE = /\.test\.(tsx?|ts)$/i;

/**
 * Unico fichero del repo donde una curva de easing puede NACER como literal
 * (regla 48 de RULES.md). La familia `easing-literal` se salta este fichero
 * entero -- no por una excepcion del allowlist, sino porque ahi el literal
 * es la definicion del token, no una copia suelta. Ruta relativa a ROOT, con
 * separadores POSIX (es la misma forma en que `scanFile` normaliza `relFile`).
 */
const MOTION_TOKENS_FILE = "src/theme/tokens/motion.ts";

/**
 * Carpeta donde nacen los tokens del sistema. La familia `font-size-literal`
 * se salta sus ficheros enteros por el mismo motivo por el que
 * `easing-literal` se salta `motion.ts`: ahi el literal ES la definicion de la
 * escala (`type.scale.h1.size = "2.5rem"`), no una copia suelta. Se declara
 * como CARPETA y no como un fichero concreto porque un tamano de fuente puede
 * nacer legitimamente en mas de un token (`type.ts` hoy; manana un token de
 * densidad o de tipografia de escena). Prefijo con separadores POSIX, la misma
 * forma en que `scanFile` normaliza `relFile`.
 */
const TOKENS_DIR = "src/theme/tokens/";

/**
 * Unico fichero del repo donde un z-index puede NACER como entero literal
 * (los siete peldanos de la escala: base, raised, stickyNav, dropdown,
 * overlay, modal, toast). Mismo papel que `MOTION_TOKENS_FILE` para las
 * curvas y las duraciones.
 */
const Z_INDEX_TOKENS_FILE = "src/theme/tokens/zIndex.ts";

// ---------------------------------------------------------------------------
// 1. Recorrido de ficheros
// ---------------------------------------------------------------------------

function walk(dir, out) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walk(full, out);
        } else if (
            entry.isFile() &&
            SCANNABLE_EXT_RE.test(entry.name) &&
            !TEST_FILE_RE.test(entry.name)
        ) {
            out.push(full);
        }
    }
    return out;
}

function collectFiles() {
    const files = [];
    for (const dir of SCAN_DIRS) {
        const abs = path.join(ROOT, dir);
        if (fs.existsSync(abs)) walk(abs, files);
    }
    return files;
}

// ---------------------------------------------------------------------------
// 2. Recorte de comentarios (preserva saltos de linea para no desalinear el
//    numero de linea reportado)
// ---------------------------------------------------------------------------

function stripComments(src) {
    let out = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
    // Comentario de linea `//...`, solo cuando NO va precedido de `:` (evita
    // recortar `https://...` dentro de una cadena/URL).
    out = out.replace(/(^|[^:/])\/\/[^\n]*/g, (_m, p1) => p1);
    return out;
}

// ---------------------------------------------------------------------------
// 3. Familias (analisis linea a linea sobre el contenido YA sin comentarios)
// ---------------------------------------------------------------------------

/**
 * Las tres llamadas que mueven la pagina de forma programatica. Usadas por la
 * familia `focus-sin-preventscroll`; el porque de que sean estas TRES y no
 * cuatro esta en el comentario de esa familia.
 */
const DESPLAZAMIENTO_PROGRAMATICO_RE =
    /\b(?:scrollTo|scrollIntoView|scrollBy)\s*\(/;

/**
 * Memoizado por IDENTIDAD del array de lineas, y no por ruta de fichero: el
 * array lo crea `scanFile` una vez por fichero y lo pasa tal cual a cada
 * llamada de `test`, asi que un `WeakMap` sobre el propio array da la respuesta
 * en O(1) para las 2.500 lineas de un fichero grande sin releer nada y sin
 * cachear entre corridas distintas. Sin esto, la familia haria un barrido
 * completo del fichero por cada linea que contenga `.focus(`.
 */
const DESPLAZA_POR_FICHERO = new WeakMap();

function ficheroDesplaza(lines) {
    const cacheado = DESPLAZA_POR_FICHERO.get(lines);
    if (cacheado !== undefined) return cacheado;
    const desplaza = lines.some((l) => DESPLAZAMIENTO_PROGRAMATICO_RE.test(l));
    DESPLAZA_POR_FICHERO.set(lines, desplaza);
    return desplaza;
}

const FAMILIES = [
    {
        id: "transition-all",
        label: "transition: all",
        test(line) {
            const m = /\btransition(-property)?\s*:\s*all\b/i.exec(line);
            return m ? m[0] : null;
        },
    },
    {
        id: "easing-keyword",
        label: "curva por palabra clave (ease / ease-in / ease-in-out / ease-out) fuera de src/theme/tokens/motion.ts",
        // SUSTITUYE a la familia `ease-in-bare` (retirada en la critica
        // externa #9, 2026-08-17), que solo cazaba `ease-in` SUELTO -- la
        // variante que casi nadie escribe. La medicion del evaluador: 23
        // reglas del CSS servido llevaban una curva por palabra clave fuera
        // de token, y NINGUNA de ellas era `ease-in` a secas, asi que el
        // detector daba verde sobre las 23. Cuatro venian de UI ordinaria
        // (Contact.tsx x2, Footer.tsx, Story.tsx), migradas al token en esa
        // misma ola; el resto es arte/escenas, sancionado abajo.
        //
        // Esta familia es un SUPERCONJUNTO ESTRICTO de la anterior (`ease-in`
        // sigue cazado, ahora junto a las otras tres formas), asi que
        // retirarla no baja la cobertura ni un caso: la sube de una forma a
        // cuatro. Se sustituye en vez de anadirse al lado para que un
        // `ease-in` suelto no dispare DOS hallazgos por el mismo motivo -- el
        // doble disparo de `overshoot`+`easing-literal` es deliberado porque
        // ahi cada familia mide una propiedad DISTINTA (rebota / no nace del
        // token); aqui las dos medirian exactamente lo mismo.
        //
        // Alcance por fichero, igual que `easing-literal`: en el fichero del
        // token una palabra clave seria la DEFINICION del token, no una copia
        // suelta.
        appliesTo: (file) => file !== MOTION_TOKENS_FILE,
        // ALTERNACION ORDENADA DE MAS LARGA A MAS CORTA, y no es cosmetico:
        // con `ease` primero, `ease-in-out` se reportaria como `ease` y dos
        // apariciones distintas colapsarian en el mismo snippet de allowlist.
        //
        // Los dos `\b` son el candado contra la subcadena, el falso positivo
        // que mas facil se cuela aqui. Verificado sobre el corpus real:
        //  - `easing`, `motion.easing.standard`, `REVEAL.easing` NO coinciden
        //    (tras `ease` viene `i`, un caracter de palabra: no hay frontera).
        //  - `EASE_ENTRANCE` NO coincidia (tras `EASE` viene `_`, que para
        //    una regex TAMBIEN es caracter de palabra). Esa constante se
        //    retiro en la critica externa #14 -- se conserva el ejemplo
        //    porque el candado de frontera que ilustra sigue vigente para
        //    cualquier `EASE_*` futuro.
        //  - `decrease`, `release`, `increase`, `please` NO coinciden (antes
        //    de `ease` viene una letra: tampoco hay frontera por delante).
        //  - `linear` queda FUERA de esta familia a proposito: es tambien una
        //    palabra clave de curva, pero `\blinear\b` cazaria cada
        //    `linear-gradient(` del repo (decenas) y ademas los giros
        //    constantes que la usan legitimamente (`raysSpin`, `Wormhole`)
        //    -- precision sobre cobertura, el mismo criterio con el que este
        //    fichero descarto la familia "ghost-card en reposo".
        //
        // Sin exigir `transition`/`animation` en la MISMA linea, y tambien a
        // proposito: el motor es linea a linea, y en `eye.parts.tsx` la curva
        // vive sola en su renglon dentro de una lista multilinea de
        // `animation-timing-function` -- pedir contexto la dejaria escapar.
        test(line) {
            const m = /\b(?:ease-in-out|ease-in|ease-out|ease)\b/i.exec(line);
            return m ? m[0] : null;
        },
    },
    {
        id: "repeating-gradient",
        label: "repeating-*-gradient decorativo",
        test(line) {
            const m = /repeating-(?:linear|radial|conic)-gradient\s*\(/i.exec(
                line,
            );
            return m ? m[0] : null;
        },
    },
    {
        id: "important",
        label: "!important",
        test(line) {
            return line.includes("!important") ? "!important" : null;
        },
    },
    {
        id: "gradient-text",
        label: "texto con degradado recortado (background-clip: text)",
        test(line) {
            if (/background-clip\s*:\s*text\b/i.test(line))
                return "background-clip: text";
            if (/\bgradientTextClip\b/.test(line)) return "gradientTextClip";
            return null;
        },
    },
    {
        id: "side-stripe",
        label: "franja lateral decorativa (border-left/right >=2px solid)",
        test(line) {
            const m =
                /border-(?:left|right|inline-start|inline-end)(?:-width)?\s*:\s*(\d+(?:\.\d+)?)px\s+solid/i.exec(
                    line,
                );
            if (!m) return null;
            return parseFloat(m[1]) >= 2 ? m[0].trim() : null;
        },
    },
    {
        id: "overshoot",
        label: "cubic-bezier con rebote (y fuera de [-0.1, 1.1])",
        // Solo el REBOTE. La procedencia (dentro o fuera del token) la vigila
        // `easing-literal`, justo debajo: hasta la critica externa #8 esta
        // familia era la unica de curvas y su mensaje prometia las dos cosas
        // -- ver la nota "Punto ciego cerrado" de la cabecera.
        test(line) {
            const re =
                /cubic-bezier\(\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,\s*([\d.-]+)\s*\)/gi;
            let m;
            while ((m = re.exec(line)) !== null) {
                const y1 = parseFloat(m[2]);
                const y2 = parseFloat(m[4]);
                if (y1 < -0.1 || y1 > 1.1 || y2 < -0.1 || y2 > 1.1) return m[0];
            }
            return null;
        },
    },
    {
        id: "easing-literal",
        label: "curva cubic-bezier escrita fuera de src/theme/tokens/motion.ts",
        // `appliesTo` (unica familia que lo usa hoy): el motor la salta
        // entera en el fichero del token, donde el literal ES la definicion.
        // En cualquier otro fichero, un `cubic-bezier(...)` es una curva que
        // no nace del sistema -- monotona o no, que es justo lo que
        // `overshoot` no podia ver.
        appliesTo: (file) => file !== MOTION_TOKENS_FILE,
        test(line) {
            const m =
                /cubic-bezier\(\s*[\d.-]+\s*,\s*[\d.-]+\s*,\s*[\d.-]+\s*,\s*[\d.-]+\s*\)/i.exec(
                    line,
                );
            return m ? m[0] : null;
        },
    },
    {
        id: "duration-literal",
        label: "duracion escrita como literal de tiempo (Nms / Ns) fuera de src/theme/tokens/motion.ts",
        // Familia hermana de `easing-literal`, y por el mismo motivo: la regla
        // 48 pide que toda transition/animation nueva saque su DURACION Y su
        // CURVA del sistema, pero hasta la critica externa #13 (2026-08-18) el
        // detector no miraba ni un solo `ms`. Medicion del evaluador sobre
        // codigo real (comentarios recortados, tests excluidos): 22 duraciones
        // distintas, 15 fuera de la escala de siete pasos de motion.duration.
        //
        // Censo propio antes de escribir el allowlist (mismo motor que este
        // fichero: strip de comentarios + linea a linea sobre src/ y app/):
        // 55 literales de tiempo en 48 lineas fuera de tokens/motion.ts, de
        // los cuales 35 caen fuera de la escala {0, 100, 200, 320, 480, 700,
        // 2100} ms. El censo propio confirma los 14 valores en `ms` que
        // reporto el evaluador (140, 160, 850, 860, 900, 1100, 1150, 1200,
        // 1300, 1600, 1680, 2000, 3200 y el 0.001 del reset de reduce) y anade
        // OCHO que su recuento no vio porque solo miraba el sufijo `ms`: las
        // duraciones escritas en SEGUNDOS (3.4s, 6s, 7s, 9s, 18s, 24s, 34s,
        // 70s), todas en el arte del ojo. Por eso esta familia acepta los dos
        // sufijos: una duracion no deja de estar fuera del sistema por
        // escribirse en otra unidad.
        //
        // POR PROCEDENCIA, NO POR VALOR -- igual que `easing-literal` y por el
        // mismo argumento: un `200ms` escrito a mano coincide HOY con
        // motion.duration.base y deja de coincidir el dia que alguien retoque
        // el token, sin que nada avise (task/lessons.md, 2026-08-12: un
        // literal que resuelve al mismo valor que el token es indistinguible
        // en el CSS renderizado; solo un candado de FUENTE los separa). La
        // familia que mide VALOR seria "fuera de escala", el papel que
        // `overshoot` juega frente a `easing-literal`; aqui no hace falta
        // porque el conjunto sancionado ya deja escrito, uno a uno, que cada
        // excepcion es arte con tiempos propios.
        //
        // Alcance por fichero: en tokens/motion.ts el literal ES la definicion
        // de la escala, no una copia suelta -- mismo `appliesTo` que las dos
        // familias de curvas.
        appliesTo: (file) => file !== MOTION_TOKENS_FILE,
        // El digito es OBLIGATORIO justo antes del sufijo, y ese detalle es el
        // que exime a todo el vocabulario interpolado del repo:
        // `${AMBIENT.breathMs}ms` y `${SECTION_BEAM_PULSE_MS}ms` llevan `}`
        // delante de `ms`, no un digito, asi que NO coinciden -- que es
        // exactamente lo que se quiere, porque ahi la duracion sale de una
        // constante con nombre. Verificado sobre el corpus real:
        //  - `(?<![\w.$])` evita la subcadena: `x2s`, `v1s` no coinciden, y en
        //    `0.5s` no se caza el `5s` (el punto decimal es lookbehind).
        //  - `(?![\w-])` cierra por la derecha: `100px` nunca llega a probar
        //    el sufijo, y un `3s-algo` queda fuera.
        //  - No se exige `transition`/`animation` en la misma linea, mismo
        //    motivo que en `easing-keyword`: el motor es linea a linea y en
        //    Wormhole.tsx/Sol.tsx la duracion vive sola en su renglon dentro
        //    de una shorthand multilinea.
        //
        // EL CERO SE EXIME, con el mismo criterio y el mismo precedente que
        // `radius-literal` ("excluyendo 0, que nunca es deriva de escala"):
        // `0ms`/`0s` no es una duracion inventada fuera del sistema, es la
        // AUSENCIA de duracion, y no puede desincronizarse de ningun token
        // porque no hay ningun valor que pueda derivar. Censo de los 12 casos
        // que exime hoy: siete `transition-delay: 0ms` dentro de bloques
        // `@media (prefers-reduced-motion: reduce)` que ya declaran
        // `transition: none` (Story x7, Features, Journey), el `0ms` de
        // retardo de la shorthand de `ringGlowStep` (Wormhole) y dos
        // `animation-delay: 0s` de la lista multilinea del ojo. Ninguno es un
        // tiempo que alguien haya elegido. `0.001ms` NO entra por aqui (no es
        // cero) y se sanciona explicitamente: es el reset de reduce, donde el
        // valor esta elegido a proposito para ser efectivamente nulo sin
        // llegar a serlo.
        //
        // Se recorren TODAS las coincidencias de la linea (como `overshoot`) y
        // no solo la primera: con `test()` devolviendo en el primer match, una
        // linea que empieza por un cero eximido (`transition: opacity 0ms,
        // transform 850ms`) escondería el literal real que viene detrás.
        test(line) {
            const re = /(?<![\w.$])(\d+(?:\.\d+)?)(?:ms|s)(?![\w-])/gi;
            let m;
            while ((m = re.exec(line)) !== null) {
                if (parseFloat(m[1]) !== 0) return m[0];
            }
            return null;
        },
    },
    {
        id: "duration-const",
        label: "duracion declarada como constante numerica (*Ms / *_MS) que no deriva de motion.durationMs",
        // El AGUJERO que esta familia cierra (critica externa #14,
        // 2026-09-02). `duration-literal`, justo arriba, promete en su propio
        // docblock sancionar "POR PROCEDENCIA, NO POR VALOR" -- pero su regex
        // exige el sufijo `ms`/`s` PEGADO al digito, asi que solo ve la
        // duracion cuando ya esta escrita como tiempo CSS. En TypeScript, una
        // duracion casi nunca se escribe asi: se declara como numero con
        // nombre (`durationMs: 480`, `const HERO_FADE_MS = 420`) y se
        // interpola despues (`${REVEAL.durationMs}ms`), donde el caracter que
        // precede a `ms` es `}` y la familia hermana ya no coincide. Medicion
        // del evaluador sobre `src/motion/vocabulary.ts`: `durationMs: 480`,
        // `railDurationMs: 200`, `openMs: 180` y `closeMs: 120` gobernaban
        // transiciones reales de la interfaz y pasaban el gate en verde por
        // construccion -- ninguna de las once familias podia verlas. Cualquier
        // duracion que pase por una constante con nombre estaba exenta.
        //
        // Censo propio antes de escribir el allowlist (mismo motor: strip de
        // comentarios + linea a linea sobre src/ y app/, tests excluidos): 76
        // declaraciones en 14 ficheros. DOS se arreglaron en esta misma ola en
        // vez de sancionarse (`vocabulary.ts`: los seis campos de tiempo de
        // REVEAL/DECK/OVERLAY/PRESS pasan a leer `motion.durationMs.*`); el
        // resto se sanciona una a una, abajo, con su porque.
        //
        // POR PROCEDENCIA, NO POR VALOR, igual que sus tres familias hermanas:
        // `HERO_COPY_OUT_MS = 100` coincide HOY con motion.duration.fast y
        // deja de coincidir el dia que alguien retoque el token, sin que nada
        // avise (task/lessons.md, 2026-08-12).
        //
        // QUE NOMBRE CUENTA COMO DURACION, y por que este criterio y no otro:
        // el identificador tiene que terminar en `Ms` precedido de minuscula
        // (`durationMs`, `delayMs`, `railDurationMs`) o en `_MS`
        // (`HERO_FADE_MS`, `STEP_STAGGER_MS`). Es el idioma REAL del repo --
        // verificado sobre el corpus: las 76 declaraciones de tiempo con
        // nombre lo siguen, sin una sola excepcion -- y el candado de
        // mayusculas evita el falso positivo obvio (`PARAMS`, `FORMS`,
        // `ITEMS` terminan en `MS` pero con mayuscula delante y sin
        // subrayado, asi que no coinciden). Un nombre `MS` a secas no
        // coincide: no hay ninguno en el repo y aceptarlo abriria la puerta a
        // cualquier sigla.
        //
        // QUE FORMA DE VALOR CUENTA: un DIGITO justo despues de `:`/`=`, con
        // un `[` opcional en medio para la forma "tabla de retardos"
        // (`const STORY_CARD_REVEAL_DELAYS_MS = [200, 260, 320, 380]`). Eso
        // exime exactamente lo que se quiere eximir -- una constante que ya
        // deriva del sistema (`railDurationMs: motion.durationMs.base`,
        // `const ORBIT_SLOW_MS = AMBIENT.orbitMs * 2`) empieza por letra, no
        // por digito, y no coincide. Y no solapa con `duration-literal`: un
        // `const MORPH_MS = "1100ms"` empieza por comilla aqui (no coincide) y
        // ya lo caza la familia hermana por su sufijo CSS -- una linea, una
        // familia, un hallazgo.
        //
        // LIMITE DECLARADO, YA CUBIERTO POR OTRA FAMILIA (critica externa
        // #16, 2026-09-03): la tabla de retardos MULTILINEA (`export const
        // FEATURES_LIGHT_REVEAL_DELAYS_MS = [` con los numeros en los
        // renglones siguientes) NO dispara AQUI -- el motor es linea a linea
        // y en esas lineas no hay nombre al que atribuir el numero -- pero
        // desde esa revision la familia `delay-const` la ve, mirando hacia
        // adelante desde el renglon de la declaracion hasta el `]`. Este
        // parrafo se conserva, en vez de borrarse, porque el limite de ESTA
        // familia sigue siendo real: quien anada aqui una forma nueva tiene
        // que saber que el hueco existe y quien lo cubre.
        //
        // EL CERO SE EXIME, con el mismo criterio y el mismo precedente que
        // `duration-literal` y `radius-literal`: un `const
        // STORY_REVEAL_DELAY_EYEBROW_MS = 0` no es un tiempo elegido fuera del
        // sistema, es la ausencia de retardo, y no puede desincronizarse de
        // ningun token porque no hay valor que derivar.
        //
        // Alcance por fichero: mismo `appliesTo` que las tres familias
        // hermanas. Hoy no cambia ningun resultado (en tokens/motion.ts la
        // escala numerica se declara como claves de un objeto, `base: 200`,
        // que no terminan en `Ms`), pero deja escrito que si esa escala se
        // renombrara algun dia a la forma `*_MS`, seguiria siendo la
        // definicion y no una copia suelta.
        appliesTo: (file) => file !== MOTION_TOKENS_FILE,
        test(line) {
            const re =
                /\b([A-Za-z_$][\w$]*(?:[a-z]Ms|_MS))\s*[:=]\s*\[?\s*(-?\d[\d_]*(?:\.\d+)?)(?![\w.])/g;
            let m;
            while ((m = re.exec(line)) !== null) {
                if (parseFloat(m[2].replace(/_/g, "")) !== 0)
                    return `${m[1]} = ${m[2]}`;
            }
            return null;
        },
    },
    {
        id: "delay-const",
        label: "retardo declarado fuera de src/theme/tokens/motion.ts (tabla multilinea de tiempos, o campo/constante `delay` con valor numerico)",
        // SEXTO PUNTO CIEGO CERRADO (critica externa #16, 2026-09-03). El
        // token tenia escala para las DURACIONES y para las CURVAS, y el
        // detector cuatro familias vigilando esas dos cosas -- pero NINGUNA
        // escala y NINGUNA familia para el tercer numero de cualquier
        // coreografia: el RETARDO. Medicion del evaluador de Craft: 22 de 26
        // retardos eran valores sueltos entre 80 y 1800 ms sin escala comun.
        // `motion.staggerMs` (tres peldanos: tight 60, base 80, loose 110) es
        // la escala; esta familia es su candado.
        //
        // POR QUE UNA FAMILIA APARTE Y NO ENSANCHAR `duration-const`, que es
        // lo que el precedente de `easing-keyword` (sustituyo a
        // `ease-in-bare` en vez de anadirse al lado) haria pensar: porque las
        // dos NO piden lo mismo al que las lee. La guia de `duration-const`
        // manda a `motion.durationMs`; la de esta, a `motion.staggerMs`. Un
        // retardo migrado a la escala de duraciones seguiria estando fuera
        // del sistema, asi que un solo mensaje para las dos seria un mensaje
        // equivocado la mitad de las veces. Los dos criterios de nombre son
        // MUTUAMENTE EXCLUYENTES por construccion (ver forma B), asi que
        // ninguna linea dispara las dos familias por el mismo motivo.
        //
        // LO QUE ESTA FAMILIA NO REPITE, dicho aqui porque su nombre podria
        // prometerlo: un `transition-delay: 850ms` / `animation-delay: 0.3s`
        // escrito como literal de tiempo YA lo caza `duration-literal` (su
        // regex no exige que la propiedad sea `transition-duration`: ve
        // cualquier `Nms`/`Ns` de la linea, retardos incluidos). Verificado
        // sobre el corpus real con el mismo motor: CERO
        // `transition-delay`/`animation-delay` con literal no nulo escapan
        // hoy a esa familia. Anadir aqui esa forma solo produciria dos
        // hallazgos por el mismo motivo sobre la misma linea.
        //
        // FORMA A -- la tabla multilinea, el hueco que `duration-const`
        // DECLARA en su propio comentario y no cubre: `export const
        // FEATURES_LIGHT_REVEAL_DELAYS_MS = [` con los numeros en los
        // renglones siguientes. `duration-const` exige el digito en la MISMA
        // linea que el nombre, asi que ahi se queda ciega. Se cierra dandole
        // a esta familia la unica capacidad que le falta al motor: MIRAR
        // HACIA ADELANTE desde el renglon de la declaracion hasta el `]`, y
        // disparar solo si alguno de esos renglones es un numero SUELTO (la
        // linea entera es un literal, con coma opcional). Esa precision es lo
        // que separa una tabla de literales de una tabla que ya lee el token:
        // `PASO.base + 2 * PASO.tight,` lleva digitos, pero no es un numero
        // suelto, y no dispara. Se reporta sobre la linea de la DECLARACION,
        // que es donde vive el nombre y donde un ancla del allowlist tiene
        // sentido.
        //
        // FORMA B -- el retardo que llega al CSS por un campo llamado
        // `delay`: `Sol.constants.ts` declara `{ top: 72, left: 10, delay:
        // -1.1 }` y lo interpola despues como `${s.delay}s`. Ninguna de las
        // catorce familias anteriores podia verlo: `duration-literal` no,
        // porque el caracter antes de `s` es `}`; `duration-const` tampoco,
        // porque el nombre no termina en `Ms`/`_MS`. El criterio de nombre es
        // "el identificador contiene delay" (sin distinguir mayusculas, para
        // cubrir `delay`, `starDelay` y `_DELAY`) MENOS los que ya cumplen el
        // criterio de `duration-const` -- por eso `delayMs: 1200`
        // (footer.layers.ts) sigue siendo suyo y no dispara aqui.
        //
        // EL CERO SE EXIME en las dos formas, con el mismo criterio y el
        // mismo precedente que `duration-literal`/`duration-const`/
        // `radius-literal`: la ausencia de retardo no es un retardo elegido.
        //
        // Alcance por fichero: mismo `appliesTo` que las cuatro familias de
        // movimiento -- en tokens/motion.ts los peldanos SON la definicion de
        // la escala, no una copia suelta.
        appliesTo: (file) => file !== MOTION_TOKENS_FILE,
        test(line, ctx) {
            // -- Forma A: apertura de tabla multilinea de tiempos.
            const tabla =
                /\b([A-Za-z_$][\w$]*(?:[a-z]Ms|_MS))\s*=\s*\[\s*$/.exec(line);
            if (tabla && ctx) {
                const SUELTO = /^\s*(-?\d[\d_]*(?:\.\d+)?)\s*,?\s*$/;
                for (let j = ctx.index + 1; j < ctx.lines.length; j += 1) {
                    const siguiente = ctx.lines[j];
                    const m = SUELTO.exec(siguiente);
                    if (m && parseFloat(m[1].replace(/_/g, "")) !== 0) {
                        return `${tabla[1]} = [ ... ${m[1]} ... ]`;
                    }
                    if (/\]/.test(siguiente)) break;
                }
            }

            // -- Forma B: campo/constante `delay` con valor numerico.
            const re =
                /\b([A-Za-z_$][\w$]*)\s*[:=]\s*\[?\s*(-?\d[\d_]*(?:\.\d+)?)(?![\w.])/g;
            let m;
            while ((m = re.exec(line)) !== null) {
                const nombre = m[1];
                if (!/delay/i.test(nombre)) continue;
                // Ya es de `duration-const`: una familia, un hallazgo.
                if (/(?:[a-z]Ms|_MS)$/.test(nombre)) continue;
                if (parseFloat(m[2].replace(/_/g, "")) !== 0)
                    return `${nombre} = ${m[2]}`;
            }
            return null;
        },
    },
    {
        id: "radius-literal",
        label: "border-radius literal (px/rem/em/%) fuera de src/theme/tokens/radius.ts",
        // PUNTO CIEGO DE LOS PORCENTAJES, CERRADO (critica externa #18,
        // 2026-09-04). Esta familia nacio con la Task 24 y era la unica del
        // fichero SIN un solo comentario que dijera que no ve -- las otras
        // cuatro con limite conocido (`repeating-gradient`, `duration-const`,
        // `font-size-literal`, `z-index-literal`) lo llevan escrito, y por eso
        // se leian como limites y no como cobertura. El de esta no estaba
        // declarado en ninguna parte: la alternacion de unidades era
        // `px|rem|em`, asi que un `border-radius: 50%` era invisible PARA
        // SIEMPRE y nadie podia saberlo sin leer la regex.
        //
        // Medicion propia antes de tocar nada (mismo motor: strip de
        // comentarios + linea a linea sobre `src/` y `app/`, tests excluidos):
        // 68 declaraciones de `border-radius` en el repo, de las que SIETE
        // llevan porcentaje y ninguna disparaba -- `Footer.tsx` (ScStar, el
        // circulo de una estrella decorativa) y las seis formas organicas de
        // ocho valores del morfeo de la corona de `Sol.tsx`. Las siete pasaban
        // el gate en verde por construccion mientras el resto del repo
        // resolvia sus circulos con `radius.full`.
        //
        // El `%` va en su propia rama de la alternacion y NO lleva `\b`
        // detras, y no es cosmetico: `%` no es caracter de palabra, asi que
        // `%\b` exigiria una letra o digito justo despues y no casaria ni con
        // `50%;` ni con `46% 54%` -- el candado de frontera que las otras tres
        // unidades SI necesitan (para que `100px` no llegue nunca a probar
        // `rem`) aqui lo daria por bueno todo menos el caso real.
        //
        // EL CERO SE SIGUE EXIMIENDO, en las cuatro unidades y por el mismo
        // motivo de siempre: `border-radius: 0` es la ausencia de radio, no un
        // radio elegido, y no puede desincronizarse de ningun peldano. Es el
        // precedente que despues citaron `duration-literal`, `duration-const`
        // y `delay-const`.
        //
        // LO QUE ESTA FAMILIA SIGUE SIN VER, declarado ahora en vez de dejar
        // que el silencio lo tape:
        //  - La forma camelCase de un objeto de estilo JS (`borderRadius:
        //    "8px"`, `app/opengraph-image.tsx`): la regex pide el nombre CSS
        //    con guion. Hoy hay exactamente una en el repo, y ademas es de las
        //    que pueden desincronizarse en silencio (8px es `radius.md` byte a
        //    byte). Se deja anotado y no sancionado: cerrarlo pide tocar un
        //    fichero de otro dominio.
        //  - El `calc()` MULTILINEA (`Features.tsx`, ScCardSurface): abre en
        //    un renglon y reparte sus operandos en los siguientes, sin
        //    `border-radius` en la linea del literal. Mismo limite de motor
        //    que ya llevan escrito los `clamp()` multilinea de
        //    `font-size-literal`.
        //  - `inherit` no dispara (no lleva unidad): heredar no es elegir,
        //    mismo criterio que el `1em` de `font-size-literal`.
        test(line) {
            const m =
                /border-radius\s*:\s*(\d+(?:\.\d+)?)(?:(?:px|rem|em)\b|%)/i.exec(
                    line,
                );
            if (!m) return null;
            return parseFloat(m[1]) === 0 ? null : m[0];
        },
    },
    {
        id: "spacing-literal",
        label: "espaciado literal (padding/margin/gap en px/rem/em; no mira las unidades del lienzo, --s y --u) fuera de src/theme/tokens/",
        // OCTAVO PUNTO CIEGO CERRADO (critica externa #18, 2026-09-04), y el
        // unico que no era un hueco de cobertura sino una PROMESA INCUMPLIDA:
        // la cabecera de este fichero decia hacer cumplir la regla 17 de
        // RULES.md -- "Cero colores, espaciados o radios literales fuera de
        // `src/theme/tokens/`" -- con dos de las tres magnitudes implementadas
        // (`color-literal` desde la #17, `radius-literal` desde la Task 24) y
        // la del medio a cero. Comprobado por dos evaluadores independientes
        // por caminos distintos, y reproducible en una linea:
        // `grep -c "spacing-literal"` sobre este fichero devolvia 0.
        //
        // CENSO PROPIO antes de escribir una sola entrada del allowlist (mismo
        // motor que este fichero: strip de comentarios + linea a linea sobre
        // `src/` y `app/`, tests excluidos): DIEZ lineas con un literal no
        // nulo de espaciado. Cuatro sin `clamp()` -- el `--nav-gap: 0.5rem` de
        // `GlobalStyles.tsx` que el evaluador nombro (es `space[2]` exacto),
        // el `padding: 0 0.25em` del callout legal, el `margin: -1px` de
        // `VisuallyHidden` y el `padding: "80px"` del lienzo Open Graph -- y
        // SEIS con `clamp()`, cinco de ellas con el suelo igual a un peldano
        // vivo de la escala (`1rem` = space[4], `0.75rem` = space[3], `0.5rem`
        // = space[2]) y dos de esas cinco escritas BYTE A BYTE en dos ficheros
        // que no se conocen (`Contact.tsx` y `Features.tsx`, la misma
        // `padding-block: clamp(1rem, 3.5dvh, ...space[8])`). El corpus
        // completo esta abajo, entrada por entrada.
        //
        // POR QUE `clamp()` NO SE EXIME AQUI, al reves que en
        // `font-size-literal`: alli el argumento es que un tramo FLUIDO de
        // tipografia no es un peldano de la escala -- el tamano cambia con el
        // viewport y ningun paso de `type.scale` lo describe. Un espaciado en
        // `clamp()` es otra cosa: sus DOS extremos son medidas fijas, y en
        // este repo el tope ya se escribe con el token
        // (`...theme.data.space[8]`) mientras el suelo se escribia a mano.
        // Eximir `clamp()` habria dejado fuera del gate exactamente el caso
        // que el evaluador midio, y ademas el mas facil de desincronizar: un
        // suelo que HOY vale `space[3]` deja de valerlo el dia que alguien
        // retoque la escala, y el CSS renderizado no distingue los dos casos
        // (`task/lessons.md`, 2026-08-12). Verificado sobre el corpus: no
        // caza ni un `clamp()` cuyos dos extremos ya salgan del token.
        //
        // POR PROCEDENCIA, NO POR VALOR, igual que sus cinco familias
        // hermanas. No se comprueba si el literal coincide con un peldano
        // (aunque el censo diga que cinco de los diez coinciden): lo que
        // sanciona es que el numero no nazca de `tokens/space.ts`.
        //
        // QUE PROPIEDADES CUENTAN, y por que estas tres y no mas: `padding`,
        // `margin` y `gap` con TODAS sus variantes de guion
        // (`padding-block`, `margin-inline-start`, `row-gap`, `column-gap`,
        // `scroll-padding`...) mas la forma camelCase de un objeto de estilo
        // JS (`marginRight`), que existe en un solo fichero del repo
        // (`app/opengraph-image.tsx`) y habria quedado fuera por accidente.
        // Son las tres propiedades que consumen la escala `space` -- censo del
        // docblock de `space[10]`, tercera revision: los once peldanos se leen
        // desde `gap`, `padding` y `margin` y de ningun otro sitio.
        //
        // LO QUE ESTA FAMILIA NO VE, declarado en vez de dejar que su nombre
        // lo tape:
        //  - Las UNIDADES DEL LIENZO (`padding-top: calc(55 * var(--s))`): son
        //    coordenadas del diseno a 1440, propias de cada escena, como las de
        //    sus laminas. No hay peldano al que migrarlas.
        //  - Las medidas de LAYOUT que no son espaciado: `width`, `height`,
        //    `top`/`left`/`inset`, `min-height`. Un `--nav-height: 3.5rem`
        //    (`GlobalStyles.tsx`, la linea de al lado del hallazgo que motivo
        //    esta familia) NO dispara, y es deliberado: la escala `space`
        //    gobierna huecos entre cosas, no el tamano de las cosas.
        //  - Los PORCENTAJES y las unidades de viewport (`padding: 0 5%`,
        //    `gap: 2vw`): un porcentaje de espaciado se mide contra el ancho
        //    del contenedor, no contra la escala, asi que no hay peldano al
        //    que migrarlo. Es la decision CONTRARIA a la que toma
        //    `radius-literal` justo arriba con el `%`, y por eso se escribe:
        //    alli el porcentaje es una forma alternativa de decir "circulo",
        //    aqui es una magnitud de otra naturaleza.
        //  - La escala reescrita en otra unidad (`padding: 16px` donde
        //    `space[4]` es `1rem`): la familia SI la caza, pero no dira que
        //    equivale a un peldano -- eso lo mide la guia, no el motor.
        appliesTo: (file) => !file.startsWith(TOKENS_DIR),
        test(line) {
            if (!/\b(?:padding|margin|gap)(?:[A-Z][A-Za-z]*)?\b/.test(line))
                return null;
            const re = /(\d+(?:\.\d+)?)(rem|px|em)\b/gi;
            let m;
            // Se recorren TODAS las coincidencias, como en `duration-literal`
            // y por el mismo motivo: una shorthand que empieza por el cero
            // eximido (`padding: 0 0.25em`) escondería el literal real que
            // viene detras si se devolviera en el primer match.
            while ((m = re.exec(line)) !== null) {
                if (parseFloat(m[1]) !== 0) return m[0];
            }
            return null;
        },
    },
    {
        id: "font-size-literal",
        label: "font-size literal (rem/px/em) fuera de src/theme/tokens/",
        // QUINTO PUNTO CIEGO CERRADO (critica externa #15, 2026-09-02).
        // Hasta esta revision el detector vigilaba movimiento (cuatro
        // familias), radios, franjas, degradados de texto y dos patrones de
        // composicion -- y NI UNA sola propiedad de TIPOGRAFIA, que es el
        // sistema que este repo mas cita en sus docblocks. Medicion del
        // evaluador de Craft: 10 `font-size` literales en UI ordinaria, de los
        // que TRES duplicaban un peldano vivo de `type.scale` y uno estaba
        // escrito byte a byte en dos ficheros que no se conocen (el 1.15rem
        // del rotulo de marca, en `Navbar.tsx` y en `LegalHeader.tsx`). Los
        // cuatro pasaban el gate en verde por construccion.
        //
        // POR PROCEDENCIA, NO POR VALOR, igual que las cuatro familias de
        // movimiento y por el mismo argumento: el `0.875rem` que
        // `LanguageSelector.tsx` escribia a mano resolvia EXACTAMENTE a
        // `type.scale.bodySm.size`, asi que el CSS renderizado no distinguia
        // los dos casos -- solo la fuente los separa (`task/lessons.md`,
        // 2026-08-12). Un candado de valor renderizado no puede cerrar esto;
        // esta familia si.
        //
        // QUE SE EXIME, y por que cada cosa:
        //  - `clamp()`, `calc()`, `max()` y `min()` NO se eximen desde la
        //    critica #27: trece tamanos escritos a mano pasaban envueltos en
        //    una funcion. Se miran los literales de dentro y las unidades del
        //    lienzo (`216 * var(--s)`); la letra de la portada vive en
        //    `type.canvas`. Repartidos en varias lineas siguen invisibles.
        //  - `var(...)` a secas: el tamano sale de otro sitio.
        //  - `inherit`: hereda, no elige.
        //  - `1em` EXACTAMENTE: es "el tamano del contexto", la AUSENCIA de
        //    decision de tamano -- mismo criterio y mismo precedente que el
        //    cero de `radius-literal`/`duration-literal`. Exime hoy dos casos,
        //    los dos deliberados y documentados: `ScBrandName`
        //    (`BrandName.tsx`), que hereda el peldano del enlace que lo
        //    contiene, y el reset de `GlobalStyles.tsx`. Un `2em` o un `0.9em`
        //    SI disparan: eso ya es elegir.
        //  - Los porcentajes (`font-size: 100%` del reset) no llevan ninguna
        //    de las tres unidades y no llegan a probarse.
        //
        // Se exige `font-size` en la MISMA linea, al reves que `easing-keyword`
        // y `duration-literal`: aqui el nombre de la propiedad es lo unico que
        // distingue un `0.2em` de tamano de un `0.2em` de
        // `text-underline-offset` o de `letter-spacing`, que son legitimos y
        // abundantes. La shorthand `font:` de una linea entra desde la #26;
        // repartida en varias lineas sigue siendo invisible.
        appliesTo: (file) => !file.startsWith(TOKENS_DIR),
        test(line) {
            // En la shorthand `font:` cuenta el tamano, no el interlineado que
            // va tras la barra (ese es de `line-metrics-literal`).
            if (/^\s*font:/i.test(line)) line = line.split(" / ")[0];
            else if (!/font-size/i.test(line)) return null;
            const canvas = line.match(/[\d.]+ \* var\(--[su]\)/);
            if (canvas) return canvas[0];
            const re = /(\d+(?:\.\d+)?)(rem|px|em)\b/gi;
            let m;
            while ((m = re.exec(line)) !== null) {
                const esUnEm =
                    parseFloat(m[1]) === 1 && m[2].toLowerCase() === "em";
                if (!esUnEm) return m[0];
            }
            return null;
        },
    },
    {
        id: "line-metrics-literal",
        label: "line-height o letter-spacing literal fuera de src/theme/tokens/",
        // Critica externa #26: el detector vigilaba el tamano de letra pero no
        // su interlineado ni su tracking. El `0` se exime: es no decidir.
        appliesTo: (file) => !file.startsWith(TOKENS_DIR),
        test(line) {
            const m =
                /^\s*(?:line-height|letter-spacing):\s*(-?\d*\.?\d+)(?:em|rem|px)?;/i.exec(
                    line,
                ) ??
                // El interlineado de la shorthand: `font: 800 X / 1.02 familia`.
                /^\s*font:.* \/ (\d*\.?\d+)[a-z%]* (?=\S)/i.exec(line);
            return m && parseFloat(m[1]) !== 0 ? m[0].trim() : null;
        },
    },
    {
        id: "z-index-literal",
        label: "z-index entero literal fuera de src/theme/tokens/zIndex.ts",
        // La otra mitad del quinto punto ciego (critica externa #15). El repo
        // tiene una escala de siete peldanos con roles escritos (base, raised,
        // stickyNav, dropdown, overlay, modal, toast) y ningun gate que
        // impidiera escribir un entero al lado. Censo del evaluador: 16
        // z-index literales, todos escalones LOCALES 1-3 entre hermanos --
        // ninguno compitiendo con una capa flotante del sistema. Ese censo
        // propio se reprodujo con este mismo motor antes de sancionarlos, y
        // los 16 estan abajo uno a uno.
        //
        // POR QUE SE SANCIONAN EN VEZ DE MIGRARSE: un `z-index: 1` entre dos
        // hermanos de la misma pila NO es el mismo concepto que `zIndex.raised`
        // (10). La escala nombra capas del DOCUMENTO -- que el navbar va por
        // encima del contenido, que el modal va por encima del navbar --, y
        // meter en ella el orden de dos capas decorativas dentro de una sola
        // seccion la convertiria en un cajon, exactamente el argumento con el
        // que `AMBIENT` se queda fuera de `motion.duration`. Lo que la familia
        // aporta no es migrarlos: es que el 17o no pueda entrar sin que nadie
        // lo mire, y que si algun dia aparece un `z-index: 500` compitiendo a
        // ciegas con `overlay` (900), salte.
        //
        // EL CERO NO SE EXIME, y aqui SI se rompe el precedente de
        // `radius-literal`/`duration-literal`/`duration-const`, con motivo: en
        // esas tres el cero es la AUSENCIA de la propiedad (sin radio, sin
        // duracion). Un `z-index: 0` no es ausencia -- es `zIndex.base`, un
        // peldano real de la escala, y ademas crea contexto de apilamiento
        // igual que cualquier otro valor. Eximirlo dejaria fuera del gate justo
        // el caso que mas se parece a leer el token sin leerlo. Hoy no hay
        // ninguno en el repo.
        //
        // Los valores NEGATIVOS entran (`-?\d+`): un `z-index: -1` manda un
        // elemento DETRAS de su contexto de apilamiento, que es una decision
        // de capa como cualquier otra y de las que mas sorprenden a quien lee
        // el CSS despues.
        //
        // Limite declarado, mismo que `duration-const` frente a
        // `duration-literal`: un z-index que pase por una CONSTANTE con nombre
        // e interpolada (`z-index: ${SECTION_BEAM_Z}`, sectionBeam.parts.tsx)
        // no lleva ningun digito en la linea y no dispara. Se deja escrito
        // para que nadie lo lea como "sancionado": es un camino que esta
        // familia no ve.
        appliesTo: (file) => file !== Z_INDEX_TOKENS_FILE,
        test(line) {
            const m = /z-index\s*:\s*(-?\d+)\b/i.exec(line);
            return m ? m[0] : null;
        },
    },
    {
        id: "color-literal",
        label: "color escrito como literal (oklch/oklab/lch/lab/rgb/hsl/hexadecimal) fuera de src/theme/tokens/",
        // SEPTIMO PUNTO CIEGO CERRADO (critica externa #17, 2026-09-03). El
        // detector vigilaba movimiento (cinco familias), tipografia, capa,
        // radios, franjas, degradados de texto y dos patrones de composicion
        // -- y NI UNA sola propiedad de COLOR, que es el sistema de tokens
        // MAS GRANDE del repo: cinco rampas de doce peldanos
        // (`tokens/color.ts`) mas la capa semantica que las nombra por rol
        // (`tokens/semantic.ts`). La regla que lo pide no es la 48 sino la 17
        // de RULES.md ("Cero colores, espaciados o radios literales fuera de
        // src/theme/tokens/. Excepcion unica y documentada: arte de marca con
        // constantes con nombre en su propio modulo *.layers.ts, que se
        // importan tal cual y nunca se reescriben con un valor suelto"), y
        // hasta esta revision esa regla no tenia candado: se cumplia de
        // memoria.
        //
        // CENSO PROPIO antes de escribir una sola entrada del allowlist
        // (mismo motor que este fichero: strip de comentarios + linea a linea
        // sobre `src/` y `app/`, tests excluidos): 94 literales `oklch()` en
        // total, 79 fuera de `tokens/`, de los que 24 no son colores sino
        // llamadas al ayudante JS homonimo de `Wormhole.tsx` (`function
        // oklch(triplet, alpha)`) -- quedan 55 literales numericos reales.
        // Mas 24 hexadecimales y un `rgba()`. El censo del evaluador conto
        // 63 (58 distintos): la diferencia son esas llamadas del ayudante y
        // las formas que su recuento no separaba; el HALLAZGO -- que ninguna
        // familia miraba el color -- se reproduce entero.
        //
        // ARTE FRENTE A TOKEN REESCRITO A MANO, la distincion que esta
        // familia tiene que sostener, y que el censo propio deja medida: se
        // compararon los 55 literales numericos contra las 60 combinaciones
        // hue/paso que generan las cinco rampas de `tokens/color.ts`
        // (reproduciendo `ramp()`/`neutral()` con sus tablas `L`/`CMUL`),
        // ignorando la alfa. COINCIDENCIAS EXACTAS: CERO. Hoy no hay ni un
        // solo peldano de rampa reescrito como literal `oklch()`; lo que hay
        // es arte, casi siempre verbatim de un mockup, y de ahi que todo lo
        // sancionado abajo lo este como composicion propia y no como olvido
        // de migrar. La UNICA excepcion a esa lectura son los siete
        // hexadecimales de `resolveTheme.ts` y `app/opengraph-image.tsx`, que
        // SI son conversiones fijadas de tokens concretos: van sancionados
        // aparte y con su riesgo escrito, porque son los que pueden
        // desincronizarse en silencio.
        //
        // POR PROCEDENCIA, NO POR VALOR, igual que sus familias hermanas
        // (`easing-literal`, `duration-literal`, `font-size-literal`) y por
        // el mismo argumento: un `oklch(0.66 0.142 235.851)` escrito a mano
        // que HOY coincidiera con `palette.primary[600]` dejaria de coincidir
        // el dia que alguien retoque la escalera `L`/`CMUL`, y el CSS
        // renderizado no distingue los dos casos -- solo la fuente los separa
        // (`task/lessons.md`, 2026-08-12). La familia que mediria VALOR
        // ("este literal ES un peldano") no se escribe hoy porque el censo
        // dice que su conjunto esta vacio; si algun dia deja de estarlo, el
        // sitio donde vive es la guia de esta familia, que ya manda
        // comprobarlo.
        //
        // QUE CUENTA COMO LITERAL DE COLOR, y por que cada forma:
        //  - Una FUNCION de color CSS (`oklch`, `oklab`, `lch`, `lab`, `rgb`,
        //    `rgba`, `hsl`, `hsla`) cuyo primer argumento empieza por DIGITO,
        //    con una comilla opcional en medio para cazar la forma
        //    `oklch("0.985 0 0", 1)` de `Wormhole.tsx`. Ese digito es el
        //    candado contra el unico falso positivo real del corpus: las 24
        //    llamadas `oklch(RING_1, 0.4)` de ese mismo fichero empiezan por
        //    IDENTIFICADOR y no coinciden -- ahi el color no esta en la
        //    linea, esta en la constante que se le pasa.
        //  - Un HEXADECIMAL de 3, 4, 6 u 8 digitos. Se acepta por el mismo
        //    argumento con el que `duration-literal` acepta `ms` y `s`: un
        //    color no deja de estar fuera del sistema por escribirse en otra
        //    notacion. Verificado sobre el corpus que no caza ningun ancla de
        //    fragmento (`#contacto`, `#journey`, `#story`: ninguna tiene tres
        //    digitos hexadecimales seguidos hasta su frontera de palabra).
        //
        // LO QUE ESTA FAMILIA NO VE, declarado en vez de dejar que el nombre
        // lo tape:
        //  - Un color separado de su funcion: `const RING_1 = "0.66 0.142
        //    235.851"` (Wormhole.tsx) es un triplete suelto que solo se
        //    convierte en color al pasar por el ayudante. Cazar tripletes
        //    exigiria decidir que `0.66 0.142 235.851` es un color y
        //    `0 8px 20px` no, sin ninguna palabra en la linea que lo diga --
        //    precision sobre cobertura, el mismo criterio con el que este
        //    fichero descarto "ghost-card en reposo". Los cuatro colores de
        //    `journey.layers.ts` se escribieron con su `oklch(...)` completo
        //    en esta misma ola precisamente para no caer en este hueco.
        //  - Las PALABRAS CLAVE de color (`white`, `black`, `transparent`,
        //    `currentColor`): las dos ultimas son ausencia de color o
        //    herencia, no una eleccion -- mismo criterio que el `1em` de
        //    `font-size-literal` --, y las nombradas de verdad no existen hoy
        //    en el corpus. Anadirlas cazaria antes las que no importan.
        //  - La duplicacion CRUZADA entre ficheros (el mismo color escrito en
        //    dos modulos que no se conocen): el motor es linea a linea por
        //    diseno declarado en la cabecera, el mismo limite que ya lleva
        //    escrito `repeating-gradient`. Lo que si queda anotado es la
        //    duplicacion DENTRO de un fichero: dos lineas identicas comparten
        //    ancla y su `count` las cuenta.
        //
        // Alcance por fichero: la carpeta `src/theme/tokens/` entera, igual
        // que `font-size-literal` y por el mismo motivo -- ahi el literal ES
        // la definicion del sistema (`ramp()` genera las 60 cadenas
        // `oklch(...)`; `glass.ts` declara sus dos superficies), no una copia
        // suelta.
        appliesTo: (file) => !file.startsWith(TOKENS_DIR),
        test(line) {
            const fn =
                /\b(?:oklch|oklab|lch|lab|rgba?|hsla?)\(\s*["']?\s*[\d.][^)]*\)/i.exec(
                    line,
                );
            if (fn) return fn[0];
            const hex =
                /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})\b/.exec(
                    line,
                );
            return hex ? hex[0] : null;
        },
    },
    {
        id: "kicker",
        label: "kicker/eyebrow repetido (componente *Kicker* en JSX)",
        test(line) {
            const m = /<(\w*Kicker\w*)\b/.exec(line);
            return m ? m[0] : null;
        },
    },
    {
        id: "focus-sin-preventscroll",
        label: "focus() sin preventScroll en un fichero que ademas desplaza la pagina",
        // ANADIDA POR LA CRITICA EXTERNA #21 (ola U, 2026-09-08), y el defecto
        // que cierra es el P0 de «Volver arriba»: `BackToTop.tsx` arrancaba un
        // `window.scrollTo({top: 0, behavior: "smooth"})` y, en el MISMO tick,
        // llamaba a `document.getElementById("main")?.focus()` sin el flag. El
        // desplazamiento que el navegador hace para meter el elemento enfocado
        // en pantalla se lleva por delante el barrido en vuelo: medido sobre el
        // build servido, el boton dejaba la pagina en 5.320 px de 5.623 (94,6 %
        // del recorrido) en claro a 1440 y en 9.805 de 10.108 (97,0 %) en
        // oscuro; a 390 px, en 4.198 y 4.768. Con `prefers-reduced-motion:
        // reduce` --donde los dos movimientos son instantaneos-- llegaba a 0, y
        // por eso tres evaluadores lo vieron y dos no.
        //
        // POR QUE ES UNA FAMILIA Y NO UNA LINEA. El repo YA tenia la regla
        // escrita, con su porque, en el docblock de
        // `src/components/layout/Navbar/navAnchorFocus.ts` (~linea 23), y la
        // aplicaba en cuatro sitios; `BackToTop` era el UNICO que no. Una regla
        // que solo vive en un docblock se cumple mientras alguien recuerde
        // haberlo leido. Lo que hay que impedir no es que ESE boton se olvide,
        // sino que se olvide cualquier manejador que desplace y ademas mueva el
        // foco.
        //
        // GRANULARIDAD: EL FICHERO, no el ambito lexico, y es una decision
        // medida, no una comodidad. En `BackToTop.tsx` el `focus()` NO vive en
        // el mismo ambito que el `scrollTo`: vive en `moveFocusToMain`, un
        // `useCallback` propio al que el manejador LLAMA. Un analisis por
        // ambito --el que pide el nombre de la familia-- no habria visto el
        // unico caso real del repo, porque el defecto viaja por una
        // indireccion. Seguir la indireccion exigiria un grafo de llamadas, que
        // no es el caracter de este motor (linea a linea, con ventana de
        // contexto para una sola familia). El fichero es la unidad que SI
        // contiene las dos mitades. Coste declarado: un fichero que desplace en
        // un sitio y mueva el foco en otro sin relacion dispara igual y necesita
        // su entrada en ALLOWLIST con el porque escrito. Sobre el corpus de hoy
        // ese coste es cero: `BackToTop.tsx` es el UNICO fichero de `src/` y
        // `app/` que contiene las dos cosas (censo de la ola: los demas
        // `.focus(` viven en `Navbar.tsx`, `NavSheet.tsx`, `navAnchorFocus.ts` y
        // `Contact.tsx`, y ninguno de esos cuatro llama a scrollTo/scrollIntoView
        // /scrollBy; los demas `scrollTo` viven en `LanguageSelector.tsx`,
        // `themeScrollAnchor.ts`, `useFragmentLanding.ts`, `useReloadLanding.ts`
        // y `useSlideDeck.ts`, y ninguno de esos cinco mueve el foco).
        //
        // QUE CUENTA COMO DESPLAZAR: las TRES llamadas del brief --`scrollTo`,
        // `scrollIntoView`, `scrollBy`--. `elemento.scrollTop = n` queda FUERA a
        // proposito, y hay que decirlo porque es la omision que mas facil se
        // lee como descuido: desplaza el contenedor interno de un panel, no el
        // documento, asi que no puede cancelar un barrido de la pagina; y
        // meterla dentro haria disparar los cuatro `focus()` de la hoja movil
        // (`NavSheet.tsx`, que resetea `areaDeScroll.scrollTop`), donde el
        // recorrido de la trampa de foco QUIERE que el navegador traiga a
        // pantalla la fila enfocada -- justo lo contrario de lo que esta familia
        // pide. Sancionar por costumbre lo que no es defecto es como una
        // allowlist se llena de ruido y deja de leerse.
        test(line, ctx) {
            if (!/\.focus\s*\(/.test(line)) return null;
            // La llamada puede partirse en varias lineas si el formateador lo
            // decide, asi que `preventScroll` se busca en la linea y en las dos
            // siguientes -- que es donde cabe el argumento de una llamada
            // partida por Prettier con el ancho de este repo.
            const ventana = ctx
                ? ctx.lines.slice(ctx.index, ctx.index + 3).join("\n")
                : line;
            if (/\bpreventScroll\b/.test(ventana)) return null;
            if (!ctx) return null;
            if (!ficheroDesplaza(ctx.lines)) return null;
            const llamada = /\??\.focus\s*\([^)]*\)/.exec(line);
            return llamada ? llamada[0] : ".focus(";
        },
    },
    {
        id: "numbering",
        label: 'numeracion decorativa de seccion (number: "0N", u ordinal String(idx + 1).padStart(2, "0"))',
        test(line) {
            if (/\bnumber\s*:\s*["']0\d["']/.test(line)) return line.trim();
            // Acotado al idioma EXACTO de "indice de array -> ordinal 1-based
            // con 2 digitos": String(<expr> + 1).padStart(2, "0"). Un
            // padStart(2, "0") generico (formatear una hora, una pagina) NO
            // coincide -- ver la nota de cabecera del fichero (fix de
            // revision, 2026-08-12).
            const m =
                /String\([^()]*\+\s*1\)\s*\.padStart\(\s*2\s*,\s*["']0["']\s*\)/.exec(
                    line,
                );
            return m ? m[0] : null;
        },
    },
];

// ---------------------------------------------------------------------------
// 4. Allowlist -- excepciones YA sancionadas por el repo.
//
// Fix de revision #1 (2026-08-12): la primera version candaba por RECUENTO
// (family+file -> maxCount). Un reviewer demostro el bypass: en
// BrandName.tsx retiro la linea legitima del @supports (una de las 5
// apariciones) y anadio un `background-clip: text` NUEVO y no relacionado
// en un componente ficticio -- el total seguia siendo 5 y el gate daba
// "sin hallazgos nuevos". El recuento no sabe QUE linea es la sancionada,
// solo CUANTAS hay. Se sustituyo por anclar en (linea, contenido exacto).
//
// Fix de revision #2 (2026-08-12, mismo dia): anclar por NUMERO DE LINEA
// resulto ser la coordenada equivocada. Un reviewer demostro el bypass
// contrario: insertar una UNICA linea en blanco al principio de
// src/theme/tokens/motion.ts desplazo la linea sancionada de `overshoot`
// de la 22 a la 23 sin que su CONTENIDO cambiara un caracter -- y el gate
// se puso en rojo con un hallazgo falso (`motion.ts:23 [overshoot]`). Con
// 25 anclas en 9 ficheros, varias en ficheros de alto trafico
// (Story.tsx/Features.tsx/GlobalStyles.tsx), cualquier import o linea de
// docblock anadida por ENCIMA de una linea sancionada rompe el gate por una
// razon ajena al cambio -- exactamente el escenario en el que alguien acaba
// desactivando el detector. La propia RULES.md (deuda de `color-mix()`) ya
// razona esto para otro caso: "los numeros de linea se omiten a proposito:
// se desplazan a cada entrega y ya caducaron una vez; los nombres de los
// styled-components no". La propiedad que de verdad cierra el bypass del
// fix #1 es el CONTENIDO exacto de la linea, no su posicion.
//
// Diseno final: cada entrada ancla por (familia, fichero, contenido EXACTO
// de una linea ya sin comentarios y recortada) -- SIN numero de linea.
// `anchors: [{ snippet, count? }, ...]`, donde `count` (opcional, default 1)
// es cuantas apariciones de ESE contenido exacto estan sancionadas dentro de
// la MISMA familia+fichero (p. ej. el kicker de Story.tsx aparece dos veces,
// una por rama de tema, con el mismo JSX literal -- `count: 2`). Un
// hallazgo se suprime si su familia+fichero+contenido coincide con un ancla
// Y todavia queda presupuesto sin consumir (occurrence <= count); a partir
// de ahi, cualquier aparicion EXTRA de ese mismo contenido, o cualquier
// contenido que no coincide con ningun ancla, es un hallazgo nuevo -- el
// swap del fix #1 (retirar una linea sancionada, anadir una NUEVA con
// contenido distinto en otro sitio) sigue sin pasar: el contenido nuevo no
// tiene ancla que lo cubra. Y el bypass del fix #2 (insertar una linea en
// blanco arriba) tampoco: el contenido de la linea sancionada no cambia, asi
// que su ancla la sigue cubriendo sea cual sea su numero de linea actual.
//
// `lines` en cada ancla es solo documentacion para un humano (donde vivia
// esta excepcion cuando se escribio la entrada) -- el motor NUNCA lo lee.
// Los snippets se generaron leyendo el fichero real (no a mano):
// `stripComments(fs.readFileSync(file)).split("\n")[line - 1].trim()`.
// ---------------------------------------------------------------------------

const ALLOWLIST = [
    {
        family: "important",
        file: "src/theme/GlobalStyles.tsx",
        anchors: [
            {
                snippet: "animation-duration: 0.001ms !important;",
                lines: [289],
            },
            {
                snippet: "animation-iteration-count: 1 !important;",
                lines: [290],
            },
            {
                snippet: "transition-duration: 0.001ms !important;",
                lines: [291],
            },
        ],
        reason: "Reset de prefers-reduced-motion (animation-duration/iteration-count, transition-duration, 3 declaraciones): necesita ganar por especificidad a cualquier componente. Documentado en el propio fichero.",
    },
    {
        family: "important",
        file: "src/components/ui/Button/Button.tsx",
        anchors: [
            {
                snippet: "theme.data.motion.duration.spinReduced} !important;",
                lines: [276],
            },
        ],
        reason: "Spinner reducido (aria-busy): gana al reset global de GlobalStyles bajo el mismo media query prefers-reduced-motion (docblock linea 267 del propio fichero).",
    },
    {
        family: "side-stripe",
        file: "src/components/legal/legalPage.parts.tsx",
        anchors: [
            {
                snippet:
                    "border-left: 3px solid ${({ theme }) => theme.data.semantic.warning};",
                lines: [240],
            },
        ],
        reason: "Callout de advertencia legal: franja lateral de 3px, unico consumo del patron en el repo (side-tab, excepcion visual documentada).",
    },
    // ---- font-size-literal: los CINCO literales de tamano que quedaban en UI
    // ordinaria el dia que se cerro el quinto punto ciego (critica externa
    // #15, 2026-09-02). Los TRES que el mismo censo encontro y que NO estan
    // aqui se migraron al token en la misma ola en vez de sancionarse:
    // `LanguageSelector.tsx` (0.875rem -> type.scale.bodySm),
    // `LegalHeader.tsx` (1.15rem -> el peldano nuevo type.scale.wordmark) y el
    // 1rem de `Journey.tsx`.
    //
    // ESTAS CINCO SON EXCEPCIONES DE TRANSICION, NO DE DISENO, y conviene que
    // se lea asi: ninguna tiene un argumento como el de las curvas de mockup o
    // los bucles ambientales. Son literales que existian el dia que la familia
    // nacio, en ficheros que la tarea que la escribio no tenia asignados. Cada
    // una lleva abajo su token candidato; el dia que su dueno las migre, el
    // aviso de "ancla sin hallazgo que la cubra" de este mismo script pedira
    // retirar la entrada.
    // ---- z-index-literal: los 16 escalones locales que el censo de la
    // critica externa #15 conto, reproducidos con este mismo motor antes de
    // sancionarlos. Los 16 son el MISMO patron: ordenar dos o tres hermanos
    // dentro de una sola pila (contenido por delante de su fondo decorativo),
    // con valores 1-3 que nunca compiten con las capas flotantes del sistema
    // -- el peldano mas bajo de la escala que si compite, `raised`, vale 10.
    // Ver el comentario de la familia para por que se sancionan en vez de
    // migrarse: meter el orden interno de una seccion en una escala que nombra
    // capas del DOCUMENTO la convertiria en un cajon.
    {
        family: "z-index-literal",
        file: "src/components/layout/Footer/Footer.tsx",
        anchors: [{ snippet: "z-index: 1;", count: 2, lines: [247, 519] }],
        reason: "Pie de pagina: dos capas de contenido por delante de sus propios fondos decorativos, dentro de la pila del propio footer.",
    },
    {
        family: "duration-literal",
        file: "src/theme/GlobalStyles.tsx",
        anchors: [
            {
                snippet: "animation-duration: 0.001ms !important;",
                lines: [410],
            },
            {
                snippet: "transition-duration: 0.001ms !important;",
                lines: [412],
            },
        ],
        reason: "Reset de prefers-reduced-motion. El 0.001ms es el idioma estandar de este reset y NO puede sustituirse por motion.duration.instant (0ms) ni exime por la regla del cero: el valor esta elegido a proposito para ser efectivamente nulo SIN llegar a serlo, de modo que el navegador siga emitiendo transitionend/animationend y ningun codigo que espere ese evento se quede colgado. Las dos MISMAS lineas ya estan sancionadas en la familia important por su otro motivo (ganar por especificidad al selector universal); esta entrada cubre el tiempo, no el !important -- dos familias miden dos propiedades distintas de la misma linea, igual que overshoot y easing-literal.",
    },
    {
        family: "duration-const",
        file: "src/hooks/useFragmentLanding.ts",
        anchors: [
            {
                snippet: "export const FRAGMENT_LANDING_SETTLE_MS = 200;",
                lines: [151],
            },
        ],
        reason: "FRAGMENT_LANDING_SETTLE_MS (200): tope de espera de la correccion de scroll al aterrizar en un fragmento cuando los dos frames del camino normal no llegan (pestana oculta). Su docblock ya lo declara 'una constante de seguridad, de la misma familia que HERO_DECODE_TIMEOUT_MS', y razona el unico vinculo aritmetico que si tiene: es el DOBLE de THEME_ANCHOR_SETTLE_MS, porque cubre mas trabajo. Que coincida con motion.duration.base es casualidad de valor, no derivacion -- y sancionarlo por procedencia es precisamente dejar esa distincion escrita.",
    },
    // ---- spacing-literal: lo que queda del censo que abrio la familia
    // (critica externa #18, 2026-09-04). Nacio con DIEZ lineas: cuatro
    // excepciones de verdad y seis `clamp()`, de los cuales CINCO se
    // sancionaron como deuda "PROVISIONAL" porque sus ficheros eran de otros
    // frentes de aquella ola. Esas cinco se migraron a la escala en la ola
    // O+P -- junto con el `border-radius: 50%` del pie, que llevaba la misma
    // etiqueta -- y sus entradas se retiran aqui: una sancion que suprime un
    // defecto vivo deja el gate en verde mintiendo, que es peor que no tener
    // la familia. Lo que sigue abajo son excepciones reales, no deuda.
    {
        family: "spacing-literal",
        file: "src/components/ui/VisuallyHidden/VisuallyHidden.tsx",
        anchors: [{ snippet: "margin: -1px;", lines: [40] }],
        reason: "Tecnica canonica de ocultacion visual accesible: la caja de 1x1 px con margen de -1px es el idioma estandar que mantiene el contenido en el arbol de accesibilidad sin ocupar sitio ni desplazar a sus hermanos. El -1px no es un espaciado de composicion -- no separa nada de nada -- sino la contrapartida exacta del `width: 1px`/`height: 1px` de las dos lineas de arriba, y solo tiene sentido junto a ellas. Migrarlo a un peldano de `space` lo romperia: la escala empieza en 0.25rem (4px) y no tiene ni puede tener un paso de un pixel (`space.px` se retiro en la critica externa #8, sin consumidores y sin destino).",
    },
    {
        family: "spacing-literal",
        file: "src/components/legal/legalPage.parts.tsx",
        anchors: [{ snippet: "padding: 0 0.25em;", lines: [426] }],
        reason: 'Termino con definicion emergente de las paginas legales (ScTerm, el `abbr` con borde y cursor de ayuda): el relleno horizontal esta en `em` a proposito, porque tiene que escalar con el tamano del texto QUE LO CONTIENE -- el mismo termino aparece dentro de un parrafo de cuerpo y dentro de un elemento de lista, y un peldano de `space` en rem lo dejaria demasiado suelto en uno y demasiado apretado en el otro. La escala `space` es absoluta por diseno (rem sobre la raiz), asi que no hay peldano que exprese "un cuarto de la altura de MI texto". Mismo criterio con el que `font-size-literal` exime `1em`: una medida relativa al contexto no es una eleccion dentro de la escala.',
    },
    {
        family: "spacing-literal",
        file: "app/opengraph-image.tsx",
        anchors: [
            { snippet: 'padding: "80px",', lines: [76] },
            { snippet: 'marginRight: "28px",', lines: [88] },
        ],
        reason: "Lienzo de la imagen Open Graph: un PNG de 1200x630 px generado en build por Satori (`ImageResponse`), no una pieza de la interfaz. Ahi no hay tema ni styled-components -- el arbol se declara con objetos de estilo JS en pixeles absolutos y no puede leer `theme.data.space`, y la escala en rem no significaria nada en un lienzo sin raiz tipografica de documento. Ademas los dos valores estan elegidos contra el LIENZO (80px de margen de seguridad sobre 1200x630 y 28px de separacion del logotipo), no contra el ritmo vertical del sitio: 80px no es ningun peldano de la escala (space[8] son 4rem = 64px, space[9] son 6rem = 96px).",
    },

    // ---- landing E (2026-12-22)
    {
        family: "color-literal",
        file: "app/opengraph-image.tsx",
        anchors: [
            { snippet: 'const BG_FROM = "#150B3A";' },
            { snippet: 'const BG_TO = "#171033";' },
            { snippet: 'const BRAND = "#B79BFF";' },
            { snippet: 'const TEXT = "#F3EEFF";' },
            { snippet: 'const TEXT_SUBTLE = "#C9BEEA";' },
        ],
        reason: "Conversion a hexadecimal de materiaDark/materiaLight (materia.ts): ni Satori ni la meta theme-color leen variables CSS.",
    },
    {
        family: "z-index-literal",
        file: "src/components/layout/Footer/Footer.tsx",
        anchors: [{ snippet: "z-index: 4;" }],
        reason: "Orden local entre laminas y texto de una escena, o entre secciones que se solapan. Queda por debajo de stickyNav (100).",
    },
    {
        family: "z-index-literal",
        file: "src/components/scenes/materia/Layers.tsx",
        anchors: [{ snippet: "z-index: 1;" }],
        reason: "Orden local entre laminas y texto de una escena, o entre secciones que se solapan. Queda por debajo de stickyNav (100).",
    },
    {
        family: "z-index-literal",
        file: "src/components/scenes/materia/Paper.tsx",
        anchors: [{ snippet: "z-index: 1;" }],
        reason: "Orden local entre laminas y texto de una escena, o entre secciones que se solapan. Queda por debajo de stickyNav (100).",
    },
    {
        family: "spacing-literal",
        file: "src/components/scenes/materia/Paper.tsx",
        anchors: [{ snippet: "padding-block: 0.4em;" }],
        reason: "Espaciado en em: es proporcional al cuerpo del texto que lo contiene, que crece con el lienzo; un peldano fijo de la escala se quedaria corto en escritorio. En Imagine, el -1px solapa dos bandas para que el redondeo no abra una rendija.",
    },
    {
        family: "z-index-literal",
        file: "src/components/sections/About/About.tsx",
        anchors: [{ snippet: "z-index: 1;" }],
        reason: "Orden local entre laminas y texto de una escena, o entre secciones que se solapan. Queda por debajo de stickyNav (100).",
    },
    {
        family: "line-metrics-literal",
        file: "src/components/sections/About/About.tsx",
        anchors: [
            { snippet: "line-height: 1.5;" },
            { snippet: "line-height: 1.05;" },
        ],
        reason: "Metrica de una letra de materia o de un bloque de lectura propio (papel, serigrafia, pixel): se ajusta a ojo con su cuerpo y su ancho, y ningun rol de type.scale la tiene.",
    },
    {
        family: "z-index-literal",
        file: "src/components/sections/Contact/Contact.tsx",
        anchors: [{ snippet: "z-index: 4;" }, { snippet: "z-index: 2;" }],
        reason: "Orden local entre laminas y texto de una escena, o entre secciones que se solapan. Queda por debajo de stickyNav (100).",
    },
    {
        family: "spacing-literal",
        file: "src/components/sections/Contact/Contact.tsx",
        anchors: [{ snippet: "margin-top: 1em;" }],
        reason: "Espaciado en em: es proporcional al cuerpo del texto que lo contiene, que crece con el lienzo; un peldano fijo de la escala se quedaria corto en escritorio. En Imagine, el -1px solapa dos bandas para que el redondeo no abra una rendija.",
    },
    {
        family: "line-metrics-literal",
        file: "src/components/layout/Brand/BrandName.tsx",
        anchors: [{ snippet: "letter-spacing: 0.01em;" }],
        reason: "Tracking del logotipo escrito, propio de la marca.",
    },
    {
        family: "line-metrics-literal",
        file: "src/components/scenes/materia/Paper.tsx",
        anchors: [{ snippet: "letter-spacing: -0.02em;" }],
        reason: "Metrica de una letra de materia o de un bloque de lectura propio (papel, serigrafia, pixel): se ajusta a ojo con su cuerpo y su ancho, y ningun rol de type.scale la tiene.",
    },
    {
        family: "line-metrics-literal",
        file: "src/components/sections/Contact/Contact.tsx",
        anchors: [{ snippet: "letter-spacing: -0.035em;" }],
        reason: "Metrica de una letra de materia o de un bloque de lectura propio (papel, serigrafia, pixel): se ajusta a ojo con su cuerpo y su ancho, y ningun rol de type.scale la tiene.",
    },
    {
        family: "line-metrics-literal",
        file: "src/components/sections/Features/Learn.tsx",
        anchors: [
            { snippet: "letter-spacing: -0.035em;" },
            { snippet: "line-height: 1.25;" },
            { snippet: "line-height: 1.5;" },
        ],
        reason: "Metrica de una letra de materia o de un bloque de lectura propio (papel, serigrafia, pixel): se ajusta a ojo con su cuerpo y su ancho, y ningun rol de type.scale la tiene.",
    },
    {
        family: "line-metrics-literal",
        file: "src/components/sections/Hero/Hero.tsx",
        anchors: [{ snippet: "letter-spacing: -0.03em;" }],
        reason: "Metrica de una letra de materia o de un bloque de lectura propio (papel, serigrafia, pixel): se ajusta a ojo con su cuerpo y su ancho, y ningun rol de type.scale la tiene.",
    },
    {
        family: "line-metrics-literal",
        file: "src/components/sections/Journey/Journey.tsx",
        anchors: [{ snippet: "line-height: 1.4;" }],
        reason: "Metrica de una letra de materia o de un bloque de lectura propio (papel, serigrafia, pixel): se ajusta a ojo con su cuerpo y su ancho, y ningun rol de type.scale la tiene.",
    },
    {
        family: "line-metrics-literal",
        file: "src/components/sections/Story/Story.tsx",
        anchors: [{ snippet: "line-height: 1.45;" }],
        reason: "Metrica de una letra de materia o de un bloque de lectura propio (papel, serigrafia, pixel): se ajusta a ojo con su cuerpo y su ancho, y ningun rol de type.scale la tiene.",
    },
    {
        family: "line-metrics-literal",
        file: "src/theme/GlobalStyles.tsx",
        anchors: [
            { snippet: "line-height: 1.15;" },
            { snippet: "line-height: 1.4em;" },
        ],
        reason: "Reset global del documento: valor de partida que cada rol de type.scale pisa con el suyo.",
    },
    {
        family: "font-size-literal",
        file: "src/components/sections/Contact/Contact.tsx",
        anchors: [
            {
                snippet:
                    "font: 400 1.07em / ${type.leading.print} ${type.fontPrint};",
            },
            { snippet: "font: 400 1.55em / 0.8 ${type.fontPixel};" },
        ],
        reason: "Las tres letras del titular se igualan a ojo entre si: cada una es relativa al cuerpo del titular que la contiene.",
    },
    {
        family: "line-metrics-literal",
        file: "src/components/sections/Contact/Contact.tsx",
        anchors: [{ snippet: "font: 400 1.55em / 0.8 ${type.fontPixel};" }],
        reason: "La letra pixel del titular mide 1,55 veces su linea: con 0,8 no la agranda.",
    },
    {
        family: "font-size-literal",
        file: "src/components/sections/Contact/Contact.tsx",
        anchors: [{ snippet: "font-size: 0.875em;" }],
        reason: "Aclaracion entre parentesis, relativa al cuerpo del parrafo que la contiene.",
    },
    {
        family: "font-size-literal",
        file: "src/components/layout/Brand/BrandName.tsx",
        anchors: [{ snippet: "font-size: clamp(0.85rem, 8.8vw, 100%);" }],
        reason: "La marca hereda el peldano de su enlace (100%) y solo encoge para caber en una linea a 320 px con la letra al 200 %.",
    },
    {
        family: "font-size-literal",
        file: "src/components/sections/Hero/Hero.tsx",
        anchors: [
            {
                snippet:
                    "font: 800 calc(196 * var(--s)) / ${type.leading.poster} ${type.fontPaper};",
            },
            {
                snippet:
                    "font: 400 calc(156 * var(--s)) / ${type.leading.print} ${type.fontPrint};",
            },
            {
                snippet:
                    "font: 400 calc(188 * var(--s)) / ${type.leading.poster} ${type.fontPixel};",
            },
        ],
        reason: "El rotulo de la portada es dibujo de marca: encaja con la ilustracion a cualquier ancho y no se repite en ningun otro sitio.",
    },
    {
        family: "z-index-literal",
        file: "src/components/sections/Features/Imagine.tsx",
        anchors: [{ snippet: "z-index: 2;" }],
        reason: "Orden local entre laminas y texto de una escena, o entre secciones que se solapan. Queda por debajo de stickyNav (100).",
    },
    {
        family: "spacing-literal",
        file: "src/components/sections/Features/Imagine.tsx",
        anchors: [
            { snippet: "margin: 0 0 0 -0.03em;" },
            { snippet: "margin: 1.6em 0 1.2em;" },
            { snippet: "gap: 0.8em;" },
            { snippet: "padding-block: 0.35em;" },
            { snippet: "margin-top: -1px;" },
        ],
        reason: "Espaciado en em: es proporcional al cuerpo del texto que lo contiene, que crece con el lienzo; un peldano fijo de la escala se quedaria corto en escritorio. En Imagine, el -1px solapa dos bandas para que el redondeo no abra una rendija.",
    },
    {
        family: "spacing-literal",
        file: "src/components/sections/Features/Learn.tsx",
        anchors: [
            { snippet: "margin: 0 0 0 -0.04em;" },
            { snippet: "margin-top: 1.2em;" },
            { snippet: "padding: 0.55em 0 0.45em;" },
            { snippet: "margin-top: 1.1em;" },
            { snippet: "margin-top: 0.8em;" },
        ],
        reason: "Espaciado en em: es proporcional al cuerpo del texto que lo contiene, que crece con el lienzo; un peldano fijo de la escala se quedaria corto en escritorio. En Imagine, el -1px solapa dos bandas para que el redondeo no abra una rendija.",
    },
    {
        family: "z-index-literal",
        file: "src/components/sections/Features/Play.tsx",
        anchors: [
            { snippet: "z-index: 2;" },
            { snippet: "z-index: 1;", count: 2 },
        ],
        reason: "Orden local entre laminas y texto de una escena, o entre secciones que se solapan. Queda por debajo de stickyNav (100).",
    },
    {
        family: "spacing-literal",
        file: "src/components/sections/Features/Play.tsx",
        anchors: [
            { snippet: "margin: 0.9em 0;" },
            { snippet: "padding: 0.25em 0 0.25em min(2.6em, 13vw);" },
        ],
        reason: "Espaciado en em: es proporcional al cuerpo del texto que lo contiene, que crece con el lienzo; un peldano fijo de la escala se quedaria corto en escritorio. En Imagine, el -1px solapa dos bandas para que el redondeo no abra una rendija.",
    },
    {
        family: "z-index-literal",
        file: "src/components/sections/Journey/Journey.tsx",
        anchors: [{ snippet: "z-index: 3;" }],
        reason: "Orden local entre laminas y texto de una escena, o entre secciones que se solapan. Queda por debajo de stickyNav (100).",
    },
    {
        family: "spacing-literal",
        file: "src/components/sections/Journey/Journey.tsx",
        anchors: [
            { snippet: "margin: 1em 0 0;" },
            { snippet: "padding: 0 0.4em 0.4em;" },
            { snippet: "margin: 0 0 0.15em;" },
        ],
        reason: "Espaciado en em: es proporcional al cuerpo del texto que lo contiene, que crece con el lienzo; un peldano fijo de la escala se quedaria corto en escritorio. En Imagine, el -1px solapa dos bandas para que el redondeo no abra una rendija.",
    },
    {
        family: "z-index-literal",
        file: "src/components/sections/Story/Story.tsx",
        anchors: [{ snippet: "z-index: 2;" }],
        reason: "Orden local entre laminas y texto de una escena, o entre secciones que se solapan. Queda por debajo de stickyNav (100).",
    },
    {
        family: "spacing-literal",
        file: "src/components/sections/Story/Story.tsx",
        anchors: [{ snippet: "margin-top: 1.6em;" }],
        reason: "Espaciado en em: es proporcional al cuerpo del texto que lo contiene, que crece con el lienzo; un peldano fijo de la escala se quedaria corto en escritorio. En Imagine, el -1px solapa dos bandas para que el redondeo no abra una rendija.",
    },
    {
        family: "color-literal",
        file: "src/theme/resolveTheme.ts",
        anchors: [
            { snippet: 'light: "#F6F1FC",' },
            { snippet: 'dark: "#171033",' },
        ],
        reason: "Conversion a hexadecimal de materiaDark/materiaLight (materia.ts): ni Satori ni la meta theme-color leen variables CSS.",
    },
];

// Clave compuesta (familia, fichero, contenido de linea) -- UNA sola
// funcion, reutilizada por la construccion de ANCHOR_MAP y por el motor
// (seccion 5) para agrupar hallazgos: que las dos mitades del candado
// deriven la clave del mismo sitio es lo que garantiza que nunca se
// desincronicen entre si. El separador " :: " no es un caracter de control
// (evita la clase de bug ya pagada aqui con un separador NUL invisible) y no
// aparece de forma realista dentro de un id de familia, una ruta de fichero
// o un contenido de linea de este repo.
function anchorKey(family, file, snippet) {
    return family + " :: " + file + " :: " + snippet;
}

// Mapa "familia :: fichero :: snippet" -> { allowed, reason } para
// resolucion O(1) por hallazgo. `allowed` es el presupuesto de apariciones
// sancionadas de ESE contenido exacto (suma de `count`, default 1, de todas
// las entradas de ALLOWLIST que compartan familia+fichero+snippet -- no
// deberia haber mas de una, pero sumar en vez de sobreescribir es la opcion
// segura si alguna vez la hay).
const ANCHOR_MAP = new Map();
for (const entry of ALLOWLIST) {
    for (const a of entry.anchors) {
        const key = anchorKey(entry.family, entry.file, a.snippet);
        const count = a.count ?? 1;
        const existing = ANCHOR_MAP.get(key);
        if (existing) {
            existing.allowed += count;
        } else {
            ANCHOR_MAP.set(key, { allowed: count, reason: entry.reason });
        }
    }
}

// ---------------------------------------------------------------------------
// 5. Motor
// ---------------------------------------------------------------------------

function scanFile(absFile) {
    const relFile = path.relative(ROOT, absFile).split(path.sep).join("/");
    const raw = fs.readFileSync(absFile, "utf8");
    const stripped = stripComments(raw);
    const lines = stripped.split("\n");
    const findings = [];
    // Familias con alcance de fichero (`appliesTo`): se resuelven UNA vez por
    // fichero, no por linea -- la decision no depende del contenido.
    const families = FAMILIES.filter(
        (f) => !f.appliesTo || f.appliesTo(relFile),
    );
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        for (const family of families) {
            // Segundo argumento: ventana de contexto para la UNICA familia que
            // no puede decidir con la linea sola (`delay-const`, forma A: una
            // tabla multilinea se declara en un renglon y se llena en los
            // siguientes). El motor sigue siendo linea a linea -- se reporta
            // SIEMPRE sobre `line`, y las otras trece familias ignoran este
            // argumento -- pero una familia puede MIRAR hacia adelante para
            // decidir, en vez de quedarse ciega como se quedo `duration-const`.
            const snippet = family.test(line, { lines, index: i });
            if (snippet) {
                findings.push({
                    family: family.id,
                    label: family.label,
                    file: relFile,
                    line: i + 1,
                    // Etiqueta normalizada para el mensaje de error (p. ej.
                    // "background-clip: text" sale igual venga de la linea
                    // que venga). El candado del allowlist NO compara esto
                    // -- compara `rawLine`, el contenido literal de la linea,
                    // para que dos apariciones distintas de la misma familia
                    // nunca se confundan entre si (ver seccion 4).
                    snippet,
                    rawLine: line.trim(),
                });
            }
        }
    }
    return findings;
}

// ---------------------------------------------------------------------------
// 4bis. Guia por familia para el mensaje de fallo.
//
// Fix "de paso" (revision 2026-08-12): el mensaje de fallo enmarcaba las DIEZ
// familias como violaciones de "toda transition/animation nueva usa un token
// de motion.ts" -- falso para "kicker", "numbering", "radius-literal" y
// "side-stripe", que no son transiciones ni animaciones en absoluto (un
// componente *Kicker* repetido, una numeracion decorativa, un radio o una
// franja lateral). Cada familia tiene ahora su propia guia, mostrada solo
// para las familias que de verdad aparecen en los hallazgos.
// ---------------------------------------------------------------------------

const FAMILY_GUIDANCE = {
    "transition-all":
        "toda transition/animation nueva usa una duracion+curva de src/theme/tokens/motion.ts (nunca `all`, que anima cualquier propiedad que cambie, incluidas las que disparan reflow).",
    "easing-keyword":
        "esta curva se escribe como PALABRA CLAVE nativa (ease, ease-in, ease-in-out o ease-out) en vez de salir de src/theme/tokens/motion.ts (regla 48). La sustituta habitual es motion.easing.standard, la unica de las cinco del sistema que arranca y termina suave -- el rol que ease-in-out ocupa en un vaiven o un latido. Casos aparte: `ease-in` a secas acelera hasta el final y se lee como un frenazo (casi nunca es lo que se queria escribir), y `ease` a secas es el valor por defecto del navegador, es decir, ninguna decision. Si la curva es un valor VERBATIM de un mockup o arte de marca con constantes propias, deja el porque JUNTO a la declaracion y anade la excepcion a ALLOWLIST.",
    "repeating-gradient":
        "un patron decorativo repetitivo (repeating-*-gradient) es la clase de detalle que esta familia vigila -- si es intencional, documentalo en el propio codigo y anade la excepcion a ALLOWLIST.",
    "important":
        "un !important nuevo casi siempre es sintoma de una guerra de especificidad; si de verdad hace falta ganarle a un reset global bajo el mismo media query (como el reset de prefers-reduced-motion), documentalo igual que las excepciones ya sancionadas.",
    "gradient-text":
        "un texto con degradado recortado nuevo (background-clip: text) fuera del wordmark de marca ya sancionado necesita su propia justificacion documentada.",
    "side-stripe":
        "una franja lateral decorativa nueva (border-left/right >=2px solid) fuera del callout legal ya sancionado necesita su propia justificacion documentada.",
    "overshoot":
        "esta curva REBOTA: sobrepasa su valor final antes de asentar (algun punto de control con y fuera de [-0.1, 1.1]). motion.easing.overshoot es la unica curva de rebote sancionada del repo, reservada al despegue del navbar (DESIGN.md 5.1); un rebote nuevo necesita su propia justificacion documentada. Esta familia NO comprueba de donde sale la curva -- de eso se ocupa easing-literal.",
    "easing-literal":
        "esta curva se escribe como literal fuera de src/theme/tokens/motion.ts, el unico sitio donde una curva nace en este repo (regla 48). Si duplica semanticamente una de las cinco de motion.easing, migra el consumidor al token; si es una curva propia justificada (arte de marca, valor verbatim de un mockup, vocabulario de movimiento con su porque documentado), deja el docblock que lo explica JUNTO a la constante y anade la excepcion a ALLOWLIST. Vale tanto para curvas monotonas como para las de rebote -- la familia overshoot solo ve estas ultimas.",
    "duration-literal":
        "esta duracion (o retardo) se escribe como literal de tiempo fuera de src/theme/tokens/motion.ts, el unico sitio donde una duracion nace en este repo (regla 48). Si el valor coincide con un paso de la escala (0, 100, 200, 320, 480, 700, 2100 ms), lee el token -- un literal que hoy vale lo mismo deja de valerlo el dia que el token se retoque, y el CSS renderizado no distingue los dos casos. Si es un tiempo PROPIO justificado (arte de marca con constantes en su *.layers.ts, valor verbatim de un mockup o de un port, ambiente en bucle de varios segundos), declaralo como constante con nombre, deja el porque JUNTO a ella y anade la excepcion a ALLOWLIST. El cero (0ms/0s) no dispara esta familia: es la ausencia de duracion, no una duracion elegida.",
    "duration-const":
        "esta duracion (o retardo) se declara como constante numerica con nombre -- `durationMs: 480`, `const HERO_FADE_MS = 420` -- sin derivar de motion.durationMs, la misma escala de siete pasos que motion.duration, en numeros. Es el camino por el que una duracion llega al CSS sin pasar por el sistema: el literal de tiempo no aparece hasta que alguien lo interpola (`${X.durationMs}ms`), donde la familia duration-literal ya no puede verlo. Si el valor coincide con un peldano (0, 100, 200, 320, 480, 700, 2100 ms), lee motion.durationMs.<paso> -- un numero que hoy vale lo mismo deja de valerlo el dia que el token se retoque. Si es un tiempo PROPIO justificado (arte de marca o de escena, coreografia con su porque escrito, reloj o tope de JS que no anima nada), deja ese porque JUNTO a la constante y anade la excepcion a ALLOWLIST. El cero no dispara: es la ausencia de retardo, no un tiempo elegido.",
    "delay-const":
        "este RETARDO llega al CSS sin pasar por el sistema. Desde la critica externa #16 hay escala para el: motion.staggerMs, tres peldanos (tight 60, base 80, loose 110) derivados del censo de lo que este repo ya escribia -- no de motion.durationMs, que es la escala de cuanto tarda algo, no de cuando empieza. Dos formas caen aqui. (1) Una TABLA MULTILINEA de tiempos con los numeros sueltos en sus renglones: escribe la cascada como suma de peldanos (`PASO.base + 2 * PASO.tight`), que ademas deja a la vista que pieza va pegada a la anterior y cual se despega. (2) Un campo o constante llamado `delay` con un numero literal: si es un paso de escalonado, lee el peldano; si es un DESFASE DE FASE de un bucle ambiental -- numeros deliberadamente irregulares para que dos piezas vecinas no laten a la vez, como las estrellas del pie o los destellos de Sol --, no tiene peldano posible y no debe tenerlo: deja el porque JUNTO a la declaracion y anade la excepcion a ALLOWLIST. El cero no dispara: es la ausencia de retardo, no un tiempo elegido.",
    "radius-literal":
        "un border-radius literal nuevo usa un token de src/theme/tokens/radius.ts en vez de un numero escrito a mano (seis peldanos: xs 2px, sm 4px, md 8px, lg 0.75rem, xl 1rem, full 9999px). Los PORCENTAJES entran en esta familia desde la critica externa #18: un `border-radius: 50%` es la otra forma de escribir un circulo, y en este repo un circulo se pide con radius.full -- lo hacen Sol, Wormhole, Contact, Journey, Story y el Navbar. Si el porcentaje NO es un circulo sino una forma organica de ocho valores (`a b c d / e f g h`), ningun peldano puede expresarla: es arte, deja el porque JUNTO a la declaracion y anade la excepcion a ALLOWLIST. El cero no dispara: es la ausencia de radio, no un radio elegido.",
    "spacing-literal":
        "este espaciado (padding, margin o gap) se escribe como literal rem/px/em fuera de src/theme/tokens/, el unico sitio donde una medida de separacion nace en este repo (regla 17 de RULES.md, la misma que color-literal y radius-literal: las familias de movimiento son la 48). Lee el peldano de `theme.data.space` -- diez pasos: 0, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4 y 6 rem --, y comprueba antes si tu valor YA es uno de ellos: un literal que hoy vale lo mismo que el token deja de valerlo el dia que la escala se retoque, y el CSS renderizado no distingue los dos casos (task/lessons.md, 2026-08-12). Dentro de un `clamp()` la familia mira los DOS extremos, a proposito y al reves que font-size-literal: un tramo fluido de espaciado sigue teniendo suelo y techo fijos, y el patron que mas se repite en este repo es justamente el techo leyendo el token y el suelo escrito a mano. Si la medida NO puede salir de la escala -- relativa al texto que la contiene (`em`), contrapartida exacta de una caja de 1px como en VisuallyHidden, o un lienzo sin tema como la imagen Open Graph --, deja el porque JUNTO a la declaracion y anade la excepcion a ALLOWLIST. El cero no dispara: no separar no es una separacion elegida.",
    "font-size-literal":
        "este tamano de fuente se escribe como literal (rem/px/em) fuera de src/theme/tokens/, el unico sitio donde un tamano nace en este repo (regla 48). Si coincide con un peldano de type.scale (deckClosing, display, h1, h2, h3, wordmark, h5, deckBody, body, bodySm, caption, overline), lee `theme.data.type.scale.<peldano>.size` -- un literal que hoy vale lo mismo deja de valerlo el dia que el token se retoque, y el CSS renderizado no distingue los dos casos (task/lessons.md, 2026-08-12). Si NO coincide con ninguno, la pregunta es de diseno antes que de codigo: o la pieza baja al peldano vecino, o el tamano merece un peldano propio con su nombre semantico y su docblock (precedente: `wordmark`, el rotulo de marca, critica #15). La letra que crece con el lienzo sale de `type.canvas`. `1em` se exime, porque es heredar, no elegir.",
    "line-metrics-literal":
        "este interlineado o tracking se escribe a mano fuera de src/theme/tokens/. Si el texto usa un rol de type.scale, lee su lineHeight o su letterSpacing. Si es una letra de materia (papel, serigrafia, pixel) con metrica propia, anade la excepcion a ALLOWLIST con el porque.",
    "z-index-literal":
        "esta capa se escribe como entero literal fuera de src/theme/tokens/zIndex.ts, donde viven los siete roles del sistema (base 0, raised 10, stickyNav 100, dropdown 200, overlay 900, modal 1000, toast 1100). Si la pieza compite con una capa FLOTANTE del documento -- por encima del navbar, de un desplegable, de un modal -- lee el peldano que nombra ese rol: escribir un numero al lado de esa escala es apostar a ciegas contra ella. Si es solo el orden de dos o tres hermanos DENTRO de una misma pila (contenido por delante de su fondo decorativo, valores 1-3), es el patron ya sancionado 16 veces en el repo: deja el porque JUNTO a la declaracion y anade la excepcion a ALLOWLIST -- pero comprueba antes que el ancestro tenga su propio contexto de apilamiento, porque si no, ese 1 local compite de verdad con toda la pagina. El cero NO se exime aqui, al reves que en radius/duration: `z-index: 0` es zIndex.base, un peldano real.",
    "color-literal":
        "este color se escribe como literal (oklch/rgb/hsl/hexadecimal) fuera de src/theme/tokens/, el unico sitio donde un color nace en este repo (regla 17 de RULES.md, no la 48: las demas familias de este script vigilan movimiento y esta vigila color). Tres preguntas, en este orden. (1) COINCIDE CON UN PELDANO? Compara contra las cinco rampas de tokens/color.ts -- primary, secondary, warning, error, neutral, doce pasos cada una -- y contra los roles de tokens/semantic.ts que las nombran. Si coincide, lee el token: un literal que hoy vale lo mismo deja de valerlo el dia que se retoque la escalera L/CMUL, y el CSS renderizado no distingue los dos casos (task/lessons.md, 2026-08-12). Cuando esta familia nacio, NINGUNO de los 55 literales del repo coincidia; ser el primero es una senal, no un tramite. (2) ES UNA CONVERSION de un token a otra notacion (un hexadecimal para un motor que no entiende oklch(), como la imagen Open Graph o la meta theme-color)? Entonces no es arte: deja escrito de QUE token sale y con que algoritmo se convirtio, porque ese literal no se enterara de que el token cambio. (3) ES ARTE? Entonces es la excepcion que la regla 17 ya declara -- arte de marca con constantes con nombre en su propio modulo *.layers.ts, importadas tal cual y nunca reescritas como valor suelto --: dale nombre, deja el porque JUNTO a la declaracion (que hue/croma no es de rampa, de que mockup o paquete sale) y anade la excepcion a ALLOWLIST. Una mascara (mask-image) no cuenta como color: ahi el blanco es opacidad, no tinte.",
    "kicker":
        "un <*Kicker*> nuevo fuera de Story.tsx/Features.tsx (las dos ramas ya sancionadas, decision D-E del dueno) necesita decidirse con el dueno del producto, igual que el resto de kickers del sitio.",
    "focus-sin-preventscroll":
        "este `focus()` vive en un fichero que ademas desplaza la pagina (scrollTo / scrollIntoView / scrollBy) y no pasa `preventScroll: true`. No es cosmetico: mover el foco a un elemento que no cabe entero en pantalla hace que el navegador desplace para traerlo, y ese desplazamiento CANCELA el barrido suave que el mismo manejador acaba de arrancar -- el P0 de la critica externa #21, donde «Volver arriba» dejaba la pagina en el 94,6 % del recorrido en vez de en el origen. El porque completo, con la medicion, esta en el docblock de `src/components/layout/Navbar/navAnchorFocus.ts`. Escribe `elemento.focus({ preventScroll: true })`: el foco se mueve igual y el navegador sigue haciendo su barrido. Si tu caso es el contrario --un recorrido de teclado DENTRO de un panel, donde traer a pantalla la fila enfocada es justo lo que se quiere--, deja el porque JUNTO a la llamada y anade la excepcion a ALLOWLIST.",
    "numbering":
        'una numeracion decorativa de seccion nueva (number: "0N", o el ordinal String(idx + 1).padStart(2, "0")) fuera de Story.tsx (el UNICO generador sancionado que queda: Journey.tsx retiro el suyo el 2026-08-18, critica externa #11) necesita decidirse igual que el resto -- en Journey fue una decision del dueno, no una limpieza de estilo.',
};

function run() {
    const files = collectFiles();
    const allFindings = files.flatMap(scanFile);

    // Candado por ancla de CONTENIDO (fix de revision #2, ver seccion 4): un
    // hallazgo se suprime SOLO si existe una entrada en ANCHOR_MAP para su
    // misma familia+fichero+contenido-de-linea (rawLine) Y todavia queda
    // presupuesto de apariciones sin consumir para ese contenido exacto. El
    // numero de linea NUNCA participa en la comparacion -- una linea
    // sancionada sigue cubierta aunque se desplace (insertar una linea en
    // blanco arriba, por ejemplo), y un contenido NUEVO nunca queda cubierto
    // por la sola coincidencia de recuento total (ver seccion 4 para el
    // porque de cada uno de los dos bypasses ya cerrados).
    //
    // Se agrupa por familia+fichero+contenido y se consume el presupuesto en
    // orden ascendente de linea (determinista): las primeras `allowed`
    // apariciones de ESE contenido exacto se suprimen, cualquier aparicion
    // extra es un hallazgo nuevo.
    const contentGroups = new Map();
    for (const f of allFindings) {
        const key = anchorKey(f.family, f.file, f.rawLine);
        if (!contentGroups.has(key)) contentGroups.set(key, []);
        contentGroups.get(key).push(f);
    }

    const failures = [];
    const suppressed = [];
    const matchedCountByAnchorKey = new Map();
    for (const [key, findings] of contentGroups) {
        const anchor = ANCHOR_MAP.get(key);
        if (!anchor) {
            failures.push(...findings);
            continue;
        }
        findings.sort((a, b) => a.line - b.line);
        findings.forEach((f, idx) => {
            if (idx < anchor.allowed) {
                suppressed.push({ ...f, reason: anchor.reason });
            } else {
                failures.push(f);
            }
        });
        matchedCountByAnchorKey.set(
            key,
            Math.min(findings.length, anchor.allowed),
        );
    }

    // Allowlist obsoleto: un ancla cuyo contenido ya no aparece HOY tantas
    // veces como su presupuesto (la linea sancionada se borro, se movio de
    // contenido, o se redujo su numero de apariciones) no rompe el gate --
    // reducir o retirar un patron sancionado nunca es un problema -- pero se
    // avisa para que alguien limpie la entrada. Distinto de "hallazgo nuevo
    // sin ancla", que SI rompe el gate (ver arriba).
    const stale = [];
    for (const entry of ALLOWLIST) {
        for (const a of entry.anchors) {
            const key = anchorKey(entry.family, entry.file, a.snippet);
            const allowed = ANCHOR_MAP.get(key)?.allowed ?? a.count ?? 1;
            const matched = matchedCountByAnchorKey.get(key) ?? 0;
            if (matched < allowed) {
                stale.push({
                    family: entry.family,
                    file: entry.file,
                    lines: a.lines ?? [],
                    expected: a.snippet,
                    allowed,
                    matched,
                });
            }
        }
    }

    if (suppressed.length) {
        // Agrupa las anclas suprimidas por (familia, fichero) solo para el
        // resumen en consola, cada motivo con sus lineas -- el candado en si ya opero linea a linea.
        const byGroup = new Map();
        for (const s of suppressed) {
            const key = `${s.family} ${s.file} ${s.reason}`;
            if (!byGroup.has(key))
                byGroup.set(key, {
                    family: s.family,
                    file: s.file,
                    lines: [],
                    reason: s.reason,
                });
            byGroup.get(key).lines.push(s.line);
        }
        console.log(
            "Excepciones sancionadas (allowlist), suprimidas del gate:\n",
        );
        for (const g of [...byGroup.values()].sort((a, b) =>
            a.file.localeCompare(b.file),
        )) {
            console.log(
                `  [${g.family}] ${g.file} -- lineas ${g.lines.sort((a, b) => a - b).join(", ")}. ${g.reason}`,
            );
        }
        console.log("");
    }

    if (stale.length) {
        console.log(
            "Aviso (no bloquea el gate): anclas del allowlist sin hallazgo que las cubra hoy --",
        );
        console.log(
            "la linea sancionada se borro, se movio o su contenido cambio. Revisa si la excepcion",
        );
        console.log("sigue aplicando o si ya se puede retirar del script.\n");
        for (const s of stale) {
            const where = s.lines.length
                ? ` (lineas ${s.lines.join(", ")} al escribir la entrada)`
                : "";
            console.log(
                `  [${s.family}] ${s.file}${where} -- se esperaban ${s.allowed} aparicion(es) de: ${JSON.stringify(s.expected)}; hoy hay ${s.matched}.`,
            );
        }
        console.log("");
    }

    if (failures.length) {
        console.error(
            `Anti-patrones sin sancionar: ${failures.length} hallazgo(s).\n`,
        );
        for (const f of failures.sort(
            (a, b) => a.file.localeCompare(b.file) || a.line - b.line,
        )) {
            console.error(`  ${f.file}:${f.line}  [${f.family}]  ${f.snippet}`);
        }
        console.error(
            "\nCada hallazgo de arriba pertenece a una familia de RULES.md -- la regla 48 (seccion",
        );
        console.error(
            "Estilos y movimiento) para casi todas, y la 17 (tokens de tema obligatorios) para la de",
        );
        console.error(
            "color -- y esta es la guia especifica de la familia que salio en rojo:\n",
        );
        const familiesInFailures = [
            ...new Set(failures.map((f) => f.family)),
        ].sort();
        for (const familyId of familiesInFailures) {
            const guidance =
                FAMILY_GUIDANCE[familyId] ??
                "revisa la familia correspondiente en RULES.md (regla 48).";
            console.error(`  [${familyId}] ${guidance}`);
        }
        console.error(
            "\nSi el literal/patron es intencional y ya esta justificado con un docblock en el propio",
        );
        console.error(
            "codigo, anade una entrada a ALLOWLIST en scripts/detect-anti-patterns.mjs con el porque.",
        );
        console.error(
            "Si no lo esta, usa el token/vocabulario/patron ya existente.\n",
        );
        process.exitCode = 1;
        return;
    }

    console.log(
        `detect-anti-patterns: sin hallazgos nuevos (${files.length} ficheros escaneados, ${suppressed.length} excepcion(es) sancionada(s) suprimida(s)).`,
    );
    process.exitCode = 0;
}

/**
 * PUNTO DE ENTRADA. `run()` se ejecuta SOLO cuando este fichero se invoca
 * como PROGRAMA -- `node scripts/detect-anti-patterns.mjs`, que es como lo
 * llaman `pnpm run ci` y `.github/workflows/ci.yml` --, y no
 * cuando se IMPORTA como modulo, que es lo que hace su propio test para
 * ejercitar las familias linea a linea sin escanear el repo entero ni pisar
 * el `process.exitCode` del proceso de Vitest.
 *
 * El riesgo obvio de una guarda asi es el contrario del que resuelve: si
 * fallara, el gate pasaria en verde SIN escanear nada, en silencio. Por eso
 * el test que la acompana no comprueba solo las familias -- lanza este script
 * como proceso hijo, igual que lo lanza el gate, y exige ver en su salida el
 * recuento de ficheros escaneados. Una guarda rota deja ese test en rojo
 * antes de poder dejar el gate ciego.
 */
const invocadoComoPrograma =
    typeof process.argv[1] === "string" &&
    path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invocadoComoPrograma) run();

export {
    ALLOWLIST,
    ANCHOR_MAP,
    FAMILIES,
    FAMILY_GUIDANCE,
    anchorKey,
    collectFiles,
    run,
    scanFile,
    stripComments,
};
