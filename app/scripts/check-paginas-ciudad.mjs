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
// Hoy son 2 (sedes 16 y 19). La spec 7.1 le pide al dueno que reclame las fichas
// de las demas, asi que esto NO se fija en 2: lo que importa es el comportamiento,
// y eso lo prueba el bucle de abajo. Un build que castiga la mejora que uno mismo
// pidio ensena a borrar aserciones.
assert.ok(conNombre.length >= 2, 'se perdio la ficha de Google de alguna sede');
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
// Hoy 4 de 6 (las 23 y 24 no tienen fotos todavia). Si alguien les toma fotos,
// sube: no es un defecto.
assert.ok(conFoto.length >= 4, 'se perdieron las fotos de alguna sede de Neiva');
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

// --- regionISO: el codigo ISO del departamento, no escrito a mano en la plantilla ---
assert.equal(d.regionISO('Huila'), 'CO-HUI');
assert.equal(d.regionISO('Risaralda'), 'CO-RIS');
assert.equal(d.regionISO('Quindío'), 'CO-QUI');
assert.equal(d.regionISO('Caldas'), 'CO-CAL');
// Un departamento desconocido revienta en vez de publicar un codigo falso.
assert.throws(() => d.regionISO('Amazonas'), /Amazonas/);
// Todos los departamentos que existen hoy en los datos tienen codigo.
for (const sede of SUCURSALES) {
  assert.ok(d.regionISO(sede.departamento), `sin codigo ISO: ${sede.departamento}`);
}

// --- Review Focus 4: el sitemap aplica el mismo filtro que el generador ---
assert.deepEqual(d.rutasCiudadSitemap(SUCURSALES), [{ ruta: '/motos-neiva', prioridad: '0.9' }]);
assert.deepEqual(d.rutasCiudadSitemap([]), [], 'sitemap con ciudades sin datos');
const todasCerradas = SUCURSALES
  .filter((sede) => sede.ciudad === 'Neiva')
  .map((sede) => ({ ...sede, estado: 'cerrado-temporal' }));
assert.deepEqual(
  d.rutasCiudadSitemap(todasCerradas), [],
  'el sitemap listaria /motos-neiva sin una sola sede abierta',
);
assert.equal(d.rutaCiudad('Santa Rosa de Cabal'), '/motos-santa-rosa-de-cabal');

// --- Las ciudades con pagina propia ---
// Solo Neiva en la fase 1: /motos-pereira competiria con el home, que es la
// pagina que hoy rankea para "motos pereira" (spec 5.1).
// La regla de la spec 5.1 no es "solo Neiva para siempre": es que Pereira no puede
// tener pagina propia, porque competiria con el home, que es la que hoy rankea para
// "motos pereira". Asi la fase 3 puede anadir ciudades sin tocar esta asercion.
assert.ok(
  !d.CIUDADES_CON_PAGINA.includes('Pereira'),
  '/motos-pereira competiria con el home, que es la pagina que rankea (spec 5.1)',
);
assert.ok(d.CIUDADES_CON_PAGINA.includes('Neiva'), 'Neiva perdio su pagina');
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

// La MISMA plantilla, otra ciudad: tiene que declarar otra region, otro H1 y otra
// canonica. Si geo.region estuviera escrito a mano, las dos aserciones de arriba
// no podrian fallar nunca; esta es la que lo caza. La pagina no se publica: solo
// Neiva esta en CIUDADES_CON_PAGINA.
const sedesSR = d.sedesAbiertasDe(SUCURSALES, 'Santa Rosa de Cabal');
const htmlSR = p.construirPagina({
  ciudad: 'Santa Rosa de Cabal', departamento: 'Risaralda', sedes: sedesSR,
  marcas: d.marcasDe(sedesSR), motos: motorcycles, site: SITE, waCrm: '573207520113',
});
assert.match(htmlSR, /name="geo\.region" content="CO-RIS"/, 'geo.region esta escrito a mano');
assert.doesNotMatch(htmlSR, /CO-HUI/, 'la pagina de Santa Rosa declara geo de Huila');
assert.match(htmlSR, /<h1[^>]*>[^<]*Santa Rosa de Cabal/);
assert.match(
  htmlSR,
  /rel="canonical" href="https:\/\/ibizamotos\.co\/motos-santa-rosa-de-cabal"/,
);

for (const sede of neiva) {
  assert.ok(html.includes(p.escaparHtml(sede.direccion)), 'falta la direccion de la sede ' + sede.id);
  assert.ok(html.includes('wa.me/57' + sede.telefono), 'falta el WhatsApp de la sede ' + sede.id);
  assert.ok(html.includes(p.escaparHtml(sede.asesor)), 'falta el asesor de la sede ' + sede.id);
}

