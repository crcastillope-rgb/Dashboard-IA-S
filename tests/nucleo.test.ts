// Pruebas de las reglas, con datos de ejemplo: no dependen de lo que digan las noticias.
import { describe, expect, it } from 'vitest';
import type { CatalogoFuentes, DefRanking, Entidad, Visual } from '../src/nucleo/tipos.ts';
import { aCsv, enLista, fmtDia, fmtFecha, fmtNum, fmtPrecio, norm, relativo, slug, sumarDias, urlsDe, vacio } from '../src/nucleo/util.ts';
import { cargarTemas } from '../src/nucleo/cargar.ts';
import { cambioSolo, buscarFila, esImporta, idFila, normalizarTema, origen, propias, tituloNoticia, valores } from '../src/nucleo/tema.ts';
import { agrupar, alternarFiltro, coincideBusqueda, elegidos, enPeriodo, filtrar, filtrosVacios, opcionesGlobales, opcionesTema } from '../src/nucleo/filtros.ts';
import { hallazgo } from '../src/nucleo/hallazgo.ts';
import { calcularKpi } from '../src/nucleo/kpis.ts';
import { crearIndice, relacionados } from '../src/nucleo/entidades.ts';
import { biblioteca, clasificar, fuentesDe, porConfirmar, respaldo, tituloDeUrl } from '../src/nucleo/fuentes.ts';
import { buscar, claveRegistro, crearDocumentos, marcar } from '../src/nucleo/buscar.ts';
import { etiquetaNovedad, novedades } from '../src/nucleo/novedades.ts';
import { modelosFiltrados, modelosPorEstado, ordenarModelos, semana } from '../src/nucleo/inicio.ts';
import { armarRankings, empatados, fmtPuntaje } from '../src/nucleo/rankings.ts';
import { esExacta, eventosDe, tramosDe } from '../src/nucleo/tiempo.ts';
import { partesFicha, resumen, textoPrincipal } from '../src/nucleo/ficha.ts';
import { comparar, partir, urlSegura } from '../src/nucleo/texto.ts';
import { escribirRuta, leerRuta, rutaInicial } from '../src/nucleo/ruta.ts';

