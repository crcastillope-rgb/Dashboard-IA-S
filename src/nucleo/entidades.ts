// Índice de empresas y modelos: reconoce sus nombres dentro de los textos y enlaza los registros entre temas.
// Así «Opus 5.6» en un ranking, una falla y un aviso de precio llevan a la misma página.
import type { Entidad, Fila, Registro, Tema } from './tipos.ts';
import { norm, sinTildes } from './util.ts';
import { INTERNOS, origen, propias } from './tema.ts';

export interface Indice {
  porId: Map<string, Entidad>;
  /** Registros que nombran a cada entidad. */
  registros: Map<string, Registro[]>;
  de(t: Tema, f: Fila): Entidad[];
  /** Entidad a la que corresponde un nombre escrito («Google DeepMind» → Google). */
  resolver(nombre: string): Entidad | null;
  /** Parte un texto en trozos, con la entidad que nombra cada uno (para enlazar los nombres). */
  trozos(texto: string): { t: string; e: Entidad | null }[];
}

/** Tipos de columna que no son texto para leer: ahí no se buscan nombres. */
const SIN_TEXTO = new Set(['url', 'urls', 'enlace', 'registro']);
/** Donde termina un nombre: «GPT-6» no es el comienzo de «GPT-6.2», ni «Sol» el de «Solaris», ni «Kimi» el de «Kimi.ai». */
const FIN = '(?![\\p{L}\\p{N}]|[.,]\\p{N}|\\.\\p{Ll})';
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Texto de una fila donde se buscan nombres: todas las columnas menos los enlaces. */
export function textoFila(t: Tema, f: Fila): string {
  return Object.keys(t.campos)
    .filter((k) => !INTERNOS.has(k) && !SIN_TEXTO.has(t.campos[k]!.tipo))
    .map((k) => (f[k] == null ? '' : String(f[k])))
    .join(' \n ');
}

export function crearIndice(entidades: Entidad[], temas: Tema[]): Indice {
  const porId = new Map(entidades.map((e) => [e.id, e]));
  // Una sola expresión con todos los nombres: recorre cada texto una vez.
  const porAlias = new Map<string, Entidad>();
  const especiales: { re: RegExp; e: Entidad }[] = [];
  for (const e of entidades) {
    for (const a of e.alias) {
      if (a.startsWith('re:')) especiales.push({ re: new RegExp(`${a.slice(3)}${FIN}`, 'u'), e });
      else porAlias.set(sinTildes(a), e);
    }
  }
  const nombres = [...porAlias.keys()].sort((a, b) => b.length - a.length).map(escapar);
  const todos = nombres.length ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${nombres.join('|')})${FIN}`, 'gu') : null;

  const buscarEn = (texto: string): Entidad[] => {
    const limpio = sinTildes(texto);
    const set = new Set<Entidad>();
    if (todos) for (const m of limpio.matchAll(todos)) set.add(porAlias.get(m[0])!);
    for (const { re, e } of especiales) if (re.test(limpio)) set.add(e);
    return [...set];
  };

  const trozos = (texto: string): { t: string; e: Entidad | null }[] => {
    const limpio = sinTildes(texto);
    if (limpio.length !== texto.length) return [{ t: texto, e: null }]; // letras raras: mejor no arriesgar posiciones corridas
    const hallados: { i: number; n: number; e: Entidad }[] = [];
    if (todos) for (const m of limpio.matchAll(todos)) hallados.push({ i: m.index, n: m[0].length, e: porAlias.get(m[0])! });
    for (const { re, e } of especiales) for (const m of limpio.matchAll(new RegExp(re.source, 'gu'))) hallados.push({ i: m.index, n: m[0].length, e });
    hallados.sort((a, b) => a.i - b.i || b.n - a.n);
    const out: { t: string; e: Entidad | null }[] = [];
    let fin = 0;
    for (const h of hallados) {
      if (h.i < fin) continue;
      if (h.i > fin) out.push({ t: texto.slice(fin, h.i), e: null });
      out.push({ t: texto.slice(h.i, h.i + h.n), e: h.e });
      fin = h.i + h.n;
    }
    if (fin < texto.length) out.push({ t: texto.slice(fin), e: null });
    return out;
  };

  const deFila = new Map<string, Entidad[]>();
  const registros = new Map<string, Registro[]>(entidades.map((e) => [e.id, []]));
  for (const t of temas) {
    for (const f of propias(t)) {
      const lista = buscarEn(textoFila(t, f));
      deFila.set(`${t.id}/${f.__i}`, lista);
      for (const e of lista) registros.get(e.id)!.push({ t, f });
    }
  }

  const memoria = new Map<string, Entidad | null>();
  const resolver = (nombre: string): Entidad | null => {
    if (!memoria.has(nombre)) {
      const n = norm(nombre);
      const exacta = entidades.find((e) => norm(e.nombre) === n) || entidades.find((e) => e.alias.some((a) => norm(a) === n));
      const dentro = exacta ? [] : buscarEn(nombre).filter((e) => e.clase === 'empresa');
      memoria.set(nombre, exacta || (dentro.length === 1 ? dentro[0]! : null));
    }
    return memoria.get(nombre)!;
  };

  const de = (t: Tema, f: Fila) => {
    const o = origen({ t, f });
    return deFila.get(`${o.t.id}/${o.f.__i}`) || [];
  };
  return {
    porId,
    registros,
    de,
    resolver,
    trozos,
  };
}

/** Registros de otros temas que comparten un modelo (primero) o una empresa con este. A lo más tres por tema, para que haya variedad. */
export function relacionados(ix: Indice, t: Tema, f: Fila, max = 6): Registro[] {
  const propias = ix.de(t, f);
  const puntos = new Map<string, { r: Registro; p: number }>();
  for (const e of propias) {
    const lista = ix.registros.get(e.id)!;
    // Una entidad que está en todas partes (OpenAI) dice poco; una rara dice mucho.
    const peso = (e.clase === 'modelo' ? 3 : 2) / Math.log2(2 + lista.length);
    for (const r of lista) {
      if (r.t.id === t.id) continue;
      const k = `${r.t.id}/${r.f.__i}`;
      const x = puntos.get(k) || { r, p: 0 };
      x.p += peso;
      puntos.set(k, x);
    }
  }
  const porTema = new Map<string, number>();
  return [...puntos.values()]
    .sort((a, b) => b.p - a.p || a.r.t.orden - b.r.t.orden || a.r.f.__i - b.r.f.__i)
    .filter(({ r }) => {
      const n = (porTema.get(r.t.id) || 0) + 1;
      porTema.set(r.t.id, n);
      return n <= 3;
    })
    .slice(0, max)
    .map((x) => x.r);
}
