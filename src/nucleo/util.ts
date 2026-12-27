// Utilidades sin estado: texto, números, fechas, enlaces y CSV. Las usan la página, los scripts y las pruebas.
import type { Valor } from './tipos.ts';

const pad = (n: number) => String(n).padStart(2, '0');
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const nf = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
/** Bajo uno, dos decimales pueden borrar el dato (US$ 0,0248 por millón): se dejan tres cifras. */
const nfChico = new Intl.NumberFormat('es-CL', { maximumSignificantDigits: 3 });

/** Precios: con centavos se escriben al menos dos decimales («0,30»); los muy chicos, hasta cuatro («0,0248»). */
const nfPrecio = new Intl.NumberFormat('es-CL', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

/** Quita tildes y diéresis, pero conserva mayúsculas. */
export const sinTildes = (s: unknown): string =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

/** Texto sin tildes, en minúsculas y con espacios simples: para comparar y buscar. */
export const norm = (s: unknown): string => sinTildes(s).toLowerCase().replace(/\s+/g, ' ').trim();

/** «Vacío»: nada, texto en blanco o el guion largo que usa la investigación para «sin dato». */
export const vacio = (v: unknown): boolean => v == null || (typeof v === 'string' && ['', '—', '-'].includes(v.trim()));

export const fmtNum = (n: unknown): string => (n == null || Number.isNaN(Number(n)) ? '—' : (Math.abs(Number(n)) < 1 ? nfChico : nf).format(Number(n)));

export const fmtPrecio = (n: unknown): string => (typeof n === 'number' && !Number.isInteger(n) ? nfPrecio.format(n) : fmtNum(n));

/** Siempre con los mismos decimales, para comparar una columna: «0,190» bajo «0,187». */
export const fmtFijo = (n: number, dec: number): string => n.toLocaleString('es-CL', { minimumFractionDigits: dec, maximumFractionDigits: dec });

export const esFechaIso = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v);

/** Fecha utilizable: las de 2090 en adelante son marcadores de «sin fecha». */
export const fechaValida = (v: unknown): v is string => esFechaIso(v) && Number(v.slice(0, 4)) < 2090;

const partes = (iso: string) => iso.slice(0, 10).split('-').map(Number) as [number, number, number];

/** «22 dic 2026», con espacios que no se cortan: una fecha no queda partida entre dos líneas. */
export function fmtFecha(iso: unknown): string {
  if (!fechaValida(iso)) return '—';
  const [a, m, d] = partes(iso);
  return `${d}\u00a0${MESES[m - 1]}\u00a0${a}`;
}

/** «22 dic», para una lista donde el año ya se sabe. */
export const fmtDia = (iso: unknown): string => fmtFecha(iso).replace(/\s\d{4}$/, '');

/** «22 de diciembre de 2026» */
export function fmtFechaLarga(iso: unknown): string {
  if (!fechaValida(iso)) return '—';
  const [a, m, d] = partes(iso);
  return `${d} de ${MESES_LARGOS[m - 1]} de ${a}`;
}

export const hoyIso = (fecha = new Date()): string => `${fecha.getFullYear()}-${pad(fecha.getMonth() + 1)}-${pad(fecha.getDate())}`;

export const diasEntre = (a: string, b: string): number => Math.round((Date.parse(b.slice(0, 10)) - Date.parse(a.slice(0, 10))) / 86_400_000);

/** La fecha que está n días después (o antes, si n es negativo). */
export const sumarDias = (iso: string, n: number): string => new Date(Date.parse(iso.slice(0, 10)) + n * 86_400_000).toISOString().slice(0, 10);

/** Distancia a una fecha en palabras: «mañana», «en 35 días», «en 5 meses», «hace 3 días». */
export function relativo(iso: string, hoy = hoyIso()): string {
  const d = diasEntre(hoy, iso);
  if (d === 0) return 'hoy';
  if (d === 1) return 'mañana';
  if (d === -1) return 'ayer';
  const n = Math.abs(d);
  let texto: string;
  if (n < 60) texto = `${n} días`;
  else if (n < 700) texto = `${Math.round(n / 30.44)} meses`;
  else {
    const a = Math.round(n / 365.25);
    texto = `${a} años`;
  }
  return d > 0 ? `en ${texto}` : `hace ${texto}`;
}

/** Todos los enlaces http(s) de un valor (una URL o varias separadas por «|»). */
export const urlsDe = (v: unknown): string[] => String(v ?? '').match(/https?:\/\/[^\s|<>"]+/g) || [];

export function dominio(u: string): string {
  try {
    return new URL(u).hostname.toLowerCase().replace(/^www\d?\./, '');
  } catch {
    return String(u);
  }
}

// Los nombres de columna suelen venir sin tildes: aquí se les devuelve la suya.
const CON_TILDE: Record<string, string> = { pais: 'país', anio: 'año', area: 'área', categoria: 'categoría', descripcion: 'descripción', configuracion: 'configuración', version: 'versión', parametros: 'parámetros', numero: 'número', metodo: 'método', institucion: 'institución', revision: 'revisión', compania: 'compañía', situacion: 'situación' };

export function humanizar(clave: string): string {
  const s = String(clave)
    .replace(/[_-]+/g, ' ')
    .trim()
    .split(' ')
    .map((p) => CON_TILDE[p.toLowerCase()] || p)
    .join(' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const recortar = (s: unknown, n: number): string => {
  const t = String(s ?? '');
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

export const slug = (s: unknown): string =>
  norm(s)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 70)
    .replace(/-$/, '') || 'dato';

export const plural = (n: number, uno: string, varios: string): string => `${fmtNum(n)} ${n === 1 ? uno : varios}`;

/** «a, b y c» */
export function enLista(xs: string[]): string {
  if (xs.length < 2) return xs[0] || '';
  const ultimo = xs[xs.length - 1]!;
  return `${xs.slice(0, -1).join(', ')} ${/^h?i(?!e)/i.test(sinTildes(ultimo)) ? 'e' : 'y'} ${ultimo}`;
}

/** CSV para Excel en español: separador «;», CRLF y BOM para que respete las tildes. */
export function aCsv(columnas: { clave: string; etiqueta: string }[], filas: Record<string, unknown>[]): string {
  const celda = (v: unknown) => {
    let t = v == null ? '' : String(v).replace(/\u00a0/g, ' ');
    // Una celda que parte con = + - @ podría ejecutarse como fórmula: se deja como texto (salvo los teléfonos y números).
    if (/^[=@]/.test(t) || /^[+-](?![\d\s(])/.test(t)) t = `'${t}`;
    return /[";\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const lineas = [columnas.map((c) => celda(c.etiqueta)).join(';')];
  for (const f of filas) lineas.push(columnas.map((c) => celda(f[c.clave])).join(';'));
  return `\uFEFF${lineas.join('\r\n')}`;
}

export const comoTexto = (v: Valor | object): string => (v == null || typeof v === 'object' ? '' : String(v));
