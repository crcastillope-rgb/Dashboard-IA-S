// Todo lo que se sabe de un registro, en el orden en que sirve: qué es, por qué te importa, los datos y de dónde salió.
import type { ComponentChildren } from 'preact';
import { useMemo } from 'preact/hooks';
import type { Cambio, Registro, Valor } from '../nucleo/tipos.ts';
import { claveRegistro } from '../nucleo/buscar.ts';
import { relacionados } from '../nucleo/entidades.ts';
import { avisoVencido, partesFicha, resumen } from '../nucleo/ficha.ts';
import type { Dato } from '../nucleo/ficha.ts';
import { fuentesDe } from '../nucleo/fuentes.ts';
import { cambioSolo, nombreFila, origen } from '../nucleo/tema.ts';
import { comparar } from '../nucleo/texto.ts';
import { fmtFechaLarga, vacio } from '../nucleo/util.ts';
import { catalogo, indice, registroPorClave } from '../datos.ts';
import { copiar, enlaceTema, hoy } from '../estado.ts';
import { alternarGuardado, estaGuardado } from '../lista.ts';
import { EnlaceRegistro, Estado, Fiabilidad, ListaFuentes, Novedad, SinConfirmar, Texto } from './basicos.tsx';
import { Icono } from './Icono.tsx';

/** Un dato de la hoja: su nombre a la izquierda y el contenido a la derecha. */
function Renglon({ titulo, children, clase = '', icono }: { titulo: string; children: ComponentChildren; clase?: string; icono?: string }) {
  return (
    <section class={`renglon ${clase}`}>
      <h3>
        {icono && <Icono n={icono} t={16} />}
        {titulo}
      </h3>
      <div>{children}</div>
    </section>
  );
}

function Largo({ d, propia, icono }: { d: Dato; propia: string | null; icono?: string }) {
  return (
    <Renglon titulo={d.def.etiqueta} icono={icono} clase={icono ? 'con-luz' : ''}>
      <p>
        <Texto t={d.texto} propia={propia} />
      </p>
    </Renglon>
  );
}

function Diferencia({ antes, ahora }: { antes: Valor; ahora: Valor }) {
  if (vacio(antes)) return <dd><ins>{String(ahora ?? '')}</ins></dd>;
  const partes = comparar(String(antes), String(ahora ?? ''));
  if (partes) return <dd>{partes.map((p) => (p.c === 'igual' ? p.t : p.c === 'fuera' ? <del>{p.t}</del> : <ins>{p.t}</ins>))}</dd>;
  return (
    <>
      <dd class="antes">
        <span>Antes</span> {String(antes)}
      </dd>
      <dd class="ahora">
        <span>Ahora</span> {String(ahora ?? '')}
      </dd>
    </>
  );
}

/** Antes y ahora de un registro actualizado, con las palabras que cambiaron. */
export function Cambios({ r, cambio }: { r: Registro; cambio: Cambio }) {
  return (
    <div class="cambios">
      {cambio.nota && <p>{cambio.nota}</p>}
      <dl>
        {Object.entries(cambio.campos).map(([k, { antes, ahora }]) => (
          <div key={k}>
            <dt>{r.t.campos[k]?.etiqueta || k}</dt>
            <Diferencia antes={antes} ahora={ahora} />
          </div>
        ))}
      </dl>
    </div>
  );
}

function Relacionados({ lista }: { lista: Registro[] }) {
  return (
    <ul class="otros">
      {lista.map((o) => (
        <li key={claveRegistro(o)}>
          <EnlaceRegistro r={o}>
            <Icono n={o.t.icono} t={18} />
            <span>
              <span class="lineas-2">{nombreFila(o.t, o.f)}</span>
              <span class="chica tenue">
                {o.t.titulo} {o.t.sinConfirmar && <SinConfirmar />}
              </span>
            </span>
          </EnlaceRegistro>
        </li>
      ))}
    </ul>
  );
}

/** «huggingface.co/deepseek-ai/…»: la dirección, sin lo que no dice nada. */
const direccion = (u: string): string => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

interface Props {
  r: Registro;
  /** Nivel del título: 2 en el panel lateral, 3 dentro de una página. */
  idTitulo?: string;
  conTema?: boolean;
  /** Entidad de la página donde está la ficha: no se enlaza a sí misma. */
  propia?: string | null;
}

