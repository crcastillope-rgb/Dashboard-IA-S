// Tipos que comparte toda la aplicación. El formato de data/topics/*.json está descrito en data/topic.schema.json.

/** «enlace» es una dirección que no es fuente (una descarga, una licencia). «registro» apunta a otro registro: «tema.id». */
export type TipoCampo = 'texto' | 'categoria' | 'estado' | 'numero' | 'fecha' | 'url' | 'urls' | 'enlace' | 'registro';
export type Tono = 'ok' | 'warn' | 'bad' | 'neutral';
export type DimensionGlobal = 'empresa' | 'area' | 'fecha' | 'certeza';
export type Regla = 'count' | 'sum' | 'unique' | 'max' | 'min';
export type TipoVisual = 'bar' | 'horizontal-bar' | 'donut' | 'timeline' | 'table' | 'cards';

export type Valor = string | number | boolean | null | undefined;

export interface Cambio {
  fecha: string;
  fuente?: string;
  nota?: string | null;
  campos: Record<string, { antes: Valor; ahora: Valor }>;
}

/** Una fila de un tema, tal como viene en el JSON, más su posición (__i). */
export interface Fila {
  [campo: string]: Valor | Cambio;
  __i: number;
}

export interface Campo {
  etiqueta: string;
  tipo: TipoCampo;
  /** Va después del número. Si parte con «US$», va antes. */
  unidad?: string;
  /** Columna que trae la unidad de cada fila, cuando no es la misma para todas. */
  unidadEn?: string;
  separador?: string;
  /** Repite, ordenado, algo que ya está escrito en otra columna: no se muestra en la ficha. */
  derivado?: boolean;
  /** Puede venir vacío sin que falte nada: no se muestra «Sin dato». */
  opcional?: boolean;
  /** Si esta otra columna trae texto, explica por qué falta el dato y no se muestra «Sin dato». */
  salvo?: string;
  /** Marca a mano que el texto es «por qué te importa» (si no, se reconoce por la etiqueta). */
  destacado?: boolean;
  /** Lleva la lámpara sin fondo amarillo: lo que significaría una filtración si se confirma. */
  lampara?: boolean;
  tonos?: Record<string, Tono>;
  /** Cómo se lee cada valor fuera de su columna: «Sí» no dice nada solo; «Uso comercial libre», sí. */
  nombres?: Record<string, string>;
  /** El valor que cambia solo cuando llega la fecha de otra columna: «Se apaga» pasa a «Ya se apagó». */
  vence?: Vence;
}

export interface Vence {
  /** Columna con la fecha. */
  fecha: string;
  de: string;
  a: string;
  /** Cambia el mismo día (una ley que empieza a regir) y no al día siguiente (un modelo que se apaga). */
  mismo_dia?: boolean;
}

export interface Filtro {
  campo: string;
  global: DimensionGlobal | null;
  etiqueta: string;
}

export type Condicion = Valor | Valor[] | { no?: Valor; existe?: boolean; desde?: string; hasta?: string };

export interface DefKpi {
  titulo: string;
  /** Cómo se llama cuando hay uno solo: «noticias» → «noticia». */
  uno?: string;
  regla?: Regla;
  campo?: string;
  donde?: Record<string, Condicion>;
  tono?: Tono;
  formato?: string;
  unidad?: string;
}

export interface Visual {
  id: string;
  tipo: TipoVisual;
  titulo: string;
  span: number;
  campo?: string;
  medida?: string;
  max?: number;
  fecha?: string;
  etiqueta?: string;
  color?: string;
  columnas?: string[];
  tarjeta?: { titulo?: string; subtitulo?: string; badge?: string; valor?: string; lineas?: string[]; enlaces?: string[] };
}

/** Panel que pone al día a quien llega sin contexto. */
export interface Panel {
  hoy: string;
  disputa: string;
  importa: string;
}

export interface Tema {
  id: string;
  archivo: string;
  titulo: string;
  categoria: string;
  icono: string;
  orden: number;
  descripcion: string;
  /** Cómo vienen ordenados los registros, en palabras: «Primero los de frontera». */
  ordenado: string;
  actualizado: string | null;
  /** Lo propuso Claude: se avisa junto al título. */
  sugerido: boolean;
  /** Lo que trae no está confirmado: va con línea discontinua y no suma con lo demás. */
  sinConfirmar: boolean;
  /** Muestra registros de otros temas: ninguno (null), todos, o además de los propios. */
  prestado: 'todo' | 'parte' | null;
  campos: Record<string, Campo>;
  filtros: Filtro[];
  kpis: DefKpi[];
  visuales: Visual[];
  panel: Panel | null;
  /** Columna que identifica a cada fila. */
  clave: string;
  inferido: { filtros: boolean; kpis: boolean; visuales: boolean };
  filas: Fila[];
}

/** Un registro: la fila y el tema al que pertenece. */
export interface Registro {
  t: Tema;
  f: Fila;
}

export interface Entidad {
  id: string;
  nombre: string;
  clase: 'empresa' | 'modelo';
  tipo: string;
  pais?: string;
  alias: string[];
  /** Empresa que hizo el modelo, o dueña de esta empresa. */
  dueno?: string;
}

export interface FichaEmpresa {
  intro?: string;
  relacion?: string[];
  dedica_intro?: string;
  dedica?: { t: string; d: string }[];
  nota?: string;
  significa?: { t: string; d: string }[];
  fuentes?: string[];
}

export type TipoFuente = 'oficial' | 'tecnica' | 'especializada' | 'prensa' | 'directorio' | 'otra';

export interface CatalogoFuentes {
  tipos: Record<TipoFuente, { nombre: string; ayuda: string; peso: number }>;
  dominios: Record<string, { nombre: string; tipo: TipoFuente }>;
}

export interface Fuente {
  url: string;
  dominio: string;
  nombre: string;
  tipo: TipoFuente;
  peso: number;
}

/** Descripción de un ranking: qué mide, cómo leerlo y de dónde sale (data/rankings.json). */
export interface DefRanking {
  id: string;
  mide: string;
  lectura: string;
  sitio: string;
  url: string;
  datos?: string;
  licencia?: string;
  /** «puntos» se dibuja con un punto y su margen; «porcentaje» y «cantidad», con barras desde cero. */
  escala: 'puntos' | 'porcentaje' | 'cantidad';
  /** No están los 10 primeros: «lectura» explica por qué. */
  parcial?: boolean;
}

/** Filtros elegidos por la persona. */
export interface Filtros {
  /** Empresa, área, fecha y certeza: se mantienen al cambiar de tema. */
  globales: Record<DimensionGlobal, string[]>;
  /** Por tema y columna. */
  locales: Record<string, Record<string, string[]>>;
  /** Texto buscado dentro de cada tema. */
  busqueda: Record<string, string>;
}
