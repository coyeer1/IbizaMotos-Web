# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev        # Start dev server (localhost:5173)
npm run build      # TypeScript check + Vite production build
npm run lint       # ESLint
npm run preview    # Preview production build locally
```

No hay framework de test, pero **el build SI prueba**: `npm run build` encadena cinco
scripts de `node:assert/strict` y falla si alguno no pasa.

| Script | Qué prueba |
|---|---|
| `scripts/check-seotexts.mjs` | Unitario de `src/lib/seoTexts.ts`: largos de title y description, tildes, y que `/citas` no prometa agendar mientras `WORKSHOP_BOOKING_ENABLED` sea `false` |
| `scripts/check-paginas-ciudad.mjs` | Unitario de `scripts/paginas-ciudad/`: selección de sedes, deduplicación por dirección, nodos JSON-LD, la plantilla HTML y el contraste de sus colores |
| `scripts/check-paginas-categoria.mjs` | Unitario de `scripts/paginas-categoria/`: que las 7 categorías cubran el catálogo entero sin solapes, que ninguna moto quede sin página, la plantilla y que el home las enlace con `<a href>` |
| `scripts/verify-prerender.mjs` | Integración sobre `dist/`: que el título del HTML crudo sea el de `seoTexts`, el presupuesto de 40 KB de `/motos-neiva`, el sitemap y `llms.txt` |
| `scripts/check-hero.mjs` | El encabezado de la portada: que la lista de `src/data/heroSlides.ts` apunte a motos y fotos que existen, que salgan 3 motos distintas ordenadas por bono, y que `dist/index.html` precargue la foto de la primera (y las demás páginas ninguna) |

**El encabezado (hero) de la portada no tiene motos fijas.** `src/data/heroSlides.ts` guarda una
lista curada (motos que normalmente hay en bodega, con foto de fondo transparente y su titular),
y en cada build salen las 3 con el bono de marca más alto del mes, sin repetir marca. Como
ACTUALIZAR PRECIOS compila, el hero cambia solo cada mes con los bonos. La foto que se precarga
la pone `scripts/prerender-meta.mjs` (la de `index.html` es solo para `npm run dev`). Para meter
o sacar una moto, editar la lista; los datos técnicos deben salir de su ficha en `motorcycles.ts`
(`check-hero.mjs` compara cc, HP y velocidades con la ficha y rompe el build si no cuadran).
ACTUALIZAR PRECIOS imprime las 3 motos que saldrán, para revisar en el CRM que haya unidades.

**Los bonos vencen solos.** `src/lib/bonos.ts` lee `BONOS_MES` ("diciembre 2026") y, pasado el
último día de ese mes, el hero, "Ofertas del mes" y la ficha de cada moto dejan de mostrarlos
(Ley 1480, art. 33: una promoción sin fecha obliga hasta que se revoque). El texto "hasta el 31
de diciembre" del hero sale de ahí mismo.

Para correr uno solo: `node scripts/<nombre>.mjs` (los dos `check` no necesitan `dist`;
`verify-prerender` sí, así que antes hay que construir).

**Las páginas de categoría** (`/motos-scooters`, `/motos-city`, `/motos-urban-sport`,
`/motos-enduro`, `/motos-adventure`, `/motos-rebels`, `/motos-motocarros`) son HTML puro
generado por `scripts/generar-paginas-categoria.mjs`, con el mismo mecanismo que las de
ciudad. Existen por dos razones: las 7 categorías vivían todas detrás de
`/marca/todas?categoria=X`, que es **una sola URL indexable**; y como el `<body>` del SPA
llega vacío, **son hoy la única fuente de enlaces en HTML crudo hacia las 164 fichas de
moto**. Si agregas una categoría nueva al catálogo, `check-paginas-categoria.mjs` rompe el
build hasta que la añadas a `CATEGORIAS` en `scripts/paginas-categoria/datos.mjs`.

**Las páginas de ciudad** (`/motos-neiva`) son HTML puro generado en el build por
`scripts/generar-paginas-ciudad.mjs`, **no rutas del SPA**: Vercel las sirve desde el
filesystem, que gana al rewrite comodín. Por eso se enlazan con `<a href>` y nunca con
`<Link to>` de react-router, que las interceptaría y caería en `NotFoundPage`. Las
ciudades con página viven en `CIUDADES_CON_PAGINA` (`scripts/paginas-ciudad/datos.mjs`).

## Environment Variables

All secrets live in `.env.local` (gitignored). Required vars:

| Variable | Purpose |
|---|---|
| `VITE_SUPABASE_URL` | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon key |
| `VITE_ADMIN_PASSWORD` | Password for `/admin` login |
| `VITE_GCAL_SCRIPT_URL` | Google Apps Script webhook URL (optional) |

**Restart the dev server after changing `.env.local`** — Vite does not hot-reload env vars.

## Architecture

### Stack
- **React 19 + TypeScript + Vite** — SPA, no SSR
- **Tailwind CSS** — custom brand colors: `ibiza-brand` (#CC4A12, orange of the logo, safe under white text), `ibiza-flame` (#F58634, decorative only), `ibiza-gold` (#f9c846), `ibiza-black` (#000000)
- **Framer Motion** — page/step transitions; always use `AnimatePresence mode="wait"` for step-based UIs
- **Supabase** — only used for the appointments table (`workshop_appointments`). Auth uses `signInWithPassword` to bypass RLS (admin only).
- **React Router v6** — client-side routing with `base: '/'` in vite.config.ts (changed from `'./'` for Vercel deployment)

### Route Map

| Path | Component | Notes |
|---|---|---|
| `/` | `Home` | Assembled from `src/sections/` |
| `/marca/:brandId` | `BrandPage` | Brand catalog page |
| `/moto/:id` | `MotorcyclePage` | Individual bike detail |
| `/blog/:id` | `BlogPage` | Blog post detail |
| `/financiamiento` | `FinancingPage` | Loan calculator |
| `/citas` | `AppointmentPage` | 4-step appointment booking |
| `/sucursales` | `SucursalesPage` | 23 branches (22 open), filterable by city |
| `/admin` | `AdminLogin` | Password gate |
| `/admin/dashboard` | `AdminDashboard` | Protected admin panel |
| `/privacidad` | `PrivacyPage` | Política de datos (Ley 1581/2012) |
| `*` | `NotFoundPage` | 404 fallback |

Admin routes hide the `<Navbar>` and `<Footer>` and the WhatsApp float button.

### Global Providers (App.tsx)

Providers wrap `AppContent` in this order (innermost first):
`AdminAuthProvider` → `SearchProvider` → `ComparatorProvider`

- `SearchProvider` (from `src/components/SearchOverlay.tsx`) renders `<SearchOverlay />` as a portal and exposes `useSearch()` → `{ open, openSearch, closeSearch }`. Keyboard shortcut: **Ctrl/Cmd+K** opens, **Esc** closes.
- `ComparatorProvider` (from `src/components/MotoComparator.tsx`) — floating compare drawer.

### Data Flow

**Static data** (motorcycles, brands, blog posts, spare parts) lives entirely in:
- `src/data/motorcycles.ts` — ~1000 lines, all catalog data
- `src/data/blogPosts.ts`
- `src/types/index.ts` — shared TypeScript interfaces

**Dynamic data** (appointments only) goes through Supabase → `workshop_appointments` table.

**Business config** (phone, address, WhatsApp messages) → `src/lib/config.ts`. Always use `BUSINESS.*` constants and helper functions (`getQuoteWhatsApp`, `getBuyWhatsApp`, etc.) instead of hardcoding.

### Appointment Booking Flow (`/citas`)

3-step wizard managed by local state in `AppointmentPage.tsx`:
1. **Service selection** — 4 cards, each with its own `accent` color applied on selection
2. **Date/time selection** — custom `MiniCalendar` + time slot grid; disables Sundays and dates >30 days out
3. **Client form** — branch `<select>` grouped by city, personal fields, privacy checkbox

`SummaryChips` component renders selected service/date/time as colored chips at the top of steps 2 and 3.
`StepBar` renders the progress indicator with animated connector lines and check marks.

**Critical**: `clientCalendarUrl` must only be computed when **both** `selectedDate` and `selectedTime` are truthy. Computing it with an empty `selectedTime` causes `buildGoogleCalendarUrl` to produce an Invalid Date → `toISOString()` throws → black screen.

### Google Calendar Integration

Two independent mechanisms in `src/lib/googleCalendar.ts`:
- **`buildGoogleCalendarUrl()`** — generates a `calendar.google.com/render?action=TEMPLATE` URL for the client to add the event to their own calendar. Pure function, no auth needed.
- **`notifyAppsScript()`** — fire-and-forget POST (`mode: 'no-cors'`) to `VITE_GCAL_SCRIPT_URL`. Creates the event in the company's "citas ibiza" calendar. Fails silently if the URL is not set.

The companion `google-apps-script.gs` (project root) is deployed at `script.google.com` as a web app. After editing it locally, the deployed version must also be updated and re-deployed as a new version.

### Admin Dashboard (`/admin/dashboard`)

Protected by `useAdminAuth` hook + `AdminAuthProvider` context. Login calls Supabase `signInWithPassword` with `web@ibizamotos.com` to acquire an authenticated session that bypasses Row Level Security.

The dashboard has tabs: **Citas** (appointments from Supabase) | **Motos** (static catalog) | **Repuestos** | **Financiero** | **Comparativa** | **Reviews**. The Citas tab embeds a Google Calendar iframe for the "citas ibiza" calendar.

### Component Conventions

- `src/components/ui/` — shadcn/ui primitives, do not modify unless necessary
- `src/sections/` — homepage sections assembled in `src/pages/Home.tsx`
- `src/components/` — reusable feature components (Navbar, MotoComparator, etc.)
- Path alias `@/` maps to `src/`

---

## Cambios recientes (marzo 2026)

### WhatsApp por marca (`src/lib/config.ts`)
`BRAND_CONTACTS` — objeto con número de WhatsApp real para ventas (`sales`) y repuestos (`parts`) por cada marca. Los números están asignados a asesores específicos (Kevin Hinestroza / Suzuki, Kelly Ramírez / Honda, Laura Correa / AKT, etc.).

Helpers disponibles:
- `getBrandSalesWhatsApp(brandName)` — para sección Motos / BrandSelector
- `getBrandPartsWhatsApp(brandName)` — para sección Repuestos
- `getBrandBuyWhatsApp(brandName, model, color?)` — para botón "Comprar" en MotorcyclePage; usa el número de ventas de la marca

### Sección Motos — BrandSelector (`src/sections/BrandSelector.tsx`)
Rediseñado como **slider inmersivo full-bleed** (fondo gris claro, moto a la derecha, contenido a la izquierda). Puntos clave:

- `BRAND_SLIDES` — record con rutas a imágenes dedicadas en `/public/brand-slides/<marca>.jpg|png`. Para cambiar la imagen de una marca, reemplazar el archivo correspondiente.
- `BRAND_COLORS` — record con color de acento por marca (usado en barra lateral, botón CTA, glow de color, dots de navegación).
- Autoplay cada 4.5 s con barra de progreso inferior (`progressBar` keyframe en `index.css`).
- Thumbnails en la parte inferior izquierda: cada uno es un botón con logo de la marca sobre fondo blanco, borde resaltado con el color de la marca activa.
- Flechas de navegación posicionadas abajo a la derecha (no en los laterales).
- `featuredImage` ya no se usa; se reemplazó por `slideImage` de `BRAND_SLIDES`.

### Sección Repuestos — SpareParts (`src/sections/SpareParts.tsx`)
Se eliminó el catálogo de productos (buscador + tarjetas). La sección ahora muestra **solo logos de marcas** que al hacer clic abren WhatsApp del encargado de repuestos (`getBrandPartsWhatsApp`) + banner CTA al fondo.

### Sección Clientes Felices (`src/sections/HappyCustomers.tsx`)
Nueva sección entre Testimonials y Locations. Carrusel con:
- **2 fotos visibles** a la vez, avanza de 1 en 1
- **Autoplay** cada 5 segundos, pausa al hacer hover
- **Lightbox** al hacer clic en cualquier foto
- Animación suave: fade + micro-movimiento vertical (`duration: 1.0, ease: [0.4, 0, 0.2, 1]`)
- Dots indicadores + barra de progreso dorada
- CTA "¿Ya eres parte de la familia? ¡Comparte tu foto!" → WhatsApp

**Fotos reales** en `/public/clientes/cliente1.jpg` … `cliente10.jpg`. Para agregar más fotos: guardar en esa carpeta y añadir entrada al array `customerPhotos` en el componente.

### Orden de secciones en Home (`src/pages/Home.tsx`)
Hero → PromosBanner → Brands → Categories → BrandSelector → **FinancingTeaser** → FinancingCalculator → SpareParts → Services → Blog → Testimonials → HappyCustomers → Locations

### FinancingTeaser (`src/sections/FinancingTeaser.tsx`)
Sección visual previa a la calculadora: muestra 4 stats (tasa mínima, plazo máx, nº financieras, velocidad de desembolso) + tira de logos de las 8 financieras. Cada logo navega a `/financiamiento?financiera=<id>`. El botón CTA navega a `/financiamiento`. No tiene lógica de cálculo — es puramente informativa/captadora.

### Sección Categorías — carousel AKT-style (`src/sections/Categories.tsx`)
Rediseñada como carousel horizontal inspirado en aktmotos.com. Puntos clave:

- **5 tarjetas** con imágenes PNG de producto en `/public/categories/` (gixxer.png, nkd.png, burgamn.png, special-110.png, xr.png)
- Cada categoría define `focalX` y `focalY` (%) + `transform: scale(2.2)` con `transformOrigin` al punto focal → simula zoom al faro delantero de la moto
- Hover escala a `scale(2.38)` vía `onMouseEnter/onMouseLeave` directos en el `<img>` (no Framer Motion, para máximo rendimiento)
- Layout: `overflow-x-auto + scroll-snap`, sin scrollbar visible (`no-scrollbar` clase custom en `index.css`)
- Flechas circulares izquierda/derecha hacen `scrollBy` de exactamente 1 card width + gap
- Texto y botón "Conócelas" son overlay inferior con gradiente oscuro

**Para ajustar el zoom focal de una moto**: cambiar `focalX`/`focalY` en el array `CATEGORIES`. Valores más altos en X mueven el recorte hacia la derecha de la imagen.

### Calculadora de Financiamiento — selector de financieras (`src/sections/FinancingCalculator.tsx`)
Rediseñada con selector de 8 entidades financieras reales (datos 2026):

| ID | Tasa mensual | Comisión | Plazo máx |
|---|---|---|---|
| `progreser` | 1.83% | 0% | 60 m |
| `bancobogota` | 1.26% | 0% | 60 m |
| `sufi` | 1.73% | 0% | 48 m |
| `brilla` | 1.81% | 0.93% | 48 m |
| `addi` | 1.83% | 3% | 36 m |
| `venfi` | 1.80% | 3% | 36 m |
| `sistecredito` | 1.90% | 10% | 36 m |
| `crediorbe` | 3.72% | 0% | 24 m |

- `selectedFin` controla tasa, comisión y plazo máximo disponible de manera reactiva
- La comisión es un cobro único sobre el monto financiado (no sobre el precio total), se muestra separado en los resultados
- Los plazos se deshabilitan si superan `fin.maxMonths` de la financiera seleccionada
- El color de la sección (acento, botones, tarjeta resultado) cambia al color de la financiera activa
- El mensaje de WhatsApp incluye el nombre de la financiera seleccionada
- La versión `compact` (usada dentro de `MotorcyclePage`) también tiene el selector de financieras

### Página de Sucursales (`src/pages/SucursalesPage.tsx`)
23 sucursales (22 abiertas + 1 con `estado: 'cerrado-temporal'`) en `src/data/sucursales.ts`. Ciudades: Pereira (5), Dosquebradas (1), Santa Rosa de Cabal (6), Quimbaya (2), Montenegro (1), Viterbo (1), Chinchiná (1), Neiva (6). Fuente oficial: `BASE DATOS PUNTOS IBIZA Y CLASSE MOTOS.xlsx`. Los `id` NO se renumeran ni se reusan: los QR impresos de opiniones usan `/opinion?s=<id>` (los id 5 y 11 quedaron libres al retirar dos puntos y no se vuelven a usar).
El numero publico ("N sucursales") sale de `SUCURSALES_ABIERTAS` en `src/data/sucursales.ts`, que cuenta las que no estan `cerrado-temporal`; solo `index.html` y `public/eliminacion-datos.html` lo llevan escrito a mano.

- Filtro sticky por ciudad (pills horizontales con scroll)
- `TarjetaSucursal`: foto principal + miniaturas inline + lightbox al hacer clic
- `getMapsUrl()` — usa `placeUrl` si existe, sino genera búsqueda por nombre+dirección
- `getWaUrl()` — genera mensaje de WhatsApp preformateado con marca y dirección
- Fotos en `/public/sucursales/<id>/foto-*.jpg`; si una sucursal no tiene fotos muestra `<SinFoto>` placeholder

### SearchOverlay (`src/components/SearchOverlay.tsx`)
Búsqueda global de motos accesible desde la Navbar. Arquitectura:
- `SearchProvider` — contexto + atajo de teclado + renderiza el overlay
- `useSearch()` — hook público para abrir/cerrar desde cualquier componente
- Sin query: muestra las 6 motos `featured` del catálogo
- Con query: filtra por `model`, `brand`, `category` (hasta 8 resultados)
- Navegación con ↑↓ + Enter; seleccionar navega a `/moto/:id` y cierra el overlay

### Reveal (`src/components/Reveal.tsx`)
Wrapper de scroll-reveal reutilizable basado en Framer Motion `whileInView`. Props: `delay`, `direction` (`up` | `left` | `right` | `fade`), `amount`. Usado en `PrivacyPage` y `FinancingPage`.

### PrivacyPage (`src/pages/PrivacyPage.tsx`)
Política de tratamiento de datos completa (Ley 1581/2012). Ruta `/privacidad`. Tema oscuro (`bg-[#080808]`), 9 secciones, cada una envuelta en `<Reveal>`. El Footer y los formularios de `AppointmentPage` y `MotorcyclePage` enlazan a esta página.

### Cumplimiento legal
- **Formularios con consentimiento explícito**: `AppointmentPage` y el modal de cotización en `MotorcyclePage` tienen checkbox requerido antes de enviar (estado `privacyAccepted`).
- **Disclaimer financiero**: `FinancingCalculator` muestra caja de advertencia prominente aclarando que la simulación no es oferta de crédito y que Ibiza Motos no es entidad financiera.

### Animaciones globales (`src/index.css`)
Keyframes añadidos: `fadeUp`, `progressBar`. Ambos usados en los sliders de `BrandSelector` y `Categories`.
Textura de ruido global en `body::after` (opacity 0.028, SVG `feTurbulence`, z-index 9999, pointer-events none).