const IMPORTA = { etiqueta: 'Por qué te importa', tipo: 'texto' };
const { temas, avisos } = cargarTemas({
  'modelos.json': {
    titulo: 'Modelos',
    orden: 1,
    actualizado: '2026-12-27',
    campos: {
      modelo: { etiqueta: 'Modelo', tipo: 'texto' },
      empresa: { etiqueta: 'Empresa', tipo: 'categoria', separador: '|' },
      area: { etiqueta: 'Área', tipo: 'categoria' },
      estado: { etiqueta: 'Estado', tipo: 'estado', tonos: { Disponible: 'ok', 'Pesos abiertos': 'ok', Anunciado: 'neutral' } },
      acceso: { etiqueta: 'Acceso', tipo: 'categoria' },
      frontera: { etiqueta: 'De frontera', tipo: 'categoria' },
      fecha: { etiqueta: 'Fecha', tipo: 'fecha' },
      precio: { etiqueta: 'Precio', tipo: 'numero', unidad: 'US$ por millón de tokens' },
      descarga: { etiqueta: 'Descarga', tipo: 'enlace', opcional: true },
      que_paso: { etiqueta: 'Qué trae', tipo: 'texto' },
      por_que_importa: IMPORTA,
      fecha_futura: { etiqueta: 'Próxima fecha', tipo: 'fecha', opcional: true },
      hito: { etiqueta: 'Qué pasa ese día', tipo: 'texto', derivado: true },
      fuente: { etiqueta: 'Fuente', tipo: 'url' },
      mas: { etiqueta: 'Más fuentes', tipo: 'urls', opcional: true },
    },
    filtros: [{ campo: 'empresa', global: 'empresa' }, { campo: 'area', global: 'area' }, { campo: 'fecha', global: 'fecha' }, { campo: 'estado' }, { campo: 'acceso' }],
    kpis: [{ titulo: 'Total' }, { titulo: 'Disponibles', donde: { estado: 'Disponible' } }, { titulo: 'Próxima', regla: 'min', campo: 'fecha_futura', donde: { fecha_futura: { desde: 'hoy' } } }],
    datos: [
      { modelo: 'Nube 6.2', empresa: 'Cirro', area: 'Texto', estado: 'Disponible', acceso: 'Cerrado', frontera: 'No', fecha: '2026-12-21', precio: 8, que_paso: 'Cirro renovó su modelo mayor y Estrato lo revende en su nube desde el primer día.', por_que_importa: 'Cambia el nombre en tu código.', fuente: 'https://cirro.example/nube-6-2', nuevo: true, fecha_detectado: '2026-12-27' },
      { modelo: 'Nube 6', empresa: 'Cirro', area: 'Texto', estado: 'Disponible', acceso: 'Cerrado', frontera: 'Sí', fecha: '2026-10-01', precio: 0.02475, que_paso: 'Fue el primero de la familia y todavía se usa mucho en aplicaciones de empresas.', por_que_importa: 'Se apaga en febrero.', fecha_futura: '2027-02-10', hito: 'Se apaga Nube 6', fuente: 'https://blog.example/x', mas: 'https://diario.example/1  |  https://otro.example/2' },
      { modelo: 'Niebla', empresa: 'Estrato | Cirro', area: 'Código', estado: 'Pesos abiertos', acceso: 'Pesos abiertos', frontera: null, fecha: '2026-12-01', precio: null, descarga: 'https://pesos.example/niebla', que_paso: null, por_que_importa: null, fuente: null },
    ],
  },
  'apagados.json': {
    titulo: 'Apagados',
    orden: 5,
    actualizado: '2026-12-27',
    campos: { titular: { etiqueta: 'Qué pasa', tipo: 'texto' }, modelo: { etiqueta: 'Modelo', tipo: 'texto' }, tipo_cambio: { etiqueta: 'Tipo', tipo: 'estado' }, que_es: { etiqueta: 'Qué es', tipo: 'categoria' }, fecha: { etiqueta: 'Fecha', tipo: 'fecha' }, fecha_efectiva: { etiqueta: 'Cuándo', tipo: 'fecha' }, fuente: { etiqueta: 'Fuente', tipo: 'url' } },
    datos: [
      { titular: 'Nube 4 se retira', modelo: 'Nube 4', tipo_cambio: 'Se apaga', que_es: 'Modelo', fecha: '2026-12-22', fecha_efectiva: '2027-01-14', fuente: 'https://cirro.example/apagados' },
      { titular: 'Nube 3 ya no responde', modelo: 'Nube 3', tipo_cambio: 'Ya se apagó', que_es: 'Modelo', fecha: '2026-09-01', fecha_efectiva: '2026-12-11', fuente: 'https://cirro.example/apagados' },
      { titular: 'Termina un descuento', modelo: 'Plan', tipo_cambio: 'Cambia de precio o de límite', que_es: 'Precio o límite', fecha: '2026-12-22', fecha_efectiva: '2026-12-31', fuente: 'https://cirro.example/precios' },
    ],
  },
  'filtraciones.json': {
    titulo: 'Filtraciones',
    categoria: 'Sin confirmar',
    orden: 4,
    actualizado: '2026-12-27',
    campos: { titular: { etiqueta: 'Qué se dice', tipo: 'texto' }, fiabilidad: { etiqueta: 'Fiabilidad', tipo: 'estado', tonos: { Alta: 'warn', Baja: 'neutral' } }, resultado: { etiqueta: 'Resultado', tipo: 'categoria' }, tipo: { etiqueta: 'De qué', tipo: 'categoria' }, certeza: { etiqueta: 'Certeza', tipo: 'categoria' }, fecha: { etiqueta: 'Fecha', tipo: 'fecha' }, que_significaria: { etiqueta: 'Qué significaría', tipo: 'texto', lampara: true }, fecha_futura: { etiqueta: 'Fecha', tipo: 'fecha' }, fuente: { etiqueta: 'Fuente', tipo: 'url' } },
    datos: [
      { titular: 'Nube 7 saldría en marzo', fiabilidad: 'Baja', resultado: 'Pendiente', tipo: 'Modelo', certeza: 'Sin confirmar', fecha: '2026-12-20', que_significaria: 'Nada por ahora.', fecha_futura: '2027-03-01', fuente: 'https://blog.example/rumor' },
      { titular: 'Nube 6.2 sale esta semana', fiabilidad: 'Alta', resultado: 'Se confirmó', tipo: 'Modelo', certeza: 'Sin confirmar', fecha: '2026-12-19', que_significaria: 'Ya salió.', fuente: 'https://blog.example/rumor-2' },
    ],
  },
  'abiertos.json': { titulo: 'Abiertos', orden: 2, deriva: { de: 'modelos', donde: { descarga: { existe: true } } }, campos: { acceso: { etiqueta: 'Tipo de acceso' } } },
  'calendario.json': { titulo: 'Lo que viene', orden: 6, recoge: { campo: 'fecha_futura', tipo: { modelos: 'Modelo' } }, campos: { titular: { etiqueta: 'Qué viene', tipo: 'texto' }, fuente: { etiqueta: 'Fuente', tipo: 'url' } }, datos: [{ titular: 'Feria', fecha_futura: '2027-01-06', tipo: 'Evento', fuente: 'https://diario.example/feria' }, { titular: 'Congreso', fecha_futura: '2027-06-20', tipo: 'Evento', fuente: 'https://diario.example/congreso' }] },
});
const tema = (id: string) => temas.find((t) => t.id === id)!;
const modelos = tema('modelos');
const filtraciones = tema('filtraciones');
const fila = (i: number) => modelos.filas[i]!;
const entidades: Entidad[] = [
  { id: 'cirro', nombre: 'Cirro', clase: 'empresa', tipo: 'Laboratorio', pais: 'Chile', alias: ['Cirro', 'Cirro Labs'] },
  { id: 'estrato', nombre: 'Estrato', clase: 'empresa', tipo: 'Nube', alias: ['Estrato'] },
  { id: 'nube-6', nombre: 'Nube 6', clase: 'modelo', tipo: 'Texto', alias: ['Nube 6'], dueno: 'cirro' },
  { id: 'nube-6-2', nombre: 'Nube 6.2', clase: 'modelo', tipo: 'Texto', alias: ['Nube 6.2', 'nube-6-2'], dueno: 'cirro' },
];
const ix = crearIndice(entidades, temas);
const catalogo: CatalogoFuentes = {
  tipos: { oficial: { nombre: 'Oficial', ayuda: '', peso: 5 }, tecnica: { nombre: 'Técnica', ayuda: '', peso: 5 }, especializada: { nombre: 'Especializada', ayuda: '', peso: 4 }, prensa: { nombre: 'Prensa', ayuda: '', peso: 3 }, directorio: { nombre: 'Blog', ayuda: '', peso: 1 }, otra: { nombre: 'Otra', ayuda: '', peso: 2 } },
  dominios: { 'cirro.example': { nombre: 'Cirro', tipo: 'oficial' }, 'blog.example': { nombre: 'Un blog', tipo: 'directorio' }, 'diario.example': { nombre: 'Diario', tipo: 'prensa' } },
};
const REF = '2026-12-27';

