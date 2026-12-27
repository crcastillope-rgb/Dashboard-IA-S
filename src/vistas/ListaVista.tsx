// «Mi lista»: lo que se quiere leer, probar o conversar, con notas propias, listo para copiar o imprimir.
import { useState } from 'preact/hooks';
import { partesFicha, resumen } from '../nucleo/ficha.ts';
import { fuentesDe } from '../nucleo/fuentes.ts';
import { nombreFila } from '../nucleo/tema.ts';
import { aCsv, plural } from '../nucleo/util.ts';
import { catalogo } from '../datos.ts';
import { avisar, copiar, descargar, enlace, hoy } from '../estado.ts';
import { alternarGuardado, anotar, miLista, mover, vaciarLista } from '../lista.ts';
import { imprimiendo, imprimir } from '../imprimir.ts';
import { EnlaceRegistro, Importa, Marca, SinConfirmar } from '../componentes/basicos.tsx';
import { Ficha } from '../componentes/Ficha.tsx';
import { Icono } from '../componentes/Icono.tsx';

export function ListaVista() {
  const [seguro, setSeguro] = useState(false);
  const lista = miLista.value;
  const texto = () => lista.map((g) => resumen(g.r.t, g.r.f, fuentesDe(g.r.t, g.r.f, catalogo).slice(0, 1).map((x) => x.url)) + (g.nota ? `\n\nNota: ${g.nota}` : '')).join('\n\n— — —\n\n');
  const csv = () => {
    descargar(
      `mi-lista-${hoy}.csv`,
      aCsv(
        [
          { clave: 'nombre', etiqueta: 'Registro' },
          { clave: 'tema', etiqueta: 'Tema' },
          { clave: 'estado', etiqueta: 'Estado' },
          { clave: 'importa', etiqueta: 'Por qué te importa' },
          { clave: 'nota', etiqueta: 'Mi nota' },
          { clave: 'fuente', etiqueta: 'Fuente principal' },
        ],
        lista.map((g) => {
          const p = partesFicha(g.r.t, g.r.f);
          return { nombre: nombreFila(g.r.t, g.r.f), tema: g.r.t.titulo, estado: p.estado?.texto || (p.fiabilidad ? `Sin confirmar, fiabilidad ${p.fiabilidad.texto.toLowerCase()}` : ''), importa: p.importa.map((d) => d.texto).join(' ') || p.lampara.map((d) => `${d.def.etiqueta}: ${d.texto}`).join(' '), nota: g.nota, fuente: fuentesDe(g.r.t, g.r.f, catalogo)[0]?.url || '' };
        }),
      ),
    );
    avisar('Lista descargada para abrir en Excel');
  };

  return (
    <div class="pagina">
      <header class="pagina-cab">
        <h1 tabIndex={-1}>Mi lista</h1>
        <p class="pagina-desc">Guarda aquí los modelos y las noticias a los que quieres volver, y anota qué probar o a quién contarle. Se guarda solo en este navegador: descarga la lista si vas a cambiar de computador.</p>
        {lista.length > 0 && (
          <p class="lista-mandos no-imprimir">
            <button type="button" class="boton principal" onClick={() => copiar(texto(), 'Lista copiada: pégala en un correo o en un chat')}>
              <Icono n="copiar" t={18} />
              Copiar todo
            </button>
            <button type="button" class="boton solo-archivo" onClick={imprimir}>
              <Icono n="imprimir" t={18} />
              Imprimir o guardar PDF
            </button>
            <button type="button" class="boton solo-archivo" onClick={csv}>
              <Icono n="descargar" t={18} />
              Descargar CSV
            </button>
            {seguro ? (
              <button
                type="button"
                class="boton"
                onClick={() => {
                  vaciarLista();
                  setSeguro(false);
                  avisar('Lista vacía');
                }}
              >
                Sí, borrar {plural(lista.length, 'registro', 'registros')} y sus notas
              </button>
            ) : (
              <button type="button" class="boton-texto" onClick={() => setSeguro(true)}>
                Vaciar la lista
              </button>
            )}
          </p>
        )}
      </header>
      {!lista.length && (
        <div class="panel vacio">
          <strong>Todavía no hay nada guardado</strong>
          <p>Abre cualquier registro y toca «Guardar en Mi lista». Puedes partir por los modelos disponibles.</p>
          <a class="boton principal" href={enlace({ vista: 'inicio' })}>
            Ir a los modelos
          </a>
        </div>
      )}
      {imprimiendo.value
        ? lista.map((g) => (
            <div key={g.clave}>
              <Ficha r={g.r} conTema />
              {g.nota && (
                <p class="lista-nota-impresa">
                  <strong>Mi nota:</strong> {g.nota}
                </p>
              )}
            </div>
          ))
        : lista.length > 0 && (
            <ol class="lista panel">
              {lista.map((g, i) => {
                const p = partesFicha(g.r.t, g.r.f);
                return (
                  <li key={g.clave}>
                    <div class="lista-dato">
                      <p class="nov-titulo">
                        <EnlaceRegistro r={g.r}>{nombreFila(g.r.t, g.r.f)}</EnlaceRegistro>
                      </p>
                      <p class="chica tenue">
                        {g.r.t.titulo} {g.r.t.sinConfirmar && <SinConfirmar />}
                      </p>
                      <Marca t={g.r.t} f={g.r.f} />
                      {p.importa[0] && <Importa t={p.importa[0].texto} />}
                      {p.lampara[0] && <Importa t={p.lampara[0].texto} />}
                    </div>
                    <label class="lista-nota">
                      <span class="chica fuerte">Mi nota</span>
                      <textarea rows={3} value={g.nota} placeholder="Qué probar, qué falta averiguar, a quién contarle" onInput={(e) => anotar(g.clave, e.currentTarget.value)} />
                    </label>
                    <div class="lista-botones">
                      <button type="button" class="boton-icono" aria-label="Subir" title="Subir" disabled={i === 0} onClick={() => mover(g.clave, -1)}>
                        <Icono n="subir" t={18} />
                      </button>
                      <button type="button" class="boton-icono" aria-label="Bajar" title="Bajar" disabled={i === lista.length - 1} onClick={() => mover(g.clave, 1)}>
                        <Icono n="subir" t={18} clase="girado" />
                      </button>
                      <button type="button" class="boton-icono" aria-label={`Quitar ${nombreFila(g.r.t, g.r.f)}`} title="Quitar" onClick={() => alternarGuardado(g.r, hoy)}>
                        <Icono n="cerrar" t={18} />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
    </div>
  );
}
