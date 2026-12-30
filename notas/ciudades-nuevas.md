---
name: ciudades-nuevas
description: "Mapa 20, Villa Guayacán, ya integrado (2026-12-25): estilo realista y de acción, sin metro, estadio despejado como base; qué decidió, qué no marcó y dónde se retoca"
metadata:
  node_type: memory
  type: project
  originSessionId: 1684e641-bfc8-4df1-b9b7-db6e22e4ac29
  modified: 2026-12-24T23:09:06.266Z
---

El 2026-12-24 pidió un prompt para que una sesión nueva diseñe tres ciudades del doble de superficie que Cuarentena, y elegir una como mapa 20. Respondió 12 preguntas. Todo lo de `propuestas/ciudades/` (el encargo, el LEEME, las láminas, las herramientas y las ciudades A y C) se borró el 2026-12-26 ([[fluidez-y-otros-hilos]]): lo que hace falta para retocarla quedó en el README.

**El 2026-12-24 eligió la B, Villa Guayacán.** La vio «un poco infantil» y genérica: la quiere «más acorde al juego, ya que es un juego de acción», y más realista. Decidió: edificios de verdad (sin objetos gigantes ni guiños), zona de combate, luz de día más dura, ladrillo a la vista en el barrio alto, murales y grafitis, quitar la feria, y autos y árboles nuevos solo en ese mapa. No quiso metrocable, torre en aguja, esculturas, atardecer, noche ni ciudad devastada. Pidió ver primero una muestra de la plaza, la avenida del metro y el barrio alto.

**La muestra se entregó el 2026-12-24**: barrio alto, avenida del metro, plaza y, de paso, el estadio. El estilo le gustó, pero pidió más luz y color.

**El mismo día pidió quitar el metro** y terminar la ciudad completa: calle normal en su lugar, barrios del sur más grandes, una base del ejército arrasada donde estaba la estación y un helicóptero estrellado en el parque. El estadio lo quiere **grande, despejado y con pocas entradas, para usarlo como base y ponerle él mismo las defensas**. Todo eso quedó hecho.

**La ciudad completa se entregó el 2026-12-24** y la aprobó con «Sí, al juego». **Desde el 2026-12-25 es el mapa 20:** su fuente es `src/` (mapa `20-villa-guayacan.txt`, dibujos en `src/render/villa/`) y se dibuja en otros hilos para que no haya tirones. Todavía no ha contado cómo la siente al jugarla. Decidí yo: dos puertas de cuatro casillas en el estadio, quitar los arcos, el helipuerto de cal en la plaza y las calles del sur sin alinear.

- Esta vez quiere **solo láminas**, no la página interactiva de otras veces.
- Pedirá los cambios **abriendo sesiones nuevas en este proyecto y escribiéndolos**. Por eso mapas y dibujos deben quedar en el proyecto, nunca en carpetas temporales.
- Volvió a elegir zombies **solo por las orillas**, sabiendo que en el centro el primero tarda más de 50 segundos.
- Lo que más le faltaba a Cuarentena, según dijo: edificios más variados y escenas que cuenten algo. Desde el 2026-12-30 tiene este mismo estilo ([[cuarentena-realista]]): lo que se cambie en `src/render/villa/` se ve en las dos. Marcó también callejones, estadio recorrible y gasolinera que explota.
- **No** marcó mobiliario en las aceras, movimiento nuevo, glorietas, calles curvas, puentes por encima, centro comercial, parque de diversiones, cosas que se rompen ni tren: no añadirlos por cuenta propia.

**Decidí yo, y se lo conté al entregar:** el agua del puerto frena a quien camina pero deja pasar las balas, el metro elevado se ve transparente (en el estilo realista es de concreto y se aclara donde hay alguien debajo), las escenas van sin figuras humanas, el minimapa ocupa lo mismo que hoy, y la idea de cada ciudad. Si opina, manda lo que diga.

**Why:** quiere que quede «totalmente como me lo estoy imaginando» y sin ninguna otra alteración en el juego.

**How to apply:** si pide un cambio en una ciudad, leer primero «Retocar Villa Guayacán» en el README y tocar solo lo pedido. Ver [[personajes-nuevos-y-ciudad]], [[suelo-sin-cuadricula]], [[comprobar-que-nada-mas-cambio]] y [[user-equipo-y-forma-de-trabajo]].
