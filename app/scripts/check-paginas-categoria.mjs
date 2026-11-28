// Unitario de scripts/paginas-categoria/. No necesita dist/.
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  CATEGORIAS, marcasDe, motosDe, precioTexto, rutaCategoria, rutasCategoriaSitemap,
} from './paginas-categoria/datos.mjs';
import { construirPagina, MAX_TITULO } from './paginas-categoria/plantilla.mjs';

function cargarTS(entrada, nombre) {
  const salida = join(mkdtempSync(join(tmpdir(), 'check-categoria-')), `${nombre}.mjs`);
  buildSync({
    entryPoints: [entrada], bundle: true, format: 'esm', platform: 'node',
    outfile: salida, logLevel: 'silent',
  });
  return import(pathToFileURL(salida).href);
}

const { motorcycles } = await cargarTS('src/data/motorcycles.ts', 'motorcycles');

// ===========================================================================
// Las categorias son las 7 de MOTO, no las de repuestos
// ===========================================================================
assert.equal(CATEGORIAS.length, 7, 'cambio el numero de categorias de moto');

const claves = CATEGORIAS.map((c) => c.clave);
for (const repuesto of ['Motor', 'Frenos', 'Eléctrico', 'Transmisión', 'Lubricantes', 'Encendido']) {
  assert.ok(
    !claves.includes(repuesto),
    `${repuesto} es una categoria de REPUESTOS y se coló en las paginas de moto`,
  );
}

// Los slugs son unicos y no chocan con rutas que ya existen.
const slugs = CATEGORIAS.map((c) => c.slug);
assert.equal(new Set(slugs).size, slugs.length, 'hay slugs de categoria repetidos');

// /motos-pereira NUNCA: pondria una URL propia a competir contra el home, que es
// justo la pagina que rankea para "motos pereira".
for (const s of slugs) {
  assert.notEqual(s, 'pereira', 'una categoria no puede llamarse "pereira": esa pagina es el home');
}
// Ni chocar con las paginas de ciudad.
assert.ok(!slugs.includes('neiva'), 'el slug "neiva" ya lo usa la pagina de ciudad');

// ===========================================================================
// Cada categoria tiene motos de verdad, y entre todas cubren el catalogo
// ===========================================================================
let sumadas = 0;
for (const c of CATEGORIAS) {
  const motos = motosDe(motorcycles, c.clave);
  assert.ok(motos.length > 0, `la categoria ${c.clave} se quedo sin motos`);
  sumadas += motos.length;
}

// Ninguna moto puede quedar fuera: si alguien agrega una categoria nueva al
// catalogo y no la pone aqui, esas motos se quedan sin pagina y sin enlace en
// HTML crudo. Mejor romper el build que perderlas en silencio.
const sinPagina = motorcycles.filter((m) => !claves.includes(m.category));
assert.deepEqual(
  sinPagina.map((m) => `${m.id}:${m.category}`), [],
  'hay motos cuya categoria no tiene pagina: agregala a CATEGORIAS en paginas-categoria/datos.mjs',
);
assert.equal(sumadas, motorcycles.length, 'las categorias no suman el catalogo completo');

// Una moto no puede estar en dos categorias (cada una tiene un solo `category`),
// asi que las paginas no se canibalizan entre si.
const vistas = new Set();
for (const c of CATEGORIAS) {
  for (const m of motosDe(motorcycles, c.clave)) {
    assert.ok(!vistas.has(m.id), `la moto ${m.id} aparece en dos categorias`);
    vistas.add(m.id);
  }
}

// ===========================================================================
// precioTexto no inventa precios
// ===========================================================================
assert.equal(precioTexto({ price: 0 }), null, 'una moto sin precio no puede mostrar $0');
assert.equal(precioTexto({ price: -1 }), null, 'un precio negativo tiene que salir como "sin precio"');
assert.match(precioTexto({ price: 6490000 }), /6\.490\.000/, 'el precio no se formateo en pesos');

// ===========================================================================
// rutas y sitemap
// ===========================================================================
assert.equal(rutaCategoria('scooters'), '/motos-scooters');
const rutas = rutasCategoriaSitemap(motorcycles);
assert.equal(rutas.length, 7, 'el sitemap no trae las 7 categorias');
assert.ok(rutas.every((e) => e.ruta && e.prioridad), 'el sitemap espera { ruta, prioridad }');
assert.ok(rutas.some((e) => e.ruta === '/motos-urban-sport'));

// Una categoria sin motos no entra al sitemap, igual que no se genera.
const soloScooters = motorcycles.filter((m) => m.category === 'Scooters');
assert.deepEqual(
  rutasCategoriaSitemap(soloScooters).map((e) => e.ruta), ['/motos-scooters'],
  'el sitemap lista categorias que no se generaron',
);

// ===========================================================================
// La plantilla
// ===========================================================================
const categoria = CATEGORIAS.find((c) => c.clave === 'Urban Sport');
const motosUS = motosDe(motorcycles, categoria.clave);
const html = construirPagina({
  categoria, motos: motosUS, site: 'https://ibizamotos.co', waCrm: '573207520113', sedes: 22,
});

