// Escribe una pagina por ciudad en dist/, en HTML puro. Corre DESPUES de
// prerender-meta.mjs: no depende de su salida, pero el orden importa porque
// prerender lee dist/index.html como plantilla y aqui se escriben carpetas nuevas.
//
// Vercel sirve dist/motos-<ciudad>/index.html desde el filesystem. El rewrite
// comodin /(.*) -> /index.html de vercel.json NO se la come: el filesystem gana,
// comprobado en vivo. No hay que tocar vercel.json.
import { buildSync } from 'esbuild';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import {
  CIUDADES_CON_PAGINA, marcasDe, rutaCiudad, sedesAbiertasDe,
} from './paginas-ciudad/datos.mjs';
import { construirPagina } from './paginas-ciudad/plantilla.mjs';

const DIST = 'dist';


/** Techo de peso por pagina (spec 5.7). verify-prerender.mjs lo vuelve a comprobar. */
const PRESUPUESTO_KB = 40;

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

const { SITE } = await cargarTS('src/lib/seoTexts.ts', 'seoTexts');
// El numero del CRM vive en src/lib/config.ts y nada mas: el SPA y esta pagina
// leen el mismo, para que cambiarlo en un sitio no deje el otro atras.
const { CRM_WHATSAPP } = await cargarTS('src/lib/config.ts', 'config');
const { SUCURSALES } = await cargarTS('src/data/sucursales.ts', 'sucursales');
const { motorcycles } = await cargarTS('src/data/motorcycles.ts', 'motorcycles');

let hechas = 0;

for (const ciudad of CIUDADES_CON_PAGINA) {
  const sedes = sedesAbiertasDe(SUCURSALES, ciudad);

  // Si todas las sedes de la ciudad quedaran 'cerrado-temporal', no se publica una
  // pagina vacia: se salta y se dice. El sitemap aplica el mismo filtro.
  if (!sedes.length) {
    console.log(`paginas-ciudad: ${ciudad} no tiene sedes abiertas, se salta`);
    continue;
  }

  const html = construirPagina({
    ciudad,
    departamento: sedes[0].departamento,
    sedes,
    marcas: marcasDe(sedes),
    motos: motorcycles,
    site: SITE,
    waCrm: CRM_WHATSAPP,
  });

  const kb = Buffer.byteLength(html, 'utf8') / 1024;
  // El presupuesto se hace cumplir aqui tambien: mejor romper el build que
  // publicar en silencio una pagina gorda.
  if (kb > PRESUPUESTO_KB) {
    throw new Error(
      `paginas-ciudad: ${rutaCiudad(ciudad)} pesa ${kb.toFixed(1)} KB y el presupuesto ` +
      `son ${PRESUPUESTO_KB} KB (spec 5.7). Recorta la pagina, no el presupuesto.`,
    );
  }

  const destino = join(DIST, rutaCiudad(ciudad).replace(/^\//, ''), 'index.html');
  mkdirSync(dirname(destino), { recursive: true });
  writeFileSync(destino, html, 'utf8');

  console.log(
    `paginas-ciudad: ${rutaCiudad(ciudad)} — ${sedes.length} sedes, ` +
    `${marcasDe(sedes).join('/')}, ${kb.toFixed(1)} KB`,
  );
  hechas += 1;
}

console.log(`paginas-ciudad: ${hechas} paginas`);
