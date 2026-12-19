# Registro de cambios — FitCoach Casa

## El bloque publicado queda bloqueado (v110)
- **Problema:** al abrir «Propuesta», el panel no mostraba el bloque ya publicado y generaba solo una sugerencia nueva
  que empezaba el lunes siguiente, encima del bloque en curso. Aprobarla reemplazaba las sesiones pendientes del cliente
  por otros ejercicios (y subía un escalón cada vez, aunque fuera el mismo bloque aprobado dos veces).
- **Bloque activo visible y bloqueado:** tarjeta «Bloque activo · Publicado y bloqueado» con fechas, semana en curso,
  sesiones pendientes y días; «Ver sesiones» lo abre en solo lectura. Lo aprobado ya no se puede descartar desde aquí.
- **Sin sugerencias encima:** con un bloque en curso no se genera nada solo. «Preparar el siguiente bloque» empieza el
  lunes después de que termine. Sin bloque en curso funciona como antes.
- **Candado al aprobar:** una propuesta que pisa fechas de un bloque publicado no se publica. Dos salidas: «Empezar al
  terminar» (mueve la propuesta en semanas enteras y conserva lo editado) o «Reemplazar desde…», que avisa de cuántas
  sesiones pendientes se quitan y cuántas se publican, nunca toca las pasadas y deja constancia en el bloque anterior.
- **Sin duplicados:** el botón se desactiva mientras publica y un bloque idéntico (mismo inicio y días) se marca como
  duplicado en el candado.
- **Historial claro** (`js/blocks.js`, deducido de la agenda real, sin migrar datos): en curso, próximo, borradores,
  terminados, reemplazados y duplicados. Un bloque reemplazado o sustituido se puede «Volver a publicar desde hoy».
  El escalón de ejercicios cuenta solo los bloques que llegaron al cliente, y la semana de pruebas solo lo vigente.
- **Sesiones publicadas:** desde esta semana en adelante, con el bloque de cada una; las anteriores, plegadas.
  Editar o eliminar una sesión pide confirmación y, si era de un bloque, sigue perteneciendo a él.
- Si dos bloques publicados conviven en la agenda (días distintos), se avisa y se ofrece quitar las pendientes del que sobre.

## Técnica con la cámara: datos por repetición para el análisis después del entrenamiento (v109)
- **Principio:** lo que se mide durante la serie sirve para analizar después. La pantalla del cliente durante la serie
  no cambia (contador, voz y una corrección): solo se le añade lo que mejora su vista.
- **Qué se registra de cada repetición** (`js/repdata.js`), con la misma señal que cuenta las repeticiones:
  - la fase concéntrica y la excéntrica, con qué fase es cuál según el ejercicio, y las pausas en la posición
    estirada y en la contraída;
  - el recorrido y su pérdida al final de la serie;
  - la velocidad relativa y la pérdida de velocidad (2 últimas frente a la 2.ª y la 3.ª): orientativa, y no depende de
    la distancia a la cámara;
  - los avisos de técnica;
  - una nota 0-100 que explica qué la bajó.
- **Qué se guarda:** un resumen por serie en el historial (sin el detalle por repetición, para que siga siendo
  ligero) y por ejercicio en el resumen de la sesión guiada, que lee el coach. Nunca el vídeo.
- **Validación con el maniquí 3D (211 vídeos):**
  - con repeticiones idénticas, la pérdida de velocidad sale 0 % en los 94 ejercicios donde se calcula;
  - con fatiga simulada (esperado ~15 %), la mediana es 14 %;
  - con técnica correcta, la nota media es 96/100.
  - Se descartan la 1.ª repetición (colocarse), los lados alternos (se comparan parejas) y las fases con la señal
    irregular (brazo tapado).
- **Pestaña «Técnica» en el panel del coach** (4, 8 o 13 semanas):
  - nota media, ejercicio a vigilar y fatiga media;
  - avisos agrupados: la técnica baja, un fallo que se repite, más cerca del fallo de lo previsto para las repeticiones
    de sobra pedidas, lejos del fallo (puede subir carga) y bajadas más rápidas que la cadencia pedida;
  - una fila por ejercicio (nota y evolución, bajada media, pérdida de velocidad, fallo más repetido), que en el móvil
    pasa a tarjetas;
  - cada sesión con su detalle.
- **Cliente:** su informe al terminar empieza con dos líneas claras, «Lo mejor de hoy» y «Para la próxima» (con la
  bajada medida si su coach pidió una cadencia). Las listas de debajo se acortan a 3.
- **Corrección:** el recorrido medio de la serie (`avgRom`) guardaba el de la última repetición; ahora es la media.
- **Privacidad:** el aviso (versión del 15 de diciembre de 2026) explica las medidas de técnica que se guardan; la app
  pide aceptarlo de nuevo.

## Primera programación real: sesiones libres, semana de sobrecarga planificada y primera vista del programa (v108)
- **Sesiones libres que sí llegan al cliente.** La casilla «Sesiones libres» del programa se guarda al marcarla.
  Antes solo se guardaba con «Guardar programa» y se perdía si se pasaba a la propuesta sin guardar. Si el programa
  aún no estaba guardado, se guarda entero con ella, para no perder el prellenado del cuestionario.
  - El cliente, los días sin sesión publicada, ve «Hoy descansas», su próxima sesión y un botón «Entrenar por mi
    cuenta» (antes era un enlace pequeño), con una línea que explica que su coach se lo permite.
  - El configurador (equipo, grupo, objetivo, rutina) queda oculto hasta que lo pide.
- **Semana 3 equilibrada y sobrecarga objetiva.** En la semana 3 coincidían tres cambios:
  - el escalón de los ejercicios subía (variantes más difíciles solo esa semana);
  - las variantes rotaban y algunas no contaban el mismo músculo secundario (p. ej., un press contaba hombro y otro
    tríceps: deltoides +6 y tríceps −6 de una semana a otra);
  - la serie extra iba a los dos primeros ejercicios de cada sesión, casi siempre de pierna.

  En 300 programas simulados, 73 tenían 3 o más músculos que saltaban 2 series o más; ahora quedan 6, y en esos 6 el
  salto es la sobrecarga planificada de quien ya hace 15 o más series de ese músculo. Cambios:
  - **Una variable cada vez:** el escalón es fijo en todo el bloque (también en la descarga) y sube uno en el
    siguiente bloque aprobado.
  - **Secundario canónico:** los empujes cuentan el tríceps y las tracciones el bíceps aunque la descripción los
    nombre en tercer lugar (17 ejercicios).
  - **Sobrecarga planificada:** la primera semana de progreso es la referencia del bloque. Cada semana de progreso
    siguiente suma un 10 % de series por músculo (mínimo 1) sin pasar del máximo de su rango, repartido entre todos
    los músculos, con hasta un 10 % más de tiempo de sesión. Solo cambian series, nunca ejercicios. Si un músculo
    grande no cabe porque bíceps o tríceps ya están en su techo, el brazo cede una serie de su trabajo directo. La
    semana se llama «Sobrecarga» («Un paso más» para el cliente). Si no hay margen (todo en su máximo o sin tiempo),
    se queda como «Progreso» y progresa por carga.
  - **Panel de volumen:** cada semana muestra su plan (marca vertical y «plan N» por músculo) y si se aparta.
    - En una propuesta sin aprobar, «Equilibrar la semana N» la devuelve a su plan.
    - En una propuesta aprobada, «Equilibrar la semana N publicada» ajusta las sesiones ya publicadas de hoy en
      adelante (las pasadas no se tocan), con confirmación y la lista de cambios, y el cliente lo ve al abrir la app.
      Sirve también para programas publicados antes de esta versión.
- **Primera vista del programa para el cliente**, más corta y en lenguaje claro (en el móvil, de ~14 900 px a
  ~9 500 px de alto con la bienvenida incluida):
  - **Portada del día:** qué toca («Cuerpo completo»), cuánto dura, cuántos ejercicios y en qué semana del bloque va,
    con «Empezar» y «Ver la sesión».
  - **Bienvenida** la primera vez que hay sesiones publicadas: cómo funciona en 4 pasos (desaparece con «Entendido»).
  - **Tu programa:**
    - la semana de lunes a domingo (días con sesión, hechos y hoy) y «llevas 1 de 3 sesiones»;
    - el bloque como un camino («Semana 5 de 6 · Un paso más») con lo que significa esa semana;
    - el mensaje del coach destacado;
    - objetivo, días y minutos en pastillas;
    - próximas sesiones y guía de nutrición plegadas.
  - **La sesión de hoy** se muestra como un mapa: secciones plegadas con su número de ejercicios y «Cómo leer tu
    sesión» plegado.
  - **Orden:** hoy → bienvenida → programa → sesión → motivación.

## Mapa del viaje: etapa «Volver después de un parón» (v107)
- **Nueva etapa para quien vuelve tras un tiempo sin entrenar.** En las semanas 1-4 sustituye a «Arranque» y a «Se
  pasa la novedad»:
  - *Lo que puedes sentir:* ganas de recuperar enseguida el nivel de antes, frustración porque hoy cuesta lo que
    antes era fácil, tentación de dejarlo.
  - *Por qué pasa:* el cuerpo recuerda (quien ya entrenó recupera fuerza y forma más rápido), pero tendones y
    articulaciones se readaptan más despacio que las ganas.
  - *Qué hacer:* no compararse con quien era, sino con la semana pasada; hacer menos de lo que cree que puede y
    cumplir las sesiones aunque sean cortas.
- **Cuándo se activa:** automática si el cuestionario indica experiencia de fuerza de más de 6 meses y 6 meses o más
  sin entrenar (`journey.js · isReturning`). En la pestaña «Motivación» hay una casilla para activarla o quitarla a mano
  (`coachProfile.returning`), por ejemplo para quien viene del deporte y no de la fuerza.
- Como el resto de etapas, sus textos se editan por cliente o para todos. Las situaciones (sesiones perdidas, día bajo)
  y la fase del bloque (descarga, pruebas) siguen teniendo prioridad.

## Aviso de privacidad: aceptación de la versión vigente (v106)
- **Versión del aviso en un solo sitio** (`js/privacy.js · PRIVACY_VERSION`, ahora 12 dic 2026). El cuestionario la
  guarda al completarse (antes estaba escrita a mano como la del 3 de diciembre).
- **App del cliente.** A quien ya aceptó una versión anterior o ya completó el cuestionario le aparece al entrar
  «Actualizamos el aviso de privacidad», con lo que cambia en cuatro puntos, el enlace al aviso completo y dos
  botones:
  - «Acepto» guarda `privacyVersion` y `privacyAcceptedAt` en su expediente (sin cambios en las reglas).
  - «Ahora no» lo aplaza hasta la siguiente visita, y se vuelve a pedir hasta que acepte.
- **Panel del coach.** La etiqueta «privacidad» en la vista general marca a quien no ha aceptado la versión vigente. El
  expediente indica «aviso de privacidad vigente aceptado el …» o «pendiente de aceptar».
- **Aviso de privacidad.** Explica que se guarda la versión aceptada y la fecha, y que se pedirá aceptar de nuevo si
  cambia algo importante.
- Para publicar un cambio futuro: actualiza `privacidad.html`, sube `PRIVACY_VERSION` y resume los cambios en
  `PRIVACY_CHANGES`.

## Senior Fitness Test completo, consulta agendable y WhatsApp de contacto (v105)
- **Senior Fitness Test (Rikli y Jones) completo** en la batería «Adulto mayor». Cada prueba trae su protocolo,
  precauciones y rango normal por edad (60-94) y sexo, convertido al sistema métrico.
  - **Flexiones de codo en 30 s (Arm Curl):** con 2,27 kg (mujeres) o 3,63 kg (hombres). Menos de 11 = zona de riesgo.
  - **Alcance sentado en la silla (Chair Sit-and-Reach):** centímetros con signo; con osteoporosis, sin flexionar la
    columna.
  - **8-Foot Up-and-Go (2,44 m):** sustituye al TUG de 3 m en esta batería. Más de 9 s = riesgo de perder movilidad.
  - **Caminata de 6 minutos** (recorrido de 45,7 m): alternativa a la marcha de 2 min, siempre al final. Menos de
    320 m = zona de riesgo.
  - Batería: silla 30 s, flexiones de codo, marcha 2 min o caminata 6 min, alcance en silla, alcance detrás de la
    espalda, 8-Foot Up-and-Go, equilibrio a una pierna y levantarse del suelo (ordenada: movilidad → fuerza → cardio).
  - **Efecto en el plan:** brazos bajos bajan el escalón de empuje y tracción; flexibilidad baja añade movilidad de
    piernas y estiramiento de isquios; agilidad baja da más trabajo de equilibrio; resistencia baja suma cardio.
