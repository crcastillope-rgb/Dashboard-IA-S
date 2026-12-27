// Página de una empresa o un modelo: junta lo que dicen todos los temas.
import { useMemo } from 'preact/hooks';
import type { Entidad, FichaEmpresa, Registro } from '../nucleo/tipos.ts';
import { claveRegistro } from '../nucleo/buscar.ts';
import { partesFicha, textoPrincipal } from '../nucleo/ficha.ts';
import { fmtPuntaje } from '../nucleo/rankings.ts';
import { clasificar, fuentesDe } from '../nucleo/fuentes.ts';
import { nombreFila } from '../nucleo/tema.ts';
import { fmtFechaLarga, plural } from '../nucleo/util.ts';
import { catalogo, confirmados, fechaFichas, fichas, indice, sinConfirmar } from '../datos.ts';
import { enlace, enlaceEntidad, enlaceTema } from '../estado.ts';
import { imprimiendo } from '../imprimir.ts';
import { ENTERO, EnlaceRegistro, Importa, ListaFuentes, Marca, Novedad, SinConfirmar, Texto, useMas } from '../componentes/basicos.tsx';
import { Icono } from '../componentes/Icono.tsx';

/** Ficha de una empresa: origen, relación con el tema, a qué se dedica, qué significa para quien lee y sus fuentes. */
function Perfil({ e, f }: { e: Entidad; f: FichaEmpresa }) {
  // «¿Qué hizo en…?» viene como un punto sin texto: funciona de subtítulo dentro de la lista.
  const grupos: { titulo: string | null; puntos: { t: string; d: string }[] }[] = [{ titulo: null, puntos: [] }];
  for (const x of f.dedica || []) {
    if (!x.d) grupos.push({ titulo: x.t, puntos: [] });
    else grupos[grupos.length - 1]!.puntos.push(x);
  }
  const punto = (x: { t: string; d: string }) => (
    <li>
      <strong>{x.t.replace(/[.:]$/, '')}:</strong> <Texto t={x.d} propia={e.id} />
    </li>
  );
  return (
    <section class="perfil panel" aria-label={`Ficha de ${e.nombre}`}>
      {f.intro && (
        <p class="perfil-intro">
          <Texto t={f.intro} propia={e.id} />
        </p>
      )}
      {f.relacion?.map((p) => (
        <p>
          <Texto t={p} propia={e.id} />
        </p>
      ))}
      {!!f.dedica?.length && (
        <>
          <h2>¿A qué se dedica?</h2>
          {f.dedica_intro && (
            <p>
              <Texto t={f.dedica_intro} propia={e.id} />
            </p>
          )}
          {grupos.map((g) => (
            <>
              {g.titulo && <h3>{g.titulo}</h3>}
              {g.puntos.length > 0 && <ul class="puntos">{g.puntos.map(punto)}</ul>}
            </>
          ))}
        </>
      )}
      {f.nota && (
        <p>
          <strong>Nota:</strong> <Texto t={f.nota} propia={e.id} />
        </p>
      )}
      {!!f.significa?.length && (
        <div class="importa">
          <h2>
            <Icono n="lampara" t={18} />
            ¿Qué significa para ti?
          </h2>
          <ul class="puntos">{f.significa.map(punto)}</ul>
        </div>
      )}
      {!!f.fuentes?.length && (
        <>
          <h2>Fuentes de esta ficha</h2>
          <ListaFuentes fuentes={f.fuentes.map((u) => clasificar(u, catalogo))} numerada />
        </>
      )}
      <p class="chica tenue">Ficha revisada el {fmtFechaLarga(fechaFichas)}.</p>
    </section>
  );
}

function Grupo({ rs: todos }: { rs: Registro[] }) {
  const t = todos[0]!.t;
  // En los rankings, primero los mejores lugares.
  const rs = t.id === 'rankings' ? [...todos].sort((a, b) => Number(a.f.puesto) - Number(b.f.puesto) || a.f.__i - b.f.__i) : todos;
  const { visibles, faltan, abrir } = useMas(rs, imprimiendo.value ? 999 : 5, t.id);
  return (
    <section class={`panel ent-grupo${t.sinConfirmar ? ' sin-confirmar' : ''}`}>
      <h3>
        <Icono n={t.icono} t={18} />
        <a href={enlaceTema(t)}>{t.titulo}</a>
        {t.sinConfirmar && <SinConfirmar />}
        <span class="tenue">{rs.length}</span>
      </h3>
      <ul>
        {visibles.map((r) => {
          const p = partesFicha(r.t, r.f);
          const largo = t.id === 'rankings' ? null : textoPrincipal(p);
          return (
            <li key={claveRegistro(r)}>
              <p>
                <EnlaceRegistro r={r}>{nombreFila(r.t, r.f)}</EnlaceRegistro> <Novedad f={r.f} />
              </p>
              <Marca t={r.t} f={r.f} />
              {t.id === 'rankings' && (
                <p class="chica tenue">
                  {String(r.f.puesto)}.º lugar, con {fmtPuntaje(Number(r.f.puntaje), String(r.f.unidad ?? ''))}
                </p>
              )}
              {largo && (
                <p class="chica lineas-3">
                  <span class="tenue">{largo.def.etiqueta}:</span> {largo.texto}
                </p>
              )}
              {p.importa[0] && <Importa clase="chica" t={p.importa[0].texto} />}
            </li>
          );
        })}
      </ul>
      {faltan > 0 && (
        <button type="button" class="boton-texto chica" onClick={abrir}>
          Ver {faltan} más
        </button>
      )}
    </section>
  );
}

