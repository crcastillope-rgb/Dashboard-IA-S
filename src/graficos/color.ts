// Colores de los gráficos. Cada valor conserva su color aunque cambien los filtros.
import type { Tema } from '../nucleo/tipos.ts';
import { agrupar } from '../nucleo/filtros.ts';
import { SIN_DATO } from '../nucleo/tema.ts';
import { norm } from '../nucleo/util.ts';

const SERIES = 7;
const memoria = new Map<string, Map<string, string>>();

/** Color de cada valor de una columna: por su lugar en todos los datos del tema, no en los filtrados. */
export function coloresDe(t: Tema, campo: string): (valor: string) => string {
  const k = `${t.id}.${campo}`;
  let m = memoria.get(k);
  if (!m) {
    m = new Map();
    const tonos = t.campos[campo]?.tipo === 'estado' ? t.campos[campo]!.tonos : undefined;
    let i = 0;
    for (const g of agrupar(t, t.filas, campo, 'count', Infinity).grupos) {
      if (g.valor === SIN_DATO) m.set(norm(g.valor), 'var(--s0)');
      else if (tonos) m.set(norm(g.valor), `var(--${tonos[g.valor] || 'neutral'})`);
      else m.set(norm(g.valor), i < SERIES ? `var(--s${++i})` : 'var(--s0)');
    }
    memoria.set(k, m);
  }
  return (v) => m.get(norm(v)) || 'var(--s0)';
}
