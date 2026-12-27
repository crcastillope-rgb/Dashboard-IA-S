// Portada: qué cambió en IA, qué viene, quién va primero, qué se rumorea y cómo están NVIDIA y Elon Musk.
import type { RefObject } from 'preact';
import { useId, useRef, useState } from 'preact/hooks';
import type { Fila, Registro, Tema } from '../nucleo/tipos.ts';
import { claveRegistro } from '../nucleo/buscar.ts';
import { textoValor } from '../nucleo/ficha.ts';
import type { FilaEstado, Semana } from '../nucleo/inicio.ts';
import { modelosFiltrados, modelosPorEstado, ordenarModelos, pendientes, semana } from '../nucleo/inicio.ts';
import { hayGlobales } from '../nucleo/filtros.ts';
import { DIAS_NUEVO, novedades } from '../nucleo/novedades.ts';
import { biblioteca } from '../nucleo/fuentes.ts';
import { armarRankings, fmtPuntaje } from '../nucleo/rankings.ts';
import { nombreFila, tituloNoticia } from '../nucleo/tema.ts';
import { diasEntre, enLista, fmtDia, fmtFecha, fmtFechaLarga, fmtNum, fmtPrecio, plural, relativo, vacio } from '../nucleo/util.ts';
import { catalogo, confirmados, defRankings, fechaDatos, fichas, temaDe, temas, totalConfirmados, totalSinConfirmar } from '../datos.ts';
import { enlace, enlaceTema, filasDe, filtros, hoy, quitarFiltros } from '../estado.ts';
import { EnlaceRegistro, Importa, Marca, Novedad, Texto, useMas, Vacio } from '../componentes/basicos.tsx';
import { Icono } from '../componentes/Icono.tsx';
import { LimiteError } from '../componentes/LimiteError.tsx';
import type { Evento } from '../nucleo/tiempo.ts';
import { eventosDe } from '../nucleo/tiempo.ts';
import { Hito } from '../graficos/Linea.tsx';

const sinAnio = (iso: string): string => fmtFechaLarga(iso).replace(/ de \d{4}$/, '');

/** Resumen en una frase, calculado con los datos y los filtros de ahora. Lo que da cero no se nombra. */
function frase(s: Semana, proximo: Evento | undefined): string {
  const partes = [s.nuevos ? plural(s.nuevos, 'modelo nuevo', 'modelos nuevos') : '', s.abiertos ? `${s.abiertos} con pesos abiertos` : '', s.apagados ? plural(s.apagados, 'aviso de apagado', 'avisos de apagado') : ''].filter(Boolean);
  const a = partes.length ? `En los 7 días hasta el ${sinAnio(fechaDatos)}: ${enLista(partes)}. ` : '';
  const b = proximo ? `La próxima fecha fija es el ${sinAnio(proximo.iso)}, ${relativo(proximo.iso, hoy)}.` : '';
  // Una cifra no queda sola al final de una línea.
  return (a + b).replace(/(\d) (?=[a-z])/g, '$1\u00a0');
}

/** Un chip por modelo: encendido si se puede usar hoy y con línea discontinua si no está confirmado. */
function Chip({ tipo = '' }: { tipo?: '' | 'encendido' | 'dudoso' }) {
  return (
    <svg viewBox="0 0 30 27" width="30" height="27" aria-hidden="true" class={`tunel modulo ${tipo}`}>
      <path class="hueco" d="M4 19V7a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v12z" />
      <path class="arco" d="M4 19V7a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v12zM10 19v8M15 19v8M20 19v8" />
    </svg>
  );
}

