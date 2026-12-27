# Reglas de diseño

Para que la página se siga viendo como una sola cosa cuando se agreguen temas o cambios. Los valores están en `src/estilos/base.css`. El diseño viene del dashboard de minería y túneles: aquí cambia el tema, no la forma.

## La idea

La línea oscura de arriba es la superficie y todo lo que cuelga de ella es la sala de máquinas. El menú es un rack de servidores que baja desde el chip del logo: la luz amarilla se detiene en el tema que se está mirando. En la portada, cada cuadrito es un modelo: encendido si se puede usar hoy.

**El amarillo significa una sola cosa: por qué te importa.** No se usa para adornar ni para marcar otra cosa.

- Dentro de una ficha o un panel, es una franja de borde a borde con la lámpara al lado del título (`.importa`).
- En una tabla, se ilumina la columna completa (`.encendida`).
- En textos cortos va solo la lámpara (`<Importa>`).
- Nunca es una barra al costado de una caja.

**La línea discontinua significa otra: sin confirmar.** Una filtración se tiene que reconocer también en blanco y negro.

- Va en su propio grupo del menú, con borde `1px dashed`, la etiqueta «Sin confirmar» y nunca con fondo amarillo.
- Lo que significaría si se confirma lleva la lámpara, sobre fondo normal.
- No suma en las cifras de lo confirmado. En Novedades parte oculta.
- Cuánto creerle se muestra con tres barras y su texto (`.fiabilidad`). Las llenas van en `--warn`. Nunca lleva el círculo verde: ese es de lo confirmado.
- Ninguna otra cosa usa línea discontinua. Un filtro que no tiene efecto se apaga, no se puntea.

## Color

- Verde azulado (`--marca`): botones, enlaces y lo elegido. Nada más.
- Los estados (`--ok`, `--warn`, `--bad`, `--neutral`) siempre van con su figura y su nombre, para que se entiendan sin color.
- Las series de gráficos (`--s1` a `--s7`) están revisadas para daltonismo. Cada categoría conserva su color aunque cambien los filtros.
- Todo color tiene su par claro y oscuro, escrito junto con `light-dark()`.
- Sobre una fila elegida, el gris va un tono más oscuro (`--tinta-2`): con `--tinta-3` no se alcanza a leer bien.

## Letra

Una familia, Archivo, con tamaños fijos según el oficio:

| Variable | Tamaño | Para qué |
|---|---|---|
| `--t-marca` | 12 px | Etiquetas mínimas y teclas |
| `--t-nota` | 13 px | Datos secundarios |
| `--t-mando` | 14 px | Botones, menú, tablas y gráficos |
| `--t-texto` | 16 px | Lectura |
| `--t-h3`, `--t-h2`, `--t-h1` | 18, 22 y 30 px | Títulos |
| `--t-cifra` | 48 px | Portada y cifras grandes |

Solo hay tres pesos (400, `--w-medio`, `--w-fuerte`). Los títulos van más anchos (`--a-ancha`) y el menú más angosto (`--a-angosta`). Los párrafos no pasan de `--medida`.

## Números y fechas

- A la chilena: coma para los decimales y punto para los miles.
- Fechas como «22 dic 2026», sin que se corten entre dos líneas.
- Los precios llevan dos decimales como mínimo: «US$ 0,10».
- En un ranking, toda la columna usa la misma cantidad de decimales.
- Lo que no se sabe dice «Sin dato». Una columna marcada como opcional se esconde si viene vacía.

## Espacios y formas

- Medidas en múltiplos de 2 px. Más aire sobre un título que debajo.
- Tres esquinas: `--r1` para marcas, `--r` para controles y `--r2` para paneles.
- No se pone una tarjeta dentro de otra: se separa con espacio o con una línea fina.

## Movimiento

- Solo para mostrar qué cambió. Lo que se abre con el teclado, como el buscador, aparece al instante.
- Entra con frenada y sale más rápido de lo que entró. Todo dura menos de 300 ms, salvo el panel lateral y los avisos.
- Se mueve con `translate`, `scale`, `opacity` o `clip-path`. Nunca con ancho, alto ni márgenes.
- Los efectos de pasar el mouse van dentro de `@media (hover: hover)`.
- Con «reducir movimiento» nada se desplaza; los cambios de color siguen siendo suaves.

## Gráficos

- Bajo el título va una frase con lo que dice el gráfico (`src/nucleo/hallazgo.ts`). Se calcula con los datos y los filtros, no se escribe a mano.
- El número va en la punta de su barra. No hay ejes ni leyendas si no ayudan a leer.
- Cada marca es un botón que filtra.
- La línea de tiempo agrupa por semanas si todo cabe en pocos meses; si no, por meses.

## Rankings

- Cada ranking va en su bloque y siempre muestra qué mide, la fuente, la fecha de la tabla, el día en que se leyó y cómo leerlo.
- No se promedian ni se mezclan puntajes de dos rankings en un mismo dibujo.
- Un puntaje sin cero natural, como el de Arena, va con un punto y su margen, en una escala que muestra sus dos extremos. Con barras desde cero se verían todos iguales.
- Los porcentajes y las cantidades sí van con barras desde cero.
- Si los márgenes se cruzan, dice «empate técnico».
- Los bloques se ordenan en columnas, para que uno corto no deje un hueco al lado de uno largo.

## Registros

- La ficha es una hoja de datos: primero por qué te importa y después cada dato, con su nombre a la izquierda y el contenido a la derecha.
- Lo que afirma el interesado lleva «Lo dice la empresa», con un círculo vacío. El círculo verde es solo de lo confirmado.
- Si un registro cambió, muestra el antes y el ahora, con las palabras que cambiaron.
- La tabla difumina su borde derecho cuando hay más columnas.

## Celular

- Arriba queda fijo solo el menú y el buscador; los filtros se van con la página.
- Se ve el gráfico principal y los demás se abren con un botón, para llegar antes a los registros.

## Papel

Imprime siempre en claro, sin menús y con los registros completos. Los rankings salen por bloques.

## Nombres que vienen del original

El código guarda algunos nombres del dashboard de minería. Se dejaron para no cambiar lo que ya estaba probado:

| En el código | Qué es aquí |
|---|---|
| `.castillete` | El chip del logo |
| `.pique`, `.cable`, `.jaula` | El rack del menú, su cable y la luz del tema elegido |
| `.tunel`, `.galerias`, `.mina` | Los cuadritos de los modelos, sus filas y la caja que los contiene |
| `.obras` | La tabla de modelos de la portada |
| `--roca`, `.bajo-tierra` | Lo oscuro: la sala de máquinas |

## Antes de dar por listo un cambio

1. Mirarlo en claro y oscuro, a 1440 y a 390 px de ancho.
2. Probarlo con nombres muy largos, datos que faltan y un solo registro.
3. Recorrerlo con el teclado y mirarlo en blanco y negro.
4. Correr `npm test` y `npm run build`.

## De dónde salen estas reglas

El original se armó revisándolo con tres guías públicas. Se usaron como pauta; no se copió su código.

- [Impeccable](https://github.com/pbakaus/impeccable) (Apache 2.0)
- [Skills de Emil Kowalski](https://github.com/emilkowalski/skills) (MIT)
- [Taste Skill](https://github.com/Leonxlnx/taste-skill) (MIT)
