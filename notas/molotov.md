---
name: molotov
description: "Sesión 6 del encargo de refugios y tienda, ya integrada el 2026-12-27: molotov y diablo inmune al fuego en Cuarentena y Villa Guayacán; qué eligió, qué no marcó, qué decidí yo y dónde se ajusta"
metadata:
  type: project
---

Va sobre [[explosivos-por-unidades]], solo en los mapas con refugios, en Un jugador y Cooperativo.

**Lo que eligió**, viendo tres diseños a tamaño real dentro del juego:
- Botella **A, Larga** (vidrio ámbar, cuello largo, trapo crema). Yo recomendaba la B, Cuadrada; tampoco marcó la C, Garrafa.
- Fuego **B, Lenguas** (llamas dibujadas sobre piso naranja), el que más se nota. Yo recomendaba la A, Hoguera; tampoco marcó la C, Gasolina.
- Charco de **4 casillas** de ancho, no de 3 ni de 5. El zombie muere quemado en unos **3 segundos**, no en 2 ni en 5.

**Venía pedido en su documento:** 5 segundos en el piso; el preso gigante, con la mitad del daño y 5 segundos más; el diablo, inmune al molotov y al lanzallamas; que queme a todos, 20 por segundo y solo mientras lo pisan; que los refuerzos lo eviten; que reviente barriles y no dañe defensas; 3 por 750.

**Decidí yo, y se lo conté al entregar; si opina, manda lo que diga:**
- Pasa por encima de todos y se rompe a 4,5 casillas o contra el primer muro. Se puede lanzar dentro de un refugio. No tiene mejoras.
- Lo detienen muros, autos y puertas cerradas (cerrarla lo corta); pasa por debajo de barricadas y torretas, y calienta autos y surtidores hasta que estallan.
- Para quemarse hay que meter medio cuerpo, y dos fuegos encimados queman como uno.
- En los mapas 1 a 18 el diablo sigue recibiendo la mitad del lanzallamas: la inmunidad es solo donde hay refugios.
- Los refuerzos lo rodean, esperan en la orilla o, si les cae encima, salen corriendo.
- Quien arde lleva las llamas de siempre, las del lanzallamas; solo el piso y el trapo son del estilo Lenguas.

**Why:** pidió un explosivo que también lo ponga en peligro a él y a los suyos, y que el diablo no se resuelva con fuego.

**How to apply:** números en `WEAPONS.molotov`, `MOLOTOV` y `PACKS` (`balance.ts`); reglas en `src/weapons/molotov.ts`; dibujo en `src/render/molotov.ts`; los refuerzos, en `src/entities/shun.ts`. La primera versión daba tirones de 270 a 430 ms al estrenarlo: por eso, al comprarlo, sus dibujos se encargan a los otros hilos ([[fluidez-y-otros-hilos]]). **Nadie ha oído** sus dos sonidos: `smash` (se rompe) y `crackle` (arde el piso).
