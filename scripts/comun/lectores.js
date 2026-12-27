// Lectores de cada tipo de fuente. Reciben el texto tal como llega y devuelven candidatos con el mismo formato:
//   { titulo, fecha: 'AAAA-MM-DD', enlace, detalle }
// No interpretan ni resumen: eso lo hace una persona que abre el enlace.

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'", '#x27': "'" };
const limpiar = (s) =>
  String(s ?? '')
    .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
      const k = e.toLowerCase();
      if (ENTIDADES[k]) return ENTIDADES[k];
      if (k.startsWith('#x')) return String.fromCodePoint(Number.parseInt(k.slice(2), 16));
      if (k.startsWith('#')) return String.fromCodePoint(Number(k.slice(1)));
      return m;
    })
    .replace(/\s+/g, ' ')
    .trim();

const aIso = (v) => {
  const t = Date.parse(String(v ?? ''));
  return Number.isNaN(t) ? '' : new Date(t).toISOString().slice(0, 10);
};
const corto = (s, n = 280) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

/** RSS 2.0 y Atom. */
export function leerRss(xml) {
  const texto = String(xml);
  const partes = texto.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/g) || [];
  if (!partes.length && !/<(rss|feed|rdf:RDF)[\s>]/i.test(texto)) throw new Error('no parece un RSS');
  return partes.map((p) => {
    const de = (...tags) => {
      for (const t of tags) {
        const m = new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i').exec(p);
        if (m) return limpiar(m[1]);
      }
      return '';
    };
    const href = /<link[^>]*href=["']([^"']+)["'][^>]*\/?>/i.exec(p)?.[1];
    return { titulo: de('title'), fecha: aIso(de('pubDate', 'published', 'updated', 'dc:date')), enlace: de('link') || limpiar(href) || de('guid', 'id'), detalle: corto(de('description', 'summary')) };
  });
}

const json = (texto) => {
  try {
    return JSON.parse(texto);
  } catch {
    throw new Error('no parece un JSON');
  }
};

/** Modelos de moda en Hugging Face. La licencia viene en las etiquetas. */
export function leerModelosHf(texto) {
  return json(texto).map((m) => {
    const licencia = (m.tags || []).find((t) => t.startsWith('license:'))?.slice(8);
    return { titulo: String(m.id).split('/').pop(), fecha: aIso(m.createdAt), enlace: `https://huggingface.co/${m.id}`, detalle: [`de ${String(m.id).split('/')[0]}`, m.pipeline_tag, licencia && `licencia ${licencia}`, `${m.likes ?? 0} me gusta`].filter(Boolean).join(', ') };
  });
}

/** Papers del día en Hugging Face. El enlace va a arXiv, que es la fuente. */
export function leerPapersHf(texto) {
  return json(texto).map((x) => ({ titulo: limpiar(x.title || x.paper?.title), fecha: aIso(x.paper?.publishedAt || x.publishedAt), enlace: `https://arxiv.org/abs/${x.paper?.id}`, detalle: corto(`${x.paper?.upvotes ?? 0} votos. ${limpiar(x.summary || x.paper?.summary)}`), votos: x.paper?.upvotes ?? 0 }));
}

const DE_IA = /\b(a\.?i|llms?|agents?|agentic|gpt|claude|gemini|codex|copilot|mcp|rag|diffusion|transformers?|inference|prompts?|embeddings?|fine-?tun\w*|neural|machine learning|deep learning|speech|text-to-\w+|model context)\b/i;

/** Búsqueda de repositorios de GitHub. Trae de todo: se dejan los que hablan de IA. */
export function leerGithub(texto) {
  const d = json(texto);
  if (!Array.isArray(d.items)) throw new Error(d.message || 'respuesta sin resultados');
  return d.items
    .filter((r) => DE_IA.test(`${r.name} ${r.description || ''} ${(r.topics || []).join(' ')}`.replace(/[_-]/g, ' ')))
    .map((r) => ({
      titulo: r.full_name,
      fecha: aIso(r.created_at),
      enlace: r.html_url,
      detalle: corto([`${r.stargazers_count} estrellas`, r.language, r.license?.spdx_id && r.license.spdx_id !== 'NOASSERTION' ? `licencia ${r.license.spdx_id}` : 'sin licencia reconocida', limpiar(r.description)].filter(Boolean).join(', ')),
    }));
}

/** Los n primeros de una tabla de Arena (conjunto de datos abierto en Hugging Face). */
export function leerArena(texto, n = 10) {
  const filas = (json(texto).rows || []).map((x) => x.row).filter((r) => r && (!r.category || r.category === 'overall'));
  if (!filas.length) throw new Error('la tabla vino vacía');
  return filas
    .sort((a, b) => a.rank - b.rank || b.rating - a.rating)
    .slice(0, n)
    .map((r) => ({ puesto: Math.round(r.rank), modelo: r.model_name, puntaje: r.rating, min: r.rating_lower, max: r.rating_upper, empresa: r.organization, licencia: r.license, fecha: aIso(r.leaderboard_publish_date) }));
}

/** CSV simple, con comillas. */
export function leerCsv(texto) {
  const filas = [];
  let celda = '';
  let fila = [];
  let dentro = false;
  const t = String(texto).replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (dentro) {
      if (c === '"' && t[i + 1] === '"') {
        celda += '"';
        i++;
      } else if (c === '"') dentro = false;
      else celda += c;
    } else if (c === '"') dentro = true;
    else if (c === ',') {
      fila.push(celda);
      celda = '';
    } else if (c === '\n') {
      fila.push(celda.replace(/\r$/, ''));
      filas.push(fila);
      fila = [];
      celda = '';
    } else celda += c;
  }
  if (celda || fila.length) filas.push([...fila, celda]);
  const [cab = [], ...resto] = filas;
  return resto.filter((f) => f.length > 1).map((f) => Object.fromEntries(cab.map((k, i) => [k.trim(), f[i] ?? ''])));
}

/** Los n primeros del índice de Epoch. Busca las columnas por su nombre, por si cambian de lugar. */
export function leerEpoch(texto, n = 10) {
  const filas = leerCsv(texto);
  const cols = Object.keys(filas[0] || {});
  const col = (re, no = /$^/) => cols.find((k) => re.test(k) && !no.test(k));
  const puntaje = col(/eci|score/i, /low|high|upper|\bci\b|conf|min|max/i);
  const nombre = col(/display/i) || col(/model/i, /version|access|date/i);
  if (!puntaje || !nombre) throw new Error(`no reconocí las columnas: ${cols.join(', ')}`);
  return filas
    .map((f) => ({ modelo: f[nombre], puntaje: Number(f[puntaje]) }))
    .filter((f) => f.modelo && Number.isFinite(f.puntaje))
    .sort((a, b) => b.puntaje - a.puntaje)
    .slice(0, n)
    .map((f, i) => ({ puesto: i + 1, ...f }));
}

export const LECTORES = { rss: leerRss, 'modelos-hf': leerModelosHf, 'papers-hf': leerPapersHf, github: leerGithub };
export const LECTORES_RANKING = { arena: leerArena, epoch: leerEpoch };
