// Enlaces: los compara sin parámetros de seguimiento y revisa que la página abra.

/** La misma página escrita de dos formas da el mismo resultado: sin «www», sin «utm_…», sin barra final. */
export function normalizarUrl(u) {
  try {
    const url = new URL(String(u).trim());
    url.hash = '';
    for (const k of [...url.searchParams.keys()]) if (/^(utm_.*|fbclid|gclid|mc_cid|mc_eid|ref|ref_src|source)$/i.test(k)) url.searchParams.delete(k);
    return url
      .toString()
      .replace(/^http:/, 'https:')
      .replace('://www.', '://')
      .replace(/\/$/, '')
      .toLowerCase();
  } catch {
    return null;
  }
}

/** ¿Trae parámetros que solo sirven para seguir a quien hace clic? */
export const conSeguimiento = (u) => /[?&](utm_[a-z]+|fbclid|gclid|mc_cid|mc_eid)=/i.test(String(u));

async function conTiempo(fetch, url, opciones, ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...opciones, signal: ctrl.signal });
  } finally {
    clearTimeout(t);
  }
}

const NAVEGADOR = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140 Safari/537.36 IA-al-dia/1.0',
  Accept: 'text/html,application/xhtml+xml,application/xml,application/json,application/pdf,*/*;q=0.8',
  'Accept-Language': 'es-CL,es;q=0.9,en;q=0.8',
};

/** Baja un texto. Lanza un error corto y claro si no se puede. */
export async function bajar(fetch, url, ms = 20000) {
  let res;
  try {
    res = await conTiempo(fetch, url, { headers: NAVEGADOR, redirect: 'follow' }, ms);
  } catch (e) {
    throw new Error(e.name === 'AbortError' ? 'tardó demasiado' : `no respondió (${e.cause?.code || e.message})`);
  }
  if (!res.ok) throw new Error(`respondió con el código ${res.status}`);
  return res.text();
}

/** ¿La página abre? HEAD y, si el sitio no lo acepta, GET. 401, 403 y 429 suelen ser bloqueos a robots: se revisan a mano. */
export function crearComprobador(fetch, ms = 15000) {
  const cache = new Map();
  return async function comprobar(url) {
    const n = normalizarUrl(url);
    if (cache.has(n)) return cache.get(n);
    let resultado = { estado: 'falla', codigo: 0, motivo: 'sin respuesta' };
    for (const method of ['HEAD', 'GET']) {
      try {
        const res = await conTiempo(fetch, url, { method, redirect: 'follow', headers: NAVEGADOR }, ms);
        try {
          await res.body?.cancel?.();
        } catch {
          /* nada */
        }
        const abre = res.status >= 200 && res.status < 400;
        resultado = { estado: abre ? 'abre' : [401, 403, 406, 429, 451, 503].includes(res.status) ? 'bloquea' : 'falla', codigo: res.status, motivo: abre ? '' : `código ${res.status}` };
        if (abre || method === 'GET') break;
      } catch (e) {
        resultado = { estado: 'falla', codigo: 0, motivo: e.name === 'AbortError' ? 'tardó demasiado' : String(e.cause?.code || e.message) };
      }
    }
    cache.set(n, resultado);
    return resultado;
  };
}
