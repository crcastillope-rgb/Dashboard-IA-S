// Armazón: menú, cabecera, la vista que toca y las capas que se abren encima.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { nombreFila } from './nucleo/tema.ts';
import { avisos, indice, registroPorClave, temaDe, temas } from './datos.ts';
import { buscador, claveVista, enlaceTema, ir, menu, presentando, ruta } from './estado.ts';
import { Aviso } from './componentes/Aviso.tsx';
import { Buscador } from './componentes/Buscador.tsx';
import { Cabecera, Globales } from './componentes/Cabecera.tsx';
import { Cajon } from './componentes/Cajon.tsx';
import { Globo } from './componentes/Globo.tsx';
import { Icono } from './componentes/Icono.tsx';
import { Lateral } from './componentes/Lateral.tsx';
import { LimiteError } from './componentes/LimiteError.tsx';
import { Directorio } from './vistas/Directorio.tsx';
import { EntidadVista } from './vistas/EntidadVista.tsx';
import { FuentesVista } from './vistas/FuentesVista.tsx';
import { Inicio } from './vistas/Inicio.tsx';
import { ListaVista } from './vistas/ListaVista.tsx';
import { NovedadesVista } from './vistas/NovedadesVista.tsx';
import { TemaVista } from './vistas/TemaVista.tsx';

const TITULOS = { inicio: 'Qué cambió en IA', directorio: 'Empresas y modelos', lista: 'Mi lista', fuentes: 'Fuentes', novedades: 'Novedades' } as const;

function Vista() {
  const r = ruta.value;
  if (r.vista === 'tema') return <TemaVista key={r.id} t={temaDe(r.id)!} />;
  if (r.vista === 'entidad') return <EntidadVista key={r.id} e={indice.porId.get(r.id!)!} />;
  if (r.vista === 'directorio') return <Directorio />;
  if (r.vista === 'lista') return <ListaVista />;
  if (r.vista === 'fuentes') return <FuentesVista />;
  if (r.vista === 'novedades') return <NovedadesVista />;
  return <Inicio />;
}

/** Barra para pasar de tema en tema en una reunión. */
function BarraPresentar() {
  const i = temas.findIndex((t) => ruta.value.vista === 'tema' && t.id === ruta.value.id);
  const antes = temas[i - 1];
  const despues = temas[i + 1];
  return (
    <nav class="barra-presentar" aria-label="Modo presentación">
      <button type="button" class="boton" disabled={!antes} onClick={() => antes && ir(enlaceTema(antes))}>
        <Icono n="izquierda" t={18} />
        Tema anterior
      </button>
      <span>{i >= 0 ? `${i + 1} de ${temas.length}` : 'Presentación'}</span>
      <button type="button" class="boton" disabled={!despues} onClick={() => despues && ir(enlaceTema(despues))}>
        Tema siguiente
        <Icono n="derecha" t={18} />
      </button>
      <button type="button" class="boton principal" onClick={() => (presentando.value = false)}>
        Salir
      </button>
    </nav>
  );
}

function useMovil(): boolean {
  const consulta = '(max-width: 960px)';
  const [movil, setMovil] = useState(() => matchMedia(consulta).matches);
  useEffect(() => {
    const m = matchMedia(consulta);
    const f = () => setMovil(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return movil;
}

export function App() {
  const idMenu = useId();
  const movil = useMovil();
  const r = ruta.value;
  const clave = claveVista(r);
  const primera = useRef(true);

  // Título de la pestaña y foco en el título de la página al cambiar de vista.
  const abierto = registroPorClave(r.ver);
  const titulo = r.vista === 'tema' ? temaDe(r.id)!.titulo : r.vista === 'entidad' ? indice.porId.get(r.id!)!.nombre : TITULOS[r.vista];
  useEffect(() => {
    document.title = `${abierto ? nombreFila(abierto.t, abierto.f) : titulo} – IA al día`;
  }, [titulo, r.ver]);
  useLayoutEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true });
  }, [clave]);

  useEffect(() => {
    const t = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        buscador.value = !buscador.value;
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const enCampo = (e.target as Element).closest?.('input, textarea, select');
      const conPanel = document.querySelector('dialog[open]');
      if (e.key === '/' && !enCampo && !conPanel) {
        e.preventDefault();
        buscador.value = true;
      } else if (e.key.toLowerCase() === 'p' && !enCampo && !conPanel) presentando.value = !presentando.value;
      else if (e.key === 'Escape' && !conPanel) {
        if (menu.value) menu.value = false;
        else if (presentando.value && !document.fullscreenElement) presentando.value = false;
      }
    };
    addEventListener('keydown', t);
    return () => removeEventListener('keydown', t);
  }, []);

  return (
    <div class={`app${menu.value ? ' menu-abierto' : ''}`}>
      <a
        class="saltar"
        href="#contenido"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector<HTMLElement>('main h1')?.focus();
        }}
      >
        Ir al contenido
      </a>
      <Cabecera idMenu={idMenu} movil={movil} />
      <Lateral id={idMenu} inerte={(movil && !menu.value) || presentando.value} />
      {movil && (
        <section class="franja-globales" aria-label="Filtros">
          <Globales />
        </section>
      )}
      {movil && menu.value && <div class="velo" onClick={() => (menu.value = false)} />}
      <main id="contenido" inert={movil && menu.value}>
        {avisos.length > 0 && (
          <div class="aviso-datos" role="alert">
            <Icono n="alerta" t={18} />
            <span>{avisos.join(' ')}</span>
          </div>
        )}
        <LimiteError nombre={titulo} clave={clave}>
          <Vista />
        </LimiteError>
      </main>
      {presentando.value && <BarraPresentar />}
      <Cajon />
      <Buscador />
      <Aviso />
      <Globo />
    </div>
  );
}
