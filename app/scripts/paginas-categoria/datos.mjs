// Datos de las paginas de categoria. Sin HTML aqui: solo que categorias existen,
// como se llaman de cara al cliente y que motos caen en cada una.
//
// Por que existen estas paginas: hoy las 7 categorias del catalogo viven todas
// detras de /marca/todas?categoria=X, que es UNA sola URL indexable. Google no
// puede posicionar "scooters pereira" contra un parametro de consulta.
//
// Y hay un efecto secundario que vale mas que el propio posicionamiento de la
// categoria: el <body> del SPA es un div vacio, asi que HOY el unico enlace a las
// fichas de moto que Google ve sin ejecutar JavaScript sale de /motos-neiva (17
// motos). Estas 7 paginas enlazan las 164 restantes en HTML crudo.

/** Las unicas 7 categorias de MOTO del catalogo. Las demas (Motor, Frenos,
 *  Electrico, Transmision, Lubricantes, Encendido) son de repuestos. */
export const CATEGORIAS = [
  {
    clave: 'Scooters',
    slug: 'scooters',
    nombre: 'scooters',
    // Lo que de verdad separa una categoria de otra para quien compra. Nada de
    // relleno: si no se puede decir algo cierto y util, no se escribe.
    queEs: 'Automáticas, sin cambios y con espacio bajo el asiento.',
    paraQuien:
      'Para moverse por la ciudad sin pelear con el embrague. Es lo que casi siempre ' +
      'recomendamos a quien nunca ha manejado moto, y lo que más piden quienes hacen ' +
      'trayectos cortos todos los días.',
  },
  {
    clave: 'City',
    slug: 'city',
    nombre: 'motos de ciudad',
    queEs: 'Cilindrajes bajos, consumo mínimo y repuestos baratos.',
    paraQuien:
      'La categoría de trabajo: domicilios, ir al puesto y volver, kilómetros diarios ' +
      'sin que la gasolina se coma el sueldo. También la más fácil de revender.',
  },
  {
    clave: 'Urban Sport',
    slug: 'urban-sport',
    nombre: 'motos deportivas de calle',
    queEs: 'Naked y deportivas de media cilindrada, con freno de disco y, en varias, ABS.',
    paraQuien:
      'Para quien ya sabe manejar y quiere con qué responder en la vía, sin irse a una ' +
      'moto de pista. Es la categoría más grande del catálogo.',
  },
  {
    clave: 'Enduro',
    slug: 'enduro',
    nombre: 'motos de doble propósito',
    queEs: 'Suspensión larga, llantas tacos y buena altura al piso.',
    paraQuien:
      'Para quien sale del asfalto: fincas, destapado, carretera veredal. En el Eje ' +
      'Cafetero es la categoría que más se mueve fuera del casco urbano.',
  },
  {
    clave: 'Adventure',
    slug: 'adventure',
    nombre: 'motos de aventura y viaje',
    queEs: 'Motos de mayor cilindrada pensadas para carretera y equipaje.',
    paraQuien:
      'Para viajar de verdad: varias horas seguidas, con maletas y con el motor cómodo ' +
      'a velocidad de autopista.',
  },
  {
    clave: 'Rebels',
    slug: 'rebels',
    nombre: 'motos custom',
    queEs: 'Postura relajada, manubrio alto y línea clásica.',
    paraQuien:
      'Para quien busca una moto por cómo se ve y cómo se siente andando suelto, más ' +
      'que por rendimiento.',
  },
  {
    clave: 'Motocarros',
    slug: 'motocarros',
    nombre: 'motocarros',
    queEs: 'Tres ruedas, con platón o furgón, para carga.',
    paraQuien:
      'Herramienta de trabajo: reparto, plaza de mercado, materiales. No es una moto ' +
      'de transporte personal y se financia igual que las demás.',
  },
];

/** Ruta publica de una categoria. Nunca /motos-pereira: esa seria el home. */
export const rutaCategoria = (slug) => `/motos-${slug}`;

/** Las motos de una categoria, en el orden del catalogo. */
export function motosDe(motos, clave) {
  return motos.filter((m) => m.category === clave);
}

/** Marcas presentes en un conjunto de motos, sin repetir y en orden de catalogo. */
export function marcasDe(motos) {
  return [...new Set(motos.map((m) => m.brand))];
}

/**
 * Precio formateado en pesos, o null si no hay.
 * El catalogo trae price 0 cuando la lista oficial del mes no publico precio;
 * en ese caso NO se inventa nada ni se escribe "$0": se dice "consultar".
 */
export function precioTexto(moto) {
  if (!moto.price || moto.price <= 0) return null;
  return new Intl.NumberFormat('es-CO', {
    style: 'currency', currency: 'COP', maximumFractionDigits: 0,
  }).format(moto.price);
}

/**
 * Entradas de sitemap de las categorias, con el MISMO filtro que el generador:
 * una categoria sin motos no se escribe, asi que tampoco se lista.
 * Devuelve la misma forma que rutasCiudadSitemap: { ruta, prioridad }.
 */
export function rutasCategoriaSitemap(motos, prioridad = '0.8') {
  return CATEGORIAS
    .filter((c) => motosDe(motos, c.clave).length > 0)
    .map((c) => ({ ruta: rutaCategoria(c.slug), prioridad }));
}
