// Pruebas de las paginas de ciudad (scripts/paginas-ciudad/). Se ejecuta con:
//   node scripts/check-paginas-ciudad.mjs
// No toca disco ni red: funciones puras contra los datos reales de sucursales.ts.
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import * as d from './paginas-ciudad/datos.mjs';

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

// --- Las ciudades con pagina propia ---
// Solo Neiva en la fase 1: /motos-pereira competiria con el home, que es la
// pagina que hoy rankea para "motos pereira" (spec 5.1).
assert.deepEqual(d.CIUDADES_CON_PAGINA, ['Neiva']);
for (const c of d.CIUDADES_CON_PAGINA) {
  assert.ok(d.sedesAbiertasDe(SUCURSALES, c).length > 0, `${c} no tiene sedes abiertas`);
}

console.log('check-paginas-ciudad: OK');
