// Gráficos hechos con HTML: se leen con lector de pantalla, se imprimen bien y cada barra es un botón que filtra.
import { useState } from 'preact/hooks';
import type { Fila, Tema, Visual } from '../nucleo/tipos.ts';
import type { Grupo } from '../nucleo/filtros.ts';
import { agrupar, alternarFiltro, elegidos } from '../nucleo/filtros.ts';
import { SIN_DATO } from '../nucleo/tema.ts';
import { fmtNum, norm, plural } from '../nucleo/util.ts';
import { filasDe, filtros, ponerFiltros } from '../estado.ts';
import { NIVEL_FIABILIDAD } from '../nucleo/ficha.ts';
import { Fiabilidad } from '../componentes/basicos.tsx';
import { coloresDe } from './color.ts';

export interface PropsGrafico {
  t: Tema;
  v: Visual;
}

/** Filas para un gráfico de una columna: con todos los filtros menos el suyo, para ver también lo no elegido. */
const filasPara = (t: Tema, campo: string): Fila[] => filasDe(t, campo);

const alElegir = (t: Tema, campo: string, valor: string) => (e: MouseEvent) => ponerFiltros(alternarFiltro(filtros.value, t, campo, valor, { solo: !(e.ctrlKey || e.metaKey || e.shiftKey) }));

const unidadDe = (t: Tema, v: Visual): string => (v.medida?.startsWith('sum:') ? t.campos[v.medida.slice(4)]?.unidad || '' : '');

const cuenta = (g: Grupo, suma: boolean, unidad: string): string => (suma ? `${fmtNum(g.total)}${unidad ? ` ${unidad}` : ''}` : plural(g.n, 'registro', 'registros'));

/** «79 %». Lo que existe pero no llega a uno se dice «<1 %», nunca «0 %». */
const porcentaje = (n: number, total: number): string => (n > 0 && n / total < 0.01 ? '<1 %' : `${Math.round((n / total) * 100)} %`);

const SinDatos = () => <p class="tenue">Ningún registro pasa los filtros actuales.</p>;

/** Si hay muchas categorías con un solo registro, se muestran las que se repiten: el resto no dice nada en un gráfico. */
function topeUtil(t: Tema, filas: Fila[], campo: string, suma: boolean, max: number): number {
  if (suma) return max;
  const { grupos } = agrupar(t, filas, campo, 'count', Infinity);
  const repetidas = grupos.filter((g) => g.n > 1).length;
  return grupos.length > 8 && repetidas < grupos.length / 2 ? Math.min(max, Math.max(3, repetidas) + 1) : max;
}

