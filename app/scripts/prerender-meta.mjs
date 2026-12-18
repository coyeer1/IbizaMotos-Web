// Genera un index.html por ruta con sus propias etiquetas, a partir del
// dist/index.html que acaba de producir Vite. Sin navegador: sustitucion de
// texto. Corre despues de `vite build`.
import { buildSync } from 'esbuild';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

import { rutasCiudadSitemap } from './paginas-ciudad/datos.mjs';
import { rutasCategoriaSitemap } from './paginas-categoria/datos.mjs';

const DIST = 'dist';
const PUBLIC = 'public';

/** Carga un modulo TypeScript del proyecto desde Node, via esbuild. */
function cargarTS(entrada, nombre) {
  const salida = join(mkdtempSync(join(tmpdir(), 'prerender-')), `${nombre}.mjs`);
  buildSync({
    entryPoints: [entrada],
    bundle: true, format: 'esm', platform: 'node', outfile: salida,
    logLevel: 'silent',
  });
  return import(pathToFileURL(salida).href);
}

const seo = await cargarTS('src/lib/seoTexts.ts', 'seoTexts');
const datos = await cargarTS('src/data/motorcycles.ts', 'motorcycles');
const blog = await cargarTS('src/data/blogPosts.ts', 'blogPosts');
// Solo para el sitemap: hay que saber que ciudades tienen sedes abiertas.
const { SUCURSALES } = await cargarTS('src/data/sucursales.ts', 'sucursales');

const { SITE, FALLBACK_IMAGE } = seo;

const escaparAttr = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const escaparHtml = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Absoluta + codificada. encodeURI convierte los espacios en %20. */
const urlAbsoluta = (ruta) => encodeURI(SITE + (ruta.startsWith('/') ? ruta : `/${ruta}`));

/**
 * WhatsApp no renderiza WebP de forma confiable. Busca el hermano .png o .jpg
 * en public/; si no existe, cae al logo. Devuelve [url, usoFallback].
 */
function imagenParaCompartir(ruta) {
  if (!ruta) return [urlAbsoluta(FALLBACK_IMAGE), true];
  // Las rutas del catalogo vienen SIN codificar ("descarga (1).webp"), asi que
  // se usan tal cual para buscar en disco. Codificar es cosa de urlAbsoluta.
  for (const ext of ['.png', '.jpg', '.jpeg']) {
    const candidata = ruta.replace(/\.[a-z0-9]+$/i, ext);
    if (existsSync(join(PUBLIC, candidata))) return [urlAbsoluta(candidata), false];
  }
  if (/\.(png|jpe?g)$/i.test(ruta) && existsSync(join(PUBLIC, ruta))) {
    return [urlAbsoluta(ruta), false];
  }
  return [urlAbsoluta(FALLBACK_IMAGE), true];
}

/** Reemplaza la etiqueta completa, sin depender del orden de atributos. */
function ponerMeta(html, attr, clave, contenido) {
  const tag = `<meta ${attr}="${clave}" content="${escaparAttr(contenido)}" />`;
  const re = new RegExp(`<meta[^>]*\\s${attr}="${clave}"[^>]*>`, 'i');
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

function ponerCanonical(html, url) {
  const tag = `<link rel="canonical" href="${escaparAttr(url)}" />`;
  const re = /<link[^>]*rel="canonical"[^>]*>/i;
  return re.test(html) ? html.replace(re, tag) : html.replace('</head>', `    ${tag}\n  </head>`);
}

function aplicar(base, { title, description, url, image, type }) {
  let html = base.replace(/<title>[\s\S]*?<\/title>/, `<title>${escaparHtml(title)}</title>`);
  html = ponerCanonical(html, url);
  html = ponerMeta(html, 'name', 'description', description);
  html = ponerMeta(html, 'property', 'og:title', title);
  html = ponerMeta(html, 'property', 'og:description', description);
  html = ponerMeta(html, 'property', 'og:url', url);
  html = ponerMeta(html, 'property', 'og:type', type);
  html = ponerMeta(html, 'property', 'og:image', image);
  html = ponerMeta(html, 'name', 'twitter:title', title);
  html = ponerMeta(html, 'name', 'twitter:description', description);
  html = ponerMeta(html, 'name', 'twitter:image', image);
  return html;
}

/**
 * Inserta un bloque JSON-LD antes de </head>, sin tocar los que ya existen
 * (Organization y MotorcycleDealer viven en index.html).
 */
function agregarJsonLd(html, objeto) {
  const json = JSON.stringify(objeto, null, 2).replace(/</g, '\\u003c');
  const bloque = `    <script type="application/ld+json">\n${json}\n    </script>\n`;
  return html.replace('</head>', `${bloque}  </head>`);
}

function productoDeMoto(m, url, image, description) {
  const producto = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${m.brand} ${m.model} ${m.year}`,
    brand: { '@type': 'Brand', name: m.brand },
    category: m.category,
    image,
    description,
    url,
  };
  // Sin precio cargado no se declara offers: un price 0 seria un dato falso
  // y Google penaliza el marcado incorrecto.
  if (m.price > 0) {
    producto.offers = {
      '@type': 'Offer',
      price: String(m.price),
      priceCurrency: 'COP',
      availability: 'https://schema.org/InStock',
      url,
      seller: { '@id': `${SITE}/#organization` },
    };
  }
  return producto;
}

