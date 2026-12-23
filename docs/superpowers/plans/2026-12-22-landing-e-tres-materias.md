# Landing E · Tres materias: plan de implementación

**Estado:** aprobado por el dueño el 2026-12-22, con las recomendaciones D1-D5. Fases 0-5 hechas en `feature/landing-e`; falta borrar el arte antiguo, que espera el visto bueno del dueño, y la fase 6.

**Objetivo:** sustituir el diseño de la home por E (papel = aprender, serigrafía = imaginar, pixel = jugar), en claro y oscuro, en español e inglés, sin perder funciones, SEO ni accesibilidad.

**Referencias aprobadas:** Penpot, página «Portada», tableros «E · Tres materias» y «E · Tres materias · oscuro»; prototipo en `task/prototipo-e/` (`index.html`, `en.html`, `estilos.css`). El prototipo fija el aspecto; su código no se copia tal cual.

---

## 1. Qué cambia de fondo

Hoy cada sección tiene dos implementaciones, una por tema: tarjetas en claro y decks de diapositivas en oscuro. E tiene **un solo árbol**: el tema cambia tintas e imágenes, no la estructura. Eso permite retirar los decks, el solape de 100dvh entre secciones y buena parte de los hooks de scroll.

| Pieza | Hoy (líneas sin tests) | Con E |
| --- | --- | --- |
| `sections/` Hero, Story, Journey, Features, Contact | 16.033 | se reescriben con un solo árbol |
| `scenes/` (8 carpetas) | 5.887 | se retiran; las sustituyen capas de imagen por sección |
| Parallax | `useSceneParallax`, `useParallaxLayers`, `usePointer` | CSS `animation-timeline`, sin JS |
| Decks | `useSlideDeck`, `useDeckFit`, `useSectionProgress` | se retiran si nadie más los usa |

Fuera de `sections/` y `scenes/` hay **32 ficheros** que mencionan esas carpetas (tokens, hooks, tests transversales, scripts). No basta con cambiar las secciones.

**Se conserva:** export estático, rutas ES/EN, i18next, metadatos y JSON-LD, `ThemeProvider` con `data-theme` y su script previo al pintado, formulario de Contacto (validación, `mailto:` con límite, copiar dirección), `useFragmentLanding`, `useActiveSection`, `SkipLink`, páginas legales y 404.

## 2. Lo que el prototipo aún no cumple

Medido hoy sobre `task/prototipo-e/` (tamaño en disco de las imágenes de cada tema).

| Límite del repo (`PRE-LAUNCH-QA.md` §4) | Prototipo | Qué hacer |
| --- | --- | --- |
| Primera visita, claro, escritorio: ≤1,5 MB | 2,58 MB si se recorre entera; portada sola, 1,35 MB | Bajar portada y página (fase 1) |
| Página entera, oscuro, móvil: ≤3 MB | 2,51 MB en imágenes | Cumple; añadir variantes de 640 px |
| Imagen individual: ≤400 KB | `r_rings` 400.830 B | Rehacer aros y plancha rosa como SVG o CSS |
| Fuentes críticas: ≤100 KB | 107.840 B (4 familias, subconjunto latin) | Fijar el peso de Bricolage o recortar glifos |
| JS de la home: ≤290.000 B brotli | sin medir en React; hoy 259.430 B | Debería bajar al retirar decks; se confirma con `pnpm measure:js` |

`r_rings` y `r_flood` suman 760 KB y son formas geométricas: es el mayor ahorro.

