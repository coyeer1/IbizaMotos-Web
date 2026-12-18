import type { Motorcycle } from '@/types';

/*
 * Encabezado (hero) de la portada.
 *
 * Ya no tiene motos fijas: cada vez que se compila la web (y ACTUALIZAR PRECIOS
 * compila cada mes) salen las 3 motos de esta lista con el BONO DE MARCA mas alto
 * de la lista oficial, sin repetir marca mientras haya de otras. Si un mes llegan
 * menos de 3 con bono, se completa con las primeras de la lista, sin etiqueta.
 *
 * Por que una lista escogida y no todo el catalogo: la web no sabe cuantas unidades
 * hay en bodega. La lista son motos que normalmente hay (revisado contra el
 * inventario del CRM el 2026-12-11) y que tienen foto con fondo transparente. Asi
 * no sale arriba, por ejemplo, la Hero ECO 100: tenia el bono mas alto de diciembre
 * y 0 unidades.
 *
 * Para cambiar la lista: agregar o quitar entradas. `id` es el de motorcycles.ts
 * (nunca cambia), los datos tecnicos deben coincidir con la ficha de esa moto, y
 * `scripts/check-hero.mjs` rompe el build si el id o la foto no existen. El orden
 * desempata bonos iguales: va primero la que este mas arriba.
 */

export interface HeroSlide {
  id: string;
  headline: [string, string, string];
  tagline: string;
  specs: string[];      // maximo 3
  image: string;        // WebP con fondo transparente
}

export const HERO_POOL: HeroSlide[] = [
  {
    id: '82', // Hero ECO CW
    headline: ['LISTA', 'PARA', 'TRABAJAR'],
    tagline: 'La ECO para el trabajo diario: 97.2cc, 4 velocidades, tanque de 9.5 litros y 108 kg.',
    specs: ['97.2 cc', '7.7 HP', '4 vel'],
    image: '/moto_images/eco-cw/eco-cw-negro-motored-hero.webp', // de perfil: llena el 77% del ancho (la negro/gris, el 54%)
  },
  // Las AKT empatan en bono ($1.000.000 en diciembre): el orden decide. Va primero la
  // que mas unidades tenia (CRM 18-dic: 250 R 4, TT200 ABS Rally 1, TT200 ABS 2).
  {
    id: '11', // AKT 250 R
    headline: ['SUBE', 'DE', 'NIVEL'],
    tagline: 'Naked de 249cc y 21 HP: el salto de cilindraje para cuando la 125 se te quedó pequeña.',
    specs: ['249 cc', '21 HP', '5 vel'],
    image: '/moto_images/akt-250-r/descarga.webp',
  },
  {
    id: '19', // AKT TT200 ABS Rally
    headline: ['DE LA', 'CIUDAD A', 'LA TROCHA'],
    tagline: 'Doble propósito de 197cc con ABS y estilo rally: guardabarros alto y coloración exclusiva.',
    specs: ['197 cc', 'ABS', '5 vel'], // sin HP: su ficha dice 14.5 y la TT200 ABS, mismo motor, 16.5
    image: '/moto_images/tt200-abs-rally/descarga (3).webp',
  },
  {
    id: '110', // AKT TT200 ABS
    headline: ['SIN', 'MIEDO AL', 'DESTAPADO'],
    tagline: 'La trail de 197cc ahora con ABS: suspensión de largo recorrido para el campo y la ciudad.',
    specs: ['197 cc', '16.5 HP', 'ABS'],
    image: '/moto_images/tt200-abs/tt200-abs-blanco.webp',
  },
  {
    id: '118', // Suzuki Viva FI ABS
    headline: ['LIVIANA', 'Y CON', 'ABS'],
    tagline: 'Inyección electrónica y freno delantero con ABS de fábrica, en solo 96 kg.',
    specs: ['113 cc', 'Inyección', 'ABS delantero'],
    image: '/moto_images/viva-fi-abs/viva-fi-abs-negro.webp',
  },
  {
    id: '166', // AKT Nueva NKD 125
    headline: ['LA DE', 'SIEMPRE,', 'RENOVADA'],
    tagline: 'La NKD renovada: tanque de 11.8 litros, farola LED y tablero digital, con el motor de 124cc de siempre.',
    specs: ['124 cc', '10.34 HP', '5 vel'],
    image: '/moto_images/nkd-125-nueva/akt-nueva-nkd-125-gris.webp',
  },
  {
    id: '85', // Hero Hunk 125R
    headline: ['ACTITUD', 'DE NAKED', 'EN 125'],
    tagline: 'Naked deportiva de 124.7cc con inyección y freno de disco, con el diseño de las Hunk grandes.',
    specs: ['124.7 cc', '11.4 HP', 'Inyección'],
    image: '/moto_images/hunk-125r/hunk125R-Black.webp',
  },
  {
    id: '88', // Hero Hunk 160 4V Pro
    headline: ['CUATRO', 'VÁLVULAS', 'Y MÁS'],
    tagline: '163cc con 4 válvulas, suspensión invertida, ABS de doble canal y tablero TFT.',
    specs: ['163 cc', '16.3 HP', 'ABS'],
    image: '/moto_images/hunk-160-4v/Hunk160R-4VProNegroLima.webp',
  },
  // Las tres que estuvieron fijas hasta diciembre de 2026. Hoy no tienen bono:
  // solo salen si un mes faltan motos con bono.
  {
    id: '68', // Bajaj Dominar 400 Volcano
    headline: ['NACIDA', 'PARA LA', 'RUTA'],
    tagline: 'Touring de verdad: motor DOHC de 373cc, frenos Bybre y autonomía para comerte la carretera.',
    specs: ['373 cc', '40 HP', '6 vel · ABS'],
    image: '/moto_images/dominar-400-volcano/dominar-400-volcano.webp',
  },
  {
    id: '50', // Honda CB 300F
    headline: ['PRESTIGIO', 'EN CADA', 'CURVA'],
    tagline: 'Naked deportiva de 286cc con la confiabilidad Honda. Hecha para la ciudad y la ruta.',
    specs: ['286 cc', '26.6 HP', '6 vel'],
    image: '/moto_images/cb-300f/Nueva-CB-300F-rojo.webp',
  },
  {
    id: '30', // Suzuki Gixxer SF 250
    headline: ['SPORT', 'DE PURA', 'RAZA'],
    tagline: 'Carenado completo, motor 250cc refrigerado por aceite y ABS. Adrenalina con sello Suzuki.',
    specs: ['249 cc', '26.5 HP', '6 vel'],
    image: '/moto_images/gixxer-sf-250/GIXXER-SF-250-BLANCA-AZUL.webp',
  },
];

