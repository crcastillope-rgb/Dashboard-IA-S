// Si una parte de la página falla, el resto sigue funcionando y se explica qué pasó.
import type { ComponentChildren } from 'preact';
import { useEffect, useErrorBoundary } from 'preact/hooks';

export function LimiteError({ nombre, clave, children }: { nombre: string; clave?: unknown; children: ComponentChildren }) {
  const [error, reintentar] = useErrorBoundary((e: Error) => console.error(`[${nombre}]`, e));
  useEffect(() => {
    if (error) reintentar();
  }, [clave]);
  if (!error) return <>{children}</>;
  return (
    <div class="vacio" role="alert">
      <strong>No se pudo mostrar «{nombre}»</strong>
      <p>El resto del dashboard sigue funcionando. Detalle: {String((error as Error).message || error)}</p>
      <button type="button" class="boton" onClick={reintentar}>
        Reintentar
      </button>
    </div>
  );
}
