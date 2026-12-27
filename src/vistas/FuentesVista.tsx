// De dónde sale cada dato: biblioteca de enlaces por sitio, qué tan sólidos son y qué conviene confirmar.
import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';
import type { TipoFuente } from '../nucleo/tipos.ts';
import { claveRegistro } from '../nucleo/buscar.ts';
import { biblioteca, camposFuente, fuentesDe, porConfirmar, TIPOS_FUENTE, tituloDeUrl } from '../nucleo/fuentes.ts';
import { nombreFila, propias } from '../nucleo/tema.ts';
import { fmtFechaLarga, fmtNum, norm, plural } from '../nucleo/util.ts';
import { catalogo, confirmados, fechaDatos, fichas, indice, temas } from '../datos.ts';
import { enlaceEntidad } from '../estado.ts';
import { EnlaceRegistro, Estado, Marcado, SinConfirmar, useMas, Vacio } from '../componentes/basicos.tsx';
import { Icono } from '../componentes/Icono.tsx';

const sitios = biblioteca(temas, fichas, catalogo);
const dudosos = porConfirmar(temas, catalogo);
const porTipo = TIPOS_FUENTE.map((t) => ({ t, n: sitios.filter((s) => s.tipo === t).reduce((a, s) => a + s.enlaces.length, 0), sitios: sitios.filter((s) => s.tipo === t).length })).filter((x) => x.n);
const total = porTipo.reduce((s, x) => s + x.n, 0);

const respaldos = (() => {
  let con = 0;
  let solidas = 0;
  let dos = 0;
  for (const t of confirmados) {
    if (!camposFuente(t).length) continue;
    for (const f of propias(t)) {
      const fs = fuentesDe(t, f, catalogo);
      con++;
      if ((fs[0]?.peso || 0) >= 5) solidas++;
      if (new Set(fs.map((x) => x.dominio)).size > 1) dos++;
    }
  }
  return { con, solidas, dos };
})();

const COLOR: Record<TipoFuente, string> = { oficial: 'var(--s1)', tecnica: 'var(--s3)', especializada: 'var(--s7)', prensa: 'var(--s4)', directorio: 'var(--s2)', otra: 'var(--s0)' };

/** Qué quiere decir cada valor de «Certeza». */
const CERTEZAS: { marca: ComponentChildren; que: string }[] = [
  { marca: <Estado texto="Confirmado" tono="ok" />, que: 'Lo prueba un documento oficial, un producto que ya se puede usar o una prueba independiente.' },
  { marca: <Estado texto="Lo dice la empresa" />, que: 'Solo está la palabra del interesado: un anuncio, una promesa o una cifra propia.' },
  { marca: <Estado texto="Lo dicen sus autores" />, que: 'Es un estudio que todavía no revisan otros científicos.' },
  { marca: <SinConfirmar />, que: 'Es una filtración. Vive solo en su tema, con línea discontinua, y no suma en ninguna otra cifra.' },
];

/** Lo que hay que hacer a mano, y por qué. */
const A_MANO: { t: string; d: string }[] = [
  { t: 'Decidir qué importa', d: 'Por qué te sirve una noticia y qué tan fiable es una filtración son juicios: los tiene que escribir alguien que abrió la fuente.' },
  { t: 'Leer X', d: 'Ahí aparecen muchas filtraciones y lo que promete Musk, pero exige cuenta y limita la lectura automática. Aquí se cita la nota que lo cuenta.' },
  { t: 'GitHub Trending', d: 'No tiene una vía oficial para leerlo. Se reemplaza con la búsqueda por fecha y estrellas, que no da el mismo resultado.' },
  { t: 'Artificial Analysis', d: 'Sus condiciones no permiten copiar su tabla en algo que se comparte. Por eso solo están los tres primeros, con enlace.' },
  { t: 'Terminal-Bench y SWE-bench Pro', d: 'No encontramos que ofrezcan sus datos para descargar: se leen en la página.' },
  { t: 'Medios de pago y sitios que bloquean robots', d: 'Se cita otra fuente, o se dice que no se pudo abrir.' },
  { t: 'Licencias y requisitos de un modelo', d: 'Vienen en texto libre, y cada empresa los escribe a su manera.' },
];

