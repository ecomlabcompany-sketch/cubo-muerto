---
name: comprobar-que-nada-mas-cambio
description: Cómo demostrar que un cambio en CUBO MUERTO no alteró lo demás - copia de respaldo, comparación píxel por píxel del compilado anterior con el nuevo, partidas simuladas y las trampas de cada una
metadata:
  type: feedback
---

En cada pedido grande insiste en que no haya «ningún otro cambio ni ninguna otra alteración». Desde el 2026-12-27 usa git ([[respaldo-en-github]]): el antes es el último commit, si la carpeta estaba limpia.

**Why:** las pruebas automáticas no detectan un cambio de aspecto o de azar que nadie esperaba, y él sí lo nota. Su regla es cero diferencias, ni de un nivel de color.

**How to apply:** antes de tocar nada, copiar `src`, `tests`, el README y `dist/CUBO-MUERTO.html` a la carpeta temporal. Las herramientas que comparaban (`iguales.mjs`, `comparar.mjs`, `tirones.mjs`) se borraron con `propuestas/` por decisión suya: hay que rehacerlas **en la carpeta temporal**. La receta, probada el 2026-12-26:

- **Imagen:** un Edge sin ventana por compilado (`--headless=new --disable-gpu --remote-debugging-port=0`), manejado desde Node por el protocolo de depuración, con `?debug=1&seed=7`. En la página: `cubo.app.loop.running = false`, callar `app.audio.play`, fijar `Math.random` con semilla en cada cuadro, `loop.pending = 0` y `loop.advance(1 / 60)`; comparar una huella de `getImageData` y otra del estado. Sirven `cubo.start(modo, mapa, semilla)`, `cubo.spawn`, `cubo.give` y `cubo.setMultiplier`. Cubrir los 20 mapas, cooperativo, duelo, menús, vistas previas, el Juggernaut y la pausa: 43 escenas, poco más de un minuto.
- **Dejar llegar los otros hilos:** sin una pausa entre cuadros (`setTimeout`), los dibujos de los talleres nunca llegan y no se ponen a prueba. Así se escapó una vez una diferencia real. Esperar a que `actors.pending`, `spare` y `ordered` queden vacíos y contar cuántos dibujos usados son `ImageBitmap`.
- **En las dos ciudades,** esperar además a que `scene.scout.pendingIn(viewports)` dé 0 antes de sacar la huella: si no, salen diferencias falsas según lo ocupado que esté el computador. Si una escena difiere, repetirla sola antes de creerle. Con preso gigante, esperar también `actors.convicts.ordered`, y fijar los dados después de que abra el mapa, no antes.
- **Simulación:** empaquetar `modes/world` con Vite para Node y jugar las mismas partidas con los dos códigos, comparando todo el estado cada segundo: 60 partidas en unos 20 segundos.

- **Marcador solo:** para comparar menús, letras y marcador cuando el mundo sí cambia, envolver `match.view.hud.draw` y pintar toda la pantalla de un color liso justo antes. Debe dar cero diferencias.

- **Vista previa de Villa Guayacán en el menú:** no se repite ni con el mismo compilado si ese hilo ya pintó otra cosa (cuatro navegadores a la vez con el juego viejo dieron cuatro imágenes). Compararla aparte, con el navegador recién abierto y esperando a que cambie `canvas` en el último de `app.top.previews`: así sale idéntica siempre.
- **Pruebas automáticas con el computador ocupado:** fallan por pasar de 5 segundos, no por el cambio; repetir solo esos archivos. En dos mitades a la vez (`--shard=1/2` y `2/2`, con `--maxWorkers=4`) tardan medio minuto.
- **Jugar con teclas de verdad:** mandar `keydown` y `keyup` con unos 70 ms entre uno y otro. Pegadas en el mismo instante, el juego las cuenta como una sola.

Una trampa que da diferencias verdaderas: el estado que un dibujo deja puesto en el lienzo. Los marcos de los menús cuentan con el `lineJoin = 'round'` que deja `drawFigure`; al quitarlo cambiaban en unos niveles.

Trampas que dan diferencias falsas: el sonido tira dados según su reloj; el orden de las partidas en una misma página importa; `cubo.app.top.time = 0` en los menús; y en Villa hay que redibujar siempre las mismas veces, porque cada redibujado gasta números al azar del polvo del helicóptero. Ante la duda, comparar el compilado viejo consigo mismo. Los sonidos nuevos van al final de `RECIPES`, porque la semilla de cada uno depende de su posición.

**Fluidez:** su computador suele estar ocupado por otras tareas y el mismo juego da 19 o 59. Medir los dos compilados alternando rondas cortas, contar tiempo de procesador por hilo en vez de reloj, y nunca comparar dos corridas distintas. Un navegador recién creado frena 0,3 a 0,5 s al empezar la partida y al estrenar cualquier cosa; con un perfil ya usado (`--user-data-dir` fijo) eso desaparece: medir así. Compilados anteriores a [[pantalla-completa]] solo se comparan en una ventana 4:3.

**Duelo en Villa Guayacán** tampoco se repite siempre con el mismo compilado: antes de culpar al cambio, comparar el viejo consigo mismo y ver si salen las mismas huellas. Lo mismo la página de enemigos de las instrucciones.

**Dos sesiones a la vez en la carpeta:** él las abre así. Trabajar en una copia en la carpeta temporal, con un repositorio git solo ahí, y unir con la otra cuando termine; funcionó el 2026-12-27 con las sesiones 3 y 4.

Ver [[fluidez-y-otros-hilos]], [[suelo-sin-cuadricula]] y [[apoyo-en-helicoptero]].

**En Villa Guayacán la partida no corre mientras se ve la barra de carga:** antes de contar cuadros, esperar a que `match.view.opening` sea falso (con `loop.advance(0)` y pausas) y llamar a `scene.scout.order(viewports, true)` antes de mirar `pendingIn`. Sin eso las huellas salen corridas y parecen diferencias.

**Lo que se afinó el 2026-12-30**, con [[cuarentena-realista]]:
- **Trampas a propósito.** Antes de creer un «todo igual», meter una diferencia mínima y ver que la prueba la marca: un píxel un punto más rojo, un jugador corrido una millonésima, una casilla de suelo distinta.
- **Villa entera por zonas.** Recorrerla en cuadros a densidad 1 y sumar los puntos de cada uno: 1.295 huellas en medio minuto, y cubre lo que las escenas no muestran.
- **Fluidez.** Las versiones que se comparan deben usar el mismo perfil de navegador ya usado, por turnos de ida y de vuelta, y pasar por el menú unos 12 segundos: con menos, los hilos siguen pintando la ciudad y parece que el juego es más lento. No correr nada más mientras tanto, ni siquiera comandos cortos.
- **De dónde sale una diferencia.** Medir cada parte del cuadro (envolviendo `scene.draw`, `ground.draw`, `scout.order`, el marcador). Si sube todo un poco, también lo que no cambió, no es el dibujo: son los hilos ocupados.
- **Al cambiar el aspecto de un mapa,** sacar cada clase de pieza con el borde de sus casillas marcado, antes y después. Así aparecieron dos que a simple vista pasaron: la basura, que dejaba media casilla vacía donde se chocaba con nada, y las barreras en columna, que se veían sueltas.

**Desconfiar de «todo igual»:** si algo debía cambiar y la comparación no lo marca, revisar que los valores no sean el mismo error en los dos lados (pasó el 2026-12-27 con las páginas de instrucciones: hay que abrirlas antes de `endMatch`, que vacía los menús).
