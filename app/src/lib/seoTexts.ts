import type { Motorcycle } from '@/types';
import { SUCURSALES_ABIERTAS } from '@/data/sucursales';

/** Datos mínimos que necesita una ficha de moto para sus textos SEO. */
export type MotoSeoInput = Pick<
  Motorcycle,
  'id' | 'brand' | 'model' | 'year' | 'price' | 'category'
>;

export const SITE = 'https://ibizamotos.co';
export const DEFAULT_TITLE = 'Ibiza Motos | El placer en dos ruedas';
export const FALLBACK_IMAGE = '/Logo-Ibiza-motos.png';

const COP = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  minimumFractionDigits: 0,
});

export function formatCOP(price: number): string {
  return COP.format(price);
}

export function motoPath(m: MotoSeoInput): string {
  return `/moto/${m.id}`;
}

export function motoTitle(m: MotoSeoInput): string {
  return `${m.brand} ${m.model} ${m.year} | Ibiza Motos Pereira`;
}

export function motoDescription(m: MotoSeoInput): string {
  // Una moto sin precio cargado se anuncia "a consultar", nunca como "$0".
  const precio = m.price > 0 ? `desde ${formatCOP(m.price)}` : 'precio a consultar';
  return `${m.brand} ${m.model} ${m.year} ${precio}. ${m.category} disponible en Ibiza Motos, Pereira y el Eje Cafetero. Financiación inmediata.`;
}

export function brandTitle(brand: string): string {
  return `Motos ${brand} en Pereira y Eje Cafetero | Ibiza Motos`;
}

export function brandDescription(brand: string): string {
  return `Catálogo de motos ${brand} nuevas en Ibiza Motos: ${SUCURSALES_ABIERTAS} sucursales en Pereira, Dosquebradas, Santa Rosa de Cabal, Quimbaya, Montenegro, Viterbo, Chinchiná y Neiva. Financiación inmediata con 8 entidades.`;
}

/**
 * Títulos y descripciones de las rutas fijas. **Única fuente de verdad**: los lee
 * `scripts/prerender-meta.mjs` (que escribe el HTML crudo que Google indexa) y los
 * lee `useSEO` (que los vuelve a escribir cuando corre el JS). Antes cada lado
 * tenía su propia copia y no coincidían: el HTML crudo iba sin ciudad y sin
 * tildes, así que la única mención de "Neiva" en un título existía solo después
 * de ejecutar JavaScript.
 *
 * Reglas que hace cumplir `scripts/check-seotexts.mjs` (el build falla si se rompen):
 * - `title` de 21 a 65 caracteres, con "Ibiza Motos", y sin `&`, `<` ni `>`
 *   (el HTML los escapa y el título crudo dejaría de ser igual a este string).
 * - `description` de 71 a 160 caracteres.
 * - Con tildes. Las versiones mochas están prohibidas por test.
 */
export const RUTAS_FIJAS: Record<string, { title: string; description: string }> = {
  '/sucursales': {
    title: `${SUCURSALES_ABIERTAS} sucursales en Pereira, Eje Cafetero y Neiva | Ibiza Motos`,
    description: `Encuentra tu sede más cercana: ${SUCURSALES_ABIERTAS} puntos en Pereira, Dosquebradas, Santa Rosa de Cabal, Quimbaya, Montenegro, Viterbo, Chinchiná y Neiva. Dirección y teléfono.`,
  },
  '/financiamiento': {
    title: 'Financiación de Motos en Pereira — Crédito en 24h | Ibiza Motos',
    description:
      'Financia tu moto nueva en Pereira y el Eje Cafetero con Progreser, Banco de Bogotá, SUFI y más. Aprobación en 24 horas. Te asesoramos sin compromiso.',
  },
  // El taller está apagado por `WORKSHOP_BOOKING_ENABLED = false` (lib/config.ts) y
  // la página muestra "Próximamente", así que el título NO promete agendar: hay un
  // test que lo prohíbe. Si algún día se enciende el flag, hay que fortalecer este
  // título Y aflojar esa aserción en check-seotexts.mjs, en el mismo commit.
  '/citas': {
    title: 'Servicio técnico de motos en Pereira | Ibiza Motos',
    description:
      'Conoce nuestro servicio técnico especializado para Suzuki, Honda, Bajaj, AKT, Hero y Vento en Pereira, el Eje Cafetero y Neiva.',
  },
  '/opinion': {
    title: 'Califica a tu asesor | Ibiza Motos',
    description: `Cuéntanos cómo te atendieron en Ibiza Motos. Tu opinión nos ayuda a mejorar el servicio en las ${SUCURSALES_ABIERTAS} sucursales del Eje Cafetero y Neiva.`,
  },
  '/terminos': {
    title: 'Términos y condiciones | Ibiza Motos',
    description:
      'Términos y condiciones de uso del sitio web y de los servicios de Ibiza Motos S.A.S., concesionario de motos en Pereira y Neiva.',
  },
  '/marca/todas': {
    title: 'Todas las marcas de motos | Ibiza Motos',
    description: `Suzuki, Honda, Bajaj, AKT, Hero y Vento en un solo concesionario, con ${SUCURSALES_ABIERTAS} sucursales en Pereira, el Eje Cafetero y Neiva.`,
  },
};

/**
 * Textos del home. Son **exactamente** los que ya están escritos a mano en
 * `index.html`, que es lo que Google indexa hoy y la página que rankea para
 * "motos pereira": no se cambia ni un byte de eso. Lo que se arregla es que
 * `useSEO` escribía una descripción distinta ("Financiación inmediata.") encima
 * de la del HTML crudo. `verify-prerender.mjs` comprueba que sigan siendo
 * idénticos, así que si cierra una sucursal el build falla y avisa en vez de
 * publicar un "22" vencido.
 */
export const HOME_SEO: { title: string; description: string } = {
  title: `Ibiza Motos | Concesionario de Motos en Pereira y Eje Cafetero — ${SUCURSALES_ABIERTAS} Sucursales`,
  description: `Concesionario multimarca con ${SUCURSALES_ABIERTAS} sucursales en Pereira, Dosquebradas, Santa Rosa de Cabal, Quimbaya, Montenegro, Viterbo, Chinchiná y Neiva. Suzuki, Honda, Bajaj, AKT, Hero y Vento. Financiación con Progreser, Banco de Bogotá, SUFI y más.`,
};
