// Comprueba los textos SEO compartidos. Se ejecuta con: node scripts/check-seotexts.mjs
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const out = join(mkdtempSync(join(tmpdir(), 'seotexts-')), 'seoTexts.mjs');
buildSync({
  entryPoints: ['src/lib/seoTexts.ts'],
  bundle: true, format: 'esm', platform: 'node', outfile: out,
});
const seo = await import(pathToFileURL(out).href);

const conPrecio = {
  id: '10', brand: 'AKT', model: '125 NKD CBS FP',
  year: 2027, price: 6490000, category: 'Urban Sport',
};
const sinPrecio = { ...conPrecio, id: '99', price: 0 };

assert.equal(seo.SITE, 'https://ibizamotos.co');
assert.equal(seo.motoPath(conPrecio), '/moto/10');
assert.equal(seo.motoTitle(conPrecio), 'AKT 125 NKD CBS FP 2027 | Ibiza Motos Pereira');

// El precio va formateado en pesos y sin decimales.
assert.match(seo.motoDescription(conPrecio), /desde\s*\$\s?6\.490\.000/);
// Una moto sin precio NUNCA debe anunciarse como "desde $0".
assert.doesNotMatch(seo.motoDescription(sinPrecio), /\$\s?0\b/);
assert.match(seo.motoDescription(sinPrecio), /consultar/i);

assert.match(seo.brandTitle('Suzuki'), /Suzuki/);
assert.ok(seo.brandDescription('Suzuki').length > 50);

// --- Rutas fijas: una sola fuente de verdad para el prerender y para useSEO ---
// Las rutas fijas existen y traen los dos textos.
const RUTAS = ['/sucursales', '/financiamiento', '/citas', '/opinion', '/terminos', '/marca/todas'];
for (const r of RUTAS) {
  const t = seo.RUTAS_FIJAS[r];
  assert.ok(t, `falta RUTAS_FIJAS["${r}"]`);
  assert.ok(t.title.length > 20 && t.title.length <= 65, `${r}: title fuera de 20-65 caracteres`);
  assert.ok(t.description.length > 70 && t.description.length <= 160, `${r}: description fuera de 70-160`);
  assert.match(t.title, /Ibiza Motos/, `${r}: el title no nombra la marca`);
}

// Los textos del HTML crudo son los FUERTES: con tildes y con ciudad.
assert.match(seo.RUTAS_FIJAS['/sucursales'].title, /Neiva/);
assert.match(seo.RUTAS_FIJAS['/financiamiento'].title, /Financiación/);
assert.match(seo.RUTAS_FIJAS['/financiamiento'].title, /Pereira/);
assert.match(seo.RUTAS_FIJAS['/terminos'].title, /Términos/);

// Ninguno puede quedarse sin tildes por venir de un .mjs: se prohíben las versiones mochas.
for (const r of RUTAS) {
  assert.doesNotMatch(seo.RUTAS_FIJAS[r].title, /Terminos|tecnico|Financiacion|opinion /,
    `${r}: title sin tildes`);
}

// Un & o un < en un title hace que el HTML crudo (que va escapado) no pueda ser
// nunca igual al string de JS, y la prueba de integracion de verify-prerender.mjs
// quedaria roja para siempre. Se prohiben de raiz.
for (const r of RUTAS) {
  assert.doesNotMatch(seo.RUTAS_FIJAS[r].title, /[&<>]/,
    `${r}: el title trae & o <>; se escapan en el HTML y rompen la comparacion con el crudo`);
}

// /citas NO puede prometer agendar mientras el taller esté apagado por flag.
// /citas perdio "Pereira" en el commit 66b8603 y con ella las busquedas de
// "taller de motos pereira". La ciudad vuelve; la promesa de agendar no, porque
// WORKSHOP_BOOKING_ENABLED sigue en false.
assert.match(seo.RUTAS_FIJAS['/citas'].title, /Pereira/,
  '/citas volvio a quedarse sin ciudad en el title');

assert.doesNotMatch(seo.RUTAS_FIJAS['/citas'].title, /Agenda|Reserva/i,
  '/citas promete agendar y WORKSHOP_BOOKING_ENABLED es false');

assert.match(seo.HOME_SEO.title, /Pereira/);
assert.match(seo.HOME_SEO.description, /Neiva/);

console.log('check-seotexts: OK');
