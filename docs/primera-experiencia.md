# Primera experiencia de usuario

Documento de trabajo (diciembre 2026). Sale de recorrer la app con una cuenta nueva y vacía: landing → registro → home → tutorial de 33 pasos.

**Objetivo:** que la gente use la web. Que en su primera visita toque la guitarra con la app y que vuelva durante la primera semana.

## Estado

**Fase 1 hecha** (diciembre 2026). Requiere ejecutar `supabase/migrations/20261209_first_session.sql`; sin ella todo funciona, pero las respuestas se quedan en el navegador y los eventos se pierden.

- Código: [`/welcome`](../app/[locale]/(dashboard)/welcome/page.tsx), [`/welcome/done`](../app/[locale]/(dashboard)/welcome/done/page.tsx), [`FirstSessionCoach`](../components/player/FirstSessionCoach.tsx) (en `PlayerHeader` con `?first=1`), [`lib/firstSession.ts`](../lib/firstSession.ts), [`lib/track.ts`](../lib/track.ts). La home manda a `/welcome` a las cuentas sin el onboarding hecho y sin ninguna sesión guardada.
- Probado en navegador headless: preguntas → reproductor al 75 % → escuchar → (sonido → seguir sin evaluación) → tocar encima → cierre con datos reales y objetivo de tempo → home.
- **Sin probar con guitarra**: los pasos con pasadas evaluadas (primera, segunda, «no te he oído bien»). Necesitan audio real.
- Fuera el tour de 33 pasos (`useOnboarding`, `OnboardingModal`, los `data-onboarding` y sus textos).

**Fase 2 hecha** (diciembre 2026), en la home ([`lib/firstWeek.ts`](../lib/firstWeek.ts), [`components/home/`](../components/home/)):

- **Plan de hoy** (`TodayPlanCard`) en el hueco principal, siempre (empezó siendo solo la primera semana): el plan automático con los minutos y las áreas de la bienvenida (si el área no llena el 60 % del tiempo, usa todas). El objetivo de tempo de la primera sesión sale primero porque el plan ya lo prioriza. «Empezar» lo guarda como la rutina «Plan de hoy» y abre el reproductor; si ya ha practicado hoy, «Otra ronda». Es el mismo en cada visita hasta que se practica entero, se pulsa «Otro plan», cambian los minutos o las áreas, o acaba el día (`lib/todayPlan.ts`; se guarda en el navegador, así que otro dispositivo puede enseñar otro).
- **Objetivo semanal** (`WeekGoal`) en lugar de la racha, para todos y no solo la primera semana: días de esta semana (lunes primero), «2 de 3 días», fijar o cambiar el objetivo ahí mismo. Desde 2026-12-02 es una sola tarjeta «Tu semana» en la home: días frente al objetivo (segmentos dorados) y tiempo tocado (comparado con la semana pasada hasta el mismo momento), con una barra de minutos por día de lunes a domingo. Al cumplirlo, un dato en dorado y la frase «Lo que toques hoy es extra». Fuera «Llevas X días seguidos. ¡No lo rompas!».
- **Una novedad por día practicado** (`DiscoveryCard`) en el hueco de práctica libre, una cada vez, con «Ahora no»:
  - 1 día: la actividad de su área (técnica → Velocidad, ritmo → Rítmica, teoría → el curso, canciones → practicar con la grabación). Si el plan de hoy ya la trae, se salta.
  - 2 días: subir su propio Guitar Pro (se salta si ya tiene uno).
  - 3 días: su propia rutina (se salta si ya tiene una).
