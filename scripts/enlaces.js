// Revisa que todos los enlaces de la página abran. Necesita internet y demora unos minutos.
//   npm run enlaces
// Algunos sitios bloquean a los programas aunque la página exista (códigos 401, 403, 429): esos se listan aparte,
// para abrirlos a mano. El resultado queda en dist/enlaces.csv.
import fs from 'node:fs';
import path from 'node:path';
import { biblioteca } from '../src/nucleo/fuentes.ts';
import { nombreFila, propias } from '../src/nucleo/tema.ts';
import { aCsv, urlsDe } from '../src/nucleo/util.ts';
import { crearComprobador } from './comun/enlaces.js';
import { leerTodo, SALIDA } from './leer-datos.js';

const { temas, fichas, catalogo, rankings } = leerTodo();
const lista = new Map();
const sumar = (url, uso) => lista.set(url, [...(lista.get(url) || []), uso]);
for (const s of biblioteca(temas, fichas, catalogo)) for (const l of s.enlaces) for (const u of [...l.usos.map((r) => nombreFila(r.t, r.f)), ...l.fichas.map((id) => `Ficha de ${id}`)]) sumar(l.url, u);
for (const t of temas) for (const k of Object.keys(t.campos)) if (t.campos[k].tipo === 'enlace') for (const f of propias(t)) for (const u of urlsDe(f[k])) sumar(u, `${nombreFila(t, f)} (${t.campos[k].etiqueta})`);
for (const r of rankings) sumar(r.url, `Ranking ${r.id}`);

const comprobar = crearComprobador(fetch);
const urls = [...lista.keys()];
const filas = [];
let hechos = 0;
async function obrero() {
  while (urls.length) {
    const url = urls.shift();
    const r = await comprobar(url);
    filas.push({ estado: r.estado, codigo: r.codigo || '', motivo: r.motivo || '', enlace: url, uso: [...new Set(lista.get(url))].join('; ') });
    if (++hechos % 25 === 0) console.log(`  ${hechos} de ${lista.size}`);
  }
}
await Promise.all(Array.from({ length: 6 }, obrero));

const de = (e) => filas.filter((f) => f.estado === e);
fs.mkdirSync(SALIDA, { recursive: true });
fs.writeFileSync(path.join(SALIDA, 'enlaces.csv'), aCsv(['estado', 'codigo', 'motivo', 'enlace', 'uso'].map((k) => ({ clave: k, etiqueta: k })), filas.sort((a, b) => b.estado.localeCompare(a.estado) || a.enlace.localeCompare(b.enlace))));
for (const f of de('falla')) console.error(`✗ ${f.enlace} (${f.motivo})\n    lo usa: ${f.uso}`);
for (const f of de('bloquea')) console.warn(`  a mano: ${f.enlace} (${f.motivo})`);
console.log(`\n${de('abre').length} abren, ${de('bloquea').length} bloquean programas (ábrelos a mano) y ${de('falla').length} fallan. Detalle en dist/enlaces.csv.`);
if (de('falla').length) process.exitCode = 1;
