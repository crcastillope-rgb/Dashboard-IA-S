// Todos los registros de un tema: lista con lectura al lado, o tabla para comparar columnas.
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Fila, Tema, Valor } from '../nucleo/tipos.ts';
import { claveRegistro } from '../nucleo/buscar.ts';
import { textoValor } from '../nucleo/ficha.ts';
import { fuentesDe } from '../nucleo/fuentes.ts';
import { campoEstado, nombreFila } from '../nucleo/tema.ts';
import { aCsv, norm, plural, vacio } from '../nucleo/util.ts';
import { catalogo } from '../datos.ts';
import { abrirRegistro, avisar, descargar, filtros, hoy, memoria, quitarFiltros } from '../estado.ts';
import { imprimiendo } from '../imprimir.ts';
import { EnlaceRegistro, Marca, Marcado, Novedad, Vacio } from '../componentes/basicos.tsx';
import { Ficha } from '../componentes/Ficha.tsx';
import { Icono } from '../componentes/Icono.tsx';
import { LimiteError } from '../componentes/LimiteError.tsx';

type Modo = 'lista' | 'tabla';
interface Orden {
  campo: string;
  desc: boolean;
}

const esEnlace = (t: Tema, k: string) => ['url', 'urls', 'enlace', 'registro'].includes(t.campos[k]!.tipo);

/** Columnas de la tabla: las que pide el JSON del tema o, si no, las primeras que tengan contenido. */
function columnasDe(t: Tema): string[] {
  const def = t.visuales.find((v) => v.tipo === 'table')?.columnas;
  const lista = def?.filter((k) => t.campos[k]) || [];
  const todas = lista.length ? lista : Object.keys(t.campos).filter((k) => !t.campos[k]!.derivado).slice(0, 7);
  const c = todas.filter((k) => k !== t.clave && !esEnlace(t, k));
  return [t.clave, ...c];
}

/** Datos que acompañan al nombre en la lista. */
function lineaDe(t: Tema, f: Fila): string {
  const ficha = t.visuales.find((v) => v.tipo === 'cards')?.tarjeta;
  const estado = campoEstado(t);
  const candidatos = [ficha?.subtitulo, ...columnasDe(t).slice(1)].filter((k): k is string => !!k && k !== estado && !!t.campos[k]);
  const out: string[] = [];
  for (const k of new Set(candidatos)) {
    const v = textoValor(t.campos[k]!, f[k] as Valor, f);
    // Solo datos cortos: una frase entera se lee mejor en la ficha.
    if (v && v.length <= (t.campos[k]!.tipo === 'texto' ? 42 : 80) && norm(v) !== norm(nombreFila(t, f))) out.push(v.replace(/\.$/, ''));
    if (out.length === 2) break;
  }
  return out.join(', ');
}

function comparar(t: Tema, campo: string): (a: Fila, b: Fila) => number {
  const tipo = t.campos[campo]?.tipo;
  // Si se ordena por una fecha escrita con palabras, se usa la columna de fecha que trae el tema.
  const fecha = tipo === 'texto' && /fecha/i.test(t.campos[campo]!.etiqueta) ? Object.keys(t.campos).find((k) => t.campos[k]!.tipo === 'fecha') : null;
  const k = fecha || campo;
  return (a, b) => {
    const x = a[k] as Valor;
    const y = b[k] as Valor;
    if (vacio(x) || vacio(y)) return Number(vacio(x)) - Number(vacio(y));
    if (typeof x === 'number' && typeof y === 'number') return x - y;
    return String(x).localeCompare(String(y), 'es', { numeric: true, sensitivity: 'base' });
  };
}