- **Rediseño de la home** (diciembre 2026): se ve música nada más entrar.
  - El plan de hoy abre con un ejercicio destacado (`leadItem` en [`lib/todayPlan.ts`](../lib/todayPlan.ts)): el del plan más cerca de su objetivo de BPM; si ninguno tiene objetivo por delante, el primero que no sea calentamiento ni herramienta. A partir del 90 % (`CLOSE_PCT`) el titular es «Hoy puedes llegar a N BPM». Debajo, los ejercicios de la sesión.
  - Su imagen es la portada del disco si la tiene, si no el principio de su tablatura y si no el icono del área (ver [catalogo-biblioteca](catalogo-biblioteca.md#ficha-del-ejercicio-y-vista-previa-de-la-tablatura)).
  - «Casi lo tienes» (`NearGoals`, [`lib/nearGoal.ts`](../lib/nearGoal.ts)): los ejercicios más cerca de su objetivo. Fuera «Ir a», que repetía el menú.
- Cambio sobre lo previsto: el entrenador de tempo no entra como novedad. Vive en el metrónomo de la cabecera, que junto a una partitura de Guitar Pro es solo un clic aparte, así que guiaría mal. La comparación con la pasada anterior ya sale sola en el resultado de cada pasada.
- Probado en navegador headless con la cuenta de prueba (primera semana, foco en técnica): plan solo de técnica, objetivo semanal guardado, novedad coherente con el plan, «Empezar» abre la rutina del plan.

**Fase 4 hecha** (diciembre 2026), en la [landing](../app/[locale]/(marketing)/page.tsx):

- Titular «Enchufa y toca» y un texto que vende la evaluación. Botones «Empieza gratis» (registro) y «Probar sin cuenta» (entra directo como invitado, [`lib/guest.ts`](../lib/guest.ts)). El botón se llamó «Toca tu primera pasada», pero prometía tocar y abría un registro, y «pasada» no se entiende antes de usar la app.
- Capítulo nuevo «Te dice qué falla» (campo dorado, `#listen`, primero en el menú): tres frases y el resultado de una pasada como lo enseña la app: porcentaje, compases coloreados con sus notas, recuento y consejo. Se puede cambiar de primera a segunda pasada (76 % → 86 %). Los datos salen de `SAMPLE_PASSES` en `landingData.ts`: cada recuento, porcentaje y tramo flojo se calcula, con los umbrales de la app.
- Primera pregunta del FAQ: qué hace falta para que te escuche (interfaz o pedalera USB; micro con auriculares, menos preciso; sin audio, partitura y metrónomo).
- «Cómo funciona» empieza por elegir un ejercicio de la app o subir una tab: no hace falta tener un archivo.
- Precios: tabla Gratis / Pro solo con lo que el código limita de verdad (rutinas y ejercicios propios, días de estadísticas, grabaciones en la cuenta). El reproductor es el mismo en los dos planes. Las cifras salen de `FREE_TIER_LIMITS`, `CLOUD_MAX_TRACKS` y [`lib/plans.ts`](../lib/plans.ts); un test impide escribirlas a mano en los textos.
- **Rediseño** (diciembre 2026): más vistosa sin añadir colores ni efectos, solo una animación que explica el producto.
  - Cabecera con la guitarra a sangre y encima una tablatura ([`HeroTab.tsx`](../app/[locale]/(marketing)/HeroTab.tsx)) que se colorea nota a nota, con los dos primeros compases reales de un ejercicio del catálogo. Dos pasadas (79 % → 92 %) y para; se puede pausar y repetir. Con movimiento reducido sale directamente el resultado.
  - «Cuatro pantallas» usa capturas reales en vez de paneles dibujados: `public/landing/app/<pantalla>-<idioma>.webp`, de 2008 × 1420, con datos simulados sobre el catálogo. Hay que rehacerlas si cambia mucho una de esas pantallas.
  - «Encuentra tu tempo» cabe en una pantalla y suena ([`useTempoClick.ts`](../app/[locale]/(marketing)/useTempoClick.ts), el mismo click que la app); se calla al salir de la vista.
  - Fuera «Números claros»: repetía los límites de la tabla de precios.
- Cierre «Tu primer ejercicio, en dos minutos».
- Con sesión iniciada, la cabecera dice «Abrir la app» y todos los botones van a `/home`.

**Además** (diciembre 2026): recuperar la contraseña (`/login` → «¿Has olvidado tu contraseña?», `/reset-password`); `/login` con sesión lleva a la home; el cambio ES/EN con sesión guarda el idioma en el perfil (antes rebotaba) y la cuenta demo ya no impone su idioma; la bienvenida y el cierre de la primera sesión usan el marco del registro (campo dorado, sin barra lateral).

---

**Reproducir y Evaluar** (diciembre 2026; el botón se llamó «Grabar toma» unos días: «toma» es jerga de estudio y «grabar» sonaba a guardar tu audio, cuando lo que aporta es saber qué fallas). En el reproductor con partitura, escuchar y evaluar van separados ([`lib/takeMode.ts`](../lib/takeMode.ts), botón en [`SidebarControls`](../components/player/SidebarControls.tsx), captura en [`useScoreRhythm`](../hooks/useScoreRhythm.ts)):

- «Reproducir» es para escuchar y practicar: no se evalúa ni se guarda nada.
- «Evaluar» (tecla R) graba una toma, una pasada evaluada: siempre con cuenta atrás y click, desde el principio o la selección; al parar, todo vuelve a como estaba. Solo se guardan las tomas, no cada vez que se le da al play. Va al lado de «Reproducir», con la misma píldora en color secundario y un punto rojo; los atajos (Espacio, R) están en sus descripciones emergentes, sin fila propia. Ya no hay botón de parar (⏹): solo volvía al principio, y Evaluar ya empieza desde ahí; Esc lo sigue haciendo.
- Descubrimiento: sin entrada, Evaluar está deshabilitado y debajo dice «Para evaluar, conecta la guitarra o el micro. Conectar» (abre la entrada). Con entrada no hay texto fijo (una línea de explicación bajo los botones sobrecargaba la zona y no se entendía a qué se refería): lo que hace está en su descripción emergente y lo enseña la primera sesión. Tras 3 reproducciones con la entrada conectada sin haber evaluado nunca, un aviso (una sola vez por navegador) y el botón resaltado. La primera sesión guiada lleva a pulsarlo.
- En bucle, cada vuelta es una toma propia (su audio sigue 0,5 s tras el punto de vuelta, por la latencia); las tomas que llegan mientras el modelo analiza la anterior esperan en cola para que todas se muestren y se guarden.
- Con micro ([`lib/inputKind.ts`](../lib/inputKind.ts): por la etiqueta del dispositivo, y si no dice nada, por la respuesta de la bienvenida), la pista evaluada se silencia durante la toma (y sigue a la entrada si se cambia a mitad): con altavoces, el micro la oía y contaba como acierto (prueba sin tocar: 19 % con 5 notas «bien»). Con interfaz o pedalera sigue sonando de guía. Las demás pistas siguen sonando (pendiente: ignorar sus notas conocidas, como el click).
- El botón, con partitura, está en el panel lateral y se llama «Conectar guitarra» (al conectarla, deja su sitio a «Evaluar»): es la configuración del sonido, no un modo, y así no hay dos «Evaluar». Con el metrónomo sigue siendo «Evaluar mi toque», porque ahí conectar ya evalúa.
- Pendiente: lo mismo para el metrónomo sin partitura.

## Modo invitado

Cada invitado («Explorar como Invitado») tiene su propio usuario anónimo de Supabase ([`lib/guest.ts`](../lib/guest.ts), migración `20261225_guest_accounts.sql`). Antes todos compartían la cuenta demo: un año de historial ajeno, rutinas en español y los cambios de los demás a la vista.

- **Entrada:** `signInAsGuest()` es el único punto. Crea el usuario, da el onboarding por hecho y abre la primera partitura con la guía (`/practice?id=…&first=1`), sin las preguntas de `/welcome`: lo primero que ve es música. Quien ya tiene sesión, de invitado o con cuenta, va a la home; nunca se le cambia por una vacía.
- **Aislamiento:** un usuario anónimo tiene rol `authenticated` y su propio id, así que las políticas RLS de siempre bastan. Además no puede subir archivos (serían alojamiento gratis a un clic) y, para pagar, primero crea su cuenta.
- **Aviso fijo** (`GuestBar`) sobre todas las pantallas con barra lateral; la sala de práctica descuenta su altura (`--guest-bar`).
- **De invitado a cuenta:** `/login?mode=signup` pone email y contraseña al mismo usuario (`updateUser`, no `signUp`, que crearía otro y perdería lo practicado). Con Google, `linkIdentity`; si «Allow manual linking» está desactivado, crea una cuenta nueva sin lo del invitado. Si Supabase pide confirmar el email, sigue como invitado hasta que pulsa el enlace.
- **Limpieza:** `purge_guests()` borra cada noche los que siguen anónimos, tienen más de 30 días y no han practicado en los últimos 30.
- **Límite:** Supabase admite por defecto 30 altas anónimas por hora e IP. Al pasarlo, se propone crear una cuenta.
- **Cuenta demo compartida:** solo se usa mientras las altas anónimas estén desactivadas en Supabase. Con ellas activas y comprobadas, se pueden quitar el respaldo de `lib/guest.ts`, su reinicio nocturno y su protección.
- El embudo de registro no cuenta invitados; cuenta el registro cuando pasan a tener cuenta, sin el paso de bienvenida. En el panel de admin salen aparte, en «Guests».

## Diagnóstico

- El tutorial enseñaba **dónde están las pantallas, no a tocar**: 33 pasos de formularios (crear ejercicio, crear rutina, guardar una sesión) sin que sonara una nota. Lo diferencial (la partitura con el mástil, el metrónomo, «Evaluar mi toque») no aparecía.
- Pedía **subir un Guitar Pro** en el paso 11; quien no tuviera uno a mano se quedaba ahí.
- Terminaba guardando **una sesión inventada** (130 BPM, 1 min): las estadísticas empezaban con datos falsos.
- La home de un usuario nuevo era una fila de **KPIs a cero** y una tarjeta «¿Quieres hacer el tutorial?».
- Lo que sí funciona con la cuenta vacía: las **partituras del catálogo** ya en la biblioteca y el **plan automático**, que arma una sesión de 30 min sin historial.

Arreglado aparte (diciembre 2026): «Empieza gratis» abre el registro, errores de Supabase traducidos, idioma del registro en el perfil, el tutorial ya no dispara el aviso de salir ni se queda colgado.

## Decisiones

- **La primera visita es una sesión real**, no una visita guiada. Se quita el tour.
- **Evaluación con red de seguridad.** Solo se ha probado por línea (interfaz o pedalera USB); con el micro del portátil no se sabe cómo se comporta. Se enseña en la primera sesión, pero un resultado catastrófico nunca se presenta como un fallo del usuario (ver [La primera pasada](#la-primera-pasada)).
- **Nada de spam.** Por defecto, cero emails aparte de los de la cuenta. Si llega a haber un recordatorio, será opcional (casilla desmarcada), con datos del usuario, como mucho uno a la semana y con baja en un clic. La fase 1 no envía ninguno.
- **Objetivo semanal ligero, nunca completacionista.** Lo elige el usuario en días por semana, se reinicia cada lunes sin castigo, cuenta días (no minutos ni puntos), sin medallas ni «no rompas la racha». Sustituye a la racha de la home.
- **Entrar sin esperar al email de confirmación** y «Continuar con Google»: cada paso entre el registro y la primera nota pierde gente.
- **Solo escritorio.** El marketing lo hace el autor, para web: no hace falta el paso «sigue en el ordenador». Sí hace falta saber de dónde viene cada registro.

## El recorrido

### 0. Registro

- Google (un clic, email verificado) o email y contraseña.
- Si Supabase devuelve sesión al registrarse (confirmación de email desactivada), se entra directamente; si no, se muestra «revisa tu bandeja» como hasta ahora. El código acepta las dos configuraciones.
- Se guarda el origen: `utm_*` y `referrer` de la primera visita a la landing, en el primer evento del usuario.

### 1. Cuatro preguntas (una pantalla, todas opcionales)

| Pregunta | Opciones | Para qué sirve |
|---|---|---|
| ¿Qué nivel tienes? | Estoy empezando · Intermedio · Avanzado | Dificultad máxima de lo que propone el plan ([lib/playerLevel.ts](../lib/playerLevel.ts)); sin respuesta, niveles 1 y 2 |
| ¿Qué quieres mejorar? (varias) | Velocidad y técnica · Ritmo · Improvisación y teoría · Mis canciones | Áreas del plan de mañana; qué se presenta en las sesiones siguientes |
| ¿Cómo vas a tocar hoy? | Guitarra enchufada (interfaz o pedalera USB) · Micro del ordenador · Sin audio | Si se ofrece la evaluación y cómo se explica |
| ¿Cuánto tiempo sueles tener? | 10 · 20 · 30+ min | Duración del plan de cada día |

### 2. El primer ejercicio, en el reproductor

- Siempre el mismo para todos en la fase 1: **«Riff y lick en La»** (`rr-00-first-riff`, colección Riffs de rock y metal): dos compases de ritmo (5.ª al aire y quintas de Do y Re) y dos de lick en la posición 1 de la pentatónica de La menor (traste 5, la que aprende todo el mundo), en corcheas, todo púa abajo, sin bends, nivel 1, unos 14 s al 75 %. Uno solo hace el guía robusto; el interés decide lo que viene después. Antes era «4 notas por pulso»: aburrido y más difícil de lo que parece por la independencia de dedos (prueba con micro, diciembre 2026).
- El click de la pista y la cuenta atrás vienen encendidos, para que nadie falle la entrada.
- Se abre `/practice?id=<ejercicio>&first=1`. Con `first=1`, la cabecera muestra una **tarjeta guía** con un paso cada vez, en su sitio, que avanza sola con lo que hace el usuario:
  1. **Escúchalo**: «Pulsa Play y escucha el ejercicio». Avanza al sonar la partitura.
  2. **Más lento**: el tempo se deja al 75 % de la partitura antes de empezar («más lento de lo que crees»).
  3. **Prepara el sonido** (solo con audio): «Abre Conectar guitarra, elige tu entrada y calibra». Avanza al terminar la calibración. Si falla, «Seguir sin evaluación».
  4. **Tócalo tú**: «Pulsa Play y toca encima». Avanza al llegar el resultado de la pasada.
  5. **Otra pasada**: tras la primera, se pide una segunda; la mejora es el momento que engancha.
  6. **Termina**: «Terminar» lleva al cierre en lugar de a Rutinas.
- Sin audio: los pasos 3–5 se cambian por «toca encima un par de veces con la partitura» y el cierre usa el tiempo y el tempo.
- **Solo lo que usa la guía** (`RoomGuide`): Reproducir, el tempo con su objetivo, la tarjeta y «Terminar»; con audio, también «Conectar guitarra» y «Evaluar», que desaparecen al seguir sin evaluación. Antes se veían unos 30 controles. El objetivo que se enseña es el tempo de la partitura, el mismo que fija el cierre (antes, 150 del catálogo en la sala y 90 en el cierre). Los atajos de lo que no se ve tampoco actúan.
- La bienvenida anuncia los mismos pasos que numera la guía (`guideSteps`): escuchar, sonido y tocar; sin audio, escuchar y tocar.
- «Ver todos los controles» cierra la tarjeta en cualquier momento y enseña la sala completa. No hay overlay ni spotlight.

### La primera pasada

- Exigencia **Relajada** durante la primera sesión.
- Si la pasada no tiene notas suficientes (`tooFew`) o sale por debajo del **40 %**, la tarjeta no enseña el número: «No te he oído bien. Con micro, usa auriculares y acércalo; con interfaz, revisa la ganancia», y deja repetir. Con micro, casi seguro es eso.
- Si sale bien, primero lo bueno y después un consejo; en la segunda, la diferencia con la primera.

### 3. Cierre honesto (`/welcome/done`)

- Solo datos reales de la sesión: minutos, pasadas y su porcentaje («78 % → 86 % a 70 BPM»).
- Se crea un **objetivo de tempo** sobre el ejercicio: del tempo tocado al de la partitura, a pasos de 5 BPM.
- «¿Cuántos días vas a practicar esta semana?» (1–7). Es el objetivo semanal.
- Un botón: «Ir a mi página» (la home).

### 4. Primera semana (fase 2)

- **Plan de hoy** en la home: una sesión preparada (plan automático + respuestas + último resultado) que empieza con un clic.
- **Una novedad por sesión**, solo cuando tiene sentido: comparar con la pasada anterior y el entrenador de tempo; subir tu propio Guitar Pro; tu propia rutina o una actividad de tu área.
- **Objetivo semanal** en la home en lugar de la racha («2 de 3 días esta semana»).

## Medición

Tabla propia `app_events` (sin terceros). Eventos de la fase 1:

| Evento | Cuándo | Datos |
|---|---|---|
| `signup` | primer inicio de sesión del usuario | `utm_*`, `referrer`, `method` (email / google) |
| `welcome_answered` | envía las preguntas (o las salta) | respuestas |
| `first_play` | primera vez que suena la partitura en la sesión guiada | — |
| `sound_ready` | calibración terminada | `device` (interfaz / micro, por la etiqueta) |
| `first_pass` | resultado de una pasada en la sesión guiada | `pct`, `kind`, número de pasada |
| `first_session_done` | llega al cierre | minutos, pasadas |
| `session_saved` | cualquier sesión guardada (para medir vueltas en 7 días) | — |

Métricas: **activación** = `first_pass` o `first_session_done` en las primeras 24 h tras `signup`; **primera semana** = 3 días distintos con `session_saved` en 7 días. Todo por canal (`utm_source`).

Se ven en el panel de admin, sección «Sign-up funnel» ([`admin/Funnel.tsx`](../app/[locale]/admin/Funnel.tsx), función `admin_funnel` de la migración `20261212_admin_funnel.sql`, solo admins). Por canal (`utm_source`, si no el sitio que enlazó, si no «direct»): registros (y cuántos con Google), bienvenida, partitura sonando, pasada evaluada, activados en 24 h y 3 días en la primera semana (solo cuenta registros de hace más de 7 días; los días salen de `practice_sessions`). Debajo, por tipo de audio elegido: cuántos consiguen una pasada con resultado y cuántos solo «no te he oído bien». Con eso se decide si la evaluación con micro es fiable. Sin cuentas demo.

## Fases

1. **Primera sesión guiada**: registro (Google opcional, entrar sin confirmar, origen), preguntas, guía en el reproductor con la red de seguridad, cierre honesto, quitar el tour y la tarjeta del tutorial, `app_events`.
2. **Primera semana**: plan de hoy en la home, novedades por sesión, objetivo semanal en lugar de la racha.
3. **Recordatorio opcional** por email (solo si se decide): casilla en el cierre, días elegidos, con datos.
4. **Landing**: vender la evaluación del toque (punto 21 del roadmap); botón «Toca tu primera pasada en 2 minutos».

## Pendiente de decidir

- Si la evaluación con micro de portátil es fiable: probar el riff de la primera sesión a 68 BPM con auriculares. Si no lo es, la sesión guiada propone la evaluación solo a quien elija «guitarra enchufada».

Hecho (diciembre 2026): «Continuar con Google» activo (cliente OAuth en Google Cloud, proveedor en Supabase, `NEXT_PUBLIC_GOOGLE_AUTH=1`) y confirmación de email desactivada: el registro por email entra directo a `/welcome`. En producción hace falta la misma variable y el dominio en *Redirect URLs* de Supabase.