- **Agendar una consulta:** en Perfil → Mi cuenta, el cliente abre la agenda del coach (Google Calendar, citas). Se
  configura en `js/config.js · booking`.
- **WhatsApp del coach** configurado: «Quiero empezar» en la portada abre el chat con un mensaje listo.

## Portada e información general: de app de ejercicios a coaching integral (v104)
La portada contaba sobre todo la app de guía con cámara. Ahora presenta el servicio completo, con cifras reales del
producto y sin testimonios ni datos inventados.
- **Portada:**
  - **Hero:** «Entrena con método. Avanza acompañado.» Valoración, plan y seguimiento semanal, más hábitos, nutrición y
    motivación. «Quiero empezar» es la acción principal y «Probar una rutina gratis», la secundaria; «¿Ya eres
    cliente? Entra a tu cuenta» queda debajo.
  - **El método:** seis pilares (valoración, plan a tu medida, técnica guiada, seguimiento real, mentalidad y
    motivación, hábitos y nutrición).
  - **Cómo funciona:** cuatro pasos (conversación, valoración, tu plan, entrena y seguimos). Se añade el bucle de
    seguimiento.
  - **Lo que tienes en tu app:** seis vistas de ejemplo de la app de cliente (sesión, check-in, etapa del proceso, mi
    porqué, hábitos, día difícil), marcadas como ilustrativas.
  - **Para quién es:** desde cero, perder grasa, fuerza y músculo, rendimiento deportivo (21 deportes en 7 familias),
    salud y condiciones especiales, etapas de la vida.
  - **Privacidad** resumida y **8 preguntas frecuentes**, revisadas y sincronizadas con los datos estructurados. Se
    corrige la que decía que solo funciona en ordenador con webcam.
  - CTA final («Tu próximo paso: una conversación») y pie con enlaces.
- **Contacto configurable** (`js/config.js · contact`): «Quiero empezar» abre WhatsApp o el correo del coach con un
  mensaje listo. Sin configurar, lleva a la sección final con la indicación de escribir por el medio habitual.
- **SEO y redes:** título, descripción, palabras clave, Open Graph, Twitter y JSON-LD orientados al coaching integral.
  Se quitan términos técnicos («MediaPipe», «IA fitness»). Descripción del manifiesto actualizada y `/privacidad`
  añadida al sitemap.
- **Aviso de privacidad (12 dic 2026):** incluye el resumen de cada sesión guiada, el check-in semanal, los planes
  «si… entonces», el porqué y la presión de pie, y explica que con esos datos se calcula la adherencia.
- README y guía de lanzamiento al día.

## Valoración: mejoras de seguridad del módulo «Salud deportiva» (v103)
Puntos 1-7 de `research/ref_valoracion_ipt.md`.
1. **Orden de la batería** (`assess.js · TEST_STAGE`). Primero movimiento, equilibrio y movilidad; después fuerza y
   resistencia; al final lo cardiorrespiratorio, para que la fatiga no dé falsos positivos en las compensaciones.
   Antes, en «Salud», la sentadilla con brazos arriba iba después de flexiones, plancha y sentadilla en pared.
2. **Compensaciones → plan** (`cascade.js · COMP_EFFECTS`), con las tablas del Overhead Squat Test y del Single Leg
   Squat Test.
   - Cada compensación marcada activa lo débil en el calentamiento (va delante de lo genérico) y estira lo tenso al
     principio de la vuelta a la calma (`engine.str`, nuevo parámetro `prefer` de `flexBlock`).
   - La sentadilla con brazos arriba suma rodillas hacia fuera, puntas que se abren, pies que se aplanan y lumbar
     arqueada.
   - La sentadilla a una pierna tiene ahora compensaciones: rodilla hacia dentro, rotación del tronco y pelvis que
     sube o cae.
   - El panel muestra el porqué. Por ejemplo: «Rodillas hacia dentro: glúteo medio y mayor débiles; aductores y TFL
     tensos».
3. **«Sin valoración, sin plan»:** aviso alto al publicar el primer bloque o una sesión suelta sin valoración, y aviso
   si la valoración no tiene PAR-Q.
4. **Población especial con objetivo estético:** aviso de que se programa por la mejora de su salud. Embarazo con
   pérdida de grasa o estética: aviso alto.
5. **EPOC o enfermedad respiratoria crónica:** nueva población (más reserva, pausas largas, sin intervalos intensos,
   cardio continuo), opción en el cuestionario y precauciones en las pruebas.
6. **IMC desde los 65 años:** bandas por edad y sexo de la batería ECFA en lugar de los cortes de la OMS, y aviso de
   IMC bajo según GLIM (< 20 antes de los 70; < 22 desde los 70).
7. **Presión de pie (1-3 min):** detecta hipotensión ortostática (caída ≥ 20/10 mmHg). Lo muestra en la valoración,
   en la cascada y en las precauciones de «Levantarse del suelo» y «Levantarse y caminar».

## Día difícil (versión corta) y planes «si… entonces» (v102)
- **Versión corta de la sesión (`js/hardday.js`, puro, con pruebas).** Con una sesión del coach hoy, el cliente ve
  el botón «Día difícil: versión corta» junto a «Empezar».
  - Convierte la sesión en ~15-25 min: dos ejercicios de calentamiento, los primeros ejercicios principales con 2
    series (3 y, si no llega a ~15 min, hasta 5) y dos estiramientos. En la clase funcional se quita el bloque técnico
    y el WOD dura la mitad.
  - La vista previa lo explica («~17 min en lugar de ~61. Hoy vale con esto y cuenta como sesión hecha») y muestra
    su primer plan «si… entonces». «Volver a la sesión completa» la deshace.
  - Cuenta como sesión hecha («nunca falles dos veces»). En la adherencia la completitud se mide sobre la versión
    corta, y el panel la marca como «versión corta» en el detalle por día y en el recuento.
  - Accesos directos desde la tarjeta «Volver al plan» o «Día bajo» y desde el recordatorio de Hábitos al marcar
    ánimo o energía bajos.
- **Planes «si… entonces»** (intenciones de implementación), en `clients_dossier/{id}.ifThen` (hasta 3, con autor):
  - El cliente los escribe en «Mi porqué», con ideas a partir de su cuestionario (barreras, responsabilidades,
    reacción ante un fallo, estrés, sueño, lugar de entrenamiento).
  - El coach los ve en la pestaña «Motivación» («escrito por el cliente» o «propuesto por ti»), puede proponer
    otros y decide si el cliente tiene la versión corta (`coachProfile.allowShort`).
- Sin cambios en las reglas de Firestore.

## Check-in semanal, curva de motivación y alertas con mensaje sugerido (v101)
- **Check-in semanal (`js/checkin.js`, puro, con pruebas).** En 30 segundos, en el inicio del cliente:
  motivación, confianza en cumplir el plan y satisfacción con el progreso (1-10), «¿Qué te costó esta semana?» y
  «¿Qué salió bien?».
  - Aparece desde el jueves si el programa ya empezó. De lunes a miércoles pregunta por la semana pasada si quedó
    sin hacer.
  - Se guarda en el expediente (`clients_dossier/{id}.checkins`, por lunes de la semana). Sin cambios en las
    reglas: el cliente ya escribe su expediente salvo `coachProfile`.
- **Curva de motivación.** Tres líneas (paleta categórica validada para daltonismo, con nombre y valor en la
  leyenda), bandas grises en las semanas de descarga o de pruebas y, al pasar el cursor o tocar una semana, sus
  valores y la adherencia de esa semana.
  - El cliente la ve en «Mi motivación» con una lectura propia: «Tu motivación bajó esta semana. En la semana 3
    también bajó (4) y después subió a 6: es parte del proceso».
  - El coach la ve en la pestaña «Motivación», con la tabla de todas las semanas (valores, adherencia, qué le costó
    y qué salió bien).
- **Alertas con mensaje sugerido** (pestaña «Motivación»):
  - Se activan con una caída de 3 puntos o motivación ≤ 4, confianza ≤ 4, satisfacción ≤ 4, dos semanas sin
    check-in, adherencia baja o dos sesiones seguidas sin hacer, y ánimo o energía ≤ 2.
  - El panel propone un mensaje según cómo quiere el cliente que le acompañes (cercano, directo, con datos, con
    retos, con refuerzo positivo, explicándole el porqué) y cómo reacciona ante un fallo. Incluye lo que le costó y
    la explicación de su etapa del mapa del viaje. Lo editas y lo envías como feedback; nunca se envía solo.
  - Con una buena semana propone un mensaje de reconocimiento.
- **Vista general:** la etiqueta «motivación» marca a los clientes con alertas del check-in.
- Los hábitos del cliente se cargan 13 semanas en el panel (antes 30 días) para la adherencia de cada semana de la
  curva.
- Mapa del viaje: el «por qué pasa» de «Se pasa la novedad» se reformula para no presentar el abandono como lo
  esperable.

## Motivación: «Mi porqué» y mapa del viaje (v100)
Primera pieza del acompañamiento mental: el cliente sabe de antemano lo que puede sentir y recuerda por qué empezó.
- **Mapa del viaje (`js/journey.js`, puro, con pruebas).** En su inicio, el cliente ve cada semana «Lo que puedes
  sentir», «Por qué pasa» y «Qué hacer», según:
  - **Momento del proceso** (semanas desde el inicio del programa): arranque (1-2), se pasa la novedad (3-6), el
    hábito se asienta (7-12), la meseta (meses 3-6) y estilo de vida (desde el sexto mes).
  - **Fase del bloque:** semana de descarga, semana de pruebas y puesta a punto.
  - **Situación:** «Volver al plan» (dos sesiones seguidas sin hacer u 8 días sin entrenar, según la adherencia) y
    «Día bajo» (ánimo o energía ≤ 2 hoy o ayer).
  - Prioridad: situación > fase > momento. Los textos por defecto son un punto de partida.
- **«Mi porqué».** Tarjeta en el inicio del cliente con su frase, su inspiración, su meta, cómo sabrá que lo logró y
  lo que depende de él esta semana («Llevas 2 de 3 sesiones»). Parte de sus palabras del cuestionario. En los días
  difíciles se destaca, y al marcar ánimo o energía ≤ 2 en Hábitos aparece un recordatorio con su porqué.
- **Panel del coach, nueva pestaña «Motivación»** (en «3 · Seguir»):
  - Sus respuestas de mentalidad y objetivos a la vista, y los campos para pulir su porqué, su meta de resultado y
    su meta de proceso (`coachProfile.why`).
  - El mapa del viaje: qué ve el cliente ahora y los diez textos editables (`coachProfile.journey`, solo lo que
    cambia). «Usar en todos mis clientes» los aplica a todos y los guarda como tu biblioteca
    (`users/{coach}.journeyLib`).
- Sin cambios en las reglas de Firestore: el coach ya escribe `coachProfile` y su propio documento de usuario.

## Adherencia al entrenamiento, separada de los hábitos (v99)
Corrige un sesgo de medición: el «Cumplimiento 7 días» del panel era la media de todos los hábitos y solo
promediaba los días registrados. Un cliente que registraba 2 días de 7 y cumplía salía con 100 %, y una sesión
programada que no hacía un día sin registro no contaba como fallo.
- **Nuevo módulo `js/adherence.js`** (puro, con pruebas). Adherencia = grado en que lo que hace el cliente coincide
  con lo acordado (OMS 2003, aplicada al ejercicio), con cuatro caras:
  - **Asistencia:** sesiones hechas ÷ programadas. Un día programado sin registro cuenta como no hecho. Una sesión
    movida a otro día de la misma semana cuenta como hecha. La de hoy cuenta cuando la termina.
  - **Completitud:** series hechas ÷ prescritas en las sesiones guiadas del coach. Lo que salta el reloj de un
    bloque por intervalos (AMRAP, EMOM) cuenta como hecho.
  - **Intensidad:** esfuerzo de la sesión (1-5) frente a lo esperado en su fase (en descarga, más llevadero). Avisa
    si se le queda corta (puede subir carga) o si va por encima de lo previsto.
  - **Persistencia:** semanas seguidas con al menos una sesión y días desde la última.
  - **Índice** = asistencia × completitud. Semáforo: verde ≥ 80 %, ámbar 50-79 %, rojo < 50 %.
- **App del cliente:** al terminar (o abandonar) una sesión guiada guarda en el registro del día las series hechas
  frente a las prescritas y el esfuerzo que marca. Se escribe con *merge* en `habits/{día}`, que el coach ya lee:
  no cambian las reglas de Firestore. El primer set del día marca el entrenamiento aunque no abra Hábitos. En
  Hábitos ve «Esta semana: 3 de 4 sesiones».
