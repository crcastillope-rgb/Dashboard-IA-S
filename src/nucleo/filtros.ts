// Filtrado: filtros globales (se mantienen entre temas), filtros del tema, búsqueda y clic en los gráficos.
// Un clic en una barra usa el mismo filtro que el botón de esa columna: hay una sola verdad.
import type { DimensionGlobal, Fila, Filtro, Filtros, Tema } from './tipos.ts';
import { diasEntre, fechaValida, hoyIso, norm, urlsDe } from './util.ts';
import { GLOBALES, propias, SIN_DATO, valores } from './tema.ts';

export const filtrosVacios = (): Filtros => ({ globales: { empresa: [], area: [], fecha: [], certeza: [] }, locales: {}, busqueda: {} });

/** Períodos del filtro «Fecha». Se cuentan desde la fecha de los datos, para que un archivo viejo no aparezca vacío. */
export const PERIODOS: { valor: string; pasa(iso: string, ref: string): boolean }[] = [
  ...[7, 30, 90].map((n) => ({
    valor: `Últimos ${n} días`,
    pasa: (iso: string, ref: string) => {
      const d = diasEntre(iso, ref);
      return d >= 0 && d <= n;
    },
  })),
  { valor: 'Este año', pasa: (iso, ref) => iso.slice(0, 4) === ref.slice(0, 4) },
];

export const enPeriodo = (iso: unknown, periodo: string, ref: string): boolean => fechaValida(iso) && !!PERIODOS.find((p) => norm(p.valor) === norm(periodo))?.pasa(iso, ref);

function coincide(vals: (string | number | boolean)[], elegidos: string[]): boolean {
  if (!elegidos.length) return true;
  if (!vals.length) return elegidos.includes(SIN_DATO);
  const set = new Set(elegidos.map(norm));
  return vals.some((v) => set.has(norm(v)));
}

/** ¿La fila contiene todas las palabras buscadas en alguna columna? */
export function coincideBusqueda(t: Tema, f: Fila, texto: string): boolean {
  const palabras = norm(texto).split(' ').filter(Boolean);
  if (!palabras.length) return true;
  const todo = Object.keys(t.campos)
    .map((k) => (['url', 'urls', 'enlace'].includes(t.campos[k]!.tipo) ? urlsDe(f[k]).join(' ') : String(f[k] ?? '')))
    .map(norm)
    .join(' \n ');
  return palabras.every((p) => todo.includes(p));
}

const filtroDe = (t: Tema, campo: string): Filtro => t.filtros.find((f) => f.campo === campo) || { campo, global: null, etiqueta: t.campos[campo]?.etiqueta || campo };

/** Valores elegidos para una columna, venga de un filtro global o del tema. */
export function elegidos(e: Filtros, t: Tema, campo: string): string[] {
  const f = filtroDe(t, campo);
  return f.global ? e.globales[f.global] : e.locales[t.id]?.[campo] || [];
}

/** Columnas con algún filtro activo en este tema (también las que se filtran con un clic en un gráfico). */
export function columnasFiltradas(e: Filtros, t: Tema): Filtro[] {
  const out = t.filtros.filter((f) => elegidos(e, t, f.campo).length);
  for (const campo of Object.keys(e.locales[t.id] || {})) {
    if (t.campos[campo] && e.locales[t.id]![campo]!.length && !out.some((f) => f.campo === campo)) out.push(filtroDe(t, campo));
  }
  return out;
}

export interface OpcionesFiltro {
  /** Deja fuera una columna, para contar sus propias opciones. */
  excepto?: string | null;
  /** Fecha desde la que se cuentan los períodos. Si no viene, la del tema. */
  ref?: string;
}

const refDe = (t: Tema, ref?: string): string => ref || t.actualizado || hoyIso();

/** Filas que pasan todos los filtros. */
export function filtrar(t: Tema, e: Filtros, { excepto = null, ref }: OpcionesFiltro = {}): Fila[] {
  const activos = columnasFiltradas(e, t).filter((f) => f.campo !== excepto);
  const busca = e.busqueda[t.id] || '';
  if (!activos.length && !busca) return t.filas;
  const desde = refDe(t, ref);
  const pasa = (f: Fila, x: Filtro): boolean => {
    const lista = elegidos(e, t, x.campo);
    return x.global === 'fecha' ? lista.some((p) => enPeriodo(f[x.campo], p, desde)) : coincide(valores(t, f, x.campo), lista);
  };
  return t.filas.filter((f) => activos.every((x) => pasa(f, x)) && coincideBusqueda(t, f, busca));
}

export interface Opcion {
  valor: string;
  n: number;
}

