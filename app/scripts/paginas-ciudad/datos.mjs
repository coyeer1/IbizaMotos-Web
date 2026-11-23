// Funciones puras para armar las paginas de ciudad: que sedes entran, como se
// agrupan y que nodos JSON-LD salen. Sin HTML, sin disco y sin red, para poder
// probarlas solas (scripts/check-paginas-ciudad.mjs).

/**
 * Ciudades que llevan pagina propia. Vive aqui para que el generador y el
 * sitemap (prerender-meta.mjs) lean la misma lista sin duplicarla.
 *
 * **Solo Neiva en la fase 1.** `/motos-pereira` no se publica porque competiria
 * con el home, que es la pagina que hoy rankea para "motos pereira" (spec 5.1).
 */
export const CIUDADES_CON_PAGINA = ['Neiva'];

/** Minusculas, sin tildes, espacios a guiones. */
export function slug(texto) {
  return String(texto)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * La URL de la pagina de una ciudad. Una sola definicion: la usan la plantilla,
 * el generador y el sitemap de prerender-meta.mjs. Si se cambia la forma de la
 * ruta, se cambia aqui y los tres siguen de acuerdo.
 */
export const rutaCiudad = (ciudad) => `/motos-${slug(ciudad)}`;

/**
 * Codigo ISO 3166-2 del departamento, para la etiqueta `geo.region`. Revienta ante
 * un departamento desconocido en vez de publicar un codigo falso: antes la plantilla
 * llevaba 'CO-HUI' escrito a mano, asi que la primera ciudad que no fuera de Huila
 * habria publicado Huila en los metadatos y otro departamento en el cuerpo.
 */
const REGIONES = {
  Risaralda: 'CO-RIS',
  Quindío: 'CO-QUI',
  Caldas: 'CO-CAL',
  Huila: 'CO-HUI',
};

export function regionISO(departamento) {
  const codigo = REGIONES[departamento];
  if (!codigo) {
    throw new Error(
      `regionISO: no tengo el codigo ISO de "${departamento}". ` +
      'Anadelo a REGIONES en scripts/paginas-ciudad/datos.mjs.',
    );
  }
  return codigo;
}

/** Sedes de una ciudad que de verdad estan abiertas. */
export function sedesAbiertasDe(sucursales, ciudad) {
  return sucursales.filter((s) => s.ciudad === ciudad && s.estado !== 'cerrado-temporal');
}

// Los datos escriben la misma via de varias formas ("Cr 14" y "Cra 14" son el
// mismo local en Santa Rosa, con el mismo lat/lng). Sin canonizar esto saldrian
// dos MotorcycleDealer en una sola direccion, que es justo lo que Google castiga.
const VIAS = [
  [/^(cra|cr|crra|kra|kr|carrera)$/, 'carrera'],
  [/^(cl|cll|calle)$/, 'calle'],
  [/^(av|avda|avenida)$/, 'avenida'],
  [/^(diag|diagonal)$/, 'diagonal'],
  [/^(trans|transv|transversal)$/, 'transversal'],
  [/^(mz|mza|manzana)$/, 'manzana'],
];

/** Direccion normalizada para comparar: sin tildes, sin puntuacion, via canonica. */
function claveDireccion(direccion) {
  return String(direccion)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((parte) => {
      for (const [re, canonica] of VIAS) if (re.test(parte)) return canonica;
      return parte;
    })
    .join(' ');
}

/** Marcas unicas de un conjunto de sedes, en orden de aparicion. */
export function marcasDe(sedes) {
  const vistas = [];
  for (const s of sedes) {
    // 'Multimarca' no es una marca que anunciar.
    if (!s.marca || s.marca === 'Multimarca') continue;
    if (!vistas.includes(s.marca)) vistas.push(s.marca);
  }
  return vistas;
}

/**
 * Un grupo por direccion: dos sedes en el mismo local salen como una sola
 * tarjeta y un solo nodo de schema. Conserva el orden de aparicion.
 */
export function agruparPorDireccion(sedes) {
  const porClave = new Map();
  for (const s of sedes) {
    const clave = claveDireccion(s.direccion);
    let g = porClave.get(clave);
    if (!g) {
      // La primera sede del grupo manda en direccion, coordenadas y ciudad.
      g = {
        direccion: s.direccion,
        ciudad: s.ciudad,
        departamento: s.departamento,
        lat: s.lat,
        lng: s.lng,
        marcas: [],
        sedes: [],
      };
      porClave.set(clave, g);
    }
    g.sedes.push(s);
    // Si una de las sedes del local trae ficha de Google y las otras no, se queda
    // la que la trae.
    if (!g.placeUrl && s.placeUrl) g.placeUrl = s.placeUrl;
    if (!g.nombreGoogle && s.nombreGoogle) g.nombreGoogle = s.nombreGoogle;
  }
  for (const g of porClave.values()) g.marcas = marcasDe(g.sedes);
  return [...porClave.values()];
}

/**
 * Nombre de la sede. Gana el que muestra Google cuando hay ficha propia; si no,
 * una formula que nombra las marcas, la ciudad y la via. Nunca "Eje Cafetero":
 * en Neiva seria geograficamente falso.
 */
export function nombreDealer(grupo, ciudad) {
  if (grupo.nombreGoogle) return grupo.nombreGoogle;
  const via = String(grupo.direccion ?? '').trim().split(/\s+/).slice(0, 2).join(' ');
  const marcas = (grupo.marcas ?? []).join('/');
  return `Ibiza Motos${marcas ? ` ${marcas}` : ''} — ${ciudad}, ${via}`;
}

/** Enlace para llegar: la ficha de Google si existe, si no una busqueda. */
export function urlMaps(grupo) {
  if (grupo.placeUrl) return grupo.placeUrl;
  const consulta = ['Ibiza Motos', grupo.direccion, grupo.ciudad, grupo.departamento, 'Colombia']
    .filter(Boolean)
    .join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
}

/** Telefono en E.164 para el schema. Los datos lo guardan sin indicativo. */
function telefonoE164(telefono) {
  const digitos = String(telefono ?? '').replace(/\D/g, '');
  if (!digitos) return undefined;
  return digitos.startsWith('57') ? `+${digitos}` : `+57${digitos}`;
}

/**
 * Un nodo MotorcycleDealer por grupo. Sin `openingHoursSpecification` (no existe
 * el dato por sede, spec 5.6) y sin `aggregateRating` (no se inventa).
 */
export function nodosDealer(grupos, ciudad, departamento, site) {
  const urlCiudad = `${site}/motos-${slug(ciudad)}`;
  return grupos.map((g) => {
    const ids = g.sedes.map((s) => s.id).sort((a, b) => a - b);
    const nodo = {
      '@type': 'MotorcycleDealer',
      '@id': `${urlCiudad}#sede-${ids.join('-')}`,
      name: nombreDealer(g, ciudad),
      address: {
        '@type': 'PostalAddress',
        streetAddress: g.direccion,
        addressLocality: ciudad,
        addressRegion: departamento,
        addressCountry: 'CO',
      },
      geo: { '@type': 'GeoCoordinates', latitude: g.lat, longitude: g.lng },
      telephone: telefonoE164(g.sedes[0]?.telefono),
      url: urlCiudad,
      parentOrganization: { '@id': `${site}/#organization` },
    };
    // La spec 5.8 pide `image`. Solo donde hay foto real: las sedes 23 y 24
    // tienen `fotos: []` y un `image` vacio seria marcado invalido.
    const foto = g.sedes.find((s) => s.fotos?.length)?.fotos[0];
    if (foto) nodo.image = encodeURI(`${site}${foto}`);

    // `sameAs` es una afirmacion de identidad: solo se emite donde Google tiene una
    // ficha que de verdad identifica a Ibiza (eso es lo que marca `nombreGoogle`).
    // La sede 17 de Neiva tiene placeUrl a una direccion pelada y la 18 a "GRUPO
    // UMA BAJAJ", que es otra empresa: declarar sameAs ahi le diria a Google que
    // somos ellos.
    if (g.nombreGoogle && g.placeUrl) nodo.sameAs = g.placeUrl;
    return nodo;
  });
}

/**
 * Las entradas de sitemap de las paginas de ciudad. Vive aqui, y no suelta en
 * prerender-meta.mjs, para que se pueda probar sola: el sitemap NO puede listar una
 * ciudad que el generador va a saltar por no tener sedes abiertas (Review Focus 4).
 */
export function rutasCiudadSitemap(sucursales, prioridad = '0.9') {
  return CIUDADES_CON_PAGINA
    .filter((ciudad) => sedesAbiertasDe(sucursales, ciudad).length > 0)
    .map((ciudad) => ({ ruta: rutaCiudad(ciudad), prioridad }));
}