- **Vista general del coach:** columnas «Adherencia 14 días» (semáforo, sesiones y series) y «Hábitos 7 días» (con
  cuántos días registró). «Revisar» también salta con adherencia < 50 %, dos sesiones seguidas sin hacer o
  sesiones más duras de lo previsto.
- **Ficha del cliente (Hábitos):** sección «Adherencia al entrenamiento» (14 o 28 días) con las cuatro caras, las
  alertas y el detalle por día (hecha, no hecha, movida, series y esfuerzo).
- **Propuesta (motor en cascada):** la capa de adherencia muestra la «Adherencia real (4 semanas)» y, por debajo
  del 50 %, avisa antes de progresar.
- Demo: Laura sale con hábitos 96 % pero adherencia 45 % (3 de 6 sesiones); Marta, 0 %; Carlos, 97 %.

## Formato de sesión «clase funcional / cross training» (v98)
Nueva opción en Metodología (propuesta, sesión suelta y plan por JSON). Cada sesión es de cuerpo completo:
- **Calentamiento** (10 min en sesiones de 60): movilidad articular, activación de estabilizadores y activación
  neuromuscular (dinámicos cortos; sin saltos para principiantes, mayores de 60 o poblaciones de bajo impacto).
- **Bloque técnico** (10 min): aprendizaje de un patrón en EMOM con carga ligera-moderada (RIR 4-5). Rota por día:
  bisagra → sentadilla → empuje → tracción. Del más sencillo al más técnico según el nivel (p. ej. bisagra:
  peso muerto rumano → swing → cargada colgante).
- **WOD** (20 min; 12-30 según la duración): una estación de sentadilla, bisagra, empuje y tracción (otra variante
  que la de la técnica) y un ejercicio metabólico (remo o bici si los hay). AMRAP por defecto; también por tiempo
  o EMOM. Con cardiopatía o cirrosis, siempre EMOM.
- **Core** (5-8 min) por funciones y **vuelta a la calma** (5 min) con estiramientos de lo trabajado. Sin cardio
  final aparte.
- **Progresión semanal:** el WOD se repite en las semanas de progreso para medir la mejora (más vueltas o menos
  tiempo). La semana base lo acorta al 80 % y la descarga al 60 %; la técnica se mantiene para consolidar el patrón.
- **Panel:** cabeceras con formato y minutos («Bloque técnico · EMOM 10 min», «WOD · AMRAP 20 min»). El panel de
  volumen explica que el trabajo se mide por el WOD y no por series. La ficha técnica describe el formato.
- **App del cliente:** bloque técnico y WOD con sus instrucciones. La sesión guiada ejecuta la técnica minuto a
  minuto y el WOD con su reloj. En el WOD se muestran solo las repeticiones (sin «1 ×»).
- Caso del trabajo modular (Gabriela, 60 min): calentamiento ~10 min, técnica 10, WOD 20, core ~5,5, calma
  ~4,5. Total ~51 min, con empuje, tracción, sentadilla, bisagra y metabólico.

## Pantallas, cuestionario compartido, semana de sobrecarga y WOD sin repeticiones (v97)
- **Responsive** (auditado de 320 a 1440 px y con letra grande):
  - Editor de sesiones del coach en el móvil: el nombre del ejercicio ocupa la fila entera; series, reps y descanso
    van debajo, cada uno con su etiqueta. Antes el nombre quedaba en una columna de ~70 px.
  - App del cliente: se corrigieron los desbordes horizontales en Inicio (tarjetas), Calendario (en el móvil la
    etiqueta de la sesión pasa a ser un punto de color), Hábitos (las escalas 1-5 bajan de línea si no caben) y las
    filas de ejercicios.
  - Panel: equipo con peso y pruebas de valoración sin desbordes.
- **Ficha del ejercicio:** el botón de cerrar queda fijo arriba a la derecha, por encima del vídeo, aunque se
  desplace el contenido. También se cierra con Esc.
- **Secciones plegables:**
  - En la sesión del cliente, cada sección (calentamiento, bloques, funcional, abdomen, cardio, flexibilidad) se
    pliega tocando su cabecera; plegada indica cuántos ejercicios tiene.
  - En el editor del coach, las secciones de cada sesión también se pliegan.
- **Cuestionario compartido coach ↔ cliente:**
  - Si el cliente cambia su cuestionario ya completo, el coach ve en su ficha qué cambió (antes → después), con la
    marca «cuestionario» en la lista y el aviso de si afecta al programa. Lo cierra con «Marcar como revisado».
  - Si el coach edita el cuestionario, el cliente ve en su app qué cambió y lo confirma con «Entendido».
  - Las respuestas múltiples en otro orden no cuentan como cambio.
- **Semana de sobrecarga (S3):** la serie extra de los dos primeros básicos solo se mantiene si ningún músculo pasa
  de su máximo semanal. En 300 casos, los músculos por encima del máximo bajaron de 643 a 67; los que quedan ya
  venían altos desde la semana de referencia.
- **Panel de volumen:** en la semana base, la descarga y la puesta a punto, lo que queda por debajo del rango se
  muestra como «Reducido a propósito», no como «Bajo».
- **WOD sin repetir la fuerza:** el bloque funcional ya no repite otra versión del ejercicio de fuerza del día
  (p. ej., peso muerto rumano con landmine en la fuerza y peso muerto rumano en el AMRAP). La variante semanal
  tampoco repite el del bloque funcional. En un WOD de 3, el tercero es de cuerpo completo antes que otra sentadilla.

## Equipo combinado: revisión de los 230 ejercicios (v96)
El catálogo no podía decir «necesita mancuernas **y** banco»: bastaba con una de las dos cosas. Además, varios
equipos daban capacidades que no tienen. En la muestra de 500 casos aleatorios de v95 había **3.872** ejercicios
prescritos sin el equipo completo (press de banca o con mancuernas sin banco, sentadilla trasera sin rack, dominadas
con solo una barra olímpica…). En v96, **0** en 1.500 casos.
- **Equipo combinado:** cada ejercicio lista alternativas y cada alternativa puede unir equipos con «+», que hacen
  falta a la vez (`usableWith`). Ej.: front squat = barra + rack, o mancuernas.
- **Cada equipo da solo lo suyo:**
  - La banca ya no da barra ni mancuernas.
  - El rack ya no da barra.
  - La barra olímpica ya no da mancuernas.
  - La barra de dominadas ya no cuenta como barra olímpica.
  - La barra hexagonal es un equipo propio.
- **Revisados (39):**
  - Con banco: press de banca (barra o mancuernas), cerrado, inclinado, declinado, JM, press francés, curl
    predicador, press y aperturas con mancuernas, pullover, press de hombros sentado, elevación lateral apoyada, remo
    con apoyo en el pecho, curl inclinado, curl araña, hip thrust con barra, patada de glúteo en polea y las versiones
    en multipower.
  - Con rack: sentadilla trasera, front squat, overhead squat, buenos días, press militar (rack + banco) y remo
    invertido (o multipower).
  - Barra de dominadas: dominadas y elevación de rodillas (o paralelas).
  - Barra hexagonal: peso muerto, remo y encogimientos hexagonales.
  - Prensa: prensa a una pierna.
- **Ajuste de volumen:**
  - La única flexión de rodilla del día (curl femoral o nórdico) ya no se cambia por gemelos.
  - Si a los gemelos les falta volumen y la sesión ya tiene gemelo de pie, se añade gemelo sentado (sóleo).
- Pruebas nuevas en `tests/equipment.test.mjs`. `data/exercises.json` se regeneró con el equipo nuevo.
- **Para el coach:** si un cliente marcó «Barra olímpica» o «Mancuernas» pero no «Banca» o «Rack», su plan ya no
  incluye los ejercicios que los necesitan. Conviene revisar el equipo de los perfiles existentes.

## Prueba con 10 casos simulados y 1500 aleatorios: seguridad, equipo, tiempo y estructura (v95)
Diez clientes con variables mezcladas (objetivos, poblaciones, lesiones, gustos y equipos) y tres muestras de 500
casos aleatorios. Ninguno falló al ejecutarse. Se corrigió lo siguiente:
- **Seguridad:**
  - El hollow (y la rueda abdominal) ya no salen en embarazo, posparto ni con dolor lumbar.
  - La flexión pica y la declinada ya no salen con cardiopatía (cabeza por debajo del corazón, como en hipertensión).
  - Con lesión de **hombro**: fuera el press de hombros sentado, los press militares, la sentadilla overhead y las
    elevaciones laterales y frontales.
  - Con lesión de **muñeca**: fuera el front squat, la sentadilla overhead, los olímpicos, el thruster, el press con
    impulso, el remo renegado, las planchas sobre las manos, el burpee y el gateo.
- **Equipo:** el TRX es un equipo propio («TRX / suspensión»). Antes bastaban unas bandas para que salieran
  «Sentadilla en TRX» y «Remo en TRX».
- **Dosis:** fuera de los bloques de fuerza máxima, ningún ejercicio baja de 6 repeticiones. Ya no salen «fondos
  4 × 3-8» o «press de banca 3-8» en estética o hipertrofia.
- **Principiantes:** sin saltos en el bloque funcional si hay alternativas.
- **Estructura:**
  - Como mucho 2 ejercicios del mismo patrón por sesión.
  - El bloque funcional no repite ejercicios de la fuerza.
  - La variante semanal no repite un ejercicio ya presente.
  - La serie extra de las semanas de progreso va solo a multiarticulares.
  - Si las lesiones o el equipo dejan un día de torso o de pierna con menos de 3 ejercicios, la semana pasa a cuerpo
    completo.
- **Tiempo:** si una sesión no cabe, primero se quitan series, luego un ejercicio de relleno y, por último, el bloque
  funcional. El cardio extra de las sesiones de 30 min baja de 7 a 5 minutos. Las sesiones de 30 min que se pasaban
  pasaron de 138 a 0 en la muestra principal; solo quedan casos con cardiopatía, hasta ~3 minutos por encima.
- **Ajuste de volumen:**
  - Nunca cambia un ejercicio de patrón (bisagra, zancada…) por un aislamiento.
  - No pone dos ejercicios del mismo músculo pequeño en una sesión.
  - Los monoarticulares (gemelos, curl femoral) no llevan más series que los básicos.
- **Objetivo de volumen:**
  - En salud y clínico, y cuando el tiempo no da para el ideal, bíceps, tríceps y gemelos quedan sin mínimo: primero
    los grupos grandes.
  - El músculo de una zona lesionada (hombro → deltoides; codo → brazos) tampoco se exige.
  - Casos sin ninguna incidencia en la muestra principal: de 172 a 247 de 500.
- **Pruebas permanentes:** `tests/simulated.test.mjs` (los 10 casos + 200 aleatorios); 99 pruebas en total.

## Casos del quiz con objetivo hipertrofia: selección y adaptación (v94)
- **Sin variantes repetidas en una sesión.** Hip thrust y hip thrust en multipower, o press de banca y press de banca
  en Smith, son el mismo ejercicio (`variantKey`). Ni el generador ni el ajuste de volumen los repiten.
- **En gimnasio, con carga antes que peso corporal.** El press de pecho en máquina pasa al primer escalón del empuje
  horizontal. Un principiante con máquinas ya no recibe flexión en pared, y una valoración baja de flexiones sigue
  bajando el escalón.
- **El aislamiento no lleva más series que los básicos de su sesión.** Si falta volumen de un músculo pequeño, se
  añade otro día en vez de cargar una sola sesión. El ajuste prefiere sumar series a los multiarticulares.
- **Adaptación sin recorte de volumen en hipertrofia.** Un principiante con objetivo de hipertrofia o estética sigue
  empezando por la adaptación (más reserva, técnica), pero con su volumen completo: 8-12 series por músculo grande en
  vez de 6-9. En salud el recorte se mantiene.

## Prueba con los casos del quiz: tres fallos corregidos (v93)
La prueba con los dos casos del Quiz 2 (Javier: 45 años, nunca ha entrenado, full body; Melissa: 19 años, 2 años
entrenando, pierna) mostró tres fallos:
- **La sesión suelta no aplicaba el objetivo por músculo.**
  - Ahora usa el mismo motor que la programación (`fitSession`): el objetivo semanal se reparte entre los días que
    trabajan cada músculo y se hace el mismo ajuste.
  - La sesión muestra su volumen por músculo y los cambios hechos.
- **El día de pierna podía quedarse sin flexión de rodilla** (isquios 1-1,5 series) y usaba el paseo del granjero como
  ejercicio de pierna.
  - Ahora lleva siempre curl femoral, o nórdico si no hay máquina (no para principiantes).
  - Las cargas de agarre solo entran como ejercicio del deporte.
