# SEO fase 1 — Neiva, títulos unificados y llms.txt — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar `/motos-neiva` como HTML puro generado desde `sucursales.ts`, unificar los
títulos SEO en una sola fuente de verdad, y añadir `llms.txt` — sin tocar ninguna URL
existente ni empeorar ninguna métrica.

**Architecture:** Un script nuevo (`scripts/generar-paginas-ciudad.mjs`) corre en el `build`
después de `prerender-meta.mjs` y escribe `dist/motos-neiva/index.html`: una página sin React,
sin Tailwind y sin JavaScript, con su CSS crítico embebido. Los textos de las rutas fijas se
mueven a `src/lib/seoTexts.ts` para que el prerender y `useSEO` lean los mismos. Vercel sirve
la página desde el filesystem, que gana al rewrite comodín.

**Tech Stack:** Node 24 + esbuild (`cargarTS`, igual que `prerender-meta.mjs`), `node:assert/strict`
como arnés de pruebas (no hay framework de test en el proyecto), React 19 + Vite para el SPA.

**Spec:** `docs/superpowers/specs/2026-11-23-seo-local-neiva-y-techo-pereira-design.md`

## Global Constraints

- **Ninguna URL existente cambia.** Ni un redirect. Solo se añaden URLs.
- **No se tocan los títulos de las 164 fichas de moto** (`| Ibiza Motos Pereira` se queda).
- **No se toca `vercel.json`.** El filesystem de Vercel gana al rewrite `/(.*)`; está
  comprobado en vivo. Los comentarios del repo que dicen lo contrario son falsos y se corrigen.
- **La página de ciudad no usa Tailwind** (`content` solo cubre `index.html` + `src/**`, así que
  purgaría sus clases) **ni el CSS de la app** (145.051 B).
- **Presupuesto por página: ≤ 40 KB de HTML, 0 bytes de JS, 0 peticiones bloqueantes.**
- **`SUCURSALES_ABIERTAS` y los conteos por ciudad se calculan, nunca se escriben a mano.**
- **No se publican conteos de inventario** (se vencen). Solo marcas.
- **No se publican horarios** ni `openingHoursSpecification`: no existe el dato por sede y las
  dos fuentes del repo se contradicen.
- **No se publican cuotas ni tasas.** No se inventan precios: salen de `precios.generado.ts`.
- **No se marca `aggregateRating`.**
- Los `id` de sucursal **no se renumeran ni se reusan** (QR impresos usan `/opinion?s=<id>`).
- CTA principal de la página: WhatsApp del CRM **`573207520113`**, con marca de origen
  `[web/neiva]` en el mensaje preformateado.
- Marcas reales en Neiva, confirmadas contra el CRM: **Honda, Vento y Bajaj**. La página **no
  afirma ni niega** que se puedan encargar Suzuki/AKT/Hero allá.

## Review Focus

Clases de entrada que el diseño implica y que hay que fijar con una prueba (cada línea tiene su
test en la tarea dueña del código):

1. **Sede sin fotos** — `id 23` y `24` tienen `fotos: []`. La tarjeta debe renderizar sin `<img>`
   roto ni `src` vacío. → Tarea 4.
2. **Sede sin `placeUrl`** — `id 23` y `24`. No debe emitirse `sameAs` vacío ni un enlace a Maps
   roto; cae al buscador por nombre+dirección. → Tareas 3 y 4.
3. **Texto de los datos que rompe HTML o JSON** — tildes, `&`, apóstrofes en nombres de asesor.
   Debe escaparse en el HTML y en el JSON-LD por separado. → Tarea 4.
4. **Ciudad sin sedes abiertas** — si todas quedaran `cerrado-temporal`, no se debe generar una
   página vacía: el generador la salta. → Tarea 3.
5. **Presupuesto excedido** — si el HTML pasa de 40 KB, el build debe **fallar**, no publicar una
   página gorda en silencio. → Tarea 5.

---

## File Structure

