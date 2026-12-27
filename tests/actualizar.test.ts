// La actualización semanal: lee cada tipo de fuente, descarta lo que ya está y nunca publica. Sin internet: las respuestas son de ejemplo.
import { describe, expect, it } from 'vitest';
// @ts-expect-error los scripts son JavaScript simple, sin tipos
import { actualizar } from '../scripts/actualizar.js';
// @ts-expect-error ídem
import { leerArena, leerCsv, leerEpoch, leerGithub, leerModelosHf, leerPapersHf, leerRss } from '../scripts/comun/lectores.js';
// @ts-expect-error ídem
import { crearComprobador, normalizarUrl } from '../scripts/comun/enlaces.js';
// @ts-expect-error ídem
import { masParecido, parecido } from '../scripts/comun/repetidos.js';
// @ts-expect-error ídem
import { revisarNoticias } from '../scripts/check-topics.js';
import { cargarTemas } from '../src/nucleo/cargar.ts';

const RSS = `<?xml version="1.0"?><rss version="2.0"><channel><title>Noticias</title>
<item><title><![CDATA[Nube 7 &amp; sus límites]]></title><link>https://cirro.example/nube-7?utm_source=rss</link><guid>x1</guid><pubDate>Tue, 29 Dec 2026 10:00:00 GMT</pubDate><description><![CDATA[<p>Un <b>modelo</b> nuevo.</p>]]></description></item>
<item><title>Nube 6.2 ya está disponible</title><link>https://www.cirro.example/nube-6-2/</link><pubDate>Mon, 21 Dec 2026 10:00:00 GMT</pubDate></item>
<item><title>Algo de hace meses</title><link>https://cirro.example/viejo</link><pubDate>Mon, 01 Jun 2026 10:00:00 GMT</pubDate></item></channel></rss>`;

describe('lectores', () => {
  it('RSS y Atom, con o sin CDATA', () => {
    expect(leerRss(RSS)[0]).toEqual({ titulo: 'Nube 7 & sus límites', fecha: '2026-12-29', enlace: 'https://cirro.example/nube-7?utm_source=rss', detalle: 'Un modelo nuevo.' });
    expect(leerRss('<feed><entry><title>Hola</title><link href="https://a.cl/1"/><updated>2026-12-20T00:00:00Z</updated></entry></feed>')).toEqual([{ titulo: 'Hola', fecha: '2026-12-20', enlace: 'https://a.cl/1', detalle: '' }]);
    expect(() => leerRss('<html><body>Bloqueado</body></html>')).toThrow('no parece un RSS');
  });
  it('modelos y papers de Hugging Face', () => {
    expect(leerModelosHf('[{"id":"cirro/Nube-7","likes":10,"tags":["license:mit"],"pipeline_tag":"text-generation","createdAt":"2026-12-28T15:40:56.000Z"}]')).toEqual([{ titulo: 'Nube-7', fecha: '2026-12-28', enlace: 'https://huggingface.co/cirro/Nube-7', detalle: 'de cirro, text-generation, licencia mit, 10 me gusta' }]);
    expect(leerPapersHf('[{"paper":{"id":"2612.00001","publishedAt":"2026-12-28T00:00:00Z","upvotes":40},"title":"Un paper","summary":"Resumen"}]')[0]).toMatchObject({ enlace: 'https://arxiv.org/abs/2612.00001', votos: 40, fecha: '2026-12-28' });
    expect(() => leerModelosHf('<html>')).toThrow('no parece un JSON');
  });
  it('de GitHub deja solo lo que habla de IA', () => {
    const items = [{ full_name: 'a/agente', name: 'agente', html_url: 'https://github.com/a/agente', description: 'An AI agent', stargazers_count: 900, created_at: '2026-12-20T00:00:00Z', license: null, language: 'Python' }, { full_name: 'b/tetris', name: 'tetris', html_url: 'https://github.com/b/tetris', description: 'A game', stargazers_count: 5000, created_at: '2026-12-20T00:00:00Z' }];
    expect(leerGithub(JSON.stringify({ items })).map((x: { titulo: string; detalle: string }) => [x.titulo, x.detalle])).toEqual([['a/agente', '900 estrellas, Python, sin licencia reconocida, An AI agent']]);
    expect(() => leerGithub('{"message":"API rate limit exceeded"}')).toThrow('API rate limit exceeded');
  });
  it('tablas de Arena y de Epoch, aunque cambien las columnas de lugar', () => {
    const rows = [{ row: { model_name: 'B', rank: 2, rating: 10, rating_lower: 9, rating_upper: 11, category: 'overall', leaderboard_publish_date: '2026-12-30' } }, { row: { model_name: 'A', rank: 1, rating: 12, category: 'overall' } }, { row: { model_name: 'C', rank: 1, rating: 99, category: 'coding' } }];
    expect(leerArena(JSON.stringify({ rows })).map((x: { modelo: string }) => x.modelo)).toEqual(['A', 'B']);
    expect(leerEpoch('Organization,Display name,ECI Score,ECI low,ECI high\n"Cirro, Inc.",Nube 7,177.2,170,180\nEstrato,Niebla,150,140,160\n')).toEqual([{ puesto: 1, modelo: 'Nube 7', puntaje: 177.2 }, { puesto: 2, modelo: 'Niebla', puntaje: 150 }]);
    expect(leerCsv('a,b\r\n"x ""y""",2\r\n')).toEqual([{ a: 'x "y"', b: '2' }]);
  });
});

