---
name: refugios
description: "Refugios de Cuarentena y Villa Guayacán (Sesión 1 del encargo de refugios y tienda), ya integrados el 2026-12-26: qué eligió, qué decidí yo, qué falta y que nadie ha oído sus sonidos"
metadata:
  node_type: memory
  type: project
  originSessionId: a299d6e9-33b3-48ab-8414-1023a76e0cac
  modified: 2026-12-27T03:23:04.428Z
---

El encargo completo está en `CEREBRO\prompts\desarrollo\cubo-muerto-refugios-y-tienda.md`, partido en sesiones que él abre por separado. **La Sesión 1 (refugios, puertas y cajas) quedó en el juego el 2026-12-26.** Desde el 2026-12-27 la caja de armas vende ([[monedas-y-caja-de-armas]]), y las otras dos también ([[explosivos-por-unidades]], [[apoyo-aereo-por-llamadas]]).

**Lo que eligió**, viendo tres diseños de caja a tamaño real dentro del juego:
- Caja: **A, baúl militar**. Descartó el armario blindado y el guacal de madera.
- Zombie o diablo en el marco al cerrar: **se empuja afuera**. Al preso gigante no se le mueve: con él ahí no cierra.
- Refuerzos que quedan afuera: **esperan junto a la puerta** peleando y entran al abrir.
- Granada de humo bajo techo: **no se puede**, y se conserva.

**Decidí yo, y se lo conté al entregar:** las puertas empiezan cerradas; hay que estar al lado y mirarla (desde el marco, el botón dispara); no se dejan minas en el marco ni se coloca nada en las dos casillas de enfrente; dónde va cada refugio (en Cuarentena moví el de apoyo respecto al plano que vio, porque tapaba una caja) y qué edificios y árboles se quitaron por eso; colores verde, rojo y azul con el símbolo pintado en el techo; las esquinas que marcan la puerta cuando se puede usar; una frase nueva en Instrucciones → Controles; muebles arrimados a las paredes, solo de adorno.

**Why:** pidió que los mapas 1 a 18 y Duelo quedaran exactamente iguales. Por eso los refugios viven en una variante del mapa (`GameMap.sheltered`) que solo usan Un jugador y Cooperativo.

**How to apply:** los renglones `refugio` e `inicio` de los mapas, y las reglas, están en el README; los números, en `REFUGE`; el dibujo, en `src/render/refuge/` (`brick.ts` es el de las dos ciudades desde el 2026-12-30, `goods.ts` lo que guardan y `paper.ts` el de cartón, que hoy no usa ningún mapa: [[cuarentena-realista]]). Quien compare mapas o pida dibujos a otro hilo debe usar `nameOf(map)`, no `map.id`: las dos variantes comparten `id` para no partir los récords. Nadie ha oído los dos sonidos de la puerta (`doorSlide`, `doorShut`): preguntarle. Ver [[ciudades-nuevas]], [[persecucion-y-oleadas]], [[apoyo-en-helicoptero]] y [[comprobar-que-nada-mas-cambio]].