// NAP visible (spec 5.3.1 y 5.10): el telefono tiene que estar como TEXTO, no solo
// escondido dentro de un href de wa.me. Es de las pocas senales locales que el
// codigo puede mover, y la propia meta description de la pagina lo promete.
const sinEnlaces = html.replace(/href="[^"]*"/g, '');
for (const sede of neiva) {
  assert.ok(
    sinEnlaces.includes(sede.telefono),
    `el telefono de la sede ${sede.id} no esta visible, solo dentro de un enlace`,
  );
}
assert.match(html, /href="tel:\+57\d{10}"/, 'falta un enlace tel: para llamar');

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
// Hoy 2. Baja a 0 cuando las sedes 23 y 24 tengan fotos, y eso esta bien.
assert.ok(conPlaceholder <= 2, 'hay mas tarjetas sin foto que antes');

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

// --- Contraste: lo que esta pagina introduce tiene que ser legible ---
// No se arregla la accesibilidad del SPA (no-objetivo de la spec 2), pero una
// pagina NUEVA no puede nacer con texto ilegible, y la compuerta del plan le pasa
// Lighthouse justo a esta.
const canal = (v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminancia = (hex) => {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
  return 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b);
};
const contraste = (a, b) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
// Control: la formula da los valores conocidos de la tabla WCAG.
assert.equal(contraste('#ffffff', '#000000').toFixed(0), '21');

const PARES = [
  { que: 'texto normal sobre la tarjeta', texto: '#b4b4b4', fondo: '#0e0e0e' },
  { que: 'marca de la sede sin foto', texto: '#8a8a8a', fondo: '#141414' },
  { que: 'enlaces sobre la tarjeta', texto: '#F58634', fondo: '#0e0e0e' },
  { que: 'etiqueta dorada', texto: '#f9c846', fondo: '#0e0e0e' },
  { que: 'texto blanco del boton de WhatsApp (inicio del degradado)', texto: '#ffffff', fondo: '#B5400F' },
  { que: 'texto blanco del boton de WhatsApp (fin del degradado)', texto: '#ffffff', fondo: '#CC4A12' },
];
for (const par of PARES) {
  const r = contraste(par.texto, par.fondo);
  assert.ok(
    r >= 4.5,
    `${par.que}: ${par.texto} sobre ${par.fondo} da ${r.toFixed(2)}:1, el minimo AA es 4.5`,
  );
  // Y los colores de la pareja tienen que ser los que el CSS usa de verdad.
  assert.ok(
    p.CSS.toLowerCase().includes(par.texto.toLowerCase())
      || p.CSS.toLowerCase().includes(par.fondo.toLowerCase()),
    `${par.que}: ni ${par.texto} ni ${par.fondo} aparecen en el CSS`,
  );
}
// WCAG 1.4.1: un enlace dentro de un parrafo no puede distinguirse SOLO por el color.
// El naranja de los enlaces contra el blanco del texto vecino da 2,51:1 y el minimo es
// 3:1, asi que tiene que llevar subrayado. Lighthouse lo reporta como link-in-text-block.
assert.ok(contraste('#F58634', '#ffffff') < 3, 'si el naranja ya pasa 3:1, esta prueba sobra');
assert.ok(
  p.CSS.includes('p a:not(.btn){text-decoration:underline'),
  'los enlaces dentro de un parrafo tienen que ir subrayados: solo el color no basta',
);

// Y el naranja claro decorativo no puede volver a quedar debajo de texto blanco.
assert.doesNotMatch(p.CSS, /#F58634\s*\)/i, 'el degradado del boton termina en el naranja claro');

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
    const ruta = d.rutaCiudad(ciudad);
    // Tiene que ser un <a href> de verdad. Un <Link to> de react-router hace
    // preventDefault y navega del lado del cliente; como App.tsx NO tiene ruta para
    // esta pagina (la sirve Vercel desde el filesystem), el router cae en el comodin
    // "*" y la persona ve el 404 en la URL correcta. Googlebot no lo nota, porque
    // pide el href al servidor: por eso esto hay que probarlo aparte.
    assert.ok(
      fuente.includes(`href="${ruta}"`),
      `${archivo}: ${ruta} no esta como <a href>, y asi la pagina queda huerfana`,
    );
    assert.doesNotMatch(
      fuente, new RegExp(`<Link[^>]*to="${ruta}"`),
      `${archivo}: ${ruta} va con <Link to>; react-router lo intercepta y cae en el 404`,
    );
  }
}