- **Quedaba tiempo sin usar** porque el tope de series de la zona cortaba antes de tiempo (pierna: 15 series).
  - Ahora el tope de cada día sale del objetivo por músculo (`sessionCap`).
  - Si todo está en rango y sobra tiempo, el sistema sube los músculos hacia el centro de su rango, primero los grandes.
  - El aislamiento no pasa de 3 series en ese paso, y un músculo grande puede tomar una serie de uno pequeño que va
    sobrado.

## Volumen por músculo automático, metodología, sesiones de 75-90 min, editor de la propuesta y nutrición del módulo IPT (v92)
Mejoras que salieron de la práctica de examen (hipertrofia 4 × 75 min) y del módulo de Nutrición:
- **Volumen semanal por músculo, calculado por el sistema** (`js/volume.js`). No lo elige el coach: lo decide la
  programación.
  - Zona: mantenimiento 4-6 · base 6-10 · progreso 8-12 / 10-16 / 12-20 según nivel.
  - Modo: fuerza ×0,8 · rendimiento ×0,7 · salud 6-12 · clínico 4-8.
  - Bloque del macrociclo: adaptación, fuerza, transferencia y puesta a punto.
  - Deporte: los músculos de sus patrones prioritarios ×1,2. En deportistas, brazos y gemelos son opcionales.
  - Tamaño del músculo: bíceps y tríceps ×0,8, gemelos ×0,6.
  - Si el tiempo no da, el objetivo se ajusta a lo que cabe y se explica cuánto faltaría.
- **Cómo se cuenta:** cada serie suma 1 al músculo principal y ½ al secundario (Pelland 2024); la potencia no cuenta.
- **Ajuste automático de la propuesta:** quita o suma series, añade un ejercicio o cambia uno que sobra por uno que
  falta, sin pasarse del tiempo. La variante semanal de cada patrón conserva los mismos músculos.
- **Contador en la propuesta:** barra por músculo con su rango, estado y semana elegible. Avisa si un músculo pasa de
  ~10 series en una sesión y explica el objetivo y los ajustes hechos.
- **Metodología:** series rectas, superseries (A1-A2) o circuito de 3, en la propuesta, la sesión suelta y la
  importación JSON.
  - «Automática» elige la que deja más descanso sin perder volumen ni tiempo, y pasa a una más rápida si falta volumen.
  - La app del cliente organiza la sesión según la metodología («Superserie 1», «Ejercicio 1»…).
  - Si un ejercicio del bloque lleva menos series, se salta en las vueltas que sobran (antes se hacía en todas).
- **Sesiones de 75 y 90 minutos:** en el programa, el cuestionario, la sesión suelta y la app del cliente.
- **Editor de la propuesta:** «⇄ Cambiar», «Quitar» y «+ Añadir ejercicio», en la sesión o en ese día de todas las
  semanas.
  - Las opciones van por mismo patrón y mismo músculo, y primero las de los músculos a los que les falta volumen.
  - El contador y la duración se recalculan al momento.
- **Nutrición alineada con el módulo IPT** (resumen y diferencias en `research/ref_nutricion_ipt.md`):
  - Volumen a +1 % del peso al mes.
  - Definición a −0,5 % y −1 % por semana.
  - Minicut de −750 kcal (2-3 semanas).
  - Proteína por fase de 2,0 a 3,0 g/kg; vegana +0,2.
  - Grasas a 1 g/kg con mantenimiento o superávit.
  - Agua: 40 ml/kg + 500 ml 2 h antes + 200 ml cada 15 min.
  - Efecto térmico de los alimentos y ritmo semanal.
  - Estrategia: flexible 80/20, comida real, ayuno 16/8 con 3 comidas, o cetogénica (menos de 50 g de carbohidratos;
    el cliente ve una guía cetogénica en lugar del menú).
  - Refeed semanal y creatina (carga o mantenimiento), con avisos por población.
- **Corregido:** la tarjeta «Lo que decide el sistema» no se recalculaba al editar el programa (v89).
- Muestra del examen actualizada en `research/muestra_examen_ipt.md`: las dos formas de contar, la metodología y la
  variante con más brazos.

## CrossFit: olímpicos con vídeo, pruebas de referencia y familia «Fitness mixto» (v91)
Mejoras que salen del módulo Crossfitness (IPT 2026, resumen en `research/ref_crossfitness_ipt.md`):
- **9 ejercicios nuevos con vídeo 3D y contador:** encogimiento con salto, tirón alto, cargada de potencia colgante y
  desde el suelo, envión de empuje, sentadilla overhead, arrancada de potencia colgante, hollow y salto al cajón
  (catálogo: 230 ejercicios, todos con vídeo). Los olímpicos con barra son **técnicos**: solo entran con nivel
  avanzado y como mucho 2 por sesión; el resto de niveles recibe la alternativa con mancuerna o salto (thruster,
  arrancada con mancuerna, swing). Nuevo equipo: cajón pliométrico (en el equipo de gimnasio completo).
- **Familia «Fitness mixto»** (7.ª familia) con CrossFit y HYROX: ejercicios firma, potencia, prevención de hombro,
  zona lumbar y rodilla, y MetCon 40/20 (HYROX: estaciones 60/30). El cuestionario los reconoce («box de crossfit»,
  «WOD», «HYROX») sin confundirlos con boxeo. Otras familias suman la cargada colgante o el salto al cajón a su
  potencia (solo avanzados con barra o cajón).
- **Alertas de la cascada:** CrossFit/HYROX con 7 h o más por semana (o 6 sesiones) → aviso alto (los lesionados
  entrenaban 7,3 h y 6,4 sesiones frente a 4,9 h y 4,7); principiante → aviso de mayor riesgo (Larsen 2020).
- **Pruebas nuevas:** bird dog (estabilidad lumbopélvica, con compensaciones de escápula, tórax, zona lumbar, pelvis
  y glúteo) en las baterías de salud y rendimiento; si sale bajo, el plan suma core y activa con dead bug y bird dog.
  Nueva batería **Funcional / CrossFit** con «Cindy» modificado (AMRAP 20 min de remos invertidos, flexiones y
  sentadillas) y «Fran» modificado (21-15-9 de thruster ligero y remo, por tiempo). Los WOD no tienen baremo: se
  comparan con la marca anterior del cliente (con la misma variante) y se saltan con cardiopatía, embarazo, adulto
  mayor o PAR-Q positivo. Se sugiere sola cuando el deporte es CrossFit o HYROX.

Además:
- **Importar una sesión exacta (JSON)** tiene su propio título, fecha y «Repetir cada semana × N» (antes usaba
  siempre la fecha de hoy y no se podía repetir). Admite `tempo` (cadencia, p. ej. 3-0-1-0), que el cliente ve como
  «Cadencia 3-0-1-0». La cabecera de una sesión importada ya no muestra «~null min»: estima la duración.
- **Corregido:** la etiqueta «día pesado/dinámico» aparecía fuera de los bloques de fuerza; la tarjeta «Lo que
  decide el sistema» no se recalculaba al cambiar objetivo, nivel o deporte (solo al guardar).
- Muestra de la práctica de examen (hipertrofia 4 días) con su JSON por día: `research/muestra_examen_ipt.md`.

## Hábitos: tocar un valor registrado ya no lo borra (v90)
Antes, tocar un valor ya registrado (sueño, movilidad, minutos del deporte, la nota de comida o una escala de
bienestar) lo borraba, para deshacer errores con un toque; el riesgo era borrar sin querer. Ahora tocarlo no cambia
nada, y cada fila con registro muestra un botón «Borrar» aparte (también agua, esfuerzo del deporte y bienestar).
«Marcar como hecho» del entrenamiento sigue funcionando como casilla (se marca y se desmarca).

## Motor en cascada: plan personalizado con todas las variables del cliente (v89)
Antes el cuestionario guardaba unas 70 respuestas y la valoración varias pruebas, pero el plan usaba unas 13
variables: los resultados de la valoración no influían y el deporte era un texto que el motor no leía. Ahora el plan
lo decide un **motor en cascada** (`js/cascade.js`, sin IA: determinista y explicable) con seis capas, cada una con
su porqué visible para el coach:
1. **Seguridad:** condiciones, poblaciones, lesiones, dolor, PAR-Q y autorización médica (si falta, avisa al aprobar).
2. **Propósito → modo:** rendimiento (deporte principal), fuerza, composición, salud o clínico. El modo decide la
   organización en el tiempo. Un deporte **secundario** no cambia el modo: añade prevención y evita la fuerza pesada
   en sus días.
3. **Logística:** con 3-4 sesiones de su deporte, 2 de fuerza (1-2 en temporada), en días distintos a los del deporte.
   Si coinciden, la sesión lo avisa (separar ≥ 3 h).
4. **Punto de partida (la valoración alimenta el plan):** pruebas bajas bajan el escalón de su patrón (flexiones →
   empuje; sentadilla en pared o a una pierna → sentadilla y zancada), suman movilidad al calentamiento (sentadilla
   por encima de la cabeza, alcance de espalda, rodilla a la pared…) o un ejercicio de core (plancha); el 1RM da la
   carga de partida del ejercicio evaluado («Peso sugerido: ~70 kg»); una asimetría ≥ 15 % en saltos pone lo
   unilateral primero.
5. **Recuperación:** sueño, estrés, energía y agenda (del registro de hábitos de las últimas 2 semanas si lo hay) y la
   carga del deporte: con dos o más factores baja un escalón el volumen semanal.
6. **Adherencia:** gustos → formato del bloque funcional y del cardio; lo que no le gusta sale del bloque funcional y
   del cardio; con riesgo de abandono, primer bloque de adaptación con volumen base.

**Periodización (modelo híbrido aprobado):** bloques en el macrociclo, días alternos pesado/dinámico en la semana y
RIR. Deportistas: adaptación → fuerza (5 sem.) → transferencia (4 sem.); con fecha de competencia, cuenta atrás hasta
una puesta a punto de 1-2 semanas; en temporada, mantenimiento. En los bloques de fuerza máxima los básicos con carga
van a 3-6 repeticiones con **2-3 min de descanso** (excepción aprobada; principiantes nunca por debajo de 6 reps).
Cada bloque termina con una **semana de descarga y pruebas**.

**Deportes como datos:** 6 familias (agarre, golpeo, raqueta, equipo, resistencia, rotación) y 19 deportes en
`js/sports.js`, cada uno con sus cualidades, patrones, ejercicios firma, potencia, prevención, movilidad e intervalos
con su relación esfuerzo-pausa (p. ej. BJJ 50/10). Un deporte nuevo es una entrada de datos, no una pantalla.

**Simplificación:**
- Panel del coach en tres pasos: **Valorar** (cuestionario, pruebas, saltos) → **Programar** (programa, propuesta,
  nutrición) → **Seguir** (hábitos y feedback).
- El coach revisa en vez de configurar: tarjeta «Lo que decide el sistema» y ajustes manuales plegados (zona,
  formato y cardio en «automático» por defecto).
- **Cuestionario adaptativo:** las preguntas del deporte (cuál, papel, sesiones, días, temporada, fecha) y la fecha del
  evento solo aparecen cuando aplican.
- La propuesta muestra el macrociclo y sugiere el bloque que toca; la ficha técnica añade las decisiones del sistema
  y la evidencia de la periodización y del deporte.

**Carga del deporte (Hábitos):** si tiene deporte, el cliente registra minutos y esfuerzo con un toque (fila nueva);
el coach ve la carga semanal (minutos × esfuerzo) y un aviso cuando hay un pico (≥ 1,5 veces su media).

**Corrección:** desde la v86 las sesiones publicadas por el coach perdían el formato del bloque funcional (Tabata,
AMRAP…), que se convertía en cardio final, y la categoría de cada ejercicio (`js/prescribed.js`). Ya no; hay una
prueba que lo vigila. Pruebas: 76 (13 nuevas del motor).

## Hábitos: registrar primero, avatar protagonista y gráficos plegados (v88)
Antes, en el móvil había que bajar 2,5 pantallas (la tarjeta del avatar medía 1.682 px) para empezar a
registrar, y la misma información aparecía dos veces (misiones del avatar y filas de registro; dos juegos de
barras). Ahora:
- **El avatar es una tarjeta compacta arriba** (346 px): nivel, XP, sueño/comida/agua, y tres cifras: XP de hoy,
  misión semanal con sus 7 días e índice compuesto. Reacciona en vivo a cada registro. El detalle (índice,
  semana, mes, logros y «¿Cómo funciona?») va plegado en «Ver progreso».
