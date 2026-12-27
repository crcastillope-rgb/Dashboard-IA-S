// Completa lo que falte en un tema y arma el «relleno inteligente»: si su JSON trae solo «datos»,
// infiere tipos de columna, filtros, indicadores y gráficos. La carga de todos los temas está en cargar.ts.
import type { Campo, DefKpi, DimensionGlobal, Fila, Filtro, Panel, Regla, Registro, Tema, TipoCampo, TipoVisual, Valor, Visual } from './tipos.ts';
import { comoTexto, esFechaIso, humanizar, norm, slug, urlsDe, vacio } from './util.ts';

export const TIPOS: TipoCampo[] = ['texto', 'categoria', 'estado', 'numero', 'fecha', 'url', 'urls', 'enlace', 'registro'];
export const GLOBALES: DimensionGlobal[] = ['empresa', 'area', 'fecha', 'certeza'];
export const NOMBRE_GLOBAL: Record<DimensionGlobal, string> = { empresa: 'Empresa', area: 'Área', fecha: 'Fecha', certeza: 'Certeza' };
export const VISUALES: TipoVisual[] = ['bar', 'horizontal-bar', 'donut', 'timeline', 'table', 'cards'];
export const REGLAS: Regla[] = ['count', 'sum', 'unique', 'max', 'min'];
export const SIN_DATO = 'Sin dato';
/** Grupo del menú donde vive lo que no está confirmado. */
export const GRUPO_SIN_CONFIRMAR = 'Sin confirmar';

/** Íconos que puede usar un tema en su JSON («icono»). */
export const ICONOS_TEMA = [
  'cerebro', 'trofeo', 'candado', 'rama', 'microscopio', 'chip', 'cohete', 'matraz', 'servidor', 'oreja', 'apagado', 'escudo', 'balanza',
  'calendario', 'capa', 'capas', 'edificio', 'engranaje', 'alerta', 'numero', 'agente', 'web',
] as const;
export type IconoTema = (typeof ICONOS_TEMA)[number];

/** Columnas que agregan las actualizaciones; no se muestran como columnas normales. */
export const INTERNOS = new Set(['nuevo', 'fecha_detectado', 'fecha_actualizado', 'cambios', 'fecha_tentativa', '__i']);

type Crudo = Record<string, unknown>;
export const esObjeto = (v: unknown): v is Crudo => !!v && typeof v === 'object' && !Array.isArray(v);

