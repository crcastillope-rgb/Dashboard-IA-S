// Buscador general: empresas, modelos, temas y registros. No distingue tildes ni mayúsculas y pide todas las palabras.
import type { Entidad, Registro, Tema } from './tipos.ts';
import type { Indice } from './entidades.ts';
import type { Vista } from './ruta.ts';
import { textoFila } from './entidades.ts';
import { idFila, nombreFila, origen, propias } from './tema.ts';
import { norm } from './util.ts';

/** A qué lleva un resultado. */
export type Destino = { c: 'pagina'; vista: Vista } | { c: 'tema'; t: Tema } | { c: 'entidad'; e: Entidad } | { c: 'registro'; r: Registro };

export interface Documento {
  destino: Destino;
  titulo: string;
  detalle: string;
  cuerpo: string;
  nTitulo: string;
  nCuerpo: string;
  peso: number;
}

export interface Resultado extends Documento {
  puntaje: number;
  fragmento: string | null;
}

const doc = (d: Omit<Documento, 'nTitulo' | 'nCuerpo'>): Documento => ({ ...d, nTitulo: norm(d.titulo), nCuerpo: norm(d.cuerpo) });

/** Clave de un registro en la dirección: «tema.registro». Una fila prestada usa la de su tema de origen. */
export const claveRegistro = (r: Registro): string => {
  const o = origen(r);
  return `${o.t.id}.${idFila(o.t, o.f)}`;
};

export function crearDocumentos(temas: Tema[], ix: Indice, paginas: { titulo: string; detalle: string; vista: Vista }[]): Documento[] {
  const out: Documento[] = paginas.map((p) => doc({ destino: { c: 'pagina', vista: p.vista }, titulo: p.titulo, detalle: p.detalle, cuerpo: p.detalle, peso: 1 }));
  for (const t of temas) out.push(doc({ destino: { c: 'tema', t }, titulo: t.titulo, detalle: `Tema con ${t.filas.length} registros`, cuerpo: `${t.descripcion} ${t.categoria}`, peso: 2 }));
  for (const e of ix.porId.values()) {
    const n = ix.registros.get(e.id)!.length;
    if (!n) continue;
    out.push(doc({ destino: { c: 'entidad', e }, titulo: e.nombre, detalle: [e.tipo, e.pais].filter(Boolean).join(', '), cuerpo: e.alias.filter((a) => !a.startsWith('re:')).join(' '), peso: 3 + Math.min(2, n / 20) }));
  }
  for (const t of temas) for (const f of propias(t)) out.push(doc({ destino: { c: 'registro', r: { t, f } }, titulo: nombreFila(t, f), detalle: t.titulo, cuerpo: textoFila(t, f), peso: 1 }));
  return out;
}

const inicioDePalabra = (texto: string, p: string): boolean => {
  let i = texto.indexOf(p);
  while (i >= 0) {
    if (i === 0 || !/[a-z0-9]/.test(texto[i - 1]!)) return true;
    i = texto.indexOf(p, i + 1);
  }
  return false;
};

export function buscar(docs: Documento[], consulta: string, max = 40): Resultado[] {
  const q = norm(consulta);
  const palabras = q.split(' ').filter(Boolean);
  if (!palabras.length) return [];
  const out: Resultado[] = [];
  for (const d of docs) {
    let puntaje = 0;
    let ok = true;
    for (const p of palabras) {
      if (d.nTitulo === p) puntaje += 14;
      else if (inicioDePalabra(d.nTitulo, p)) puntaje += 9;
      else if (d.nTitulo.includes(p)) puntaje += 5;
      else if (inicioDePalabra(d.nCuerpo, p)) puntaje += 3;
      else if (p.length > 3 && d.nCuerpo.includes(p)) puntaje += 1;
      else {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    if (d.nTitulo.startsWith(q)) puntaje += 6;
    if (palabras.length > 1 && (d.nTitulo.includes(q) || d.nCuerpo.includes(q))) puntaje += 4;
    out.push({ ...d, puntaje: puntaje + d.peso, fragmento: d.destino.c === 'registro' ? fragmento(d, palabras) : null });
  }
  return out.sort((a, b) => b.puntaje - a.puntaje || a.titulo.localeCompare(b.titulo, 'es')).slice(0, max);
}

/** Trozo del texto donde aparece la primera palabra que no está en el título. */
function fragmento(d: Documento, palabras: string[]): string | null {
  const p = palabras.find((x) => !d.nTitulo.includes(x));
  if (!p) return null;
  for (const linea of d.cuerpo.split(' \n ')) {
    const i = norm(linea).indexOf(p);
    if (i < 0) continue;
    // Se corta entre palabras, no por la mitad de una.
    let desde = Math.max(0, i - 44);
    if (desde > 0) desde = Math.min(i, linea.indexOf(' ', desde) + 1 || desde);
    let hasta = i + p.length + 74;
    if (hasta < linea.length) hasta = Math.max(i + p.length, linea.lastIndexOf(' ', hasta));
    return `${desde > 0 ? '…' : ''}${linea.slice(desde, hasta).trim()}${hasta < linea.length ? '…' : ''}`;
  }
  return null;
}

/** Parte un texto en trozos, marcando dónde coincide la búsqueda (sin distinguir tildes). */
export function marcar(texto: string, consulta: string): { t: string; m: boolean }[] {
  const palabras = norm(consulta).split(' ').filter((p) => p.length > 1);
  if (!palabras.length) return [{ t: texto, m: false }];
  // Compara letra por letra para no perder la posición al quitar tildes.
  const letras = [...texto];
  const plano = letras.map((c) => norm(c) || ' ');
  const junto = plano.map((c) => c[0]!).join('');
  const marca = new Array<boolean>(letras.length).fill(false);
  for (const p of palabras) {
    let i = junto.indexOf(p);
    while (i >= 0) {
      for (let k = i; k < i + p.length; k++) marca[k] = true;
      i = junto.indexOf(p, i + p.length);
    }
  }
  const out: { t: string; m: boolean }[] = [];
  letras.forEach((c, i) => {
    const u = out[out.length - 1];
    if (u && u.m === marca[i]) u.t += c;
    else out.push({ t: c, m: marca[i]! });
  });
  return out;
}