describe('enlaces y repetidos', () => {
  it('la misma página escrita de dos formas es una sola', () => {
    expect(normalizarUrl('http://www.a.cl/x/?utm_source=rss&id=3#parte')).toBe(normalizarUrl('https://a.cl/x/?id=3'));
    expect(normalizarUrl('nada')).toBeNull();
  });
  it('reconoce el mismo hecho dicho con otras palabras, pero no dos versiones distintas', () => {
    expect(parecido('OpenAI presenta GPT-6.3 Astra', 'Introducing GPT-6.3 Astra')).toBeGreaterThan(0.6);
    expect(masParecido([{ clave: 'm.a', nombre: 'GPT-6.2 Sol' }, { clave: 'm.b', nombre: 'GPT-6.3 Astra' }], 'GPT-6.3 Astra')).toMatchObject({ clave: 'm.b', puntaje: 1 });
  });
  it('distingue un enlace caído de un sitio que bloquea programas', async () => {
    const codigos: Record<string, number> = { 'https://ok.cl/': 200, 'https://no.cl/': 404, 'https://bloquea.cl/': 403 };
    const comprobar = crearComprobador(async (u: string) => {
      if (!codigos[u]) throw new Error('ENOTFOUND');
      return { status: codigos[u], body: null };
    });
    expect((await comprobar('https://ok.cl/')).estado).toBe('abre');
    expect((await comprobar('https://no.cl/')).estado).toBe('falla');
    expect((await comprobar('https://bloquea.cl/')).estado).toBe('bloquea');
    expect(await comprobar('https://nadie.cl/')).toMatchObject({ estado: 'falla', motivo: 'ENOTFOUND' });
  });
});

