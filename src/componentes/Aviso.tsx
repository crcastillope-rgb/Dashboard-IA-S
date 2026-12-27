// Aviso breve abajo de la pantalla («Copiado»). Se muestra sobre cualquier panel abierto.
import { useLayoutEffect, useRef } from 'preact/hooks';
import { aviso } from '../estado.ts';
import { Icono } from './Icono.tsx';

export function Aviso() {
  const ref = useRef<HTMLDivElement>(null);
  const a = aviso.value;
  // Al cerrarse se queda con el último texto hasta desaparecer.
  const ultimo = useRef(a);
  if (a) ultimo.current = a;
  const m = ultimo.current;
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (a) el.showPopover();
  }, [a?.n, !a]);
  return (
    <>
      <div ref={ref} popover="manual" class={`aviso ${m?.tono || ''}`} aria-hidden="true">
        {m && (
          <>
            <Icono n={m.tono === 'ok' ? 'listo' : 'alerta'} t={18} />
            {m.texto}
          </>
        )}
      </div>
      <p class="solo-lector" role="status" aria-live="polite">
        {a?.texto}
      </p>
    </>
  );
}