/** «A, B y C», cada uno con su enlace. */
function Nombres({ lista }: { lista: Entidad[] }) {
  return (
    <>
      {lista.map((m, i) => (
        <>
          {i > 0 && (i === lista.length - 1 ? ' y ' : ', ')}
          <a class={m.nombre.length <= ENTERO ? 'entera' : undefined} href={enlaceEntidad(m)}>
            {m.nombre}
          </a>
        </>
      ))}
    </>
  );
}

export function EntidadVista({ e }: { e: Entidad }) {
  const rs = indice.registros.get(e.id) || [];
  const ficha = fichas[e.id];
  const dueno = e.dueno ? indice.porId.get(e.dueno) : null;
  const suyos = [...indice.porId.values()].filter((x) => x.dueno === e.id && indice.registros.get(x.id)?.length);
  const modelos = suyos.filter((x) => x.clase === 'modelo').sort((a, b) => indice.registros.get(b.id)!.length - indice.registros.get(a.id)!.length);
  const empresas = suyos.filter((x) => x.clase === 'empresa');
  const { grupos, dudosos } = useMemo(() => {
    const agrupar = (lista: typeof confirmados) => lista.map((t) => rs.filter((r) => r.t === t)).filter((g) => g.length);
    return { grupos: agrupar(confirmados), dudosos: agrupar(sinConfirmar) };
  }, [e]);
  const nFirmes = grupos.reduce((s, g) => s + g.length, 0);
  const nDudosos = dudosos.reduce((s, g) => s + g.length, 0);
  const fuentes = useMemo(() => {
    const vistas = new Map(rs.filter((r) => !r.t.sinConfirmar).flatMap((r) => fuentesDe(r.t, r.f, catalogo)).map((f) => [f.url, f] as const));
    return [...vistas.values()].sort((a, b) => b.peso - a.peso);
  }, [e]);
  const { visibles, faltan, abrir } = useMas(fuentes, 8, e.id);

  return (
    <div class="pagina entidad">
      <header class="pagina-cab">
        <p class="chica">
          <a href={enlace({ vista: 'directorio' })}>Empresas y modelos</a>
        </p>
        <h1 tabIndex={-1}>{e.nombre}</h1>
        <p class="pagina-desc">
          {e.clase === 'modelo' ? (
            <>
              Modelo{dueno && <> de <a href={enlaceEntidad(dueno)}>{dueno.nombre}</a></>}, para {e.tipo.toLowerCase()}
            </>
          ) : (
            <>
              {[e.tipo, e.pais].filter(Boolean).join(', ')}
              {dueno && <>. Es de <a href={enlaceEntidad(dueno)}>{dueno.nombre}</a></>}
            </>
          )}
          . Aparece en {plural(nFirmes, 'registro', 'registros')} de {plural(grupos.length, 'tema', 'temas')}
          {nDudosos > 0 && ` y en ${plural(nDudosos, 'filtración', 'filtraciones')} sin confirmar`}.
        </p>
        {modelos.length > 0 && (
          <p>
            {modelos.length === 1 ? 'Su modelo: ' : 'Sus modelos: '}
            <Nombres lista={modelos} />.
          </p>
        )}
        {empresas.length > 0 && (
          <p>
            También es dueña de <Nombres lista={empresas} />.
          </p>
        )}
      </header>

      {ficha && <Perfil e={e} f={ficha} />}

      {grupos.length > 0 && (
        <section class="seccion" aria-labelledby="ent-reg">
          <div class="seccion-cab">
            <h2 id="ent-reg">Dónde aparece</h2>
          </div>
          <div class="ent-grupos">
            {grupos.map((g) => (
              <Grupo key={g[0]!.t.id} rs={g} />
            ))}
          </div>
        </section>
      )}

      {dudosos.length > 0 && (
        <section class="seccion" aria-labelledby="ent-dud">
          <div class="seccion-cab">
            <h2 id="ent-dud">Lo que se rumorea</h2>
          </div>
          <div class="ent-grupos">
            {dudosos.map((g) => (
              <Grupo key={g[0]!.t.id} rs={g} />
            ))}
          </div>
        </section>
      )}

      {fuentes.length > 0 && (
        <section class="seccion" aria-labelledby="ent-fu">
          <div class="seccion-cab">
            <h2 id="ent-fu">Fuentes de esos registros</h2>
          </div>
          <div class="panel panel-cuerpo">
            <ListaFuentes fuentes={visibles} />
            {faltan > 0 && (
              <button type="button" class="boton-texto" onClick={abrir}>
                Ver las {faltan} que faltan
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
