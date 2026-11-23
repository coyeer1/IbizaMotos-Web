// Pruebas de las paginas de ciudad (scripts/paginas-ciudad/). Se ejecuta con:
//   node scripts/check-paginas-ciudad.mjs
// No toca disco ni red: funciones puras contra los datos reales de sucursales.ts.
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import * as d from './paginas-ciudad/datos.mjs';
import * as p from './paginas-ciudad/plantilla.mjs';

/** Carga un modulo TypeScript del proyecto desde Node, via esbuild. */
function cargarTS(entrada, nombre) {
  const salida = join(mkdtempSync(join(tmpdir(), 'paginas-ciudad-')), `${nombre}.mjs`);
  buildSync({
    entryPoints: [entrada],
    bundle: true, format: 'esm', platform: 'node', outfile: salida,
    logLevel: 'silent',
  });
  return import(pathToFileURL(salida).href);
}

const { SUCURSALES } = await cargarTS('src/data/sucursales.ts', 'sucursales');
const { motorcycles } = await cargarTS('src/data/motorcycles.ts', 'motorcycles');

const SITE = 'https://ibizamotos.co';

// --- Seleccion de sedes por ciudad ---
const neiva = d.sedesAbiertasDe(SUCURSALES, 'Neiva');
assert.equal(neiva.length, 6, 'Neiva debe tener 6 sedes abiertas');
assert.deepEqual(d.marcasDe(neiva), ['Honda', 'Vento', 'Bajaj']);

// Santa Rosa tiene 6 sedes pero una esta cerrada temporalmente.
assert.equal(d.sedesAbiertasDe(SUCURSALES, 'Santa Rosa de Cabal').length, 5);

// Review Focus 4: una ciudad inexistente o sin sedes abiertas devuelve vacio, no revienta.
assert.deepEqual(d.sedesAbiertasDe(SUCURSALES, 'Leticia'), []);

// --- Deduplicacion por direccion ---
// Pereira id 4 (Hero) y id 25 (Multimarca) comparten local.
const gruposPei = d.agruparPorDireccion(d.sedesAbiertasDe(SUCURSALES, 'Pereira'));
assert.equal(gruposPei.length, 4, 'Pereira: 5 sedes en 4 direcciones distintas');
const compartido = gruposPei.find((g) => g.sedes.length === 2);
assert.ok(compartido, 'no se agrupo el local compartido de Calle 26');
assert.deepEqual(compartido.sedes.map((s) => s.id).sort((a, b) => a - b), [4, 25]);
// 'Multimarca' no es una marca que anunciar.
assert.deepEqual(compartido.marcas, ['Hero']);

// Santa Rosa id 8 dice "Cr 14 #16-11" y id 10 "Cra 14 #16-11": mismo local, mismo
// lat/lng y mismo placeUrl. Normalizar la via es lo que evita dos nodos en una
// sola direccion, que es justo lo que Google castiga.
const gruposSR = d.agruparPorDireccion(d.sedesAbiertasDe(SUCURSALES, 'Santa Rosa de Cabal'));
const crCra = gruposSR.find((g) => g.sedes.some((s) => s.id === 8));
assert.ok(crCra, 'no encontre el grupo de la sede 8');
assert.deepEqual(crCra.sedes.map((s) => s.id).sort((a, b) => a - b), [8, 10],
  '"Cr 14 #16-11" y "Cra 14 #16-11" tienen que caer en el mismo grupo');

// Neiva no colapsa ninguna: 6 direcciones distintas.
const gruposNei = d.agruparPorDireccion(neiva);
assert.equal(gruposNei.length, 6, 'Neiva: 6 sedes en 6 direcciones distintas');

