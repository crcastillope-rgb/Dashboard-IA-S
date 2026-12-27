// Página de un tema. Se arma sola con lo que trae su JSON: cifras, filtros, gráficos y registros.
import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { DefKpi, Fila, Tema, Visual } from '../nucleo/tipos.ts';
import { agrupar, columnasFiltradas, elegidos, fijarFiltro, opcionesTema } from '../nucleo/filtros.ts';
import { hallazgo } from '../nucleo/hallazgo.ts';
import { calcularKpi } from '../nucleo/kpis.ts';
import { fuentesDe } from '../nucleo/fuentes.ts';
import { GLOBALES, NOMBRE_GLOBAL } from '../nucleo/tema.ts';
import { armarRankings } from '../nucleo/rankings.ts';
import { fmtFechaLarga, fmtNum, norm, plural } from '../nucleo/util.ts';
import { catalogo, defRankings, fechaDatos } from '../datos.ts';
import { filasDe, filtros, hoy, memoria, ponerFiltros, quitarFiltros } from '../estado.ts';
import { imprimiendo } from '../imprimir.ts';
import { Filtro } from '../componentes/Filtro.tsx';
import { Icono } from '../componentes/Icono.tsx';
import { LimiteError } from '../componentes/LimiteError.tsx';
import { Fiabilidad, ListaFuentes, Vacio } from '../componentes/basicos.tsx';
import { Barras, Columnas, Composicion } from '../graficos/graficos.tsx';
import { Linea } from '../graficos/Linea.tsx';
import { BloqueRanking } from '../graficos/Rankings.tsx';
import { Explorador } from './Explorador.tsx';

/** Si el indicador cuenta una categoría («En ejecución»), un clic filtra por ella. */
function filtroDeKpi(k: DefKpi): [string, string[]][] | null {
  if (!k.donde || (k.regla && k.regla !== 'count')) return null;
  const pares = Object.entries(k.donde);
  if (!pares.every(([, c]) => typeof c === 'string' || Array.isArray(c))) return null;
  return pares.map(([campo, c]) => [campo, (Array.isArray(c) ? c : [c]).map(String)]);
}