- **El registro queda justo debajo**, con las tres misiones primero (sueño, agua, comida) y su XP en la fila
  («+25 XP» → «✓ +25 XP»). La lista «Misiones de hoy» del avatar desaparece porque repetía estas filas.
- **Menos toques y sin teclado:** sueño y movilidad proponen el último valor registrado (o la meta): un toque lo
  confirma y − / + lo ajusta (antes había que escribir el número). Agua y comida siguen con un toque. Solo los
  pasos usan teclado. En el móvil los controles van debajo del nombre, a todo el ancho; textos más cortos.
- **Gráficos plegados con resumen** («Últimos 7 días: 73 % · 6 de 7 días registrados»); solo se dibujan al abrirlos.
- **Se pliegan solos si no se usan:** «Mis gráficos» y «Ver progreso» empiezan plegados; si el cliente los abre,
  siguen abiertos mientras los mire, y si pasa una semana sin abrirlos ni verlos en pantalla, se vuelven a plegar.
- «Ocultar el modo arcade» pasa al final de «Ver progreso» (con el modo oculto, también desaparece la XP de las filas).
- La página de Hábitos pasa de 3.947 px a 1.735 px en el móvil.

## Modo arcade: progreso semanal y mensual con efecto compuesto (v87)
Antes el avatar solo medía el día (misiones de hoy, racha y XP total). Ahora sigue también la semana y el mes,
con la idea del efecto compuesto: pequeñas acciones diarias, mantenidas, se multiplican; y los descuidos también.
- **Índice compuesto:** empieza en 100 el primer día con registro. Cada día se multiplica por 1 + 1 % × (2c − 1),
  con c = cumplimiento medio de sueño, comida y agua: día cumplido +1 %, día sin registro −1 %, a medias en
  proporción. El día de hoy no resta mientras no se registre nada. Se muestra con su evolución de los últimos
  30 días y la proyección a un año según el ritmo real del cliente (referencia: cumplirlo todo = ×37,8).
- **Esta semana y este mes:** calendario por días (sin registro, < 50 %, 50-79 %, en meta ≥ 80 %), crecimiento
  del índice, XP ganada y comparación con la semana y el mes anteriores.
- **Misiones:** semanal = 5 días en meta de lunes a domingo (+50 XP); del mes = 20 días en meta (+200 XP).
- **Multiplicador de constancia:** cada semana seguida con la misión cumplida hace que la XP de la semana
  siguiente valga ×1,1 más (×1,1 · ×1,21 · ×1,33…, máximo ×2); si una semana falla, vuelve a ×1.
- 4 logros nuevos: misión semanal, 4 semanas seguidas, misión del mes e índice +10 %.
- Se calcula todo a partir de los registros diarios que ya existían: no se guarda nada nuevo ni cambian las
  reglas de Firestore. Nuevas pruebas en `tests/arcade.test.mjs`.

## La fuerza es la prioridad de la sesión; descansos de 90-120 s (v86)
- **Descansos entre vueltas de los bloques de fuerza: siempre entre 1:30 y 2:00 min** (antes había 75 s y 150 s).
  Es el rango del ACSM para 6-12 repeticiones (Ratamess 2009) y por encima de 90 s no hay más ganancia de
  hipertrofia (metaanálisis de Singer 2024). Lo aplican igual la rutina guiada, el generador del panel y las
  sesiones que publica el coach (`clampRest`, 90-120 s).
- **El tiempo de la parte principal se calcula como se ejecuta:** circuitos de 3 ejercicios, 20 s entre
  estaciones y el descanso solo al final de cada vuelta. Antes se contaba un descanso tras cada serie y se
  sobrestimaba; ese tiempo ahora se usa para hacer más vueltas de fuerza.
- **Menos tiempo para lo secundario:** la caminata final por defecto pasa a 4/6/8 min (30/45/60 min; antes
  5/8/12) y en sesiones de 30-45 min que ya tienen bloque funcional no se añade.
- **Serie de aproximación:** el primer ejercicio de fuerza lleva «Antes: 1 serie ligera de aproximación»
  (calentamiento específico; Ribeiro 2021).
- **Resultado (media de 3.240 sesiones simuladas):** fuerza 55/56/54 % → **59/66/64 %** del tiempo en
  sesiones de 30/45/60 min; la sesión de 30 min ya no se pasa del tiempo elegido (116 % → 104 %).
- La ficha técnica explica el reparto por fases con sus fuentes. Una prueba automática exige descansos de 90-120
  s, que la fuerza sea ≥ 50 % de la sesión y que cada fase secundaria ocupe menos que ella.

## Bloque de flexibilidad más corto (v85)
- Cada estiramiento dura 20 s por lado, una vez (dentro de los 10-30 s que recomienda el ACSM). En mayores de 65
  se mantienen 30 s, el mínimo de los 30-60 s que el ACSM indica para ellos. Sin repeticiones dobles en las
  sesiones de 60 min. Se siguen estirando todos los grupos trabajados.
- El bloque pasa a 4-7 min (antes 5-12 min en las sesiones completas); ese tiempo vuelve a la parte principal.
- La ficha técnica lo explica y propone repetir el bloque en casa los días sin entrenamiento para acercarse a la
  dosis completa (60 s por grupo).

## Flexibilidad según la evidencia y tren superior con peso corporal (v84)

**Revisión de la evidencia sobre estirar al final de la sesión.** Estirar después de entrenar no reduce las
agujetas de forma relevante (revisión Cochrane, Herbert 2011), no previene lesiones (metaanálisis de Lauersen
2014; Behm 2016) y la vuelta a la calma no acelera la recuperación (Van Hooren y Peake 2018). Lo que sí está
demostrado es que el estiramiento regular aumenta el rango de movimiento (metaanálisis de Konrad y Behm 2024,
77 estudios), y el ACSM lo recomienda ≥ 2 días por semana para cada grupo músculo-tendinoso principal, con
estiramientos de 10-30 s (30-60 s en mayores) y unos 60 s por ejercicio. Por eso la sección se mantiene, pero:
- Se llama **Flexibilidad** (antes «Vuelta a la calma» / «Estiramientos») y explica su propósito real: ganar
  movilidad, no evitar agujetas.
- **Estira todos los grupos trabajados ese día.** Antes era una lista fija (isquios, cuádriceps, pecho…) aunque
  la sesión fuera de tren superior. Ahora se calculan los grupos de cada ejercicio de la sesión (principal,
  funcional y abdomen) y se eligen los mínimos estiramientos que los cubren, prefiriendo los que estiran varios
  grupos a la vez. Una prueba automática comprueba que no quede ningún grupo sin estirar en 72 combinaciones.
- **Dosis del ACSM:** 30 s por estiramiento y por lado (20 s en sesiones de 30 min; mayores de 65: 30-45 s);
  en sesiones de 60 min, 2 repeticiones (60 s) cuando el bloque es corto.
- **4 estiramientos nuevos** para poder cubrir todo: tríceps, hombro cruzado (hombro posterior), aductores
  (mariposa) y antebrazo. Los estiramientos de un solo lado se hacen ahora por lados.
- La ficha técnica del coach incluye la justificación con las seis fuentes y la recomendación de repetir el
  bloque en casa los días sin entrenamiento para alcanzar la dosis completa.

**Tren superior con peso corporal.** 6 ejercicios nuevos con vídeo 3D, contador y control de técnica:
flexión con rodillas apoyadas, flexión diamante, flexión declinada (pies en una silla), flexión arquero,
flexión en pica (empuje vertical) y remo invertido bajo una mesa (tracción). Entran en las escaleras de
progresión por nivel (de la flexión con rodillas a la arquero), con contraindicaciones (muñeca, codo, hombro,
cuello) y sin posiciones con la cabeza por debajo del corazón en hipertensión. Una sesión de tren superior de
60 min solo con peso corporal pasa de 35 a 54-57 min de trabajo. Cuando no hay más ejercicios del grupo, la
rutina puede usar una segunda variante del mismo patrón (la más cercana al nivel del cliente).

Vídeos generados con el motor (`build changed --publish --bench`): 11/11 correctos en 3 min; el contador
cuenta bien 5 de los 6 ejercicios nuevos en el banco de pruebas (la flexión arquero no es verificable con el
maniquí). Catálogo: 221 ejercicios, todos con vídeo 3D. 54 pruebas automáticas.

## Saltos en vivo, contador y técnica para todo el catálogo, motor de vídeo, seguridad (v83)

**Ficha técnica del programa (panel del coach → Propuesta).** Botón «Ficha técnica» con imprimir/PDF: para
qué está diseñado el plan (objetivo, nivel, equipo, gustos, condiciones), la lógica con que se eligió cada
ejercicio (multiarticular o de aislamiento, guiado o libre, sin impacto, unilateral, patrón y escalón), la
dosis, la progresión del bloque, el cardio semanal frente a la recomendación de su condición (p. ej. hígado
graso: ≥150 min/semana, EASL–EASD–EASO 2024) y frases para explicárselo al cliente, con fuentes.

**Prueba de salto en vivo (panel del coach → Saltos).** La medición con vídeo subido no era práctica: ahora se
mide en vivo con la cámara, como el contador de repeticiones. El cliente se queda 1 s quieto (la app traza el
suelo y usa su estatura como escala) y salta: cada salto se añade solo a los intentos con su calidad
(fiable / aceptable / dudosa). El tiempo de vuelo sale de la parábola de la gravedad ajustada a los pies, con
precisión menor que un fotograma. Validado con el detector real sobre saltos de altura conocida: 30,4-31,0 cm
para 30,7 cm reales; 19,5-20,6 para 19,6; 44,7-45,5 para 44,1. Mide CMJ, SJ, CMJ con brazos, CMJ a una pierna,
saltos con carga y la serie 10/5 (contacto entre saltos: 201 ms y RSI 0,98 frente a 200 ms y 0,98 reales).
El drop jump sigue por vídeo a cámara lenta (alternativa plegada) y la cámara se apaga al cambiar de pestaña.
Si la GPU del equipo va lenta, la app pasa sola a la CPU (con GPU por software se medían 7 fps y 38 cm).

**Contador de repeticiones en todos los ejercicios.** Los 25 ejercicios por repeticiones que solo admitían
conteo manual (encogimientos, poleas, máquinas de cadera y gemelo, muñeca, burpee, arrancada, renegado,
pullover, rueda, crunch en polea…) tienen ahora contador automático con medidas propias (altura de la mano,
separación de rodillas o manos, hombro-oreja, flexión del tobillo o de la muñeca, inclinación o giro del tronco).
El contador es más robusto: filtra los saltos del detector, no cuenta temblores, corrige la deformación de las
cámaras 16:9 o verticales, sigue el brazo que trabaja en los ejercicios a un brazo y, si la cámara está en ángulo
y el ángulo visible no llega al umbral pese a hacer el recorrido completo, se adapta a ese recorrido (las medias
repeticiones siguen sin contar). Probado con el detector real sobre los vídeos del maniquí, con la cámara donde
la app la pide: cuenta bien el 77 % (antes 38 %); a 45°, el 72 % (antes 41 %).

**Control de técnica nuevo** (aviso en pantalla y por voz, y en el informe de técnica): espalda redondeada en
sentadillas, bisagras y remos; talones que se despegan; bisagra hecha con las rodillas en el peso muerto rumano;
impulso del tronco en remos, curls y elevaciones; codos que se adelantan en el curl; elevaciones laterales por
encima del hombro; hombros encogidos; arqueo lumbar en el press de hombro; rango incompleto respecto a las
repeticiones anteriores. Cada regla solo se aplica donde la geometría es fiable (p. ej. el valgo de rodilla solo
de frente y con apoyo simétrico). Las falsas alarmas con técnica correcta bajaron del 31 % al 2 % de los
ejercicios. Los ejercicios a un brazo piden ahora la cámara del lado del brazo que trabaja.

**Motor de vídeo como aplicación backend (`backend/video-engine`).** CLI, API HTTP con cola de trabajos y panel
web, render en paralelo, generación incremental (solo lo que cambió, con `media/3d/manifest.json`), controles
de postura, bucle, formato y estilo antes de publicar, banco de pruebas del contador con el código real de la
app y Docker. Los 108 vídeos generados se regeneraron con él (108/108 correctos). Corregidos 6 vídeos cuyo bucle
daba un salto (encogimientos y talones en polea/prensa/máquina/multipower, flexión y extensión de muñeca),
iluminación y encuadre igualados a los originales en todos.

**Seguridad.** Cabeceras estándar en todas las rutas (CSP, HSTS, nosniff, X-Frame-Options, Referrer-Policy,
Permissions-Policy con cámara solo para la propia web, COOP), sin scripts en línea, reglas de Firestore más
estrictas en el alta y archivos internos fuera de la web. Ver `SECURITY.md` (incluye lo que debe activar el
propietario: restringir la API key, App Check, 2FA).