// --- Nodos JSON-LD ---
const nodos = d.nodosDealer(gruposNei, 'Neiva', 'Huila', SITE);
assert.equal(nodos.length, 6);
for (const n of nodos) {
  assert.equal(n['@type'], 'MotorcycleDealer');
  assert.equal(n.address.addressLocality, 'Neiva');
  assert.equal(n.address.addressRegion, 'Huila');
  assert.equal(n.address.addressCountry, 'CO');
  assert.ok(n.address.streetAddress, 'nodo sin streetAddress');
  assert.ok(Number.isFinite(n.geo.latitude) && Number.isFinite(n.geo.longitude));
  assert.match(n.telephone, /^\+57\d{10}$/, `telefono mal formado: ${n.telephone}`);
  assert.equal(n.parentOrganization['@id'], `${SITE}/#organization`);
  // Horarios: no se publican (ver spec 5.6).
  assert.equal(n.openingHoursSpecification, undefined);
  // Nunca el dealer de Pereira ni un nombre geograficamente falso.
  assert.ok(n.name && !/Eje Cafetero/.test(n.name), 'nombre geograficamente falso en Neiva');
  assert.notEqual(n['@id'], `${SITE}/#dealer-main`);
  assert.equal(n.aggregateRating, undefined, 'no se marca aggregateRating');
}
assert.equal(new Set(nodos.map((n) => n['@id'])).size, nodos.length, '@id repetidos');