export function normalizarTema(crudo: unknown, archivo: string, avisos: string[] = []): Tema {
  const raw: Crudo = Array.isArray(crudo) ? { datos: crudo } : esObjeto(crudo) ? crudo : {};
  const datos = (Array.isArray(raw.datos) ? raw.datos.filter(esObjeto) : []) as Record<string, Valor>[];
  const id = String(raw.id || archivo)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-');

  // Columnas: primero las declaradas, en su orden, y después las que solo aparecen en los datos.
  const declarados = (esObjeto(raw.campos) ? raw.campos : {}) as Record<string, Partial<Campo>>;
  const presentes = new Set<string>();
  for (const r of datos) for (const k of Object.keys(r)) if (!INTERNOS.has(k) && !k.startsWith('_')) presentes.add(k);
  const claves = [...Object.keys(declarados).filter((k) => presentes.has(k)), ...[...presentes].filter((k) => !declarados[k])];
  const campos: Record<string, Campo> = {};
  for (const k of claves) {
    const d = declarados[k] || {};
    let tipo = d.tipo && TIPOS.includes(d.tipo) ? d.tipo : inferirTipo(datos, k);
    // La primera columna, si no se repite, es el nombre de cada registro y no una categoría.
    if (!d.tipo && k === claves[0] && tipo === 'categoria' && distintos(datos, k) === datos.length) tipo = 'texto';
    campos[k] = { ...d, etiqueta: d.etiqueta || humanizar(k), tipo };
  }

  const inferido = { filtros: !Array.isArray(raw.filtros), kpis: !Array.isArray(raw.kpis), visuales: !Array.isArray(raw.visuales) };

  // Filtros: solo columnas que existen; cada filtro global se conecta a una sola columna.
  const usados = new Set<DimensionGlobal>();
  const filtros: Filtro[] = ((Array.isArray(raw.filtros) ? raw.filtros : inferirFiltros(campos, datos)) as Partial<Filtro>[])
    .filter((f) => f?.campo && campos[f.campo])
    .map((f) => {
      let global = f.global && GLOBALES.includes(f.global) ? f.global : null;
      if (global && usados.has(global)) global = null;
      if (global) usados.add(global);
      return { campo: f.campo!, global, etiqueta: f.etiqueta || campos[f.campo!]!.etiqueta };
    });

  const kpis = ((Array.isArray(raw.kpis) ? raw.kpis : inferirKpis(campos, datos)) as DefKpi[]).filter((k) => {
    const regla = k?.regla || 'count';
    const ok = !!k && REGLAS.includes(regla) && (regla === 'count' || !!(k.campo && campos[k.campo]));
    if (!ok) avisos.push(`${id}: el indicador «${k?.titulo}» se ignoró (regla o columna no válida).`);
    return ok;
  });

  const visuales: Visual[] = ((Array.isArray(raw.visuales) ? raw.visuales : inferirVisuales(campos, datos)) as Partial<Visual>[]).map((v, i) => ({
    ...v,
    id: v.id || `${id}-v${i}`,
    tipo: v.tipo && VISUALES.includes(v.tipo) ? v.tipo : 'table',
    span: Math.min(12, Math.max(1, Math.round(Number(v.span) || 12))),
    titulo: v.titulo || tituloVisual(v, campos),
  }));

  const categoria = comoTexto(raw.categoria as Valor) || 'Otros temas';
  return {
    id,
    archivo,
    titulo: comoTexto(raw.titulo as Valor) || humanizar(id),
    categoria,
    icono: ICONOS_TEMA.includes(raw.icono as IconoTema) ? (raw.icono as string) : 'capa',
    orden: Number.isFinite(Number(raw.orden)) && raw.orden != null ? Number(raw.orden) : 999,
    descripcion: comoTexto(raw.descripcion as Valor),
    ordenado: comoTexto(raw.ordenado as Valor) || ordenDe(datos),
    actualizado: comoTexto(raw.actualizado as Valor) || null,
    sugerido: raw.sugerido === true,
    sinConfirmar: categoria === GRUPO_SIN_CONFIRMAR,
    prestado: null,
    campos,
    filtros,
    kpis,
    visuales,
    panel: normalizarPanel(raw.panel),
    clave: claves.find((k) => campos[k]!.tipo === 'texto') || claves[0] || '__i',
    inferido,
    filas: datos.map((r, i) => ({ ...unido(r), __i: i })),
  };
}

/** «US$ 400» y «70 %» llevan un espacio que no se corta, para que la cifra no quede sola en otra línea. */
const unir = (s: string): string => s.replace(/US\$ (?=\d)/g, 'US$\u00a0').replace(/(\d) %/g, '$1\u00a0%');
const unido = (r: Record<string, Valor>): Record<string, Valor> => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, typeof v === 'string' ? unir(v) : v]));

/** Casi todos los temas parten por lo más reciente. */
const ordenDe = (datos: Record<string, Valor>[]): string => (datos.length > 1 && datos.every((r, i) => esFechaIso(r.fecha) && (!i || r.fecha <= String(datos[i - 1]!.fecha))) ? 'Más recientes primero' : 'Orden del tema');

/** Panel «Dónde estamos / Qué está en disputa / Por qué te importa» (opcional): solo si trae los tres textos. */
function normalizarPanel(p: unknown): Panel | null {
  if (!esObjeto(p)) return null;
  const texto = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
  const x = { hoy: unir(texto(p.hoy)), disputa: unir(texto(p.disputa)), importa: unir(texto(p.importa)) };
  return x.hoy && x.disputa && x.importa ? x : null;
}

/**
 * Lo que cambia solo cuando llega su fecha: el modelo que «se apaga» ya se apagó y la ley aprobada ya rige.
 * Así la página no dice algo viejo entre una actualización y la siguiente. Los archivos de datos no se tocan, y la
 * ficha avisa que hay que confirmarlo. Con «fecha_tentativa» no cambia: el día anunciado todavía puede moverse.
 */
export function ponerAlDia(t: Tema, hoy: string): void {
  for (const [campo, { vence }] of Object.entries(t.campos)) {
    if (!vence) continue;
    for (const f of t.filas) {
      const dia = f[vence.fecha];
      if (f[campo] !== vence.de || f.fecha_tentativa === true || !esFechaIso(dia)) continue;
      if (vence.mismo_dia ? hoy < dia : hoy <= dia) continue;
      f[campo] = vence.a;
      vencidos.set(f, dia);
    }
  }
}
const vencidos = new WeakMap<Fila, string>();
/** La fecha que hizo cambiar solo a este registro, si pasó. */
export const cambioSolo = (f: Fila): string | null => vencidos.get(f) || null;

