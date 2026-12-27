// Menú lateral. Es un rack de servidores: el equipo encendido, en amarillo, cuelga del cable que sale del chip y baja
// hasta la parte que se está mirando.
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Tema } from '../nucleo/tipos.ts';
import type { Ruta } from '../nucleo/ruta.ts';
import { hayGlobales } from '../nucleo/filtros.ts';
import { DIAS_NUEVO, recientes } from '../nucleo/novedades.ts';
import { confirmados, temas } from '../datos.ts';
import { enlace, enlaceTema, filasDe, filtros, hoy, ruta } from '../estado.ts';
import { miLista } from '../lista.ts';
import { Icono } from './Icono.tsx';

const nuevas = recientes(temas, hoy);
const conNovedad = new Set(nuevas.map((n) => n.t.id));
/** Las filtraciones no suman en el número de novedades. */
const nNuevas = nuevas.filter((n) => confirmados.includes(n.t)).length;

const categorias = [...new Set(temas.map((t) => t.categoria))];

const activa = (r: Ruta): string => (r.vista === 'tema' ? `t/${r.id}` : r.vista === 'entidad' ? 'directorio' : r.vista);

function Item({ clave, href, icono, texto, n, nTitulo, nuevo, apagado, dudoso }: { clave: string; href: string; icono: string; texto: string; n?: number | string; nTitulo?: string; nuevo?: boolean; apagado?: boolean; dudoso?: boolean }) {
  const actual = activa(ruta.value) === clave;
  return (
    <li>
      <a class={`nav-item${apagado ? ' apagado' : ''}${dudoso ? ' dudoso' : ''}`} href={href} aria-current={actual ? 'page' : undefined} data-nav={clave}>
        <Icono n={icono} t={18} />
        <span class="nav-texto">{texto}</span>
        {n != null && n !== '' && (
          <span class={`nav-n${nuevo ? ' con-novedad' : ''}`} title={nTitulo}>
            {n}
          </span>
        )}
      </a>
    </li>
  );
}

function ItemTema({ t }: { t: Tema }) {
  const filtrando = hayGlobales(filtros.value);
  const n = filtrando ? filasDe(t).length : t.filas.length;
  return <Item clave={`t/${t.id}`} href={enlaceTema(t)} icono={t.icono} texto={t.titulo} n={n} nTitulo={`${filtrando ? `${n} de ${t.filas.length} registros con los filtros de arriba` : `${n} registros`}${conNovedad.has(t.id) ? `. Tiene novedades de los últimos ${DIAS_NUEVO} días` : ''}`} nuevo={conNovedad.has(t.id)} apagado={filtrando && n === 0} dudoso={t.sinConfirmar} />;
}

export function Lateral({ id, inerte }: { id: string; inerte: boolean }) {
  const cont = useRef<HTMLElement>(null);
  const clave = activa(ruta.value);

  useLayoutEffect(() => {
    const caja = cont.current!;
    const mover = () => {
      const a = caja.querySelector<HTMLElement>(`[data-nav="${CSS.escape(clave)}"]`);
      if (!a) return;
      const r = a.getBoundingClientRect();
      const c = caja.getBoundingClientRect();
      // El equipo encendido se mide desde donde empieza el rack: en el celular el menú deja espacio arriba para la cabecera.
      const y = r.top - caja.firstElementChild!.getBoundingClientRect().top + r.height / 2;
      caja.style.setProperty('--jaula', `${Math.round(y)}px`);
      if (r.top < c.top + 40 || r.bottom > c.bottom - 40) caja.scrollTo({ top: Math.max(0, r.top - c.top + caja.scrollTop - c.height / 2) });
    };
    mover();
    // La letra llega un instante después y puede cambiar el alto de los nombres.
    document.fonts?.ready.then(mover);
    const ro = new ResizeObserver(mover);
    ro.observe(caja.firstElementChild!);
    return () => ro.disconnect();
  }, [clave]);

  return (
    <aside class="lateral" ref={cont} id={id} inert={inerte}>
      <div class="lateral-cont">
        <div class="pique" aria-hidden="true">
          <span class="cable" />
          <span class="jaula" />
        </div>
        <nav aria-label="Secciones">
          <ul>
            <Item clave="inicio" href={enlace({ vista: 'inicio' })} icono="inicio" texto="Inicio" />
            <Item clave="novedades" href={enlace({ vista: 'novedades' })} icono="novedad" texto="Novedades" n={nNuevas || ''} nuevo nTitulo={`Registros nuevos o actualizados en los últimos ${DIAS_NUEVO} días`} />
            <Item clave="directorio" href={enlace({ vista: 'directorio' })} icono="edificio" texto="Empresas y modelos" />
            <Item clave="lista" href={enlace({ vista: 'lista' })} icono="lista" texto="Mi lista" n={miLista.value.length || ''} nTitulo="Registros guardados" />
          </ul>
          {categorias.map((c) => (
            <section key={c}>
              <h2>{c}</h2>
              <ul>
                {temas.filter((t) => t.categoria === c).map((t) => (
                  <ItemTema key={t.id} t={t} />
                ))}
              </ul>
            </section>
          ))}
          <section>
            <h2>Respaldo</h2>
            <ul>
              <Item clave="fuentes" href={enlace({ vista: 'fuentes' })} icono="fuentes" texto="Fuentes" />
            </ul>
          </section>
        </nav>
      </div>
    </aside>
  );
}