// Y el SPA no puede declarar una ruta propia para una pagina que sirve el
// filesystem: ganaria el archivo y el componente quedaria muerto y confundiendo.
const appTsx = readFileSync('src/App.tsx', 'utf8');
for (const ciudad of d.CIUDADES_CON_PAGINA) {
  assert.ok(
    !appTsx.includes(d.rutaCiudad(ciudad)),
    `App.tsx declara una ruta para ${d.rutaCiudad(ciudad)}: se sirve por filesystem, no por el SPA`,
  );
}

// ===========================================================================
// El WhatsApp del CRM: una sola definicion para el SPA y para el generador
// ===========================================================================
const cfg = await cargarTS('src/lib/config.ts', 'config');

assert.equal(cfg.CRM_WHATSAPP, '573207520113', 'cambio el numero del CRM');

// Los tres contactos generales (boton flotante, encabezado y footer) entran por
// el CRM: son los de "todavia no se que quiero", y el CRM es quien reparte.
assert.match(
  cfg.getGeneralWhatsApp(), new RegExp('^https://wa\\.me/' + cfg.CRM_WHATSAPP + '\\?'),
  'el contacto general no sale por el CRM',
);

// Pero los CTA por marca NO pasan por el CRM: van al asesor de esa marca, que
// atiende mejor a quien ya sabe que moto busca.
for (const marca of Object.keys(cfg.BRAND_CONTACTS)) {
  assert.doesNotMatch(
    cfg.getBrandSalesWhatsApp(marca), new RegExp(cfg.CRM_WHATSAPP),
    'el CTA de ' + marca + ' se fue al CRM en vez del asesor de la marca',
  );
}

// Y el generador de paginas de ciudad no puede tener su propia copia del numero.
const fuenteGenerador = readFileSync('scripts/generar-paginas-ciudad.mjs', 'utf8');
assert.doesNotMatch(
  fuenteGenerador, /'573207520113'/,
  'el generador trae el numero del CRM escrito a mano: tiene que leerlo de config.ts',
);

// El telefono visible del footer es el del CRM, y se deriva del mismo numero.
assert.equal(cfg.CRM_TEL, '+573207520113', 'el tel: del CRM dejo de apuntar al CRM');
assert.equal(
  cfg.CRM_TEL_VISIBLE, '(+57) 320 752 0113',
  'el numero del CRM se lee mal: revisa como se corta CRM_WHATSAPP',
);

// Y el footer no puede volver a traerlo escrito a mano.
const fuenteFooter = readFileSync('src/sections/Footer.tsx', 'utf8');
assert.doesNotMatch(
  fuenteFooter, /3052884546|305 288 4546/,
  'el footer volvio a mostrar el numero viejo escrito a mano',
);

// La 404 tiene que declararse noindex. Vercel contesta 200 a cualquier URL
// inexistente, asi que sin esto Google indexa copias del home sin limite.
const fuente404 = readFileSync('src/pages/NotFoundPage.tsx', 'utf8');
assert.match(
  fuente404, /robots:\s*'noindex/,
  'la pagina 404 dejo de declararse noindex: Vercel responde 200 a todo y se indexan copias del home',
);

const fuenteSeo = readFileSync('src/hooks/useSEO.ts', 'utf8');
assert.match(
  fuenteSeo, /setMetaName\('robots', 'index, follow'\)/,
  'useSEO ya no restaura el robots al salir: el noindex de la 404 se quedaria pegado en el resto del sitio',
);

// ===========================================================================
// Las paginas legales no prometen plazos de respuesta inventados
// ===========================================================================
// Una promesa en un documento legal que despues no se cumple es peor que no
// haberla hecho. Los plazos que valen los fija la Ley 1581 de 2012 (10 dias
// habiles para consultas, 15 para reclamos) y las paginas ya los citan.
//
// Ojo: esto NO aplica a las promesas comerciales de financiacion ("aprobacion
// en 24 horas"), que son otra cosa y viven en FinancingPage, FinancingTeaser y
// el title de /financiamiento.
const PAGINAS_LEGALES = [
  'src/pages/PrivacyPage.tsx',
  'src/pages/TermsPage.tsx',
  'src/pages/DataDeletionPage.tsx',
  'public/privacidad.html',
  'public/eliminacion-datos.html',
];