/** Título de una noticia en una lista de novedades. El nombre de un modelo, solo, no dice qué pasó. */
export function tituloNoticia(t: Tema, f: Fila): string {
  const n = nombreFila(t, f);
  return t.clave === 'modelo' && t.campos.estado ? `Modelo nuevo: ${n}${vacio(f.empresa) ? '' : `, de ${String(f.empresa)}`}` : n;
}

/** Valores de una columna en una fila, listos para agrupar o filtrar. */
export function valores(t: Tema, f: Fila, campo: string): (string | number | boolean)[] {
  const def = t.campos[campo];
  const v = f[campo] as Valor;
  if (vacio(v)) return [];
  if (!def) return [v as string];
  if (def.tipo === 'numero') {
    const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.'));
    return Number.isFinite(n) ? [n] : [];
  }
  if (def.separador && typeof v === 'string') {
    return v
      .split(def.separador)
      .map((s) => s.trim())
      .filter((s) => !vacio(s));
  }
  return [typeof v === 'string' ? v.trim() : (v as number | boolean)];
}

/** Texto que identifica a la fila: título en listas, búsqueda y fichas. */
export function nombreFila(t: Tema, f: Fila): string {
  // En las cifras sueltas (tarjetas con «valor») la clave es un código interno: se usa el texto de la tarjeta.
  const ficha = t.visuales.find((v) => v.tipo === 'cards')?.tarjeta;
  const campo = ficha?.valor && ficha.titulo && t.campos[ficha.titulo] ? ficha.titulo : t.clave;
  const v = f[campo];
  if (vacio(v)) return `Registro ${f.__i + 1}`;
  const s = String(v);
  return ficha?.valor && !vacio(f[ficha.valor]) ? `${String(f[ficha.valor]).replace('.', ',')} ${s}` : s;
}

// ---------------------------------------------------------------- registros prestados
// «Modelos abiertos» y «Lo que viene» muestran filas de otros temas. Cada una recuerda su registro de origen:
// al abrirla, guardarla o contarla se usa ese, y así nada se repite.
const origenes = new WeakMap<Fila, Registro>();
export const anotarOrigen = (f: Fila, r: Registro): void => void origenes.set(f, r);
/** El registro verdadero de una fila: ella misma o, si es prestada, el del tema de donde vino. */
export const origen = (r: Registro): Registro => origenes.get(r.f) || r;
export const esPrestada = (f: Fila): boolean => origenes.has(f);
/** Filas que son del tema, sin las prestadas. */
export const propias = (t: Tema): Fila[] => (t.prestado ? t.filas.filter((f) => !origenes.has(f)) : t.filas);

// Los identificadores se calculan una vez por tema: las filas no cambian mientras la página está abierta.
const identificadores = new WeakMap<Tema, string[]>();
function idsDe(t: Tema): string[] {
  let ids = identificadores.get(t);
  if (!ids) {
    const veces = new Map<string, number>();
    const mapa = new Map<Fila, string>();
    // Las propias van primero: una fila prestada con el mismo nombre no les cambia la dirección.
    for (const f of [...propias(t), ...t.filas.filter(esPrestada)]) {
      const base = slug(f[t.clave] ?? f.__i);
      const n = (veces.get(base) || 0) + 1;
      veces.set(base, n);
      mapa.set(f, n > 1 ? `${base}-${n}` : base);
    }
    ids = t.filas.map((f) => mapa.get(f)!);
    identificadores.set(t, ids);
  }
  return ids;
}

/** Identificador estable de una fila dentro de su tema, para la dirección de la página. */
export const idFila = (t: Tema, f: Fila): string => idsDe(t)[f.__i]!;

export const buscarFila = (t: Tema, id: string): Fila | null => t.filas[idsDe(t).indexOf(id)] || null;

/** ¿Esta columna dice por qué le importa a quien lee? Se reconoce por su etiqueta o por «destacado» en el JSON. */
export const esImporta = (c: Campo): boolean => c.destacado ?? /por qu[eé] te importa/i.test(c.etiqueta);

/** Columna de estado (con colores), si el tema tiene una. */
export const campoEstado = (t: Tema): string | null => Object.keys(t.campos).find((k) => t.campos[k]!.tipo === 'estado') || null;

