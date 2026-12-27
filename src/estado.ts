// Estado de la aplicación. La dirección de la página es la única verdad para lo que se está viendo
// (vista, registro abierto y filtros): los enlaces la cambian y de ahí se lee todo lo demás.
import { batch, computed, effect, signal } from '@preact/signals';
import type { Entidad, Fila, Filtros, Registro, Tema } from './nucleo/tipos.ts';
import type { Ruta } from './nucleo/ruta.ts';
import { escribirRuta, leerRuta, rutaInicial } from './nucleo/ruta.ts';
import { filtrar, filtrosVacios } from './nucleo/filtros.ts';
import { claveRegistro } from './nucleo/buscar.ts';
import { hoyIso } from './nucleo/util.ts';
import { fechaDatos, indice, temaDe } from './datos.ts';

/** El almacenamiento del navegador puede fallar (modo privado, archivo local): nunca rompe la página. */
export const memoria = {
  leer<T>(clave: string, porDefecto: T): T {
    try {
      const v = localStorage.getItem(`ia:${clave}`);
      return v == null ? porDefecto : (JSON.parse(v) as T);
    } catch {
      return porDefecto;
    }
  },
  escribir(clave: string, valor: unknown): boolean {
    try {
      localStorage.setItem(`ia:${clave}`, JSON.stringify(valor));
      return true;
    } catch {
      return false;
    }
  },
};

export const hoy = hoyIso();
export const ruta = signal<Ruta>(rutaInicial());
export const filtros = signal<Filtros>(filtrosVacios());
export const buscador = signal(false);
export const menu = signal(false);
export const presentando = signal(false);

export type Apariencia = 'auto' | 'light' | 'dark';
export const apariencia = signal<Apariencia>(memoria.leer('apariencia', 'auto'));

const claseDe = (id: string) => indice.porId.get(id)?.clase || 'empresa';
const existe = { tema: (id: string) => !!temaDe(id), entidad: (id: string) => indice.porId.has(id) };

/** Dirección de una vista, conservando los filtros globales. */
export const enlace = (destino: Partial<Ruta>): string => escribirRuta({ ...rutaInicial(), ...destino }, filtros.value, claseDe);
export const enlaceTema = (t: Tema): string => enlace({ vista: 'tema', id: t.id });
export const enlaceEntidad = (e: Entidad): string => enlace({ vista: 'entidad', id: e.id });
/** Abre un registro en el panel lateral, sin salir de la vista actual. */
export const enlaceRegistro = (r: Registro): string => escribirRuta({ ...ruta.value, ver: claveRegistro(r) }, filtros.value, claseDe);

export function ir(hash: string): void {
  const h = hash.startsWith('#') ? hash : `#${hash}`;
  if (location.hash !== h) location.hash = h;
}

// El panel lateral ocupa un solo paso del historial: «Atrás» lo cierra. Si dentro de él se salta de un
// registro a otro, el camino queda en «pila» para poder volver con su propio botón.
let abiertoAqui = false;
export const pila = signal<string[]>([]);

export function abrirRegistro(r: Registro): void {
  const clave = claveRegistro(r);
  const actual = ruta.value.ver;
  if (actual === clave) return;
  if (actual) {
    batch(() => {
      pila.value = [...pila.value, actual];
      reemplazar({ ...ruta.value, ver: clave });
    });
    return;
  }
  abiertoAqui = true;
  ir(enlaceRegistro(r));
}

export function volverRegistro(): void {
  const p = [...pila.value];
  const clave = p.pop();
  batch(() => {
    pila.value = p;
    if (clave) reemplazar({ ...ruta.value, ver: clave });
  });
}

export function cerrarRegistro(): void {
  pila.value = [];
  if (abiertoAqui && history.length > 1) {
    abiertoAqui = false;
    history.back();
  } else reemplazar({ ...ruta.value, ver: null });
}

function reemplazar(r: Ruta): void {
  const h = escribirRuta(r, filtros.value, claseDe);
  ruta.value = r;
  if (location.hash === h) return;
  try {
    history.replaceState(null, '', h);
  } catch {
    location.hash = h;
  }
}

/** Cambia los filtros sin llenar el historial del navegador. */
export function ponerFiltros(f: Filtros): void {
  batch(() => {
    filtros.value = f;
    reemplazar(ruta.value);
  });
}