function contar(lista: (string | number | boolean)[]): Opcion[] {
  const mapa = new Map<string, Opcion>();
  for (const v of lista) {
    const k = norm(v);
    const o = mapa.get(k) || { valor: String(v), n: 0 };
    o.n++;
    mapa.set(k, o);
  }
  return [...mapa.values()].sort((a, b) => b.n - a.n || a.valor.localeCompare(b.valor, 'es'));
}

const porPeriodo = (fechas: unknown[], ref: string): Opcion[] => PERIODOS.map((p) => ({ valor: p.valor, n: fechas.filter((x) => fechaValida(x) && p.pasa(x, ref)).length })).filter((o) => o.n > 0);

/** Opciones de una columna con cuántas filas deja cada una, según los demás filtros. */
export function opcionesTema(t: Tema, e: Filtros, campo: string, ref?: string): Opcion[] {
  const filas = filtrar(t, e, { excepto: campo, ref });
  const lista =
    filtroDe(t, campo).global === 'fecha'
      ? porPeriodo(filas.map((f) => f[campo]), refDe(t, ref))
      : contar(
          filas.flatMap((f) => {
            const v = valores(t, f, campo);
            return v.length ? v : [SIN_DATO];
          }),
        );
  // Lo elegido que quedó en cero se mantiene a la vista para poder quitarlo.
  for (const v of elegidos(e, t, campo)) if (!lista.some((o) => norm(o.valor) === norm(v))) lista.push({ valor: v, n: 0 });
  return lista;
}

/** Opciones de un filtro global: salen de todos los temas que tienen esa columna, sin contar dos veces los registros prestados. */
export function opcionesGlobales(temas: Tema[], dim: DimensionGlobal, ref?: string): Opcion[] {
  const todos: (string | number | boolean)[] = [];
  for (const t of temas) {
    const f = t.filtros.find((x) => x.global === dim);
    if (f) for (const fila of propias(t)) todos.push(...valores(t, fila, f.campo));
  }
  return dim === 'fecha' ? porPeriodo(todos, ref || hoyIso()) : contar(todos);
}

export const hayGlobales = (e: Filtros): boolean => GLOBALES.some((d) => e.globales[d].length > 0);

/** Agrega o quita un valor de una lista (sin distinguir tildes ni mayúsculas). */
export function alternar(lista: string[], valor: string): string[] {
  const k = norm(valor);
  return lista.some((v) => norm(v) === k) ? lista.filter((v) => norm(v) !== k) : [...lista, valor];
}

/** Estado nuevo con el valor alternado en la columna. solo = reemplaza la selección (clic simple en un gráfico). */
export function alternarFiltro(e: Filtros, t: Tema, campo: string, valor: string, { solo = false } = {}): Filtros {
  const actual = elegidos(e, t, campo);
  const estaba = actual.some((v) => norm(v) === norm(valor));
  const lista = solo ? (estaba && actual.length === 1 ? [] : [valor]) : alternar(actual, valor);
  return fijarFiltro(e, t, campo, lista);
}

export function fijarFiltro(e: Filtros, t: Tema, campo: string, lista: string[]): Filtros {
  const f = filtroDe(t, campo);
  if (f.global) return { ...e, globales: { ...e.globales, [f.global]: lista } };
  const delTema = { ...e.locales[t.id], [campo]: lista };
  if (!lista.length) delete delTema[campo];
  return { ...e, locales: { ...e.locales, [t.id]: delTema } };
}

export interface Grupo {
  valor: string;
  total: number;
  n: number;
}

/** Agrupa filas por una columna. medida: «count» o «sum:<columna>». Lo que pasa de «max» se junta en «Otros». */
export function agrupar(t: Tema, filas: Fila[], campo: string, medida = 'count', max = 12): { grupos: Grupo[]; otros: Grupo | null } {
  const suma = medida.startsWith('sum:') ? medida.slice(4) : null;
  const mapa = new Map<string, Grupo>();
  for (const f of filas) {
    const vals = valores(t, f, campo);
    const m = suma ? Number(f[suma]) || 0 : 1;
    for (const v of vals.length ? vals : [SIN_DATO]) {
      const k = norm(v);
      const g = mapa.get(k) || { valor: String(v), total: 0, n: 0 };
      g.total += m;
      g.n++;
      mapa.set(k, g);
    }
  }
  const lista = [...mapa.values()].sort((a, b) => Number(a.valor === SIN_DATO) - Number(b.valor === SIN_DATO) || b.total - a.total || a.valor.localeCompare(b.valor, 'es'));
  if (lista.length <= max) return { grupos: lista, otros: null };
  const resto = lista.slice(max - 1);
  return { grupos: lista.slice(0, max - 1), otros: { valor: `Otros ${resto.length}`, total: resto.reduce((s, g) => s + g.total, 0), n: resto.reduce((s, g) => s + g.n, 0) } };
}
