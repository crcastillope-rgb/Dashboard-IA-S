// Línea de tiempo: una franja por semanas o meses para ver dónde se junta todo y, si hay fechas por venir, la lista en orden.
import { useState } from 'preact/hooks';
import type { Fila, Tema } from '../nucleo/tipos.ts';
import { claveRegistro } from '../nucleo/buscar.ts';
import { nombreFila, SIN_DATO } from '../nucleo/tema.ts';
import { fmtFecha, norm, relativo, vacio } from '../nucleo/util.ts';
import { filasDe, hoy } from '../estado.ts';
import { EnlaceRegistro, Novedad } from '../componentes/basicos.tsx';
import { coloresDe } from './color.ts';
import type { PropsGrafico } from './graficos.tsx';
import type { Evento } from '../nucleo/tiempo.ts';
import { esExacta, eventosDe, tramosDe } from '../nucleo/tiempo.ts';

function Franja({ t, ev, color }: { t: Tema; ev: Evento[]; color: (f: Fila) => string }) {
  const tramos = tramosDe(ev, hoy);
  return (
    // Es un resumen para el mouse: con teclado o lector de pantalla se usan las listas de abajo, que llevan a lo mismo.
    <div class="franja" aria-hidden="true">
      {tramos.map((x) => (
        <div key={x.clave} class={`franja-tramo${x.actual ? ' actual' : ''}${x.clave[0] === 'y' ? ' largo' : ''}`}>
          <span class="franja-puntos">
            {x.ev.map((e) => (
              <EnlaceRegistro key={e.f.__i} r={{ t, f: e.f }} clase="franja-punto" tabIndex={-1} data-globo={`${e.cuando}: ${nombreFila(t, e.f)}`} color={color(e.f)}>
                {''}
              </EnlaceRegistro>
            ))}
          </span>
          <span class="franja-et">
            {x.et}
            {x.anio && <b>{x.anio}</b>}
          </span>
        </div>
      ))}
    </div>
  );
}

export function Hito({ t, e, titulo, detalle, color }: { t: Tema; e: Evento; titulo?: string; detalle?: string; color?: string }) {
  const pasado = e.iso < hoy;
  return (
    <li class={`hito${pasado ? ' pasado' : ''}`}>
      <span class="hito-fecha">
        <b>{esExacta(e.cuando) && !/\d[–-]\d/.test(e.cuando) ? fmtFecha(e.iso) : e.cuando}</b>
        <span>{esExacta(e.cuando) ? relativo(e.iso, hoy) : pasado ? '' : 'fecha aproximada'}</span>
      </span>
      <span class="hito-marca" style={color ? { '--c': color } : undefined} aria-hidden="true" />
      <span class="hito-texto">
        <EnlaceRegistro r={{ t, f: e.f }}>{titulo || nombreFila(t, e.f)}</EnlaceRegistro> <Novedad f={e.f} />
        {detalle && <span class="hito-detalle">{detalle}</span>}
      </span>
    </li>
  );
}

export function Linea({ t, v }: PropsGrafico) {
  const [conPasado, setConPasado] = useState(false);
  const [todo, setTodo] = useState(false);
  const campo = v.fecha!;
  const ev = eventosDe(t, filasDe(t), campo);
  if (!ev.length) return <p class="tenue">Ninguna fecha pasa los filtros actuales.</p>;
  const cat = v.color && t.campos[v.color] ? v.color : null;
  const colorValor = cat ? coloresDe(t, cat) : null;
  const color = (f: Fila) => (colorValor ? colorValor(vacio(f[cat!]) ? SIN_DATO : String(f[cat!])) : 'var(--marca)');
  const futuros = ev.filter((e) => e.iso >= hoy);
  const pasados = ev.filter((e) => e.iso < hoy);
  // Si todo ya pasó basta con la franja: los registros están completos más abajo, en el mismo orden.
  const soloPasado = !futuros.length;
  const base = conPasado ? ev : futuros;
  const enFranja = soloPasado || conPasado ? ev : futuros;
  // La lista completa está más abajo: aquí van las más cercanas.
  const limite = 8;
  const lista = todo || base.length <= limite + 2 ? base : base.slice(0, limite);
  const anios = [...new Set(lista.map((e) => e.iso.slice(0, 4)))];
  // Junto a la fecha va de qué es y de qué empresa.
  const detalle = (f: Fila) => [cat ? f[cat] : null, f.empresa].filter((x) => !vacio(x) && norm(x) !== norm(nombreFila(t, f))).map((x) => String(x).replace(/\s*\|\s*/g, ' y ')).join(', ');
  return (
    <div class="linea-tiempo">
      {(v.span >= 8 || soloPasado) && <Franja t={t} ev={enFranja} color={color} />}
      {cat && (
        <ul class="linea-clave chica" aria-label="Colores">
          {[...new Set(enFranja.map((e) => (vacio(e.f[cat]) ? SIN_DATO : String(e.f[cat]))))].map((x) => (
            <li key={x}>
              <i style={{ background: colorValor!(x) }} />
              {x}
            </li>
          ))}
        </ul>
      )}
      {!soloPasado && pasados.length > 0 && !conPasado && (
        <button type="button" class="boton-texto chica" onClick={() => setConPasado(true)}>
          Ver {pasados.length === 1 ? 'la fecha anterior' : `las ${pasados.length} anteriores`} a hoy
        </button>
      )}
      {!soloPasado && (
        <ol class="hitos">
          {anios.map((a) => (
            <li key={a} class="hitos-anio">
              <h3>{a}</h3>
              <ol>
                {lista
                  .filter((e) => e.iso.startsWith(a))
                  .map((e) => (
                    <Hito key={claveRegistro({ t, f: e.f })} t={t} e={e} titulo={v.etiqueta && !vacio(e.f[v.etiqueta]) ? String(e.f[v.etiqueta]) : undefined} detalle={detalle(e.f)} color={color(e.f)} />
                  ))}
              </ol>
            </li>
          ))}
        </ol>
      )}
      {lista.length < base.length && (
        <button type="button" class="boton chico no-imprimir" onClick={() => setTodo(true)}>
          Ver las {base.length - lista.length} que siguen
        </button>
      )}
    </div>
  );
}
