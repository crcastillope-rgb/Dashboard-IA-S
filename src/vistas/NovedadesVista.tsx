// Historial de lo que se agregó y lo que cambió, con el antes y el después.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import { claveRegistro } from '../nucleo/buscar.ts';
import type { Novedad as TNovedad } from '../nucleo/novedades.ts';
import { novedades } from '../nucleo/novedades.ts';
import { partesFicha, textoPrincipal } from '../nucleo/ficha.ts';
import { tituloNoticia } from '../nucleo/tema.ts';
import { fmtFechaLarga, plural, relativo } from '../nucleo/util.ts';
import { confirmados, sinConfirmar } from '../datos.ts';
import { filasDe, hoy, quitarFiltros } from '../estado.ts';
import { EnlaceRegistro, Importa, Marca, SinConfirmar, Texto, Vacio } from '../componentes/basicos.tsx';
import { Cambios } from '../componentes/Ficha.tsx';
import { Icono } from '../componentes/Icono.tsx';

function Item({ n }: { n: TNovedad }) {
  const p = partesFicha(n.t, n.f);
  const texto = textoPrincipal(p);
  return (
    <li>
      <span class={`novedad ${n.tipo}`}>{n.tipo === 'nuevo' ? 'Nuevo' : 'Actualizado'}</span>
      <div>
        <p class="nov-titulo">
          <EnlaceRegistro r={n}>{tituloNoticia(n.t, n.f)}</EnlaceRegistro>
        </p>
        <p class="chica tenue">
          <Icono n={n.t.icono} t={15} /> {n.t.titulo} {n.t.sinConfirmar && <SinConfirmar />}
        </p>
        {n.cambio ? (
          <Cambios r={n} cambio={n.cambio} />
        ) : (
          <>
            <Marca t={n.t} f={n.f} />
            {texto && (
              <p class="lineas-3">
                <Texto t={texto.texto} enlazar={false} />
              </p>
            )}
            {p.importa[0] && <Importa t={p.importa[0].texto} />}
          </>
        )}
      </div>
    </li>
  );
}

type Cual = '' | 'nuevo' | 'actualizado' | 'filtraciones';

export function NovedadesVista() {
  const [cual, setCual] = useState<Cual>('');
  const todos = [...confirmados, ...sinConfirmar];
  const pasan = new Map(todos.map((t) => [t.id, new Set(filasDe(t))]));
  const visibles = (temas: typeof todos) => novedades(temas).filter((n) => pasan.get(n.t.id)!.has(n.f));
  // Las filtraciones parten ocultas y tienen su propio botón: no se mezclan con lo confirmado.
  const firmes = visibles(confirmados);
  const dudosas = visibles(sinConfirmar);
  const lista = cual === 'filtraciones' ? dudosas : firmes.filter((n) => !cual || n.tipo === cual);
  const fechas = [...new Set(lista.map((n) => n.fecha))];
  const cuenta = (x: string) => firmes.filter((n) => n.tipo === x).length;
  const Boton = ({ c, children }: { c: Cual; children: ComponentChildren }) => (
    <button type="button" aria-pressed={cual === c} onClick={() => setCual(c)}>
      {children}
    </button>
  );
  return (
    <div class={`pagina${cual === 'filtraciones' ? ' dudosa' : ''}`}>
      <header class="pagina-cab">
        <h1 tabIndex={-1}>Novedades</h1>
        <p class="pagina-desc">Lo nuevo, por el día en que pasó, y lo que cambió en cada revisión. En los registros actualizados se ve tachado lo que decía antes.</p>
      </header>
      <div class="barra-filtros quieta">
        <div class="barra-filtros-fila">
          <div class="opciones" role="group" aria-label="Qué novedades mostrar">
            <Boton c="">Todas ({firmes.length})</Boton>
            <Boton c="nuevo">Nuevas ({cuenta('nuevo')})</Boton>
            <Boton c="actualizado">Actualizadas ({cuenta('actualizado')})</Boton>
          </div>
          {(dudosas.length > 0 || cual === 'filtraciones') && (
            <button type="button" class="boton chico sin-confirmar" aria-pressed={cual === 'filtraciones'} onClick={() => setCual(cual === 'filtraciones' ? '' : 'filtraciones')}>
              <Icono n="oreja" t={16} />
              Filtraciones, sin confirmar ({dudosas.length})
            </button>
          )}
        </div>
      </div>
      {!lista.length && (
        <div class="panel">
          <Vacio titulo={cual === 'actualizado' && firmes.length ? 'Todavía no hay registros actualizados' : 'No hay novedades con estos filtros'}>
            {cual === 'actualizado' && firmes.length ? (
              <p>Es la primera edición. Desde la próxima, aquí se verá qué cambió, con el antes y el después.</p>
            ) : (
              <button type="button" class="boton" onClick={() => quitarFiltros(null)}>
                Quitar filtros
              </button>
            )}
          </Vacio>
        </div>
      )}
      {fechas.map((f) => {
        const del = lista.filter((n) => n.fecha === f);
        return (
          <section class="seccion" key={f}>
            <div class="seccion-cab">
              <h2>{fmtFechaLarga(f)}</h2>
              <p>
                {plural(del.length, 'registro', 'registros')}, {relativo(f, hoy)}
              </p>
            </div>
            <ul class="panel novedades">
              {del.map((n) => (
                <Item key={claveRegistro(n)} n={n} />
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
