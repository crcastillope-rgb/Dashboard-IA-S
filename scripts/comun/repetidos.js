// Repetidos: detecta si una noticia ya está, aunque el título use otras palabras.
import { norm } from '../../src/nucleo/util.ts';

const VACIAS = new Set('de del la el los las y e o en a al para por con un una su sus que se es the of and in to for with on at from by is are its new nuevo nueva introducing presenta presentamos announcing'.split(' '));

export const normClave = (s) =>
  norm(s)
    .replace(/[^a-z0-9.]+/g, ' ')
    .replace(/\.(?!\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const palabras = (s) => new Set(normClave(s).split(' ').filter((w) => w.length > 1 && !VACIAS.has(w)));

/** Parecido entre dos títulos (0 a 1): palabras en común sobre palabras totales. */
export function parecido(a, b) {
  const A = palabras(a);
  const B = palabras(b);
  if (!A.size || !B.size) return 0;
  let comunes = 0;
  for (const w of A) if (B.has(w)) comunes++;
  return comunes / (A.size + B.size - comunes);
}

/** El registro más parecido a un título. «lista»: [{ clave, nombre }]. */
export function masParecido(lista, titulo) {
  const n = normClave(titulo);
  let mejor = { clave: null, nombre: '', puntaje: 0 };
  for (const x of lista) {
    const puntaje = normClave(x.nombre) === n ? 1 : parecido(x.nombre, titulo);
    if (puntaje > mejor.puntaje) mejor = { ...x, puntaje };
  }
  return mejor;
}
