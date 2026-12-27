// Eventos con fecha: los ordena y los reparte en los tramos de la franja de tiempo.
import type { Fila, Tema } from './tipos.ts';
import { diasEntre, esFechaIso, fmtFecha, sumarDias, vacio } from './util.ts';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export interface Evento {
  f: Fila;
  iso: string;
  /** Como lo escribió la investigación, si trae la fecha en palabras: «Mediados 2027». */
  cuando: string;
}

/** Eventos en orden. Si el tema trae la fecha escrita en una columna de texto, se prefiere para mostrarla. */
export function eventosDe(t: Tema, filas: Fila[], campo: string): Evento[] {
  const texto = ['fecha', 'cuando', 'periodo'].find((k) => k !== campo && t.campos[k]?.tipo === 'texto');
  return filas
    .filter((f) => esFechaIso(f[campo]) && Number(String(f[campo]).slice(0, 4)) < 2090)
    .map((f) => ({ f, iso: String(f[campo]).slice(0, 10), cuando: texto && !vacio(f[texto]) ? String(f[texto]) : fmtFecha(f[campo]) }))
    .sort((a, b) => a.iso.localeCompare(b.iso) || a.f.__i - b.f.__i);
}

/** ¿La fecha escrita es exacta (con día)? «Mediados 2027» o «mar-2027» no lo son: no se cuentan días. */
export const esExacta = (cuando: string): boolean => /\b\d{1,2}([–-]\d{1,2})?[\s-][a-z]{3}/i.test(cuando);

export interface Tramo {
  /** «s…» semana, «m…» mes, «y…» año, «antes». */
  clave: string;
  et: string;
  anio: string;
  /** Primer día del tramo. */
  desde: string;
  actual: boolean;
  ev: Evento[];
}

/** Hasta cuántos días conviene mirar por semanas: con más, los tramos quedan muy angostos. */
const DIAS_SEMANAS = 126;

const lunesDe = (iso: string): string => sumarDias(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

/** Tramos de una semana, desde la del primer evento hasta la del último. */
function semanas(ev: Evento[], hoy: string): Tramo[] {
  const out: Tramo[] = [];
  const fin = lunesDe(ev[ev.length - 1]!.iso);
  for (let d = lunesDe(ev[0]!.iso); d <= fin; d = sumarDias(d, 7)) {
    const sigue = sumarDias(d, 7);
    const mes = MESES[Number(d.slice(5, 7)) - 1]!;
    const nuevoMes = !out.length || out[out.length - 1]!.desde.slice(0, 7) !== d.slice(0, 7);
    out.push({ clave: `s${d}`, et: String(Number(d.slice(8))), anio: nuevoMes ? mes : '', desde: d, actual: hoy >= d && hoy < sigue, ev: ev.filter((e) => e.iso >= d && e.iso < sigue) });
  }
  return out;
}

/**
 * Tramos de la franja. Si todo cabe en unos cuatro meses, van semanas. Si no, un mes cada uno donde está lo que importa
 * (desde hoy, o los últimos dos años si todo ya pasó) y el resto junto: «antes», o años completos para lo lejano.
 */
export function tramosDe(ev: Evento[], hoy: string): Tramo[] {
  if (!ev.length) return [];
  const primero = ev[0]!.iso;
  const ultimo = ev[ev.length - 1]!.iso;
  if (diasEntre(primero, ultimo) <= DIAS_SEMANAS) return semanas(ev, hoy);
  const mesDe = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7)) - 1;
  const a = mesDe(primero);
  const z = mesDe(ultimo);
  const hoyMes = mesDe(hoy);
  const todoEnMeses = z - a < 24;
  const yaPaso = z <= hoyMes;
  const ini = todoEnMeses ? a : yaPaso ? z - 20 : Math.max(a, hoyMes);
  const fin = todoEnMeses || yaPaso ? z : ini + (11 - (ini % 12)) + (12 - (ini % 12) < 7 ? 12 : 0);
  const out: Tramo[] = [];
  const antes = ev.filter((e) => mesDe(e.iso) < ini);
  if (antes.length) out.push({ clave: 'antes', et: 'antes', anio: '', desde: antes[0]!.iso, actual: false, ev: antes });
  for (let m = ini; m <= fin; m++) {
    const desde = `${Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, '0')}-01`;
    out.push({ clave: `m${m}`, et: MESES[m % 12]!, anio: m === ini || m % 12 === 0 ? String(Math.floor(m / 12)) : '', desde, actual: m === hoyMes, ev: ev.filter((e) => mesDe(e.iso) === m) });
  }
  for (const y of [...new Set(ev.filter((e) => mesDe(e.iso) > fin).map((e) => e.iso.slice(0, 4)))]) out.push({ clave: `y${y}`, et: y, anio: '', desde: `${y}-01-01`, actual: false, ev: ev.filter((e) => mesDe(e.iso) > fin && e.iso.startsWith(y)) });
  return out;
}
