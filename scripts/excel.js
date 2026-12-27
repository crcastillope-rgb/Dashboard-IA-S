// Crea dist/IA_al_dia.xlsx a partir de data/: un índice, una hoja por tema, el directorio
// de empresas y modelos y la biblioteca de fuentes. Todas con filtros de Excel y enlaces.
//   npm run excel
import fs from 'node:fs';
import path from 'node:path';
import ExcelJS from 'exceljs';
import { biblioteca, tituloDeUrl } from '../src/nucleo/fuentes.ts';
import { esImporta, nombreFila } from '../src/nucleo/tema.ts';
import { urlsDe } from '../src/nucleo/util.ts';
import { leerTodo, SALIDA } from './leer-datos.js';

const { temas, entidades, fichas, catalogo, indice } = leerTodo();
const destino = path.join(SALIDA, 'IA_al_dia.xlsx');

const libro = new ExcelJS.Workbook();
libro.creator = 'IA al día';
libro.created = new Date();
const FUENTE = { name: 'Arial', size: 10 };
const ENCABEZADO = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
const RELLENO = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0A6C6C' } };
const IMPORTA = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF3CF' } };
const ENLACE = { name: 'Arial', size: 10, color: { argb: 'FF0A6C6C' }, underline: true };
const ARRIBA = { vertical: 'top', wrapText: true };

const usados = new Set(['índice', 'directorio', 'fuentes']);
function nombreHoja(titulo) {
  let base = titulo.replace(/[\\/*?:[\]]/g, ' ').replace(/\s+/g, ' ').trim();
  // Excel acepta 31 caracteres: si no cabe, primero se juntan los guiones.
  if (base.length > 31) base = base.replace(/\s*([–—-])\s*/g, '$1');
  if (base.length > 31) base = base.slice(0, 32).replace(/\s+\S*$/, '').replace(/(\s+(y|e|o|de|del|la|el|los|las|en|para|con))+$/i, ''); // sin cortar palabras
  base = base.slice(0, 31).trim() || 'Tema';
  let nombre = base;
  for (let i = 2; usados.has(nombre.toLowerCase()); i++) nombre = `${base.slice(0, 28)} ${i}`;
  usados.add(nombre.toLowerCase());
  return nombre;
}

function encabezar(hoja, fila = 1) {
  hoja.getRow(fila).eachCell((c) => Object.assign(c, { font: ENCABEZADO, fill: RELLENO, alignment: { vertical: 'middle', wrapText: true } }));
}
function vestir(fila) {
  fila.eachCell((c) => {
    if (!c.font?.underline) c.font = FUENTE;
    c.alignment = ARRIBA;
  });
}
const enlazar = (celda, url, texto = url) => Object.assign(celda, { value: { text: texto, hyperlink: url }, font: ENLACE });

const portada = libro.addWorksheet('Índice', { views: [{ state: 'frozen', ySplit: 3 }] });
portada.getCell('A1').value = 'IA al día: noticias de inteligencia artificial';
portada.getCell('A1').font = { name: 'Arial', size: 14, bold: true };
portada.getCell('A2').value = `Creado el ${new Date().toISOString().slice(0, 10)} desde los datos del dashboard. Cada hoja es un tema; la columna amarilla dice por qué te importa. Lo que está en «Filtraciones» no está confirmado.`;
portada.getCell('A2').font = { ...FUENTE, italic: true };
portada.getRow(3).values = ['Hoja', 'Categoría', 'Qué contiene', 'Registros', 'Datos al'];
encabezar(portada, 3);
portada.columns = [{ width: 40 }, { width: 24 }, { width: 74 }, { width: 11 }, { width: 13 }];

function alIndice(hoja, titulo, categoria, descripcion, n, fecha) {
  const r = portada.addRow([titulo, categoria, descripcion, n, fecha || '']);
  vestir(r);
  enlazar(r.getCell(1), `#'${hoja.name}'!A1`, titulo);
}

for (const t of temas) {
  const hoja = libro.addWorksheet(nombreHoja(t.titulo), { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
  // La clave va primero para que quede fija al desplazarse.
  const columnas = Object.entries(t.campos).sort(([a], [b]) => Number(b === t.clave) - Number(a === t.clave));
  const hayNovedades = t.filas.some((f) => f.fecha_detectado || f.fecha_actualizado);
  hoja.columns = [
    ...columnas.map(([k, c]) => ({ header: c.etiqueta, key: k, width: k === t.clave ? 42 : c.tipo === 'texto' ? 46 : c.tipo === 'urls' ? 44 : c.tipo === 'url' || c.tipo === 'enlace' ? 36 : 17 })),
    ...(hayNovedades ? [{ header: 'Novedad', key: '__novedad', width: 24 }] : []),
  ];
  encabezar(hoja);
  for (const f of t.filas) {
    const fila = hoja.addRow({});
    columnas.forEach(([k, c], j) => {
      const celda = fila.getCell(j + 1);
      const v = f[k];
      if (v == null || v === '') return;
      if (['url', 'urls', 'enlace'].includes(c.tipo)) {
        const urls = urlsDe(v);
        if (urls.length === 1) enlazar(celda, urls[0]);
        else celda.value = urls.join('\n');
      } else if (c.tipo === 'numero' && Number.isFinite(Number(v))) celda.value = Number(v);
      else celda.value = String(v); // las fechas quedan como texto AAAA-MM-DD, igual que en el JSON
      if (esImporta(c)) celda.fill = IMPORTA;
    });
    if (hayNovedades) {
      const notas = [];
      if (f.fecha_detectado) notas.push(`Nuevo el ${f.fecha_detectado}`);
      if (f.fecha_actualizado) notas.push(`Actualizado el ${f.fecha_actualizado}`);
      fila.getCell(columnas.length + 1).value = notas.join('; ') || null;
    }
    vestir(fila);
    // Los enlaces en una sola línea: si no, las filas quedan altísimas. Uno por uno están en la hoja «Fuentes».
    columnas.forEach(([, c], j) => {
      if (['url', 'urls', 'enlace'].includes(c.tipo)) fila.getCell(j + 1).alignment = { vertical: 'top', wrapText: false };
    });
  }
  hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: hoja.columns.length } };
  alIndice(hoja, t.titulo, t.categoria, t.descripcion, t.filas.length, t.actualizado);
}

// ---------------------------------------------------------------- directorio
{
  const hoja = libro.addWorksheet('Directorio', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
  hoja.columns = [
    { header: 'Nombre', width: 34 },
    { header: 'Qué es', width: 13 },
    { header: 'Tipo o área', width: 26 },
    { header: 'País', width: 16 },
    { header: 'Empresa dueña', width: 22 },
    { header: 'Registros confirmados', width: 14 },
    { header: 'Filtraciones', width: 14 },
    { header: 'Temas', width: 56 },
  ];
  encabezar(hoja);
  const lista = entidades.map((e) => ({ e, rs: indice.registros.get(e.id) })).filter((x) => x.rs.length).sort((a, b) => b.rs.length - a.rs.length || a.e.nombre.localeCompare(b.e.nombre, 'es'));
  for (const { e, rs } of lista) {
    const dudosos = rs.filter((r) => r.t.sinConfirmar).length;
    vestir(hoja.addRow([e.nombre, e.clase === 'modelo' ? 'Modelo' : 'Empresa', e.tipo, e.pais || '', e.dueno ? indice.porId.get(e.dueno).nombre : '', rs.length - dudosos, dudosos, [...new Set(rs.map((r) => r.t.titulo))].join(', ')]));
  }
  hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 8 } };
  alIndice(hoja, 'Directorio', 'Apoyo', 'Todas las empresas y modelos que aparecen en las noticias.', lista.length);
}

