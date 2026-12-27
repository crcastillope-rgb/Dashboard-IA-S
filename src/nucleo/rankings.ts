// Rankings: cada uno por separado, con su margen y sus empates. Nunca se promedian ni se mezclan sus puntajes.
import type { DefRanking, Fila, Tema } from './tipos.ts';
import { fmtFijo, fmtNum, vacio } from './util.ts';

export interface Puesto {
  f: Fila;
  puesto: number;
  modelo: string;
  configuracion: string;
  empresa: string;
  acceso: string;
  puntaje: number;
  min: number | null;
  max: number | null;
  /** El margen de este modelo se cruza con el del primero. */
  empate: boolean;
  /** Con qué otros modelos se cruza su margen: entre ellos la diferencia puede ser azar. */
  cruza: string[];
}

export interface Ranking extends DefRanking {
  puestos: Puesto[];
  unidad: string;
  fecha: string;
  revisado: string;
  fuente: string;
  /** Extremos de la escala: con márgenes incluidos. */
  escalaMin: number;
  escalaMax: number;
  /** Decimales con que se escribe toda la columna. Sin valor: cada número va como viene. */
  dec?: number;
}

const texto = (v: unknown) => (vacio(v) ? '' : String(v));
const numero = (v: unknown) => (typeof v === 'number' ? v : null);
const decimales = (n: number) => (String(n).split('.')[1] || '').length;

/** Arma los rankings con las filas que se le pasen (todas, o las que dejan los filtros), en el orden de data/rankings.json. */
export function armarRankings(t: Tema | null, filas: Fila[], defs: DefRanking[]): Ranking[] {
  if (!t) return [];
  const conocidos = new Set(defs.map((d) => d.id));
  const sueltos = [...new Set(t.filas.map((f) => texto(f.ranking)))].filter((id) => id && !conocidos.has(id));
  const todos: DefRanking[] = [...defs, ...sueltos.map((id) => ({ id, mide: '', lectura: '', sitio: id, url: '', escala: 'puntos' as const }))];
  return todos.flatMap((def) => {
    // La escala y los empates se calculan con la tabla completa: filtrar no los puede cambiar.
    const completa = t.filas.filter((f) => f.ranking === def.id).sort((a, b) => Number(a.puesto) - Number(b.puesto));
    const quedan = new Set(filas);
    const primera = completa[0];
    if (!primera || !completa.some((f) => quedan.has(f))) return [];
    const extremos = completa.flatMap((f) => [numero(f.puntaje_min), numero(f.puntaje), numero(f.puntaje_max)]).filter((x): x is number => x != null);
    const lider = numero(primera.puntaje_min);
    const puestos = completa
      .filter((f) => quedan.has(f))
      .map((f): Puesto => {
        const min = numero(f.puntaje_min);
        const max = numero(f.puntaje_max);
        const seCruza = (o: Fila) => {
          const [a, b] = [numero(o.puntaje_min), numero(o.puntaje_max)];
          return o !== f && min != null && max != null && a != null && b != null && a <= max && b >= min;
        };
        return {
          f,
          puesto: Number(f.puesto),
          modelo: texto(f.modelo),
          configuracion: texto(f.configuracion),
          empresa: texto(f.empresa),
          acceso: texto(f.acceso),
          puntaje: Number(f.puntaje),
          min,
          max,
          empate: f !== primera && lider != null && max != null && max >= lider,
          cruza: completa.filter(seCruza).map((o) => texto(o.modelo)),
        };
      });
    return [
      {
        ...def,
        puestos,
        unidad: texto(primera.unidad),
        fecha: completa.reduce((m, f) => (texto(f.fecha_tabla) > m ? texto(f.fecha_tabla) : m), ''),
        revisado: completa.reduce((m, f) => (texto(f.revisado) > m ? texto(f.revisado) : m), ''),
        fuente: texto(primera.fuente) || def.url,
        escalaMin: Math.min(...extremos),
        escalaMax: Math.max(...extremos),
        ...(def.escala === 'cantidad' ? {} : { dec: Math.max(...extremos.map(decimales)) }),
      },
    ];
  });
}

/** «1.548 puntos», «70,3 % de tareas resueltas», «110 billones de tokens por semana». Corto: «1.548», «70,3 %», «110 billones». */
export function fmtPuntaje(n: number, unidad: string, corto = false, dec?: number): string {
  const u = unidad.trim();
  const cifra = dec == null ? fmtNum(n) : fmtFijo(n, dec);
  if (u.startsWith('%')) return `${cifra}\u00a0%${corto ? '' : u.slice(1)}`;
  const palabra = corto ? (u === 'puntos' ? '' : u.split(' ')[0]!) : u;
  return palabra ? `${cifra} ${palabra}` : cifra;
}

/** Quiénes empatan con el primero, contando los márgenes de toda la tabla. */
export const empatados = (r: Ranking): Puesto[] => r.puestos.filter((p) => p.empate);