describe('npm run actualizar', () => {
  const { temas } = cargarTemas({
    'laboratorios.json': { titulo: 'Labs', actualizado: '2026-12-27', campos: { titular: { etiqueta: 'T', tipo: 'texto' }, fuente: { etiqueta: 'F', tipo: 'url' }, fecha_futura: { etiqueta: 'Próxima fecha', tipo: 'fecha' } }, datos: [{ titular: 'Cirro renueva Nube', fecha: '2026-12-21', fuente: 'https://cirro.example/nube-6-2', fecha_futura: '2026-12-30' }] },
    'rankings.json': { titulo: 'Rankings', campos: { fila: { etiqueta: 'F', tipo: 'texto' } }, datos: [{ fila: 'x', ranking: 'Arena Texto', puesto: 1, modelo: 'A', puntaje: 11, unidad: 'puntos', fecha_tabla: '2026-12-24' }] },
  });
  const datos = { temas, rankings: [{ id: 'Arena Texto', mide: 'm', lectura: 'l', sitio: 's', url: 'https://arena.example', escala: 'puntos' }] };
  const seguimiento = {
    dias: 10,
    fuentes: [{ nombre: 'Cirro', tipo: 'rss', url: 'https://cirro.example/rss.xml', tema: 'laboratorios' }, { nombre: 'Caído', tipo: 'rss', url: 'https://caido.example/rss.xml', tema: 'nvidia' }],
    rankings: [{ ranking: 'Arena Texto', tipo: 'arena', url: 'https://arena.example/filas' }],
    a_mano: [{ que: 'X', enlace: 'https://x.example' }],
  };
  const pedidos: string[] = [];
  const fetch = async (u: string) => {
    pedidos.push(u);
    if (u.includes('caido')) return { ok: false, status: 503, text: async () => '' };
    const texto = u.includes('arena') ? JSON.stringify({ rows: [{ row: { model_name: 'B', rank: 1, rating: 12, category: 'overall', leaderboard_publish_date: '2026-12-31' } }] }) : RSS;
    return { ok: true, status: 200, text: async () => texto };
  };
  it('junta solo lo nuevo, compara los rankings y dice qué no pudo leer', async () => {
    const antes = JSON.stringify(temas.map((t) => t.filas));
    const { salida, yaEstaban } = await actualizar({ fetch, hoy: '2026-12-31', seguimiento, datos });
    expect(salida.candidatos).toEqual([{ tema: 'laboratorios', titulo: 'Nube 7 & sus límites', fecha: '2026-12-29', enlace: 'https://cirro.example/nube-7?utm_source=rss', de: 'Cirro', detalle: 'Un modelo nuevo.', se_parece_a: null, estado: 'por revisar' }]);
    expect(yaEstaban).toBe(1);
    expect(salida.rankings).toEqual([expect.objectContaining({ ranking: 'Arena Texto', hay_tabla_nueva: true, cambia_el_primero: true })]);
    expect(salida.fallas).toEqual([{ de: 'Caído', enlace: 'https://caido.example/rss.xml', motivo: 'respondió con el código 503' }]);
    expect(salida.por_revisar).toEqual([{ registro: 'laboratorios.cirro-renueva-nube', por: 'Próxima fecha: 2026-12-30 ya pasó. ¿Qué ocurrió?' }]);
    expect(JSON.stringify(temas.map((t) => t.filas)), 'no toca los temas').toBe(antes);
  });
  it('lo que se descartó no vuelve', async () => {
    const previo = { candidatos: [{ enlace: 'https://cirro.example/nube-7', estado: 'descartado' }] };
    const { salida } = await actualizar({ fetch, hoy: '2026-12-31', seguimiento, datos, previo });
    expect(salida.candidatos).toEqual([]);
    expect(salida.descartados).toEqual(['https://cirro.example/nube-7']);
  });
});

describe('npm run check', () => {
  const base = { id: 'x', categoria: 'Empresas', actualizado: '2026-12-27', campos: { titular: { etiqueta: 'T', tipo: 'texto' }, fecha: { etiqueta: 'F', tipo: 'fecha' }, fuente: { etiqueta: 'U', tipo: 'url' } } };
  const bueno = { titular: 'Algo pasó', empresa: 'Cirro', area: 'Negocio', fecha: '2026-12-20', certeza: 'Confirmado', que_paso: 'Pasó.', por_que_importa: 'Importa.', fuente: 'https://a.cl/1', revisado: '2026-12-27' };
  const errores = (r: object, t: object = {}) => revisarNoticias({ ...base, ...t, datos: [{ ...bueno, ...r }] }, '2026-12-27').errores.join(' ');
  it('acepta un registro completo', () => expect(errores({})).toBe(''));
  it('no deja pasar lo que falta, lo imposible ni lo que no está confirmado', () => {
    expect(errores({ fuente: '' })).toContain('falta «fuente»');
    expect(errores({ fecha: '2027-01-15' })).toContain('es posterior a los datos');
    expect(errores({ certeza: 'Sin confirmar' })).toContain('va solo en «Filtraciones»');
    expect(errores({ area: 'Minería' })).toContain('área desconocida');
    expect(errores({ frontera: 'Sí' })).toContain('no dice en qué ranking');
    expect(errores({ fecha_actualizado: '2026-12-27' })).toContain('no guarda el antes y el después');
    expect(errores({}, { categoria: 'Sin confirmar' })).toContain('falta «fiabilidad»');
  });
});
