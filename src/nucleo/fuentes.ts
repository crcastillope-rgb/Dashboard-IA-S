// Fuentes: de dónde sale cada dato, qué tipo de sitio es y qué tan sólido es el respaldo.
import type { CatalogoFuentes, FichaEmpresa, Fila, Fuente, Registro, Tema, TipoFuente } from './tipos.ts';
import { propias } from './tema.ts';
import { dominio, urlsDe } from './util.ts';

export const TIPOS_FUENTE: TipoFuente[] = ['oficial', 'tecnica', 'especializada', 'prensa', 'directorio', 'otra'];

export function clasificar(url: string, cat: CatalogoFuentes): Fuente {
  const d = dominio(url);
  const ficha = cat.dominios[d];
  const tipo: TipoFuente = ficha?.tipo || 'otra';
  return { url, dominio: d, nombre: ficha?.nombre || d, tipo, peso: cat.tipos[tipo].peso };
}

const PALABRAS_VACIAS = /^(index|home|noticias?|news|prensa|articles?|detalle|default|view|html?|php|aspx?|pdf|es|en|cl|site|docs?|download|publication|releases|p|ip|uscourts|cand|cv)$/i;
/** Un código sin sentido para quien lee: «sub14965», «D20261224». «GPT4» o «H200» sí dicen algo. */
const CODIGO = /^[a-z]+\d{5,}[a-z\d]*$/i;
/** Secciones de Hugging Face y GitHub que no son «autor/proyecto». */
const SECCIONES = /^(api|papers|blog|docs|spaces|datasets|collections|advisories|orgs|topics|search|features)$/i;

/** Cómo se escriben los nombres y las siglas que más aparecen en las direcciones. */
const ESCRITURA = new Map(
  'AI API APIs AWS GPU GPUs TPU TPUs CPU LLM LLMs MCP GPT IPO CEO SEC FTC FBI EU UK US DMA CVE GTC CES MWC ECI RL SDK CLI PDF CSV AMD TSMC NVIDIA H200 GB200 RISC OpenAI OpenRouter ChatGPT Codex Copilot DeepSeek GitHub SpaceX xAI Grok Musk Tesla Cybercab Neuralink Colossus Claude Anthropic Opus Sonnet Haiku Fable Mythos Astra Sol Terra Luna Voyager Google DeepMind Gemini Meta Muse Microsoft Azure Amazon Bedrock Apple Mistral Qwen Alibaba Kimi Moonshot MiniMax Tencent ByteDance Huawei Ascend Intel Micron Oracle Nemotron Rubin Vera Huang Altman HuggingFace Cursor Cline Replit Skydive'
    .split(' ')
    .map((x) => [x.toLowerCase(), x]),
);

/** De qué habla un enlace, sacado de su dirección: «…/anthropic-ipo-close» → «Anthropic IPO close», «…/claude-opus-5-6» → «Claude Opus 5.6». */
export function tituloDeUrl(url: string): string {
  try {
    const u = new URL(url);
    const camino = decodeURIComponent(u.pathname).split('/').filter(Boolean);
    const sitio = u.hostname.replace(/^www\./, '');
    // En estos sitios lo que identifica a la página es el código, no unas palabras.
    const aviso = camino.find((x) => /^(GHSA|CVE)-/.test(x));
    if (aviso) return aviso;
    if (sitio === 'arxiv.org' && camino[1]) return camino[1];
    if ((sitio === 'github.com' || sitio === 'huggingface.co') && camino.length > 1 && !SECCIONES.test(camino[0]!)) return `${camino[0]}/${camino[1]}`;
    const partes = [...camino].reverse();
    for (const p of partes) {
      const limpio = p.replace(/\.(html?|php|aspx?|pdf|docx?|csv|json|xlsx?)$/i, '');
      const palabras = limpio.split(/[-_+\s.]+/).filter((x) => x && !/^\d{5,}$/.test(x));
      if (palabras.length < 2 || palabras.filter((x) => CODIGO.test(x)).length * 2 >= palabras.length || palabras.every((x) => /^\d+$/.test(x) || PALABRAS_VACIAS.test(x))) continue;
      const t = palabras
        .map((x) => ESCRITURA.get(x.toLowerCase()) || x)
        .join(' ')
        // «5 6» es la versión 5.6, y «k3 1», la K3.1.
        .replace(/\b([a-z]{0,2}\d) (\d)\b(?! \d)/gi, '$1.$2')
        .trim();
      if (t.length < 6) continue;
      const frase = t.charAt(0).toUpperCase() + t.slice(1);
      return `${frase.length > 90 ? `${frase.slice(0, 88).trimEnd()}…` : frase}${/\.(pdf|csv)$/i.test(p) ? ` (${p.slice(-3).toUpperCase()})` : ''}`;
    }
  } catch {
    /* dirección rara: se muestra solo el sitio */
  }
  return '';
}

