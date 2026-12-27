// Novedades: registros nuevos, agrupados por el día en que pasó el hecho, y registros que cambiaron, por el día de la revisión.
import type { Cambio, Fila, Registro, Tema } from './tipos.ts';
import { diasEntre, fechaValida, hoyIso } from './util.ts';
import { propias } from './tema.ts';

/** En IA una noticia envejece rápido: la etiqueta «Nuevo» dura una semana. */
export const DIAS_NUEVO = 7;

export interface Novedad extends Registro {
  tipo: 'nuevo' | 'actualizado';
  fecha: string;
  cambio: Cambio | null;
}

export function novedadDe(f: Fila): { tipo: 'nuevo' | 'actualizado'; fecha: string } | null {
  if (fechaValida(f.fecha_actualizado)) return { tipo: 'actualizado', fecha: f.fecha_actualizado };
  if (f.nuevo && fechaValida(f.fecha_detectado)) return { tipo: 'nuevo', fecha: fechaValida(f.fecha) && f.fecha <= f.fecha_detectado ? f.fecha : f.fecha_detectado };
  return null;
}

const reciente = (fecha: string, hoy: string): boolean => {
  const d = diasEntre(fecha, hoy);
  return d >= 0 && d <= DIAS_NUEVO;
};

/** «Nuevo» o «Actualizado» si pasó en los últimos 7 días. */
export function etiquetaNovedad(f: Fila, hoy = hoyIso()): 'nuevo' | 'actualizado' | null {
  const n = novedadDe(f);
  return n && reciente(n.fecha, hoy) ? n.tipo : null;
}

/** Todas las novedades, de la más reciente a la más antigua; dentro de un día, primero lo nuevo. */
export function novedades(temas: Tema[]): Novedad[] {
  const out: Novedad[] = [];
  for (const t of temas) {
    for (const f of propias(t)) {
      const n = novedadDe(f);
      if (n) out.push({ t, f, ...n, cambio: (f.cambios as Cambio | undefined) || null });
    }
  }
  return out.sort((a, b) => b.fecha.localeCompare(a.fecha) || Number(a.tipo === 'actualizado') - Number(b.tipo === 'actualizado') || a.t.orden - b.t.orden || a.f.__i - b.f.__i);
}

/** Las que todavía cuentan como recientes. */
export const recientes = (temas: Tema[], hoy = hoyIso()): Novedad[] => novedades(temas).filter((n) => reciente(n.fecha, hoy));
