// Buscador general (Ctrl + K): empresas, modelos, temas y registros, todo con el teclado si se quiere.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Destino, Resultado } from '../nucleo/buscar.ts';
import { buscar, crearDocumentos } from '../nucleo/buscar.ts';
import { indice, temas } from '../datos.ts';
import { abrirRegistro, buscador, enlace, enlaceEntidad, enlaceTema, ir } from '../estado.ts';
import { Marcado, Novedad, SinConfirmar } from './basicos.tsx';
import { Icono } from './Icono.tsx';

const docs = crearDocumentos(temas, indice, [
  { titulo: 'Inicio', detalle: 'Modelos, fechas, rankings y filtraciones', vista: 'inicio' },
  { titulo: 'Novedades', detalle: 'Lo nuevo y lo que cambió', vista: 'novedades' },
  { titulo: 'Empresas y modelos', detalle: 'Directorio con todo lo que se sabe de cada uno', vista: 'directorio' },
  { titulo: 'Mi lista', detalle: 'Registros guardados, con tus notas', vista: 'lista' },
  { titulo: 'Fuentes', detalle: 'De dónde sale cada dato', vista: 'fuentes' },
]);

const dudoso = (d: Destino): boolean => d.c === 'registro' && d.r.t.sinConfirmar;
const GRUPOS: { titulo: string; entra: (d: Destino) => boolean; max: number }[] = [
  { titulo: 'Empresas y modelos', entra: (d) => d.c === 'entidad', max: 5 },
  { titulo: 'Temas y páginas', entra: (d) => d.c === 'tema' || d.c === 'pagina', max: 4 },
  { titulo: 'Registros', entra: (d) => d.c === 'registro' && !dudoso(d), max: 24 },
  { titulo: 'Filtraciones, sin confirmar', entra: dudoso, max: 8 },
];
const EJEMPLOS = ['Opus 5.6', 'ley chilena', 'GPU', 'Skydive', 'pesos abiertos'];

const icono = (d: Destino) => (d.c === 'registro' ? d.r.t.icono : d.c === 'tema' ? d.t.icono : d.c === 'entidad' ? (d.e.clase === 'modelo' ? 'cerebro' : 'edificio') : 'capa');

export function Buscador() {
  const abierto = buscador.value;
  const ref = useRef<HTMLDialogElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);

  useLayoutEffect(() => {
    const d = ref.current!;
    if (abierto && !d.open) {
      d.showModal();
      d.querySelector('input')?.select();
    } else if (!abierto && d.open) d.close();
  }, [abierto]);

  const grupos = useMemo(() => {
    const res = buscar(docs, q, 200);
    return GRUPOS.map((g) => {
      const todos = res.filter((r) => g.entra(r.destino));
      return { titulo: g.titulo, items: todos.slice(0, g.max), total: todos.length };
    }).filter((g) => g.items.length);
  }, [q]);
  const plano = grupos.flatMap((g) => g.items);
  useEffect(() => setI(0), [q]);
  useEffect(() => {
    lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [i, q]);

  const elegir = (r: Resultado | undefined) => {
    if (!r) return;
    buscador.value = false;
    const d = r.destino;
    if (d.c === 'registro') abrirRegistro(d.r);
    else ir(d.c === 'tema' ? enlaceTema(d.t) : d.c === 'entidad' ? enlaceEntidad(d.e) : enlace({ vista: d.vista }));
  };

  return (
    <dialog
      ref={ref}
      class="buscador"
      aria-label="Buscar en todo el dashboard"
      onClose={() => (buscador.value = false)}
      onClick={(e) => {
        if (e.target === ref.current) buscador.value = false;
      }}
    >
      {abierto && (
        <div class="buscador-caja">
          <div class="buscador-campo">
            <Icono n="buscar" />
            <input
              type="text"
              role="combobox"
              aria-label="Qué buscas"
              aria-expanded={plano.length > 0}
              aria-controls="buscador-lista"
              aria-activedescendant={plano.length ? `b-${i}` : undefined}
              placeholder="Empresa, modelo, noticia o tema"
              autocomplete="off"
              enterkeyhint="go"
              spellcheck={false}
              value={q}
              onInput={(e) => setQ(e.currentTarget.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') setI((x) => Math.min(plano.length - 1, x + 1));
                else if (e.key === 'ArrowUp') setI((x) => Math.max(0, x - 1));
                else if (e.key === 'Enter') elegir(plano[i]);
                else return;
                e.preventDefault();
              }}
            />
            <button type="button" class="boton-icono" aria-label="Cerrar el buscador" onClick={() => (buscador.value = false)}>
              <Icono n="cerrar" />
            </button>
          </div>
          <div class="buscador-res" id="buscador-lista" role="listbox" aria-label="Resultados" ref={lista}>
            {grupos.map((g) => (
              <div role="group" aria-label={g.titulo} key={g.titulo}>
                <p class="buscador-grupo">
                  {g.titulo}
                  {g.total > g.items.length && <span class="tenue"> (los {g.items.length} mejores de {g.total})</span>}
                </p>
                {g.items.map((r) => {
                  const n = plano.indexOf(r);
                  return (
                    <div key={n} id={`b-${n}`} role="option" aria-selected={n === i} class="buscador-item" onPointerMove={() => n !== i && setI(n)} onClick={() => elegir(r)}>
                      <Icono n={icono(r.destino)} t={18} />
                      <span>
                        <span class="lineas-2 fuerte">
                          <Marcado t={r.titulo} q={q} />
                        </span>
                        {r.fragmento && (
                          <span class="chica lineas-2">
                            <Marcado t={r.fragmento} q={q} />
                          </span>
                        )}
                        <span class="chica tenue">
                          {r.detalle} {r.destino.c === 'registro' && <Novedad f={r.destino.r.f} />} {dudoso(r.destino) && <SinConfirmar />}
                        </span>
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
            {q.trim() !== '' && !plano.length && (
              <div class="vacio">
                <strong>No hay resultados para «{q}»</strong>
                <p>Prueba con menos palabras o con el nombre de la empresa o del modelo.</p>
              </div>
            )}
            {q.trim() === '' && (
              <div class="buscador-inicio">
                <p>Busca en todos los temas a la vez. No importan las tildes ni las mayúsculas.</p>
                <p class="ejemplos">
                  {EJEMPLOS.map((x) => (
                    <button
                      type="button"
                      class="boton chico"
                      onClick={() => {
                        setQ(x);
                        ref.current?.querySelector('input')?.focus();
                      }}
                    >
                      {x}
                    </button>
                  ))}
                </p>
              </div>
            )}
          </div>
          <p class="buscador-pie chica tenue" aria-hidden="true">
            <kbd>↑</kbd> <kbd>↓</kbd> para moverte, <kbd>Enter</kbd> para abrir, <kbd>Esc</kbd> para cerrar
          </p>
        </div>
      )}
    </dialog>
  );
}
