// Verifica lo que dejó prerender-meta.mjs. Se ejecuta con:
//   node scripts/verify-prerender.mjs
import assert from 'node:assert/strict';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { buildSync } from 'esbuild';

import { agruparPorDireccion, sedesAbiertasDe } from './paginas-ciudad/datos.mjs';

const salidaCat = join(mkdtempSync(join(tmpdir(), 'verify-')), 'motorcycles.mjs');
buildSync({
  entryPoints: ['src/data/motorcycles.ts'],
  bundle: true, format: 'esm', platform: 'node', outfile: salidaCat, logLevel: 'silent',
});
const { motorcycles: datosMotos } = await import(pathToFileURL(salidaCat).href);

const DIST = 'dist';
const leer = (ruta) => readFileSync(join(DIST, ruta, 'index.html'), 'utf8');

const og = (html, prop) => {
  const m = html.match(new RegExp(`<meta[^>]*property="${prop}"[^>]*content="([^"]*)"`, 'i'));
  return m ? m[1] : null;
};
const titulo = (html) => (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] ?? null;

// --- La raíz sigue existiendo y no se rompió ---
assert.ok(existsSync(join(DIST, 'index.html')), 'falta dist/index.html');
const home = readFileSync(join(DIST, 'index.html'), 'utf8');

// --- Una ficha de moto concreta ---
const refMoto = datosMotos.find((m) => m.id === '10');
assert.ok(refMoto, 'la moto de referencia id 10 ya no existe en el catalogo');
assert.ok(existsSync(join(DIST, 'moto', '10', 'index.html')), 'falta dist/moto/10/index.html');
const moto = leer('moto/10');

assert.notEqual(titulo(moto), titulo(home), 'la moto repite el titulo del home');
assert.notEqual(og(moto, 'og:title'), og(home, 'og:title'), 'la moto repite el og:title del home');
assert.match(og(moto, 'og:url'), /^https:\/\/ibizamotos\.co\/moto\/10$/);

