import { BONOS_MES } from '@/data/precios.generado';

/*
 * Hasta cuando valen los bonos publicados. Salen de la lista oficial del mes
 * ("Lista de precios DICIEMBRE 2026"), asi que valen hasta el ultimo dia de ese mes.
 *
 * Por que importa: segun la Ley 1480 (art. 33) una promocion sin fecha obliga hasta
 * que se revoque por el mismo medio. Si un mes nadie corre ACTUALIZAR PRECIOS, los
 * bonos del mes anterior se esconden solos en vez de seguir anunciados.
 */

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** Ultimo instante del mes de la lista ("diciembre 2026" -> 31-dic-2026 23:59:59), o null si no se entiende. */
export function finDeBonos(mes: string = BONOS_MES): Date | null {
  const m = /^\s*([a-záéíóú]+)\s+(\d{4})\s*$/i.exec(mes || '');
  if (!m) return null;
  const i = MESES.indexOf(m[1].toLowerCase().replace('setiembre', 'septiembre'));
  if (i < 0) return null;
  return new Date(Number(m[2]), i + 1, 0, 23, 59, 59);
}

/** ¿Se pueden mostrar los bonos hoy? Si el mes no se entiende, si (no se esconde por un formato raro). */
export function bonosVigentes(ahora: Date = new Date(), mes: string = BONOS_MES): boolean {
  const fin = finDeBonos(mes);
  return !fin || ahora <= fin;
}

/** "31 de diciembre", para escribir hasta cuando va el bono; '' si el mes no se entiende. */
export function bonosHasta(mes: string = BONOS_MES): string {
  const fin = finDeBonos(mes);
  return fin ? `${fin.getDate()} de ${MESES[fin.getMonth()]}` : '';
}
