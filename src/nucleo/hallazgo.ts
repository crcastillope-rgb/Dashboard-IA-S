// Lo que dice un gráfico, en una frase. Va bajo su título y se vuelve a calcular con cada filtro.
import type { Fila, Tema, Visual } from './tipos.ts';
import { agrupar } from './filtros.ts';
import { SIN_DATO } from './tema.ts';
import { eventosDe, tramosDe } from './tiempo.ts';
import { fmtFechaLarga, fmtNum, plural } from './util.ts';

export function hallazgo(t: Tema, v: Visual, filas: Fila[], hoy?: string): string {
  if (!filas.length) return '';
  if (v.tipo === 'timeline') return v.fecha ? hallazgoTiempo(t, v.fecha, filas, hoy) : '';
  if (!v.campo) return '';
  const suma = v.medida?.startsWith('sum:') ? v.medida.slice(4) : null;
  const grupos = agrupar(t, filas, v.campo, v.medida || 'count', Infinity).grupos.filter((g) => g.valor !== SIN_DATO && g.total > 0);
  const [a, b] = grupos;
  if (!a) return '';
  if (!b) return suma ? '' : `Todo es «${a.valor}».`;
  if (suma) {
    const unidad = t.campos[suma]?.unidad;
    const con = (n: number) => `${fmtNum(n)}${unidad ? ` ${unidad}` : ''}`;
    const total = grupos.reduce((s, g) => s + g.total, 0);
    return a.total > b.total ? `Lo mayor: ${a.valor}, con ${con(a.total)} de ${con(total)} en total.` : '';
  }
  const empate = grupos.filter((g) => g.n === a.n).length;
  if (empate === 1) return `Lo principal: ${a.valor}, ${a.n} de ${filas.length}.`;
  if (a.n === 1) return 'Cada uno aparece una sola vez.';
  return empate === 2 ? `Empatan ${a.valor} y ${b.valor}, con ${a.n} cada uno.` : `${empate} empatan en el primer lugar, con ${a.n} cada uno.`;
}

/** Cuándo se junta más. En lo que viene, cuál es la fecha más cercana. */
function hallazgoTiempo(t: Tema, campo: string, filas: Fila[], hoy = ''): string {
  const ev = eventosDe(t, filas, campo);
  if (ev.length < 3) return '';
  const futuros = hoy ? ev.filter((e) => e.iso >= hoy) : [];
  const usar = futuros.length ? futuros : ev;
  const tramos = tramosDe(usar, hoy || usar[usar.length - 1]!.iso).filter((x) => x.clave[0] === 's' || x.clave[0] === 'm');
  const max = Math.max(...tramos.map((x) => x.ev.length));
  const lideres = tramos.filter((x) => x.ev.length === max);
  if (max < 2 || lideres.length !== 1) return '';
  const x = lideres[0]!;
  if (x.clave[0] === 's') return `La semana con más movimiento partió el ${fmtFechaLarga(x.desde).replace(/ de \d{4}$/, '')}: ${max} de ${usar.length}.`;
  return `${fmtFechaLarga(x.desde).replace(/^\d+ de /, '').replace(/^./, (c) => c.toUpperCase())} es el mes con más: ${plural(max, 'fecha', 'fechas')} de ${usar.length}.`;
}
