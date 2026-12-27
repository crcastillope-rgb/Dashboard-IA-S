// Franja de arriba: filtros que valen para todos los temas, buscador y ajustes de la vista.
import type { DimensionGlobal, Tema } from '../nucleo/tipos.ts';
import { hayGlobales, opcionesGlobales, opcionesTema } from '../nucleo/filtros.ts';
import { GLOBALES, NOMBRE_GLOBAL } from '../nucleo/tema.ts';
import { fmtFecha, norm } from '../nucleo/util.ts';
import { confirmados, fechaDatos, sinConfirmar } from '../datos.ts';
import type { Apariencia } from '../estado.ts';
import { apariencia, buscador, enlace, filtros, menu, ponerFiltros, presentando, quitarFiltros, ruta, temaActual } from '../estado.ts';
import type { GrupoOpciones } from './Filtro.tsx';
import { Filtro } from './Filtro.tsx';
import { Icono } from './Icono.tsx';
import { imprimir } from '../imprimir.ts';

const USAN_FILTROS = new Set(['inicio', 'tema', 'novedades']);
export const esMac = /mac|iphone|ipad/i.test(navigator.platform || navigator.userAgent);

/** Opciones de todos los temas. Las filtraciones no suman: solo agregan lo que no está en ningún otro lado. */
function opcionesDe(dim: DimensionGlobal) {
  const base = opcionesGlobales(confirmados, dim, fechaDatos);
  if (dim === 'fecha') return base;
  const ya = new Set(base.map((o) => norm(o.valor)));
  return [...base, ...opcionesGlobales(sinConfirmar, dim, fechaDatos).filter((o) => !ya.has(norm(o.valor)))];
}

/** Opciones de un filtro global: primero las que sirven en el tema que se está mirando. */
function gruposDe(dim: DimensionGlobal, t: Tema | null): GrupoOpciones[] {
  const todas = opcionesDe(dim);
  const f = t?.filtros.find((x) => x.global === dim);
  if (!t || !f) return [{ opciones: todas }];
  const aqui = opcionesTema(t, filtros.value, f.campo, fechaDatos);
  const ya = new Set(aqui.map((o) => norm(o.valor)));
  const otras = todas.filter((o) => !ya.has(norm(o.valor)));
  return dim === 'fecha' ? [{ opciones: aqui }] : [{ titulo: 'En este tema', opciones: aqui }, { titulo: 'En otros temas', opciones: otras }];
}

function notaDe(dim: DimensionGlobal, t: Tema | null): string | null {
  if (!USAN_FILTROS.has(ruta.value.vista)) return 'Esta página no usa los filtros. Se aplican en Inicio, Novedades y en los temas.';
  if (t && !t.filtros.some((f) => f.global === dim)) return `Este tema no tiene la columna «${NOMBRE_GLOBAL[dim]}»: el filtro no cambia lo que ves aquí.`;
  if (dim === 'fecha') return `Se cuenta desde la fecha de los datos: ${fmtFecha(fechaDatos)}.`;
  return null;
}
/** ¿El filtro no cambia nada en esta página? */
const sinEfecto = (dim: DimensionGlobal, t: Tema | null): boolean => !USAN_FILTROS.has(ruta.value.vista) || (!!t && !t.filtros.some((f) => f.global === dim));

const SIGUIENTE: Record<Apariencia, Apariencia> = { auto: 'light', light: 'dark', dark: 'auto' };
const NOMBRE_APARIENCIA: Record<Apariencia, string> = { auto: 'automática', light: 'clara', dark: 'oscura' };

/** Los cuatro filtros que valen para todos los temas. */
export function Globales() {
  const t = temaActual.value;
  const e = filtros.value;
  return (
    <div class="globales" role="group" aria-label="Filtros para todos los temas">
      {GLOBALES.map((d) => (
        <Filtro key={d} etiqueta={NOMBRE_GLOBAL[d]} elegidos={e.globales[d]} grupos={() => gruposDe(d, t)} nota={notaDe(d, t)} sinEfecto={sinEfecto(d, t)} unico={d === 'fecha'} onCambio={(lista) => ponerFiltros({ ...e, globales: { ...e.globales, [d]: lista } })} />
      ))}
      {hayGlobales(e) && (
        <button type="button" class="boton-texto chica" onClick={() => quitarFiltros(null)}>
          Quitar filtros
        </button>
      )}
    </div>
  );
}

export function Cabecera({ idMenu, movil }: { idMenu: string; movil: boolean }) {
  const a = apariencia.value;
  return (
    <header class="cabecera">
      <a class="marca" href={enlace({ vista: 'inicio' })} title="Ir al inicio">
        <svg class="castillete" viewBox="0 0 40 60" width="40" height="60" aria-hidden="true">
          <path d="M20 24V60" class="cable-marca" />
          <path d="M10 14h20v20H10z" />
          <path d="M15 14V9M20 14V9M25 14V9M10 19H5M10 24H5M10 29H5M30 19h5M30 24h5M30 29h5M15 34v5M25 34v5" class="fina" />
          <circle cx="20" cy="24" r="4" />
        </svg>
        <span>
          <strong>IA al día</strong>
          <span class="marca-sub">Modelos, código y chips</span>
        </span>
      </a>
      {movil && (
        <button type="button" class="boton-icono menu-boton" aria-label={menu.value ? 'Cerrar el menú' : 'Abrir el menú'} aria-expanded={menu.value} aria-controls={idMenu} onClick={() => (menu.value = !menu.value)}>
          <Icono n={menu.value ? 'cerrar' : 'menu'} t={22} />
        </button>
      )}
      {!movil && <Globales />}
      <button type="button" class="abrir-buscador" onClick={() => (buscador.value = true)} aria-keyshortcuts={esMac ? 'Meta+K' : 'Control+K'}>
        <Icono n="buscar" t={18} />
        <span class="ab-texto">Buscar empresa, modelo o noticia</span>
        <kbd aria-hidden="true">{esMac ? '⌘ K' : 'Ctrl K'}</kbd>
      </button>
      <div class="herramientas">
        <button type="button" class="boton-icono con-texto" title="Modo presentación: letra grande y sin menús (tecla P)" aria-pressed={presentando.value} onClick={() => (presentando.value = !presentando.value)}>
          <Icono n="presentar" />
          <span class="bi-texto">Presentar</span>
        </button>
        <button type="button" class="boton-icono solo-archivo" aria-label="Imprimir o guardar como PDF" title="Imprimir o guardar como PDF" onClick={imprimir}>
          <Icono n="imprimir" />
        </button>
        <button type="button" class="boton-icono" aria-label={`Apariencia ${NOMBRE_APARIENCIA[a]}. Cambiar a ${NOMBRE_APARIENCIA[SIGUIENTE[a]]}`} title={`Apariencia ${NOMBRE_APARIENCIA[a]}`} onClick={() => (apariencia.value = SIGUIENTE[a])}>
          <Icono n={a === 'auto' ? 'auto' : a === 'light' ? 'sol' : 'luna'} />
        </button>
      </div>
    </header>
  );
}
