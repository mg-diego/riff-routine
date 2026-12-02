# Catálogo de ejercicios

Partituras del catálogo (ejercicios base que todos los usuarios ven en su biblioteca), escritas en alphaTex y convertidas a Guitar Pro por [`scripts/build-catalog.mjs`](../../scripts/build-catalog.mjs). Todo el contenido es original.

## Estructura

Una carpeta por colección:

- `collection.json`: área, título y descripción de la colección y, por ejercicio, `slug` (estable: es la clave en la BD), archivo, dificultad 1–5, `bpm.start` (tempo de la partitura y BPM sugerido) y `bpm.goal`, técnicas y formato (valores de `lib/taxonomy.ts`), `program` (instrumento GM 24–39: 27 limpia, 29 overdrive, 30 distorsión), `grid` (`16`, `8`, `8t` = tresillos de corchea, `down` = todo púa abajo, `free` = sin plumeado, para licks con figuras mezcladas) y título y notas en `es` y `en`.
- Un `.tex` por ejercicio, solo con la música (sin tempo, pista ni plumeado: los añade el script). Se permiten comentarios `//`.

El plumeado sigue el movimiento de la mano sobre la rejilla: en `16`, cada semicorchea alterna abajo/arriba desde el pulso, así que una nota en el pulso siempre es abajo y un silencio no rompe la alternancia. Las notas que no se pulsan (hammer-on, pull-off, slide ligado, ligadura) no llevan plumeado.

Sintaxis de alphaTex que se usa: `5.3` = traste 5 de la 3.ª cuerda (1 = Mi agudo), `:16` duración, `{tu 3}` tresillo, `(5.6 7.5)` acorde, `r` silencio, `{h}` hammer-on o pull-off hacia la nota siguiente, `{sl}` slide ligado, `{b (0 4)}` bend de un tono (en cuartos de tono), `{v}` / `{vw}` vibrato, `{pm}` palm mute, `x.4` nota muerta, `-.6` ligadura.

## Colecciones

| Colección | Área | Ejercicios |
|---|---|---|
| Púa alterna | Técnica | 8 |
| Legato | Técnica | 5 |
| Bends y vibrato | Técnica | 5 |
| Ritmo metal | Ritmo | 5 |
| Rasgueo y shuffle | Ritmo | 3 |
| Pentatónica en 5 posiciones | Teoría | 6 |
| Tríadas por grupos de cuerdas | Teoría | 3 |
| Licks de blues | Repertorio | 6 |
| Riffs de rock y metal | Repertorio | 5 |

`order` en `collection.json` fija el orden en que se muestran las colecciones. Cada build reescribe `lib/catalog/collections.json`, el índice que usa la app (pestaña Colecciones de la Biblioteca): textos y slugs en orden. Ese archivo va al repo; un ejercicio que aún no esté subido no aparece en la app.

## Uso

```
npm run catalog                       # construye y comprueba todo → content/catalog/.build/*.gp
npm run catalog -- --only ap-03-pentatonic-2nps
npm run catalog -- --upload           # sube a Supabase (bucket system-library/catalog/) y crea o actualiza las filas por slug
```

Comprueba que cada compás cuadra con su compás, trastes y cuerdas en rango, notas sobre la rejilla, y que el `.gp` exportado se lee igual. Para revisar un ejercicio antes de subirlo, arrastra su `.gp` a Práctica libre en la app (o ábrelo en Guitar Pro).

Subir sobrescribe el archivo y la fila del mismo slug: los usuarios lo ven al momento. Cambiar un slug crea un ejercicio nuevo (el viejo se queda en la BD con su historial).