export function Barras({ t, v }: PropsGrafico) {
  const campo = v.campo!;
  const suma = !!v.medida?.startsWith('sum:');
  const [todas, setTodas] = useState(false);
  const filas = filasPara(t, campo);
  const { grupos, otros } = agrupar(t, filas, campo, v.medida || 'count', todas ? Infinity : topeUtil(t, filas, campo, suma, v.max || 10));
  const visibles = suma ? grupos.filter((g) => g.total > 0) : grupos;
  if (!visibles.length) return <SinDatos />;
  const max = Math.max(...visibles.map((g) => g.total), 1);
  const activos = new Set(elegidos(filtros.value, t, campo).map(norm));
  // La fiabilidad de una filtración no lleva las figuras de los estados: tiene su propio medidor.
  const tonos = t.campos[campo]?.tonos;
  const unidad = unidadDe(t, v);
  // Lugar para el número al final de la barra, según el más largo.
  const num = Math.max(2.5, 1 + 0.5 * Math.max(...visibles.map((g) => fmtNum(g.total).length)));
  return (
    <>
      <ul class={`barras${activos.size ? ' con-seleccion' : ''}`} style={{ '--num': `${num}rem` }}>
        {visibles.map((g) => (
          <li key={g.valor}>
            <button type="button" class={`barra${tonos ? ` con-tono tono-${tonos[g.valor] || 'neutral'}` : ''}`} style={{ '--p': g.total / max }} aria-pressed={activos.has(norm(g.valor))} onClick={alElegir(t, campo, g.valor)} data-globo={`${g.valor}: ${cuenta(g, suma, unidad)}`}>
              {t.sinConfirmar && tonos ? (
                <Fiabilidad texto={g.valor} nivel={NIVEL_FIABILIDAD[g.valor] || 1} corta />
              ) : (
                <span class={`barra-et${tonos ? ` estado tono-${tonos[g.valor] || 'neutral'}` : ''}${g.valor === SIN_DATO ? ' tenue' : ''}`}>{g.valor}</span>
              )}
              <span class="barra-pista">
                <span class="barra-relleno" />
                <span class="barra-n">{fmtNum(g.total)}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {otros && (
        <button type="button" class="boton-texto chica no-imprimir" onClick={() => setTodas(true)}>
          Mostrar {otros.valor.replace('Otros ', '')} más
        </button>
      )}
    </>
  );
}

/** Columnas verticales: solo cuando son pocas y con nombres cortos. */
export function Columnas({ t, v }: PropsGrafico) {
  const campo = v.campo!;
  const suma = !!v.medida?.startsWith('sum:');
  const { grupos } = agrupar(t, filasPara(t, campo), campo, v.medida || 'count', v.max || 10);
  const visibles = suma ? grupos.filter((g) => g.total > 0) : grupos;
  if (!visibles.length) return <SinDatos />;
  const max = Math.max(...visibles.map((g) => g.total), 1);
  const activos = new Set(elegidos(filtros.value, t, campo).map(norm));
  const unidad = unidadDe(t, v);
  return (
    <ul class={`columnas${activos.size ? ' con-seleccion' : ''}`}>
      {visibles.map((g) => (
        <li key={g.valor}>
          <button type="button" class="columna" style={{ '--p': g.total / max }} aria-pressed={activos.has(norm(g.valor))} onClick={alElegir(t, campo, g.valor)} data-globo={`${g.valor}: ${cuenta(g, suma, unidad)}`}>
            <span class="columna-pista">
              <span class="columna-relleno" />
              <span class="columna-n">{fmtNum(g.total)}</span>
            </span>
            <span class="columna-et">{g.valor}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

interface PropsColumna {
  t: Tema;
  campo: string;
  lista: Grupo[];
  otros: Grupo | null;
  total: number;
  color: (v: string) => string;
  activos: Set<string>;
  tonos?: Record<string, string>;
  unidad: string;
  suma: boolean;
}

/** En un espacio angosto, las partes se apilan como los estratos de un sondaje: el alto de cada capa es su parte del total. */
function Columna({ t, campo, lista, otros, total, color, activos, tonos, unidad, suma }: PropsColumna) {
  return (
    <ul class={`estratos${activos.size ? ' con-seleccion' : ''}`}>
      {lista.map((g) => (
        <li key={g.valor} style={{ flexGrow: g.total }}>
          <button type="button" class="estrato" disabled={g === otros} aria-pressed={activos.has(norm(g.valor))} onClick={alElegir(t, campo, g.valor)} data-globo={`${g.valor}: ${cuenta(g, suma, unidad)}`}>
            <i style={{ background: color(g.valor) }} />
            <span>
              {tonos ? <span class={`estado tono-${tonos[g.valor] || 'neutral'}`}>{g.valor}</span> : <span class="estrato-et">{g.valor}</span>}
              <span class="estrato-n">
                <b>{fmtNum(g.total)}</b> <span class="tenue">{porcentaje(g.total, total)}</span>
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Partes de un total en una sola barra (se comparan mejor que en un gráfico de torta). */
export function Composicion({ t, v }: PropsGrafico) {
  const campo = v.campo!;
  const suma = !!v.medida?.startsWith('sum:');
  const { grupos, otros } = agrupar(t, filasPara(t, campo), campo, v.medida || 'count', 8);
  const lista = otros ? [...grupos, otros] : grupos;
  const total = lista.reduce((s, g) => s + g.total, 0);
  if (!total) return <SinDatos />;
  const color = coloresDe(t, campo);
  const activos = new Set(elegidos(filtros.value, t, campo).map(norm));
  const tonos = t.campos[campo]?.tonos;
  const unidad = unidadDe(t, v);
  if (v.span <= 5) return <Columna {...{ t, campo, lista, otros, total, color, activos, tonos, unidad, suma }} />;
  return (
    <div class={`composicion${activos.size ? ' con-seleccion' : ''}`}>
      <div class="comp-barra" aria-hidden="true">
        {lista.map((g) => (
          <span key={g.valor} class={activos.has(norm(g.valor)) ? 'elegida' : ''} style={{ flexGrow: g.total, background: color(g.valor) }} data-globo={`${g.valor}: ${cuenta(g, suma, unidad)}`} onClick={g === otros ? undefined : alElegir(t, campo, g.valor)} />
        ))}
      </div>
      <ul>
        {lista.map((g) => (
          <li key={g.valor}>
            <button type="button" class="comp-item" disabled={g === otros} aria-pressed={activos.has(norm(g.valor))} onClick={alElegir(t, campo, g.valor)}>
              {tonos ? <span class={`estado tono-${tonos[g.valor] || 'neutral'}`}>{g.valor}</span> : <span class="comp-et"><i style={{ background: color(g.valor) }} />{g.valor}</span>}
              <span class="comp-n">{fmtNum(g.total)}</span>
              <span class="comp-p tenue">{porcentaje(g.total, total)}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