function escribir(ruta, html) {
  const destino = join(DIST, ruta.replace(/^\//, ''), 'index.html');
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, html, 'utf8');
}

// --- Rutas fijas: titulo y descripcion propios de cada una ---
// /privacidad y /eliminacion-datos NO van aqui: son HTML estatico propio
// (public/privacidad.html, public/eliminacion-datos.html) al que vercel.json
// reescribe.
//
// OJO con el motivo, porque esto estuvo mal escrito aqui hasta el 2026-11-23:
// en Vercel **el filesystem gana al rewrite**, no al contrario (comprobado en
// vivo: /sucursales devuelve su propio HTML de 7.479 B, no el index). Y es
// justo por eso que no se pueden generar: si existiera dist/privacidad/index.html,
// Vercel lo serviria desde el filesystem, el rewrite a privacidad.html nunca
// correria, y Meta se quedaria sin el HTML real que necesita leer sin JS.
// No hay nada que "arreglar" en vercel.json: esa misma regla es la que hace que
// dist/motos-neiva/index.html se sirva tal cual.
// Igual deben quedar en el sitemap: ver RUTAS_SOLO_SITEMAP mas abajo.
// Los textos NO viven aqui: salen de src/lib/seoTexts.ts (RUTAS_FIJAS), que es la
// misma fuente que lee useSEO dentro del SPA. Antes habia una copia literal en cada
// lado y no coincidian: el HTML crudo iba sin ciudad y sin tildes, asi que la unica
// mencion de Neiva en un titulo existia solo despues de ejecutar JavaScript.
// Aqui solo quedan las rutas y su prioridad en el sitemap.
const FIJAS = ['/sucursales', '/financiamiento', '/citas', '/opinion', '/terminos', '/marca/todas'];

// Rutas que existen como HTML estatico servido por rewrite (ver vercel.json)
// y por eso no se generan como pagina, pero que igual deben aparecer en el
// sitemap para que Google y Meta las indexen.
const RUTAS_SOLO_SITEMAP = ['/privacidad', '/eliminacion-datos'];

// --- Encabezado de la portada ---
// Las motos del hero cambian cada mes con los bonos (src/data/heroSlides.ts), asi
// que la foto que se precarga no puede ir escrita en index.html: se pone aqui la de
// la primera moto que sale. Y solo en la portada: las demas paginas no muestran el
// hero, y precargar esa foto le quitaba ancho de banda a su propia imagen.
const { elegirSlidesHero } = await cargarTS('src/data/heroSlides.ts', 'heroSlides');
const LINK_PRELOAD_HERO = /<link rel="preload" as="image" href="[^"]*"[^>]*>/;
const COMENTARIO_PRELOAD_HERO = /[ \t]*<!-- Preload de la primera imagen del hero[\s\S]*?-->\r?\n/;
const portada = readFileSync(join(DIST, 'index.html'), 'utf8');
if (!LINK_PRELOAD_HERO.test(portada)) {
  console.error('prerender: dist/index.html ya no trae el <link rel="preload"> del hero; revisa index.html');
  process.exit(1);
}
const fotoHero = elegirSlidesHero(datos.motorcycles)[0].slide.image;
writeFileSync(join(DIST, 'index.html'),
  portada.replace(LINK_PRELOAD_HERO, `<link rel="preload" as="image" href="${escaparAttr(fotoHero)}" fetchpriority="high" />`), 'utf8');