| Archivo | Responsabilidad |
|---|---|
| `app/src/lib/seoTexts.ts` | **Modificar.** Única fuente de títulos/descripciones, incluidas las rutas fijas |
| `app/scripts/check-seotexts.mjs` | **Modificar.** Pruebas unitarias de los textos |
| `app/scripts/prerender-meta.mjs` | **Modificar.** `FIJAS` deja de tener textos propios y lee de `seoTexts` |
| `app/src/pages/{SucursalesPage,FinancingPage,AppointmentPage,OpinionPage,TermsPage,Home}.tsx` | **Modificar.** `useSEO` consume `RUTAS_FIJAS` |
| `app/public/llms.txt` | **Crear.** Carril para robots de IA |
| `app/scripts/paginas-ciudad/datos.mjs` | **Crear.** Funciones puras: selección de sedes, deduplicación, nodos JSON-LD |
| `app/scripts/paginas-ciudad/plantilla.mjs` | **Crear.** Armado del HTML + CSS crítico |
| `app/scripts/generar-paginas-ciudad.mjs` | **Crear.** Punto de entrada del build; escribe el `dist` |
| `app/scripts/check-paginas-ciudad.mjs` | **Crear.** Pruebas unitarias de `datos.mjs` y `plantilla.mjs` |
| `app/scripts/verify-prerender.mjs` | **Modificar.** Aserciones de integración sobre `dist` |
| `app/package.json` | **Modificar.** Encadenar los scripts nuevos en `build` |
| `app/src/sections/Footer.tsx` | **Modificar.** Enlace a `/motos-neiva` |
| `app/src/pages/SucursalesPage.tsx` | **Modificar.** Enlace a `/motos-neiva` (hub) |
| `app/src/data/sucursales.ts` | **Modificar.** Campo opcional `nombreGoogle?: string` |

---

### Task 1: Una sola fuente de verdad para los textos de las rutas fijas

Arregla el hallazgo 6 del diseño: hoy `prerender-meta.mjs` escribe un título en el HTML crudo y
`useSEO` otro distinto cuando corre el JS, en **las cinco** rutas fijas.

**Files:**
- Modify: `app/src/lib/seoTexts.ts`
- Modify: `app/scripts/check-seotexts.mjs`
- Modify: `app/scripts/prerender-meta.mjs:131-142` (el array `FIJAS`)
- Modify: `app/src/pages/Home.tsx`, `SucursalesPage.tsx`, `FinancingPage.tsx`,
  `AppointmentPage.tsx`, `OpinionPage.tsx`, `TermsPage.tsx`

**Interfaces:**
- Produces: `RUTAS_FIJAS: Record<string, { title: string; description: string }>` exportado de
  `src/lib/seoTexts.ts`, con claves `/sucursales`, `/financiamiento`, `/citas`, `/opinion`,
  `/terminos`, `/marca/todas`, y `HOME_SEO: { title, description }`.
- Consumes: `SUCURSALES_ABIERTAS` de `@/data/sucursales`, `WORKSHOP_BOOKING_ENABLED` de `@/lib/config`.

- [ ] **Step 1: Escribir las pruebas que fallan en `check-seotexts.mjs`**

```js
// Las rutas fijas existen y traen los dos textos.
const RUTAS = ['/sucursales', '/financiamiento', '/citas', '/opinion', '/terminos', '/marca/todas'];
for (const r of RUTAS) {
  const t = seo.RUTAS_FIJAS[r];
  assert.ok(t, `falta RUTAS_FIJAS["${r}"]`);
  assert.ok(t.title.length > 20 && t.title.length <= 65, `${r}: title fuera de 20-65 caracteres`);
  assert.ok(t.description.length > 70 && t.description.length <= 160, `${r}: description fuera de 70-160`);
  assert.match(t.title, /Ibiza Motos/, `${r}: el title no nombra la marca`);
}

// Los textos del HTML crudo son los FUERTES: con tildes y con ciudad.
assert.match(seo.RUTAS_FIJAS['/sucursales'].title, /Neiva/);
assert.match(seo.RUTAS_FIJAS['/financiamiento'].title, /Financiación/);
assert.match(seo.RUTAS_FIJAS['/financiamiento'].title, /Pereira/);
assert.match(seo.RUTAS_FIJAS['/terminos'].title, /Términos/);

// Ninguno puede quedarse sin tildes por venir de un .mjs: se prohíben las versiones mochas.
for (const r of RUTAS) {
  assert.doesNotMatch(seo.RUTAS_FIJAS[r].title, /Terminos|tecnico|Financiacion|opinion /,
    `${r}: title sin tildes`);
}

// /citas NO puede prometer agendar mientras el taller esté apagado por flag.
assert.doesNotMatch(seo.RUTAS_FIJAS['/citas'].title, /Agenda|Reserva/i,
  '/citas promete agendar y WORKSHOP_BOOKING_ENABLED es false');

assert.match(seo.HOME_SEO.title, /Pereira/);
assert.match(seo.HOME_SEO.description, /Neiva/);
```

