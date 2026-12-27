// Piezas pequeñas que se repiten en toda la aplicación.
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Fila, Fuente, Registro, Tema } from '../nucleo/tipos.ts';
import { marcar } from '../nucleo/buscar.ts';
import { NIVEL_FIABILIDAD } from '../nucleo/ficha.ts';
import { campoEstado } from '../nucleo/tema.ts';
import { partir } from '../nucleo/texto.ts';
import { tituloDeUrl } from '../nucleo/fuentes.ts';
import { etiquetaNovedad } from '../nucleo/novedades.ts';
import { recortar, vacio } from '../nucleo/util.ts';
import { catalogo, indice } from '../datos.ts';
import { abrirRegistro, enlaceEntidad, enlaceRegistro, hoy } from '../estado.ts';
import { Icono } from './Icono.tsx';

export const Estado = ({ texto, tono = 'neutral' }: { texto: string; tono?: string }) => <span class={`estado tono-${tono}`}>{texto}</span>;

/** Cuánto creerle a una filtración: tres barras y su texto. Nunca lleva el círculo verde, que es de lo confirmado. */
export function Fiabilidad({ texto, nivel, corta = false }: { texto: string; nivel: number; corta?: boolean }) {
  return (
    <span class="fiabilidad">
      <span aria-hidden="true">
        {[1, 2, 3].map((x) => (
          <i key={x} class={x <= nivel ? 'llena' : ''} />
        ))}
      </span>
      {corta ? texto : `Fiabilidad ${texto.toLowerCase()}`}
    </span>
  );
}

export const SinConfirmar = () => <span class="etiqueta sin-confirmar">Sin confirmar</span>;

/** La marca que resume un registro: su estado o, si es una filtración, qué tan fiable es. */
export function Marca({ t, f }: { t: Tema; f: Fila }) {
  const k = campoEstado(t);
  if (!k || vacio(f[k])) return null;
  const texto = String(f[k]);
  return t.sinConfirmar ? <Fiabilidad texto={texto} nivel={NIVEL_FIABILIDAD[texto] || 1} /> : <Estado texto={t.campos[k]!.nombres?.[texto] || texto} tono={t.campos[k]!.tonos?.[texto]} />;
}

export function Novedad({ f }: { f: Fila }) {
  const e = etiquetaNovedad(f, hoy);
  return e ? <span class={`novedad ${e}`}>{e === 'nuevo' ? 'Nuevo' : 'Actualizado'}</span> : null;
}

/** Por qué te importa, en una línea: la lámpara y el texto. */
export const Importa = ({ t, clase = '' }: { t: string; clase?: string }) => (
  <p class={`importa-linea ${clase}`}>
    <Icono n="lampara" t={16} />
    <span class="lineas-3">{t}</span>
  </p>
);

/** Texto con la búsqueda marcada. */
export function Marcado({ t, q }: { t: string; q?: string }) {
  if (!q) return <>{t}</>;
  return <>{marcar(t, q).map((x) => (x.m ? <mark>{x.t}</mark> : x.t))}</>;
}

/** Hasta este largo, un nombre no se parte entre dos líneas («GPT-6.3 Astra»). */
export const ENTERO = 24;

/** Texto de la investigación: enlaza empresas, modelos y direcciones. */
export function Texto({ t, q, enlazar = true, propia = null }: { t: string; q?: string; enlazar?: boolean; propia?: string | null }) {
  const trozos = useMemo(() => partir(t, enlazar ? indice : null, propia), [t, enlazar, propia]);
  return (
    <>
      {trozos.map((x) => {
        if (x.c === 'entidad')
          return (
            <a class={`entidad${x.t.length <= ENTERO ? ' entera' : ''}`} href={enlaceEntidad(x.e)} title={`Ver todo sobre ${x.e.nombre}`}>
              <Marcado t={x.t} q={q} />
            </a>
          );
        if (!('href' in x)) return x.c === 'negrita' ? <strong>{x.t}</strong> : <Marcado t={x.t} q={q} />;
        return (
          <a href={x.href} target="_blank" rel="noopener noreferrer">
            {recortar(x.t, 60)}
          </a>
        );
      })}
    </>
  );
}

/** Enlace que abre un registro en el panel lateral. */
export function EnlaceRegistro({ r, clase, color, children, ...otros }: { r: Registro; clase?: string; color?: string; children: ComponentChildren; tabIndex?: number; [atributo: `aria-${string}` | `data-${string}` | `on${string}`]: unknown }) {
  return (
    <a
      class={clase}
      style={color ? { '--c': color } : undefined}
      href={enlaceRegistro(r)}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
        e.preventDefault();
        abrirRegistro(r);
      }}
      {...otros}
    >
      {children}
    </a>
  );
}

export function ListaFuentes({ fuentes, numerada = false }: { fuentes: Fuente[]; numerada?: boolean }) {
  if (!fuentes.length) return <p class="tenue">Este dato todavía no tiene una fuente con enlace.</p>;
  const Lista = numerada ? 'ol' : 'ul';
  return (
    <Lista class={`fuentes${numerada ? ' numerada' : ''}`}>
      {fuentes.map((f) => {
        const titulo = tituloDeUrl(f.url);
        return (
          <li key={f.url}>
            <a href={f.url} target="_blank" rel="noopener noreferrer">
              <span class="fuente-sitio">{f.nombre}</span>
              <span class={`fuente-tipo tipo-${f.tipo}`}>{catalogo.tipos[f.tipo].nombre}</span>
              <span class="fuente-tema">{titulo || f.url.replace(/^https?:\/\/(www\.)?/, '')}</span>
              <Icono n="externo" t={16} />
            </a>
          </li>
        );
      })}
    </Lista>
  );
}

export function Vacio({ titulo, children }: { titulo: string; children?: ComponentChildren }) {
  return (
    <div class="vacio">
      <strong>{titulo}</strong>
      {children}
    </div>
  );
}

/** Tamaño de un elemento, al día cuando cambia (para dibujar gráficos nítidos). */
export function useTamano<T extends Element>(): [{ current: T | null }, { ancho: number; alto: number }] {
  const ref = useRef<T>(null);
  const [t, setT] = useState({ ancho: 0, alto: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const medir = () => {
      const r = el.getBoundingClientRect();
      const ancho = Math.round(r.width);
      const alto = Math.round(r.height);
      setT((x) => (x.ancho === ancho && x.alto === alto ? x : { ancho, alto }));
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, t];
}

/** Lista que parte corta y se abre entera con un botón. */
export function useMas<T>(lista: T[], n: number, clave: unknown): { visibles: T[]; faltan: number; abrir: () => void } {
  const [abierta, setAbierta] = useState(false);
  useEffect(() => setAbierta(false), [clave]);
  // Si falta uno o dos, no vale la pena esconderlos.
  const corta = !abierta && lista.length > n + 1;
  return { visibles: corta ? lista.slice(0, n) : lista, faltan: corta ? lista.length - n : 0, abrir: () => setAbierta(true) };
}
