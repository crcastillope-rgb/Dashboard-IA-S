// Qué se muestra de un registro y en qué orden: datos cortos, textos, por qué te importa y de dónde salió.
import type { Campo, Fila, Tema, Valor } from './tipos.ts';
import { cambioSolo, campoEstado, esImporta, INTERNOS, nombreFila, SIN_DATO } from './tema.ts';
import { fechaValida, fmtFecha, fmtFechaLarga, fmtNum, fmtPrecio, norm, vacio } from './util.ts';
import { camposFuente } from './fuentes.ts';
import { urlSegura } from './texto.ts';

export interface Dato {
  campo: string;
  def: Campo;
  texto: string;
  /** La columna existe, pero el dato no se encontró. */
  falta?: boolean;
}

export interface PartesFicha {
  estado: { texto: string; tono: string } | null;
  /** En las filtraciones, en vez del estado: cuánto creerle (1 a 3). */
  fiabilidad: { texto: string; nivel: number } | null;
  cortos: Dato[];
  largos: Dato[];
  importa: Dato[];
  /** Lo que significaría una filtración: lleva la lámpara, pero nunca el fondo amarillo. */
  lampara: Dato[];
  /** Direcciones que no son fuente: una descarga, una licencia, un código. */
  enlaces: Dato[];
  /** Apuntan a otro registro («tema.id»), como la noticia que confirmó una filtración. */
  registros: Dato[];
  notaFuente: string;
  revisado: string;
}

export const NIVEL_FIABILIDAD: Record<string, number> = { Baja: 1, Media: 2, Alta: 3 };

export function textoValor(def: Campo, v: Valor, f?: Fila): string {
  if (vacio(v)) return '';
  if (def.tipo === 'numero') {
    const unidad = String((def.unidadEn && f?.[def.unidadEn]) || def.unidad || '');
    const n = fmtNum(v);
    // «US$ 8 por millón de tokens», «70,3 % de tareas resueltas», «1.000.000 tokens».
    if (unidad.startsWith('US$')) return `US$\u00a0${fmtPrecio(v)}${unidad.slice(3)}`;
    return unidad ? `${n} ${unidad}` : n;
  }
  if (def.tipo === 'fecha') return fechaValida(v) ? fmtFecha(v) : '';
  if (def.separador && typeof v === 'string') {
    const xs = v.split(def.separador).map((x) => x.trim()).filter(Boolean);
    return xs.length === 2 ? xs.join(' y ') : xs.join(', ');
  }
  return String(v).trim();
}

const LARGO = 64;

export function partesFicha(t: Tema, f: Fila): PartesFicha {
  const ce = campoEstado(t);
  const valorEstado = ce && !vacio(f[ce]) ? String(f[ce]) : '';
  const out: PartesFicha = {
    estado: valorEstado && !t.sinConfirmar ? { texto: valorEstado, tono: t.campos[ce!]!.tonos?.[valorEstado] || 'neutral' } : null,
    fiabilidad: valorEstado && t.sinConfirmar ? { texto: valorEstado, nivel: NIVEL_FIABILIDAD[valorEstado] || 1 } : null,
    cortos: [],
    largos: [],
    importa: [],
    lampara: [],
    enlaces: [],
    registros: [],
    notaFuente: vacio(f.nota_fuente) ? '' : String(f.nota_fuente),
    revisado: fechaValida(f.revisado) ? f.revisado : '',
  };
  const titulo = norm(nombreFila(t, f));
  const aparte = new Set([ce, t.clave, ...camposFuente(t), 'nota_fuente', 'revisado', ...(t.sinConfirmar ? ['certeza'] : [])]);
  for (const [campo, def] of Object.entries(t.campos)) {
    // Las columnas derivadas repiten, ordenado, algo que ya está escrito en otra.
    if (aparte.has(campo) || INTERNOS.has(campo) || def.derivado) continue;
    const texto = textoValor(def, f[campo] as Valor, f);
    if (!texto) {
      if (!def.opcional && !(def.salvo && !vacio(f[def.salvo]))) out.cortos.push({ campo, def, texto: SIN_DATO, falta: true });
      continue;
    }
    if (norm(texto) === titulo) continue;
    const d = { campo, def, texto };
    if (def.tipo === 'enlace') {
      if (urlSegura(texto)) out.enlaces.push(d);
    } else if (def.tipo === 'registro') out.registros.push(d);
    else if (esImporta(def)) out.importa.push(d);
    else if (def.lampara) out.lampara.push(d);
    else if (texto.length <= LARGO) out.cortos.push(d);
    else out.largos.push(d);
  }
  return out;
}

/** Lo que mejor cuenta un registro en una lista: el hecho o, si no lo tiene, su primer texto. */
export function textoPrincipal(p: PartesFicha): Dato | null {
  for (const k of ['que_paso', 'que_se_dice']) {
    const d = [...p.largos, ...p.cortos].find((x) => x.campo === k && !x.falta);
    if (d) return d;
  }
  return p.largos[0] || p.cortos.filter((d) => !d.falta).sort((a, b) => b.texto.length - a.texto.length)[0] || null;
}

/** Lo que dice la ficha cuando el registro cambió solo al llegar su fecha. */
export const avisoVencido = (dia: string): string => `El ${fmtFechaLarga(dia)} se cumplió la fecha anunciada y este registro cambió solo. Falta confirmarlo en la fuente.`;

/** Resumen en texto simple para pegar en un correo o en un chat. Lo que no está confirmado lo dice primero. */
export function resumen(t: Tema, f: Fila, urls: string[]): string {
  const p = partesFicha(t, f);
  const lineas = t.sinConfirmar ? ['SIN CONFIRMAR', `*${nombreFila(t, f)}*`] : [`*${nombreFila(t, f)}*`];
  if (p.estado) lineas.push(`${t.campos[campoEstado(t)!]!.etiqueta}: ${p.estado.texto}`);
  if (p.fiabilidad) lineas.push(`${t.campos[campoEstado(t)!]!.etiqueta}: ${p.fiabilidad.texto}`);
  for (const d of [...p.cortos.filter((x) => !x.falta), ...p.largos, ...p.enlaces]) lineas.push(`${d.def.etiqueta}: ${d.texto}`);
  for (const d of [...p.importa, ...p.lampara]) lineas.push('', `*${d.def.etiqueta}*`, d.texto);
  const vencio = cambioSolo(f);
  if (vencio) lineas.push('', avisoVencido(vencio));
  if (urls.length) lineas.push('', urls.length === 1 ? 'Fuente:' : 'Fuentes:', ...urls);
  // Los espacios que no se cortan sirven en la página, no en un correo ni en un programa.
  return lineas.join('\n').replace(/\u00a0/g, ' ');
}
