// Vigila el encabezado (hero) de la portada. Corre al final de `npm run build`,
// que tambien corre ACTUALIZAR PRECIOS cada mes: si algo de esto falla, no se publica.
//
// El hero ya no tiene motos fijas: cada build escoge, de una lista curada
// (src/data/heroSlides.ts), las que tienen el bono de marca mas alto del mes.
// Aqui se comprueba que esa eleccion tenga sentido y que el HTML precargue la
// foto que de verdad sale primero.
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

function cargarTS(entrada, nombre) {
  const salida = join(mkdtempSync(join(tmpdir(), 'check-hero-')), `${nombre}.mjs`);
  buildSync({ entryPoints: [entrada], bundle: true, format: 'esm', platform: 'node', outfile: salida, logLevel: 'silent' });
  return import(pathToFileURL(salida).href);
}

const { HERO_POOL, elegirSlidesHero, tieneBonoVigente } = await cargarTS('src/data/heroSlides.ts', 'heroSlides');
const { motorcycles } = await cargarTS('src/data/motorcycles.ts', 'motorcycles');
const porId = new Map(motorcycles.map((m) => [m.id, m]));
const fallas = [];
const probar = (nombre, fn) => { try { fn(); } catch (e) { fallas.push(`${nombre}: ${e.message}`); } };

// 1. La lista curada apunta a motos y fotos que existen.
probar('cada moto de la lista existe en el catalogo', () => {
  const faltan = HERO_POOL.filter((s) => !porId.has(s.id)).map((s) => s.id);
  assert.deepEqual(faltan, [], `ids que no estan en motorcycles.ts: ${faltan.join(', ')}`);
});
probar('cada foto de la lista existe en public/', () => {
  const faltan = HERO_POOL.filter((s) => !existsSync(join('public', s.image))).map((s) => s.image);
  assert.deepEqual(faltan, [], `fotos que no existen: ${faltan.join(', ')}`);
});
probar('la lista no repite motos', () => {
  assert.equal(new Set(HERO_POOL.map((s) => s.id)).size, HERO_POOL.length);
});
probar('cada diapositiva trae 3 lineas de titular y maximo 3 datos', () => {
  for (const s of HERO_POOL) {
    assert.equal(s.headline.length, 3, `moto ${s.id}`);
    assert.ok(s.specs.length >= 1 && s.specs.length <= 3, `moto ${s.id}`);
  }
});

probar('los datos tecnicos de cada diapositiva coinciden con la ficha de la moto', () => {
  const num = (t) => Number(String(t).replace(',', '.'));
  // Mostrado vs ficha: vale redondear ("373 cc" por 373.3), no cambiar el dato (14.5 HP por 16.5).
  const igual = (mostrado, ficha) => {
    const dec = (String(mostrado).replace(',', '.').split('.')[1] || '').length;
    return Number(num(ficha).toFixed(dec)) === num(mostrado);
  };
  for (const s of HERO_POOL) {
    const m = porId.get(s.id); if (!m) continue;
    const spec = m.specifications || {};
    for (const d of s.specs) {
      const cc = /^([\d.,]+) cc$/.exec(d);
      if (cc) assert.ok(igual(cc[1], (/([\d.,]+)\s*cc/i.exec(spec.engine || '') || [])[1]), `${m.model}: "${d}" vs motor "${spec.engine}"`);
      const hp = /^([\d.,]+) HP$/.exec(d);
      if (hp) assert.ok(igual(hp[1], (/([\d.,]+)\s*HP/i.exec(spec.power || '') || [])[1]), `${m.model}: "${d}" vs potencia "${spec.power}"`);
      const vel = /^(\d+) vel/.exec(d);
      if (vel) assert.match(spec.transmission || '', new RegExp(`^${vel[1]}\\b`), `${m.model}: "${d}" vs caja "${spec.transmission}"`);
    }
  }
});

// Vencimiento de los bonos (src/lib/bonos.ts).
const { finDeBonos, bonosVigentes, bonosHasta } = await cargarTS('src/lib/bonos.ts', 'bonos');
probar('los bonos de "diciembre 2026" valen hasta el 31-dic-2026 a medianoche', () => {
  assert.equal(finDeBonos('diciembre 2026').getTime(), new Date(2026, 11, 31, 23, 59, 59).getTime());
  assert.equal(finDeBonos('febrero 2028').getDate(), 29);
  assert.equal(bonosHasta('diciembre 2026'), '31 de diciembre');
});
probar('pasado el mes, los bonos se esconden; un mes ilegible no esconde nada', () => {
  assert.equal(bonosVigentes(new Date(2026, 11, 18), 'diciembre 2026'), true);
  assert.equal(bonosVigentes(new Date(2026, 11, 31, 22, 0), 'diciembre 2026'), true);
  assert.equal(bonosVigentes(new Date(2027, 0, 1, 0, 1), 'diciembre 2026'), false);
  assert.equal(bonosVigentes(new Date(2030, 0, 1), ''), true);
  assert.equal(bonosHasta('lista rara'), '');
});