**Para desarrolladores.** `ARCHITECTURE.md` (mapa de páginas, módulos, datos y flujos), `SECURITY.md` y pruebas
automáticas sin dependencias: `node --test tests/*.test.mjs` (contador, técnica, salto en vivo, catálogo y
rutinas). Eliminado código muerto de prevención duplicado en la app del cliente.

## Guía de ejercicios IPT 2026 y previews 3D de gimnasio (v82)
- **57 ejercicios nuevos** de la guía que faltaban en la base (el catálogo pasa de 154 a 211):
  - Pecho: press inclinado con mancuernas, press inclinado y declinado en máquina, fondos en paralelas y en máquina.
  - Espalda: jalón con agarre neutro, prono en máquina, unilateral (máquina y de rodillas), remo alto unilateral, pullover en polea (de rodillas y unilateral), remo unilateral de rodillas, encogimientos en polea, remo Gironda prono, remo con barra prono, remo en multipower y remo invertido.
  - Tríceps: extensión unilateral en polea, Katana, unilateral con mancuerna, press francés con mancuernas y con barra Z, press JM.
  - Bíceps: curl con barra Z, inclinado, predicador (barra Z y unilateral) y Bayesian.
  - Hombro: press militar con barra, en máquina y en multipower; press landmine de rodillas; elevaciones laterales apoyado y sentado; pájaros en polea y en máquina.
  - Antebrazo: flexión y extensión de muñeca.
  - Pierna y glúteo: sentadilla hack, pendular y sissy; curl femoral sentado; hip thrust y búlgara en multipower; hiperextensión para glúteos; patada de glúteo y patada lateral en polea; abducción y aducción en máquina; elevación de talones en prensa, sentado y en multipower.
  - Abdomen y erectores: crunch en polea, elevación de rodillas, rueda abdominal e hiperextensiones.
- Cada ejercicio entra en la programación: grupo muscular, patrón y escalón de progresión, contraindicaciones por lesión, consignas y animación 2D de respaldo.
- **Repeticiones de la guía**: los ejercicios de la guía usan su rango (p. ej. básicos con barra 3-8, mancuernas 6-10, máquinas 8-15, laterales 12-20). Los principiantes no bajan de 8 repeticiones. Se dejaron con el rango anterior el cruce de poleas y la extensión de rodilla, que la guía pone a 3-8.
- **Equipo nuevo**: «Máquinas de gimnasio» (hombro, cadera, gemelo, hack, péndulo…), «Paralelas», «Banco de hiperextensiones» y «Rueda abdominal». Se añadieron al perfil «Gimnasio completo» del coach.
- **80 previews 3D nuevos** con la estética de los actuales (maniquí claro, equipo negro). Incluyen los 57 de la guía y los 21 ejercicios de máquina, polea y cardio que solo mostraban un emoji, entre ellos el pull-through de glúteo en polea. El maniquí suma barras, multipower, poleas, palancas de máquina, bancos y máquinas de cardio.
- **Previews corregidos**: «Aperturas con banda», cuya banda salía hacia un punto flotante, y «Cossack squats», donde el muñeco flotaba en la segunda mitad.
- **Control automático**: `node tools/check-previews.mjs --videos` comprueba que todo ejercicio (actual o futuro) tenga vídeo 3D o animación 2D válida y que los vídeos estén completos. `node render.js all --check` (visor 3D) detecta posturas que atraviesan el suelo.

## Caminata por defecto en el cardio final (v81)
- «Automático» (la opción por defecto) pone siempre cardio final suave: la máquina de cardio si el cliente tiene una y, si no, caminata. Vale para cualquier duración: 5 min en sesiones de 30, 8 en las de 45 y 12 en las de 60 (más con hígado graso, cardiopatía, etc.).
- Para que la sesión respete el tiempo elegido, si con el mínimo de ejercicios no cabe, se quita una serie empezando por el último ejercicio de fuerza (nunca por debajo de 2 series).
- El coach o el cliente pueden seguir eligiendo «Ninguno» u otra modalidad.

## Bloque funcional y cardio final, separados (v80)
- Corrección metodológica: Tabata, HIIT, AMRAP, EMOM, «Por tiempo» (For Time) y EDT son **formatos de entrenamiento funcional**, no la parte de cardio. Ahora forman el «Bloque funcional» (opcional) y usan solo ejercicios funcionales; las máquinas de cardio ya no entran en él.
- Nuevo «Cardio final» independiente: aeróbico continuo y suave (zona 2, «puedes hablar en frases») en caminata, bicicleta estática, elíptica o remo de aire, según el equipo. Una sesión puede llevar las dos cosas (p. ej. AMRAP y después 8 min de bici suave).
- Orden de la sesión: calentamiento → fuerza → bloque funcional → abdomen → cardio final → estiramientos (fuerza antes que resistencia, como recomiendan los metaanálisis de orden concurrente).
- App del cliente: dos filas de opciones («Bloque funcional» y «Cardio al final»), cada una con su explicación; el cardio se muestra en minutos.
- Panel del coach: selectores separados en el Programa y en Planes («Automático», «Ninguno», Caminata, Bicicleta, Elíptica, Remo). Gustos «HIIT/CrossFit/Funcional» proponen un formato; «Indoor cycling» propone bici en el cardio final.
- Condiciones con cardio obligatorio (hígado graso, cardiopatía…) siguen recibiendo cardio suave al final; si no hay máquina, caminata.
- Planes ya publicados: el cardio continuo antiguo pasa a «Cardio final» antes de los estiramientos y los bloques se reordenan; en semanas de descarga se quita el bloque funcional y se mantiene el cardio suave.
- Nuevo ejercicio «Caminata suave» (sin equipo) con animación.

## «Rutina guiada del día» más clara
- Texto de introducción en lenguaje sencillo y preguntas directas: «¿Cuánto tiempo tienes?» y «¿Cómo quieres terminar?».
- Debajo de las opciones se explica la elegida (qué es y cuánto dura); antes solo estaba en un texto emergente
  que en el móvil no se ve. «Sin WOD» pasa a «Cardio suave» (si hay máquina de cardio) o «Sin cardio».

## Progresiones por nivel y rotación del equipo
- **Escaleras de progresión** por patrón (5 escalones), p. ej. sentadilla: sin peso → goblet o landmine → sumo →
  Smith o prensa → libre con barra; también zancada, bisagra de cadera, empuje y tracción horizontal y vertical.
- El **nivel** fija el escalón de partida y el tope (principiante 1→2, intermedio 2→4, avanzado 4→5). En la
  programación mensual se sube un escalón cada 2 semanas (semanas 3-4) y la descarga vuelve al de partida.
- **Rotación del equipo**: dentro del escalón, cada día y cada semana alterna las variantes que permite el
  equipo del cliente (p. ej. goblet con mancuerna un día, sentadilla landmine otro). Con equipo se prefiere
  una variante con carga antes que una solo con peso corporal. Determinista: la propuesta no cambia al revisarla.
- La revisión de la propuesta muestra el escalón de cada semana y el patrón/escalón de cada ejercicio.
- **Corrección:** con solo landmine la rutina salía casi entera con peso corporal (los ejercicios de landmine no
  estaban en los patrones de selección). Ahora sale completa con landmine (intermedio/avanzado: 100 % en full body).
- 4 ejercicios nuevos con vídeo 3D: sentadilla sumo, peso muerto rumano con landmine, remo Meadows y press de pecho
  con landmine (133 ejercicios con vídeo 3D).

## Landmine (instrumento nuevo) con vídeos 3D
- Equipo nuevo «Landmine (barra anclada)» en el inventario del cliente y en el preset «Gimnasio completo».
- 6 ejercicios: press landmine a una mano, sentadilla landmine, remo en T, rotaciones «arcoíris»,
  thruster con landmine y zancada atrás con landmine. Entran en el generador por grupo y método
  (fuerza, funcional y WOD), con escalera de cargas según los discos del cliente (kg en el extremo).
- Exclusiones: rodilla (zancada y thruster), hombro (thruster), lumbar (rotación y remo en T);
  osteoporosis, embarazo y dolor lumbar sin rotaciones con carga.
- Vídeos 3D (mp4, webm y portada) con el mismo maniquí y estilo que los existentes; el generador
  `tools/visor-3d` dibuja ahora la barra anclada (base, barra, manga y discos). 129 ejercicios con vídeo 3D.
- Respaldo 2D por equivalencia si el vídeo no carga.

## Modo arcade en Hábitos (cliente)
- Avatar pixel-art que gana experiencia al registrar **sueño, alimentación e hidratación**: 10 XP por registrar
  cada uno y hasta 25 si cumple la meta, +20 por combo (las tres metas el mismo día) y +5 por día de racha (máx. +25).
- Sube de nivel y cambia de aspecto: Novato → Aprendiz (cinta, nivel 3) → Atleta (cinturón, 5) →
  Guerrero (capa, 8) → Leyenda (corona, 12). Cara según el día: contento con el combo, con sueño si durmió poco,
  con sed si bebe poco por la tarde.
- Barras de SUEÑO, COMIDA y AGUA del día, barra de XP, misiones de hoy, 9 logros (rachas de 3/7/30 días,
  7 noches de sueño, 7 días hidratado, nivel 5 y 10…), «+XP» con sonido de moneda y fanfarria al subir de nivel.
- Se calcula con los registros del último año (no guarda nada nuevo); el cliente puede ocultarlo.

## Corrección: el coach quedaba atrapado en la app de clientes
- Con la sesión del coach, Perfil mostraba «Aún no tienes un perfil · Crear perfil» y el botón de cerrar sesión
  estaba dentro de ese formulario: no había forma de volver al panel ni de salir. Ahora el Perfil del coach es
  una «Cuenta de coach» con «Volver al panel de clientes» y «Cerrar sesión», y hay un botón fijo
  «← Panel del coach» en la barra superior. Se ocultan «Acceso de clientes» y «Crea tu perfil» en su sesión.
- Cuestionario del cliente: nuevo «Guardar y volver a la app» (antes solo se podía cerrar sesión) y el logo
  vuelve a la app. Si entra el coach, se le lleva a su panel en lugar de crearle un expediente de cliente.

## Laboratorio de saltos (pestaña «Saltos» del panel del coach, principios de My Jump Lab)
- **Analizador de vídeo** fotograma a fotograma: abre un vídeo a cámara lenta, avanza de 1 en 1 o de 10 en 10
  (botones o flechas; D = despegue, A = aterrizaje) y la altura sale del tiempo de vuelo (h = g·t²/8).
  Detecta los fps del archivo y admite vídeos a cámara lenta guardados a 30 fps (indicando «Grabado a 240»).
  El vídeo no se sube: se analiza en el navegador. También se puede escribir el dato sin vídeo.
- **Pruebas:** CMJ (con RSI modificado si se marca el inicio del movimiento), SJ, CMJ con brazos, CMJ a una
  pierna (asimetría), drop jump (contacto y RSI), 10/5 (RSI medio de los 5 mejores), saltos con carga y
  salto horizontal.
- **Resultados:** mejor intento por prueba, índice CMJ/SJ, aporte de los brazos, asimetría, RSI con referencia
  orientativa y potencia estimada (Sayers).
- **Perfil fuerza-velocidad** (Samozino): F0, V0, Pmax, pendiente actual frente a la óptima, desequilibrio y
  categoría (déficit de fuerza o de velocidad, Jiménez-Reyes) con recomendación de entrenamiento y gráfica.
- **Historial** por sesión con gráfica del CMJ y aviso de posible fatiga (bajada > 5 % frente a su media).
- Datos en `clients_dossier/{uid}/jumps/{fecha}`: **hay que publicar las reglas nuevas de Firestore**.

## Nuevas condiciones de salud (poblaciones especiales)
- Ocho condiciones nuevas en el Programa del cliente: **hígado graso (MASLD)**, **fibrosis avanzada / cirrosis**,
  **prediabetes / colesterol alto / síndrome metabólico**, **SOP**, **hipotiroidismo**, **artrosis (rodilla o cadera)**,
  **asma** y **cardiopatía o evento cardíaco previo**.
- **Entrenamiento:** hígado graso, síndrome metabólico, cardiopatía y cirrosis cierran siempre con cardio continuo
  (7-15 min según la sesión; sin máquina, de bajo impacto). Cardiopatía y cirrosis: sin Tabata/HIIT, sin fallo
  (2-3 repeticiones en reserva), descansos largos, volumen moderado y sin impacto. Artrosis: sin impacto y más reserva.
