// Escribe una pagina por categoria de moto en dist/, en HTML puro.
//
// Mismo mecanismo que las paginas de ciudad: Vercel sirve
// dist/motos-<slug>/index.html desde el filesystem, que gana al rewrite comodin
// /(.*) -> /index.html de vercel.json. No hay que tocar vercel.json.
//
// Corre DESPUES de prerender-meta.mjs por la misma razon que el de ciudad.
import { buildSync } from 'esbuild';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { CATEGORIAS, motosDe, rutaCategoria } from './paginas-categoria/datos.mjs';
import { construirPagina } from './paginas-categoria/plantilla.mjs';

const DIST = 'dist';

/**
 * Techo de peso por pagina. Algo mas alto que los 40 KB de las paginas de ciudad
 * porque aqui la mas grande lista 46 motos contra las 17 de Neiva, y cada moto son
 * un <li>, una imagen y un item del ItemList.
 *
 * Medido hoy: scooters 16.4, rebels 13.9, enduro 20.0, adventure 20.4,
 * motocarros 21.1, city 27.8 y urban-sport 33.0 KB. El tope deja sitio para unas
 * 25 motos mas en la categoria mas grande antes de obligar a decidir. Se pone en
 * 45 y no en 35 a proposito: 'ACTUALIZAR PRECIOS.bat' corre este build cada mes y
 * aborta si falla, asi que un techo demasiado justo romperia la actualizacion de
 * precios por haber agregado motos al catalogo.
 *
 * Sigue siendo HTML puro, sin JavaScript, y las imagenes van con loading="lazy".
 */
const PRESUPUESTO_KB = 45;

/** Carga un modulo TypeScript del proyecto desde Node, via esbuild. */
function cargarTS(entrada, nombre) {
  const salida = join(mkdtempSync(join(tmpdir(), 'paginas-categoria-')), `${nombre}.mjs`);
  buildSync({
    entryPoints: [entrada],
    bundle: true, format: 'esm', platform: 'node', outfile: salida,
    logLevel: 'silent',
  });
  return import(pathToFileURL(salida).href);
}

const { SITE } = await cargarTS('src/lib/seoTexts.ts', 'seoTexts');
const { CRM_WHATSAPP } = await cargarTS('src/lib/config.ts', 'config');
const { motorcycles } = await cargarTS('src/data/motorcycles.ts', 'motorcycles');
const { SUCURSALES_ABIERTAS } = await cargarTS('src/data/sucursales.ts', 'sucursales');

const sedes = SUCURSALES_ABIERTAS.length;

let hechas = 0;

for (const categoria of CATEGORIAS) {
  const motos = motosDe(motorcycles, categoria.clave);

  // Una categoria que se quede sin motos no publica una pagina vacia: se salta y
  // se dice. El sitemap aplica el mismo filtro.
  if (!motos.length) {
    console.log(`paginas-categoria: ${categoria.clave} se quedo sin motos, se salta`);
    continue;
  }

  const html = construirPagina({ categoria, motos, site: SITE, waCrm: CRM_WHATSAPP, sedes });

  const kb = Buffer.byteLength(html, 'utf8') / 1024;
  if (kb > PRESUPUESTO_KB) {
    throw new Error(
      `paginas-categoria: ${rutaCategoria(categoria.slug)} pesa ${kb.toFixed(1)} KB y el ` +
      `presupuesto son ${PRESUPUESTO_KB} KB. Recorta la pagina, no el presupuesto.`,
    );
  }

  const destino = join(DIST, rutaCategoria(categoria.slug).replace(/^\//, ''), 'index.html');
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, html, 'utf8');

  console.log(
    `paginas-categoria: ${rutaCategoria(categoria.slug)} — ${motos.length} motos, ${kb.toFixed(1)} KB`,
  );
  hechas += 1;
}

console.log(`paginas-categoria: ${hechas} paginas`);