const base = portada.replace(COMENTARIO_PRELOAD_HERO, '').replace(new RegExp(`[ \\t]*${LINK_PRELOAD_HERO.source}\\r?\\n?`), '');
const sinRaster = [];
let total = 0;
const rutasSitemap = [];

// Motos
for (const m of datos.motorcycles) {
  const ruta = seo.motoPath(m);
  const [image, fallback] = imagenParaCompartir(m.images?.[0]);
  if (fallback) sinRaster.push(`${m.id} — ${m.brand} ${m.model}`);
  const url = urlAbsoluta(ruta);
  const description = seo.motoDescription(m);
  let html = aplicar(base, {
    title: seo.motoTitle(m), description, url, image, type: 'product',
  });
  html = agregarJsonLd(html, productoDeMoto(m, url, image, description));
  escribir(ruta, html);
  rutasSitemap.push({ ruta, prioridad: '0.8' });
  total++;
}

// Marcas
for (const b of datos.brands) {
  const ruta = `/marca/${b.slug}`;
  const [image] = imagenParaCompartir(b.logo);
  escribir(ruta, aplicar(base, {
    title: seo.brandTitle(b.name),
    description: seo.brandDescription(b.name),
    url: urlAbsoluta(ruta),
    image,
    type: 'website',
  }));
  rutasSitemap.push({ ruta, prioridad: '0.7' });
  total++;
}

// Blog
for (const p of blog.posts) {
  const ruta = `/blog/${p.id}`;
  const [image] = imagenParaCompartir(p.image);
  escribir(ruta, aplicar(base, {
    title: `${p.title} | Blog Ibiza Motos`,
    description: p.excerpt,
    url: urlAbsoluta(ruta),
    image,
    type: 'article',
  }));
  rutasSitemap.push({ ruta, prioridad: '0.6' });
  total++;
}

// Fijas
for (const ruta of FIJAS) {
  const texto = seo.RUTAS_FIJAS[ruta];
  // Sin esto, una ruta renombrada escribiria <title>undefined</title> en silencio.
  if (!texto) {
    throw new Error(`prerender: falta RUTAS_FIJAS['${ruta}'] en src/lib/seoTexts.ts`);
  }
  const { title, description } = texto;
  const [image] = imagenParaCompartir(FALLBACK_IMAGE);
  escribir(ruta, aplicar(base, {
    title, description, url: urlAbsoluta(ruta), image, type: 'website',
  }));
  rutasSitemap.push({ ruta, prioridad: '0.7' });
  total++;
}

console.log(`prerender: ${total} paginas`);
if (sinRaster.length) {
  console.log(`prerender: ${sinRaster.length} motos sin PNG/JPG, usan el logo al compartir:`);
  for (const s of sinRaster) console.log(`  - ${s}`);
}

// --- sitemap.xml desde el mismo catalogo que genero las paginas ---
// RUTAS_SOLO_SITEMAP se agrega aparte: no pasaron por el loop de FIJAS (no se
// generan como pagina), pero igual deben quedar indexadas.
// Paginas de ciudad: las escribe generar-paginas-ciudad.mjs despues de este
// script, pero el sitemap se arma aqui. Se aplica el MISMO filtro que el
// generador (sedes abiertas) para no listar una URL que no se va a escribir.
const rutasCiudad = rutasCiudadSitemap(SUCURSALES);
// Paginas de categoria: las escribe generar-paginas-categoria.mjs, tambien
// despues de este script. Mismo filtro que el generador (categoria con motos).
const rutasCategoria = rutasCategoriaSitemap(datos.motorcycles);

const hoy = new Date().toISOString().slice(0, 10);
const entradas = [
  { ruta: '/', prioridad: '1.0' },
  ...rutasSitemap,
  ...rutasCiudad,
  ...rutasCategoria,
  ...RUTAS_SOLO_SITEMAP.map((ruta) => ({ ruta, prioridad: '0.7' })),
];
const xml =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  entradas
    .map(({ ruta, prioridad }) =>
      `  <url>\n` +
      `    <loc>${urlAbsoluta(ruta)}</loc>\n` +
      `    <lastmod>${hoy}</lastmod>\n` +
      `    <priority>${prioridad}</priority>\n` +
      `  </url>`)
    .join('\n') +
  `\n</urlset>\n`;

writeFileSync(join(DIST, 'sitemap.xml'), xml, 'utf8');
console.log(`prerender: sitemap con ${entradas.length} URLs`);
