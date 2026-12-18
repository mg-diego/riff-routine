# Análisis de la app de referencia y del mercado

Ideas vistas en la app de referencia (sin nombres ni datos de terceros) y análisis de mercado de diciembre de 2026. El estado de cada punto está en [roadmap-funcionalidades.md](roadmap-funcionalidades.md).

## Otras ideas sueltas vistas en la referencia

- Reproductor de ejercicio: selector de afinación, pista de acompañamiento on/off, vista Tab/partitura, zoom, progreso por compases (0/13), panel de instrucciones + consejos + "por qué importa", dificultad y recompensa por ejercicio, aviso "si usas altavoces el micro oye el acompañamiento".
- Catálogo de ejercicios agrupado por sets dentro de familias (Púa alterna, Articulación, Independencia de dedos, Legato, Ritmo, Acordes, Diapasón y teoría, Armonía, Escalas, Oído, Improvisación…) con filtros por tipo (metrónomo, tablatura, rasgueo, diapasón, quiz de oído, práctica abierta, sin guitarra) y etiqueta "Nuevo".
- Cursos: ruta de aprendizaje lección a lección con examen al final de cada etapa, y "roadmaps" de semanas hacia un objetivo.
- Mapa de escalas por cajas; árbol de habilidades.
- Calendario, favoritos y "mis planes / mis ejercicios" agrupados en una sección "Mis cosas".
- Buscador global con `Ctrl+K`.

## Análisis de mercado (diciembre 2026)

Hecho a partir de las webs y fichas públicas de las apps, comparativas de 2026 y el código actual. Usuario objetivo decidido: **guitarrista intermedio o avanzado, web, global**, sin gamificación ni funciones sociales. Proyecto personal serio: los ingresos son un extra. Los precios son orientativos (USD, tal como los publican).

### Contra quién se compite

Nadie hace exactamente lo mismo; se compite con cinco tipos de producto, cada uno cubre una parte:

| Tipo | Ejemplos | Precio aprox. | Qué hacen mejor | Qué hace mejor RiffRoutine |
|---|---|---|---|---|
| Tablaturas con reproductor | Songsterr, Soundslice, Guitar Pro 8 | Songsterr 9,99 $/mes; GP8 ~70 $ pago único; Soundslice Plus de pago | Catálogo enorme de canciones (Songsterr); audio original sincronizado con la tab (Songsterr, Soundslice); Soundslice importa MusicXML y escanea PDF | Rutinas, objetivos de tempo, evaluación del toque |
| Registro de práctica y metrónomo | Soundbrenner y varias apps gratis o de pago único | 0–8 $ | Móvil, recordatorios, registro manual | Mucho más completos en todo lo demás |
| Apps que te escuchan | Yousician, Rocksmith+, la app de Gibson | Yousician 14,99 $/mes | Catálogo con licencia, cursos guiados | Evaluación sobre **los archivos del usuario** y por interfaz de audio, no solo micro; ellas están pensadas para principiantes |
| "Coach IA" (en auge en 2026) | Guitarly y otras | ~15 $/mes | **Te arman el plan del día según el tiempo que tienes** | Análisis del toque mucho más profundo (pulso, compases, consejos) |
| Herramientas para canciones | Moises, Chordify | Moises 5,99 $/mes | Practicar sobre la grabación real: ralentizar, bucle A-B, separar pistas, acordes | — |

### Ventaja propia y mensaje

Lo diferencial: **subes tu Guitar Pro, tocas con la guitarra enchufada y la app te dice qué compases fallas, qué notas van a destiempo y por qué**, con consejos tipo profesor. Solo lo hacen las apps con catálogo propio y para principiantes; ninguna sobre los archivos del usuario en el navegador. La landing (`LandingPage` en `messages/*.json`) vende "tabs + metrónomo + rutinas + BPM", lo mismo que media docena de apps gratis → punto 21: que la evaluación sea lo primero.

### Huecos detectados (por prioridad)