/** El rack: cada fila dice si el modelo ya se puede usar. Arriba, aparte y sin sumar, lo que solo se rumorea. */
function Rack({ filas, dudosos, temaDudoso, elegida, onElegir, onFiltrados, idPanel }: { filas: FilaEstado[]; dudosos: Fila[]; temaDudoso: Tema | null; elegida: string; onElegir: (e: string) => void; onFiltrados: () => void; idPanel: string }) {
  const total = filas.reduce((s, e) => s + e.registros.length, 0);
  return (
    <div class="mina">
      <h2 class="mina-titulo">{plural(total, 'modelo', 'modelos')}, según si ya se pueden usar</h2>
      <p class="mina-nota chica">Cada chip es un modelo, o un grupo que se apaga el mismo día. Tócalo para abrirlo, o toca una fila para ver su lista.</p>
      <ol class="galerias" aria-label="Modelos por estado" style={{ '--n': Math.min(13, Math.max(12, ...filas.map((e) => e.registros.length))) }}>
        {temaDudoso && dudosos.length > 0 && (
          <li class="dudosa">
            <button type="button" class="galeria-et" onClick={onFiltrados} title="Ir a las filtraciones">
              <b>{dudosos.length}</b>
              <span>{dudosos.length === 1 ? 'Filtrado' : 'Filtrados'}</span>
              <span class="solo-lector">, sin confirmar. Ir a las filtraciones</span>
            </button>
            <span class="galeria-tuneles">
              {dudosos.map((f) => (
                <EnlaceRegistro key={f.__i} r={{ t: temaDudoso, f }} clase="tunel-enlace" aria-label={`Sin confirmar: ${nombreFila(temaDudoso, f)}`} data-globo={`Sin confirmar: ${nombreFila(temaDudoso, f)}`}>
                  <Chip tipo="dudoso" />
                </EnlaceRegistro>
              ))}
            </span>
          </li>
        )}
        {filas.map((e) => (
          <li key={e.estado} class={e.estado === elegida ? 'elegida' : ''}>
            <button type="button" class="galeria-et" aria-pressed={e.estado === elegida} aria-controls={idPanel} onClick={() => onElegir(e.estado)}>
              <b>{e.registros.length}</b>
              <span>{e.registros.length === 1 ? e.corto : e.cortos}</span>
            </button>
            <span class="galeria-tuneles">
              {e.registros.map((r) => (
                <EnlaceRegistro key={claveRegistro(r)} r={r} clase="tunel-enlace" aria-label={nombreFila(r.t, r.f)} data-globo={nombreFila(r.t, r.f)}>
                  <Chip tipo={e.encendido ? 'encendido' : ''} />
                </EnlaceRegistro>
              ))}
            </span>
          </li>
        ))}
      </ol>
      <p class="mina-clave chica">
        <span>
          <Chip tipo="encendido" /> se puede usar hoy
        </span>
        <span>
          <Chip /> todavía no, o ya no
        </span>
        {dudosos.length > 0 && (
          <span>
            <Chip tipo="dudoso" /> sin confirmar
          </span>
        )}
      </p>
    </div>
  );
}

/** «API de OpenAI… US$ 8 de entrada y 40 de salida por millón de tokens.» */
function precio(r: Registro): string {
  const { t, f } = r;
  const n = (k: string) => (typeof f[k] === 'number' ? fmtPrecio(f[k]) : '');
  const [a, b] = [n('precio_entrada'), n('precio_salida')];
  const base = a && b ? `US$\u00a0${a} de entrada y ${b} de salida por millón de tokens.` : a ? `US$\u00a0${a} de entrada por millón de tokens.` : '';
  const nota = vacio(f.precio_nota) ? '' : textoValor(t.campos.precio_nota!, f.precio_nota as string);
  return [base, nota].filter(Boolean).join(' ') || 'Precio: sin dato.';
}

const Celda = ({ children }: { children: string }) => (vacio(children) ? <span class="tenue">Sin dato</span> : <span class="lineas-4"><Texto t={children} /></span>);