export function Ficha({ r: pedido, idTitulo, conTema = false, propia = null }: Props) {
  // Una fila prestada («Modelos abiertos», «Lo que viene») abre el registro de su tema.
  const r = origen(pedido);
  const { t, f } = r;
  const p = useMemo(() => partesFicha(t, f), [t, f]);
  const fuentes = useMemo(() => fuentesDe(t, f, catalogo), [t, f]);
  const otros = useMemo(() => relacionados(indice, t, f, 6), [t, f]);
  const guardado = estaGuardado(r);
  const cambio = (f.cambios as Cambio | undefined) || null;
  const vencio = cambioSolo(f);
  // Lo confirmado y lo filtrado van en listas distintas.
  const firmes = otros.filter((o) => !o.t.sinConfirmar);
  const dudosos = otros.filter((o) => o.t.sinConfirmar);

  return (
    <article class={`ficha${t.sinConfirmar ? ' dudosa' : ''}`} aria-labelledby={idTitulo} key={claveRegistro(r)}>
      <header class="ficha-cab">
        <h2 id={idTitulo} tabIndex={-1}>
          {nombreFila(t, f)}
        </h2>
        <div class="ficha-marcas">
          {t.sinConfirmar && <SinConfirmar />}
          {p.estado && <Estado {...p.estado} />}
          {p.fiabilidad && <Fiabilidad {...p.fiabilidad} />}
          <Novedad f={f} />
          {(conTema || t !== pedido.t) && (
            <a class="ficha-tema" href={enlaceTema(t)}>
              <Icono n={t.icono} t={16} />
              {t.titulo}
            </a>
          )}
        </div>
        <div class="ficha-acciones no-imprimir">
          <button type="button" class="boton chico" aria-pressed={guardado} onClick={() => alternarGuardado(r, hoy)}>
            <Icono n={guardado ? 'listo' : 'aumentar'} t={16} />
            {guardado ? 'En Mi lista' : 'Guardar en Mi lista'}
          </button>
          <button type="button" class="boton chico" onClick={() => copiar(resumen(t, f, fuentes.map((x) => x.url)), 'Resumen copiado: pégalo en un correo o en un chat')}>
            <Icono n="copiar" t={16} />
            Copiar resumen
          </button>
        </div>
      </header>

      {p.importa.map((d) => (
        <section class="importa" key={d.campo}>
          <h3>
            <Icono n="lampara" t={18} />
            {d.def.etiqueta}
          </h3>
          <p>
            <Texto t={d.texto} propia={propia} />
          </p>
        </section>
      ))}

      {p.cortos.length + p.enlaces.length + p.registros.length > 0 && (
        <dl class="datos">
          {p.cortos.map((d) => (
            <div key={d.campo}>
              <dt>{d.def.etiqueta}</dt>
              {d.falta ? (
                <dd class="falta">{d.texto}</dd>
              ) : (
                <dd>
                  <Texto t={d.texto} propia={propia} />
                </dd>
              )}
            </div>
          ))}
          {p.enlaces.map((d) => (
            <div key={d.campo}>
              <dt>{d.def.etiqueta}</dt>
              <dd class="direccion">
                <a href={d.texto} target="_blank" rel="noopener noreferrer">
                  {direccion(d.texto)}
                </a>
              </dd>
            </div>
          ))}
          {p.registros.map((d) => {
            const o = registroPorClave(d.texto);
            return o ? (
              <div key={d.campo}>
                <dt>{d.def.etiqueta}</dt>
                <dd>
                  <EnlaceRegistro r={o}>{nombreFila(o.t, o.f)}</EnlaceRegistro>
                </dd>
              </div>
            ) : null;
          })}
        </dl>
      )}

      {p.largos.length + p.lampara.length > 0 && (
        <div class="grupo">
          {p.largos.map((d) => (
            <Largo key={d.campo} d={d} propia={propia} />
          ))}
          {p.lampara.map((d) => (
            <Largo key={d.campo} d={d} propia={propia} icono="lampara" />
          ))}
        </div>
      )}

      <div class="grupo">
        {vencio && (
          <Renglon titulo="Ojo con la fecha">
            <p>{avisoVencido(vencio)}</p>
          </Renglon>
        )}
        {cambio && (
          <Renglon titulo={`Qué cambió el ${fmtFechaLarga(cambio.fecha)}`}>
            <Cambios r={r} cambio={cambio} />
          </Renglon>
        )}
        <Renglon titulo={fuentes.length === 1 ? 'Fuente' : 'Fuentes'}>
          <ListaFuentes fuentes={fuentes} />
          {(p.notaFuente || p.revisado) && (
            <p class="chica tenue ficha-revisado">
              {p.notaFuente} {p.revisado && `Revisado el ${fmtFechaLarga(p.revisado)}.`}
            </p>
          )}
        </Renglon>
      </div>

      {otros.length > 0 && (
        <div class="grupo no-imprimir">
          {firmes.length > 0 && (
            <Renglon titulo="Relacionado en otros temas">
              <Relacionados lista={firmes} />
            </Renglon>
          )}
          {dudosos.length > 0 && (
            <Renglon titulo="Filtraciones relacionadas">
              <Relacionados lista={dudosos} />
            </Renglon>
          )}
        </div>
      )}
    </article>
  );
}
