// Un ranking por bloque: qué mide, de dónde sale, de qué fecha es y cómo leerlo. Debajo, los puestos.
// Los puntajes sin cero natural (tipo Elo) van con un punto y su margen; los porcentajes y cantidades, con barras desde cero.
import type { Tema } from '../nucleo/tipos.ts';
import type { Puesto, Ranking } from '../nucleo/rankings.ts';
import { fmtPuntaje } from '../nucleo/rankings.ts';
import { enLista, fmtFecha, fmtFijo, fmtNum } from '../nucleo/util.ts';
import { EnlaceRegistro } from '../componentes/basicos.tsx';
import { Icono } from '../componentes/Icono.tsx';

/** Un puntaje con los decimales de su columna. */
const cifra = (n: number, r: Ranking): string => (r.dec == null ? fmtNum(n) : fmtFijo(n, r.dec));

const lugar = (x: number, r: Ranking): number => (r.escalaMax === r.escalaMin ? 0.5 : (x - r.escalaMin) / (r.escalaMax - r.escalaMin));

/** Qué dice el dibujo de un puesto, en palabras. */
function globo(p: Puesto, r: Ranking): string {
  const margen = p.min != null && p.max != null ? `, con margen de ${cifra(p.min, r)} a ${cifra(p.max, r)}` : '';
  const cruza = p.cruza.length ? `. Empate técnico con ${p.cruza.length > 3 ? `otros ${p.cruza.length}` : enLista(p.cruza)}` : '';
  return `${p.modelo}: ${fmtPuntaje(p.puntaje, r.unidad, false, r.dec)}${margen}${cruza}`;
}

function Dibujo({ p, r }: { p: Puesto; r: Ranking }) {
  if (r.escala === 'puntos')
    return (
      <span class="rk-escala" aria-hidden="true" data-globo={globo(p, r)}>
        {p.min != null && p.max != null && <i class="rk-margen" style={{ '--a': lugar(p.min, r), '--b': lugar(p.max, r) }} />}
        <i class="rk-punto" style={{ '--x': lugar(p.puntaje, r) }} />
      </span>
    );
  const tope = r.escala === 'porcentaje' ? 100 : r.escalaMax;
  return (
    <span class="rk-barra" aria-hidden="true" data-globo={globo(p, r)}>
      <i style={{ '--p': p.puntaje / tope }} />
    </span>
  );
}

export function BloqueRanking({ t, r }: { t: Tema; r: Ranking }) {
  const id = `rk-${r.id.replace(/[^a-zA-Z0-9]+/g, '-')}`;
  const empates = r.puestos.filter((p) => p.empate);
  const lider = r.puestos[0]!;
  // «Puntos» no explica nada; «billones de tokens por semana», sí.
  const unidad = r.unidad === 'puntos' ? '' : r.unidad.replace(/^%\s*/, 'porcentaje ');
  return (
    <section class="panel ranking" aria-labelledby={id}>
      <div class="rk-cab">
        <h2 id={id}>{r.id}</h2>
        {r.mide && <p>{r.mide}</p>}
        {unidad && <p class="chica">Se mide en {unidad}.</p>}
        <p class="chica">
          <a href={r.url || r.fuente} target="_blank" rel="noopener noreferrer">
            {r.sitio}
          </a>
          , tabla del {fmtFecha(r.fecha)}
          <span class="tenue">
            {'. '}Leída el {fmtFecha(r.revisado)}.
            {r.licencia && (
              <>
                {' '}
                <a href={r.fuente || r.url} target="_blank" rel="noopener noreferrer">
                  Datos
                </a>{' '}
                con licencia {r.licencia}.
              </>
            )}
          </span>
        </p>
      </div>
      <ol class={`rk-lista rk-${r.escala}`}>
        {r.puestos.map((p) => (
          <li key={p.f.__i}>
            <span class="rk-n">{p.puesto}</span>
            <span class="rk-quien">
              <EnlaceRegistro r={{ t, f: p.f }}>{p.modelo}</EnlaceRegistro>
              <span class="chica tenue">{[p.empresa, p.acceso === 'Cerrado' ? '' : p.acceso, p.configuracion].filter(Boolean).join(', ')}</span>
            </span>
            <Dibujo p={p} r={r} />
            <span class="rk-puntaje">
              <b>{fmtPuntaje(p.puntaje, r.unidad, true, r.dec)}</b>
              {p.min != null && p.max != null && (
                <span class="chica tenue">
                  {cifra(p.min, r)} a {cifra(p.max, r)}
                </span>
              )}
              {p.empate && <span class="etiqueta">empate técnico</span>}
            </span>
          </li>
        ))}
      </ol>
      {r.escala === 'puntos' && (
        <p class="rk-extremos chica tenue" aria-hidden="true">
          <span>{cifra(r.escalaMin, r)}</span>
          <span>{cifra(r.escalaMax, r)}</span>
        </p>
      )}
      <div class="rk-pie chica">
        {empates.length > 0 && lider.puesto === 1 && (
          <p>
            Empate técnico: el margen de {lider.modelo} se cruza con {empates.length === 1 ? `el de ${empates[0]!.modelo}` : `los de ${empates.length > 4 ? `otros ${empates.length}` : enLista(empates.map((p) => p.modelo))}`}. Entre ellos, la diferencia puede ser azar.
          </p>
        )}
        {r.lectura && (
          <p class="rk-lectura">
            <Icono n="info" t={16} />
            <span>{r.lectura}</span>
          </p>
        )}
      </div>
    </section>
  );
}
