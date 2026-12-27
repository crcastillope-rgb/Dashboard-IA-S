// Junta candidatos a noticia desde fuentes abiertas y gratis (RSS y JSON). No publica nada ni cambia los temas:
// deja lo nuevo en data/pendientes.json, con su enlace, para que una persona lo abra, lo revise y lo escriba.
//   npm run actualizar                 últimos 10 días
//   npm run actualizar -- --dias 20    otra cantidad de días
// Lo que marques con "estado": "descartado" en data/pendientes.json no vuelve a aparecer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { claveRegistro } from '../src/nucleo/buscar.ts';
import { armarRankings } from '../src/nucleo/rankings.ts';
import { nombreFila, propias } from '../src/nucleo/tema.ts';
import { fechaValida, fmtNum, hoyIso, sumarDias, urlsDe } from '../src/nucleo/util.ts';
import { bajar, normalizarUrl } from './comun/enlaces.js';
import { LECTORES, LECTORES_RANKING } from './comun/lectores.js';
import { masParecido, normClave } from './comun/repetidos.js';
import { DATOS, leerJson, leerTodo } from './leer-datos.js';

const SALIDA = path.join(DATOS, 'pendientes.json');
/** Desde qué parecido se considera la misma noticia, y desde cuál conviene mirar las dos. */
const IGUAL = 0.75;
const PARECIDO = 0.4;

/** Todo lo que ya está en los temas: enlaces y nombres. */
function conocidos(temas) {
  const enlaces = new Set();
  const nombres = [];
  for (const t of temas) {
    for (const f of propias(t)) {
      for (const k of Object.keys(t.campos)) if (['url', 'urls', 'enlace'].includes(t.campos[k].tipo)) for (const u of urlsDe(f[k])) enlaces.add(normalizarUrl(u));
      nombres.push({ clave: claveRegistro({ t, f }), nombre: nombreFila(t, f) });
      if (f.repo) enlaces.add(normalizarUrl(`https://github.com/${f.repo}`));
    }
  }
  return { enlaces, nombres };
}

/** Compara los diez primeros de hoy con los que muestra la página. */
function compararRanking(def, puestos, actual) {
  const antes = (actual?.puestos || []).map((p) => ({ puesto: p.puesto, modelo: [p.modelo, p.configuracion && `(${p.configuracion})`].filter(Boolean).join(' '), puntaje: p.puntaje }));
  const lider = (l) => normClave(l[0]?.modelo).split(' ').slice(0, 3).join(' ');
  const fecha = puestos[0]?.fecha || '';
  return { ranking: def.ranking, tabla_leida: fecha || 'sin fecha', tabla_en_la_pagina: actual?.fecha || '', hay_tabla_nueva: !fecha || fecha > (actual?.fecha || ''), cambia_el_primero: lider(puestos) !== lider(antes), ahora: puestos.map(({ puesto, modelo, puntaje, min, max }) => ({ puesto, modelo, puntaje, min, max })), antes };
}

/** Fechas que ya se cumplieron y filtraciones sin resolver: registros que conviene volver a mirar. */
function porRevisar(temas, hoy) {
  const out = [];
  for (const t of temas) {
    for (const f of propias(t)) {
      const clave = claveRegistro({ t, f });
      for (const k of ['fecha_futura', 'fecha_efectiva', 'prometido_para', 'rige_desde']) {
        if (!t.campos[k] || t.campos[k].derivado || !fechaValida(f[k]) || f[k] > hoy || String(f.fecha_actualizado || t.actualizado) >= f[k]) continue;
        out.push({ registro: clave, por: `${t.campos[k].etiqueta}: ${f[k]} ya pasó. ¿Qué ocurrió?` });
      }
      if (t.sinConfirmar && f.resultado === 'Pendiente') out.push({ registro: clave, por: 'Filtración pendiente. ¿Se confirmó o no se cumplió?' });
    }
  }
  return out;
}

