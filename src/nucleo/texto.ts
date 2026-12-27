// Convierte un texto de la investigación en trozos: negritas, enlaces y nombres de empresas o modelos.
// La página los dibuja como elementos; nunca se inserta HTML que venga de los datos.
import type { Entidad } from './tipos.ts';
import type { Indice } from './entidades.ts';

export type Trozo =
  | { c: 'texto' | 'negrita'; t: string }
  | { c: 'enlace'; t: string; href: string }
  | { c: 'entidad'; t: string; e: Entidad };

const PIEZAS = /\[+(?<rotulo>[^\]]+)\]+\((?<destino>https?:\/\/[^)\s]+)\)|\*\*(?<negrita>[^*]+)\*\*|(?<url>https?:\/\/[^\s|<>"]+)/g;

/** Solo se enlaza lo que parte con http(s): evita direcciones peligrosas como «javascript:». */
export const urlSegura = (u: string): string | null => (/^https?:\/\//i.test(u.trim()) ? u.trim() : null);

export function partir(texto: string, ix: Pick<Indice, 'trozos'> | null = null, propia: string | null = null): Trozo[] {
  const out: Trozo[] = [];
  const vistas = new Set<string>(propia ? [propia] : []);
  const simple = (t: string) => {
    if (!t) return;
    if (!ix) {
      out.push({ c: 'texto', t });
      return;
    }
    for (const x of ix.trozos(t)) {
      // Cada empresa o modelo se enlaza una vez por texto: más enlaces solo estorban la lectura.
      if (x.e && !vistas.has(x.e.id)) {
        vistas.add(x.e.id);
        out.push({ c: 'entidad', t: x.t, e: x.e });
      } else {
        const u = out[out.length - 1];
        if (u?.c === 'texto') u.t += x.t;
        else out.push({ c: 'texto', t: x.t });
      }
    }
  };
  let i = 0;
  for (const m of texto.matchAll(PIEZAS)) {
    simple(texto.slice(i, m.index));
    i = m.index + m[0].length;
    const g = m.groups!;
    if (g.destino) out.push({ c: 'enlace', t: g.rotulo!, href: g.destino });
    else if (g.negrita) out.push({ c: 'negrita', t: g.negrita });
    else if (g.url) {
      // La puntuación final no es parte de la dirección.
      const fin = /[.,;:)]+$/.exec(g.url)?.[0] || '';
      const url = fin ? g.url.slice(0, -fin.length) : g.url;
      out.push({ c: 'enlace', t: url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''), href: url });
      if (fin) simple(fin);
    }
  }
  simple(texto.slice(i));
  return out;
}

export interface Palabra {
  t: string;
  /** igual, quitada o agregada */
  c: 'igual' | 'fuera' | 'nueva';
}

/**
 * Compara dos textos palabra por palabra y marca lo que se quitó y lo que se agregó.
 * Devuelve null si el texto se reescribió casi entero: en ese caso se lee mejor el antes y el después por separado.
 */
export function comparar(antes: string, ahora: string): Palabra[] | null {
  const a = antes.split(/\s+/).filter(Boolean);
  const b = ahora.split(/\s+/).filter(Boolean);
  // Tabla de subsecuencia común más larga: los textos son cortos (menos de 300 palabras).
  const n = a.length;
  const m = b.length;
  const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i]![j] = a[i] === b[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);

  // Tramos: palabras iguales, y entre ellas lo que salió y lo que entró.
  type Tramo = { igual: string[]; fuera: string[]; nueva: string[] };
  const tramos: Tramo[] = [{ igual: [], fuera: [], nueva: [] }];
  const ultimo = () => tramos[tramos.length - 1]!;
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      if (ultimo().fuera.length || ultimo().nueva.length) tramos.push({ igual: [], fuera: [], nueva: [] });
      ultimo().igual.push(a[i]!);
      i++;
      j++;
    } else if (j >= m || (i < n && L[i + 1]![j]! >= L[i]![j + 1]!)) ultimo().fuera.push(a[i++]!);
    else ultimo().nueva.push(b[j++]!);
  }
  // Una o dos palabras iguales entre medio de dos cambios solo cortan la frase: se suman al cambio.
  for (let k = 1; k < tramos.length; k++) {
    const x = tramos[k]!;
    if (x.igual.length > 2 || (!x.fuera.length && !x.nueva.length)) continue;
    const p = tramos[k - 1]!;
    p.fuera.push(...x.igual, ...x.fuera);
    p.nueva.push(...x.igual, ...x.nueva);
    tramos.splice(k--, 1);
  }
  const iguales = tramos.reduce((s, x) => s + x.igual.length, 0);
  const quitadas = n - iguales;
  if (quitadas > 0 && iguales / Math.max(n, 1) < 0.5) return null;

  const out: Palabra[] = [];
  const poner = (ps: string[], c: Palabra['c']) => {
    if (!ps.length) return;
    if (out.length) out.push({ t: ' ', c: 'igual' });
    out.push({ t: ps.join(' '), c });
  };
  for (const x of tramos) {
    poner(x.igual, 'igual');
    poner(x.fuera, 'fuera');
    poner(x.nueva, 'nueva');
  }
  return out;
}
