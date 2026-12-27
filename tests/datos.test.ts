// Revisa los datos reales. Son reglas que deben cumplirse siempre, también después de cada actualización.
import { describe, expect, it } from 'vitest';
import { biblioteca, fuentesDe } from '../src/nucleo/fuentes.ts';
import { partesFicha } from '../src/nucleo/ficha.ts';
import { claveRegistro } from '../src/nucleo/buscar.ts';
import { modelosPorEstado } from '../src/nucleo/inicio.ts';
import { filtrar, filtrosVacios, fijarFiltro, opcionesGlobales, opcionesTema } from '../src/nucleo/filtros.ts';
import { armarRankings } from '../src/nucleo/rankings.ts';
import { buscarFila, esPrestada, GLOBALES, idFila, nombreFila, origen, propias } from '../src/nucleo/tema.ts';
import { avisos, catalogo, entidades, fichas, indice, rankings, temas } from './datos.ts';

const tema = (id: string) => temas.find((t) => t.id === id)!;
const confirmados = temas.filter((t) => !t.sinConfirmar);
const REF = temas.reduce((m, t) => (t.actualizado && t.actualizado > m ? t.actualizado : m), '');

describe('datos', () => {
  it('se leen todos los temas, sin avisos y en orden', () => {
    expect(avisos).toEqual([]);
    expect(temas.map((t) => t.orden)).toEqual([...temas.map((t) => t.orden)].sort((a, b) => a - b));
    for (const id of ['modelos', 'rankings', 'abiertos', 'repositorios', 'papers', 'nvidia', 'musk', 'laboratorios', 'computo', 'filtraciones', 'apagados', 'seguridad', 'leyes', 'calendario']) expect(temas.map((t) => t.id)).toContain(id);
    for (const d of GLOBALES) expect(opcionesGlobales(temas, d, REF).length, d).toBeGreaterThan(2);
  });
  it('cada registro tiene nombre, dirección propia y algo que mostrar', () => {
    for (const t of temas) {
      const mios = propias(t);
      expect(new Set(mios.map((f) => idFila(t, f))).size, t.id).toBe(mios.length);
      for (const f of mios) {
        expect(buscarFila(t, idFila(t, f))).toBe(f);
        expect(nombreFila(t, f), `${t.id} ${f.__i}`).not.toMatch(/^Registro \d+$/);
        const p = partesFicha(t, f);
        expect(p.cortos.length + p.largos.length + p.importa.length, `${t.id}: ${nombreFila(t, f)}`).toBeGreaterThan(0);
      }
    }
  });
  it('cada registro tiene fuente, y ninguna fecha pasada está en el futuro', () => {
    for (const t of temas) {
      for (const f of propias(t)) {
        expect(fuentesDe(t, f, catalogo).length, `${t.id}: ${nombreFila(t, f)}`).toBeGreaterThan(0);
        for (const k of ['fecha', 'fecha_tabla', 'revisado', 'creado', 'fecha_resultado']) if (f[k]) expect(String(f[k]) <= REF, `${t.id}: ${nombreFila(t, f)} ${k}`).toBe(true);
      }
    }
  });
  it('lo confirmado y lo filtrado no se mezclan', () => {
    for (const t of temas) for (const f of t.filas) if (f.certeza) expect(f.certeza === 'Sin confirmar', `${t.id}: ${nombreFila(t, f)}`).toBe(t.sinConfirmar);
    expect(tema('calendario').filas.some((f) => origen({ t: tema('calendario'), f }).t.sinConfirmar)).toBe(false);
  });
  it('cada filtración dice cuánto creerle, por qué y en qué terminó', () => {
    const t = tema('filtraciones');
    for (const f of t.filas) {
      expect(['Alta', 'Media', 'Baja'], nombreFila(t, f)).toContain(f.fiabilidad);
      expect(['Pendiente', 'Se confirmó', 'No se cumplió'], nombreFila(t, f)).toContain(f.resultado);
      for (const k of ['que_se_dice', 'quien_lo_dice', 'evidencia', 'por_que_ese_nivel', 'que_significaria']) expect(f[k], `${nombreFila(t, f)}: ${k}`).toBeTruthy();
      const p = partesFicha(t, f);
      expect(p.importa, 'nunca va en amarillo').toEqual([]);
      expect(p.lampara).toHaveLength(1);
      expect(p.fiabilidad).not.toBeNull();
    }
  });
  it('un modelo de frontera dice en qué ranking, y ese ranking lo respalda', () => {
    const t = tema('modelos');
    for (const f of t.filas.filter((x) => x.frontera === 'Sí')) expect(String(f.respaldo_frontera), nombreFila(t, f)).toMatch(/\b[1-5]\.º en /);
  });
  it('«Modelos abiertos» no repite nada: cada fila es un registro de «modelos» que se puede descargar', () => {
    const t = tema('abiertos');
    expect(propias(t)).toEqual([]);
    expect(t.filas.length).toBe(tema('modelos').filas.filter((f) => f.descarga).length);
    for (const f of t.filas) {
      expect(esPrestada(f)).toBe(true);
      expect(claveRegistro({ t, f }).startsWith('modelos.')).toBe(true);
    }
  });
  it('el calendario trae todas las próximas fechas de los demás temas, en orden', () => {
    const t = tema('calendario');
    const esperadas = confirmados.filter((x) => x !== t && x.prestado !== 'todo').reduce((s, x) => s + x.filas.filter((f) => f.fecha_futura).length, 0);
    expect(t.filas.length).toBe(propias(t).length + esperadas);
    const fechas = t.filas.map((f) => String(f.fecha_futura));
    expect(fechas).toEqual([...fechas].sort());
  });
  it('cada ranking dice qué mide, de dónde sale y de qué fecha es', () => {
    const t = tema('rankings');
    const rs = armarRankings(t, t.filas, rankings);
    expect(rs.map((r) => r.id)).toEqual(rankings.map((r) => r.id));
    for (const r of rs) {
      expect(r.mide.length, r.id).toBeGreaterThan(10);
      expect(r.lectura.length, r.id).toBeGreaterThan(10);
      expect(r.fuente, r.id).toMatch(/^https:/);
      expect(r.fecha, r.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(r.puestos[0]!.puesto, r.id).toBe(1);
      const ps = r.puestos.map((p) => p.puntaje);
      expect(ps, `${r.id}: de mayor a menor`).toEqual([...ps].sort((a, b) => b - a));
    }
  });
  it('cada opción de filtro deja el número de registros que anuncia', () => {
    for (const t of temas) {
      for (const x of t.filtros) {
        for (const o of opcionesTema(t, filtrosVacios(), x.campo, REF)) {
          const e = fijarFiltro(filtrosVacios(), t, x.campo, [o.valor]);
          expect(filtrar(t, e, { ref: REF }).length, `${t.id}, ${x.campo}: ${o.valor}`).toBe(o.n);
        }
      }
    }
  });
  it('todas las direcciones son https y sin espacios', () => {
    for (const s of biblioteca(temas, fichas, catalogo)) for (const l of s.enlaces) expect(l.url).toMatch(/^https:\/\/[^\s/]+\.[^\s]+$/);
  });
  it('las fichas y los dueños existen en el directorio', () => {
    for (const id of Object.keys(fichas)) expect(indice.porId.has(id), id).toBe(true);
    for (const e of entidades) if (e.dueno) expect(indice.porId.get(e.dueno)?.clase, e.id).toBe('empresa');
  });
  it('cada modelo del tema «modelos» tiene su página, y la portada no pierde ninguno', () => {
    const t = tema('modelos');
    for (const f of t.filas) expect(indice.trozos(String(f.modelo)).some((x) => x.e?.clase === 'modelo'), String(f.modelo)).toBe(true);
    const filas = modelosPorEstado(t, t.filas, null, []);
    expect(filas.reduce((s, e) => s + e.registros.length, 0)).toBe(t.filas.length);
  });
  it('una empresa reúne registros de varios temas', () => {
    expect(new Set(indice.registros.get('openai')!.map((r) => r.t.id)).size).toBeGreaterThanOrEqual(6);
  });
});
