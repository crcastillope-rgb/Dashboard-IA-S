// Botón de filtro con su lista de opciones. Usa el «popover» del navegador: se cierra con Esc o al hacer clic afuera.
import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { Opcion } from '../nucleo/filtros.ts';
import { norm, plural } from '../nucleo/util.ts';
import { Icono } from './Icono.tsx';

export interface GrupoOpciones {
  titulo?: string;
  opciones: Opcion[];
}

interface Props {
  etiqueta: string;
  elegidos: string[];
  /** Se calcula recién al abrir. */
  grupos: () => GrupoOpciones[];
  onCambio: (lista: string[]) => void;
  /** Aclaración sobre la lista de opciones. */
  nota?: string | null;
  /** El filtro está puesto, pero no cambia nada en esta página: se ve apagado y la nota explica por qué. */
  sinEfecto?: boolean;
  /** Se elige una sola opción (los períodos de tiempo se contienen unos a otros). */
  unico?: boolean;
}

export function Filtro({ etiqueta, elegidos, grupos, onCambio, nota, sinEfecto = false, unico = false }: Props) {
  const id = useId();
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [abierto, setAbierto] = useState(false);
  // El contenido se queda un instante más que el panel, para que no se vacíe mientras se desvanece.
  const [montado, setMontado] = useState(false);
  const [q, setQ] = useState('');
  useEffect(() => {
    if (abierto) {
      setMontado(true);
      return;
    }
    const r = setTimeout(() => {
      setMontado(false);
      setQ('');
    }, 120);
    return () => clearTimeout(r);
  }, [abierto]);

  const colocar = () => {
    const b = boton.current!.getBoundingClientRect();
    const p = panel.current!;
    const ancho = Math.min(340, innerWidth - 16);
    p.style.inlineSize = `${ancho}px`;
    const izq = Math.max(8, Math.min(b.left, innerWidth - ancho - 8));
    p.style.left = `${izq}px`;
    const abajo = innerHeight - b.bottom - 16;
    const arriba = b.top - 16;
    const haciaArriba = abajo < 260 && arriba > abajo;
    p.style.maxBlockSize = `${Math.min(460, haciaArriba ? arriba : abajo)}px`;
    p.style.top = haciaArriba ? 'auto' : `${b.bottom + 6}px`;
    p.style.bottom = haciaArriba ? `${innerHeight - b.top + 6}px` : 'auto';
    p.style.transformOrigin = `${Math.round(b.left - izq + 24)}px ${haciaArriba ? '100%' : '0'}`;
  };

  const visible = abierto || montado;
  const listas = visible ? grupos() : [];
  const total = listas.reduce((s, g) => s + g.opciones.length, 0);
  const n = norm(q);
  const activos = new Set(elegidos.map(norm));
  const texto = elegidos.length === 0 ? etiqueta : elegidos.length === 1 ? `${etiqueta}: ${elegidos[0]}` : `${etiqueta}: ${elegidos.length} elegidos`;

  const cambiar = (valor: string) => {
    const k = norm(valor);
    if (unico) onCambio([valor]);
    else onCambio(activos.has(k) ? elegidos.filter((v) => norm(v) !== k) : [...elegidos, valor]);
  };

  return (
    <span class={`filtro${elegidos.length ? ' activo' : ''}${sinEfecto && elegidos.length ? ' sin-efecto' : ''}`}>
      <button ref={boton} type="button" class="filtro-boton" popovertarget={id} aria-haspopup="dialog" aria-expanded={abierto} title={elegidos.length ? `${etiqueta}: ${elegidos.join(', ')}` : undefined}>
        <span class="filtro-texto">{texto}</span>
        <Icono n="abajo" t={16} />
      </button>
      {elegidos.length > 0 && (
        <button type="button" class="filtro-quitar" aria-label={`Quitar el filtro ${etiqueta}`} onClick={() => onCambio([])}>
          <Icono n="cerrar" t={15} />
        </button>
      )}
      <div
        ref={panel}
        id={id}
        popover="auto"
        class="filtro-panel"
        role="dialog"
        aria-label={`Filtrar por ${etiqueta}`}
        onBeforeToggle={(e) => {
          if ((e as ToggleEvent).newState === 'open') colocar();
        }}
        onToggle={(e) => {
          const si = (e as ToggleEvent).newState === 'open';
          setAbierto(si);
          // Con mouse se puede escribir de inmediato; en el celular no, para que el teclado no tape la lista.
          if (si && matchMedia('(pointer: fine)').matches) requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true }));
        }}
      >
        {visible && (
          <>
            {nota && <p class="filtro-nota chica">{nota}</p>}
            {total > 8 && (
              <label class="campo-texto filtro-buscar">
                <Icono n="buscar" t={16} />
                <span class="solo-lector">Buscar en {etiqueta}</span>
                <input type="search" value={q} placeholder={`Buscar entre ${total}`} onInput={(e) => setQ(e.currentTarget.value)} />
              </label>
            )}
            <div class="filtro-lista">
              {listas.map((g) => {
                const ops = g.opciones.filter((o) => !n || norm(o.valor).includes(n));
                if (!ops.length) return null;
                return (
                  <fieldset key={g.titulo}>
                    {g.titulo && <legend>{g.titulo}</legend>}
                    {ops.map((o) => (
                      <label key={o.valor} class="filtro-opcion">
                        <input type={unico ? 'radio' : 'checkbox'} name={unico ? id : undefined} checked={activos.has(norm(o.valor))} onChange={() => cambiar(o.valor)} />
                        <span>{o.valor}</span>
                        <span class="tenue">{o.n}</span>
                      </label>
                    ))}
                  </fieldset>
                );
              })}
              {n && !listas.some((g) => g.opciones.some((o) => norm(o.valor).includes(n))) && <p class="tenue filtro-nota">Nada coincide con «{q}».</p>}
            </div>
            <div class="filtro-pie">
              <span class="chica tenue">{elegidos.length ? plural(elegidos.length, 'elegido', 'elegidos') : 'Sin filtro'}</span>
              {elegidos.length > 0 && (
                <button type="button" class="boton chico" onClick={() => onCambio([])}>
                  Quitar
                </button>
              )}
              <button type="button" class="boton chico principal" onClick={() => panel.current?.hidePopover()}>
                Listo
              </button>
            </div>
          </>
        )}
      </div>
    </span>
  );
}
