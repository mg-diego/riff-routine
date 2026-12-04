# Acordes de los backing tracks oficiales

Un `<id>.json` por backing track oficial (`backing_tracks.user_id` nulo), con su forma: qué acorde suena en cada momento del vídeo. La app lo lee de `backing_tracks.form` (tipos y cálculo de la posición en [`lib/trackForm.ts`](../../lib/trackForm.ts)).

## Flujo

1. Guarda la exportación de acordes del track en `.raw/<id>.json`. Esa carpeta está en `.gitignore`: al repo solo va el JSON ya revisado.
2. Comprueba **de oído** el compás (4/4, 3/4, 6/8, 12/8…) e importa:
   ```
   npm run tracks -- import content/backing-tracks/.raw/<id>.json --track <id> --meter 12/8
   ```
   El informe da el tempo, el segundo del compás 1, la forma como rejilla de compases, el ruido que ha quitado y las vueltas que difieren del bucle. Escucha esos puntos.
3. Si algo está mal, corrige `<id>.json` a mano. Un `import` posterior no lo sobrescribe sin `--force`.
4. `npm run tracks -- check` valida todos los ficheros, y `npm run tracks -- upload --dry-run` y luego `upload` escriben `form`, `chords` (los acordes distintos, para las sugerencias de escalas) y `bpm` en la fila. Solo se tocan tracks oficiales cuyo vídeo coincide con el del fichero.

Opciones de `import`:
- `--min-beats N`: el acorde más corto que se conserva. Por defecto medio compás, o un compás entero en 3/4 y 6/8. Bájalo si hay cambios rápidos de verdad.
- `--pulses N`: pulsos de la exportación por compás, si la deducción falla (el informe dice cuántos ha usado).
- `--no-loop`: guardar la secuencia entera, sin buscar un bucle.

## Formato

```json
{
  "video": "XBtRgIa0oDs",
  "form": {
    "version": 1,
    "meter": "12/8",
    "bpm": 53.334,
    "offset": 6.02,
    "sections": { "A": [{ "note": "C", "type": "m", "bars": 4 }, { "note": "F", "type": "m", "bars": 2 }] },
    "order": ["A", "A", "A"]
  }
}
```

- `bpm` cuenta el tiempo del compás: la negra en 4/4 y la negra con punto en 6/8, 9/8 y 12/8.
- `offset`: el segundo del vídeo donde empieza el compás 1.
- `barStarts` (opcional): si el tempo deriva (grabación en directo), el segundo de inicio de cada compás. Lo pone el import cuando la desviación supera 0,12 s.
- `sections`: secuencias de acordes con nombre, cada una empezando en una línea de compás. `bars` admite fracciones (`0.5` = medio compás). `type` usa los tipos de `lib/improv.ts` (`major`, `m`, `7`, `m7`, `maj7`, `m7b5`, `major/E`…). `"note": "N"` es un compás sin acorde.
- `order`: el orden en que suenan. El import genera `intro`, `A` (el bucle) y `outro` (cola corta) o `B` (cola larga). Una canción con estrofa, estribillo y puente se puede partir a mano en más secciones; el orden lo cuenta todo.
