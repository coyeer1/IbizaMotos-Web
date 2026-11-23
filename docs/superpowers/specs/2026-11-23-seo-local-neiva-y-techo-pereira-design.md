# SEO local: entrar en Neiva y subir el techo de Pereira

**Fecha:** 2026-11-23
**Sitio:** ibizamotos.co (`app/`, React 19 + TS + Vite, SPA, deploy manual a Vercel)
**Estado:** diseño para aprobación
**Revisado por:** chequeo de constructor (subagente), 2026-11-23 — sus tres correcciones de hecho
están incorporadas y marcadas con ⚠️

---

## 1. Intención y por qué

Hoy la web rankea **entre 3 y 5 en la primera página** para "motos pereira" (venía de la
pestaña 3). El dueño quiere dos cosas:

1. **Top 1 en "motos pereira".**
2. **Existir en "motos neiva" / "neiva motos"**, donde hoy no aparece en absoluto.

Con una condición dura, en sus palabras: *"siempre y cuando solo sean mejoras para subir y
no bajar"*. Nada que pueda costar las posiciones ya ganadas ni los tiempos de carga ya
optimizados. Esa frase es la que resuelve los empates de este documento.

### Diagnóstico con evidencia

| # | Hallazgo | Evidencia |
|---|---|---|
| 1 | **Ninguna página apunta a Neiva.** Cero URLs, títulos o H1 con "Neiva" en el HTML que se sirve. | `grep -rn "Neiva"` en `app/src`: solo `sucursales.ts` (datos) y listas de ciudades |
| 2 | **Las 164 fichas de moto dicen Pereira.** `"{marca} {modelo} {año} \| Ibiza Motos Pereira"`. Cada marca: `"Motos {marca} en Pereira y Eje Cafetero"`. | `app/src/lib/seoTexts.ts:30,40` |
| 3 | **Las 6 sedes de Neiva son invisibles.** Tienen dirección, teléfono, `lat`/`lng` y 4 de 6 con ficha de Maps, pero el único nodo `MotorcycleDealer` del sitio es `#dealer-main`, en Pereira — y el prerender lo **copia igual en las 190 páginas generadas**. | `app/index.html` vs. `app/src/data/sucursales.ts:247-320` |
| 4 | **`geo.region` declara solo `CO-RIS`.** Nada de Huila. | `app/index.html:35-38` |
| 5 | **Las 192 URLs se sirven con el `<body>` vacío.** El prerender solo sustituye etiquetas del `<head>`. Pereira sobrevive porque sus señales están en los `<meta>`, que sí viajan en el HTML crudo. Donde no hay meta, no hay nada. | `curl https://ibizamotos.co/sucursales` → 7.479 bytes, body vacío |
| 6 | **🔑 Cada ruta fija tiene DOS títulos distintos, y el que Google lee primero es el peor.** | ver tabla abajo |

#### El hallazgo 6, en detalle

`prerender-meta.mjs` escribe un título en el HTML crudo; `useSEO` escribe otro cuando corre
el JS. No coinciden en **ninguna** ruta fija:

| Ruta | HTML crudo (Google 1ª pasada, WhatsApp, robots de IA) | Tras ejecutar JS (`useSEO`) |
|---|---|---|
| `/sucursales` | Nuestras 22 sucursales \| Ibiza Motos Eje Cafetero | Nuestras 22 Sucursales **en Pereira, Eje Cafetero y Neiva** \| Ibiza Motos |
| `/financiamiento` | Financia tu moto \| 8 entidades \| Ibiza Motos | Financiación de Motos **en Pereira — Crédito en 24h** \| Ibiza Motos |
| `/citas` | Servicio tecnico de motos \| Ibiza Motos | Agenda tu Cita de Taller **en Pereira** \| Ibiza Motos |
| `/opinion` | Califica a tu asesor \| Ibiza Motos | Tu opinión \| Ibiza Motos |
| `/terminos` | Terminos y condiciones \| Ibiza Motos | Términos y Condiciones \| Ibiza Motos |

Los del prerender van **sin ciudad y sin acentos**. Consecuencia concreta: **la única mención
de "Neiva" en un título de todo el sitio existe solo después de que corre el JavaScript.** La
señal ya estaba; estaba escondida. Y dos títulos que se contradicen son ruido para Google,
que puede quedarse con cualquiera.

### Línea base medida (Lighthouse móvil, `/sucursales`, 2026-11-23)