export function Explorador({ t, filas }: { t: Tema; filas: Fila[] }) {
  const [modo, setModo] = useState<Modo>(() => memoria.leer<Modo>('modo', 'lista'));
  const [orden, setOrden] = useState<Orden | null>(null);
  const [sel, setSel] = useState(0);
  const lista = useRef<HTMLUListElement>(null);
  const q = filtros.value.busqueda[t.id] || '';
  const clave = filas.map((f) => f.__i).join();

  const ordenadas = useMemo(() => {
    if (!orden) return filas;
    const c = comparar(t, orden.campo);
    const conDato = filas.filter((f) => !vacio(f[orden.campo]));
    const sinDato = filas.filter((f) => vacio(f[orden.campo]));
    conDato.sort((a, b) => (orden.desc ? c(b, a) : c(a, b)));
    return [...conDato, ...sinDato];
  }, [clave, orden, t]);

  const elegida = ordenadas.find((f) => f.__i === sel) || ordenadas[0];
  const cols = columnasDe(t);
  const ordenables = [...new Set([...cols, ...Object.keys(t.campos).filter((k) => t.campos[k]!.tipo === 'numero' && !t.campos[k]!.derivado)])];

  const cambiarModo = (m: Modo) => {
    setModo(m);
    memoria.escribir('modo', m);
  };

  const exportar = () => {
    const claves = Object.keys(t.campos);
    descargar(`${t.id}-${hoy}.csv`, aCsv(claves.map((k) => ({ clave: k, etiqueta: t.campos[k]!.etiqueta })), ordenadas));
    avisar(`Descargado: ${plural(ordenadas.length, 'registro', 'registros')} para abrir en Excel`);
  };

  const flechas = (e: KeyboardEvent) => {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    const bs = [...lista.current!.querySelectorAll<HTMLButtonElement>('button')];
    const i = bs.indexOf(document.activeElement as HTMLButtonElement);
    if (i < 0) return;
    e.preventDefault();
    const b = bs[Math.min(bs.length - 1, Math.max(0, i + d))]!;
    b.focus();
    if (getComputedStyle(document.querySelector('.lectura')!).display !== 'none') setSel(Number(b.dataset.i));
  };

  if (imprimiendo.value) {
    return (
      <section class="impreso">
        <h2>{plural(ordenadas.length, 'registro', 'registros')}</h2>
        {ordenadas.map((f) => (
          <Ficha key={claveRegistro({ t, f })} r={{ t, f }} />
        ))}
      </section>
    );
  }

  return (
    <section class="explorador seccion" aria-labelledby="explorador-t">
      <div class="seccion-cab">
        <h2 id="explorador-t">{ordenadas.length === t.filas.length ? (t.filas.length === 1 ? 'Un solo registro' : `Los ${t.filas.length} registros, uno por uno`) : `${ordenadas.length} de ${t.filas.length} registros`}</h2>
        <div class="explorador-mandos">
          <label class="chica">
            <span class="solo-lector">Ordenar por</span>
            <select
              class="elegir"
              value={orden ? `${orden.campo}${orden.desc ? '|desc' : ''}` : ''}
              onChange={(e) => {
                const [campo, d] = e.currentTarget.value.split('|');
                setOrden(campo ? { campo, desc: d === 'desc' } : null);
              }}
            >
              <option value="">{t.ordenado}</option>
              {ordenables.map((k) => (
                <option value={k}>Por {t.campos[k]!.etiqueta.toLowerCase()}</option>
              ))}
              {orden?.desc && <option value={`${orden.campo}|desc`}>Por {t.campos[orden.campo]!.etiqueta.toLowerCase()}, al revés</option>}
            </select>
          </label>
          <div class="opciones" role="group" aria-label="Cómo ver los registros">
            <button type="button" aria-pressed={modo === 'lista'} onClick={() => cambiarModo('lista')}>
              <Icono n="lista" t={16} />
              Lista
            </button>
            <button type="button" aria-pressed={modo === 'tabla'} onClick={() => cambiarModo('tabla')}>
              <Icono n="tabla" t={16} />
              Tabla
            </button>
          </div>
          <button type="button" class="boton chico solo-archivo" onClick={exportar} disabled={!ordenadas.length}>
            <Icono n="descargar" t={16} />
            CSV
          </button>
        </div>
      </div>

      {!ordenadas.length ? (
        <div class="panel">
          <Vacio titulo="Ningún registro pasa los filtros">
            <p>{q ? `Nada en este tema dice «${q}» con los filtros actuales.` : 'Quita alguno de los filtros para ver más.'}</p>
            <button type="button" class="boton" onClick={() => quitarFiltros(t)}>
              Quitar todos los filtros
            </button>
          </Vacio>
        </div>
      ) : modo === 'lista' ? (
        <div class="maestro">
          <ul class="maestro-lista panel" ref={lista} onKeyDown={flechas}>
            {ordenadas.map((f) => (
              <li key={f.__i}>
                <button
                  type="button"
                  data-i={f.__i}
                  aria-current={f === elegida ? 'true' : undefined}
                  onClick={() => {
                    setSel(f.__i);
                    // En pantallas chicas no hay lectura al lado: se abre el panel.
                    if (getComputedStyle(document.querySelector('.lectura')!).display === 'none') abrirRegistro({ t, f });
                  }}
                >
                  <span class="maestro-nombre lineas-3">
                    <Marcado t={nombreFila(t, f)} q={q} />
                  </span>
                  <span class="maestro-linea chica">
                    <Marcado t={lineaDe(t, f)} q={q} />
                  </span>
                  <span class="maestro-marcas">
                    <Marca t={t} f={f} />
                    <Novedad f={f} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <div class="lectura panel" tabIndex={0} role="region" aria-label="Detalle del registro elegido">
            {elegida && (
              <LimiteError nombre="este registro" clave={elegida.__i}>
                <Ficha r={{ t, f: elegida }} />
              </LimiteError>
            )}
          </div>
        </div>
      ) : (
        <Tabla t={t} filas={ordenadas} cols={cols} orden={orden} setOrden={setOrden} q={q} />
      )}
    </section>
  );
}

function Tabla({ t, filas, cols, orden, setOrden, q }: { t: Tema; filas: Fila[]; cols: string[]; orden: Orden | null; setOrden: (o: Orden | null) => void; q: string }) {
  const largo = (k: string) => Math.max(...t.filas.map((f) => textoValor(t.campos[k]!, f[k] as Valor, f).length));
  const caja = useRef<HTMLDivElement>(null);
  const [sigue, setSigue] = useState(false);
  // Un borde difuminado avisa que hay más columnas hacia la derecha; se va al llegar al final.
  const mirar = () => {
    const c = caja.current;
    if (c) setSigue(c.scrollLeft + c.clientWidth < c.scrollWidth - 8);
  };
  useLayoutEffect(() => {
    mirar();
    const ro = new ResizeObserver(mirar);
    ro.observe(caja.current!);
    return () => ro.disconnect();
  }, [t, filas]);
  return (
    <div class="tabla-marco" data-sigue={sigue || undefined}>
      <div class="tabla-caja panel" tabIndex={0} role="region" aria-label={`Tabla de ${t.titulo}`} ref={caja} onScroll={mirar}>
        <table class="tabla">
          <thead>
            <tr>
              {cols.map((k) => {
                const o = orden?.campo === k ? orden : null;
                return (
                  <th key={k} scope="col" aria-sort={o ? (o.desc ? 'descending' : 'ascending') : undefined} class={t.campos[k]!.tipo === 'numero' ? 'num' : t.campos[k]!.destacado || largo(k) > 90 ? 'larga' : largo(k) > 34 ? 'media' : ''}>
                    <button type="button" onClick={() => setOrden(!o ? { campo: k, desc: false } : o.desc ? null : { campo: k, desc: true })}>
                      {t.campos[k]!.etiqueta}
                      <Icono n={o ? 'subir' : 'orden'} t={14} clase={o?.desc ? 'girado' : o ? '' : 'suave'} />
                    </button>
                  </th>
                );
              })}
              <th scope="col">Fuentes</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((f) => {
              const fs = fuentesDe(t, f, catalogo);
              return (
                <tr key={f.__i} onClick={(e) => { if (!(e.target as Element).closest('a, button') && !getSelection()?.toString()) abrirRegistro({ t, f }); }}>
                  {cols.map((k, i) => {
                    const texto = textoValor(t.campos[k]!, f[k] as Valor, f);
                    if (i === 0)
                      return (
                        <th key={k} scope="row">
                          <EnlaceRegistro r={{ t, f }}>
                            <Marcado t={nombreFila(t, f)} q={q} />
                          </EnlaceRegistro>{' '}
                          <Novedad f={f} />
                        </th>
                      );
                    if (!texto) return <td key={k} class="tenue">{t.campos[k]!.opcional ? 'No aplica' : 'Sin dato'}</td>;
                    if (t.campos[k]!.tipo === 'estado') return <td key={k}><Marca t={t} f={f} /></td>;
                    return (
                      <td key={k} class={t.campos[k]!.tipo === 'numero' ? 'num' : ''}>
                        <span class="lineas-4"><Marcado t={texto} q={q} /></span>
                      </td>
                    );
                  })}
                  <td class="tabla-fuentes">
                    {fs.slice(0, 2).map((x) => (
                      <a key={x.url} href={x.url} target="_blank" rel="noopener noreferrer">{x.nombre}</a>
                    ))}
                    {fs.length > 2 && <span class="tenue">y {fs.length - 2} más</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