- **Nutrición:** avisos específicos (p. ej. hígado graso: sin alcohol, poca azúcar añadida y aviso si el déficit
  supera el 25 %; cirrosis: no aplicar déficit sin el hepatólogo, proteína 1,2-1,5 g/kg y colación nocturna).
- **Evaluación de capacidades:** precauciones nuevas (sin Valsalva en cardiopatía/cirrosis, Ruffier excluido,
  asma con inhalador a mano, artrosis en las pruebas de rodilla y cadera).
- **Cuestionario del cliente:** nuevas opciones (hígado graso, prediabetes, SOP) y se convierten solas en condiciones
  del programa junto con problema cardíaco, asma, colesterol y artrosis; «Tiroides» e «Hígado graso» generan un aviso
  para que el coach confirme el tipo o la gravedad.

## Evaluación de capacidades guiada (Valoración del coach)
- Sustituye las «Pruebas físicas» sueltas por una evaluación **sin material** (suelo, silla, pared y cronómetro)
  con 3 baterías: **Salud general**, **Adulto mayor** y **Fuerza y rendimiento**; se sugiere según edad,
  poblaciones especiales y objetivo del cliente.
- 14 pruebas, cada una con objetivo, preparación, protocolo paso a paso, cómo puntuar, cuándo detener y
  errores frecuentes: levantarse del suelo sin manos (0-10), flexiones, plancha, sentadilla en pared,
  sentadilla a una pierna a la silla, 30 s silla, levantarse y caminar 3 m, equilibrio en una pierna,
  marcha 2 min, Ruffier, sentadilla profunda con brazos arriba (con compensaciones), flexión al frente,
  alcance detrás de la espalda y rodilla a la pared.
- **Precauciones para cada cliente** según PAR-Q+, lesiones del cuestionario y poblaciones (⛔ no hacer / ⚠️ con cuidado).
- **Calificación automática** en 5 niveles con referencias por edad y sexo (ACSM, Senior Fitness Test,
  Springer, Bohannon, Brito/Araújo; referencias prácticas indicadas como tales), aviso de diferencias entre lados,
  riesgo de caídas y comparación con la valoración anterior.
- **Cronómetro integrado** (cuenta atrás con pitidos o cronómetro con «Usar tiempo») y **modo guiado**
  a pantalla completa, una prueba por pantalla.
- **Resumen** con puntos fuertes y prioridades para el programa; el historial suma «Suelo (0-10)» y
  «Capacidades (nivel medio)». Las valoraciones antiguas conservan flexiones, plancha y silla.

## Pestaña «Plan nutricional» en el panel del coach (sesiones 1 a 1)
- Pestaña propia junto a Nutrición, pensada para mostrarla al cliente: metabolismo en reposo, gasto
  diario, meta diaria (con % y kcal de déficit o superávit) y fecha estimada de llegada a la meta.
- **Ajuste de calorías en vivo** (−30 % a +15 %) con zonas agresivo / óptimo / suave / mantener-subir y
  ritmo semanal (kg y % del peso); «Volver al ajuste de la fase» deshace el cambio manual. Se guarda con la guía.
- **Macronutrientes** en barra 100 % y tarjetas (g, %, kcal, g/kg).
- **Proyección de peso en el tiempo**: gráfica realista (recalcula el gasto cada semana) frente a teórica
  (7 700 kcal/kg), con la meta y su fecha; tooltip semana a semana (ratón, dedo o flechas del teclado)
  y vista de tabla con hitos.
- El menú personalizado se mueve a esta pestaña. Botón **Pantalla completa** que oculta la lista de clientes.
- Nutrición queda para los datos base; «Ver plan nutricional →» lleva a la nueva pestaña.

## Menú costarricense personalizado por cliente (NutriMetric integrado)
- **Panel del coach → Nutrición:** nuevo bloque «Menú personalizado del cliente». Toma las kcal y macros
  de la guía del cliente y arma el día con platos ticos (gallo pinto, casado, sopa negra, ceviche…):
  3, 4 o 5 comidas, 4 perfiles (tradicional, alto en proteína, feria, oficina), plato elegible por comida,
  combinación al azar y vista previa con cumplimiento (kcal, P, C, G; normalmente 99-102 %).
- **Alergias e intolerancias** (lácteos, huevo, maní/frutos secos, pescado, gluten): se precargan del
  cuestionario del cliente; los platos incompatibles se sustituyen y, si no hay otro, se quita el ingrediente y se avisa.
- **Peso objetivo y proyección** (modelo adaptativo que recalcula el gasto cada semana) con hitos a 4, 8, 12 semanas y meta.
- **App del cliente → pestaña «Comida»** (aparece cuando el coach comparte su guía): plan del día con gramos y
  medidas caseras, lista de compras con casillas y copia, y guía de intercambios. Se calcula en el dispositivo
  a partir de `coachProfile.nutrition` y `coachProfile.menu`; no requiere cambios en las reglas de Firestore.
- **Platos vegetarianos y veganos:** 12 platos nuevos (2 por comida más 3 con huevo/lácteos) con tofu, soya
  texturizada, lentejas, garbanzos y proteína vegetal. Botones «Vegetariana» y «Vegana» en el editor (se marcan
  solos si el cuestionario del cliente lo indica); también se puede excluir carne y soya. Con cualquier dieta el
  menú queda dentro del 95-105 % de las metas (probado en 108 combinaciones).
- Motor puro en `js/menu.js` (sin DOM, compartido por coach y cliente); vista del cliente en `js/meals.js`.

## Animaciones 3D de los ejercicios nuevos
- Maniquí rehecho para parecerse al de los vídeos originales: piezas lisas de contorno anatómico
  (tórax en V con placa pectoral, pelvis tipo bañador, cabeza de huevo con mandíbula, brazos y
  piernas que se estrechan, puños en bola, pies planos) y sombra corta bajo el cuerpo.
- 18 vídeos 3D nuevos con el mismo estilo que los existentes (maniquí, fondo claro, 3 s en bucle):
  balanceos de pierna, círculos de cadera, inchworm, pases de hombro con banda, sentadilla profunda
  con apertura, pasos laterales con banda, Y-T-W, burpee, saltos de tijera, rodillas arriba, saltos
  de patinador, saltar la cuerda (con cuerda), boxeo de sombra, gateo de oso, arrancada con mancuerna,
  cargada y press, remo renegado (con mancuernas) y sit-up. Ya hay 123 ejercicios con vídeo 3D.
- Animación 2D de respaldo propia para 8 de ellos; el motor 2D admite ahora secuencias de varias
  posturas, brazos/piernas independientes y material (banda, cuerda, mancuerna).
- Generador en `tools/visor-3d` para animar ejercicios futuros (no se publica en la web).

## Nueva estructura de sesión y catálogo por métodos (funcional, WOD)
- **Calentamiento sin cardio:** primero movilidad de las articulaciones que se van a usar y después
  activación de los músculos del grupo que se entrena (tren inferior: tobillo/cadera + glúteo;
  tren superior: torácica/hombro + escápulas; full body: mezcla de ambos; core: columna/cadera + core).
  2-3 de movilidad y 1-2 de activación según la duración; no se repiten en la parte principal.
- **Cardio al final**, antes de los estiramientos: el WOD elegido (AMRAP, EMOM, rondas por tiempo,
  Tabata, HIIT, EDT) o, si no hay WOD y el cliente tiene máquina, 6-10 min de cardio continuo.
  En semanas de descarga se quita el WOD pero se mantiene el cardio continuo. Los planes ya
  publicados con cardio en el calentamiento lo muestran automáticamente al final.
- **Revisión del catálogo (143 ejercicios):** cada ejercicio indica sus métodos (fuerza, funcional,
  WOD, cardio, movilidad, activación, estiramiento, prevención). Nuevos de calentamiento: balanceos de
  pierna, círculos de cadera, inchworm, pases de hombro con banda, sentadilla profunda con apertura,
  pasos laterales con banda, Y-T-W. Nuevos funcionales/WOD: burpee, saltos de tijera, rodillas arriba,
  saltos de patinador, saltar la cuerda, boxeo de sombra (bajo impacto), gateo de oso, arrancada con
  mancuerna, cargada y press, remo renegado y sit-up. Corregidos multiarticulares sin marcar
  (front squat, hip thrust, TRX…) y variantes duplicadas que ya no se eligen.
- **WOD mejor armados:** piernas + empuje/tracción + cuerpo completo/cardio, sin barra pesada ni
  banco; las regresiones (sentadilla a la silla, marcha…) solo si la población lo requiere.
- El panel del coach muestra «Funcional · WOD» en cada ejercicio y «Movilidad/Activación» en el calentamiento.

## Hábitos en su pestaña, lenguaje sencillo y Guía para clientes
- **Pestaña «Hábitos»** junto a Entrenar (antes dentro de Perfil). Un punto naranja avisa de
  mensajes nuevos del coach y desaparece al verlos. Para clientes, Ajustes pasa a Perfil → Mi cuenta.
- **Sin jerga técnica para el cliente:** «RIR 2» → «Termina con 2 de sobra»; bloques explicados
  («Haz A, B y C seguidos… repite 3 vueltas y descansa 2 min 30 s»); sin superserie/circuito,
  MV/MEV/MAV, AMRAP/EMOM/Tabata, 10 RM ni series efectivas; «Full body» → «Cuerpo completo»,
  «Base/Descarga» → «Adaptación/Recuperación»; las notas de semana y de condiciones de salud se
  muestran con frases sencillas. El panel del coach mantiene la terminología técnica.
- **Nueva Guía:** tu entrenamiento explicado fácil, nutrición, hidratación, descanso y sueño,
  mentalidad y constancia, y señales para parar. Sustituye la guía técnica (RIR, volumen, frecuencia).

## Aviso de privacidad para clientes
- Nueva página `/privacidad` en lenguaje claro: responsable, datos que se guardan (incluidos los de
  salud), la cámara (no se graba ni sale del dispositivo), finalidades, consentimiento, quién los ve
  y dónde se guardan (Firebase), conservación (12 meses tras terminar), derechos, seguridad, menores
  y cambios.
- El cuestionario pide aceptar el aviso de forma expresa y guarda la versión y la fecha; el panel
  del coach muestra «privacidad aceptada».
- Enlaces en el acceso, el cuestionario, «Mi cuenta» y el pie de la app.

## Puesta a punto para el primer cliente
- **Arreglado el enlace roto** entre el panel del coach y la app: con las URLs limpias de Vercel,
  el service worker entregaba una respuesta redirigida y Chrome la bloqueaba. Ahora las páginas se
  piden a la red primero, nunca se sirve una respuesta redirigida y los enlaces usan `/`,
  `/trainer_dashboard` y `/onboarding`. `server.py` también entiende URLs limpias.
- **Interfaz del cliente más simple:** tras entrar va directo al cuestionario si no lo ha completado;
  sin la portada promocional entre sus pestañas; Perfil muestra «Mi cuenta» (cuestionario, cambiar
  contraseña, ajustes, cerrar sesión) en vez del formulario de perfil y el plan mensual automático;
  el Calendario muestra las sesiones del coach y su contenido; «Cómo leer tu sesión» explica en
  lenguaje sencillo series, RIR, ritmo y circuitos; sin «0 de racha»; estado vacío claro en hábitos;
  mensajes de error de cámara y acceso comprensibles.
- **Acceso solo con cuenta del coach** y **«¿Olvidaste tu contraseña?»** en la app y en el cuestionario.
- Modo demostración: respeta el cierre de sesión y las cuentas creadas en la demo.
- Limpieza: eliminado `supabase_schema.sql`; `.vercelignore` para no publicar archivos de desarrollo.
- Nueva guía `LANZAMIENTO.md` con la lista para arrancar y recomendaciones.

## Seguimiento y feedback del coach + caso simulado
- **Panel · Seguimiento** (pantalla inicial): todos los clientes con cumplimiento de 7 días,
  último registro, racha, último feedback y marca «revisar» (dolor ≥ 6, cumplimiento < 60 % o
  más de 7 días sin registrar); también en la lista lateral.
- **Panel · Hábitos → Seguimiento y feedback:** puntos para el feedback calculados (hábito más
  sólido, el que flojea, tendencia, sueño y pasos medios, entrenamientos hechos y perdidos,
  estrés, energía y dolor), detalle completo del día al tocarlo en los gráficos y envío de
  feedback del día o resumen de la semana, con historial y estado «Visto / Sin leer».
- **App del cliente:** el feedback aparece en «Mis hábitos» y como aviso en Entrenar; se marca
  como visto cuando el cliente lo tiene delante.
