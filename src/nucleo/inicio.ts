// Lo que muestra la portada: los modelos según si ya se pueden usar, las filtraciones pendientes y los avisos de la semana.
// Cada función devuelve vacío si el tema o la columna no existe: la página se adapta a los datos que haya.
import type { Fila, Registro, Tema, Tono } from './tipos.ts';
import { diasEntre, fechaValida, norm, vacio } from './util.ts';

export const temaPorId = (temas: Tema[], id: string): Tema | null => temas.find((t) => t.id === id) || null;

export interface DefEstado {
  estado: string;
  /** Nombre de la fila en la portada, en singular y en plural. */
  corto: string;
  cortos: string;
  /** «3 modelos disponibles» */
  uno: string;
  varios: string;
  ayuda: string;
  tono: Tono;
  /** Se puede usar hoy: su chip va encendido. */
  encendido: boolean;
}

/** Del anuncio al retiro: es también el orden de las filas. Los estados que no estén aquí van al final. */
export const ESTADOS: DefEstado[] = [
  { estado: 'Anunciado', corto: 'Anunciado', cortos: 'Anunciados', uno: 'modelo anunciado', varios: 'modelos anunciados', ayuda: 'Lo presentaron, pero todavía no se puede usar.', tono: 'neutral', encendido: false },
  { estado: 'Vista previa', corto: 'Vista previa', cortos: 'Vista previa', uno: 'modelo en vista previa', varios: 'modelos en vista previa', ayuda: 'Se pueden probar, con límites.', tono: 'warn', encendido: true },
  { estado: 'Disponible', corto: 'Disponible', cortos: 'Disponibles', uno: 'modelo disponible', varios: 'modelos disponibles', ayuda: 'Se usan hoy, por aplicación o por API.', tono: 'ok', encendido: true },
  { estado: 'Pesos abiertos', corto: 'Pesos abiertos', cortos: 'Pesos abiertos', uno: 'modelo de pesos abiertos', varios: 'modelos de pesos abiertos', ayuda: 'Se pueden descargar y correr en equipo propio.', tono: 'ok', encendido: true },
  { estado: 'Se apaga pronto', corto: 'Se apaga pronto', cortos: 'Se apagan pronto', uno: 'modelo que se apaga pronto', varios: 'avisos de modelos que se apagan pronto', ayuda: 'Todavía funcionan, pero ya tienen fecha oficial de apagado.', tono: 'bad', encendido: true },
  { estado: 'Retirado', corto: 'Retirado', cortos: 'Retirados', uno: 'modelo retirado', varios: 'avisos de modelos retirados', ayuda: 'Ya no funcionan.', tono: 'neutral', encendido: false },
];

export interface FilaEstado extends DefEstado {
  registros: Registro[];
}

/** Qué cambio de «Precios y apagados» llena cada fila. */
const DESDE_APAGADOS: Record<string, string> = { 'Se apaga': 'Se apaga pronto', 'Ya se apagó': 'Retirado' };

/**
 * Modelos por estado. Los nuevos salen de «modelos»; los que se van, de «apagados», que es donde vive ese hecho.
 * Recibe las filas que dejan pasar los filtros.
 */
export function modelosPorEstado(modelos: Tema | null, filasM: Fila[], apagados: Tema | null, filasA: Fila[]): FilaEstado[] {
  const mapa = new Map<string, Registro[]>();
  const sumar = (estado: string, r: Registro) => mapa.set(estado, [...(mapa.get(estado) || []), r]);
  if (modelos?.campos.estado) for (const f of filasM) if (!vacio(f.estado)) sumar(String(f.estado), { t: modelos, f });
  if (apagados?.campos.tipo_cambio) {
    for (const f of filasA) {
      const estado = DESDE_APAGADOS[String(f.tipo_cambio)];
      if (estado && (vacio(f.que_es) || f.que_es === 'Modelo')) sumar(estado, { t: apagados, f });
    }
  }
  const orden = (e: string) => {
    const i = ESTADOS.findIndex((x) => norm(x.estado) === norm(e));
    return i < 0 ? ESTADOS.length : i;
  };
  return [...mapa.entries()]
    .sort((a, b) => orden(a[0]) - orden(b[0]))
    .map(([estado, registros]) => {
      const def = ESTADOS[orden(estado)] || { estado, corto: estado, cortos: estado, uno: `modelo: ${estado}`, varios: `modelos: ${estado}`, ayuda: '', tono: 'neutral' as const, encendido: false };
      return { ...def, registros };
    });
}

/** Primero los de frontera y después los más recientes. Los que se apagan van por la fecha más cercana. */
export function ordenarModelos(rs: Registro[]): Registro[] {
  const frontera = (r: Registro) => Number(r.f.frontera === 'Sí');
  const apaga = (r: Registro) => (r.f.tipo_cambio === 'Se apaga' ? String(r.f.fecha_efectiva ?? '9') : '');
  return [...rs].sort((a, b) => frontera(b) - frontera(a) || apaga(a).localeCompare(apaga(b)) || String(b.f.fecha ?? '').localeCompare(String(a.f.fecha ?? '')) || a.f.__i - b.f.__i);
}

/** Filtraciones que todavía no se resuelven. */
export const pendientes = (filas: Fila[]): Fila[] => filas.filter((f) => vacio(f.resultado) || f.resultado === 'Pendiente');
/** De esas, las que hablan de un modelo: van en la fila «Filtrados» de la portada. */
export const modelosFiltrados = (filas: Fila[]): Fila[] => pendientes(filas).filter((f) => vacio(f.tipo) || f.tipo === 'Modelo');

export interface Semana {
  nuevos: number;
  abiertos: number;
  apagados: number;
}

/** Lo que pasó en los 7 días hasta la fecha de los datos. */
export function semana(filasM: Fila[], filasA: Fila[], ref: string): Semana {
  const dentro = (f: Fila) => {
    const d = fechaValida(f.fecha) ? diasEntre(f.fecha, ref) : -1;
    return d >= 0 && d <= 7;
  };
  const m = filasM.filter(dentro);
  return {
    nuevos: m.length,
    abiertos: m.filter((f) => f.acceso === 'Pesos abiertos').length,
    apagados: filasA.filter((f) => dentro(f) && String(f.tipo_cambio) in DESDE_APAGADOS).length,
  };
}
