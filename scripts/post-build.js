// Después de `vite build`: deja el resultado como dist/IA_al_dia.html, le pone un candado
// para que no pueda pedir nada a internet y revisa que no dependa de ningún archivo externo.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { SALIDA } from './leer-datos.js';

const origen = path.join(SALIDA, 'index.html');
const destino = path.join(SALIDA, 'IA_al_dia.html');

if (!fs.existsSync(origen)) {
  console.error('No encontré dist/index.html: ¿falló `vite build`?');
  process.exit(1);
}
let html = fs.readFileSync(origen, 'utf8');

const externos = [
  ...html.matchAll(/<script[^>]+src=["'](?!data:)([^"']+)/g),
  ...html.matchAll(/<link[^>]+href=["'](?!data:)([^"']+)/g),
  ...html.matchAll(/@import\s+(?:url\()?["']?([^"')\s]+)/g),
  ...html.matchAll(/url\(["']?(https?:[^"')]+)/g),
].map((m) => m[1]);
if (externos.length) {
  console.error(`El HTML todavía depende de archivos externos: ${[...new Set(externos)].join(', ')}`);
  process.exit(1);
}

// Candado (Content-Security-Policy): solo corren los programas que vienen en este archivo, identificados por su
// huella, y la página no puede cargar ni enviar nada afuera. Los enlaces a las fuentes se siguen abriendo.
const huellas = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${crypto.createHash('sha256').update(m[1], 'utf8').digest('base64')}'`);
const candado = ["default-src 'none'", `script-src ${huellas.join(' ')}`, "style-src 'unsafe-inline'", 'img-src data:', 'font-src data:', "base-uri 'none'", "form-action 'none'"].join('; ');
html = html.replace(/<meta charset="utf-8"\s*\/?>/i, (m) => `${m}\n    <meta http-equiv="Content-Security-Policy" content="${candado}" />`);
if (!html.includes('Content-Security-Policy')) {
  console.error('No pude poner el candado de seguridad: falta <meta charset="utf-8"> en src/index.html.');
  process.exit(1);
}

fs.writeFileSync(destino, html);
fs.rmSync(origen);
fs.rmSync(path.join(SALIDA, 'assets'), { recursive: true, force: true });
console.log(`Listo: dist/IA_al_dia.html (${Math.round(Buffer.byteLength(html) / 1024)} KB). Se abre con doble clic, sin internet.`);