- [ ] **Step 2: Correr y ver que falla**

Run: `cd app && node scripts/check-seotexts.mjs`
Expected: FAIL con `falta RUTAS_FIJAS["/sucursales"]`

- [ ] **Step 3: Añadir `RUTAS_FIJAS` y `HOME_SEO` a `src/lib/seoTexts.ts`**

Los valores salen de los `useSEO` que ya existen (que son los fuertes), **salvo `/citas`**: ahí
gana una versión honesta tipo `Servicio técnico de motos | Ibiza Motos`, porque
`WORKSHOP_BOOKING_ENABLED = false` hace que la página muestre "Próximamente". `/sucursales` y
`HOME_SEO` interpolan `SUCURSALES_ABIERTAS`.

- [ ] **Step 4: Correr y ver que pasa**

Run: `cd app && node scripts/check-seotexts.mjs`
Expected: `check-seotexts: OK`

- [ ] **Step 5: Hacer que `prerender-meta.mjs` lea de ahí**

Reemplazar los textos literales del array `FIJAS` por lecturas de `seo.RUTAS_FIJAS`, dejando las
rutas y la prioridad del sitemap como están. `RUTAS_SOLO_SITEMAP` no cambia.

- [ ] **Step 6: Hacer que las páginas lean de ahí**

Cada `useSEO({...})` pasa a `useSEO({ ...RUTAS_FIJAS['<ruta>'], path: '<ruta>' })`. `Home.tsx`
usa `HOME_SEO`. No se cambia ningún texto en este paso: ya viven en `seoTexts.ts`.

- [ ] **Step 7: Añadir la prueba de integración que impide que vuelvan a separarse**

En `verify-prerender.mjs` — el fix estructural (una sola fuente) ya hace imposible la
divergencia, pero esto la detecta si alguien vuelve a escribir un literal:

```js
// --- El HTML crudo trae EXACTAMENTE el texto de seoTexts, no una copia mocha ---
const salidaSeo = join(mkdtempSync(join(tmpdir(), 'verify-seo-')), 'seoTexts.mjs');
buildSync({ entryPoints: ['src/lib/seoTexts.ts'], bundle: true, format: 'esm',
            platform: 'node', outfile: salidaSeo, logLevel: 'silent' });
const { RUTAS_FIJAS } = await import(pathToFileURL(salidaSeo).href);

for (const [ruta, texto] of Object.entries(RUTAS_FIJAS)) {
  const dir = ruta.replace(/^\//, '');
  if (!existsSync(join(DIST, dir, 'index.html'))) continue;
  assert.equal(titulo(leer(dir)), texto.title,
    `${ruta}: el titulo del HTML crudo no es el de seoTexts (volvieron a separarse)`);
}
```

- [ ] **Step 8: Correr el build y confirmar que el título fuerte llegó al HTML crudo**

Run: `cd app && npm run build && grep -o '<title>[^<]*</title>' dist/sucursales/index.html`
Expected: build verde y el título contiene `Neiva`

- [ ] **Step 9: Commit**