**Navegadores:** `animation-timeline` funciona desde Chrome 115, Safari 26 y Firefox 159 ([datos de MDN](https://github.com/mdn/browser-compat-data/blob/main/css/properties/animation-timeline.json)). En versiones anteriores la página se ve completa y quieta. Es decorativo, así que no se añade alternativa en JS.

**Contenido que el prototipo no tiene y la landing sí:** subtítulo del hero, frase de apoyo de Story, cuatro reflexiones de los pilares, enlace a la comunidad, cita de Viaje, formulario y nota de privacidad de Contacto, dos partes de «¿Qué es VoidToInfinite?» y los grupos «Más» del menú (enlace al SDK, etc.).

## 3. Decisiones del dueño

Se aplica la recomendación salvo que digas otra cosa.

| # | Decisión | Recomendación | Alternativa |
| --- | --- | --- | --- |
| D1 | Contenido que falta en E | Conservar formulario, privacidad, comunidad, cita de Viaje, «Qué es» completo y grupos del menú. Retirar subtítulo del hero, frase de apoyo y las cuatro reflexiones | Conservarlo todo (página más larga, hay que diseñar dónde va) |
| D2 | Titulares ingleses | «Learn / Imagine / Play» | Mantener «Learning / Imagination / Gaming» y reducir el cuerpo de letra |
| D3 | Sistema con «reducir transparencia» | Mantener el glass, con más opacidad (0,68 → 0,88) en ese caso. Es tu configuración actual | Respetarlo del todo: tú verías la barra opaca |
| D4 | Salida a producción | Una rama, una PR y un solo merge. Mezclar secciones nuevas y viejas no es publicable | Ruta oculta `/e` en `main` mientras se construye: más código duplicado |
| D5 | Suelo de calidad ≥88 | Ronda de crítica antes del merge; si baja de 88, no se fusiona | Aceptar una bajada temporal |

## 4. Arquitectura

- **Tema:** los roles de color salen de `src/theme/tokens/` como variables CSS en `:root[data-theme]`. Las secciones no leen el tema en React. Desaparece la rama clara que hoy se monta antes de corregirse en oscuro.
- **Imágenes por tema:** cada par lleva las dos `<img loading="lazy">`; la inactiva queda en `display: none` y no se descarga. En fondos CSS, una variable por imagen bajo `data-theme`. La precarga de la imagen principal sigue en el script de arranque, que ya distingue tema.
- **Capas:** un componente `Layer` (posición, ancho, deriva, `aria-hidden`) y datos en `*.layers.ts`, como ya hace el repo.
- **Movimiento:** solo `transform`/`translate`, dentro de `prefers-reduced-motion: no-preference` y `@supports`. Nada de `scroll-snap`.
- **Orden de página:** Hero, Story, Features (Aprende, pilares, Imagina, declaración, Juega), Journey, Contact, About. Cambia respecto a hoy, donde Journey va antes que Features: hay que reordenar `NAV_GROUPS`.
- **Anclas:** no cambian (`#story`, `#journey`, `#features`, `#contact`, `#about`, `#feature-*-title`). Los enlaces existentes siguen funcionando.
- **Estilos:** styled-components, por convención del repo. Sin dependencias nuevas.

## 5. Fases

Rama `feature/landing-e` desde `origin/main`. Cada fase acaba con los tests de lo tocado en verde y revisión en navegador en claro y oscuro. El sitio queda a medias dentro de la rama hasta la fase 6.

### Fase 0 · Arranque

- [x] Decidir D1-D5.
- [x] Másteres usados por E en `assets/landing-e/` (77 ficheros, 6,9 MB) y su exportación en `assets/landing-e/exporta.py`. Los guiones con los que se dibujaron siguen en `task/prototipo-e-fuentes/`, fuera de git: son iteraciones sueltas con rutas temporales.
- [x] JS de la home antes de E: 259.513 B brotli (`pnpm measure:js`, 2026-12-22).
- [x] LCP de la landing actual: 8,9 s en las tres pasadas de Lighthouse móvil (2026-12-22). La crítica de la landing actual no se repitió.

**Hecho cuando:** hay base medida y el arte se puede exportar desde el repo.

### Fase 1 · Arte dentro de presupuesto

- [x] Tintas a un solo color y cuatro niveles de alfa, sin pérdida. Baja tanto que no hizo falta SVG: `hero-aros` pasa de 400.830 a 39.010 B y `hero-plancha` de 359.694 a 69.564 B. El grano de las planchas es ahora un azulejo de 6.520 B sobre color CSS.
- [x] Exportar a `public/e/{claro,oscuro,comun}/`. Sin variantes de 640 y 1024: el tema entero pesa menos que el límite y ningún fichero llega a 70 KB.
- [x] Presupuesto de las tres carpetas en `assets-budget.test.ts`. `check-dark-art-weight.mjs` vigila el arte antiguo y se adapta al retirarlo (fase 5).

**Medido:** página en claro 931.968 B y en oscuro 1.004.004 B (suma de `public/e/`); portada, 279.842 y 281.856 B. Comparado con el prototipo a 1440 px en los dos temas: el grano se ve algo más fino, lo demás coincide.

**Hecho cuando:** portada ≤400 KB por tema, página clara ≤1,5 MB, ninguna imagen >400 KB, y el resultado se compara a ojo con Penpot.

### Fase 2 · Tokens, tema y fuentes

- [x] Paletas clara y oscura de E en `tokens/color.ts` y `semantic.ts`, en OKLCH, con el contraste medido de cada par.
- [x] Variables CSS en `GlobalStyles.tsx`; `theme-color` nuevo en `resolveTheme.ts` y `rootMetadata.ts`.
- [x] Bricolage Grotesque, Anton y Jersey 10 con `next/font`, ≤100 KB en la ventana crítica. Retirar JetBrains Mono si queda sin uso.
- [x] `check-text-contrast.mjs` deja de leer `features.layers.ts` y lee los pares nuevos.

**Hecho cuando:** legales y 404 se leen bien con la paleta nueva en los dos temas.

### Fase 3 · Barra y pie

- [x] Barra glass flotante en `Navbar`, con `LanguageSelector` y `ThemeToggle` actuales restilizados. Se conservan grupos «Más», hoja móvil, foco y sección activa.
- [x] Contraste de la barra sobre el peor fondo: luna, sol y bosque.
- [x] `Footer` y `BackToTop` con el estilo nuevo; retirar `sectionBeam` y `starField`.
- [x] Menú «Más» y hoja móvil, resueltos en código con los tokens de E: no pasaron por Penpot.

**Hecho cuando:** teclado, 320 px, texto al 200 % y ambos idiomas pasan.

### Fase 4 · Secciones

Una por commit, en este orden. Cada una sustituye a la anterior y borra su rama por tema, su deck y sus tests.

- [x] **Hero:** 36 · 27 · 36, un solo `h1` legible como «Void To Infinite».
- [x] **Story:** historia y pilares como notas.
- [x] **Features:** hoja, lámina, declaración y nivel.
- [x] **Journey:** cartel y mapa como `<ol>`.
- [x] **Contact y About:** el formulario, sus errores y el estado enviado se resolvieron en código; no pasaron por Penpot.

**Hecho cuando:** cada sección coincide con el prototipo a 1440, 1024, 768, 375 y 320 px en los dos temas.

### Fase 5 · Limpieza

- [x] Retirar `scenes/`, hooks, tokens de movimiento y claves i18n sin consumidor. Buscar cada nombre también en comentarios (regla 16).
- [x] Simplificar `useThemeScrollReset` y `useReloadLanding`: existen porque los temas miden distinto, y en E miden igual. Retirarlos solo si una prueba lo confirma.
- [x] Retirar el arte antiguo de `public/` tras comprobar que nada lo usa. **Es un borrado: se te enseña la lista antes.**
- [x] Reescribir `check-site-surfaces.mjs` para E (9.640 líneas, con 95 menciones a los decks). Conservar las familias que siguen teniendo sentido: contraste, texto al 200 %, sin desbordes.
- [x] Actualizar `DESIGN.md`, `PRODUCT.md`, `CLAUDE.md` §4-5 y las reglas 4 y 6 de `RULES.md`; imagen social (`opengraph-image.tsx`).

**Hecho cuando:** no queda código sin consumidor y `pnpm run ci` pasa.

### Fase 6 · Verificación y salida

- [x] `pnpm run ci`, `pnpm build` y `pnpm measure:js`, con censos win32 y linux resellados.
- [ ] LCP <2,5 s en perfil móvil lento, los dos temas.
- [ ] Chrome, Firefox y Safari; un móvil físico; lector de pantalla. Lo que requiera tu equipo se anota en `docs/qa-3d-pendiente.md`.
- [ ] Sin JavaScript: contenido y navegación completos.
- [ ] Comparar `<title>`, descripción, canónicas, hreflang, sitemap y JSON-LD con la base: sin cambios no buscados.
- [x] Ronda de crítica, máximo 60 minutos. Suelo: 88. Tercera ronda (2026-12-23): 92, sin P0 ni P1. Cuarta (2026-12-23, con `/que-es`): 92, sin P0 y un P1 arreglado después; los P2 y P3 se arreglaron tras ella. Quinta (2026-12-23, sobre `35721f8`, con esos arreglos): 91,1, sin P0 ni P1; sus P2 se arreglaron después, sin ronda nueva.
- [ ] PR con vista previa de Vercel; merge solo con tu visto bueno.

**Vuelta atrás:** revertir el merge. Al ser un sitio estático sin datos, no hay migración que deshacer.

## 6. Riesgos

| Riesgo | Señal | Respuesta |
| --- | --- | --- |
| El arte pierde carácter al bajar de peso | Comparación con Penpot en la fase 1 | Subir el límite de esa pieza y bajar otra, contigo delante |
| La mezcla de capas va lenta en móvil | Fotogramas en un móvil real (sin probar aún) | Fundir capas en una imagen en pantallas pequeñas |
| Se pierde un arreglo ya pagado (foco, 200 %, sin JS) | Tests que se borran con las secciones | Antes de borrar cada test, anotar qué comportamiento protege y trasladarlo si aplica |
| La nota baja de 88 | Crítica de la fase 6 | No se fusiona; se decide contigo |
| `main` avanza mientras tanto | Conflictos en la rama | Traer `main` al cerrar cada fase |

## 7. Fuera de alcance

Cambiar textos más allá de D1 y D2, rutas nuevas, analítica, sonido, efectos con puntero y subir a vitest 4.