// ---------------------------------------------------------------- fuentes
{
  const hoja = libro.addWorksheet('Fuentes', { views: [{ state: 'frozen', xSplit: 1, ySplit: 1 }] });
  hoja.columns = [
    { header: 'Sitio', width: 34 },
    { header: 'Tipo de fuente', width: 22 },
    { header: 'De qué habla', width: 52 },
    { header: 'Enlace', width: 60 },
    { header: 'Qué respalda', width: 80 },
  ];
  encabezar(hoja);
  let n = 0;
  for (const s of biblioteca(temas, fichas, catalogo)) {
    for (const l of s.enlaces) {
      const usos = [...l.usos.map((r) => `${nombreFila(r.t, r.f)} (${r.t.titulo})`), ...l.fichas.map((id) => `Ficha de ${indice.porId.get(id)?.nombre || id}`)];
      const fila = hoja.addRow([s.nombre, catalogo.tipos[s.tipo].nombre, tituloDeUrl(l.url), '', usos.join('\n')]);
      enlazar(fila.getCell(4), l.url);
      vestir(fila);
      n++;
    }
  }
  hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 5 } };
  alIndice(hoja, 'Fuentes', 'Apoyo', 'Cada enlace, qué tipo de fuente es y qué registros respalda.', n);
}

fs.mkdirSync(SALIDA, { recursive: true });
await libro.xlsx.writeFile(destino);
console.log(`Listo: dist/IA_al_dia.xlsx (${temas.length} temas, directorio y fuentes).`);