| Categoría | Hoy |
|---|---|
| SEO | **100** |
| Buenas prácticas | **100** |
| Accesibilidad | **84** — 33 botones sin nombre accesible, 23 marcadores de Leaflet sin etiqueta, 19 contrastes por debajo de 4.5:1 |
| Agentic Browsing | **25** — sin `llms.txt`, sin manifiesto ARD, árbol de accesibilidad mal formado |

Lo técnico de SEO está en 100: **el problema no es técnico, es que no hay contenido para
Neiva**. Y el carril de los robots de IA está vacío.

### Lo que dice la investigación

- **Páginas por ciudad son legítimas; *doorway pages* no.** La política de spam de Google
  apunta a plantillas donde lo único que cambia es el nombre del municipio. La defensa es
  sustancia local real — y la hay: el mix de marcas por ciudad es **genuinamente distinto**.
- **El `<body>` vacío cuesta más de lo estimado.** Google renderiza JS con retraso de horas
  o días y sin garantía. Los robots de IA (GPTBot, ClaudeBot, PerplexityBot) **nunca
  ejecutan JS**: hoy Ibiza no existe para ellos más allá del título.
- **Los hubs de localizador reparten autoridad** a las páginas de ciudad: `/sucursales`
  debe enlazarlas.

### El rival de Neiva (medido)