for (const ruta of PAGINAS_LEGALES) {
  const texto = readFileSync(ruta, 'utf8');
  assert.doesNotMatch(
    texto, /en menos de \d+\s*horas?/i,
    ruta + ': volvio a prometer un plazo de respuesta en horas. Los plazos legales ' +
    'son los de la Ley 1581 de 2012, y prometer menos expone al negocio sin ganar nada.',
  );
}

// El contacto de las paginas legales es el del RESPONSABLE DEL TRATAMIENTO, o
// sea la empresa (BUSINESS.email), nunca el correo personal de quien las escribio.
// Las estaticas llevaban el de un aprendiz cuyo contrato termina: un derecho de
// habeas data no puede depender de una cuenta que manana no atiende nadie.
for (const ruta of PAGINAS_LEGALES) {
  const texto = readFileSync(ruta, 'utf8');
  const correos = [...new Set(texto.match(/[\w.+-]+@[\w-]+\.[\w.]+/g) ?? [])];
  for (const c of correos) {
    assert.equal(
      c, cfg.BUSINESS.email,
      ruta + ' publica el correo ' + c + ' como contacto legal, y el responsable ' +
      'del tratamiento es ' + cfg.BUSINESS.email,
    );
  }
}

// Y las dos versiones de la politica de privacidad tienen que coincidir en el
// plazo: /privacidad sirve el HTML estatico a quien entra directo y la pagina de
// React a quien llega haciendo clic dentro del sitio.
for (const par of [
  ['src/pages/PrivacyPage.tsx', 'public/privacidad.html'],
  ['src/pages/DataDeletionPage.tsx', 'public/eliminacion-datos.html'],
]) {
  const [reactiva, estatica] = par.map((p) => readFileSync(p, 'utf8'));
  const plazo = /10 d(í|i)as h(á|a)biles/;
  assert.equal(
    plazo.test(reactiva), plazo.test(estatica),
    par[0] + ' y ' + par[1] + ' no dicen lo mismo sobre el plazo legal: son la ' +
    'misma pagina para el visitante y no pueden contradecirse',
  );
}

// ===========================================================================
// Las dos versiones de /privacidad cuentan lo MISMO sobre Meta
// ===========================================================================
// /privacidad sirve dos documentos: el html estatico a quien entra directo
// (Google, un enlace pegado) y la pagina de React a quien llega haciendo clic
// dentro del sitio. Si alguien actualiza una sola, dos visitantes leen dos
// politicas distintas en la misma direccion. Y aqui no es un detalle de
// estilo: es a quien se le comparten los datos personales.
const HECHOS_PRIVACIDAD = [
  [/No vendemos sus datos personales/, 'la frase de que no se venden los datos'],
  [/Meta Platforms/, 'que se le comparte informacion a Meta'],
  [/solo para medir nuestros anuncios/, 'que a Meta solo se le manda para medir anuncios'],
  [/cifrados/, 'que lo que se le manda a Meta va cifrado'],
  [/BORRAR/, 'como pedir que dejen de usarse los datos para publicidad'],
];

const LAS_DOS_PRIVACIDAD = [
  'src/pages/PrivacyPage.tsx',
  'public/privacidad.html',
];

// El JSX parte las frases en varias lineas para no pasarse del ancho de la
// linea, y el html las indenta: hay que comparar con los espacios aplanados.
const aplanar = (t) => t.replace(/\s+/g, ' ');

for (const ruta of LAS_DOS_PRIVACIDAD) {
  const texto = aplanar(readFileSync(ruta, 'utf8'));
  for (const [patron, que] of HECHOS_PRIVACIDAD) {
    assert.match(
      texto, patron,
      ruta + ': le falta ' + que + '. Las dos versiones de /privacidad tienen que ' +
      'decir lo mismo: son la misma direccion para el visitante.',
    );
  }
  // La frase vieja ya seria falsa: si se le manda algo a Meta, no se puede
  // seguir diciendo que no se comparte nada con terceros.
  assert.doesNotMatch(
    texto, /No vendemos, cedemos ni compartimos/,
    ruta + ': volvio la frase de que no se comparte nada con terceros. Es falsa ' +
    'desde que el CRM le manda conversiones a Meta.',
  );
}

// Y las dos tienen que mostrar la MISMA fecha de actualizacion.
const fechasDe = (texto) => [
  ...new Set((texto.match(/\d{1,2} de [a-zA-Záéíóúñ]+ de \d{4}/g) || [])),
].sort();
assert.deepEqual(
  ...LAS_DOS_PRIVACIDAD.map((p) => fechasDe(readFileSync(p, 'utf8'))),
  'las dos versiones de /privacidad muestran fechas de actualizacion distintas',
);

console.log('check-paginas-ciudad: OK');
