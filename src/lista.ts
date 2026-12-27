// «Mi lista»: registros guardados para volver a ellos, con notas propias. Vive en este navegador.
import { computed, signal } from '@preact/signals';
import type { Registro } from './nucleo/tipos.ts';
import { claveRegistro } from './nucleo/buscar.ts';
import { registroPorClave } from './datos.ts';
import { avisar, memoria } from './estado.ts';

export interface Guardado {
  clave: string;
  nota: string;
  fecha: string;
}

const esGuardado = (x: unknown): x is Guardado => !!x && typeof x === 'object' && typeof (x as Guardado).clave === 'string';
const leido = memoria.leer<unknown>('lista', []);
export const guardados = signal<Guardado[]>(Array.isArray(leido) ? leido.filter(esGuardado).map((g) => ({ clave: g.clave, nota: String(g.nota || ''), fecha: String(g.fecha || '') })) : []);

/** Los guardados que todavía existen en los datos. */
export const miLista = computed(() => guardados.value.map((g) => ({ ...g, r: registroPorClave(g.clave) })).filter((g): g is Guardado & { r: Registro } => !!g.r));

export const estaGuardado = (r: Registro): boolean => guardados.value.some((g) => g.clave === claveRegistro(r));

function poner(l: Guardado[]): boolean {
  guardados.value = l;
  return memoria.escribir('lista', l);
}

export function alternarGuardado(r: Registro, hoy: string): void {
  const clave = claveRegistro(r);
  const estaba = estaGuardado(r);
  const ok = poner(estaba ? guardados.value.filter((g) => g.clave !== clave) : [...guardados.value, { clave, nota: '', fecha: hoy }]);
  avisar(estaba ? 'Quitado de Mi lista' : ok ? 'Guardado en Mi lista' : 'Guardado solo hasta que cierres la página: este navegador no permite guardar', ok || estaba ? 'ok' : 'bad');
}

export function anotar(clave: string, nota: string): void {
  poner(guardados.value.map((g) => (g.clave === clave ? { ...g, nota } : g)));
}

export function mover(clave: string, d: 1 | -1): void {
  const l = [...guardados.value];
  const i = l.findIndex((g) => g.clave === clave);
  const j = i + d;
  if (i < 0 || j < 0 || j >= l.length) return;
  [l[i], l[j]] = [l[j]!, l[i]!];
  poner(l);
}

export const vaciarLista = (): boolean => poner([]);