`motosportsuzukineiva.com` — Wix, **878 KB** de HTML, **sin un solo `<h1>`**, y su único
JSON-LD es `{"@type":"WebSite","name":"Moto Sport"}`: sin dirección, sin coordenadas, sin
horarios, sin `LocalBusiness`. Rankea con un título repetido (*"Moto Sport Suzuki Neiva |
SUZUKI MOTO SPORT NEIVA HUILA | Huila"*) y 71 menciones de "Neiva". Ibiza tiene **cero**.
No es que el rival gane: es que Ibiza no compite. **La barra es baja.**

---

## 2. Objetivos, no-objetivos, anti-objetivos

### Objetivos
1. Una página que Google pueda rankear para "motos neiva" / "neiva motos" /
   "concesionario motos neiva", legible **sin ejecutar JavaScript**.
2. Las 6 sedes de Neiva existiendo como `MotorcycleDealer` con dirección, coordenadas y teléfono.
3. Subir el techo de "motos pereira" **reforzando el home**, sin ponerle competencia propia.
4. Que lo nuevo sea **lo más rápido del sitio**, no un lastre.

### No-objetivos
- Cambiar cualquier URL existente. Ninguna. Ni un redirect.
- Cambiar los títulos de las 164 fichas de moto (`| Ibiza Motos Pereira` se queda). Son las
  páginas que están rankeando; se revisan después, con datos.
- Publicar precios o cuotas nuevos. Los precios salen de `precios.generado.ts`, nunca a mano.
- Arreglar la accesibilidad del SPA (84) ni el *soft 404* de §7.3. Hallados, anotados, fuera
  de alcance.
- Ficha de Google Business Profile: **no se puede desde el código** (§7).

### Anti-objetivos (fracaso incluso si "funciona")
- **Páginas de ciudad casi idénticas.** Si una página solo se puede llenar cambiando el
  nombre de la ciudad, **no se publica**. Es la definición de doorway page: haría bajar.
- **Que una URL nueva le quite el puesto al home.** Explicado en §5.1.
- **Cualquier regresión** en las páginas que ya existen (criterio medible en §6).
- **Cloaking.** Todo lo que vea Google lo ve una persona, idéntico.
- Datos escritos a mano que se desfasen de `sucursales.ts`.
- **Publicar inventario que se vence.** El CRM sabe que hoy hay 167 unidades en Neiva, pero
  una página estática que diga "167 motos disponibles" miente mañana. Se publican **marcas**
  (estables), no conteos.

---

## 3. Restricciones

| Restricción | Origen | Consecuencia |
|---|---|---|
| Deploy **manual** (`vercel --prod --yes`), sin integración Git | `CLAUDE.md` raíz | Verificar en **preview** (`vercel deploy` sin `--prod`) antes de producción |
| El CLI **sube el disco tal cual**: lo no commiteado también se publica | `CLAUDE.md` raíz | `git status` limpio antes de cada deploy |
| Tailwind purga por `content: [index.html, src/**]` | `app/tailwind.config.js:4-7` | Un generador en `scripts/` **perdería sus clases** → las páginas nuevas **no usan Tailwind** |
| CSS de la app: **145.051 B**; JS principal: **446.544 B** | `app/dist/assets/` | Enlazar el CSS de la app costaría 145 KB. Descartado |
| El contador de sedes sale de `SUCURSALES_ABIERTAS` | `app/src/data/sucursales.ts` | Las páginas nuevas lo calculan igual, por ciudad |
| Los `id` de sucursal **no se renumeran ni se reusan** (QR impresos) | `app/CLAUDE.md` | `id` solo como llave, nunca reescrito |
| `id 25` (Multimarca Pereira) comparte dirección con `id 4` (Hero Pereira) | `sucursales.ts:88` | Deduplicar schema por dirección |
| ⚠️ **Los comentarios del repo que dicen que `vercel.json` "reescribe antes de tocar el filesystem" son FALSOS** (en `prerender-meta.mjs` y `verify-prerender.mjs`) | comprobado en vivo: `curl /sucursales` → 200 con su título propio | **El filesystem de Vercel gana al rewrite `/(.*)`.** `dist/motos-neiva/index.html` se servirá. **NO tocar `vercel.json`.** Corregir esos comentarios de paso |
| ⚠️ Mantenedor único en esta web (el compañero está en el CRM) | memoria del proyecto | Sin riesgo de conflicto |

---

## 4. Enfoques considerados

| | Enfoque | A favor | En contra | Veredicto |
|---|---|---|---|---|
| **A** | **Página de ciudad en HTML puro**, generada en el build desde `sucursales.ts`, CSS crítico embebido, cero JS | Lo más rápido del sitio; no toca ninguna URL existente → imposible que baje nada; legible por robots de IA; patrón ya probado (`privacidad.html`) | Un segundo camino de render; consistencia visual a mano | **ELEGIDO, fase 1** |
| **B** | Ruta del SPA + prerender solo del `<head>` (patrón actual) | Un solo código; menor esfuerzo | **El body sigue vacío.** Repite el error que tiene a Neiva invisible | Descartado |
| **C** | **Prerender completo con Puppeteer** (ya es dependencia) | Llena el body de *todas* las páginas; es donde está el techo de Pereira; visibilidad ante IA; resuelve el "7,6 KB" del informe de competencia | El riesgoso: Framer Motion en `opacity:0`, Leaflet/Three en estados raros, parpadeo al hidratar, build de segundos a minutos | **ELEGIDO, fase 2**, tras compuerta |
| **D** | Migrar a Next.js con SSR | Correcto a largo plazo | Reescribir un sitio que funciona con 192 URLs vivas. Choca con "no bajar" | Descartado |

**Decisión mía** (el dueño entregó el *cómo*: *"dale, tómate tu tiempo, lo que quiero son
buenos resultados"*): **A ahora, C después con verificación.** A arregla el hueco que más
cuesta y no puede dañar nada porque solo suma URLs. C es donde está el techo de Pereira,
pero por riesgoso va segundo y se revierte quitando un comando de `package.json`. B se
descarta por reconstruir el defecto que vinimos a quitar.

---

## 5. Fase 1 — Página de Neiva en HTML puro

### 5.1 Alcance: **una sola página**, `/motos-neiva`

Mi decisión, y es un cambio respecto al primer borrador. El revisor señaló algo que yo
había pasado por alto: el documento cuidaba el duplicado contra `/sucursales` pero **nunca
contra el home**. Y el home *es* la página que hoy está en el puesto 3-5 de "motos pereira"
(título `Ibiza Motos | Concesionario de Motos en Pereira y Eje Cafetero — 22 Sucursales`,
canonical `https://ibizamotos.co`, `geo.placename` Pereira).

Publicar una `/motos-pereira` cuyo `<h1>` fuera "Motos nuevas en Pereira" pondría **dos URLs
propias en la misma subasta**, contra la posición que todo este trabajo existe para proteger.
La condición del dueño decide: **no se publica.**

Neiva es el caso opuesto — no hay nada que canibalizar — y por eso ahí el riesgo es cero.

| Ciudad | Sedes abiertas | ¿Página en fase 1? |
|---|---|---|
| **Neiva** (Huila) | 6 | **Sí** |
| Pereira | 5 | **No** — el home ya es su página. El empujón viene de fase 2 + §5.9 |
| Santa Rosa de Cabal | 5 de 6 (`id 21` cerrado temporal) | No (candidata #1 a fase 3) |
| Quimbaya | 2 · Dosquebradas | 1 | No todavía |
| Montenegro / Viterbo / Chinchiná | 1 cada una | Probablemente nunca: viven en `/sucursales` |

### 5.2 URL

```
/motos-neiva
```

No colisiona con nada (`/moto/:id` es singular y con `/`).

### 5.3 Anatomía

Mismo esqueleto, contenido que sale de los datos de Neiva:

1. **Header estático** — logo, teléfono, enlaces a `/` y al catálogo. Sin JS.
2. **`<h1>`** — `Motos nuevas en Neiva — 6 sedes de Ibiza Motos` (el 6 sale de los datos).
3. **Entradilla honesta y específica.** Que en Neiva se manejan **Honda, Vento y Bajaj**;
   que Suzuki, AKT y Hero están en el Eje Cafetero. Y que **Neiva es territorio Vento**:
   3 de las 6 sedes y la mayor parte del inventario de la ciudad. Es un dato real,
   verificado contra el CRM (§5.4), útil, y distinto de cualquier otra ciudad — es lo que
   hace que esta página no sea una plantilla.
4. **Las 3 marcas de Neiva**, cada una enlazando a `/marca/<slug>`.
5. **Las 6 sedes**, una tarjeta cada una: marca, dirección, asesor, WhatsApp propio
   (`wa.me/57${s.telefono}`, igual que `SucursalesPage.tsx:43`), enlace a Maps (`placeUrl`
   si existe), fotos reales con `alt` que incluya ciudad y marca. **Sin horarios** (§5.6).
6. **Financiación** — las 8 entidades, enlace a `/financiamiento`. Sin cuotas ni tasas.
7. **Motos destacadas** — las `featured` del catálogo **cuya marca exista en Neiva**
   (Honda, Vento, Bajaj), con enlace a `/moto/:id`. Enlaces internos que además mejoran el
   rastreo de esas fichas.
8. **FAQ con respuestas de Neiva** — direcciones reales, y *"¿tienen Suzuki en Neiva?"*
   respondida con honestidad: en Neiva no, están en el Eje Cafetero, escríbenos y te
   decimos cómo. **Sin prometer ni negar que se pueda traer** — nadie lo confirmó (§5.4).
9. **CTA principal → WhatsApp del CRM `320 752 0113`** (decisión del dueño, §5.5).
10. **Enlaces cruzados** a `/sucursales` y al home.

### 5.4 Lo que el inventario real confirma (y lo que no)

Consultado el CRM el 2026-11-23 (`disponibilidad_inventario`, ciudad Neiva):

| Marca | Unidades | Modelos |
|---|---|---|
| VENTO | 91 | 9 |
| HONDA | 52 | 14 |
| BAJAJ | 24 | 6 |
| **Total** | **167** | **30** |

**Cero Suzuki, cero AKT, cero Hero.** El mix de 3 marcas queda confirmado con datos, no
supuesto — y es la base de la entradilla y del FAQ, o sea de la defensa contra doorway page.

**Lo que el dato NO dice:** si un cliente en Neiva puede *encargar* una Suzuki a través de
una sede de allá. Se le preguntó al dueño y respondió *"no sabría decirte bien"*. Por eso la
página no afirma ni niega: invita a preguntar. **Pendiente de confirmar con el negocio** —
si la respuesta es que sí se puede, la página puede reclamar las 6 marcas en Neiva en vez de
3, y eso vale palabras clave. No se asume mientras no se sepa.

Los conteos **no se publican** (anti-objetivo de §2): se vencen.

### 5.5 Decisiones del dueño, tomadas el 2026-11-23

| Pregunta | Respuesta | Efecto |
|---|---|---|
| ¿A qué WhatsApp llegan los leads de la página? | **El del CRM: `320 752 0113`** | CTA principal apunta ahí. Los leads entran al CRM, el bot los depura y reparte, y queda atribución. El botón de cada sede sigue siendo el del asesor |
| ¿Se consiguen las 6 marcas en Neiva? | *"No sabría decirte bien"* | Página honesta: no afirma ni niega (§5.4) |
| ¿Horarios por sede? | **Omitirlos por ahora** | §5.6 |

Mensaje preformateado del CTA: lleva una marca de origen (p. ej. `[web/neiva]`) para que el
CRM pueda atribuir de dónde vino el lead.

### 5.6 Horarios: no se publican

Decisión del dueño, y la correcta. En el proyecto **no existe horario por sucursal** (el
`interface Sucursal` no tiene el campo) y las dos fuentes que hay **se contradicen**:
`index.html` dice sábado 08:00-17:00, `Services.tsx:300` y el array legado
`motorcycles.ts:4778` dicen lunes a sábado 08:00-18:00. Ese array legado además está viejo:
trae la dirección Hero `Calle 26 #36-56` que `sucursales.ts:69` corrige explícitamente.

Un horario inventado se vuelve una contradicción con la ficha de Google Maps de esa misma
sede — justo las fichas que §7 pide reforzar. Así que:
**sin `openingHoursSpecification` y sin horario visible.** Cuesta un campo de schema y
compra honestidad. Se agrega cuando haya el dato real por sede.

### 5.7 Rendimiento: presupuesto explícito

| Métrica | Presupuesto |
|---|---|
| HTML (sin comprimir) | **≤ 40 KB** |
| Peticiones bloqueantes de render | **0** — CSS crítico (~6 KB) embebido en el `<head>` |
| JavaScript | **0 bytes.** La página se lee completa sin JS |
| Fuentes | Mismo patrón no bloqueante que `index.html`, con fallback de sistema |
| Imágenes | `loading="lazy"` salvo la primera; `width`/`height` siempre (cero CLS) |
| LCP objetivo en 4G | **< 1,5 s** |

CSS propio con los tokens de marca: `#CC4A12`, `#F58634`, `#f9c846`, `#000000`.

### 5.8 Datos estructurados

- **`MotorcycleDealer` × 6** — `name` (§5.10), `address` (`streetAddress`,
  `addressLocality: Neiva`, `addressRegion: Huila`, `addressCountry: CO`), `geo` con las
  `lat`/`lng` reales, `telephone`, `parentOrganization` →
  `https://ibizamotos.co/#organization`, `image`, y `sameAs` con el `placeUrl` cuando
  exista. `@id` estable: `https://ibizamotos.co/motos-neiva#sede-<id>`.
  **Sin `openingHoursSpecification`** (§5.6).
  ⚠️ **Y no copiar `#dealer-main`**, que es el de Pereira: el prerender actual lo clona en
  las 190 páginas y en una página de Neiva sería una señal contradictoria.
- **`FAQPage`** con las preguntas de §5.3.8 — elegible para resultado enriquecido.
- **`BreadcrumbList`**: Inicio › Sucursales › Neiva.
- **`WebPage`** con `isPartOf` → `#organization`.
- **`geo.*` meta** con `CO-HUI`. Nota honesta: Google los ignora desde hace años; van por
  consistencia, no son parte del argumento. El peso lo lleva el JSON-LD.

**No se marca `aggregateRating`.** Hay opiniones en `advisor_reviews`, pero la tabla es de
solo escritura para `anon` y Google ya no admite reseñas autogestionadas en `LocalBusiness`.
Marcarlo sería arriesgar una acción manual. Las que cuentan son las de GBP (§7).

### 5.9 Unificar los títulos: una sola fuente de verdad

Esto arregla el hallazgo 6 y es **la parte de riesgo cero que más puede ayudar a Pereira**,
porque refuerza el home y las rutas que ya rankean en vez de competirles.

- Mover los títulos y descripciones de las rutas fijas a `src/lib/seoTexts.ts`, y que
  **`prerender-meta.mjs` (`FIJAS`) y `useSEO` lean de ahí los mismos**.
- Gana la versión **con ciudad y con acentos** (la de `useSEO`), que es la fuerte.
- Efecto directo: el HTML crudo de `/sucursales` pasa a decir *"Nuestras 22 Sucursales en
  Pereira, Eje Cafetero y Neiva"* — la primera mención de Neiva en un título que Google
  pueda leer sin ejecutar JS. Y `/financiamiento` pasa a decir "en Pereira — Crédito en 24h".
- Extender `scripts/check-seotexts.mjs` con un test que **falle si las dos fuentes se
  separan otra vez**.

### 5.10 Nombre de cada sede en el schema

Mi decisión: para las 4 sedes con ficha (`id` 16-19), **resolver el enlace
`maps.app.goo.gl` y usar el nombre tal como aparece en Google**, porque la consistencia NAP
es uno de los pocos factores locales que el código puede mover. Para `id 23` y `24`, que no
tienen ficha, usar la fórmula `Ibiza Motos <Marca> — Neiva, <vía>` (p. ej. *"Ibiza Motos
Vento — Neiva, Calle 12"*). Se reconcilia cuando esas dos fichas existan (§7.1).

No usar `BUSINESS.name` ("Ibiza Motos del Eje Cafetero") en una página de Neiva: es
geográficamente falso allá.

### 5.11 Generación y servido

- Script nuevo **`app/scripts/generar-paginas-ciudad.mjs`**, invocado desde `build` después
  de `prerender-meta.mjs`. Carga `sucursales.ts`, `motorcycles.ts` y `seoTexts.ts` con el
  mismo truco de esbuild que ya usa `prerender-meta.mjs` (`cargarTS`).
- Escribe `dist/motos-neiva/index.html`.
- **Servido por el filesystem de Vercel**, que gana al rewrite comodín (⚠️ comprobado en
  vivo; ver §3). **No se toca `vercel.json`.**
- La URL se añade al `sitemap.xml` que ya genera `prerender-meta.mjs`, prioridad `0.9`.

### 5.12 Enlaces internos

- **`/sucursales`**: enlace a `/motos-neiva` (el hub reparte autoridad).
- **Footer** (⚠️ `app/src/sections/Footer.tsx`, no `components/`): enlace a `/motos-neiva`.
  Enlace en todo el sitio = la señal interna más fuerte.
- **La página de Neiva enlaza hacia dentro** (`/moto/:id`, `/marca/<slug>`,
  `/financiamiento`, `/`). En fase 1 son los únicos enlaces que Google ve en HTML crudo.

### 5.13 `llms.txt`: el carril vacío

Lighthouse puntúa Agentic Browsing en **25** por, entre otras cosas, no tener `llms.txt`.
Añadir **`app/public/llms.txt`** — Markdown con un H1, qué es Ibiza Motos, las ciudades, las
marcas y las URLs que importan. Cuesta un archivo estático, cero bytes de JS, y abre el
carril de los robots de IA, que es exactamente donde el `<body>` vacío más duele.

Se sirve por filesystem, igual que `robots.txt` (mismo mecanismo verificado en §3).

### 5.14 Duplicado contra `/sucursales`

`/sucursales` lista las 22 sedes; `/motos-neiva` lista 6 con texto propio sustancial
(entradilla, marcas, financiación, FAQ) que `/sucursales` no tiene. `canonical` de cada una
apuntando a sí misma. Si Search Console reportara canibalización, se reduce `/sucursales` a
hub de enlaces — no preventivamente.

---

## 6. Fase 2 — Prerender del DOM con Puppeteer (con compuerta)

**Solo se arranca cuando la fase 1 esté verificada en producción.**

- `app/scripts/prerender-dom.mjs`, después de `prerender-meta.mjs`: servir `dist` en local,
  abrir cada ruta en Chrome headless, esperar red inactiva más un centinela, e **inyectar el
  `#root` renderizado en el HTML que `prerender-meta.mjs` ya preparó** (para no perder los
  `<meta>` y JSON-LD que ya funcionan).
- **Riesgos a resolver:**
  - **Framer Motion**: `whileInView` deja elementos en `opacity: 0`. Capturarlos así deja el
    texto en el HTML (bien para Google) pero invisible sin JS (mal para una persona, y es el
    borde del cloaking). Flag `?prerender=1` que haga que `Reveal` renderice sin animación.
  - **Leaflet / Three**: canvas y tiles no sirven prerenderizados. Excluir esos nodos.
  - **Video del hero**: capturar el `<video>` con su `poster`, no un fotograma.
  - **Hidratación**: React 19 sobre HTML existente puede avisar de desajuste. Consola limpia.

### 6.1 Qué cuenta como regresión (mi decisión)

El revisor tenía razón: "ninguna métrica peor" tomado literal nunca pasa, porque el ruido
entre corridas lo bloquea para siempre — y dejaría la fase de mayor upside muerta por su
propio control. Criterio operable, que respeta "no bajar" sin aflojarlo:

- **Mediana de 5 corridas**, no una.
- **Umbrales duros** sobre métricas, no sobre el puntaje compuesto:
  LCP ≤ base + 100 ms · CLS ≤ base + 0,01 · TBT ≤ base + 50 ms.
- Puntajes compuestos: informativos, con tolerancia de ±2 puntos (ruido conocido).
- Rutas: `/`, `/moto/1`, `/sucursales`.
- Cualquier umbral duro excedido = no se publica.

Más: consola sin errores ni avisos de hidratación, revisión visual en escritorio y móvil, y
HTML por página bajo el presupuesto que se fije al medir.

**Reversible:** quitar un comando de `build` en `package.json`.

---

## 6.5 Fase 3 — Cubrir el espacio de búsquedas (añadido 2026-11-23 a pedido del dueño)

El dueño pidió, después de aprobar el diseño: *"no te olvides del posicionamiento de cuando
busco honda pereira, akt pereira, etc. así con todas las marcas… imagínate todos los
escenarios posibles de alguien que quiere comprar una moto y busca, pues ahí deberíamos
aparecer nosotros."*

### El mapa de escenarios

| Búsqueda del cliente | ¿Existe página? | Estado |
|---|---|---|
| "motos pereira" | Sí — el home | Puesto 3-5, body vacío |
| "motos neiva" | No | Fase 1 |
| **marca + ciudad** ("honda pereira", "akt pereira") | **Sí** — `/marca/<slug>`, titulada *"Motos {marca} en Pereira y Eje Cafetero"* | **No falta: está invisible.** Body vacío |
| modelo ("pulsar ns 160 precio") | Sí — 164 fichas con `Product` + `Offer` | Body vacío |
| **categoría** ("scooter pereira", "motos de trabajo", "todo terreno", "motocarro") | **NO HAY URL** | Hueco estructural, abajo |
| intención ("motos a crédito pereira", "sin cuota inicial", "para reportados") | Parcial — `/financiamiento` | No responde esas dudas |
| servicio ("taller de motos pereira") | No — `/citas` apagado por `WORKSHOP_BOOKING_ENABLED=false` | Decisión del dueño; no se toca |

**Conclusión:** la mayor parte de lo pedido **ya existe y solo está ciega**. La fase 2
destapa **184 páginas de un golpe** (164 fichas + 7 marcas + 13 blog), que es justo donde
viven marca+ciudad, modelo y precio. Para eso **no hay que crear nada**.

### ⛔ Lo que NO se va a hacer: 48 páginas marca × ciudad

6 marcas × 8 ciudades = 48 URLs tipo `/honda-pereira`, `/akt-pereira`. **Descartado**, y es
el único movimiento de todo este documento capaz de hacer *bajar*: 48 plantillas donde solo
cambian dos palabras es la definición exacta de doorway page (§1, investigación). Las
páginas de marca que ya existen cubren esa intención; lo que les falta es ser visibles
(fase 2) y tener cuerpo propio, no tener 8 clones cada una.

### El hueco real: las categorías viven como parámetro de consulta

`Categories.tsx:193` navega a `/marca/todas?categoria=<X>`. Google trata los parámetros
como la misma URL, y el prerender solo genera `/marca/todas`. Resultado: **7 categorías
reales colapsadas en una sola página indexable.** Verificado: `0` URLs con "categor" en el
sitemap.

Hay material de sobra y es legítimo — cada categoría agrupa motos **distintas de verdad**,
no es una plantilla con una palabra cambiada:

| Categoría | Slug | Motos | Búsqueda que atiende |
|---|---|---|---|
| Urban Sport | `urban-sport` | 46 | "moto deportiva", "moto 160" |
| City | `city` | 36 | "moto económica", "moto para ciudad" |
| Motocarros | `motocarros` | 21 | "motocarro", "moto de carga", "moto de trabajo" |
| Enduro | `enduro` | 20 | "moto todo terreno", "moto de campo" |
| Adventure | `adventure` | 20 | "moto de viaje", "moto trocha" |
| Scooters | `scooters` | 13 | "scooter", "moto automática" |
| Rebels | `rebels` | 8 | "moto custom", "moto chopper" |

(Las 8 categorías del array incluyen `electricas`, hoy sin motos: no se genera página sin
producto. Y `Transmisión`/`Motor`/`Lubricantes`/`Frenos`/`Encendido`/`Eléctrico` son
categorías de **repuestos**, no de motos: se excluyen.)

**Diseño:** 7 rutas `/motos-<slug>` (`/motos-scooters`, `/motos-motocarros`…) generadas por
el **mismo** `generar-paginas-ciudad.mjs` de la fase 1 — misma maquinaria, mismo presupuesto
de §5.7, mismo cero JS. Cada una: `<h1>` de la categoría, qué perfil de cliente sirve, la
lista real de sus motos con enlace a `/moto/:id` y precio desde `precios.generado.ts`,
`ItemList` + `BreadcrumbList` en JSON-LD, y enlace a `/financiamiento`. Los botones de
`Categories.tsx` pasan a apuntar a estas URLs en vez del parámetro.

Esto no toca ninguna URL existente: `/marca/todas?categoria=X` sigue funcionando.

### Lo que queda pendiente de diseñar (no se construye en fase 3)

Las búsquedas de **intención** ("motos a crédito pereira", "moto sin cuota inicial", "motos
para reportados") son las de mayor intención de compra y hoy las ganan los marketplaces,
según el informe de competencia. Atenderlas bien es contenido nuevo —no una página generada—
y toca reglas del dueño (nada de cuotas ni tasas publicadas). **Va a su propio diseño**, con
el blog y `/financiamiento` como base. No se improvisa aquí.

---

## 7. Lo que el código no puede hacer

1. **Google Business Profile de las sedes de Neiva.** Es el factor #1 del *local pack*. Dos
   de las seis **no tienen ficha**:
   - `id 23` — Vento, **Calle 12 #5-108**, Neiva
   - `id 24` — Vento, **Calle 6 #7-37**, Neiva

   Las otras cuatro (`16`, `17`, `18`, `19`) ya tienen, y conviene revisar que categoría,
   teléfono y fotos coincidan con la web.
2. **Google Search Console**: verificar la propiedad y enviar `sitemap.xml`.
3. **Reseñas en Google** en las sedes de Neiva. Pesan en el mapa; el marcado en la web no.
4. ⚠️ **Medición: está a una variable de entorno, no a un proyecto.** Corrección al primer
   borrador, que decía que `Analytics.tsx` era una plantilla vacía. **Es falso.** Está
   completo: se monta en `App.tsx:84`, reporta cada cambio de ruta y captura clics de
   `wa.me` con un listener delegado. `lib/analytics.ts` tiene el consentimiento
   (`ANALYTICS_CONFIGURED`, `CONSENT_KEY`, `revokeConsent`, revocación Ley 1581) y
   `CookieConsent.tsx` está cableado. El píxel y GA4 están apagados **solo** porque
   `VITE_META_PIXEL_ID` y `VITE_GA4_ID` están vacías en `.env.local`.
   → **Poner esas dos variables en Vercel y el resultado se mide desde el día uno**, no solo
   por Search Console. Decisión del dueño, no mía.

### 7.3 Hallado de paso, fuera de alcance

**Cualquier URL inexistente devuelve HTTP 200** con el cascarón del SPA, no 404 — el rewrite
comodín se las traga todas (se descubrió porque `curl /llms.txt` devolvía 200 con HTML). Son
*soft 404* para Google. Anotado; arreglarlo bien en una SPA estática es un trabajo aparte y
no se toca aquí.

---

## 8. Verificación antes de dar nada por bueno

1. `cd app && npm run build` — verde, incluido `verify-prerender.mjs` y `check-seotexts.mjs`.
2. Comprobar en disco que `dist/motos-neiva/index.html` **se lee completo sin JS**: H1, las
   6 direcciones y el JSON-LD presentes en el HTML crudo.
3. Confirmar que el HTML crudo de `/sucursales` ya trae el título con Neiva (§5.9).
4. Validar el JSON-LD con el Rich Results Test (`MotorcycleDealer` × 6 + `FAQPage`).
5. Medir el peso real contra el presupuesto de §5.7.
6. **Deploy a preview** (`vercel deploy`, sin `--prod`): `/motos-neiva` responde 200 con su
   HTML propio y no con el cascarón del SPA; `/llms.txt` devuelve Markdown.
7. Lighthouse en la página nueva y en `/` — confirmar que `/` **no cambió** (§6.1).
8. Solo entonces `vercel --prod --yes`, con `git status` limpio.
9. Enviar la URL a indexar en Search Console.

Sin los pasos 1-7 en verde no se publica nada.

---

## 9. Qué queda a criterio de quien construya

- Redacción exacta de entradilla, FAQ y CTA (voz: cercana, colombiana, directa; sin prometer
  entregas el mismo día; sin cuotas ni tasas).
- Maquetación y CSS concretos, dentro del presupuesto de §5.7.
- Cuáles de las `featured` de Honda/Vento/Bajaj destacar.
- Estructura interna del generador, siempre que la fuente de verdad siga siendo
  `sucursales.ts` y el conteo se calcule, no se escriba.
- Dónde exactamente caen los enlaces nuevos en `/sucursales` y en el footer.
- Contenido concreto de `llms.txt`.

---

## Apéndice — las 6 sedes de Neiva, como están hoy en los datos

| `id` | Marca | Dirección | Ficha Maps |
|---|---|---|---|
| 16 | Honda | Cra 5 #12-48 | sí |
| 17 | Vento | Carrera 5 #12-44 | sí |
| 18 | Bajaj | Carrera 2 #5-63 Centro | sí |
| 19 | Honda | Cra 7 #4-46 Centro | sí |
| 23 | Vento | Calle 12 #5-108 | **no** |
| 24 | Vento | Calle 6 #7-37 | **no** |

Las `lat`/`lng` de `23` y `24` son aproximadas (esquina según OpenStreetMap), según los
comentarios del propio archivo. Van al schema igual — una coordenada aproximada a ~60 m es
mejor que ninguna — y se corrigen cuando existan las fichas.