// --- og:image: absoluta, raster y codificada ---
const img = og(moto, 'og:image');
assert.match(img, /^https:\/\/ibizamotos\.co\//, 'og:image no es absoluta');
assert.doesNotMatch(img, /\.webp(\?|$)/i, 'og:image en WebP: WhatsApp no lo renderiza');
assert.doesNotMatch(img, / /, 'og:image tiene espacios sin codificar');

// Ninguna pagina generada puede quedarse con un og:image en WebP o con espacios.
// Muestra tomada del catalogo real (primera, ultima y 3 intermedias) en vez de
// ids fijos: un id que ya no existe se saltaria en silencio (`continue`) y
// reduciria la cobertura sin que nadie se diera cuenta.
const idsCatalogo = datosMotos.map((m) => m.id);
const idsMuestra = [...new Set([
  idsCatalogo[0],
  idsCatalogo[Math.floor(idsCatalogo.length * 0.25)],
  idsCatalogo[Math.floor(idsCatalogo.length * 0.5)],
  idsCatalogo[Math.floor(idsCatalogo.length * 0.75)],
  idsCatalogo[idsCatalogo.length - 1],
])];
for (const id of idsMuestra) {
  const p = join(DIST, 'moto', id, 'index.html');
  if (!existsSync(p)) continue;
  const i = og(readFileSync(p, 'utf8'), 'og:image');
  assert.doesNotMatch(i, /\.webp(\?|$)/i, `moto ${id}: og:image en WebP`);
  assert.doesNotMatch(i, / /, `moto ${id}: og:image con espacios`);
}

// --- Marca y una pagina fija ---
assert.ok(existsSync(join(DIST, 'marca', 'suzuki', 'index.html')), 'falta dist/marca/suzuki');
assert.match(leer('marca/suzuki'), /Suzuki/);

assert.ok(existsSync(join(DIST, 'sucursales', 'index.html')), 'falta dist/sucursales');
assert.notEqual(titulo(leer('sucursales')), titulo(home), 'sucursales repite el titulo del home');

// --- /privacidad y /eliminacion-datos son HTML estatico, NO paginas generadas ---
// Si alguien las vuelve a meter en FIJAS, Vercel serviria el cascaron vacio de
// la SPA en vez del HTML real. El motivo es que en Vercel **el filesystem gana
// al rewrite**: con dist/privacidad/index.html presente, el rewrite de
// vercel.json a public/privacidad.html no llega a correr. Es la misma regla que
// hace servible dist/motos-neiva/index.html, asi que no se toca vercel.json.
assert.ok(
  !existsSync(join(DIST, 'privacidad', 'index.html')),
  'dist/privacidad/index.html existe: pisaria el HTML estatico de privacidad.html',
);
assert.ok(
  !existsSync(join(DIST, 'eliminacion-datos', 'index.html')),
  'dist/eliminacion-datos/index.html existe: pisaria el HTML estatico de eliminacion-datos.html',
);

// --- El HTML crudo trae EXACTAMENTE el texto de seoTexts, no una copia mocha ---
// El arreglo estructural (una sola fuente) ya hace imposible la divergencia; esto
// la detecta si alguien vuelve a escribir un literal en prerender-meta.mjs.
const salidaSeo = join(mkdtempSync(join(tmpdir(), 'verify-seo-')), 'seoTexts.mjs');
buildSync({
  entryPoints: ['src/lib/seoTexts.ts'],
  bundle: true, format: 'esm', platform: 'node', outfile: salidaSeo, logLevel: 'silent',
});
const { RUTAS_FIJAS, HOME_SEO } = await import(pathToFileURL(salidaSeo).href);

for (const [ruta, texto] of Object.entries(RUTAS_FIJAS)) {
  const dir = ruta.replace(/^\//, '');
  if (!existsSync(join(DIST, dir, 'index.html'))) continue;
  assert.equal(
    titulo(leer(dir)), texto.title,
    `${ruta}: el titulo del HTML crudo no es el de seoTexts (volvieron a separarse)`,
  );
}

// El home NO pasa por el prerender: su <title> y su meta description estan escritos
// a mano en index.html, y son lo que Google indexa de la pagina que hoy rankea para
// "motos pereira". HOME_SEO tiene que seguir siendo identico, o useSEO escribiria
// encima algo distinto. Si cierra una sucursal, esto se pone rojo y avisa en vez de
// dejar publicado un numero vencido.
assert.equal(
  titulo(home), HOME_SEO.title,
  'index.html y HOME_SEO se separaron. index.html lleva el numero de sucursales ' +
  'escrito a mano en el <title>, en la meta description y en el og:title: ' +
  'actualiza los tres a mano (app/index.html) y vuelve a correr el build.',
);
const descHome = (home.match(/<meta name="description" content="([^"]*)"/) || [])[1];
assert.equal(
  descHome, HOME_SEO.description,
  'index.html y HOME_SEO se separaron: actualiza la meta description de index.html',
);

// --- JSON-LD Product ---
const bloquesLd = (html) =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
    .map((m) => JSON.parse(m[1]));

const ldMoto = bloquesLd(moto).find((b) => b['@type'] === 'Product');
assert.ok(ldMoto, 'la ficha de moto no trae JSON-LD Product');
assert.equal(ldMoto.offers.priceCurrency, 'COP');
assert.equal(String(ldMoto.offers.price), String(refMoto.price));
assert.equal(ldMoto.offers.seller['@id'], 'https://ibizamotos.co/#organization');
assert.equal(ldMoto.brand.name, refMoto.brand);
assert.equal(ldMoto.image, og(moto, 'og:image'));

// Los bloques del sitio siguen ahi y siguen siendo JSON valido.
const tiposHome = bloquesLd(home).map((b) => b['@type']);
assert.ok(tiposHome.includes('Organization'), 'se perdio el JSON-LD Organization');
assert.ok(tiposHome.includes('MotorcycleDealer'), 'se perdio el JSON-LD MotorcycleDealer');

// Una moto sin precio no debe declarar offers.
const sinPrecio = datosMotos.find((m) => !m.price || m.price <= 0);
if (sinPrecio) {
  const h = readFileSync(join(DIST, 'moto', String(sinPrecio.id), 'index.html'), 'utf8');
  const ld = bloquesLd(h).find((b) => b['@type'] === 'Product');
  assert.ok(ld, `moto ${sinPrecio.id}: falta el Product`);
  assert.equal(ld.offers, undefined, `moto ${sinPrecio.id}: declara offers sin precio`);
}

// --- llms.txt: Markdown con H1, servido por filesystem igual que robots.txt ---
// Los robots de IA (GPTBot, ClaudeBot, PerplexityBot) no ejecutan JavaScript: este
// archivo es lo unico del sitio que leen entero sin depender del SPA.
assert.ok(existsSync(join(DIST, 'llms.txt')), 'falta dist/llms.txt');
const llms = readFileSync(join(DIST, 'llms.txt'), 'utf8');
assert.match(llms, /^# /, 'llms.txt no empieza con un H1 de Markdown');
assert.match(llms, /ibizamotos\.co/, 'llms.txt no nombra el dominio');
assert.match(llms, /Neiva/, 'llms.txt no menciona Neiva');
assert.doesNotMatch(llms, /<html|<div/i, 'llms.txt trae HTML: es Markdown');
// Lo lee un agente que no puede comprobarlo: no puede decir que TODAS las rutas se
// leen sin JavaScript. Solo la <head> va prerenderizada; el <body> de las 192 rutas
// del SPA llega vacio, que es justo el motivo de que exista este archivo.
assert.doesNotMatch(
  llms, /cada ruta[^.]*sin ejecutar JavaScript/i,
  'llms.txt promete que todas las rutas se leen sin JS, y no es cierto',
);
// Y no puede vender el taller como disponible mientras el flag lo tenga apagado.
const cfg = readFileSync('src/lib/config.ts', 'utf8');
if (/WORKSHOP_BOOKING_ENABLED:\s*boolean\s*=\s*false/.test(cfg)) {
  assert.doesNotMatch(
    llms, /agendar|agenda en linea|reserva/i,
    'llms.txt ofrece agendar taller y WORKSHOP_BOOKING_ENABLED es false',
  );
}

// --- sitemap generado desde el catalogo ---
const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const locsMoto = locs.filter((u) => u.includes('/moto/'));

assert.equal(
  locsMoto.length, datosMotos.length,
  `el sitemap trae ${locsMoto.length} motos y el catalogo tiene ${datosMotos.length}`,
);
assert.ok(locs.includes('https://ibizamotos.co/'), 'falta la home en el sitemap');
assert.ok(locs.includes('https://ibizamotos.co/sucursales'), 'falta /sucursales en el sitemap');
// No se generan como pagina (HTML estatico), pero deben seguir indexadas.
assert.ok(locs.includes('https://ibizamotos.co/privacidad'), 'falta /privacidad en el sitemap');
assert.ok(locs.includes('https://ibizamotos.co/eliminacion-datos'), 'falta /eliminacion-datos en el sitemap');
assert.equal(new Set(locs).size, locs.length, 'el sitemap tiene URLs repetidas');
assert.ok(!locs.some((u) => u.includes('/admin')), 'el sitemap expone /admin');

// --- Pagina de ciudad: /motos-neiva ---
assert.ok(existsSync(join(DIST, 'motos-neiva', 'index.html')), 'falta dist/motos-neiva');
const neivaHtml = leer('motos-neiva');
assert.notEqual(titulo(neivaHtml), titulo(home), 'motos-neiva repite el titulo del home');
assert.match(titulo(neivaHtml), /Neiva/);
assert.doesNotMatch(neivaHtml, /id="root"/, 'motos-neiva trae el cascaron del SPA');
assert.doesNotMatch(
  neivaHtml, /<script(?![^>]*application\/ld\+json)/i,
  'motos-neiva carga JavaScript',
);

// Review Focus 5: el presupuesto se hace cumplir, no se sugiere.
const kbNeiva = Buffer.byteLength(neivaHtml, 'utf8') / 1024;
assert.ok(kbNeiva <= 40, 'motos-neiva pesa ' + kbNeiva.toFixed(1) + ' KB y el presupuesto son 40 KB');

// --- Paginas de categoria: las 7, sobre dist/ ---
// Son el unico sitio del que Google saca enlaces en HTML crudo hacia las fichas
// de moto: el <body> del SPA llega vacio. Si estas paginas dejaran de escribirse,
// las 164 motos volverian a quedar sin un solo enlace rastreable.
const CATS = ['scooters', 'city', 'urban-sport', 'enduro', 'adventure', 'rebels', 'motocarros'];
const titulosCat = new Set();
let motosEnlazadas = 0;

for (const slug of CATS) {
  const dir = 'motos-' + slug;
  assert.ok(existsSync(join(DIST, dir, 'index.html')), 'falta dist/' + dir);
  const html = leer(dir);

  assert.doesNotMatch(html, /id="root"/, dir + ' trae el cascaron del SPA');
  assert.equal(
    (html.match(/<script/g) || []).length, 1,
    dir + ' carga JavaScript: solo puede llevar el <script> del JSON-LD',
  );

  const t = titulo(html);
  assert.notEqual(t, titulo(home), dir + ' repite el titulo del home');
  assert.ok(!titulosCat.has(t), 'dos paginas de categoria comparten el titulo: ' + t);
  titulosCat.add(t);
  assert.ok(t.length <= 65, dir + ' tiene un titulo de ' + t.length + ' caracteres');

  assert.match(
    html, new RegExp('<link rel="canonical" href="https://ibizamotos\\.co/' + dir + '">'),
    dir + ' no declara su propia canonical',
  );

  const kb = Buffer.byteLength(html, 'utf8') / 1024;
  assert.ok(kb <= 45, dir + ' pesa ' + kb.toFixed(1) + ' KB y el presupuesto son 45 KB');

  motosEnlazadas += (html.match(/href="\/moto\//g) || []).length;

  assert.match(sitemap, new RegExp('<loc>https://ibizamotos\\.co/' + dir + '</loc>'),
    dir + ' no esta en el sitemap');
}

// Entre las 7 tienen que quedar enlazadas TODAS las motos del catalogo, cada una
// una sola vez: ese es el punto de haberlas hecho.
assert.equal(
  motosEnlazadas, datosMotos.length,
  'las paginas de categoria enlazan ' + motosEnlazadas + ' motos y el catalogo tiene ' +
  datosMotos.length + ': alguna categoria quedo fuera',
);

// Las 6 direcciones reales estan en el HTML crudo.
const salidaSedes = join(mkdtempSync(join(tmpdir(), 'verify-sedes-')), 'sucursales.mjs');
buildSync({
  entryPoints: ['src/data/sucursales.ts'],
  bundle: true, format: 'esm', platform: 'node', outfile: salidaSedes, logLevel: 'silent',
});
const { SUCURSALES } = await import(pathToFileURL(salidaSedes).href);
const sedesNeiva = sedesAbiertasDe(SUCURSALES, 'Neiva');
assert.ok(sedesNeiva.length > 0, 'Neiva se quedo sin sedes abiertas');
const gruposNeivaEsperados = agruparPorDireccion(sedesNeiva).length;
for (const sede of sedesNeiva) {
  assert.ok(neivaHtml.includes(sede.direccion), 'falta la direccion de la sede ' + sede.id);
}

// El JSON-LD de la ciudad viaja en el HTML crudo, sin ejecutar JS. Y NUNCA el
// dealer de Pereira: el prerender lo clona en las demas paginas y aqui seria
// una senal contradictoria.
const ldNeiva = bloquesLd(neivaHtml)
  .flatMap((b) => (Array.isArray(b['@graph']) ? b['@graph'] : [b]));
// El numero sale de los datos, no de un 6 escrito a mano: si cierra o abre una
// sede, la pagina se ajusta sola y esta asercion la sigue.
assert.equal(
  ldNeiva.filter((n) => n['@type'] === 'MotorcycleDealer').length,
  gruposNeivaEsperados,
  'motos-neiva no trae un MotorcycleDealer por direccion abierta',
);
assert.ok(ldNeiva.some((n) => n['@type'] === 'FAQPage'), 'motos-neiva no trae FAQPage');
assert.doesNotMatch(neivaHtml, /#dealer-main/, 'motos-neiva copia el dealer de Pereira');

// Esta en el sitemap (la unicidad ya la comprueba la asercion de arriba).
assert.ok(locs.includes('https://ibizamotos.co/motos-neiva'), 'falta /motos-neiva en el sitemap');

// Y no se piso ninguna pagina que ya existia.
assert.ok(existsSync(join(DIST, 'moto', '10', 'index.html')), 'se perdio dist/moto/10');
assert.ok(existsSync(join(DIST, 'sucursales', 'index.html')), 'se perdio dist/sucursales');
assert.doesNotMatch(leer('sucursales'), /Motos nuevas en Neiva/, 'la pagina de ciudad piso /sucursales');

console.log('verify-prerender: OK');