function Cifras({ t, filas }: { t: Tema; filas: Fila[] }) {
  if (!t.kpis.length) return null;
  return (
    <ul class="cifras">
      {t.kpis.map((k) => {
        const r = calcularKpi(k, filas, t, hoy);
        const f = filtroDeKpi(k);
        const activo = !!f && f.every(([campo, vs]) => vs.length === elegidos(filtros.value, t, campo).length && vs.every((v) => elegidos(filtros.value, t, campo).some((x) => norm(x) === norm(v))));
        // «de 28» se dice en el globo: a la vista ya está el total del tema.
        const cuenta = r.sub.startsWith('de ');
        const cuerpo = (
          <>
            <b>
              {r.texto}
              {k.unidad || (k.campo && k.regla !== 'unique' && t.campos[k.campo]?.unidad) ? <small> {k.unidad || t.campos[k.campo!]!.unidad}</small> : null}
            </b>
            <span>{r.valor === 1 && k.uno ? k.uno : k.titulo}</span>
            {r.sub && !cuenta && <span class="tenue">{r.sub}</span>}
          </>
        );
        return (
          <li key={k.titulo}>
            {f ? (
              <button type="button" class="cifra" aria-pressed={activo} data-globo={activo ? 'Quitar este filtro' : `${r.texto} ${r.sub}. Toca para ver solo esos`} onClick={() => ponerFiltros(f.reduce((e, [campo, vs]) => fijarFiltro(e, t, campo, activo ? [] : vs), filtros.value))}>
                {cuerpo}
              </button>
            ) : (
              <div class="cifra" data-globo={cuenta ? `${r.texto} ${r.sub}` : undefined}>
                {cuerpo}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Pone al día a quien llega sin contexto. Cada afirmación sale de un registro del tema. */
function PanelTema({ t }: { t: Tema }) {
  const p = t.panel!;
  return (
    <section class="panorama" aria-label={`${t.titulo}: panorama`}>
      <div>
        <h2>Dónde estamos</h2>
        <p>{p.hoy}</p>
      </div>
      <div>
        <h2>Qué está en disputa</h2>
        <p>{p.disputa}</p>
      </div>
      <div class="importa">
        <h2>
          <Icono n="lampara" t={18} />
          Por qué te importa
        </h2>
        <p>{p.importa}</p>
      </div>
    </section>
  );
}

const NIVELES: { texto: string; nivel: number; cuando: string }[] = [
  { texto: 'Alta', nivel: 3, cuando: 'El rastro está en un lugar oficial que se pudo abrir, o lo cuentan dos medios serios con fuentes propias distintas.' },
  { texto: 'Media', nivel: 2, cuando: 'Lo cuenta un solo medio con buen historial, o varias personas muestran la misma prueba.' },
  { texto: 'Baja', nivel: 1, cuando: 'Un comentario sin pruebas, un pronóstico o un nombre visto una vez.' },
];

/** Cómo leer una filtración, antes de la lista. */
function AvisoFiltraciones() {
  return (
    <section class="niveles panel" aria-label="Cómo leer la fiabilidad">
      <p>Nada de esta página está confirmado y no suma en ninguna otra. Cuando algo se resuelve, el registro queda aquí con su resultado: así se ve cuánto acierta cada fuente.</p>
      <dl>
        {NIVELES.map((x) => (
          <div key={x.texto}>
            <dt>
              <Fiabilidad texto={x.texto} nivel={x.nivel} />
            </dt>
            <dd class="chica">{x.cuando}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Los rankings, cada uno en su bloque. */
function Rankings({ t, filas }: { t: Tema; filas: Fila[] }) {
  const lista = armarRankings(t, filas, defRankings);
  if (!lista.length)
    return (
      <div class="panel seccion">
        <Vacio titulo="Ningún puesto pasa los filtros">
          <button type="button" class="boton" onClick={() => quitarFiltros(t)}>
            Quitar todos los filtros
          </button>
        </Vacio>
      </div>
    );
  return (
    <div class="rankings">
      {lista.map((r) => (
        <BloqueRanking key={r.id} t={t} r={r} />
      ))}
    </div>
  );
}

function BarraFiltros({ t, filas, ayuda, children }: { t: Tema; filas: Fila[]; ayuda: boolean; children?: ComponentChildren }) {
  const e = filtros.value;
  const q = e.busqueda[t.id] || '';
  const [texto, setTexto] = useState(q);
  useEffect(() => setTexto(q), [q, t.id]);
  useEffect(() => {
    if (texto === q) return;
    const r = setTimeout(() => ponerFiltros({ ...filtros.value, busqueda: { ...filtros.value.busqueda, [t.id]: texto } }), 140);
    return () => clearTimeout(r);
  }, [texto]);

  // Filtros propios del tema, más cualquier columna filtrada con un clic en un gráfico.
  const columnas = [...t.filtros.filter((f) => !f.global)];
  for (const f of columnasFiltradas(e, t)) if (!f.global && !columnas.some((c) => c.campo === f.campo)) columnas.push(f);
  const sinEfecto = GLOBALES.filter((d) => e.globales[d].length && !t.filtros.some((f) => f.global === d));
  const activo = !!q || columnasFiltradas(e, t).length > 0;
  return (
    <div class="barra-filtros">
      <div class="barra-filtros-fila">
        <label class="campo-texto buscar-tema">
          <Icono n="buscar" t={16} />
          <span class="solo-lector">Buscar en {t.titulo}</span>
          <input type="search" placeholder="Buscar en este tema" value={texto} onInput={(ev) => setTexto(ev.currentTarget.value)} />
          {texto && (
            <button type="button" aria-label="Borrar la búsqueda" onClick={() => setTexto('')}>
              <Icono n="cerrar" t={16} />
            </button>
          )}
        </label>
        {columnas.map((f) => (
          <Filtro key={f.campo} etiqueta={f.etiqueta} elegidos={elegidos(e, t, f.campo)} grupos={() => [{ opciones: opcionesTema(t, filtros.value, f.campo, fechaDatos) }]} onCambio={(lista) => ponerFiltros(fijarFiltro(filtros.value, t, f.campo, lista))} />
        ))}
        <span class="barra-filtros-n" role="status">
          {activo ? `${filas.length} de ${plural(t.filas.length, 'registro', 'registros')}` : plural(t.filas.length, 'registro', 'registros')}
        </span>
        {activo && (
          <button type="button" class="boton-texto chica" onClick={() => quitarFiltros(t)}>
            Quitar todo
          </button>
        )}
        {ayuda && !activo && columnas.length < 3 && <span class="barra-filtros-ayuda chica">Toca una barra o una parte para filtrar</span>}
        {children}
      </div>
      {sinEfecto.length > 0 && (
        <p class="barra-filtros-nota chica">
          <Icono n="info" t={16} />
          {sinEfecto.map((d) => `«${NOMBRE_GLOBAL[d]}: ${e.globales[d].join(', ')}»`).join(' y ')} no cambia nada aquí, porque este tema no tiene esa columna.
        </p>
      )}
    </div>
  );
}

/** Las cifras sueltas (un tema con tarjetas que traen «valor») se leen mejor como números grandes. */
function CifrasGrandes({ t, v, filas }: { t: Tema; v: Visual; filas: Fila[] }) {
  const c = v.tarjeta!;
  return (
    <ul class="cifras-grandes">
      {filas.map((f) => (
        <li key={f.__i}>
          <b>{typeof f[c.valor!] === 'number' ? fmtNum(f[c.valor!]) : String(f[c.valor!])}</b>
          <p>{String(f[c.titulo!] ?? '')}</p>
          <ListaFuentes fuentes={fuentesDe(t, f, catalogo)} />
        </li>
      ))}
    </ul>
  );
}

function Grafico({ t, v }: { t: Tema; v: Visual }) {
  if (v.tipo === 'timeline') return <Linea t={t} v={v} />;
  if (v.tipo === 'donut') return <Composicion t={t} v={v} />;
  if (v.tipo === 'bar') {
    const { grupos } = agrupar(t, t.filas, v.campo!, v.medida || 'count', Infinity);
    if (grupos.length <= 8 && grupos.every((g) => g.valor.length <= 26)) return <Columnas t={t} v={v} />;
  }
  return <Barras t={t} v={v} />;
}

/** Qué dice el gráfico, con las mismas filas que él muestra. */
function Hallazgo({ t, v }: { t: Tema; v: Visual }) {
  const frase = hallazgo(t, v, filasDe(t, v.campo || null), hoy);
  return frase ? <p class="grafico-dice">{frase}</p> : null;
}

export function TemaVista({ t }: { t: Tema }) {
  const filas = filasDe(t);
  const pedidos = t.visuales.filter((v) => v.tipo !== 'table' && v.tipo !== 'cards');
  // Un gráfico solo ocupa todo el ancho, aunque el JSON pida menos.
  const graficos = pedidos.length === 1 ? [{ ...pedidos[0]!, span: 12 }] : pedidos;
  const sueltas = t.visuales.find((v) => v.tipo === 'cards' && v.tarjeta?.valor);
  // En pantallas grandes los gráficos se pueden esconder, y la elección vale para todos los temas.
  const [conGraficos, setConGraficos] = useState(() => memoria.leer('graficos', true));
  const [abierta, setAbierta] = useState(false);
  const filtran = graficos.some((v) => v.tipo !== 'timeline');
  const esRankings = t.id === 'rankings';
  const [bloques, setBloques] = useState(() => memoria.leer('bloques', true));
  const verBloques = (si: boolean) => {
    setBloques(si);
    memoria.escribir('bloques', si);
  };
  return (
    <div class={`pagina${t.sinConfirmar ? ' dudosa' : ''}`}>
      <header class="pagina-cab">
        <h1 tabIndex={-1}>
          {t.titulo}
          {t.sugerido && (
            <span class="novedad" title="Este tema lo propuso Claude: no estaba en el encargo">
              Sugerido
            </span>
          )}
        </h1>
        {t.descripcion && <p class="pagina-desc">{t.descripcion}</p>}
      </header>
      {!sueltas && <Cifras t={t} filas={filas} />}
      {t.panel && <PanelTema t={t} />}
      {t.sinConfirmar && <AvisoFiltraciones />}
      {t.filas.length > 1 && !sueltas && (
        <BarraFiltros key={t.id} t={t} filas={filas} ayuda={conGraficos && filtran}>
          {graficos.length > 0 && (
            <button
              type="button"
              class="boton-texto chica barra-filtros-fin"
              aria-expanded={conGraficos}
              onClick={() => {
                memoria.escribir('graficos', !conGraficos);
                setConGraficos(!conGraficos);
              }}
            >
              {conGraficos ? 'Ocultar gráficos' : graficos.length === 1 ? 'Ver el gráfico' : `Ver los ${graficos.length} gráficos`}
            </button>
          )}
          {esRankings && (
            <div class="opciones barra-filtros-vista" role="group" aria-label="Cómo ver los rankings">
              <button type="button" aria-pressed={bloques} onClick={() => verBloques(true)}>
                <Icono n="trofeo" t={16} />
                Por ranking
              </button>
              <button type="button" aria-pressed={!bloques} onClick={() => verBloques(false)}>
                <Icono n="tabla" t={16} />
                Todos los puestos
              </button>
            </div>
          )}
        </BarraFiltros>
      )}
      {!t.filas.length ? (
        <div class="panel">
          <Vacio titulo="Este tema todavía no tiene registros">
            <p>Sus registros van en data/topics/{t.id}.json.</p>
          </Vacio>
        </div>
      ) : sueltas ? (
        <CifrasGrandes t={t} v={sueltas} filas={filas} />
      ) : (
        <>
          {filas.length > 0 && graficos.length > 0 && conGraficos && (
            <div class={`rejilla${abierta ? ' abierta' : ''}`}>
              {graficos.map((v) => (
                <section key={v.id} class="panel grafico" style={{ '--span': v.span }} aria-labelledby={`g-${v.id}`}>
                  <div class="panel-cab">
                    <h2 class="grafico-t" id={`g-${v.id}`}>
                      {v.titulo}
                    </h2>
                    <Hallazgo t={t} v={v} />
                  </div>
                  <div class="panel-cuerpo">
                    <LimiteError nombre={v.titulo} clave={filas.length}>
                      <Grafico t={t} v={v} />
                    </LimiteError>
                  </div>
                </section>
              ))}
            </div>
          )}
          {filas.length > 0 && graficos.length > 1 && conGraficos && (
            <button type="button" class="boton mas-graficos no-imprimir" onClick={() => setAbierta(true)}>
              {graficos.length === 2 ? 'Ver el otro gráfico' : `Ver los otros ${graficos.length - 1} gráficos`}
            </button>
          )}
          {/* En papel, los bloques: dicen lo mismo que los 93 registros, en una quinta parte de las hojas. */}
          {esRankings && (bloques || imprimiendo.value) ? <Rankings t={t} filas={filas} /> : <Explorador key={t.id} t={t} filas={filas} />}
        </>
      )}
      {t.actualizado && <p class="pagina-pie chica tenue">Datos de este tema al {fmtFechaLarga(t.actualizado)}. La página no se actualiza sola.</p>}
    </div>
  );
}
