// Lee los datos de data/ con el mismo núcleo que usa la página. Lo comparten los scripts de Excel, CSV y revisión.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarTemas } from '../src/nucleo/cargar.ts';
import { crearIndice } from '../src/nucleo/entidades.ts';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATOS = path.join(RAIZ, 'data');
export const SALIDA = path.join(RAIZ, 'dist');

export const leerJson = (...ruta) => JSON.parse(fs.readFileSync(path.join(DATOS, ...ruta), 'utf8'));

/** Archivos de temas. Los que empiezan con «_» son borradores y se ignoran. */
export const archivosTemas = () => fs.readdirSync(path.join(DATOS, 'topics')).filter((f) => f.endsWith('.json') && !f.startsWith('_'));

export function leerTodo() {
  const { temas, avisos } = cargarTemas(Object.fromEntries(archivosTemas().map((f) => [f, leerJson('topics', f)])));
  const { entidades } = leerJson('entidades.json');
  const { fichas } = leerJson('fichas.json');
  const catalogo = leerJson('fuentes.json');
  const { rankings } = leerJson('rankings.json');
  return { temas, avisos, entidades, fichas, catalogo, rankings, indice: crearIndice(entidades, temas) };
}
