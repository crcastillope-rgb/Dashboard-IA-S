// Dirección de la página. Todo lo que se ve se puede volver a abrir desde el enlace:
//   #/                      portada              #/t/<tema>        un tema
//   #/directorio            empresas y modelos   #/empresa/<id>    #/modelo/<id>
//   #/fuentes               #/novedades          #/lista
// Filtros en la consulta: ?empresa=Google&fecha=Últimos 30 días&f.tipo=Chips&q=texto&ver=<registro>
import type { DimensionGlobal, Entidad, Filtros } from './tipos.ts';
import { GLOBALES } from './tema.ts';

export type Vista = 'inicio' | 'tema' | 'directorio' | 'entidad' | 'lista' | 'fuentes' | 'novedades';

export interface Ruta {
  vista: Vista;
  /** Tema o entidad. */
  id: string | null;
  /** Registro abierto en el panel lateral. */
  ver: string | null;
}

export const rutaInicial = (): Ruta => ({ vista: 'inicio', id: null, ver: null });

const SEP = '~';

export interface Leida {
  ruta: Ruta;
  globales: Record<DimensionGlobal, string[]>;
  locales: Record<string, string[]>;
  busqueda: string;
}

export function leerRuta(hash: string, existe: { tema(id: string): boolean; entidad(id: string): boolean }): Leida {
  const [camino = '', consulta = ''] = hash.replace(/^#/, '').split('?', 2) as [string, string?];
  const p = camino.split('/').filter(Boolean).map((x) => {
    try {
      return decodeURIComponent(x);
    } catch {
      return x;
    }
  });
  const ruta = rutaInicial();
  if (p[0] === 't' && p[1] && existe.tema(p[1])) Object.assign(ruta, { vista: 'tema', id: p[1] });
  else if ((p[0] === 'empresa' || p[0] === 'modelo') && p[1] && existe.entidad(p[1])) Object.assign(ruta, { vista: 'entidad', id: p[1] });
  else if (p[0] === 'directorio' || p[0] === 'fuentes' || p[0] === 'novedades' || p[0] === 'lista') ruta.vista = p[0];
  const q = new URLSearchParams(consulta);
  const globales = Object.fromEntries(GLOBALES.map((d) => [d, (q.get(d) || '').split(SEP).filter(Boolean)])) as Record<DimensionGlobal, string[]>;
  const locales: Record<string, string[]> = {};
  for (const [k, v] of q) if (k.startsWith('f.')) locales[k.slice(2)] = v.split(SEP).filter(Boolean);
  ruta.ver = q.get('ver') || null;
  return { ruta, globales, locales, busqueda: q.get('q') || '' };
}

export function escribirRuta(ruta: Ruta, filtros: Filtros, clase: (id: string) => Entidad['clase']): string {
  let camino = '/';
  if (ruta.vista === 'tema') camino = `/t/${ruta.id}`;
  else if (ruta.vista === 'entidad') camino = `/${clase(ruta.id!)}/${ruta.id}`;
  else if (ruta.vista !== 'inicio') camino = `/${ruta.vista}`;
  const q = new URLSearchParams();
  for (const d of GLOBALES) if (filtros.globales[d].length) q.set(d, filtros.globales[d].join(SEP));
  if (ruta.vista === 'tema' && ruta.id) {
    for (const [k, v] of Object.entries(filtros.locales[ruta.id] || {})) if (v.length) q.set(`f.${k}`, v.join(SEP));
    if (filtros.busqueda[ruta.id]) q.set('q', filtros.busqueda[ruta.id]!);
  }
  if (ruta.ver) q.set('ver', ruta.ver);
  const s = q.toString();
  return `#${camino}${s ? `?${s}` : ''}`;
}
