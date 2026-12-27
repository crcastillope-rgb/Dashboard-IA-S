// Globo de ayuda único para toda la página: aparece sobre cualquier elemento con data-globo, con mouse o teclado.
import { useEffect, useRef } from 'preact/hooks';

export function Globo() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const g = ref.current!;
    if (!g.showPopover) return;
    let actual: Element | null = null;
    let reloj: ReturnType<typeof setTimeout> | undefined;
    let cerrado = -Infinity;
    const quitar = () => {
      clearTimeout(reloj);
      actual = null;
      if (!g.matches(':popover-open')) return;
      cerrado = performance.now();
      g.toggleAttribute('data-seguido', false);
      g.hidePopover();
    };
    // El primero espera un poco, para no saltar cuando el mouse va de paso. Si ya había uno abierto, el siguiente es inmediato.
    const poner = (el: Element, yaMismo: boolean) => {
      if (el === actual) return;
      clearTimeout(reloj);
      actual = el;
      const seguido = g.matches(':popover-open') || performance.now() - cerrado < 300;
      if (seguido || yaMismo) mostrar(el, seguido);
      else reloj = setTimeout(() => mostrar(el, false), 130);
    };
    const mostrar = (el: Element, seguido: boolean) => {
      if (!el.isConnected) return;
      g.textContent = el.getAttribute('data-globo');
      g.toggleAttribute('data-seguido', seguido);
      if (g.matches(':popover-open')) g.hidePopover();
      g.showPopover();
      const r = el.getBoundingClientRect();
      const ancho = g.offsetWidth;
      const alto = g.offsetHeight;
      const x = Math.max(8, Math.min(r.left + r.width / 2 - ancho / 2, innerWidth - ancho - 8));
      const arriba = r.top - alto - 8;
      g.style.left = `${x}px`;
      g.style.top = `${arriba > 6 ? arriba : r.bottom + 8}px`;
    };
    const sobre = (e: Event) => {
      // Con el dedo no hay «pasar por encima», y al tocar algo no debe quedar un globo tapando la pantalla.
      if (e.type === 'pointerover' ? (e as PointerEvent).pointerType === 'touch' : !(e.target as Element).matches?.(':focus-visible')) return;
      const el = (e.target as Element | null)?.closest?.('[data-globo]');
      if (el) poner(el, e.type === 'focusin');
      else if (actual) quitar();
    };
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') quitar();
    };
    document.addEventListener('pointerover', sobre);
    document.addEventListener('focusin', sobre);
    document.addEventListener('focusout', quitar);
    document.addEventListener('scroll', quitar, true);
    document.addEventListener('pointerdown', quitar);
    document.addEventListener('keydown', tecla);
    return () => {
      clearTimeout(reloj);
      document.removeEventListener('pointerover', sobre);
      document.removeEventListener('focusin', sobre);
      document.removeEventListener('focusout', quitar);
      document.removeEventListener('scroll', quitar, true);
      document.removeEventListener('pointerdown', quitar);
      document.removeEventListener('keydown', tecla);
    };
  }, []);
  return <div ref={ref} class="globo" popover="manual" aria-hidden="true" />;
}
