# IA al día

Modelos, código y chips: noticias de inteligencia artificial con su fecha, su fuente y por qué importan. La página se arma con los archivos de `data/` y queda en un solo archivo HTML, que se abre con doble clic y sin internet.

**Verla:** [crcastillope-rgb.github.io/Dashboard-IA-S](https://crcastillope-rgb.github.io/Dashboard-IA-S/). Para tenerla sin internet, descarga `dist/IA_al_dia.html` y ábrelo con doble clic.

> **El archivo no se actualiza solo.** Muestra los datos del día en que se armó. Esta edición es del 27 de diciembre de 2026. Más abajo está [cómo ponerlo al día](#cómo-se-mantiene-al-día).

Para agregar noticias no hay que tocar código: basta con editar los archivos de `data/topics/`.

## Antes de empezar (una vez)

1. Instala [Node.js](https://nodejs.org) 22.18 o más nuevo.
2. Abre una terminal en esta carpeta y escribe `npm install`.

No necesitas ninguna cuenta ni clave.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Abre la página en el navegador. Si cambias un dato, se recarga sola. |
| `npm run build` | Revisa los datos y crea `dist/IA_al_dia.html`. |
| `npm run actualizar` | Junta candidatos a noticia en `data/pendientes.json`. No publica nada. |
| `npm run check` | Solo revisa los datos y dice qué está mal. |
| `npm run enlaces` | Abre todos los enlaces y anota los que fallan en `dist/enlaces.csv`. Demora unos minutos. |
| `npm test` | Corre las pruebas automáticas. |
| `npm run types` | Revisa que el código no tenga errores de tipos. |
| `npm run excel` | Crea `dist/IA_al_dia.xlsx`, con una hoja por tema. |
| `npm run csv` | Crea un CSV por tema en `dist/csv/`. Para algunos: `npm run csv -- modelos leyes`. |

## Publicar los cambios

La página pública sale de la rama `main`, con GitHub Pages. Para ponerla al día:

1. Corre `npm run build`.
2. Sube a GitHub lo que cambió, también `dist/IA_al_dia.html`.

La versión nueva aparece en un par de minutos. `index.html` solo lleva a ese archivo: no hay que tocarlo. No subas la carpeta `node_modules`.

## Cómo se usa la página

- **Filtros de arriba** (empresa, área, fecha, certeza): valen para todos los temas y se mantienen al cambiar de página. La fecha se cuenta desde el día de los datos, no desde hoy.
- **Buscador:** `Ctrl + K` o la tecla `/`. Busca empresas, modelos y noticias a la vez, sin importar las tildes.
- **Clic en un gráfico:** filtra. Otro clic lo quita. Con `Ctrl` se suman varios.
- **Novedades:** qué pasó y qué cambió, día por día. Las filtraciones parten ocultas y tienen su propio botón.
- **Empresas y modelos:** cada uno tiene su página, con todo lo que dicen los distintos temas.
- **Mi lista:** guarda registros con tus notas. Vive en el navegador: descárgala si cambias de computador.
- **Copiar resumen:** deja un texto listo para un correo o un chat.
- **Imprimir:** arma un informe con los registros que estén filtrados. Sirve para guardarlo como PDF.
- **Presentar** (o la tecla `P`): letra más grande y sin menús.
- La dirección de la página guarda la vista y los filtros: si la copias, se abre igual.

El amarillo significa siempre lo mismo: **por qué te importa**. La línea discontinua, también: **sin confirmar**.

## Cómo se mantiene al día

Hay tres niveles. Ninguno publica algo sin que una persona lo revise.

### 1. Automático y gratis: `npm run actualizar`

Lee sitios que ofrecen sus datos abiertos: OpenAI, Google DeepMind, NVIDIA, los modelos y papers de Hugging Face, los repositorios nuevos de GitHub y las tablas de Arena y de Epoch. Descarta lo que ya está en la página y deja lo nuevo en `data/pendientes.json`:

- `candidatos`: título, fecha y enlace de cada posible noticia. Si se parece a una que ya está, dice a cuál.
- `rankings`: los diez primeros de hoy al lado de los que muestra la página.
- `por_revisar`: registros con una fecha que ya se cumplió y filtraciones sin resolver.
- `a_mano`: los sitios que hay que mirar uno mismo.
- `fallas`: lo que no se pudo leer.

Trae los últimos 10 días. Para más: `npm run actualizar -- --dias 20`. Si un candidato no sirve, cambia su `estado` a `descartado` y no vuelve a aparecer.

Los sitios que lee están en `data/seguimiento.json`. Para sumar uno con RSS basta con agregar una línea.

### 2. Asistido: una vez por semana, con Claude

Abre esta carpeta en Claude y pega esto:

```
Pon al día el dashboard «IA al día» de esta carpeta. Lee primero el README.md, sobre todo «Reglas para una noticia».

1. Corre «npm run actualizar» y revisa data/pendientes.json. Mira también los sitios de «a_mano».
2. Abre la fuente de cada candidato antes de decidir. Si sirve, escribe el registro en data/topics/, con la fuente primaria en «fuente» y la prensa en «mas_fuentes». Si no sirve, ponle "estado": "descartado".
3. Escribe «que_paso» y «por_que_importa» con tus palabras, en español simple. Nada de memoria: lo que no esté en la fuente va como «Sin dato».
4. Actualiza los rankings que cambiaron. A mano: Artificial Analysis (solo los tres primeros), Terminal-Bench, SWE-bench Pro y OpenRouter.
5. Resuelve lo de «por_revisar». Si un registro cambia, guarda el antes y el ahora en «cambios». No borres nada. Lo que no está confirmado va solo en filtraciones.json.
6. Pon la fecha de hoy en «actualizado» de cada tema que tocaste. Corre «npm run check», «npm test» y «npm run build», y arregla lo que falle. Abre dist/IA_al_dia.html y míralo.
7. Al final dime qué agregaste, qué cambió, qué no pudiste confirmar y qué enlaces no abrieron. No publiques nada.
```

### 3. A mano

Edita el archivo del tema en `data/topics/`, cambia `actualizado` al comienzo y corre `npm run build`. Si algo está mal, el comando se detiene y dice qué es.

### Cuando un registro cambia

No se borra nada: lo viejo sale de la portada, no de los datos. Escribe el dato nuevo en su columna y agrega esto al registro:

```json
"fecha_actualizado": "2027-01-15",
"cambios": {
  "fecha": "2027-01-15",
  "fuente": "https://…",
  "nota": "La empresa corrió la fecha.",
  "campos": {
    "fecha_futura": { "antes": "2027-01-31", "ahora": "2027-03-15" }
  }
}
```

La página lo muestra como «Actualizado» durante 7 días, con el antes y el ahora.

Si se resuelve una **filtración**, tampoco se borra: cambia `resultado` a `Se confirmó` o `No se cumplió`, pon `fecha_resultado` y, si hay una noticia confirmada, apúntala en `confirmada_en` (por ejemplo, `modelos.gemini-helium`). Así se ve cuánto acierta cada fuente.

### Esto no se puede automatizar, o no conviene

- **Decidir por qué importa una noticia y qué tan fiable es una filtración.** Son juicios: los tiene que escribir alguien que abrió la fuente.
- **Leer X.** Ahí aparecen muchas filtraciones y lo que promete Musk, pero exige cuenta y limita la lectura automática.
- **GitHub Trending.** No tiene una vía oficial para leerlo. Se reemplaza con la búsqueda por fecha y estrellas, que no da el mismo resultado.
- **Artificial Analysis.** Sus condiciones no permiten copiar la tabla en algo que se comparte. Por eso solo están los tres primeros, con enlace.
- **Terminal-Bench y SWE-bench Pro.** No encontramos que ofrezcan sus datos para descargar: se leen en la página.
- **OpenRouter.** Su tabla se puede leer en la página; bajarla de forma automática pide una clave.
- **Medios de pago y páginas que bloquean a los programas.** Se busca otra fuente o se dice que no abrió.
- **Requisitos y licencias de un modelo.** Vienen en texto libre y hay que leerlos.

## Reglas para una noticia

1. **Abre la fuente antes de citarla.** Un resultado de búsqueda no basta.
2. **Primero la fuente primaria** en `fuente`: el anuncio, la documentación, el repositorio, el paper, la ley, el fallo. La prensa va en `mas_fuentes`. Si solo hay prensa, dilo en `nota_fuente`.
3. **La fecha es la del hecho**, no la de la nota que lo cuenta.
4. **Un hecho, un registro.** Si lo cuentan varios, se juntan las fuentes.
5. **`que_paso`** cuenta el hecho, en 60 palabras como máximo. **`por_que_importa`** dice qué cambia para quien lee, en 40.
6. Lo que afirma el interesado se dice como tal: «según la empresa».
7. Si dos fuentes se contradicen, muestra las dos.
8. Lo que no encontraste va como «Sin dato», nunca de memoria.

**Certeza:** `Confirmado` (hay un documento, un producto que se puede usar o una prueba independiente), `Lo dice la empresa`, `Lo dicen sus autores` (un estudio que nadie de afuera ha revisado) y `Sin confirmar`, que solo existe en Filtraciones.

**Fiabilidad de una filtración:**

| Nivel | Cuándo |
|---|---|
| Alta | El rastro está en un lugar oficial que se pudo abrir, o lo cuentan dos medios serios con fuentes propias distintas. |
| Media | Lo cuenta un solo medio con buen historial, o varias personas muestran la misma prueba. |
| Baja | Un comentario sin pruebas, un pronóstico o un nombre visto una vez. |

**De frontera** no es una opinión: es estar entre los cinco primeros de un ranking independiente. `respaldo_frontera` dice cuál, en qué puesto y con qué fecha.

No se enlazan pesos, código ni documentos robados. Se enlaza la noticia que lo cuenta.

## Agregar un tema

1. Copia `data/TOPIC_TEMPLATE.json` en `data/topics/` con un nombre corto, por ejemplo `data/topics/robots.json`.
2. Cambia `id`, `titulo` y `descripcion`, y reemplaza los registros de `datos`.
3. Escribe `npm run dev` para verlo, o `npm run build` para exportarlo.

Las partes de un tema (todas opcionales menos `datos`):

| Parte | Para qué sirve |
|---|---|
| `titulo`, `categoria`, `icono`, `orden`, `descripcion` | Nombre, grupo del menú, ícono y posición. |
| `actualizado` | El día en que se revisaron los datos. |
| `campos` | Nombre visible y tipo de cada columna: `texto`, `categoria`, `estado` (con colores en `tonos`), `numero`, `fecha` (AAAA-MM-DD), `url`, `urls`, `enlace` (una descarga o una licencia) y `registro` (apunta a otro: `tema.id`). |
| `filtros` | Columnas con filtro. Con `"global": "empresa"` (o `area`, `fecha`, `certeza`) la columna queda conectada a los filtros de arriba. |
| `kpis` | Cifras del comienzo: `count`, `sum`, `unique`, `max` o `min`. Con `donde` cuentas solo algunos registros. `uno` es el nombre cuando hay uno solo. |
| `visuales` | Gráficos: `bar`, `horizontal-bar`, `donut`, `timeline`, `table` o `cards`. `span` es el ancho, de 1 a 12. |
| `panel` | Tres textos para quien llega sin contexto: `hoy`, `disputa` e `importa`. |
| `deriva` | El tema muestra registros de otro. Así funciona «Modelos abiertos». |
| `recoge` | Suma las fechas de otros temas. Así funciona «Lo que viene». |
| `datos` | Los registros. |

En una columna, `"destacado": true` la muestra en amarillo, `"opcional": true` permite que falte sin decir «Sin dato» y `"derivado": true` la usa solo para ordenar.

Con `vence`, un valor cambia solo cuando llega su fecha. Así un modelo que «Se apaga» el 14 de enero dice «Ya se apagó» desde el 15, aunque nadie haya actualizado la página:

```json
"vence": { "fecha": "fecha_efectiva", "de": "Se apaga", "a": "Ya se apagó" }
```

El archivo de datos no se toca, y la ficha avisa que falta confirmarlo. Si el día anunciado puede moverse, pon `"fecha_tentativa": true` en el registro y no cambia.

Un registro nuevo lleva `"nuevo": true` y `fecha_detectado`. La etiqueta «Nuevo» dura 7 días desde que pasó el hecho.

## Los otros archivos de datos

- `data/rankings.json`: qué mide cada ranking y cómo leerlo. Los puestos están en `data/topics/rankings.json`.
- `data/entidades.json`: empresas y modelos. `alias` son las formas en que aparece escrito cada nombre: con eso la página enlaza sola cada mención. Para que uno nuevo tenga su página, agrégalo aquí.
- `data/fichas.json`: el perfil largo de las empresas principales.
- `data/fuentes.json`: qué tipo de fuente es cada sitio. Si falta uno, aparece como «Sin clasificar» y `npm run check` lo avisa.
- `data/seguimiento.json`: qué lee `npm run actualizar`.

## Cómo está hecho

```
data/                 los datos (ver arriba)
src/nucleo/           las reglas: filtros, cifras, buscador, rankings, fuentes. Sin pantalla, con pruebas
src/componentes/      piezas de la página: menú, filtros, ficha, buscador
src/graficos/         barras, línea de tiempo y rankings
src/vistas/           cada página
src/estilos/          colores, letra y diseño
tests/                pruebas de las reglas, de los datos y de la actualización
scripts/              revisión, exportación, actualización, enlaces, Excel y CSV
dist/                 lo que se exporta
index.html            la entrada de la página pública: lleva a dist/IA_al_dia.html
DESIGN.md             las reglas de diseño: léelas antes de cambiar algo que se vea
```

Está escrito en TypeScript con [Preact](https://preactjs.com) y se arma con [Vite](https://vite.dev). El archivo exportado trae un candado de seguridad que le impide cargar o enviar cualquier cosa por internet; solo se abren afuera los enlaces a las fuentes, cuando los tocas.

El diseño y el motor vienen del dashboard de minería y túneles. Letra: [Archivo](https://fonts.google.com/specimen/Archivo), de Omnibus-Type (licencia SIL OFL, incluida en `src/recursos/`). Íconos: [Lucide](https://lucide.dev) (licencia ISC). Rankings de Arena: conjunto [leaderboard-dataset](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset) (CC BY 4.0). Índice de Epoch: [Epoch AI](https://epoch.ai/eci) (CC BY). Uso por modelo: [OpenRouter](https://openrouter.ai/rankings) (CC BY 4.0).
