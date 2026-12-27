// Datos reales del proyecto, leídos una vez para las pruebas.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CatalogoFuentes, DefRanking, Entidad, FichaEmpresa } from '../src/nucleo/tipos.ts';
import { cargarTemas } from '../src/nucleo/cargar.ts';
import { crearIndice } from '../src/nucleo/entidades.ts';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const json = (p: string) => JSON.parse(fs.readFileSync(path.join(RAIZ, p), 'utf8'));

export const { temas, avisos } = cargarTemas(
  Object.fromEntries(
    fs
      .readdirSync(path.join(RAIZ, 'topics'))
      .filter((f) => f.endsWith('.json'))
      .map((f) => [f, json(`topics/${f}`)]),
  ),
);
export const entidades = json('entidades.json').entidades as Entidad[];
export const fichas = json('fichas.json').fichas as Record<string, FichaEmpresa>;
export const catalogo = json('fuentes.json') as CatalogoFuentes;
export const rankings = json('rankings.json').rankings as DefRanking[];
export const indice = crearIndice(entidades, temas);