// --- Review Focus 2: sede sin ficha de Google ---
const sinFicha = gruposNei.find((g) => !g.placeUrl);
assert.ok(sinFicha, 'se esperaba al menos un grupo sin ficha de Maps (id 23/24)');
const nodoSinFicha = d.nodosDealer([sinFicha], 'Neiva', 'Huila', SITE)[0];
assert.equal(nodoSinFicha.sameAs, undefined, 'sameAs vacio en una sede sin ficha');
assert.match(d.urlMaps(sinFicha), /^https:\/\/(www\.)?google\.com\/maps\//);

// sameAs solo se emite donde Google tiene una ficha que de verdad identifica a
// Ibiza. De los 4 placeUrl de Neiva, el de la sede 17 resuelve a una direccion
// pelada y el de la 18 a "GRUPO UMA BAJAJ", que es otra empresa: declarar
// sameAs ahi le estaria diciendo a Google que somos ellos.
const conNombre = gruposNei.filter((g) => g.nombreGoogle);
assert.equal(conNombre.length, 2, 'solo las sedes 16 y 19 tienen ficha propia de Ibiza');
for (const g of gruposNei) {
  const [n] = d.nodosDealer([g], 'Neiva', 'Huila', SITE);
  if (g.nombreGoogle) {
    assert.equal(n.sameAs, g.placeUrl, 'la sede con ficha propia deberia declarar sameAs');
    assert.equal(n.name, g.nombreGoogle, 'el nombre de Google gana sobre la formula');
  } else {
    assert.equal(n.sameAs, undefined, 'sameAs apuntando a una ficha que no es de Ibiza');
    assert.match(n.name, /^Ibiza Motos/, 'la formula debe empezar por Ibiza Motos');
    assert.match(n.name, /Neiva/, 'la formula debe nombrar la ciudad');
  }
}

// --- image: solo donde hay foto real (spec 5.8) ---
const conFoto = gruposNei.filter((g) => g.sedes.some((x) => x.fotos?.length));
assert.equal(conFoto.length, 4, 'en Neiva solo 4 sedes tienen fotos (las 23 y 24 no)');
for (const g of gruposNei) {
  const [n] = d.nodosDealer([g], 'Neiva', 'Huila', SITE);
  if (g.sedes.some((x) => x.fotos?.length)) {
    assert.match(n.image, /^https:\/\/ibizamotos\.co\/sucursales\//, 'image mal formada');
  } else {
    assert.equal(n.image, undefined, 'image vacia en una sede sin fotos');
  }
}

// --- nombreDealer: formula de respaldo ---
const sede23 = neiva.find((s) => s.id === 23);
assert.equal(
  d.nombreDealer({ direccion: sede23.direccion, marcas: ['Vento'], sedes: [sede23] }, 'Neiva'),
  'Ibiza Motos Vento — Neiva, Calle 12',
);
// Un grupo donde solo hay Multimarca no deja un nombre con doble espacio.
assert.equal(
  d.nombreDealer({ direccion: 'Calle 26 #6-58', marcas: [], sedes: [] }, 'Pereira'),
  'Ibiza Motos — Pereira, Calle 26',
);

// --- slug ---
assert.equal(d.slug('Santa Rosa de Cabal'), 'santa-rosa-de-cabal');
assert.equal(d.slug('Chinchiná'), 'chinchina');
assert.equal(d.slug('Neiva'), 'neiva');

// La forma de la URL vive en un solo sitio (plantilla, generador y sitemap).
assert.equal(d.rutaCiudad('Neiva'), '/motos-neiva');
assert.equal(d.rutaCiudad('Santa Rosa de Cabal'), '/motos-santa-rosa-de-cabal');

// --- Las ciudades con pagina propia ---
// Solo Neiva en la fase 1: /motos-pereira competiria con el home, que es la
// pagina que hoy rankea para "motos pereira" (spec 5.1).
assert.deepEqual(d.CIUDADES_CON_PAGINA, ['Neiva']);
for (const c of d.CIUDADES_CON_PAGINA) {
  assert.ok(d.sedesAbiertasDe(SUCURSALES, c).length > 0, `${c} no tiene sedes abiertas`);
}

// ===========================================================================
// La pagina: HTML sin JS, legible de entrada
// ===========================================================================
const html = p.construirPagina({
  ciudad: 'Neiva',
  departamento: 'Huila',
  sedes: neiva,
  marcas: ['Honda', 'Vento', 'Bajaj'],
  motos: motorcycles,
  site: SITE,
  waCrm: '573207520113',
});

// Legible SIN ejecutar JS: nada de bundle, nada de #root.
assert.doesNotMatch(html, /<script(?![^>]*application\/ld\+json)/i, 'la pagina carga JS');
assert.doesNotMatch(html, /id="root"/, 'la pagina trae el cascaron del SPA');
assert.doesNotMatch(html, /<link[^>]*stylesheet[^>]*assets\//, 'enlaza el CSS de 145 KB de la app');

// Lo que Google tiene que poder leer de entrada.
assert.match(html, /<h1[^>]*>[^<]*Neiva/, 'falta el H1 con la ciudad');
assert.match(html, /<html lang="es"/);
assert.match(html, /rel="canonical" href="https:\/\/ibizamotos\.co\/motos-neiva"/);
assert.match(html, /<title>[^<]*Neiva[^<]*<\/title>/, 'el title no nombra la ciudad');
assert.match(html, /<meta name="description" content="[^"]{70,170}"/, 'description fuera de rango');
// Geo de Huila, no de Risaralda: index.html declara CO-RIS para todo el sitio.
assert.match(html, /name="geo\.region" content="CO-HUI"/);
assert.doesNotMatch(html, /CO-RIS/, 'la pagina de Neiva declara geo de Risaralda');

for (const sede of neiva) {
  assert.ok(html.includes(p.escaparHtml(sede.direccion)), 'falta la direccion de la sede ' + sede.id);
  assert.ok(html.includes('wa.me/57' + sede.telefono), 'falta el WhatsApp de la sede ' + sede.id);
  assert.ok(html.includes(p.escaparHtml(sede.asesor)), 'falta el asesor de la sede ' + sede.id);
}

// Honestidad: nombra las 3 marcas reales y NO promete las otras 3 en Neiva.
for (const m of ['Honda', 'Vento', 'Bajaj']) assert.match(html, new RegExp(m));
assert.doesNotMatch(html, /Suzuki.{0,40}en Neiva|AKT.{0,40}en Neiva|Hero.{0,40}en Neiva/i);
// Y enlaza el catalogo de cada marca que si esta.
for (const marca of ['honda', 'vento', 'bajaj']) {
  assert.match(html, new RegExp('href="/marca/' + marca + '"'), 'falta el enlace a /marca/' + marca);
}

// No se publica inventario que se vence, ni horarios, ni tasas, ni cuotas.
assert.doesNotMatch(html, /\b167\b|unidades disponibles/, 'publica conteos de inventario');
assert.doesNotMatch(html, /\d{1,2}:\d{2}\s*(a\.?m|p\.?m|AM|PM)/, 'publica horarios');
assert.doesNotMatch(html, /\d[,.]\d{1,2}\s*%/, 'publica tasas');
assert.doesNotMatch(html, /cuota de \$|cuotas desde \$/i, 'publica cuotas');

// CTA al WhatsApp del CRM con marca de origen.
assert.match(html, /wa\.me\/573207520113/);
assert.match(html, /web(%2F|\/)neiva/i, 'el mensaje del CTA no trae la marca de origen');

// Enlaces cruzados al hub y al home.
assert.match(html, /href="\/sucursales"/, 'falta el enlace cruzado a /sucursales');
assert.match(html, /href="\/"/, 'falta el enlace al home');

// --- JSON-LD: valido, 6 dealers, FAQ, breadcrumb y WebPage ---
const bloques = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((m) => JSON.parse(m[1]));
assert.ok(bloques.length > 0, 'la pagina no trae JSON-LD');
const nodosLd = bloques.flatMap((b) => (Array.isArray(b['@graph']) ? b['@graph'] : [b]));
const tipos = nodosLd.map((b) => b['@type']);
assert.equal(tipos.filter((t) => t === 'MotorcycleDealer').length, 6);
assert.ok(tipos.includes('FAQPage'));
assert.ok(tipos.includes('BreadcrumbList'));
assert.ok(tipos.includes('WebPage'));
assert.doesNotMatch(html, /#dealer-main/, 'copia el MotorcycleDealer de Pereira');

// El FAQ responde de verdad, y lo que afirma esta tambien en el HTML visible:
// marcado y texto no se pueden separar.
const faq = nodosLd.find((b) => b['@type'] === 'FAQPage');
assert.ok(faq.mainEntity.length >= 3, 'el FAQ trae menos de 3 preguntas');
for (const q of faq.mainEntity) {
  assert.equal(q['@type'], 'Question');
  assert.ok(q.name && q.name.length > 10, 'pregunta vacia o muy corta');
  assert.equal(q.acceptedAnswer['@type'], 'Answer');
  assert.ok(q.acceptedAnswer.text.length > 30, 'respuesta muy corta: ' + q.name);
  assert.ok(html.includes(p.escaparHtml(q.name)), 'la pregunta no esta visible: ' + q.name);
}

// El FAQ de direcciones no repite la via dos veces ("Carrera 5: Carrera 5 #12-44"):
// esa respuesta la lee un asistente de voz en voz alta.
const qDir = faq.mainEntity.find((q) => /quedan las sedes/.test(q.name));
assert.ok(qDir, 'falta la pregunta de donde quedan las sedes');
for (const sede of neiva) {
  assert.ok(
    qDir.acceptedAnswer.text.includes(sede.direccion),
    'el FAQ de direcciones no trae ' + sede.direccion,
  );
}
assert.doesNotMatch(
  qDir.acceptedAnswer.text,
  /(Carrera|Calle|Cra)\s*\d+\s*[:,]\s*(Carrera|Calle|Cra)\s*\d+/,
  'el FAQ repite la via dos veces seguidas',
);

// Una sede sin fotos no nombra su marca dos veces en la misma tarjeta: el
// placeholder ya la lleva, asi que la etiqueta pequena sobra ahi.
// Cada tarjeta se acota en su </li>: sin eso, el ultimo trozo se lleva el resto
// del documento (la rejilla de motos incluida) y el conteo no mide nada.
const tarjetasSede = html.split('<li class="sede">').slice(1)
  .map((c) => c.slice(0, c.indexOf('</li>')));
assert.equal(tarjetasSede.length, 6, 'no hay 6 tarjetas de sede');
let conPlaceholder = 0;
for (const card of tarjetasSede) {
  if (!/class="sinfoto"/.test(card)) continue;
  conPlaceholder += 1;
  const marca = (card.match(/class="sinfoto">([^<]+)</) || [])[1];
  assert.ok(marca, 'placeholder sin marca');
  const veces = card.split(marca).length - 1;
  assert.equal(veces, 1, 'la tarjeta sin foto repite la marca ' + marca + ': ' + veces + ' veces');
}
assert.equal(conPlaceholder, 2, 'se esperaban 2 tarjetas sin foto (sedes 23 y 24)');

// El breadcrumb va Inicio > Sucursales > Neiva.
const bc = nodosLd.find((b) => b['@type'] === 'BreadcrumbList');
assert.deepEqual(bc.itemListElement.map((i) => i.name), ['Inicio', 'Sucursales', 'Neiva']);

// --- Review Focus 1: las sedes sin fotos (23 y 24) no dejan un <img> roto ---
assert.doesNotMatch(html, /<img[^>]*src=""/);
assert.doesNotMatch(html, /src="undefined"/);
assert.doesNotMatch(html, /src="null"/);
const imgs = html.match(/<img[^>]*>/g) ?? [];
assert.ok(imgs.length > 0, 'la pagina no trae ni una imagen');
for (const tag of imgs) {
  assert.match(tag, /width="\d+"/, 'img sin width: ' + tag);
  assert.match(tag, /height="\d+"/, 'img sin height: ' + tag);
  assert.match(tag, /alt="[^"]+"/, 'img sin alt: ' + tag);
}
// Primera imagen eager, el resto lazy.
assert.doesNotMatch(imgs[0], /loading="lazy"/, 'la primera imagen va lazy');
for (const tag of imgs.slice(1)) {
  assert.match(tag, /loading="lazy"/, 'img sin lazy: ' + tag);
}

// --- Review Focus 3: el escapado es correcto en HTML y en JSON por separado ---
assert.equal(p.escaparHtml('Tom & "Jerry" <b>'), 'Tom &amp; "Jerry" &lt;b&gt;');
assert.equal(p.escaparAttr('a"b&c'), 'a&quot;b&amp;c');
assert.equal(p.escaparAttr('John "Ferney" Gomez & Cia'), 'John &quot;Ferney&quot; Gomez &amp; Cia');
assert.doesNotMatch(p.jsonLd({ n: '</script><script>x' }), /<\/script><script>/);

// --- Una ciudad sin sedes no produce una pagina vacia ---
assert.throws(
  () => p.construirPagina({
    ciudad: 'Leticia', departamento: 'Amazonas', sedes: [], marcas: [],
    motos: motorcycles, site: SITE, waCrm: '573207520113',
  }),
  /sin sedes/i,
  'construirPagina deberia negarse a armar una pagina sin sedes',
);

// ===========================================================================
// Enlaces internos del SPA hacia las paginas de ciudad
// ===========================================================================
// Estos enlaces solo existen despues de que corra el JS (el HTML crudo de
// /sucursales es el cascaron vacio del SPA), asi que valen menos que la entrada
// del sitemap. Pero si alguien anade una ciudad a CIUDADES_CON_PAGINA y se olvida
// del enlace, la pagina nueva queda huerfana dentro del sitio. Esto lo caza.
const ARCHIVOS_CON_ENLACE = ['src/sections/Footer.tsx', 'src/pages/SucursalesPage.tsx'];
for (const archivo of ARCHIVOS_CON_ENLACE) {
  const fuente = readFileSync(archivo, 'utf8');
  for (const ciudad of d.CIUDADES_CON_PAGINA) {
    assert.ok(
      fuente.includes(d.rutaCiudad(ciudad)),
      archivo + ' no enlaza ' + d.rutaCiudad(ciudad) + ': la pagina queda huerfana',
    );
  }
}

console.log('check-paginas-ciudad: OK');
