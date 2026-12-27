// Exporta los temas a CSV, con las mismas columnas y encabezados que su hoja de Excel.
// Separador «;» y UTF-8 con BOM: se abre bien con doble clic en Excel en español.
//   npm run csv                                          todos los temas
//   npm run csv -- modelos leyes                         solo esos
// Salida: dist/csv/<id>.csv
import fs from 'node:fs';
import path from 'node:path';
import { aCsv, urlsDe } from '../src/nucleo/util.ts';
import { leerTodo, SALIDA } from './leer-datos.js';

const { temas } = leerTodo();
const pedidos = process.argv.slice(2);
const desconocidos = pedidos.filter((id) => !temas.some((t) => t.id === id));
if (desconocidos.length) {
  console.error(`No existe el tema: ${desconocidos.join(', ')}. Disponibles: ${temas.map((t) => t.id).join(', ')}`);
  process.exit(1);
}

const carpeta = path.join(SALIDA, 'csv');
fs.mkdirSync(carpeta, { recursive: true });
for (const t of pedidos.length ? temas.filter((x) => pedidos.includes(x.id)) : temas) {
  const columnas = Object.entries(t.campos).map(([clave, c]) => ({ clave, etiqueta: c.etiqueta }));
  const filas = t.filas.map((f) =>
    Object.fromEntries(
      columnas.map(({ clave }) => {
        const v = f[clave];
        if (v == null || v === '') return [clave, ''];
        const tipo = t.campos[clave].tipo;
        return [clave, tipo === 'url' || tipo === 'urls' ? urlsDe(v).join(' | ') : String(v)];
      }),
    ),
  );
  fs.writeFileSync(path.join(carpeta, `${t.id}.csv`), aCsv(columnas, filas), 'utf8');
  console.log(`✓ dist/csv/${t.id}.csv (${filas.length} filas, ${columnas.length} columnas)`);
}