export function FuentesVista() {
  const [tipo, setTipo] = useState<TipoFuente | ''>('');
  const [q, setQ] = useState('');
  const n = norm(q);
  const lista = sitios.filter((s) => (!tipo || s.tipo === tipo) && (!n || norm(`${s.nombre} ${s.dominio} ${s.enlaces.map((l) => tituloDeUrl(l.url)).join(' ')}`).includes(n)));
  const { visibles, faltan, abrir } = useMas(lista, 20, `${tipo}/${n}`);
  return (
    <div class="pagina">
      <header class="pagina-cab">
        <h1 tabIndex={-1}>Fuentes</h1>
        <p class="pagina-desc">
          {fmtNum(total)} enlaces de {sitios.length} sitios. {respaldos.solidas} de {respaldos.con} registros confirmados se apoyan en una fuente oficial o técnica, y {respaldos.dos} tienen fuentes de dos o más sitios. Todas se abrieron para esta edición, del {fmtFechaLarga(fechaDatos)}.
        </p>
      </header>
      <section class="panel panel-cuerpo" aria-label="Enlaces por tipo de fuente">
        <div class="composicion">
          <div class="comp-barra" aria-hidden="true">
            {porTipo.map((x) => (
              <span key={x.t} style={{ flexGrow: x.n, background: COLOR[x.t] }} data-globo={`${catalogo.tipos[x.t].nombre}: ${plural(x.n, 'enlace', 'enlaces')}`} class={tipo === x.t ? 'elegida' : ''} onClick={() => setTipo(tipo === x.t ? '' : x.t)} />
            ))}
          </div>
          <ul class="tipos-fuente">
            {porTipo.map((x) => (
              <li key={x.t}>
                <button type="button" class="comp-item" aria-pressed={tipo === x.t} onClick={() => setTipo(tipo === x.t ? '' : x.t)}>
                  <span class="comp-et">
                    <i style={{ background: COLOR[x.t] }} />
                    {catalogo.tipos[x.t].nombre}
                  </span>
                  <span class="comp-n">{x.n}</span>
                  <span class="tipos-ayuda chica tenue">{catalogo.tipos[x.t].ayuda}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {dudosos.length > 0 && (
        <section class="seccion" aria-labelledby="conf-t">
          <div class="seccion-cab">
            <h2 id="conf-t">Conviene confirmar antes de usar</h2>
            <p>Estos {dudosos.length} registros solo se apoyan en agregadores, blogs o enciclopedias: no se encontró una fuente más sólida que se pudiera abrir.</p>
          </div>
          <ul class="panel confirmar">
            {dudosos.map(({ r }) => (
              <li key={claveRegistro(r)}>
                <EnlaceRegistro r={r}>{nombreFila(r.t, r.f)}</EnlaceRegistro>
                <span class="chica tenue">{r.t.titulo}</span>
                <span class="chica">{fuentesDe(r.t, r.f, catalogo).map((f) => f.nombre).join(', ') || 'Sin enlace'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section class="seccion" aria-labelledby="cert-t">
        <div class="seccion-cab">
          <h2 id="cert-t">Cómo leer la certeza</h2>
        </div>
        <dl class="panel explica">
          {CERTEZAS.map((x) => (
            <div key={x.que}>
              <dt>{x.marca}</dt>
              <dd>{x.que}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section class="seccion" aria-labelledby="mano-t">
        <div class="seccion-cab">
          <h2 id="mano-t">Esto no se puede automatizar</h2>
          <p>Un comando junta candidatos con su enlace, pero no publica nada. Lo demás se hace a mano, o con ayuda de un asistente, una vez por semana.</p>
        </div>
        <dl class="panel explica">
          {A_MANO.map((x) => (
            <div key={x.t}>
              <dt>{x.t}</dt>
              <dd>{x.d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section class="seccion" aria-labelledby="bib-t">
        <div class="seccion-cab">
          <h2 id="bib-t">{tipo ? `${catalogo.tipos[tipo].nombre}: ${plural(lista.length, 'sitio', 'sitios')}` : 'Todos los sitios'}</h2>
          <label class="campo-texto buscar-tema">
            <Icono n="buscar" t={16} />
            <span class="solo-lector">Buscar un sitio o una noticia</span>
            <input type="search" placeholder="Buscar un sitio o una noticia" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
          </label>
        </div>
        {lista.length ? (
          <ul class="biblioteca panel">
            {visibles.map((s) => (
              <li key={s.dominio}>
                <details open={!!n && lista.length < 6}>
                  <summary>
                    <span class="fuerte">
                      <Marcado t={s.nombre} q={q} />
                    </span>
                    <span class={`fuente-tipo tipo-${s.tipo}`}>{catalogo.tipos[s.tipo].nombre}</span>
                    <span class="chica tenue">
                      {plural(s.enlaces.length, 'enlace', 'enlaces')}, usado {s.usos === 1 ? 'una vez' : `${s.usos} veces`}
                    </span>
                    <Icono n="abajo" t={18} />
                  </summary>
                  <ul>
                    {s.enlaces.map((l) => (
                      <li key={l.url}>
                        <a href={l.url} target="_blank" rel="noopener noreferrer">
                          <Marcado t={tituloDeUrl(l.url) || l.url.replace(/^https?:\/\/(www\.)?/, '')} q={q} />
                        </a>
                        <span class="chica tenue">
                          Respalda:{' '}
                          {l.usos.slice(0, 4).map((r, i) => (
                            <>
                              {i > 0 && ', '}
                              <EnlaceRegistro r={r}>{nombreFila(r.t, r.f)}</EnlaceRegistro>
                            </>
                          ))}
                          {l.usos.length > 4 && ` y ${l.usos.length - 4} más`}
                          {l.fichas.map((id, i) => {
                            const e = indice.porId.get(id);
                            return e ? (
                              <>
                                {(i > 0 || l.usos.length > 0) && ', '}
                                <a href={enlaceEntidad(e)}>ficha de {e.nombre}</a>
                              </>
                            ) : null;
                          })}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              </li>
            ))}
            {faltan > 0 && (
              <li class="mas">
                <button type="button" class="boton chico" onClick={abrir}>
                  Ver los {faltan} sitios que faltan
                </button>
              </li>
            )}
          </ul>
        ) : (
          <div class="panel">
            <Vacio titulo={`Ningún sitio coincide con «${q}»`}>Prueba con otra palabra o quita el tipo elegido.</Vacio>
          </div>
        )}
      </section>
    </div>
  );
}