**Alta (el usuario lo nota):**
1. **Practicar sobre la grabación original** (punto 14): un intermedio saca canciones de discos. Hasta ahora solo había el sintetizador de alphaTab y backing tracks de YouTube. Es lo que se paga en Moises y Songsterr. La separación de pistas por IA queda fuera (necesita servidor).
2. **Historial de pasadas evaluadas** (punto 15): convertir el análisis en progreso visible ("a 120 BPM pasaste del 70 % al 92 %", "el compás 12 sigue en rojo"). Nadie lo tiene sobre archivos propios.
3. **Grabarte y escucharte** (punto 16): el audio de cada pasada ya se captura para el modelo de notas; guardarlo y comparar con semanas atrás.
4. **Plan automático** (punto 4): lo que venden los "coach IA". Aquí, con reglas y mejores datos: rotación, objetivos de tempo, áreas menos practicadas y resultados de las pasadas. Sin LLM.

**Media (lo dan por hecho):**
5. **Afinador** (punto 10): todos lo tienen; YIN y la entrada de audio ya existen.
6. ✅ **Registro manual** (punto 6): sin él las estadísticas no cuentan la práctica fuera de la app.
7. **Más formatos** (punto 17): alphaTab lee MusicXML; las tabs en texto se podrían convertir a alphaTex.
8. **Tablet** (punto 18): mucha gente practica con el iPad en el atril; los CSS del reproductor casi no tienen media queries y no se usa Wake Lock.

**Baja:** notas por sesión (punto 19), notas del mástil con la guitarra (punto 20), buscador con `Ctrl+K` y favoritos.

**Descartado:** licenciar un catálogo de canciones (caro y no es la ventaja), modo profesor por ahora (los grandes ya lo tienen), separar pistas con servidor propio.

### Competitividad

- **Funciones:** muy competitiva en su nicho; pocas apps combinan rutinas, objetivos de tempo, 8 herramientas, curso de teoría y evaluación del toque.
- **Precio:** barata (4,99 €/mes frente a 10–15 $). Hay margen si algún día se buscan ingresos. Los 119 € de por vida son caros frente a los ~70 $ de GP8, pero cuadran con el resto.
- **Punto débil:** sin catálogo, el usuario trae sus archivos. Para el perfil intermedio o avanzado es razonable, pero limita: por eso importan los puntos 14 y 17.
- **Debilidad estructural:** solo web y de escritorio, mientras que casi todo el mercado de práctica vive en el móvil.

## Referencia de los puntos sin hacer

### 7. Estadísticas por categoría

**Referencia:** tarjetas de tiempo total, puntos, sesiones, "hábitos saludables"; reparto % y minutos por Técnica / Teoría / Creatividad / Oído; vista general por periodo; sesión media, puntos/hora, área más fuerte, sesión más larga, racha máxima, puntuación más alta; mapa de actividad por año; nivel de canciones por tiers (D/C/B/A/S); 77 logros; hitos.

**Adaptación:** depende de la categoría del punto 4. Revisar qué hay ya en `app/[locale]/(dashboard)/stats` y `components/stats` antes de duplicar.

### 8. Exportar CSV

Tres exportaciones: sesiones, canciones y resumen. Generar en cliente desde los datos ya cargados en Estadísticas.

### 9. Retos diarios

**Referencia:** 3 retos al día (p. ej. "practica 15 min", "supera un tempo", "completa un paso de un curso"), contador de tiempo hasta el reinicio, botón para cambiar un reto, recompensa al completar los 3. Postura explícita contra la "presión de rachas" (aunque muestran racha máxima).

**Adaptación:** decidir primero si RiffRoutine quiere gamificación. Si sí, empezar por retos calculables con datos existentes (minutos del día, objetivos de tempo del punto 1).

### 11. Apuestas grandes (exploratorio)

- **Puntuación por micrófono** en el reproductor de tablatura: puntuación, precisión y combo en vivo, con **calibración de latencia** (~125 ms medidos en un equipo de prueba). La referencia ofrece una app de escritorio para baja latencia: en navegador es difícil.
- **Modo espera** ("learn mode"): la tablatura se detiene hasta que tocas la nota correcta (requiere detección de pitch).
- **Social:** duelos 1 vs 1 sobre el mismo ejercicio (48 h), jefes que se vencen tocando, clasificaciones mensuales que empiezan de cero, feed de actividad con "dar ánimos", retos mensuales con grabaciones.
- **Economía:** puntos/XP por nivel, moneda para cosméticos (guitarras/pedales virtuales).
- **Asistente IA** que lee el historial y propone planes y objetivos de tempo (con permiso explícito para modificar). Podría ser una ventaja Pro.
