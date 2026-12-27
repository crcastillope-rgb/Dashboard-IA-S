// Revisa los datos antes de armar la página: data/topics/*.json, rankings, entidades, fichas y fuentes.
// Errores (el armado se detiene): formato, columnas que no existen, falta una fuente o un texto obligatorio, fechas imposibles,
//   algo sin confirmar fuera de «Filtraciones», referencias rotas, dos registros con el mismo título.
// Avisos (el armado sigue): textos largos, posibles repetidos, sitios sin clasificar, nombres que ya no aparecen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv2020 from 'ajv/dist/2020.js';
import { biblioteca } from '../src/nucleo/fuentes.ts';
import { buscarFila, GRUPO_SIN_CONFIRMAR } from '../src/nucleo/tema.ts';
import { diasEntre, hoyIso, norm, urlsDe, vacio } from '../src/nucleo/util.ts';
import { conSeguimiento, normalizarUrl } from './comun/enlaces.js';
import { parecido } from './comun/repetidos.js';
import { leerTodo } from './leer-datos.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'data', 'topics');
const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'topic.schema.json'), 'utf8'));
const ajv = new Ajv2020({ allErrors: true, strict: false });
const validar = ajv.compile(schema);

export const AREAS = ['Texto y razonamiento', 'Código y agentes', 'Imagen y video', 'Voz y música', 'Robots y autos', 'Chips y centros de datos', 'Ciencia', 'Leyes y seguridad', 'Negocio'];
export const CERTEZAS = ['Confirmado', 'Lo dice la empresa', 'Lo dicen sus autores'];
const SIN_CONFIRMAR = 'Sin confirmar';
/** Columnas que pueden traer una fecha que todavía no llega. */
const FUTURAS = new Set(['fecha_futura', 'prometido_para', 'fecha_efectiva', 'rige_desde']);
const VALORES = {
  acceso: ['Cerrado', 'Pesos abiertos', 'Código abierto'],
  frontera: ['Sí', 'No'],
  uso_comercial: ['Sí', 'Con condiciones', 'No'],
  requisitos_origen: ['Oficial', 'Estimado', 'No publicado'],
};
/** Solo en «Filtraciones»: en otros temas, «resultado» es un texto libre. */
const VALORES_DUDOSOS = { fiabilidad: ['Alta', 'Media', 'Baja'], resultado: ['Pendiente', 'Se confirmó', 'No se cumplió'] };
const palabras = (t) => String(t).trim().split(/\s+/).length;
const fecha = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v)) && !Number.isNaN(Date.parse(v));

/** Formato de un tema: que las columnas que nombra existan. */
export function revisarTopico(topico) {
  const errores = [];
  const avisos = [];
  if (!validar(topico)) {
    for (const e of validar.errors) errores.push(`${e.instancePath || '(raíz)'} ${e.message}${e.params?.allowedValues ? `: ${e.params.allowedValues.join(', ')}` : ''}`);
    return { errores, avisos };
  }
  // Los temas que muestran registros de otros usan también las columnas de allá.
  if (topico.deriva || topico.recoge) return { errores, avisos };
  const columnas = new Set(topico.datos.flatMap((r) => Object.keys(r)));
  const existe = (c, donde) => {
    if (c && !columnas.has(c)) errores.push(`${donde}: la columna «${c}» no aparece en los datos`);
  };
  for (const [i, f] of (topico.filtros || []).entries()) existe(f.campo, `filtros[${i}]`);
  for (const [i, k] of (topico.kpis || []).entries()) {
    if (k.regla && k.regla !== 'count' && !k.campo) errores.push(`kpis[${i}] «${k.titulo}»: la regla ${k.regla} necesita «campo»`);
    existe(k.campo, `kpis[${i}]`);
    for (const c of Object.keys(k.donde || {})) existe(c, `kpis[${i}].donde`);
  }
  for (const [i, v] of (topico.visuales || []).entries()) {
    const d = `visuales[${i}] (${v.tipo})`;
    if (['bar', 'horizontal-bar', 'donut'].includes(v.tipo) && !v.campo) errores.push(`${d}: falta «campo»`);
    if (v.tipo === 'timeline' && !v.fecha) errores.push(`${d}: falta «fecha»`);
    for (const c of [v.campo, v.fecha, v.etiqueta, v.color, ...(v.columnas || [])]) existe(c, d);
    if (v.medida?.startsWith('sum:')) existe(v.medida.slice(4), d);
    if (v.tarjeta) for (const c of [v.tarjeta.titulo, v.tarjeta.subtitulo, v.tarjeta.valor, v.tarjeta.badge, ...(v.tarjeta.lineas || []), ...(v.tarjeta.enlaces || [])]) existe(c, `${d}.tarjeta`);
  }
  for (const [k, { vence, tonos }] of Object.entries(topico.campos || {})) {
    if (!vence) continue;
    existe(vence.fecha, `campos.${k}.vence`);
    if (tonos) for (const v of [vence.de, vence.a]) if (!tonos[v]) errores.push(`campos.${k}.vence: el valor «${v}» no tiene tono`);
  }
  const estados = Object.entries(topico.campos || {}).filter(([k, c]) => c.tipo === 'estado' && columnas.has(k));
  if (estados.length > 1) errores.push(`tiene ${estados.length} columnas de tipo «estado» (${estados.map(([k]) => k).join(', ')}): solo puede haber una`);
  for (const [k, c] of estados) for (const v of new Set(topico.datos.map((r) => r[k]).filter((x) => !vacio(x)))) if (c.tonos && !c.tonos[v]) errores.push(`${k}: el valor «${v}» no tiene tono`);
  return { errores, avisos };
}