export function quitarFiltros(t: Tema | null): void {
  const vacios = filtrosVacios();
  ponerFiltros(t ? { ...filtros.value, globales: vacios.globales, locales: { ...filtros.value.locales, [t.id]: {} }, busqueda: { ...filtros.value.busqueda, [t.id]: '' } } : { ...filtros.value, globales: vacios.globales });
}

/** Filas de un tema con los filtros actuales. Los períodos se cuentan desde la fecha de los datos. */
export const filasDe = (t: Tema, excepto: string | null = null): Fila[] => filtrar(t, filtros.value, { excepto, ref: fechaDatos });

export const temaActual = computed(() => (ruta.value.vista === 'tema' ? temaDe(ruta.value.id) : null));

/** Identifica la vista (sin el registro abierto ni los filtros). */
export const claveVista = (r: Ruta): string => `${r.vista}/${r.id || ''}`;

export function iniciarEstado(): void {
  // Al volver atrás se recupera la altura donde estaba la persona; al entrar por un enlace se parte de arriba.
  const alturas = new Map<string, number>();
  let atras = false;
  try {
    history.scrollRestoration = 'manual';
    (window as unknown as { navigation?: EventTarget }).navigation?.addEventListener('navigate', (e) => (atras = (e as Event & { navigationType?: string }).navigationType === 'traverse'));
  } catch {
    /* navegador sin esta función: siempre se parte de arriba */
  }
  const leer = () => {
    const l = leerRuta(location.hash, existe);
    const antes = claveVista(ruta.value);
    const ahora = claveVista(l.ruta);
    if (antes !== ahora) {
      alturas.set(antes, scrollY);
      const y = atras ? alturas.get(ahora) || 0 : 0;
      requestAnimationFrame(() => requestAnimationFrame(() => scrollTo(0, y)));
    }
    batch(() => {
      const id = l.ruta.vista === 'tema' ? l.ruta.id! : null;
      const f = filtros.value;
      filtros.value = {
        globales: l.globales,
        locales: id ? { ...f.locales, [id]: l.locales } : f.locales,
        busqueda: id ? { ...f.busqueda, [id]: l.busqueda } : f.busqueda,
      };
      if (!l.ruta.ver) {
        abiertoAqui = false;
        pila.value = [];
      }
      ruta.value = l.ruta;
      menu.value = false;
    });
  };
  leer();
  addEventListener('hashchange', leer);
  // Con «auto» al abrir no se toca nada: manda el sistema (o el sitio donde esté publicada la página).
  let primera = true;
  effect(() => {
    const a = apariencia.value;
    if (primera && a === 'auto') {
      primera = false;
      return;
    }
    primera = false;
    memoria.escribir('apariencia', a);
    if (a === 'auto') delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = a;
  });
  effect(() => {
    document.documentElement.toggleAttribute('data-presentar', presentando.value);
  });
}

// ---------------------------------------------------------------- avisos breves
export const aviso = signal<{ texto: string; tono: 'ok' | 'bad'; n: number } | null>(null);
let reloj: ReturnType<typeof setTimeout> | undefined;
export function avisar(texto: string, tono: 'ok' | 'bad' = 'ok'): void {
  aviso.value = { texto, tono, n: (aviso.value?.n || 0) + 1 };
  clearTimeout(reloj);
  reloj = setTimeout(() => (aviso.value = null), 3200);
}

/** Copia texto; si el navegador no deja (pasa con archivos locales), usa el método antiguo. */
export async function copiar(texto: string, mensaje: string): Promise<void> {
  let ok = false;
  try {
    await navigator.clipboard.writeText(texto);
    ok = true;
  } catch {
    const a = document.createElement('textarea');
    a.value = texto;
    a.style.cssText = 'position:fixed;opacity:0';
    (document.querySelector('dialog[open]') || document.body).append(a);
    a.select();
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    a.remove();
  }
  avisar(ok ? mensaje : 'No se pudo copiar. Selecciona el texto y usa Ctrl + C.', ok ? 'ok' : 'bad');
}

export function descargar(nombre: string, contenido: string, tipo = 'text/csv;charset=utf-8'): void {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre;
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 1000);
}