export async function actualizar({ fetch = globalThis.fetch, hoy = hoyIso(), dias, seguimiento = leerJson('seguimiento.json'), datos = leerTodo(), previo = null } = {}) {
  const { temas, rankings } = datos;
  const { enlaces, nombres } = conocidos(temas);
  const descartados = new Set([...(previo?.descartados || []), ...(previo?.candidatos || []).filter((c) => c.estado === 'descartado').map((c) => c.enlace)].map(normalizarUrl));
  const candidatos = [];
  const fallas = [];
  const vistos = new Set();
  let yaEstaban = 0;

  for (const def of seguimiento.fuentes) {
    const desde = sumarDias(hoy, -(dias || def.dias || seguimiento.dias || 10));
    try {
      const leer = LECTORES[def.tipo];
      if (!leer) throw new Error(`no sé leer el tipo «${def.tipo}»`);
      for (const c of leer(await bajar(fetch, def.url.replaceAll('{desde}', desde)))) {
        const u = normalizarUrl(c.enlace);
        if (!u || !c.titulo || vistos.has(u) || descartados.has(u)) continue;
        if ((c.fecha && (c.fecha < desde || c.fecha > hoy)) || (def.votos && c.votos < def.votos)) continue;
        vistos.add(u);
        const p = masParecido(nombres, c.titulo);
        if (enlaces.has(u) || p.puntaje >= IGUAL) {
          yaEstaban++;
          continue;
        }
        candidatos.push({ tema: def.tema, titulo: c.titulo, fecha: c.fecha || null, enlace: c.enlace, de: def.nombre, detalle: c.detalle || null, se_parece_a: p.puntaje >= PARECIDO ? p.clave : null, estado: 'por revisar' });
      }
    } catch (e) {
      fallas.push({ de: def.nombre, enlace: def.url, motivo: e.message });
    }
  }
  candidatos.sort((a, b) => a.tema.localeCompare(b.tema) || String(b.fecha).localeCompare(String(a.fecha)));

  const tr = temas.find((t) => t.id === 'rankings') || null;
  const actuales = armarRankings(tr, tr?.filas || [], rankings);
  const tablas = [];
  for (const def of seguimiento.rankings) {
    try {
      tablas.push(compararRanking(def, LECTORES_RANKING[def.tipo](await bajar(fetch, def.url)), actuales.find((r) => r.id === def.ranking)));
    } catch (e) {
      fallas.push({ de: def.ranking, enlace: def.url, motivo: e.message });
    }
  }

  return {
    salida: {
      _nota: 'Candidatos sin revisar: la página no los muestra. Abre cada enlace, decide y escribe el registro en data/topics/. Para que uno no vuelva a aparecer, cambia su «estado» a «descartado».',
      creado: hoy,
      candidatos,
      rankings: tablas,
      por_revisar: porRevisar(temas, hoy),
      a_mano: seguimiento.a_mano || [],
      fallas,
      descartados: [...descartados],
    },
    yaEstaban,
  };
}

async function principal() {
  const i = process.argv.indexOf('--dias');
  const dias = i > 0 ? Number(process.argv[i + 1]) : undefined;
  if (i > 0 && !(dias > 0)) {
    console.error('Después de --dias va un número. Ejemplo: npm run actualizar -- --dias 20');
    process.exit(1);
  }
  const previo = fs.existsSync(SALIDA) ? JSON.parse(fs.readFileSync(SALIDA, 'utf8')) : null;
  const { salida, yaEstaban } = await actualizar({ dias, previo });
  fs.writeFileSync(SALIDA, `${JSON.stringify(salida, null, 2)}\n`);

  const porTema = new Map();
  for (const c of salida.candidatos) porTema.set(c.tema, (porTema.get(c.tema) || 0) + 1);
  console.log(`${fmtNum(salida.candidatos.length)} candidatos nuevos (${yaEstaban} ya estaban)${porTema.size ? `: ${[...porTema].map(([t, n]) => `${t} ${n}`).join(', ')}` : ''}.`);
  for (const r of salida.rankings) if (r.hay_tabla_nueva) console.log(`  ${r.ranking}: tabla ${r.tabla_leida}${r.cambia_el_primero ? `, cambia el primero: ${r.ahora[0].modelo}` : ', mismo primero'}`);
  if (salida.por_revisar.length) console.log(`${salida.por_revisar.length} registros que conviene volver a mirar.`);
  for (const f of salida.fallas) console.warn(`  no se pudo leer ${f.de}: ${f.motivo}`);
  console.log(`\nQuedó en data/pendientes.json. No se publicó nada: revisa, escribe los registros y corre «npm run build».`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await principal();