/** Contenido de cada noticia: las reglas que no puede romper ningún registro. */
export function revisarNoticias(topico, hoy = hoyIso()) {
  const errores = [];
  const avisos = [];
  if (topico.deriva) return { errores, avisos };
  const dudoso = topico.categoria === GRUPO_SIN_CONFIRMAR;
  const esRanking = topico.id === 'rankings';
  const clave = Object.keys(topico.campos || {}).find((k) => topico.campos[k].tipo === 'texto') || Object.keys(topico.datos[0] || {})[0];
  const corte = topico.actualizado || hoy;
  const obligatorias = esRanking ? ['ranking', 'puesto', 'modelo', 'puntaje', 'fecha_tabla', 'revisado', 'fuente'] : dudoso ? ['empresa', 'area', 'certeza', 'que_se_dice', 'quien_lo_dice', 'evidencia', 'fiabilidad', 'por_que_ese_nivel', 'fecha', 'que_significaria', 'resultado', 'fuente', 'revisado'] : ['empresa', 'area', 'certeza', 'que_paso', 'por_que_importa', topico.recoge ? 'fecha_futura' : 'fecha', 'fuente', 'revisado'];
  const titulos = new Map();
  for (const r of topico.datos) {
    const nombre = String(r[clave] ?? '(sin título)');
    const mal = (t) => errores.push(`«${nombre.slice(0, 60)}»: ${t}`);
    const ojo = (t) => avisos.push(`«${nombre.slice(0, 60)}»: ${t}`);
    for (const k of obligatorias) if (vacio(r[k])) mal(`falta «${k}»`);
    if (titulos.has(norm(nombre))) mal('el título se repite');
    titulos.set(norm(nombre), r);
    if (!esRanking && nombre.length >= 90) ojo(`el título tiene ${nombre.length} letras (máximo 89)`);
    if (r.que_paso && palabras(r.que_paso) > 60) ojo(`«que_paso» tiene ${palabras(r.que_paso)} palabras (máximo 60)`);
    if (r.por_que_importa && palabras(r.por_que_importa) > 40) ojo(`«por_que_importa» tiene ${palabras(r.por_que_importa)} palabras (máximo 40)`);
    if (r.area && !AREAS.includes(r.area)) mal(`área desconocida: «${r.area}»`);
    // Lo confirmado y lo filtrado nunca se mezclan.
    if (dudoso && r.certeza !== SIN_CONFIRMAR) mal(`en este tema la certeza es siempre «${SIN_CONFIRMAR}»`);
    if (!dudoso && !esRanking && r.certeza && !CERTEZAS.includes(r.certeza)) mal(r.certeza === SIN_CONFIRMAR ? 'lo que no está confirmado va solo en «Filtraciones»' : `certeza desconocida: «${r.certeza}»`);
    for (const [k, vs] of Object.entries(dudoso ? { ...VALORES, ...VALORES_DUDOSOS } : VALORES)) if (!vacio(r[k]) && !vs.includes(r[k])) mal(`${k}: «${r[k]}» no es uno de ${vs.join(', ')}`);
    if (r.frontera === 'Sí' && vacio(r.respaldo_frontera)) mal('es de frontera, pero no dice en qué ranking, puesto y fecha');
    if (r.requisitos_origen && r.requisitos_origen !== 'No publicado' && vacio(r.requisitos)) mal('dice de dónde salen los requisitos, pero no los trae');
    if (r.alerta && r.alerta !== 'Sin alertas a la vista' && vacio(r.por_que_alerta)) mal('tiene alerta, pero no dice por qué');
    if (dudoso && r.resultado && r.resultado !== 'Pendiente' && vacio(r.fecha_resultado)) mal('ya tiene resultado, pero falta «fecha_resultado»');
    for (const [k, c] of Object.entries(topico.campos || {})) {
      const v = r[k];
      if (vacio(v)) continue;
      if (c.tipo === 'fecha') {
        if (!fecha(v)) mal(`${k}: «${v}» no es una fecha AAAA-MM-DD`);
        else if (!FUTURAS.has(k) && diasEntre(corte, v) > 0) mal(`${k}: ${v} es posterior a los datos (${corte})`);
      }
      if (['url', 'enlace'].includes(c.tipo) && !/^https:\/\/[^\s|]+\.[^\s|]+$/.test(String(v))) mal(`${k}: no es una dirección https válida`);
      if (['url', 'urls'].includes(c.tipo)) for (const u of urlsDe(v)) if (conSeguimiento(u)) ojo(`${k}: el enlace trae parámetros de seguimiento`);
    }
    if (r.mas_fuentes) {
      const us = urlsDe(r.mas_fuentes).map(normalizarUrl);
      if (new Set([...us, normalizarUrl(r.fuente)]).size !== us.length + 1) mal('hay un enlace repetido entre «fuente» y «mas_fuentes»');
    }
    if (r.fecha_actualizado && !r.cambios) mal('dice que se actualizó, pero no guarda el antes y el después («cambios»)');
  }
  return { errores, avisos };
}