/** Columnas con enlaces que son fuente. Las de tipo «enlace» (una descarga, una licencia) no lo son. */
export const camposFuente = (t: Tema): string[] => Object.keys(t.campos).filter((k) => t.campos[k]!.tipo === 'url' || t.campos[k]!.tipo === 'urls');

/** Fuentes de un registro, sin repetir y con las más sólidas primero. */
export function fuentesDe(t: Tema, f: Fila, cat: CatalogoFuentes): Fuente[] {
  const urls = [...new Set(camposFuente(t).flatMap((k) => urlsDe(f[k])))];
  return urls.map((u) => clasificar(u, cat)).sort((a, b) => b.peso - a.peso);
}

export interface Sitio {
  dominio: string;
  nombre: string;
  tipo: TipoFuente;
  peso: number;
  enlaces: { url: string; usos: Registro[]; fichas: string[] }[];
  usos: number;
}

/** Biblioteca de fuentes agrupada por sitio. */
export function biblioteca(temas: Tema[], fichas: Record<string, FichaEmpresa>, cat: CatalogoFuentes): Sitio[] {
  const sitios = new Map<string, Sitio>();
  const enlace = (url: string) => {
    const f = clasificar(url, cat);
    let s = sitios.get(f.dominio);
    if (!s) sitios.set(f.dominio, (s = { dominio: f.dominio, nombre: f.nombre, tipo: f.tipo, peso: f.peso, enlaces: [], usos: 0 }));
    let l = s.enlaces.find((x) => x.url === url);
    if (!l) s.enlaces.push((l = { url, usos: [], fichas: [] }));
    s.usos++;
    return l;
  };
  for (const t of temas) for (const f of propias(t)) for (const u of new Set(camposFuente(t).flatMap((k) => urlsDe(f[k])))) enlace(u).usos.push({ t, f });
  for (const [id, ficha] of Object.entries(fichas)) for (const u of new Set(ficha.fuentes || [])) enlace(u).fichas.push(id);
  return [...sitios.values()].sort((a, b) => b.usos - a.usos || a.nombre.localeCompare(b.nombre, 'es'));
}

export type Respaldo = 'fuerte' | 'bueno' | 'debil' | 'sin';

/** Respaldo de un registro según su mejor fuente. */
export function respaldo(fuentes: Fuente[]): Respaldo {
  if (!fuentes.length) return 'sin';
  const mejor = fuentes[0]!.peso;
  return mejor >= 5 ? 'fuerte' : mejor >= 3 ? 'bueno' : 'debil';
}

/** Registros que solo se apoyan en agregadores, blogs o wikis (o que no tienen fuente). Las filtraciones quedan fuera: tienen su propia medida. */
export function porConfirmar(temas: Tema[], cat: CatalogoFuentes): { r: Registro; respaldo: Respaldo }[] {
  const out: { r: Registro; respaldo: Respaldo }[] = [];
  for (const t of temas) {
    if (t.sinConfirmar || !camposFuente(t).length) continue;
    for (const f of propias(t)) {
      const x = respaldo(fuentesDe(t, f, cat));
      if (x === 'debil' || x === 'sin') out.push({ r: { t, f }, respaldo: x });
    }
  }
  return out;
}