// ---------------------------------------------------------------- relleno inteligente
function inferirTipo(datos: Record<string, Valor>[], k: string): TipoCampo {
  const vals = datos.map((r) => r[k]).filter((v) => !vacio(v));
  if (!vals.length) return 'texto';
  if (vals.every((v) => typeof v === 'number')) return 'numero';
  if (vals.every((v) => typeof v === 'string' && /^https?:\/\/\S+$/.test(v.trim()))) return 'url';
  if (vals.every((v) => urlsDe(v).length >= 1) && vals.some((v) => urlsDe(v).length > 1)) return 'urls';
  if (vals.every((v) => esFechaIso(v))) return 'fecha';
  const unicos = new Set(vals.map(norm)).size;
  const largo = Math.max(...vals.map((v) => String(v).length));
  const tope = Math.max(2, Math.min(12, Math.ceil(datos.length * 0.6)));
  return unicos <= tope && largo <= 40 ? 'categoria' : 'texto';
}

const esCategorica = (c: Campo) => c.tipo === 'categoria' || c.tipo === 'estado';
const distintos = (datos: Record<string, Valor>[], k: string) => new Set(datos.map((r) => r[k]).filter((v) => !vacio(v)).map(norm)).size;

function inferirFiltros(campos: Record<string, Campo>, datos: Record<string, Valor>[]): Partial<Filtro>[] {
  const out: Partial<Filtro>[] = [];
  for (const [k, c] of Object.entries(campos)) {
    if (out.length >= 5) break;
    if (k === 'fecha' && c.tipo === 'fecha') {
      out.push({ campo: k, global: 'fecha' });
      continue;
    }
    const n = distintos(datos, k);
    if (esCategorica(c) && n >= 2 && n <= 20) out.push({ campo: k, global: k === 'empresa' || k === 'area' || k === 'certeza' ? k : null });
  }
  return out;
}

function inferirKpis(campos: Record<string, Campo>, datos: Record<string, Valor>[]): DefKpi[] {
  const out: DefKpi[] = [{ titulo: datos.length === 1 ? 'registro' : 'registros', regla: 'count' }];
  const e = Object.entries(campos);
  const cat = e.find(([k, c]) => esCategorica(c) && distintos(datos, k) >= 2);
  if (cat) out.push({ titulo: `${cat[1].etiqueta.toLowerCase()}: distintos`, regla: 'unique', campo: cat[0] });
  const fecha = e.find(([, c]) => c.tipo === 'fecha');
  const numero = e.find(([, c]) => c.tipo === 'numero');
  if (fecha) out.push({ titulo: 'fecha más reciente', regla: 'max', campo: fecha[0], formato: 'fecha' });
  else if (numero) out.push({ titulo: `${numero[1].etiqueta.toLowerCase()}: total`, regla: 'sum', campo: numero[0] });
  return out;
}

function inferirVisuales(campos: Record<string, Campo>, datos: Record<string, Valor>[]): Partial<Visual>[] {
  const out: Partial<Visual>[] = [];
  const e = Object.entries(campos);
  const cats = e.filter(([k, c]) => esCategorica(c) && distintos(datos, k) >= 2).slice(0, 2);
  const fecha = e.find(([, c]) => c.tipo === 'fecha');
  const texto = e.find(([, c]) => c.tipo === 'texto');
  for (const [k] of cats) out.push({ tipo: distintos(datos, k) <= 6 ? 'donut' : 'horizontal-bar', campo: k, medida: 'count', span: cats.length > 1 ? 6 : 12 });
  if (fecha && texto) out.push({ tipo: 'timeline', fecha: fecha[0], etiqueta: texto[0], span: 12 });
  const sinEnlaces = e.filter(([, c]) => !['url', 'urls', 'enlace', 'registro'].includes(c.tipo)).map(([k]) => k);
  out.push({ tipo: 'table', span: 12, columnas: sinEnlaces.slice(0, 6) });
  return out;
}

function tituloVisual(v: Partial<Visual>, campos: Record<string, Campo>): string {
  const et = v.campo && campos[v.campo] ? campos[v.campo]!.etiqueta : (v.campo ?? '');
  if (v.tipo === 'timeline') return 'Línea de tiempo';
  if (v.tipo === 'table') return 'Tabla de datos';
  if (v.tipo === 'cards') return 'Fichas';
  return `Por ${et.toLowerCase()}`;
}
