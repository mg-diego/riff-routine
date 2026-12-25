# Estadísticas

Página `/stats`. Abre con lo que ha mejorado, no con contadores.

- **Subida de tempo** (`BpmRise`, [`lib/bpmRise.ts`](../lib/bpmRise.ts)): los 4 ejercicios con más minutos del periodo que tienen tempo en dos días o más. De cada uno, del primer tempo del periodo al mejor desde entonces; el titular es la media. Uno que no ha subido cuenta como cero. Fuera las herramientas y los ejercicios sin BPM. Sustituye a «BPM Velocity», que comparaba 7 días con todo lo anterior y no decía de qué ejercicio.
- **Cuatro cifras** (`GlobalKpis`), desde el principio y sin depender del periodo: tiempo, días con guitarra, racha y objetivos de BPM alcanzados (mejor tempo ≥ objetivo actual). El tiempo va en horas y minutos (`formatMinutes`): un «día» de práctica no son 24 horas.
- **Tu último año:** mapa de minutos por día.
- **Tiempo por técnica o por área** (`TimeBreakdown`) y **actividad reciente**, del periodo elegido.

El plan gratis llega a los últimos 30 días (`FREE_TIER_LIMITS.statsDays`); el candado marca los demás periodos.