// 2. La eleccion de este mes.
const elegidas = elegirSlidesHero(motorcycles);
probar('salen exactamente 3 motos distintas', () => {
  assert.equal(elegidas.length, 3);
  assert.equal(new Set(elegidas.map((e) => e.moto.id)).size, 3);
});
probar('las motos con bono van antes que las que no tienen, y de mayor a menor bono', () => {
  const montos = elegidas.map((e) => (e.bono ? e.bono.monto : 0));
  assert.deepEqual(montos, [...montos].sort((a, b) => b - a), `orden: ${montos.join(', ')}`);
});
probar('ninguna moto de la lista con bono mas alto queda por fuera sin razon de marca', () => {
  const conBono = HERO_POOL.map((s) => porId.get(s.id)).filter((m) => m && tieneBonoVigente(m));
  const menorElegido = Math.min(...elegidas.map((e) => (e.bono ? e.bono.monto : 0)));
  const marcas = new Set(elegidas.map((e) => e.moto.brand));
  for (const m of conBono) {
    if (elegidas.some((e) => e.moto.id === m.id)) continue;
    assert.ok(m.bono.monto <= menorElegido || marcas.has(m.brand),
      `${m.brand} ${m.model} (bono ${m.bono.monto}) quedo fuera aunque su bono es mayor y su marca no esta`);
  }
});
probar('si hay bonos de 3 marcas o mas, no se repite marca', () => {
  const marcasConBono = new Set(HERO_POOL.map((s) => porId.get(s.id)).filter((m) => m && tieneBonoVigente(m)).map((m) => m.brand));
  if (marcasConBono.size >= 3) assert.equal(new Set(elegidas.map((e) => e.moto.brand)).size, 3);
});
probar('el bono que se muestra es el del catalogo (lista oficial), no uno escrito a mano', () => {
  for (const e of elegidas) assert.deepEqual(e.bono, tieneBonoVigente(e.moto) ? e.moto.bono : null, `moto ${e.moto.id}`);
});

// 3. Mes sin bonos (p. ej. antes de que llegue la lista nueva): igual salen 3 motos.
probar('sin bonos salen las primeras de la lista, una por marca, sin etiqueta de bono', () => {
  const sinBonos = motorcycles.map(({ bono, ...m }) => m);
  const r = elegirSlidesHero(sinBonos);
  assert.equal(r.length, 3);
  assert.ok(r.every((e) => e.bono === null));
  const esperadas = []; const marcas = new Set();
  for (const s of HERO_POOL) {
    const m = porId.get(s.id);
    if (!m || marcas.has(m.brand) || esperadas.length === 3) continue;
    esperadas.push(s.id); marcas.add(m.brand);
  }
  assert.deepEqual(r.map((e) => e.moto.id), esperadas);
});
probar('con bonos de una sola marca igual salen 3, la de mayor bono primero', () => {
  const [a, b, c] = HERO_POOL.slice(0, 3).map((s) => porId.get(s.id));
  const marca = a.brand;
  const motos = motorcycles.map(({ bono, ...m }) => m).map((m) => {
    if (m.id === a.id) return { ...m, brand: marca, bono: { monto: 100, tipo: 'marca', anio: m.year } };
    if (m.id === b.id) return { ...m, brand: marca, bono: { monto: 300, tipo: 'marca', anio: m.year } };
    if (m.id === c.id) return { ...m, brand: marca, bono: { monto: 200, tipo: 'marca', anio: m.year } };
    return m;
  }).map((m) => (m.price > 0 ? m : { ...m, price: 1 }));
  const r = elegirSlidesHero(motos);
  assert.deepEqual(r.map((e) => e.bono?.monto ?? 0), [300, 200, 100]);
});
probar('un bono de un año modelo que no es el que se publica no cuenta', () => {
  const primera = porId.get(HERO_POOL[0].id);
  const raro = { ...primera, bono: { monto: 99_000_000, tipo: 'marca', anio: primera.year - 1 } };
  assert.equal(tieneBonoVigente(raro), false);
});

// 4. El HTML del build precarga la foto que sale primero, y solo en la portada.
const PRELOAD = /<link rel="preload" as="image" href="([^"]+)"/g;
probar('la portada precarga la foto de la primera moto elegida', () => {
  const html = readFileSync('dist/index.html', 'utf8');
  const hrefs = [...html.matchAll(PRELOAD)].map((x) => x[1]);
  assert.deepEqual(hrefs, [elegidas[0].slide.image]);
});
probar('las demas paginas no precargan la foto del hero', () => {
  for (const ruta of ['sucursales', 'financiamiento', `moto/${motorcycles[0].id}`]) {
    const archivo = join('dist', ruta, 'index.html');
    if (!existsSync(archivo)) continue;
    assert.equal([...readFileSync(archivo, 'utf8').matchAll(PRELOAD)].length, 0, `/${ruta}`);
  }
});

if (fallas.length) {
  console.error('check-hero: FALLA\n  - ' + fallas.join('\n  - '));
  process.exit(1);
}
console.log(`check-hero: OK (${elegidas.map((e) => `${e.moto.brand} ${e.moto.model}${e.bono ? ` bono ${e.bono.monto}` : ''}`).join(' | ')})`);
