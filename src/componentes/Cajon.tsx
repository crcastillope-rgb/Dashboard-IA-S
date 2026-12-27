// Panel lateral con un registro. Es un <dialog> modal: Esc, «Atrás» o un clic afuera lo cierran.
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { nombreFila } from '../nucleo/tema.ts';
import { recortar } from '../nucleo/util.ts';
import { registroPorClave } from '../datos.ts';
import { cerrarRegistro, enlaceTema, pila, ruta, volverRegistro } from '../estado.ts';
import { Ficha } from './Ficha.tsx';
import { Icono } from './Icono.tsx';
import { LimiteError } from './LimiteError.tsx';

export function Cajon() {
  const clave = ruta.value.ver;
  const r = registroPorClave(clave);
  const ref = useRef<HTMLDialogElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const anterior = registroPorClave(pila.value[pila.value.length - 1] || null);
  // Al cerrar, el panel conserva su contenido hasta que termina de salir.
  const [saliendo, setSaliendo] = useState(false);
  const ultimo = useRef(r);
  if (r) ultimo.current = r;
  const m = r || (saliendo ? ultimo.current : null);

  useLayoutEffect(() => {
    const d = ref.current!;
    if (r && !d.open) d.showModal();
    if (!r && d.open) {
      setSaliendo(true);
      d.close();
    }
    if (r) {
      cuerpo.current?.scrollTo(0, 0);
      d.querySelector<HTMLElement>('#cajon-titulo')?.focus({ preventScroll: true });
    }
  }, [r]);
  useLayoutEffect(() => {
    if (!saliendo) return;
    const reloj = setTimeout(() => setSaliendo(false), 260);
    return () => clearTimeout(reloj);
  }, [saliendo]);

  return (
    <dialog
      ref={ref}
      class="cajon"
      aria-labelledby="cajon-titulo"
      onClose={() => {
        if (ruta.value.ver) cerrarRegistro();
      }}
      onClick={(e) => {
        if (e.target === ref.current) cerrarRegistro();
      }}
    >
      {m && (
        <div class="cajon-caja">
          <div class="cajon-barra">
            {anterior ? (
              <button type="button" class="boton-texto" onClick={volverRegistro}>
                <Icono n="izquierda" t={18} />
                {recortar(nombreFila(anterior.t, anterior.f), 44)}
              </button>
            ) : (
              <a class="ficha-tema" href={enlaceTema(m.t)}>
                <Icono n={m.t.icono} t={18} />
                {m.t.titulo}
              </a>
            )}
            <button type="button" class="boton-icono" aria-label="Cerrar" title="Cerrar (Esc)" onClick={cerrarRegistro}>
              <Icono n="cerrar" />
            </button>
          </div>
          <div class="cajon-cuerpo" ref={cuerpo}>
            <LimiteError nombre="este registro" clave={clave}>
              <Ficha r={m} idTitulo="cajon-titulo" conTema={!!anterior} />
            </LimiteError>
          </div>
        </div>
      )}
    </dialog>
  );
}