assert.match(html, /^<!doctype html>/, 'falta el doctype');
assert.ok(!html.includes('id="root"'), 'la pagina trae el cascaron del SPA');
assert.equal(
  (html.match(/<script/g) || []).length, 1,
  'la pagina de categoria solo puede traer el <script> del JSON-LD: cero JavaScript',
);
assert.match(html, /<script type="application\/ld\+json">/);

// Title dentro del tope, y con la ciudad.
const titulo = html.match(/<title>([^<]*)<\/title>/)[1];
assert.ok(titulo.length <= MAX_TITULO, `el title mide ${titulo.length}, tope ${MAX_TITULO}`);
assert.match(titulo, /Pereira/, 'el title no nombra la ciudad');
assert.match(titulo, /Ibiza Motos/, 'el title no nombra la marca');

// Un solo h1.
assert.equal((html.match(/<h1/g) || []).length, 1, 'tiene que haber exactamente un h1');

// Canonica propia, no la del home.
assert.match(html, /<link rel="canonical" href="https:\/\/ibizamotos\.co\/motos-urban-sport">/);

// Enlaces a TODAS las motos de la categoria, en HTML crudo. Este es el punto:
// hoy el SPA no le da a Google ni un enlace rastreable hacia las fichas.
for (const m of motosUS) {
  assert.ok(
    html.includes(`href="/moto/${m.id}"`),
    `falta el enlace en HTML crudo a la moto ${m.id} (${m.brand} ${m.model})`,
  );
}

// El ItemList declara tantos items como motos hay.
const grafo = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
const lista = grafo['@graph'].find((n) => n['@type'] === 'ItemList');
assert.equal(lista.numberOfItems, motosUS.length, 'el ItemList miente sobre cuantas motos hay');
assert.equal(lista.itemListElement.length, motosUS.length);

// Sin reseñas inventadas, nunca.
assert.ok(!html.includes('aggregateRating'), 'aggregateRating esta prohibido: no hay reseñas propias');
assert.ok(!html.includes('"Review"'), 'no se publican reseñas inventadas');

// Ninguna referencia @id huerfana: todo @id citado tiene que definirse en ESTE
// grafo. Google resuelve los @id dentro del marcado de una pagina, no entre paginas.
const definidos = new Set(grafo['@graph'].map((n) => n['@id']).filter(Boolean));
const citados = [];
JSON.stringify(grafo, (k, v) => {
  if (k === '@id' && typeof v === 'string') citados.push(v);
  return v;
});
for (const n of grafo['@graph']) {
  for (const campo of ['isPartOf', 'publisher', 'parentOrganization']) {
    const ref = n[campo]?.['@id'];
    if (ref) {
      assert.ok(definidos.has(ref), `el JSON-LD cita ${ref} pero no lo define en esta pagina`);
    }
  }
}
assert.ok(citados.length > 0);

// Nada de cuotas ni tasas: las da un asesor, no la pagina.
assert.ok(!/\bcuota\s+(?:de|desde)\b/i.test(html), 'la pagina publica una cuota');
assert.ok(!/\d+[.,]\d+\s*%/.test(html), 'la pagina publica una tasa de interes');

// Una categoria sin motos revienta en vez de publicar una pagina vacia.
assert.throws(
  () => construirPagina({ categoria, motos: [], site: 'https://ibizamotos.co', waCrm: '1', sedes: 22 }),
  /no tiene motos/,
  'una categoria vacia deberia romper el build',
);

// El title se corta si alguien alarga el nombre de una categoria.
assert.throws(
  () => construirPagina({
    categoria: { ...categoria, nombre: 'motos deportivas de calle de media y alta cilindrada' },
    motos: motosUS, site: 'https://ibizamotos.co', waCrm: '1', sedes: 22,
  }),
  /tope/,
  'un nombre de categoria demasiado largo deberia romper el build',
);

// ===========================================================================
// Las paginas de categoria NO son rutas del SPA
// ===========================================================================
// Vercel las sirve del filesystem. Si alguien las registra en App.tsx o las
// enlaza con <Link to>, react-router las intercepta y caen en la 404.
const app = readFileSync('src/App.tsx', 'utf8');
for (const c of CATEGORIAS) {
  assert.ok(
    !app.includes(`"${rutaCategoria(c.slug)}"`) && !app.includes(`'${rutaCategoria(c.slug)}'`),
    `${rutaCategoria(c.slug)} esta registrada como ruta del SPA: Vercel ya la sirve del filesystem`,
  );
}

const categorias = readFileSync('src/sections/Categories.tsx', 'utf8');
for (const c of CATEGORIAS) {
  assert.ok(
    !categorias.includes(`<Link to="${rutaCategoria(c.slug)}"`),
    `Categories.tsx enlaza ${rutaCategoria(c.slug)} con <Link to>: tiene que ser <a href>`,
  );
}

// Y tienen que estar enlazadas desde el SPA, o Google no las encuentra.
for (const c of CATEGORIAS) {
  assert.ok(
    categorias.includes(rutaCategoria(c.slug)),
    `Categories.tsx no enlaza ${rutaCategoria(c.slug)}: la pagina quedaria huerfana`,
  );
}
assert.ok(
  !categorias.includes('?categoria='),
  'Categories.tsx sigue enlazando con ?categoria=, que es una sola URL indexable',
);

console.log('check-paginas-categoria: OK');
