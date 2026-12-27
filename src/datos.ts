// Carga los datos que viajan dentro del archivo. Para agregar un tema basta con dejar su JSON en data/topics/.
import type { CatalogoFuentes, DefRanking, Entidad, FichaEmpresa, Registro } from './nucleo/tipos.ts';
import { cargarTemas } from './nucleo/cargar.ts';
import { buscarFila, propias } from './nucleo/tema.ts';
import { crearIndice } from './nucleo/entidades.ts';
import { hoyIso } from './nucleo/util.ts';
import crudoEntidades from '../data/entidades.json';
import crudoFichas from '../data/fichas.json';
import crudoFuentes from '../data/fuentes.json';
import crudoRankings from '../data/rankings.json';

export const { temas, avisos } = cargarTemas(import.meta.glob('../data/topics/*.json', { eager: true, import: 'default' }), hoyIso());
/** Lo confirmado y lo filtrado se cuentan siempre por separado. */
export const confirmados = temas.filter((t) => !t.sinConfirmar);
export const sinConfirmar = temas.filter((t) => t.sinConfirmar);
export const catalogo = crudoFuentes as unknown as CatalogoFuentes;
export const fichas = crudoFichas.fichas as Record<string, FichaEmpresa>;
export const fechaFichas = crudoFichas.fecha;
export const defRankings = crudoRankings.rankings as DefRanking[];
export const indice = crearIndice(crudoEntidades.entidades as unknown as Entidad[], temas);

export const temaDe = (id: string | null) => temas.find((t) => t.id === id) || null;

/** Fecha de los datos más recientes. */
export const fechaDatos = temas.reduce((m, t) => (t.actualizado && t.actualizado > m ? t.actualizado : m), '');

/** «tema.registro» → el registro. */
export function registroPorClave(clave: string | null): Registro | null {
  if (!clave) return null;
  const i = clave.indexOf('.');
  const t = temaDe(clave.slice(0, i));
  const f = t && buscarFila(t, clave.slice(i + 1));
  return t && f ? { t, f } : null;
}

const contar = (lista: typeof temas) => lista.reduce((s, t) => s + propias(t).length, 0);
export const totalConfirmados = contar(confirmados);
export const totalSinConfirmar = contar(sinConfirmar);