- **Modo demostración** (`?demo=1`): Firebase simulado en la pestaña con un caso completo
  (Laura: pérdida de grasa con hipertensión, semana de cierre laboral con caída de hábitos y
  recuperación, molestia de rodilla, valoraciones y mensajes; Carlos constante; Marta sin
  registrar). Barra para ver como coach o como cliente, restablecer o salir (`?demo=0`).
- Reglas de Firestore: subcolección `feedback` (el cliente solo puede marcar «visto»).

## Hábitos diarios y cumplimiento
- **Mis hábitos** (perfil del cliente): registro diario de pasos, entrenamiento, sueño,
  hidratación, alimentación según la guía y movilidad, más bienestar (energía, ánimo, estrés,
  dolor, calidad del sueño, peso y nota para el coach). Se guarda solo; se pueden completar
  hasta 6 días atrás. El entrenamiento hecho con la app se marca automáticamente y los días sin
  sesión programada cuentan como descanso.
- **Gráficos de cumplimiento** (7 o 30 días): cumplimiento medio, días registrados y racha en
  meta; columnas de cumplimiento diario con la línea de meta; mapa de calor hábito × día con el
  % de días cumplidos por hábito; tooltips con hover y teclado y vista de tabla. Rampa naranja
  ordinal validada (#FF9F75 → #FF5A1F → #B43A0A).
- **Panel · Hábitos:** el coach fija las metas (por defecto salen del cuestionario y de la
  guía de nutrición), ve los mismos gráficos y una tabla de bienestar y notas con alertas
  (dolor ≥ 6, estrés ≥ 4, ánimo o energía ≤ 2).
- Reglas de Firestore: subcolección `habits` (cliente y coach).

## Cuestionario ampliado y programación aprobada por el coach
- **Cuestionario del cliente por pasos** (10 secciones, 77 preguntas), generado desde un único
  esquema (`js/intake.js`): sobre ti, objetivos (meta, plazo, por qué ahora, cómo sabrá que lo
  logró), salud (condiciones, medicación, lesiones por zona, dolor, autorización médica, ciclo),
  experiencia y condición, agenda/lugar/equipo, hábitos y nutrición, estilo de vida,
  **mentalidad** (inspiración deportiva y por qué, fuentes de inspiración, qué le mueve,
  fortalezas y debilidades emocionales, inseguridades, imagen corporal, reacción ante un
  fallo, estilo de coaching preferido, confianza y compromiso), gustos y confirmación con
  consentimiento. Se guarda en cada paso y se puede retomar.
- **Panel · Expediente:** «Claves para programar» (objetivo, agenda, mentalidad, punto de
  partida y alertas de salud) y respuestas completas; el coach puede rellenar o corregir el
  cuestionario en la entrevista. El alta de cliente ahora solo crea la cuenta.
- **Panel · Programa:** se prellena desde el cuestionario (objetivo, nivel, edad, días, minutos,
  equipo, lesiones y poblaciones especiales sugeridas) y añade «Sesiones libres» (apagado por
  defecto).
- **Panel · Programación:** el sistema sugiere un bloque (1-6 semanas) con plantilla fija por
  día y progresión Base → Progreso → Descarga. El coach edita series, repeticiones y descansos,
  regenera un día en todas las semanas o quita sesiones, guarda el borrador y **aprueba**: solo
  entonces se publican las sesiones en la agenda del cliente. Las propuestas son privadas del coach.
- **App del cliente:** sabe que programa el coach. Muestra la sesión de hoy y las próximas
  publicadas; sin sesión publicada no genera rutinas salvo que el coach habilite las sesiones
  libres. Aviso para completar el cuestionario.
- Campos de formulario con el estilo de la marca en toda la app.

## Rebrand: Grego Personal Coach
- **Logo «Sobrecarga»:** una G cuadrada e inclinada cuyo brazo interior sube en escalones
  (progresión de cargas), con un wordmark GREGO dibujado a medida en condensada pesada itálica
  y el descriptor «PERSONAL COACH». Versiones horizontal, horizontal corta, apilada y wordmark,
  en color, sobre oscuro, negro y blanco, más un isotipo pequeño para 16-48 px.
- **Línea gráfica inspirada en el lenguaje deportivo de Nike** (sin usar sus marcas): negro y
  blanco dominantes, un único acento naranja señal #FF5A1F, titulares en Barlow Condensed
  ExtraBold itálica en mayúsculas, texto en Inter y botones píldora negros.
- **App:** cabeceras con el logo en la app, el panel del coach y el cuestionario; favicon,
  iconos PWA (incluido maskable), apple-touch-icon e imagen para redes en PNG; textos de la
  portada en tono imperativo; fondo blanco para que el naranja cumpla contraste en titulares.
- **Plan del coach en la tarjeta de hoy:** si hay plan asignado, la tarjeta lo muestra y
  «Empezar el plan de hoy» lo inicia; el programa del coach cuenta como perfil del cliente.
- Guía de marca en `brand/guia.html`; copias de seguridad renombradas a `grego_backup.json`
  (las de Kinera se siguen pudiendo importar).

## Kinera como herramienta de coaching (un coach, clientes con login propio)
- **Roles:** solo existe un coach (rol `coach` o `admin`, asignado a mano en la consola
  de Firebase). Toda alta desde la app es de cliente. El login de clientes (app) y el del
  coach (`trainer_dashboard.html`) están separados; el coach que entra por la app va a su
  panel. Se retiran el selector Atleta/Coach, el código de entrenador y la aprobación de
  entrenadores (`admin.html` redirige al panel del coach).
- **Reglas de Firestore** (`firebase/firestore.rules`): el coach lee y gestiona todos los
  clientes; el cliente solo ve lo suyo y no puede tocar su rol, su programa, sus planes ni
  sus valoraciones.
- **Panel del coach:** lista y búsqueda de clientes, alta de clientes y cinco pestañas:
  Expediente, Programa (objetivo, zona de volumen, nivel, edad, sexo, días, minutos,
  poblaciones especiales, lesiones, equipo con máquinas de condominio, gustos y mensaje),
  Planes (genera con el programa, edita series/reps/descanso y asigna uno o varios días),
  Valoración (PAR-Q+, antropometría, % de grasa por perímetros, PA, FC, pruebas físicas,
  1RM estimado e historial con cambios) y Nutrición (TMB, gasto diario, fase, macros y agua).
- **App del cliente:** tarjeta «Tu programa» con objetivo, mensaje del coach y guía de
  nutrición; carga el plan asignado del día y, si no hay, genera la sesión con su programa.
- **Poblaciones:** se añaden perimenopausia/menopausia y ajuste al ciclo menstrual.
- **Equipo:** preset «Gimnasio de condominio»; HIIT/Tabata se hacen en la máquina de cardio
  cuando hay una.

## Se retira Supabase (temporal)
- Se quitó del código todo lo de Supabase: cliente, `js/config.js`,
  `supabase_schema.sql` y la carga del SDK. `js/api.js` queda como stub local.
- La app funciona en **modo invitado**: perfil y progreso en el navegador
  (localStorage). El login se reactivará más adelante.
- `vercel.json` se mantiene (despliegue estático, sin caché) — no es de Supabase.


## Ajuste de tiempo, equipo detallado y backend en la nube
- **Ajuste de tiempo corregido:** el plan ahora reduce ejercicios cuando el descanso
  es largo, así el estimado cuadra con el tiempo elegido (ej. Potencia 45 min ≈ 40,
  antes daba ~67).
- **Equipo detallado:** selección específica con casillas y **pesos** — mancuernas,
  kettlebell, bandas, balón medicinal, banca, rack, barra olímpica (peso), barra
  hexagonal, barra de dominadas, mat de yoga. Deriva las capacidades para filtrar
  ejercicios y alimenta el perfil.
- **Backend en la nube (GitHub + Supabase + Vercel):** el login/registro y el
  guardado por usuario pasan a **Supabase** (auth + Postgres con RLS). Incluye
  `supabase_schema.sql`, `js/config.js`, `js/api.js` (cliente Supabase) y
  `vercel.json`. `server.py` queda como servidor estático **sin caché** para local.
- Fix de caché reforzado (imports `?v=` + `no-store`).


## Backend con login y perfil de usuario
- Nuevo **backend local** (`server.py`, Python estándar): sirve la app **sin caché**
  (arregla que no se vieran las actualizaciones) y añade una **API de cuentas**.
- **Login / registro** (contraseñas con PBKDF2, sesión por cookie HttpOnly, datos en
  SQLite) para **guardar el progreso por usuario**. Sin backend: **modo invitado**.
- Nueva pestaña **Perfil**: edad, peso, altura, objetivo, días/semana, tiempo por
  sesión, **equipo disponible (casillas)**, **nivel en entrenamiento biomecánico** y
  lesiones/notas. El perfil **ajusta automáticamente** la rutina guiada.
- El **progreso** (historial + planes) se **sincroniza** con el servidor al entrenar.
- Fix de caché: imports versionados (`?v=`) + cabeceras `no-store` del backend.
- Añadido antes: **desplegable con la explicación** de cada ejercicio en la vista
  previa de la rutina (repaso antes de empezar).


## Enfoque en rutina guiada + objetivos de entrenamiento
- La app ahora **diseña la sesión**: eliges **grupo muscular + objetivo + tiempo** y
  combina ejercicios variados. Se quitó la selección de ejercicio suelto y la lista sugerida.
- Nuevo **objetivo de entrenamiento** que ajusta al instante series, reps, descanso,
  carga, tempo y **qué ejercicios entran**: General, **Fuerza**, Hipertrofia, **Potencia**,
  Resistencia muscular y Pérdida de grasa.
- **Variedad:** cada generación combina distinto (barajado) + botón «🔄 Otra variante».
- Nuevos ejercicios explosivos/cardio: sentadilla con salto, press con impulso, thruster, saltos de tijera (47 en total).
- **Eliminada** la integración con Strava y la exportación JSON/CSV (no se implementan en esta etapa).
- Se mantienen **Historial/progreso** y **Calendario** de planificación.


## Optimización guiada por feedback (3 fases)

Basada en una **simulación de 1000 usuarios + 24 stakeholders** (ver
[research/informe_feedback.md](research/informe_feedback.md), reproducible con
`python research/simulacion_feedback.py`). Satisfacción inicial modelada: **3.06/5**.

Dolores principales detectados → cómo se resolvieron:

### Fase 1 — Accesibilidad, inclusión y primer uso
- **Tamaño de texto** (Normal / Grande / Muy grande) y **alto contraste** — para
  el 16% que reportó texto pequeño (sobre todo 45-75 años).
- **Reducir movimiento** (menos animaciones) para sensibilidad al movimiento.
- **Tutorial de primer uso** (onboarding) reabrible desde Ajustes — para el 25%
  que encontró confuso el primer uso.
- **Guía de encuadre en vivo** ("no se ven las piernas", "sepárate…") — para el
  33% con problemas de cámara.

### Fase 2 — Personalización y seguridad del entrenamiento
- **Niveles de dificultad** (Principiante / Intermedio / Avanzado) que escalan
  reps y series, en rutina guiada y objetivos — pedido por el 37%.
- **Registro de peso (kg)** por serie en ejercicios con carga; se ve en historial,
  récords y en la actividad de Strava — pedido por el 31%.
- **Corrección manual de repeticiones** (+/−) y aviso de encuadre para el 26% que
  reportó conteo impreciso.
- **RPE (esfuerzo 1-10) y aviso de molestia/dolor** tras la serie (modo manual) —
  pedido por fisioterapeutas y médicos deportivos.
- **Ejercicios de bajo impacto** (sentadilla a la silla, flexión en pared, marcha
  en el sitio, elevación de rodilla sentado) — para mayores y rehabilitación
  (segmento 60-75, el de menor satisfacción).

### Fase 3 — Motivación, progreso y datos
- **Panel de progreso** en Historial: racha de días, **gráfica de volumen semanal**
  (8 semanas) y **récords personales** (mejores reps y peso) — pedido por el 46%.
- **Exportación CSV** (además de JSON) para entrenadores y hojas de cálculo.

## Hitos previos
- Base: coach con webcam, análisis biomecánico (MediaPipe), conteo de series/reps,
  corrección de técnica, adaptación al equipamiento.
- Demostraciones animadas por ejercicio + objetivo del día con rutina sugerida.
- Contador sonoro (pitidos + voz), cuenta atrás 3-2-1 y temporizador para
  isométricos / modo por tiempo (AMRAP).
- Biblioteca ampliada (core, fuerza, **módulo de estiramientos/movilidad**).
- Calendario de planificación de cargas y seguimiento.
- Rutina guiada del día ajustada al tiempo (30/45/60 min).
- Integración con Strava (servidor local en Python + OAuth + subida de actividades).
