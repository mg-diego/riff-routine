# Centro de ayuda (`/help`)

Páginas públicas de ayuda, pensadas para resolver problemas y no como manual de cada pantalla. Estado en [roadmap-funcionalidades.md](roadmap-funcionalidades.md).

## Por qué así

- **No es un manual.** Cada herramienta ya explica su uso tras su ⓘ ([ui-sala-practica.md](ui-sala-practica.md)) y la primera sesión guiada enseña lo básico ([primera-experiencia.md](primera-experiencia.md)). Un manual repetiría eso, casi nadie lo abriría y se quedaría viejo con cada cambio, en dos idiomas.
- **Empieza por el audio.** La evaluación es lo que distingue a la app y lo que más falla por causas externas (permisos, canal, nivel, pedalera con efectos, micro que oye los altavoces, calibración). Quien se atasca ahí abandona sin preguntar.
- **Se enlaza desde donde surge el problema**, no solo desde el menú.
- **Pública**: la puede leer quien aún no tiene cuenta y la encuentran los buscadores (el marketing es solo web).

## Artículos

Lista y orden de secciones en [lib/help.ts](../lib/help.ts) (`HELP_ARTICLES`); textos en `messages/*.json` → `Help.articles.<slug>`. Los id de sección son anclas que la app enlaza: no cambian con el idioma. Cada sección admite `body` (párrafos), `steps` (lista numerada), `list` y `after` (párrafos al final).

| Slug | Título | Secciones |
|---|---|---|
| `connect` | Conectar la guitarra | `need`, `setup`, `pedalboard`, `mic`, `problems` |
| `evaluation` | Entender la evaluación | `how`, `score`, `mismatch` |

Los textos citan los botones y mensajes tal como salen en la app («Conectar guitarra», «Empezar», los errores de calibración…). Si cambian en `LineInput` o `SidebarControls`, hay que cambiarlos también aquí. Las cifras (margen en Estándar, % de pasada limpia, ~10 s de calibración) salen de `STRICTNESS` y `CALIBRATION` en [lib/rhythm.ts](../lib/rhythm.ts).

## Páginas

- `/help`: índice de artículos y caja de contacto. `/help/<slug>`: artículo con «En esta página», el resto de artículos y la caja de contacto. Usan el marco de las páginas de lectura (`(legal)`), con `generateMetadata` por artículo.
- Enlaces fijos: «Ayuda» en el pie de la barra lateral de la app y en el pie de la landing.

## Enlaces desde la app

Con [`HelpLink`](../components/ui/HelpLink.tsx): se abren en otra pestaña, porque salir de la sala de práctica cortaría la sesión.

- Panel de entrada ([LineInputControls](../components/player/LineInputControls.tsx)): «Cómo conectarla» bajo lo que hace falta; «Qué hacer» tras un error de entrada o una calibración fallida (`connect#problems`); «Más en la ayuda» en «Más opciones → Cómo se evalúa».
- Bajo «Evaluar» sin entrada ([SidebarControls](../components/player/SidebarControls.tsx)): «Conectar · Ayuda».
- Resultado de la pasada ([RhythmResultBar](../components/player/RhythmResultBar.tsx)): «¿No te cuadra?» (`evaluation#mismatch`) en el aviso de pocas notas, junto a la frase principal si la pasada baja del 40 % (`LOW_PCT`: por debajo puede ser culpa de la entrada y no del toque) y al pie del análisis.

## Siguiente

Ampliar según lo que pregunte la gente por el contacto. Candidatos: atajos de teclado, cuenta y Pro (cancelar, datos), primeros pasos.