/** Repetidos entre temas, referencias entre registros, rankings, directorio, fichas y catálogo de fuentes. */
export function revisarConjunto({ temas, entidades, fichas, catalogo, rankings, indice }) {
  const errores = [];
  const avisos = [];
  // Mismo hecho en dos registros: títulos muy parecidos, o misma fuente principal y misma fecha en dos temas.
  const noticias = temas.filter((t) => !t.sinConfirmar && t.id !== 'rankings' && t.prestado !== 'todo').flatMap((t) => t.filas.filter((f) => !vacio(f.que_paso)).map((f) => ({ t, f, titulo: String(f[t.clave]) })));
  const propias = noticias.filter((x) => x.t.prestado !== 'parte');
  for (let i = 0; i < propias.length; i++) {
    for (let j = i + 1; j < propias.length; j++) {
      const [a, b] = [propias[i], propias[j]];
      const cerca = Math.abs(diasEntre(String(a.f.fecha), String(b.f.fecha))) <= 5;
      if (parecido(a.titulo, b.titulo) >= 0.6) avisos.push(`posible repetido: «${a.titulo}» (${a.t.id}) y «${b.titulo}» (${b.t.id})`);
      else if (cerca && a.t.id !== b.t.id && normalizarUrl(a.f.fuente) === normalizarUrl(b.f.fuente) && a.t.id !== 'apagados' && b.t.id !== 'apagados') avisos.push(`misma fuente y fecha cercana: «${a.titulo}» (${a.t.id}) y «${b.titulo}» (${b.t.id})`);
    }
  }
  for (const t of temas) {
    for (const [k, c] of Object.entries(t.campos)) {
      if (c.tipo !== 'registro') continue;
      for (const f of t.filas) {
        if (vacio(f[k])) continue;
        const [id, ...resto] = String(f[k]).split('.');
        const o = temas.find((x) => x.id === id);
        if (!o || !buscarFila(o, resto.join('.'))) errores.push(`${t.id}: «${f[t.clave]}» apunta a un registro que no existe (${f[k]})`);
      }
    }
  }
  const tr = temas.find((t) => t.id === 'rankings');
  const ids = new Set();
  for (const r of rankings) {
    for (const k of ['id', 'mide', 'lectura', 'sitio', 'url', 'escala']) if (vacio(r[k])) errores.push(`rankings.json: a «${r.id}» le falta «${k}»`);
    if (!['puntos', 'porcentaje', 'cantidad'].includes(r.escala)) errores.push(`rankings.json: «${r.id}» tiene una escala desconocida`);
    ids.add(r.id);
    if (tr && !tr.filas.some((f) => f.ranking === r.id)) avisos.push(`rankings.json: «${r.id}» no tiene puestos en data/topics/rankings.json`);
  }
  for (const f of tr?.filas || []) if (!ids.has(f.ranking)) errores.push(`rankings: «${f.ranking}» no está descrito en data/rankings.json`);

  const vistos = new Set();
  for (const e of entidades) {
    if (!e.id || !e.nombre || !Array.isArray(e.alias) || !['empresa', 'modelo'].includes(e.clase)) errores.push(`entidades: «${e.id || e.nombre || '?'}» necesita id, nombre, alias y clase (empresa o modelo)`);
    if (vistos.has(e.id)) errores.push(`entidades: el id «${e.id}» se repite`);
    vistos.add(e.id);
  }
  for (const e of entidades) {
    if (e.dueno && !vistos.has(e.dueno)) errores.push(`entidades: el dueño «${e.dueno}» de ${e.nombre} no existe`);
    if (indice.registros.has(e.id) && !indice.registros.get(e.id).length) avisos.push(`entidades: «${e.nombre}» no aparece en ningún registro`);
  }
  for (const id of Object.keys(fichas)) if (!vistos.has(id)) errores.push(`fichas: «${id}» no está en entidades.json`);
  for (const [d, x] of Object.entries(catalogo.dominios)) if (!catalogo.tipos[x.tipo]) errores.push(`fuentes: el tipo «${x.tipo}» de ${d} no existe`);
  const nuevos = biblioteca(temas, fichas, catalogo).filter((s) => !catalogo.dominios[s.dominio]);
  if (nuevos.length) avisos.push(`fuentes: ${nuevos.length} sitio(s) sin clasificar: ${nuevos.slice(0, 6).map((s) => s.dominio).join(', ')}${nuevos.length > 6 ? '…' : ''}`);
  return { errores, avisos };
}