describe('utilidades', () => {
  it('compara sin tildes ni mayúsculas', () => expect(norm('  Título  ÁREA ')).toBe('titulo area'));
  it('reconoce los vacíos', () => expect([null, '', ' — ', '-', 0, 'x'].map(vacio)).toEqual([true, true, true, true, false, false]));
  it('escribe números y fechas como en Chile, sin borrar los chicos', () => {
    expect(fmtNum(1050000)).toBe('1.050.000');
    expect(fmtNum(4.3)).toBe('4,3');
    expect(fmtNum(0.02475)).toBe('0,0248');
    expect(fmtFecha('2026-12-22')).toBe('22\u00a0dic\u00a02026');
    expect([fmtPrecio(8), fmtPrecio(0.3), fmtPrecio(0.02475)]).toEqual(['8', '0,30', '0,0248']);
    expect([fmtFecha('2099-12-31'), fmtDia('2026-12-22')]).toEqual(['—', '22\u00a0dic']);
  });
  it('dice cuánto falta en palabras', () => {
    expect(['2026-12-22', '2026-12-23', '2027-01-26', '2027-04-15', '2029-06-30', '2026-12-09'].map((f) => relativo(f, '2026-12-22'))).toEqual(['hoy', 'mañana', 'en 35 días', 'en 4 meses', 'en 3 años', 'hace 13 días']);
    expect([sumarDias('2026-12-27', 7), sumarDias('2027-03-01', -1)]).toEqual(['2027-01-03', '2027-02-28']);
  });
  it('separa enlaces y arma direcciones cortas', () => {
    expect(urlsDe('https://a.cl/x  |  https://b.cl/y')).toEqual(['https://a.cl/x', 'https://b.cl/y']);
    expect(slug('GPT-6.3 Astra – «edición»')).toBe('gpt-6-3-astra-edicion');
  });
  it('une listas en español', () => {
    expect(enLista(['Chile'])).toBe('Chile');
    expect(enLista(['Chile', 'Australia', 'Indonesia'])).toBe('Chile, Australia e Indonesia');
  });
  it('exporta CSV seguro para Excel', () => {
    const csv = aCsv([{ clave: 'a', etiqueta: 'A' }, { clave: 'b', etiqueta: 'B;' }], [{ a: 'x"y', b: '=1+1' }, { a: 'US$\u00a08', b: null }]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('A;"B;"\r\n"x""y";\'=1+1\r\nUS$ 8;');
  });
});

describe('temas', () => {
  it('arma un tema aunque el JSON traiga solo datos', () => {
    const t = normalizarTema({ datos: [{ nombre: 'A', empresa: 'Uno' }, { nombre: 'B', empresa: 'Dos' }] }, 'minimo');
    expect(t.titulo).toBe('Minimo');
    expect(t.campos.nombre!.tipo).toBe('texto');
    expect(t.filtros).toEqual([{ campo: 'empresa', global: 'empresa', etiqueta: 'Empresa' }]);
    expect(t.visuales.at(-1)!.tipo).toBe('table');
  });
  it('no se cae con un archivo roto y avisa', () => {
    expect(avisos).toEqual([]);
    const r = cargarTemas({ 'a.json': { datos: [{ x: 1 }] }, 'b.json': { id: 'a', datos: [] }, 'c.json': null, '_borrador.json': {}, 'd.json': { deriva: { de: 'no-existe' } } });
    expect(r.temas.map((t) => t.id).sort()).toEqual(['a', 'c']);
    expect(r.avisos).toHaveLength(1);
  });
  it('separa valores múltiples', () => expect(valores(modelos, fila(2), 'empresa')).toEqual(['Estrato', 'Cirro']));
  it('cada registro se puede volver a encontrar por su identificador', () => {
    const t = normalizarTema({ datos: [{ n: 'Igual' }, { n: 'Igual' }, { n: 'Otro' }] }, 'x');
    expect(t.filas.map((f) => idFila(t, f))).toEqual(['igual', 'igual-2', 'otro']);
    for (const f of t.filas) expect(buscarFila(t, idFila(t, f))).toBe(f);
  });
  it('reconoce la columna que va en amarillo', () => {
    expect(esImporta(modelos.campos.por_que_importa!)).toBe(true);
    expect(esImporta(modelos.campos.que_paso!)).toBe(false);
    expect(esImporta({ etiqueta: 'Nota', tipo: 'texto', destacado: true })).toBe(true);
  });
  it('una cifra no queda sola al final de una línea', () => {
    const t = normalizarTema({ datos: [{ n: 'Cuesta US$ 8 y sube 30 %' }] }, 'x');
    expect(t.filas[0]!.n).toBe('Cuesta US$\u00a08 y sube 30\u00a0%');
  });
  it('lo que está en «Sin confirmar» queda marcado', () => expect([modelos.sinConfirmar, filtraciones.sinConfirmar]).toEqual([false, true]));
  it('un modelo nuevo se anuncia con todas sus letras', () => {
    expect(tituloNoticia(modelos, fila(0))).toBe('Modelo nuevo: Nube 6.2, de Cirro');
    expect(tituloNoticia(tema('apagados'), tema('apagados').filas[0]!)).toBe('Nube 4 se retira');
  });
});

describe('registros prestados', () => {
  it('un tema puede mostrar parte de otro sin repetir sus registros', () => {
    const t = tema('abiertos');
    expect(t.filas.map((f) => f.modelo)).toEqual(['Niebla']);
    expect(t.campos.acceso!.etiqueta).toBe('Tipo de acceso');
    expect(t.actualizado).toBe('2026-12-27');
    expect(origen({ t, f: t.filas[0]! })).toEqual({ t: modelos, f: fila(2) });
    expect(claveRegistro({ t, f: t.filas[0]! })).toBe('modelos.niebla');
    expect(propias(t)).toEqual([]);
  });
  it('el calendario junta las fechas de todos, en orden y sin lo que no está confirmado', () => {
    const t = tema('calendario');
    expect(t.filas.map((f) => [f.titular, f.tipo])).toEqual([['Feria', 'Evento'], ['Se apaga Nube 6', 'Modelo'], ['Congreso', 'Evento']]);
    expect(propias(t)).toHaveLength(2);
    expect(claveRegistro({ t, f: t.filas[1]! })).toBe('modelos.nube-6');
  });
  it('no cuentan dos veces en ningún lado', () => {
    expect(opcionesGlobales(temas, 'empresa').find((o) => o.valor === 'Cirro')!.n).toBe(3);
    expect(biblioteca(temas, {}, catalogo).find((s) => s.dominio === 'blog.example')!.usos).toBe(3);
    expect(crearDocumentos(temas, ix, []).filter((d) => d.destino.c === 'registro')).toHaveLength(3 + 3 + 2 + 2);
  });
});

describe('filtros', () => {
  it('filtra por empresa aunque el registro tenga dos', () => {
    const e = alternarFiltro(filtrosVacios(), modelos, 'empresa', 'estrato');
    expect(e.globales.empresa).toEqual(['estrato']);
    expect(filtrar(modelos, e).map((f) => f.modelo)).toEqual(['Niebla']);
  });
  it('combina filtros y permite «Sin dato»', () => {
    let e = alternarFiltro(filtrosVacios(), modelos, 'empresa', 'Cirro');
    e = alternarFiltro(e, modelos, 'frontera', 'Sin dato');
    expect(filtrar(modelos, e).map((f) => f.modelo)).toEqual(['Niebla']);
    expect(elegidos(e, modelos, 'frontera')).toEqual(['Sin dato']);
  });
  it('un clic simple reemplaza y el segundo clic quita', () => {
    let e = alternarFiltro(filtrosVacios(), modelos, 'estado', 'Disponible', { solo: true });
    expect(filtrar(modelos, e)).toHaveLength(2);
    e = alternarFiltro(e, modelos, 'estado', 'Pesos abiertos', { solo: true });
    expect(filtrar(modelos, e)).toHaveLength(1);
    e = alternarFiltro(e, modelos, 'estado', 'Pesos abiertos', { solo: true });
    expect(filtrar(modelos, e)).toHaveLength(3);
  });
  it('los períodos se cuentan desde la fecha de los datos, no desde hoy', () => {
    expect(enPeriodo('2026-12-20', 'Últimos 7 días', REF)).toBe(true);
    expect(enPeriodo('2026-12-19', 'Últimos 7 días', REF)).toBe(false);
    expect(enPeriodo('2026-12-28', 'Últimos 7 días', REF)).toBe(false);
    expect(opcionesTema(modelos, filtrosVacios(), 'fecha', REF).map((o) => [o.valor, o.n])).toEqual([['Últimos 7 días', 1], ['Últimos 30 días', 2], ['Últimos 90 días', 3], ['Este año', 3]]);
    const e = { ...filtrosVacios(), globales: { ...filtrosVacios().globales, fecha: ['Últimos 30 días'] } };
    expect(filtrar(modelos, e).map((f) => f.modelo)).toEqual(['Nube 6.2', 'Niebla']);
  });
  it('las opciones de una columna no se filtran a sí mismas', () => {
    const e = alternarFiltro(filtrosVacios(), modelos, 'empresa', 'Estrato');
    expect(opcionesTema(modelos, e, 'empresa').map((o) => [o.valor, o.n])).toEqual([['Cirro', 3], ['Estrato', 1]]);
  });
  it('busca todas las palabras sin tildes', () => {
    expect(coincideBusqueda(modelos, fila(0), 'REVENDE nube')).toBe(true);
    expect(coincideBusqueda(modelos, fila(0), 'nube marte')).toBe(false);
  });
  it('agrupa, suma y junta el resto en «Otros»', () => {
    const t = normalizarTema({ campos: { c: { etiqueta: 'C', tipo: 'categoria' } }, datos: 'aaabbcdef'.split('').map((c, i) => ({ c, v: i })) }, 'g');
    const { grupos, otros } = agrupar(t, t.filas, 'c', 'count', 4);
    expect(grupos.map((g) => [g.valor, g.n])).toEqual([['a', 3], ['b', 2], ['c', 1]]);
    expect(otros).toMatchObject({ valor: 'Otros 3', n: 3 });
  });
});

describe('indicadores', () => {
  it('cuenta, suma y busca extremos', () => {
    expect(calcularKpi(modelos.kpis[1]!, modelos.filas, modelos)).toMatchObject({ valor: 2, sub: 'de 3' });
    expect(calcularKpi({ titulo: 'x', regla: 'unique', campo: 'empresa' }, modelos.filas, modelos).valor).toBe(2);
    expect(calcularKpi({ titulo: 'x', regla: 'max', campo: 'fecha' }, modelos.filas, modelos, REF)).toMatchObject({ texto: '21\u00a0dic\u00a02026', sub: 'hace 6 días' });
  });
  it('la próxima fecha se calcula desde hoy', () => {
    expect(calcularKpi(modelos.kpis[2]!, modelos.filas, modelos, '2027-01-17')).toMatchObject({ valor: '2027-02-10', sub: 'en 24 días' });
    expect(calcularKpi(modelos.kpis[2]!, modelos.filas, modelos, '2028-01-01').texto).toBe('—');
  });
});

describe('empresas y modelos', () => {
  const en = (texto: string) => ix.trozos(texto).flatMap((x) => (x.e ? [x.e.id] : []));
  it('no confunde una versión con otra ni con parte de una palabra', () => {
    expect(en('Nube 6.2 reemplaza a Nube 6.')).toEqual(['nube-6-2', 'nube-6']);
    expect(en('Nube 6.5 y Nube 61 no están')).toEqual([]);
    expect(en('Los cirros y Cirrostrato')).toEqual([]);
    expect(en('Entra a Cirro.ai')).toEqual([]);
  });
  it('conserva el texto al partirlo', () => {
    const t = 'Cirro–Estrato (Nube 6.2, 2026)';
    expect(ix.trozos(t).map((x) => x.t).join('')).toBe(t);
  });
  it('resuelve nombres escritos de otra forma', () => {
    expect(ix.resolver('Cirro Labs')?.id).toBe('cirro');
    expect(ix.resolver('Cirro y Estrato')).toBeNull();
    expect(ix.resolver('Empresa desconocida')).toBeNull();
  });
  it('relaciona registros de otros temas por el modelo que nombran', () => {
    expect(relacionados(ix, modelos, fila(0)).map((r) => r.f.titular)).toEqual(['Nube 6.2 sale esta semana']);
  });
});

describe('fuentes', () => {
  it('clasifica por sitio y ordena las más sólidas primero', () => {
    expect(clasificar('https://www.cirro.example/x', catalogo)).toMatchObject({ tipo: 'oficial', nombre: 'Cirro' });
    expect(clasificar('https://sitio-nuevo.cl/x', catalogo)).toMatchObject({ tipo: 'otra', nombre: 'sitio-nuevo.cl' });
    expect(fuentesDe(modelos, fila(1), catalogo).map((f) => f.dominio)).toEqual(['diario.example', 'otro.example', 'blog.example']);
    expect(respaldo(fuentesDe(modelos, fila(0), catalogo))).toBe('fuerte');
  });
  it('una descarga no es una fuente', () => expect(fuentesDe(modelos, fila(2), catalogo)).toEqual([]));
  it('avisa qué conviene confirmar, sin contar las filtraciones', () => expect(porConfirmar(temas, catalogo).map((x) => x.r.f.modelo ?? x.r.f.titular)).toEqual(['Niebla']));
  it('saca de qué habla un enlace desde su dirección', () => {
    expect(tituloDeUrl('https://www.ejemplo.com/news/2026/nuevo-modelo-abierto')).toBe('Nuevo modelo abierto');
    expect(tituloDeUrl('https://x.org/docs/informe_final_2025.pdf')).toBe('Informe final 2025 (PDF)');
    expect(tituloDeUrl('https://openai.com/index/introducing-gpt-6-3-astra/')).toBe('Introducing GPT 6.3 Astra');
    expect(tituloDeUrl('https://epoch.ai/data/eci_scores.csv')).toBe('ECI scores (CSV)');
    expect(tituloDeUrl('https://www.kimi.ai/blog/kimi-k3-1-pro')).toBe('Kimi k3.1 pro');
    expect(tituloDeUrl('https://github.com/deepseek-ai/DeepInfer')).toBe('deepseek-ai/DeepInfer');
    expect(tituloDeUrl('https://github.com/advisories/GHSA-9fp9-43mj-jp2w')).toBe('GHSA-9fp9-43mj-jp2w');
    expect(tituloDeUrl('https://arxiv.org/abs/2612.02442')).toBe('2612.02442');
    expect(tituloDeUrl('https://ejemplo.com/article/d20261224-sub14965-nota1.html')).toBe('');
    expect(tituloDeUrl('no es una dirección')).toBe('');
  });
});

describe('buscador', () => {
  const docs = crearDocumentos(temas, ix, [{ titulo: 'Fuentes', detalle: 'De dónde sale cada dato', vista: 'fuentes' }]);
  it('encuentra la empresa antes que sus menciones', () => expect(buscar(docs, 'estrato')[0]!.destino).toMatchObject({ c: 'entidad', e: { id: 'estrato' } }));
  it('pide todas las palabras y muestra dónde aparecen', () => {
    const r = buscar(docs, 'nube revende');
    expect(r).toHaveLength(1);
    expect(r[0]!.fragmento).toContain('revende');
    expect(buscar(docs, 'nube xyzabc')).toEqual([]);
    expect(buscar(docs, '   ')).toEqual([]);
  });
  it('marca la coincidencia sin perder tildes', () => expect(marcar('Simulación dinámica', 'simulacion')).toEqual([{ t: 'Simulación', m: true }, { t: ' dinámica', m: false }]));
});

describe('textos', () => {
  it('convierte enlaces y negritas', () => {
    expect(partir('**Aviso:** mira https://x.cl/nota.').map((x) => x.c)).toEqual(['negrita', 'texto', 'enlace', 'texto']);
    expect(partir('[[ejemplo.com]](https://www.ejemplo.com/)')).toEqual([{ c: 'enlace', t: 'ejemplo.com', href: 'https://www.ejemplo.com/' }]);
  });
  it('enlaza cada empresa una sola vez', () => expect(partir('Cirro y otra vez Cirro', ix).filter((x) => x.c === 'entidad')).toHaveLength(1));
  it('no enlaza direcciones peligrosas', () => {
    expect(urlSegura('javascript:alert(1)')).toBeNull();
    expect(urlSegura(' https://x.cl ')).toBe('https://x.cl');
  });
  it('muestra qué cambió, o avisa si el texto es otro', () => {
    expect(comparar('El modelo cuesta 8 dólares por millón de tokens.', 'El modelo cuesta 4 dólares por millón de tokens.')!.filter((x) => x.c !== 'igual')).toEqual([{ t: '8', c: 'fuera' }, { t: '4', c: 'nueva' }]);
    expect(comparar('Sale en enero para todos', 'Se atrasa sin fecha conocida')).toBeNull();
  });
});

describe('ficha', () => {
  it('ordena lo corto, lo largo, lo que importa y los enlaces', () => {
    const p = partesFicha(modelos, fila(0));
    expect(p.estado).toEqual({ texto: 'Disponible', tono: 'ok' });
    expect(p.cortos.map((d) => [d.campo, d.texto])).toEqual([['empresa', 'Cirro'], ['area', 'Texto'], ['acceso', 'Cerrado'], ['frontera', 'No'], ['fecha', '21\u00a0dic\u00a02026'], ['precio', 'US$\u00a08 por millón de tokens']]);
    expect(p.largos.map((d) => d.campo)).toEqual(['que_paso']);
    expect(p.importa.map((d) => d.texto)).toEqual(['Cambia el nombre en tu código.']);
    expect(textoPrincipal(p)!.campo).toBe('que_paso');
  });
  it('dice «Sin dato» cuando falta algo, menos en las columnas opcionales', () => {
    const p = partesFicha(modelos, fila(2));
    expect(p.cortos.filter((d) => d.falta).map((d) => d.campo)).toEqual(['frontera', 'precio', 'que_paso', 'por_que_importa']);
    expect(p.enlaces.map((d) => d.texto)).toEqual(['https://pesos.example/niebla']);
    expect(p.cortos.find((d) => d.campo === 'empresa')!.texto).toBe('Estrato y Cirro');
  });
  it('una filtración lleva su medidor y la lámpara, nunca el amarillo ni un estado', () => {
    const p = partesFicha(filtraciones, filtraciones.filas[0]!);
    expect(p.fiabilidad).toEqual({ texto: 'Baja', nivel: 1 });
    expect([p.estado, p.importa]).toEqual([null, []]);
    expect(p.lampara.map((d) => d.campo)).toEqual(['que_significaria']);
  });
  it('el resumen para copiar avisa primero si no está confirmado', () => {
    const r = resumen(modelos, fila(0), ['https://a.cl/1']);
    expect(r.startsWith('*Nube 6.2*')).toBe(true);
    expect(r).toContain('*Por qué te importa*\nCambia el nombre en tu código.');
    expect(r.endsWith('Fuente:\nhttps://a.cl/1')).toBe(true);
    expect(resumen(filtraciones, filtraciones.filas[0]!, []).split('\n')[0]).toBe('SIN CONFIRMAR');
    expect(resumen(modelos, fila(2), [])).not.toContain('Sin dato');
    expect(r, 'sin espacios raros al pegarlo').not.toContain('\u00a0');
  });
});

describe('rankings', () => {
  const def = (id: string, escala: DefRanking['escala']): DefRanking => ({ id, mide: 'x', lectura: 'y', sitio: 'z', url: 'https://z.cl', escala });
  const t = normalizarTema(
    {
      campos: { fila: { etiqueta: 'Fila', tipo: 'texto' }, puntaje: { etiqueta: 'Puntaje', tipo: 'numero', unidadEn: 'unidad' } },
      datos: [
        { fila: 'a2', ranking: 'A', puesto: 2, modelo: 'Dos', puntaje: 1539, puntaje_min: 1533, puntaje_max: 1545, unidad: 'puntos', fecha_tabla: '2026-12-24' },
        { fila: 'a1', ranking: 'A', puesto: 1, modelo: 'Uno', puntaje: 1548, puntaje_min: 1538, puntaje_max: 1557, unidad: 'puntos', fecha_tabla: '2026-12-24' },
        { fila: 'a3', ranking: 'A', puesto: 3, modelo: 'Tres', puntaje: 1531, puntaje_min: 1527, puntaje_max: 1536, unidad: 'puntos', fecha_tabla: '2026-12-24' },
        { fila: 'b1', ranking: 'B', puesto: 1, modelo: 'Uno', puntaje: 71.2, puntaje_min: null, puntaje_max: null, unidad: '% de tareas resueltas', fecha_tabla: '2026-12-20' },
      ],
    },
    'rankings',
  );
  const [a, b] = armarRankings(t, t.filas, [def('A', 'puntos'), def('B', 'porcentaje')]);
  it('no los mezcla: cada uno con sus puestos y su escala', () => {
    expect(a!.puestos.map((p) => p.modelo)).toEqual(['Uno', 'Dos', 'Tres']);
    expect([a!.escalaMin, a!.escalaMax]).toEqual([1527, 1557]);
    expect(b!.puestos).toHaveLength(1);
  });
  it('avisa el empate técnico cuando los márgenes se cruzan', () => {
    expect(empatados(a!).map((p) => p.modelo)).toEqual(['Dos']);
    expect(a!.puestos[2]!.cruza).toEqual(['Dos']);
    expect(empatados(b!)).toEqual([]);
  });
  it('filtrar no cambia los empates ni la escala', () => {
    const [x] = armarRankings(t, [t.filas[0]!], [def('A', 'puntos')]);
    expect(x).toMatchObject({ escalaMin: 1527, escalaMax: 1557 });
    expect(x!.puestos.map((p) => [p.modelo, p.empate])).toEqual([['Dos', true]]);
  });
  it('escribe cada puntaje con su unidad', () => {
    expect(fmtPuntaje(1548, 'puntos')).toBe('1.548 puntos');
    expect(fmtPuntaje(1548, 'puntos', true)).toBe('1.548');
    expect(fmtPuntaje(71.2, '% de tareas resueltas', true)).toBe('71,2\u00a0%');
    expect(fmtPuntaje(110, 'billones de tokens por semana', true)).toBe('110 billones');
    expect([a!.dec, b!.dec, fmtPuntaje(0.19, 'puntos', true, 3)]).toEqual([0, 1, '0,190']);
  });
});

describe('tiempo', () => {
  it('distingue fechas exactas de aproximadas', () => {
    expect(['26-ene-2027', '5–7 abr 2027'].every(esExacta)).toBe(true);
    expect(['Mediados 2027', 'mar-2027', '2029'].some(esExacta)).toBe(false);
  });
  it('ordena los eventos y deja fuera los que no tienen fecha', () => expect(eventosDe(modelos, modelos.filas, 'fecha_futura').map((e) => [e.iso, e.cuando])).toEqual([['2027-02-10', '10\u00a0feb\u00a02027']]));
  it('ningún evento se pierde al repartirlo en tramos', () => {
    const ev = (fechas: string[]) => fechas.map((iso, i) => ({ f: { __i: i }, iso, cuando: iso }));
    for (const fechas of [['2027-01-05'], ['2026-11-30', '2026-12-06', '2026-12-07', '2026-12-27'], ['2026-12-09', '2027-01-26', '2027-04-20', '2029-06-30', '2034-06-30'], ['2020-01-01', '2023-07-24', '2026-12-10'], ['2030-01-01', '2040-01-01']]) {
      const tramos = tramosDe(ev(fechas), '2026-12-22');
      expect(tramos.flatMap((t) => t.ev), fechas.join()).toHaveLength(fechas.length);
      expect(new Set(tramos.map((t) => t.clave)).size).toBe(tramos.length);
    }
    expect(tramosDe([], '2026-12-22')).toEqual([]);
  });
  it('lo reciente va por semanas, de lunes a domingo; lo lejano, por meses', () => {
    const ev = (fechas: string[]) => fechas.map((iso, i) => ({ f: { __i: i }, iso, cuando: iso }));
    const s = tramosDe(ev(['2026-12-06', '2026-12-07', '2026-12-27']), '2026-12-27');
    expect(s.map((t) => [t.desde, t.et, t.anio, t.ev.length])).toEqual([['2026-11-30', '30', 'nov', 1], ['2026-12-07', '7', 'dic', 1], ['2026-12-14', '14', '', 0], ['2026-12-21', '21', '', 1]]);
    expect(s.at(-1)!.actual).toBe(true);
    expect(tramosDe(ev(['2026-03-27', '2026-12-27']), '2026-12-27')[0]!.clave[0]).toBe('m');
  });
});

describe('lo que vence', () => {
  const crudo = {
    'apagados.json': {
      campos: {
        titular: { etiqueta: 'Qué pasa', tipo: 'texto' },
        tipo_cambio: { etiqueta: 'Tipo', tipo: 'estado', tonos: { 'Se apaga': 'bad', 'Ya se apagó': 'neutral' }, vence: { fecha: 'fecha_efectiva', de: 'Se apaga', a: 'Ya se apagó' } },
        fecha_efectiva: { etiqueta: 'Cuándo', tipo: 'fecha' },
      },
      datos: [
        { titular: 'Nube 4 se retira', tipo_cambio: 'Se apaga', fecha_efectiva: '2027-01-14' },
        { titular: 'Nube 5 se retira, pero el día puede moverse', tipo_cambio: 'Se apaga', fecha_efectiva: '2027-01-14', fecha_tentativa: true },
        { titular: 'Nube 6 se retira sin fecha', tipo_cambio: 'Se apaga', fecha_efectiva: null },
      ],
    },
    'leyes.json': {
      campos: { titular: { etiqueta: 'Ley', tipo: 'texto' }, etapa: { etiqueta: 'Etapa', tipo: 'estado', vence: { fecha: 'rige_desde', de: 'Aprobada pero aún no rige', a: 'Vigente', mismo_dia: true } }, rige_desde: { etiqueta: 'Rige desde', tipo: 'fecha' } },
      datos: [{ titular: 'Ley de nubes', etapa: 'Aprobada pero aún no rige', rige_desde: '2027-01-14' }],
    },
  };
  const estados = (hoy?: string) => cargarTemas(structuredClone(crudo), hoy).temas.flatMap((t) => t.filas.map((f) => f.tipo_cambio ?? f.etapa));
  const SIN_CAMBIOS = ['Se apaga', 'Se apaga', 'Se apaga', 'Aprobada pero aún no rige'];
  it('el estado cambia solo cuando llega la fecha', () => {
    expect(estados('2027-01-13')).toEqual(SIN_CAMBIOS);
    expect(estados('2027-01-14')).toEqual(['Se apaga', 'Se apaga', 'Se apaga', 'Vigente']);
    expect(estados('2027-01-15')).toEqual(['Ya se apagó', 'Se apaga', 'Se apaga', 'Vigente']);
  });
  it('sin la fecha de hoy, los datos quedan como están escritos', () => expect(estados()).toEqual(SIN_CAMBIOS));
  it('la ficha y el resumen avisan que falta confirmarlo', () => {
    const t = cargarTemas(structuredClone(crudo), '2027-02-01').temas.find((x) => x.id === 'apagados')!;
    expect(t.filas.map(cambioSolo)).toEqual(['2027-01-14', null, null]);
    expect(resumen(t, t.filas[0]!, [])).toContain('El 14 de enero de 2027 se cumplió la fecha anunciada');
    expect(resumen(t, t.filas[1]!, [])).not.toContain('se cumplió la fecha');
  });
});

describe('portada y novedades', () => {
  const apagados = tema('apagados');
  it('ordena los modelos según si ya se pueden usar, y suma los que se van', () => {
    const filas = modelosPorEstado(modelos, modelos.filas, apagados, apagados.filas);
    expect(filas.map((e) => [e.estado, e.registros.length, e.encendido])).toEqual([['Disponible', 2, true], ['Pesos abiertos', 1, true], ['Se apaga pronto', 1, true], ['Retirado', 1, false]]);
    expect(modelosPorEstado(null, [], null, [])).toEqual([]);
  });
  it('primero los de frontera y después los más recientes', () => {
    expect(ordenarModelos(modelos.filas.map((f) => ({ t: modelos, f }))).map((r) => r.f.modelo)).toEqual(['Nube 6', 'Nube 6.2', 'Niebla']);
  });
  it('la frase de la semana cuenta desde la fecha de los datos', () => {
    expect(semana(modelos.filas, apagados.filas, REF)).toEqual({ nuevos: 1, abiertos: 0, apagados: 1 });
    expect(semana(modelos.filas, apagados.filas, '2027-03-01')).toEqual({ nuevos: 0, abiertos: 0, apagados: 0 });
  });
  it('en la fila «Filtrados» solo van los modelos que siguen pendientes', () => expect(modelosFiltrados(filtraciones.filas).map((f) => f.titular)).toEqual(['Nube 7 saldría en marzo']));
  it('las novedades van por el día del hecho y su etiqueta dura 7 días', () => {
    expect(novedades(temas).map((n) => [n.fecha, n.tipo])).toEqual([['2026-12-21', 'nuevo']]);
    expect(etiquetaNovedad(fila(0), '2026-12-28')).toBe('nuevo');
    expect(etiquetaNovedad(fila(0), '2026-12-29')).toBeNull();
    expect(etiquetaNovedad({ __i: 0, fecha: '2026-10-01', fecha_actualizado: '2027-01-03' }, '2027-01-04')).toBe('actualizado');
  });
});

describe('direcciones', () => {
  const existe = { tema: (id: string) => temas.some((t) => t.id === id), entidad: (id: string) => ix.porId.has(id) };
  it('ida y vuelta con filtros', () => {
    const f = filtrosVacios();
    f.globales.empresa = ['Cirro', 'Z.ai'];
    f.globales.fecha = ['Últimos 30 días'];
    f.locales.modelos = { estado: ['Pesos abiertos'], licencia: ['MIT (50 %) y Apache'] };
    f.busqueda.modelos = 'código & agentes';
    const h = escribirRuta({ ...rutaInicial(), vista: 'tema', id: 'modelos', ver: claveRegistro({ t: modelos, f: fila(0) }) }, f, () => 'empresa');
    const l = leerRuta(h, existe);
    expect(l.ruta).toEqual({ vista: 'tema', id: 'modelos', ver: 'modelos.nube-6-2' });
    expect(l.globales).toMatchObject({ empresa: ['Cirro', 'Z.ai'], fecha: ['Últimos 30 días'] });
    expect(l.locales).toEqual(f.locales.modelos);
    expect(l.busqueda).toBe('código & agentes');
  });
  it('empresas y modelos tienen su propia dirección', () => {
    const h = (id: string) => escribirRuta({ ...rutaInicial(), vista: 'entidad', id }, filtrosVacios(), (x) => ix.porId.get(x)!.clase);
    expect([h('cirro'), h('nube-6')]).toEqual(['#/empresa/cirro', '#/modelo/nube-6']);
    expect(leerRuta('#/modelo/nube-6', existe).ruta).toMatchObject({ vista: 'entidad', id: 'nube-6' });
  });
  it('una dirección desconocida lleva a la portada', () => {
    for (const h of ['#/t/no-existe', '#/empresa/no-existe', '#/%E0%A4%A', '#//', '']) expect(leerRuta(h, existe).ruta.vista, h).toBe('inicio');
  });
});

describe('lo que dice un gráfico', () => {
  const t = normalizarTema(
    {
      campos: { tipo: { etiqueta: 'Tipo', tipo: 'categoria' }, mw: { etiqueta: 'Potencia', tipo: 'numero', unidad: 'MW' }, fecha: { etiqueta: 'Fecha', tipo: 'fecha' } },
      datos: [
        { nombre: 'A', tipo: 'Chips', mw: 800, fecha: '2026-12-07' },
        { nombre: 'B', tipo: 'Chips', mw: 300, fecha: '2026-12-09' },
        { nombre: 'C', tipo: 'Energía', mw: 100, fecha: '2026-12-20' },
        { nombre: 'D', tipo: null, mw: null, fecha: '2026-12-01' },
      ],
    },
    'x',
  );
  const v = (x: Partial<Visual>) => ({ id: 'v', titulo: '', span: 6, tipo: 'horizontal-bar', ...x }) as Visual;
  const filas = (n: string) => t.filas.filter((f) => n.includes(String(f.nombre)));
  it('nombra lo que más se repite y lo compara con el total, sin contar lo que no tiene dato', () => {
    expect(hallazgo(t, v({ campo: 'tipo' }), t.filas)).toBe('Lo principal: Chips, 2 de 4.');
    expect(hallazgo(t, v({ campo: 'tipo' }), filas('AB'))).toBe('Todo es «Chips».');
  });
  it('no inventa un primer lugar cuando hay empate', () => {
    expect(hallazgo(t, v({ campo: 'tipo' }), filas('AC'))).toBe('Cada uno aparece una sola vez.');
    expect(hallazgo(t, v({ campo: 'tipo' }), [...filas('AB'), ...filas('C'), ...filas('C')])).toBe('Empatan Chips y Energía, con 2 cada uno.');
  });
  it('en una suma habla de cantidades', () => expect(hallazgo(t, v({ campo: 'nombre', medida: 'sum:mw' }), t.filas)).toBe('Lo mayor: A, con 800 MW de 1.200 MW en total.'));
  it('en el tiempo dice cuándo se juntó más', () => {
    expect(hallazgo(t, v({ tipo: 'timeline', fecha: 'fecha' }), t.filas, '2026-12-27')).toBe('La semana con más movimiento partió el 7 de diciembre: 2 de 4.');
    expect(hallazgo(t, v({ tipo: 'timeline', fecha: 'fecha' }), filas('ACD'), '2026-12-27')).toBe('');
  });
  it('se queda callado si no hay nada que decir', () => {
    expect(hallazgo(t, v({ campo: 'tipo' }), [])).toBe('');
    expect(hallazgo(t, v({ campo: 'tipo' }), filas('D'))).toBe('');
  });
});