export interface HeroPick {
  slide: HeroSlide;
  moto: Motorcycle;
  /** El bono de la lista oficial, o null si este mes no tiene. */
  bono: NonNullable<Motorcycle['bono']> | null;
}

/** Mismo criterio que "Ofertas del mes": bono del año modelo que se publica, y moto con precio. */
export function tieneBonoVigente(m: Motorcycle): m is Motorcycle & { bono: NonNullable<Motorcycle['bono']> } {
  return !!m.bono && m.bono.anio === m.year && m.price > 0;
}

export function elegirSlidesHero(motos: Motorcycle[], n = 3): HeroPick[] {
  const porId = new Map(motos.map((m) => [m.id, m]));
  const candidatas = HERO_POOL.flatMap((slide, orden) => {
    const moto = porId.get(slide.id);
    return moto ? [{ slide, moto, orden, bono: tieneBonoVigente(moto) ? moto.bono : null }] : [];
  });

  const conBono = candidatas
    .filter((c) => c.bono)
    .sort((a, b) => (b.bono!.monto - a.bono!.monto) || (a.orden - b.orden));
  const sinBono = candidatas.filter((c) => !c.bono);

  const elegidas: typeof candidatas = [];
  const marcas = new Set<string>();
  const tomar = (lista: typeof candidatas, soloMarcaNueva: boolean) => {
    for (const c of lista) {
      if (elegidas.length === n) return;
      if (elegidas.includes(c) || (soloMarcaNueva && marcas.has(c.moto.brand))) continue;
      elegidas.push(c);
      marcas.add(c.moto.brand);
    }
  };
  tomar(conBono, true);   // primero, el bono mas alto de cada marca
  tomar(conBono, false);  // si faltan, otras motos con bono aunque repitan marca
  tomar(sinBono, true);   // si aun faltan, las primeras de la lista, sin etiqueta
  tomar(sinBono, false);

  // Sale primero el bono mas alto (la primera diapositiva es tambien la foto que
  // se precarga y el titular principal de la pagina).
  elegidas.sort((a, b) => ((b.bono?.monto ?? 0) - (a.bono?.monto ?? 0)) || (a.orden - b.orden));
  return elegidas.map(({ slide, moto, bono }) => ({ slide, moto, bono }));
}