function principal() {
  if (!fs.existsSync(DIR)) {
    console.error('No existe la carpeta data/topics.');
    process.exit(1);
  }
  const archivos = fs.readdirSync(DIR).filter((f) => f.endsWith('.json') && !f.startsWith('_'));
  const ids = new Map();
  let totalErrores = 0;
  let filas = 0;
  for (const archivo of archivos) {
    let topico;
    try {
      topico = JSON.parse(fs.readFileSync(path.join(DIR, archivo), 'utf8'));
    } catch (e) {
      console.error(`✗ ${archivo}: no es un JSON válido (${e.message})`);
      totalErrores++;
      continue;
    }
    if (Array.isArray(topico)) topico = { datos: topico };
    const { errores, avisos } = revisarTopico(topico);
    if (!errores.length) {
      const n = revisarNoticias(topico);
      errores.push(...n.errores);
      avisos.push(...n.avisos);
    }
    const id = topico.id || archivo.replace(/\.json$/, '');
    if (ids.has(id)) errores.push(`el id «${id}» ya lo usa ${ids.get(id)}`);
    ids.set(id, archivo);
    const n = Array.isArray(topico.datos) ? topico.datos.length : 0;
    filas += n;
    if (errores.length) {
      totalErrores += errores.length;
      console.error(`✗ ${archivo}`);
      errores.forEach((e) => console.error(`    error: ${e}`));
    } else console.log(`✓ ${archivo} (${topico.deriva ? `muestra registros de «${topico.deriva.de}»` : `${n} registros${topico.recoge ? ', más las fechas de los demás temas' : ''}`})`);
    avisos.forEach((a) => console.warn(`    aviso: ${a}`));
  }
  if (!totalErrores) {
    try {
      const { errores, avisos } = revisarConjunto(leerTodo());
      errores.forEach((e) => console.error(`✗ ${e}`));
      avisos.forEach((a) => console.warn(`  aviso: ${a}`));
      totalErrores += errores.length;
    } catch (e) {
      console.error(`✗ No pude leer entidades.json, fichas.json, fuentes.json o rankings.json: ${e.message}`);
      totalErrores++;
    }
  }
  if (totalErrores) {
    console.error(`\nHay ${totalErrores} error(es). Corrígelos y vuelve a correr el comando.`);
    process.exit(1);
  }
  console.log(`\n${archivos.length} temas y ${filas} registros revisados sin errores.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal();
