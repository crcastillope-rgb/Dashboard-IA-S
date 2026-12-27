// Directorio: todas las empresas y modelos que aparecen en las noticias, con lo que se sabe de cada uno.
import { useState } from 'preact/hooks';
import type { Entidad, Registro } from '../nucleo/tipos.ts';
import { norm, plural } from '../nucleo/util.ts';
import { fichas, indice, temaDe } from '../datos.ts';
import { enlaceEntidad, memoria } from '../estado.ts';
import { Marca, Marcado, Vacio } from '../componentes/basicos.tsx';
import { Icono } from '../componentes/Icono.tsx';

interface FilaDirectorio {
  e: Entidad;
  n: number;
  temas: string[];
  ficha: boolean;
  dueno: string;
  /** Registro que dice si el modelo se puede usar o si se apaga. */
  estado: Registro | null;
}

/** El modelo mismo: primero su registro en «modelos» y, si no tiene, el de «apagados». */
const propio = new Map<string, Registro>();
for (const id of ['apagados', 'modelos']) {
  const t = temaDe(id);
  if (t?.campos.modelo) for (const f of t.filas) for (const x of indice.trozos(String(f.modelo ?? ''))) if (x.e?.clase === 'modelo') propio.set(x.e.id, { t, f });
}

const filas: FilaDirectorio[] = [...indice.porId.values()]
  .map((e) => {
    const rs = indice.registros.get(e.id)!;
    return { e, n: rs.length, temas: [...new Set(rs.map((r) => r.t.titulo))], ficha: !!fichas[e.id], dueno: (e.dueno && indice.porId.get(e.dueno)?.nombre) || '', estado: propio.get(e.id) || null };
  })
  .filter((x) => x.n > 0)
  .sort((a, b) => b.n - a.n || a.e.nombre.localeCompare(b.e.nombre, 'es'));

const cuentas = (xs: string[]) => [...new Set(xs)].filter(Boolean).map((t) => ({ t, n: xs.filter((x) => x === t).length })).sort((a, b) => b.n - a.n || a.t.localeCompare(b.t, 'es'));

export function Directorio() {
  const [clase, setClase] = useState<Entidad['clase']>(() => (memoria.leer<string>('clase', 'empresa') === 'modelo' ? 'modelo' : 'empresa'));
  const [tipo, setTipo] = useState('');
  const [dueno, setDueno] = useState('');
  const [q, setQ] = useState('');
  const deClase = filas.filter((x) => x.e.clase === clase);
  const tipos = cuentas(deClase.map((x) => x.e.tipo));
  const duenos = clase === 'modelo' ? cuentas(deClase.map((x) => x.dueno)) : [];
  const n = norm(q);
  const lista = deClase.filter((x) => (!tipo || x.e.tipo === tipo) && (!dueno || x.dueno === dueno) && (!n || norm(`${x.e.nombre} ${x.e.alias.join(' ')} ${x.dueno}`).includes(n)));

  const elegirClase = (c: Entidad['clase']) => {
    setClase(c);
    setTipo('');
    setDueno('');
    memoria.escribir('clase', c);
  };

  return (
    <div class="pagina">
      <header class="pagina-cab">
        <h1 tabIndex={-1}>Empresas y modelos</h1>
        <p class="pagina-desc">Cada nombre tiene su página: qué es, en qué noticias aparece y de dónde salió cada dato.</p>
      </header>
      <div class="barra-filtros quieta">
        <div class="barra-filtros-fila">
          <div class="opciones" role="group" aria-label="Qué mostrar">
            <button type="button" aria-pressed={clase === 'empresa'} onClick={() => elegirClase('empresa')}>
              {filas.filter((x) => x.e.clase === 'empresa').length} empresas y organismos
            </button>
            <button type="button" aria-pressed={clase === 'modelo'} onClick={() => elegirClase('modelo')}>
              {filas.filter((x) => x.e.clase === 'modelo').length} modelos
            </button>
          </div>
          <label class="campo-texto buscar-tema">
            <Icono n="buscar" t={16} />
            <span class="solo-lector">Buscar por nombre</span>
            <input type="search" placeholder="Buscar por nombre" value={q} onInput={(e) => setQ(e.currentTarget.value)} />
          </label>
          {duenos.length > 1 && (
            <label>
              <span class="solo-lector">Empresa</span>
              <select class="elegir" value={dueno} onChange={(e) => setDueno(e.currentTarget.value)}>
                <option value="">Todas las empresas</option>
                {duenos.map((x) => (
                  <option key={x.t} value={x.t}>{`${x.t} (${x.n})`}</option>
                ))}
              </select>
            </label>
          )}
          <label>
            <span class="solo-lector">{clase === 'modelo' ? 'Para qué sirve' : 'Tipo'}</span>
            <select class="elegir" value={tipo} onChange={(e) => setTipo(e.currentTarget.value)}>
              <option value="">{clase === 'modelo' ? 'Todas las áreas' : 'Todos los tipos'}</option>
              {tipos.map((x) => (
                <option key={x.t} value={x.t}>{`${x.t} (${x.n})`}</option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <p class="solo-lector" role="status">
        {plural(lista.length, 'resultado', 'resultados')}
      </p>
      {lista.length ? (
        <ul class="directorio panel">
          {lista.map((x) => (
            <li key={x.e.id}>
              <a href={enlaceEntidad(x.e)}>
                <span class="dir-nombre">
                  <b>
                    <Marcado t={x.e.nombre} q={q} />
                  </b>
                  <span class="chica tenue">{(x.e.clase === 'modelo' ? [x.dueno, x.e.tipo] : [x.e.tipo, x.e.pais]).filter(Boolean).join(', ')}</span>
                </span>
                <span class="dir-temas chica">
                  {x.temas.slice(0, 3).join(', ')}
                  {x.temas.length > 3 ? ` y ${x.temas.length - 3} más` : ''}
                </span>
                <span class="dir-marcas chica">
                  {x.ficha && (
                    <span>
                      <Icono n="listo" t={15} /> Ficha completa
                    </span>
                  )}
                  {x.estado && <Marca t={x.estado.t} f={x.estado.f} />}
                </span>
                <span class="dir-n">
                  <b>{x.n}</b> <span class="chica tenue">{x.n === 1 ? 'registro' : 'registros'}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <div class="panel">
          <Vacio titulo={`Nada coincide con «${q || tipo || dueno}»`}>Prueba con otra parte del nombre o quita los filtros.</Vacio>
        </div>
      )}
    </div>
  );
}
