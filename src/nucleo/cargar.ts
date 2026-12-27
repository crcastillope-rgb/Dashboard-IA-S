// Carga todos los data/topics/*.json. Primero los que traen sus propios datos y después los que muestran
// registros de otros temas:
//   "deriva": { "de": "modelos", "donde": { "descarga": { "existe": true } } }   copia las filas que cumplen (Modelos abiertos)
//   "recoge": { "campo": "fecha_futura", "tipo": { "leyes": "Ley o juicio" } }   junta las fechas de todos (Lo que viene)
import type { Campo, DefKpi, Fila, Registro, Tema, Valor } from './tipos.ts';
import { filtrarDonde } from './kpis.ts';
import { anotarOrigen, esObjeto, nombreFila, normalizarTema, ponerAlDia } from './tema.ts';
import { fechaValida } from './util.ts';

type Crudo = Record<string, unknown>;

/**
 * Lee los módulos JSON que entrega import.meta.glob (o los que lee un script).
 * Con «hoy», lo que tenía fecha y ya pasó cambia de estado; sin él, los datos quedan tal como están escritos.
 */
export function cargarTemas(modulos: Record<string, unknown>, hoy?: string): { temas: Tema[]; avisos: string[] } {
  const temas: Tema[] = [];
  const avisos: string[] = [];
  const agregar = (t: Tema, archivo: string) => {
    if (temas.some((x) => x.id === t.id)) avisos.push(`El id «${t.id}» se repite (${archivo}.json); se usa el primero.`);
    else temas.push(t);
  };
  const pendientes: { archivo: string; crudo: Crudo }[] = [];
  for (const [ruta, crudo] of Object.entries(modulos)) {
    const archivo = ruta.split('/').pop()!.replace(/\.json$/i, '');
    if (archivo.startsWith('_')) continue; // los archivos que empiezan con «_» se ignoran
    if (esObjeto(crudo) && (esObjeto(crudo.deriva) || esObjeto(crudo.recoge))) {
      pendientes.push({ archivo, crudo });
      continue;
    }
    try {
      const t = normalizarTema(crudo, archivo, avisos);
      if (hoy) ponerAlDia(t, hoy);
      agregar(t, archivo);
    } catch (e) {
      avisos.push(`${archivo}.json no se pudo leer: ${(e as Error).message}`);
    }
  }
  const conDatos = [...temas];
  for (const { archivo, crudo } of pendientes) {
    try {
      const t = esObjeto(crudo.deriva) ? derivar(crudo, archivo, conDatos, avisos) : recoger(crudo, archivo, conDatos, avisos);
      if (t) agregar(t, archivo);
    } catch (e) {
      avisos.push(`${archivo}.json no se pudo leer: ${(e as Error).message}`);
    }
  }
  temas.sort((a, b) => a.orden - b.orden || a.titulo.localeCompare(b.titulo, 'es'));
  return { temas, avisos };
}

/** Tema sin datos propios: las filas de otro que cumplen una condición, con otras columnas a la vista. */
function derivar(crudo: Crudo, archivo: string, temas: Tema[], avisos: string[]): Tema | null {
  const d = crudo.deriva as { de?: string; donde?: DefKpi['donde'] };
  const o = temas.find((t) => t.id === d.de);
  if (!o) return null; // sin el tema de origen no hay nada que mostrar
  const filas = filtrarDonde(o, o.filas, d.donde);
  const propios = (esObjeto(crudo.campos) ? crudo.campos : {}) as Record<string, Partial<Campo>>;
  const campos: Record<string, Partial<Campo>> = { ...o.campos };
  for (const [k, c] of Object.entries(propios)) campos[k] = { ...campos[k], ...c };
  const t = normalizarTema({ ...crudo, campos, datos: filas.map(sinPosicion) }, archivo, avisos);
  t.prestado = 'todo';
  t.actualizado = o.actualizado;
  t.filas.forEach((f, i) => anotarOrigen(f, { t: o, f: filas[i]! }));
  return t;
}

/** Tema que suma a sus registros las fechas de los demás. Lo que no está confirmado no entra. */
function recoger(crudo: Crudo, archivo: string, temas: Tema[], avisos: string[]): Tema {
  const { campo = 'fecha_futura', tipo = {} } = crudo.recoge as { campo?: string; tipo?: Record<string, string> };
  const pares: { fila: Record<string, Valor>; de: Registro | null }[] = ((Array.isArray(crudo.datos) ? crudo.datos : []) as Record<string, Valor>[]).map((fila) => ({ fila, de: null }));
  for (const t of temas) {
    if (t.sinConfirmar || !t.campos[campo]) continue;
    for (const f of t.filas) {
      if (!fechaValida(f[campo])) continue;
      const toma = (k: string) => (f[k] ?? null) as Valor;
      pares.push({
        de: { t, f },
        fila: {
          titular: (f.hito as Valor) || nombreFila(t, f),
          [campo]: f[campo] as Valor,
          tipo: tipo[t.id] || tipo['*'] || t.titulo,
          empresa: toma('empresa'),
          area: toma('area'),
          certeza: toma('certeza'),
          que_paso: (f.que_viene as Valor) || toma('que_paso'),
          por_que_importa: toma('por_que_importa'),
          fuente: toma('fuente'),
          mas_fuentes: toma('mas_fuentes'),
          revisado: toma('revisado'),
        },
      });
    }
  }
  pares.sort((a, b) => String(a.fila[campo]).localeCompare(String(b.fila[campo])));
  const t = normalizarTema({ ...crudo, datos: pares.map((p) => p.fila) }, archivo, avisos);
  t.prestado = 'parte';
  t.filas.forEach((f, i) => {
    const de = pares[i]!.de;
    if (de) anotarOrigen(f, de);
  });
  return t;
}

const sinPosicion = ({ __i, ...f }: Fila): Record<string, unknown> => f;