/** Los modelos de la fila elegida. Los que se apagan usan las mismas columnas con otra pregunta: cuándo y con qué reemplazarlos. */
function Modelos({ e, id }: { e: FilaEstado; id: string }) {
  const { visibles, faltan, abrir } = useMas(ordenarModelos(e.registros), 6, e.estado);
  const seVan = e.registros.every((r) => r.t.id === 'apagados');
  const cab = seVan ? ['Modelo', 'Qué pasa', 'Cuándo y con qué reemplazarlo'] : ['Modelo', 'Qué trae de nuevo', 'Dónde se usa y cuánto cuesta'];
  return (
    <section class="seccion" id={id} aria-label={`Modelos: ${e.cortos}`}>
      <div class="seccion-cab">
        <h2>{plural(e.registros.length, e.uno, e.varios)}</h2>
        <p>{e.ayuda}</p>
      </div>
      <div class="panel obras-caja">
        <table class="obras">
          <thead>
            <tr>
              {cab.map((x) => (
                <th scope="col">{x}</th>
              ))}
              <th scope="col" class="encendida">
                <span class="con-lampara">
                  <Icono n="lampara" t={16} />
                  Por qué te importa
                </span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visibles.map((r) => {
              const { t, f } = r;
              const apaga = t.id === 'apagados';
              return (
                <tr key={claveRegistro(r)}>
                  <th scope="row">
                    <EnlaceRegistro r={r}>{String((apaga && f.modelo) || nombreFila(t, f))}</EnlaceRegistro> <Novedad f={f} />
                    <span class="chica tenue">
                      {[f.empresa, fmtFecha(f.fecha)].filter((x) => !vacio(x)).join(', ')}
                    </span>
                    {f.frontera === 'Sí' && (
                      <span class="chica" data-globo={String(f.respaldo_frontera || '')}>
                        De frontera
                      </span>
                    )}
                  </th>
                  <td data-et={cab[1]}>
                    <Celda>{String(f.que_paso ?? '')}</Celda>
                  </td>
                  <td data-et={cab[2]}>
                    {apaga ? (
                      <>
                        <span class="fuerte">{fmtFecha(f.fecha_efectiva)}</span>, {relativo(String(f.fecha_efectiva), hoy)}.
                        {!vacio(f.reemplazo) && (
                          <span class="obras-extra">
                            <Texto t={`Reemplazo: ${String(f.reemplazo)}`} />
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <Celda>{String(f.donde_usarlo ?? '')}</Celda>
                        <span class="obras-extra">{precio(r)}</span>
                      </>
                    )}
                  </td>
                  <td class="encendida" data-et="Por qué te importa">
                    <Celda>{String(f.por_que_importa ?? '')}</Celda>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {faltan > 0 && (
          <p class="mas">
            <button type="button" class="boton chico" onClick={abrir}>
              Ver los {faltan} que faltan
            </button>
          </p>
        )}
      </div>
    </section>
  );
}

function Agenda({ t, ev }: { t: Tema; ev: Evento[] }) {
  const { visibles, faltan } = useMas(ev, 8, ev.length);
  return (
    <section class="panel agenda" aria-labelledby="agenda-t">
      <div class="panel-cab">
        <h2 id="agenda-t">Lo que viene</h2>
        <a class="boton-texto" href={enlaceTema(t)}>
          Ver el calendario completo
        </a>
      </div>
      <div class="panel-cuerpo">
        {visibles.length ? (
          <ol class="hitos">
            {visibles.map((e) => (
              <Hito key={claveRegistro({ t, f: e.f })} t={t} e={e} detalle={[e.f.tipo, e.f.empresa].filter((x) => !vacio(x)).map((x) => String(x).replace(/\s*\|\s*/g, ' y ')).join(', ')} color={e.f.tipo === 'Apagado o precio' ? 'var(--bad)' : 'var(--marca)'} />
            ))}
          </ol>
        ) : (
          <p class="tenue">No hay fechas futuras con los filtros actuales.</p>
        )}
        {faltan > 0 && <p class="chica tenue">Y {plural(faltan, 'fecha', 'fechas')} más adelante.</p>}
      </div>
    </section>
  );
}

/** El líder de cada ranking, con su puntaje, la fecha de la tabla y qué mide. */
function QuienVaPrimero({ t }: { t: Tema }) {
  const lista = armarRankings(t, filasDe(t), defRankings).filter((r) => r.puestos[0]?.puesto === 1);
  if (!lista.length) return null;
  return (
    <section class="panel" aria-labelledby="lider-t">
      <div class="panel-cab">
        <h2 id="lider-t">Quién va primero</h2>
        <a class="boton-texto" href={enlaceTema(t)}>
          Ver los rankings
        </a>
      </div>
      <ul class="panel-cuerpo lideres">
        {lista.map((r) => {
          const p = r.puestos[0]!;
          const empates = r.puestos.filter((x) => x.empate).length;
          return (
            <li key={r.id}>
              <p>
                <EnlaceRegistro r={{ t, f: p.f }}>{p.modelo}</EnlaceRegistro> <b>{fmtPuntaje(p.puntaje, r.unidad, r.unidad !== 'puntos', r.dec)}</b>
              </p>
              <p class="chica">
                <span class="fuerte">{r.id}.</span> {r.mide}{' '}
                <span class="tenue">
                  {fmtFecha(r.fecha)}
                  {empates > 0 && `, en empate técnico con ${empates === 1 ? 'otro' : `otros ${empates}`}`}
                </span>
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function QueCambio() {
  // Las filtraciones tienen su propio bloque: aquí solo va lo confirmado.
  const pasan = new Map(confirmados.map((t) => [t.id, new Set(filasDe(t))]));
  const lista = novedades(confirmados).filter((n) => pasan.get(n.t.id)!.has(n.f) && diasEntre(n.fecha, fechaDatos) <= DIAS_NUEVO);
  if (!lista.length) return null;
  const nuevos = lista.filter((n) => n.tipo === 'nuevo').length;
  // Una muestra variada: a lo más dos por tema.
  const porTema = new Map<string, number>();
  const muestra = lista
    .filter((n) => {
      const k = (porTema.get(n.t.id) || 0) + 1;
      porTema.set(n.t.id, k);
      return k <= 2;
    })
    .slice(0, 5);
  const [desde, hasta] = [muestra[muestra.length - 1]!.fecha, muestra[0]!.fecha];
  const cuando = desde === hasta ? `el ${sinAnio(hasta)}` : `entre el ${desde.slice(0, 7) === hasta.slice(0, 7) ? Number(desde.slice(8)) : sinAnio(desde)} y el ${sinAnio(hasta)}`;
  return (
    <section class="panel" aria-labelledby="nov-t">
      <div class="panel-cab">
        <h2 id="nov-t">Qué cambió {cuando}</h2>
        <a class="boton-texto" href={enlace({ vista: 'novedades' })}>
          Ver {enLista([nuevos ? plural(nuevos, 'nuevo', 'nuevos') : '', lista.length - nuevos ? plural(lista.length - nuevos, 'actualizado', 'actualizados') : ''].filter(Boolean))}
        </a>
      </div>
      <ul class="panel-cuerpo novedades-resumen">
        {muestra.map((n) => (
          <li key={claveRegistro(n)}>
            <EnlaceRegistro r={n}>{tituloNoticia(n.t, n.f)}</EnlaceRegistro>
            <p class="chica">
              <span class={`novedad ${n.tipo}`}>{n.tipo === 'nuevo' ? 'Nuevo' : 'Actualizado'}</span>{' '}
              <span class="tenue">
                {fmtFecha(n.fecha)}, {n.t.titulo}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}

const FIABLES: Record<string, number> = { Alta: 0, Media: 1, Baja: 2 };

/** Lo que se rumorea: qué se dice a la izquierda; quién lo dice y cuánto creerle, a la derecha. */
function Filtraciones({ t, ancla }: { t: Tema; ancla: RefObject<HTMLElement | null> }) {
  const filas = pendientes(filasDe(t)).sort((a, b) => (FIABLES[String(a.fiabilidad)] ?? 3) - (FIABLES[String(b.fiabilidad)] ?? 3) || String(b.fecha).localeCompare(String(a.fecha)));
  const { visibles, faltan, abrir } = useMas(filas, 5, t.id);
  if (!filas.length) return null;
  return (
    <section class="seccion" aria-labelledby="fil-t" ref={ancla} tabIndex={-1}>
      <div class="seccion-cab">
        <h2 id="fil-t">Filtraciones, sin confirmar</h2>
        <a class="boton-texto" href={enlaceTema(t)}>
          Ver todas y cómo terminaron
        </a>
      </div>
      <ul class="panel dolores sin-confirmar">
        {visibles.map((f) => (
          <li key={f.__i}>
            <div>
              <p>
                <EnlaceRegistro r={{ t, f }}>{nombreFila(t, f)}</EnlaceRegistro> <Novedad f={f} />
              </p>
              {!vacio(f.que_se_dice) && <p class="chica lineas-3">{String(f.que_se_dice)}</p>}
            </div>
            <div>
              <Marca t={t} f={f} />
              {!vacio(f.quien_lo_dice) && <p class="chica">Lo dice: {String(f.quien_lo_dice)}</p>}
            </div>
          </li>
        ))}
        {faltan > 0 && (
          <li class="mas">
            <button type="button" class="boton chico" onClick={abrir}>
              Ver las {faltan} que faltan
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}

/** Dos temas que se siguen de cerca, lado a lado, con sus tres últimos hechos. */
function LadoALado({ lista }: { lista: Tema[] }) {
  return (
    <section class="seccion" aria-labelledby="lado-t">
      <div class="seccion-cab">
        <h2 id="lado-t">{enLista(lista.map((t) => t.titulo))}, de cerca</h2>
      </div>
      <div class="tecnica">
        {lista.map((t) => (
          <article key={t.id} class="panel">
            <h3>
              <Icono n={t.icono} t={20} />
              <a href={enlaceTema(t)}>{t.titulo}</a>
            </h3>
            {t.panel && <p>{t.panel.hoy}</p>}
            <ul class="ultimos">
              {[...filasDe(t)]
                .sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)) || a.__i - b.__i)
                .slice(0, 3)
                .map((f) => (
                  <li key={f.__i}>
                    <span class="chica tenue">{fmtDia(f.fecha)}</span>
                    <span>
                      <EnlaceRegistro r={{ t, f }}>{nombreFila(t, f)}</EnlaceRegistro> <Novedad f={f} />
                    </span>
                  </li>
                ))}
            </ul>
            {t.panel && <Importa t={t.panel.importa} />}
            <p>
              <a class="boton chico" href={enlaceTema(t)}>
                Ver las {t.filas.length} noticias
              </a>
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

const sitios = biblioteca(temas, fichas, catalogo);
const nEnlaces = sitios.reduce((s, x) => s + x.enlaces.length, 0);

export function Inicio() {
  const id = useId();
  const ancla = useRef<HTMLElement>(null);
  const modelos = temaDe('modelos');
  const apagados = temaDe('apagados');
  const filtraciones = temaDe('filtraciones');
  const calendario = temaDe('calendario');
  const rankings = temaDe('rankings');
  const deCerca = [temaDe('nvidia'), temaDe('musk')].filter((t): t is Tema => !!t && filasDe(t).length > 0);
  const filasM = modelos ? filasDe(modelos) : [];
  const filasA = apagados ? filasDe(apagados) : [];
  const filas = modelosPorEstado(modelos, filasM, apagados, filasA);
  const [pedida, setPedida] = useState('Disponible');
  const fila = filas.find((e) => e.estado === pedida) || filas.find((e) => e.encendido) || filas[0];
  const campo = calendario && Object.keys(calendario.campos).find((k) => calendario.campos[k]!.tipo === 'fecha');
  const ev = calendario && campo ? eventosDe(calendario, filasDe(calendario), campo).filter((e) => e.iso >= hoy) : [];
  const filtrando = hayGlobales(filtros.value);
  const irAFiltraciones = () => {
    ancla.current?.scrollIntoView({ block: 'start' });
    ancla.current?.focus({ preventScroll: true });
  };

  return (
    <>
      <section class="portada bajo-tierra">
        <div class="portada-caja">
          <div class="portada-texto">
            <h1 tabIndex={-1}>Qué cambió en IA</h1>
            <p class="portada-frase">{frase(semana(filasM, filasA, fechaDatos), ev[0])}</p>
            {calendario && ev.length > 0 && (
              <ol class="portada-fechas" aria-label="Próximas fechas fijas">
                {ev.slice(0, 3).map((e) => (
                  <li key={e.f.__i}>
                    <EnlaceRegistro r={{ t: calendario, f: e.f }}>
                      <b>{fmtDia(e.iso)}</b>
                      <span class="lineas-2">{nombreFila(calendario, e.f).replace(/\.$/, '')}</span>
                    </EnlaceRegistro>
                  </li>
                ))}
              </ol>
            )}
          </div>
          {filas.length > 0 ? (
            <Rack filas={filas} dudosos={filtraciones ? modelosFiltrados(filasDe(filtraciones)) : []} temaDudoso={filtraciones} elegida={fila?.estado || ''} onElegir={setPedida} onFiltrados={irAFiltraciones} idPanel={id} />
          ) : (
            filtrando && (
              <div class="portada-vacia">
                <p>Ningún modelo pasa los filtros de arriba.</p>
                <button type="button" class="boton" onClick={() => quitarFiltros(null)}>
                  Quitar filtros
                </button>
              </div>
            )
          )}
        </div>
      </section>
      <div class="pagina">
        {fila && (
          <LimiteError nombre="Modelos" clave={fila.estado}>
            <Modelos e={fila} id={id} />
          </LimiteError>
        )}
        <div class="seccion dos">
          <div class="pila">
            {calendario && (
              <LimiteError nombre="Lo que viene">
                <Agenda t={calendario} ev={ev} />
              </LimiteError>
            )}
            <LimiteError nombre="Qué cambió">
              <QueCambio />
            </LimiteError>
          </div>
          {rankings && (
            <LimiteError nombre="Quién va primero">
              <QuienVaPrimero t={rankings} />
            </LimiteError>
          )}
        </div>
        {filtraciones && (
          <LimiteError nombre="Filtraciones">
            <Filtraciones t={filtraciones} ancla={ancla} />
          </LimiteError>
        )}
        {deCerca.length > 0 && (
          <LimiteError nombre="De cerca">
            <LadoALado lista={deCerca} />
          </LimiteError>
        )}
        {!temas.length && <Vacio titulo="No hay temas para mostrar">Agrega un archivo JSON en data/topics y vuelve a armar el dashboard.</Vacio>}
        <footer class="pagina-pie chica">
          <p>
            Datos al {fmtFechaLarga(fechaDatos)}
            {diasEntre(fechaDatos, hoy) > DIAS_NUEVO ? `, ${relativo(fechaDatos, hoy)}: conviene actualizarlos antes de usarlos` : ''}. {fmtNum(totalConfirmados)} registros en {confirmados.length} temas
            {totalSinConfirmar > 0 && `, más ${plural(totalSinConfirmar, 'filtración', 'filtraciones')} aparte`}, respaldados por <a href={enlace({ vista: 'fuentes' })}>{fmtNum(nEnlaces)} enlaces de {sitios.length} sitios</a>. La página funciona sin internet y no se actualiza sola.
          </p>
        </footer>
      </div>
    </>
  );
}
