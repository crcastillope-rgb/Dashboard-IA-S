// Indicadores: contar, sumar, distintos, máximo y mínimo, con filtro opcional «donde».
//   "donde": { "etapa": "En ejecución" }            igual a
//            { "etapa": ["A", "B"] }                cualquiera de
//            { "persona": { "no": "—" } }           distinto de («—» = que tenga dato)
//            { "orden": { "desde": "hoy" } }        fecha desde (o "hasta") hoy o una fecha ISO
import type { Condicion, DefKpi, Fila, Tema } from './tipos.ts';
import { fechaValida, fmtFecha, fmtNum, hoyIso, norm, relativo, vacio } from './util.ts';
import { valores } from './tema.ts';

function cumple(t: Tema, f: Fila, campo: string, cond: Condicion, hoy: string): boolean {
  const vals = valores(t, f, campo);
  const tiene = (x: unknown) => vals.some((v) => norm(v) === norm(x));
  if (Array.isArray(cond)) return cond.some(tiene);
  if (cond && typeof cond === 'object') {
    if ('no' in cond) return vacio(cond.no) ? vals.length > 0 : !tiene(cond.no);
    if ('existe' in cond) return cond.existe ? vals.length > 0 : vals.length === 0;
    const ref = (x?: string) => (x === 'hoy' ? hoy : String(x));
    if ('desde' in cond) return vals.some((v) => fechaValida(v) && v.slice(0, 10) >= ref(cond.desde));
    if ('hasta' in cond) return vals.some((v) => fechaValida(v) && v.slice(0, 10) <= ref(cond.hasta));
    return true;
  }
  return tiene(cond);
}

export const filtrarDonde = (t: Tema, filas: Fila[], donde: DefKpi['donde'], hoy = hoyIso()): Fila[] =>
  donde ? filas.filter((f) => Object.entries(donde).every(([campo, cond]) => cumple(t, f, campo, cond, hoy))) : filas;

export interface Kpi {
  valor: number | string | null;
  texto: string;
  sub: string;
}

export function calcularKpi(def: DefKpi, filas: Fila[], t: Tema, hoy = hoyIso()): Kpi {
  const regla = def.regla || 'count';
  const f = filtrarDonde(t, filas, def.donde, hoy);
  let valor: number | string | null = null;
  if (regla === 'count') valor = f.length;
  else {
    const vals = f.flatMap((r) => valores(t, r, def.campo!));
    if (regla === 'unique') valor = new Set(vals.map(norm)).size;
    else if (regla === 'sum') valor = vals.reduce<number>((a, v) => a + (Number(v) || 0), 0);
    else {
      const ok = vals.filter((v): v is string | number => typeof v === 'number' || fechaValida(v));
      if (ok.length) valor = ok.reduce((a, b) => (regla === 'max' ? (b > a ? b : a) : b < a ? b : a));
    }
  }
  const esFecha = def.formato === 'fecha' || (!!def.campo && t.campos[def.campo]?.tipo === 'fecha');
  const texto = valor == null ? '—' : esFecha && typeof valor === 'string' ? fmtFecha(valor) : typeof valor === 'number' ? fmtNum(valor) : valor;
  let sub = '';
  if (valor != null && regla === 'count' && def.donde) sub = `de ${fmtNum(filas.length)}`;
  else if (fechaValida(valor)) sub = relativo(valor, hoy);
  return { valor, texto, sub };
}