```bash
git add app/src/lib/seoTexts.ts app/scripts/check-seotexts.mjs app/scripts/prerender-meta.mjs app/scripts/verify-prerender.mjs app/src/pages
git commit -m "fix(seo): una sola fuente de verdad para los titulos de las rutas fijas

El prerender escribia titulos sin ciudad y sin tildes, y useSEO escribia
otros distintos al correr el JS. La unica mencion de Neiva en un titulo
existia solo despues de ejecutar JavaScript.

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 2: `llms.txt`

Lighthouse puntúa Agentic Browsing en 25, en parte por no tenerlo. Se sirve por filesystem igual
que `robots.txt`.

**Files:**
- Create: `app/public/llms.txt`
- Modify: `app/scripts/verify-prerender.mjs`

- [ ] **Step 1: Escribir la prueba que falla en `verify-prerender.mjs`**

```js
// --- llms.txt: Markdown con H1, servido por filesystem ---
assert.ok(existsSync(join(DIST, 'llms.txt')), 'falta dist/llms.txt');
const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
assert.match(llms, /^# /, 'llms.txt no empieza con un H1 de Markdown');
assert.match(llms, /ibizamotos\.co/, 'llms.txt no nombra el dominio');
assert.match(llms, /Neiva/, 'llms.txt no menciona Neiva');
assert.doesNotMatch(llms, /<html|<div/i, 'llms.txt trae HTML: es Markdown');
```

- [ ] **Step 2: Correr y ver que falla**

Run: `cd app && npm run build`
Expected: FAIL con `falta dist/llms.txt`

- [ ] **Step 3: Crear `app/public/llms.txt`**

Markdown que empieza con `# Ibiza Motos`. Contenido: qué es (concesionario multimarca), las
ciudades (las 8, desde la realidad de `sucursales.ts`), las 6 marcas, y la lista de URLs que
importan (`/`, `/sucursales`, `/motos-neiva`, `/financiamiento`, `/marca/<slug>`). Sin precios
—se vencen— y sin cuotas ni tasas.

- [ ] **Step 4: Correr y ver que pasa**

Run: `cd app && npm run build`
Expected: `verify-prerender: OK`

- [ ] **Step 5: Commit**

```bash
git add app/public/llms.txt app/scripts/verify-prerender.mjs
git commit -m "feat(seo): llms.txt para los robots de IA

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 3: Núcleo del generador — sedes y JSON-LD

Funciones puras, sin HTML y sin tocar disco, para poder probarlas solas.

**Files:**
- Create: `app/scripts/paginas-ciudad/datos.mjs`
- Create: `app/scripts/check-paginas-ciudad.mjs`
- Modify: `app/src/data/sucursales.ts` (campo `nombreGoogle?: string`)

**Interfaces:**
- Produces, todas exportadas de `scripts/paginas-ciudad/datos.mjs`:
  - `sedesAbiertasDe(sucursales, ciudad) -> Sucursal[]` — filtra por `ciudad` y excluye
    `estado === 'cerrado-temporal'`.
  - `agruparPorDireccion(sedes) -> Array<{ direccion, lat, lng, marcas: string[], sedes: Sucursal[], placeUrl?, nombreGoogle? }>`
    — un grupo por dirección normalizada (minúsculas, espacios colapsados, sin puntuación), para
    que `id 4` y `id 25` no produzcan dos nodos con la misma dirección.
  - `marcasDe(sedes) -> string[]` — marcas únicas, sin `'Multimarca'`, en orden de aparición.
  - `nombreDealer(grupo, ciudad) -> string` — `nombreGoogle` si existe; si no,
    `Ibiza Motos <marcas unidas por "/"> — <ciudad>, <vía>`, donde `<vía>` son las dos primeras
    palabras de la dirección.
  - `nodosDealer(grupos, ciudad, departamento, site) -> object[]` — un `MotorcycleDealer` por
    grupo, con `@id` `${site}/motos-${slug(ciudad)}#sede-${ids.join('-')}`, `address`, `geo`,
    `telephone`, `parentOrganization: { '@id': site + '/#organization' }`, y `sameAs` **solo si
    hay `placeUrl`**. Sin `openingHoursSpecification`.
  - `urlMaps(grupo) -> string` — `placeUrl` si existe; si no, búsqueda de Google Maps por
    nombre + dirección + ciudad.
  - `slug(texto) -> string` — minúsculas, sin tildes, espacios a guiones.
  - `CIUDADES_CON_PAGINA = ['Neiva']` — la lista de ciudades que llevan página propia. Vive
    aquí para que el generador (Tarea 5) y el sitemap (`prerender-meta.mjs`) lean la misma, sin
    duplicarla. **Solo Neiva en fase 1**: `/motos-pereira` no se publica porque competiría con
    el home, que es la página que hoy rankea para "motos pereira" (spec §5.1).

- [ ] **Step 1: Escribir las pruebas que fallan en `check-paginas-ciudad.mjs`**

Cargar `sucursales.ts` con el mismo `cargarTS`/esbuild que usa `prerender-meta.mjs`, y aserciones
contra los datos reales:

```js
const neiva = d.sedesAbiertasDe(SUCURSALES, 'Neiva');
assert.equal(neiva.length, 6, 'Neiva debe tener 6 sedes abiertas');
assert.deepEqual(d.marcasDe(neiva), ['Honda', 'Vento', 'Bajaj']);

// Santa Rosa tiene 6 sedes pero una esta cerrada temporalmente.
assert.equal(d.sedesAbiertasDe(SUCURSALES, 'Santa Rosa de Cabal').length, 5);

// Review Focus 4: una ciudad inexistente o sin sedes abiertas devuelve vacio, no revienta.
assert.deepEqual(d.sedesAbiertasDe(SUCURSALES, 'Leticia'), []);

// Deduplicacion por direccion: Pereira id 4 (Hero) y id 25 (Multimarca) comparten local.
const gruposPei = d.agruparPorDireccion(d.sedesAbiertasDe(SUCURSALES, 'Pereira'));
assert.equal(gruposPei.length, 4, 'Pereira: 5 sedes en 4 direcciones distintas');
const compartido = gruposPei.find((g) => g.sedes.length === 2);
assert.ok(compartido, 'no se agrupo el local compartido de Calle 26');
assert.deepEqual(compartido.sedes.map((s) => s.id).sort(), [4, 25]);

// Un nodo por grupo, con los campos que Google necesita.
const nodos = d.nodosDealer(d.agruparPorDireccion(neiva), 'Neiva', 'Huila', 'https://ibizamotos.co');
assert.equal(nodos.length, 6);
for (const n of nodos) {
  assert.equal(n['@type'], 'MotorcycleDealer');
  assert.equal(n.address.addressLocality, 'Neiva');
  assert.equal(n.address.addressRegion, 'Huila');
  assert.equal(n.address.addressCountry, 'CO');
  assert.ok(Number.isFinite(n.geo.latitude) && Number.isFinite(n.geo.longitude));
  assert.equal(n.parentOrganization['@id'], 'https://ibizamotos.co/#organization');
  // Horarios: no se publican (ver spec 5.6).
  assert.equal(n.openingHoursSpecification, undefined);
  assert.ok(n.name && !/Eje Cafetero/.test(n.name), 'nombre geograficamente falso en Neiva');
}
assert.equal(new Set(nodos.map((n) => n['@id'])).size, nodos.length, '@id repetidos');

// Review Focus 2: sin placeUrl no se emite sameAs vacio, y urlMaps cae a la busqueda.
const sinFicha = d.agruparPorDireccion(neiva).find((g) => !g.placeUrl);
assert.ok(sinFicha, 'se esperaba al menos un grupo sin ficha de Maps (id 23/24)');
const nodoSinFicha = d.nodosDealer([sinFicha], 'Neiva', 'Huila', 'https://ibizamotos.co')[0];
assert.equal(nodoSinFicha.sameAs, undefined);
assert.match(d.urlMaps(sinFicha), /^https:\/\/(www\.)?google\.com\/maps\//);

assert.equal(d.slug('Santa Rosa de Cabal'), 'santa-rosa-de-cabal');
assert.equal(d.slug('Chinchiná'), 'chinchina');
```

- [ ] **Step 2: Correr y ver que falla**

Run: `cd app && node scripts/check-paginas-ciudad.mjs`
Expected: FAIL — no existe `scripts/paginas-ciudad/datos.mjs`

- [ ] **Step 3: Implementar `datos.mjs` con las firmas del bloque Interfaces**

- [ ] **Step 4: Añadir `nombreGoogle?: string` al `interface Sucursal` y rellenarlo**

Resolver una vez los cuatro enlaces cortos de Maps de Neiva y escribir el nombre que muestra
Google:

```bash
for u in sTs1q4j5cA2XtMGG7 byTk4yT5NnZgzFz59 hbtFi61wzHdMEUTcA qPP7ZQv7Mjd9kDuk7; do
  curl -sIL "https://maps.app.goo.gl/$u" -o /dev/null -w "$u -> %{url_effective}\n"
done
```

Escribir `nombreGoogle` en las sedes `16`, `17`, `18` y `19`. Las `23` y `24` no tienen ficha:
se quedan sin el campo y caen a la fórmula. Si un enlace no resuelve, se deja sin campo — no se
inventa el nombre.

- [ ] **Step 5: Correr y ver que pasa**

Run: `cd app && node scripts/check-paginas-ciudad.mjs`
Expected: `check-paginas-ciudad: OK`

- [ ] **Step 6: Commit**

```bash
git add app/scripts/paginas-ciudad/datos.mjs app/scripts/check-paginas-ciudad.mjs app/src/data/sucursales.ts
git commit -m "feat(seo): nucleo del generador de paginas de ciudad (sedes + JSON-LD)

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 4: La página — HTML y CSS crítico

**Files:**
- Create: `app/scripts/paginas-ciudad/plantilla.mjs`
- Modify: `app/scripts/check-paginas-ciudad.mjs`

**Interfaces:**
- Consumes: todo lo exportado por `datos.mjs` (Tarea 3).
- Produces: `construirPagina({ ciudad, departamento, sedes, marcas, motos, site, waCrm }) -> string`
  (HTML completo, `<!doctype html>` incluido) y `escaparHtml(s)`, `escaparAttr(s)`,
  `jsonLd(obj) -> string` exportados de `scripts/paginas-ciudad/plantilla.mjs`.

- [ ] **Step 1: Escribir las pruebas que fallan**

```js
const html = p.construirPagina({
  ciudad: 'Neiva', departamento: 'Huila',
  sedes: d.sedesAbiertasDe(SUCURSALES, 'Neiva'),
  marcas: ['Honda', 'Vento', 'Bajaj'],
  motos: motorcycles, site: 'https://ibizamotos.co', waCrm: '573207520113',
});

// Legible SIN ejecutar JS: nada de bundle, nada de #root.
assert.doesNotMatch(html, /<script(?![^>]*application\/ld\+json)/i, 'la pagina carga JS');
assert.doesNotMatch(html, /id="root"/, 'la pagina trae el cascaron del SPA');
assert.doesNotMatch(html, /<link[^>]*stylesheet[^>]*assets\//, 'enlaza el CSS de 145 KB de la app');

// Lo que Google tiene que poder leer de entrada.
assert.match(html, /<h1[^>]*>[^<]*Neiva/, 'falta el H1 con la ciudad');
assert.match(html, /<html lang="es"/);
assert.match(html, /rel="canonical" href="https:\/\/ibizamotos\.co\/motos-neiva"/);
for (const s of d.sedesAbiertasDe(SUCURSALES, 'Neiva')) {
  assert.ok(html.includes(p.escaparHtml(s.direccion)), `falta la direccion de la sede ${s.id}`);
}

// Honestidad: nombra las 3 marcas reales y NO promete las otras 3 en Neiva.
for (const m of ['Honda', 'Vento', 'Bajaj']) assert.match(html, new RegExp(m));
assert.doesNotMatch(html, /Suzuki.{0,40}en Neiva|AKT.{0,40}en Neiva|Hero.{0,40}en Neiva/i);

// No se publica inventario que se vence, ni horarios, ni tasas.
assert.doesNotMatch(html, /\b167\b|unidades disponibles/, 'publica conteos de inventario');
assert.doesNotMatch(html, /\d{1,2}:\d{2}\s*(a\.?m|p\.?m|AM|PM)/, 'publica horarios');
assert.doesNotMatch(html, /\d[,.]\d{1,2}\s*%/, 'publica tasas');

// CTA al WhatsApp del CRM con marca de origen.
assert.match(html, /wa\.me\/573207520113/);
assert.match(html, /web(%2F|\/)neiva/i, 'el mensaje del CTA no trae la marca de origen');

// JSON-LD: valido, 6 dealers, FAQ y breadcrumb. Y NUNCA el dealer de Pereira.
const bloques = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((m) => JSON.parse(m[1]));
const tipos = bloques.flatMap((b) => (Array.isArray(b['@graph']) ? b['@graph'] : [b])).map((b) => b['@type']);
assert.equal(tipos.filter((t) => t === 'MotorcycleDealer').length, 6);
assert.ok(tipos.includes('FAQPage'));
assert.ok(tipos.includes('BreadcrumbList'));
assert.doesNotMatch(html, /#dealer-main/, 'copia el MotorcycleDealer de Pereira');

// Review Focus 1: las sedes sin fotos (23 y 24) no dejan un <img> roto.
assert.doesNotMatch(html, /<img[^>]*src=""/);
assert.doesNotMatch(html, /src="undefined"/);
// Primera imagen eager, el resto lazy; y todas con dimensiones (cero CLS).
for (const tag of html.match(/<img[^>]*>/g) ?? []) {
  assert.match(tag, /width="\d+"/, `img sin width: ${tag}`);
  assert.match(tag, /height="\d+"/, `img sin height: ${tag}`);
  assert.match(tag, /alt="[^"]+"/, `img sin alt: ${tag}`);
}

// Review Focus 3: el escapado es correcto en HTML y en JSON por separado.
assert.equal(p.escaparHtml('Tom & "Jerry" <b>'), 'Tom &amp; "Jerry" &lt;b&gt;');
assert.equal(p.escaparAttr('a"b&c'), 'a&quot;b&amp;c');
assert.doesNotMatch(p.jsonLd({ n: '</script><script>x' }), /<\/script><script>/);
```

- [ ] **Step 2: Correr y ver que falla**

Run: `cd app && node scripts/check-paginas-ciudad.mjs`
Expected: FAIL — no existe `plantilla.mjs`

- [ ] **Step 3: Implementar `plantilla.mjs`**

Secciones en el orden de la spec §5.3: header estático, H1, entradilla (las 3 marcas reales y
que Neiva es territorio Vento), marcas con enlace a `/marca/<slug>`, las 6 tarjetas de sede,
financiación con enlace a `/financiamiento`, motos destacadas (`featured` cuya `brand` esté en
`marcas`) con enlace a `/moto/:id`, FAQ, CTA, enlaces cruzados a `/sucursales` y `/`.

CSS crítico **embebido en un `<style>` del `<head>`**, ~6 KB, con los tokens de marca `#CC4A12`,
`#F58634`, `#f9c846`, `#000000`. Fuentes con el mismo patrón no bloqueante de `index.html`
(`media="print" onload="this.media='all'"`) y fallback de sistema. `JSON.stringify` + escape de
`<` a `<` para el JSON-LD.

- [ ] **Step 4: Correr y ver que pasa**

Run: `cd app && node scripts/check-paginas-ciudad.mjs`
Expected: `check-paginas-ciudad: OK`

- [ ] **Step 5: Commit**

```bash
git add app/scripts/paginas-ciudad/plantilla.mjs app/scripts/check-paginas-ciudad.mjs
git commit -m "feat(seo): plantilla HTML de la pagina de ciudad, sin JS y con CSS critico embebido

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 5: Enganchar al build, al sitemap y a la verificación

**Files:**
- Create: `app/scripts/generar-paginas-ciudad.mjs`
- Modify: `app/package.json` (script `build`)
- Modify: `app/scripts/prerender-meta.mjs` (sitemap)
- Modify: `app/scripts/verify-prerender.mjs`

**Interfaces:**
- Consumes: `datos.mjs` y `plantilla.mjs`.
- Produces: `dist/motos-neiva/index.html`, y `CIUDADES_CON_PAGINA = ['Neiva']` exportado de
  `scripts/paginas-ciudad/datos.mjs` para que `prerender-meta.mjs` las meta en el sitemap sin
  duplicar la lista.

- [ ] **Step 1: Escribir las pruebas de integración que fallan en `verify-prerender.mjs`**

```js
// --- Pagina de ciudad: Neiva ---
assert.ok(existsSync(join(DIST, 'motos-neiva', 'index.html')), 'falta dist/motos-neiva');
const neivaHtml = leer('motos-neiva');
assert.notEqual(titulo(neivaHtml), titulo(home), 'motos-neiva repite el titulo del home');
assert.match(titulo(neivaHtml), /Neiva/);
assert.doesNotMatch(neivaHtml, /id="root"/, 'motos-neiva trae el cascaron del SPA');

// Review Focus 5: el presupuesto se hace cumplir, no se sugiere.
const KB = Buffer.byteLength(neivaHtml, 'utf8') / 1024;
assert.ok(KB <= 40, `motos-neiva pesa ${KB.toFixed(1)} KB y el presupuesto son 40 KB`);

// Esta en el sitemap, una sola vez.
assert.ok(locs.includes('https://ibizamotos.co/motos-neiva'), 'falta /motos-neiva en el sitemap');

// Y no se piso ninguna pagina que ya existia.
assert.ok(existsSync(join(DIST, 'moto', '10', 'index.html')));
assert.ok(existsSync(join(DIST, 'sucursales', 'index.html')));
```

Mover el bloque de `locs` del sitemap por encima de estas aserciones si hace falta.

- [ ] **Step 2: Correr y ver que falla**

Run: `cd app && npm run build`
Expected: FAIL con `falta dist/motos-neiva`

- [ ] **Step 3: Implementar `generar-paginas-ciudad.mjs`**

Carga `sucursales.ts`, `motorcycles.ts` y `seoTexts.ts` con `cargarTS`; por cada ciudad de
`CIUDADES_CON_PAGINA` con al menos una sede abierta, escribe
`dist/motos-<slug(ciudad)>/index.html`. Si la ciudad no tiene sedes abiertas, la **salta** y lo
dice por consola (Review Focus 4). Imprime el peso de cada página.

- [ ] **Step 4: Encadenarlo en `build` y meter la ruta en el sitemap**

`package.json`: `"build": "tsc -b && vite build && node scripts/prerender-meta.mjs && node scripts/generar-paginas-ciudad.mjs && node scripts/check-seotexts.mjs && node scripts/check-paginas-ciudad.mjs && node scripts/verify-prerender.mjs"`.

En `prerender-meta.mjs`, añadir las rutas de `CIUDADES_CON_PAGINA` a `entradas` del sitemap con
prioridad `0.9`. **No se toca `vercel.json`.**

- [ ] **Step 5: Corregir los dos comentarios falsos del repo**

En `prerender-meta.mjs` (comentario de `FIJAS`) y en `verify-prerender.mjs`: donde dicen que
`vercel.json` "reescribe antes de tocar el filesystem", aclarar que **el filesystem gana** y que
`/privacidad` y `/eliminacion-datos` se quedan fuera de `FIJAS` por otra razón — para que nadie
"arregle" `vercel.json` creyendo lo contrario.

- [ ] **Step 6: Correr el build completo**

Run: `cd app && npm run build`
Expected: `check-seotexts: OK`, `check-paginas-ciudad: OK`, `verify-prerender: OK`

- [ ] **Step 7: Commit**

```bash
git add app/scripts/generar-paginas-ciudad.mjs app/scripts/prerender-meta.mjs app/scripts/verify-prerender.mjs app/package.json
git commit -m "feat(seo): /motos-neiva en el build, el sitemap y la verificacion

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

### Task 6: Enlaces internos

El hub de localizador reparte autoridad, y un enlace en el footer está en todo el sitio.

**Files:**
- Modify: `app/src/sections/Footer.tsx:206` (junto a "Ver sucursales")
- Modify: `app/src/pages/SucursalesPage.tsx` (cerca del filtro de ciudades)

- [ ] **Step 1: Añadir el enlace en el footer**

Un `<Link to="/motos-neiva">` con texto que nombre la ciudad (p. ej. "Motos en Neiva"), con el
mismo estilo que el "Ver sucursales" vecino.

- [ ] **Step 2: Añadir el enlace en `/sucursales`**

Al filtrar o mostrar Neiva, un enlace visible a `/motos-neiva`. Que no estorbe el filtro que ya
funciona.

- [ ] **Step 3: Verificar que el SPA sigue compilando y los enlaces existen**

Run: `cd app && npm run build && npm run lint`
Expected: build verde y lint sin errores nuevos

- [ ] **Step 4: Commit**

```bash
git add app/src/sections/Footer.tsx app/src/pages/SucursalesPage.tsx
git commit -m "feat(seo): enlaces internos a /motos-neiva desde el footer y el hub de sucursales

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>"
```

---

## Verificación final antes de publicar

No es una tarea de código: es la compuerta de la spec §8. Ninguno de estos pasos se salta.

- [ ] `cd app && npm run build` verde, con los tres `check`/`verify` en OK.
- [ ] `grep -c "root" dist/motos-neiva/index.html` → la página **no** trae el cascarón del SPA.
- [ ] Las 6 direcciones de Neiva y el JSON-LD están en el HTML crudo (sin ejecutar JS).
- [ ] El HTML crudo de `/sucursales` ya dice "Neiva" en el `<title>`.
- [ ] JSON-LD validado en el Rich Results Test: `MotorcycleDealer` × 6 + `FAQPage`.
- [ ] `git status` limpio (el CLI de Vercel sube el disco tal cual).
- [ ] **Preview primero:** `vercel deploy` (sin `--prod`). Comprobar en esa URL que
      `/motos-neiva` responde 200 con su HTML propio y que `/llms.txt` devuelve Markdown.
- [ ] Lighthouse móvil en `/motos-neiva` y en `/`: mediana de 5 corridas, y `/` sin regresión
      según §6.1 de la spec (LCP ≤ base + 100 ms, CLS ≤ base + 0,01, TBT ≤ base + 50 ms).
      Línea base de `/sucursales` del 2026-11-23: SEO 100, Buenas prácticas 100,
      Accesibilidad 84, Agentic Browsing 25.
- [ ] Solo entonces: `vercel --prod --yes`.
- [ ] Enviar `/motos-neiva` a indexar en Search Console y volver a enviar el `sitemap.xml`.
