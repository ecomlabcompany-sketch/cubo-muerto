---
name: manchas-que-se-borran
description: "2026-12-30, ya integrado: la sangre, las marcas de explosiones, las quemaduras y los restos duran 60 segundos y se desvanecen; qué eligió, qué decidí yo, qué se midió y dónde se ajusta"
metadata:
  type: project
---

**Lo que eligió:**
- Cada marca lleva su propio reloj; no se limpia todo el suelo a la vez.
- Se ven completas y se borran suave en los últimos 5 segundos: a los 60 ya no están. No quiso que se aclararan desde que caen ni que esperaran 60 y luego 5 más.
- También se van las quemaduras del fuego (molotov y zombies quemados) y los restos (cubitos de zombies, latas, trozos de torretas y barricadas).
- Escribió «ajustes el fuego», pero era «el juego»: las llamas no se tocan.

**Decidí yo, y se lo conté al entregar; si opina, manda lo que diga:**
- Vale en todos los mapas y modos. En pausa el reloj se detiene, y sigue la velocidad de juego elegida.
- La sangre y el hollín que ya vienen pintados en el mapa se quedan, igual que los chasis quemados, que sirven de cobertura.
- Las marcas que caen en los mismos 2 segundos se borran juntas: cada una dura entre 58 y 60.

**Why:** pidió que el suelo no se quedara manchado toda la partida.

**How to apply:** todo está en `src/render/decals.ts` (`LASTS`, `FADES`). Lo que se estampe con `stamp` se vuelve a pintar después: debe pintar siempre lo mismo y no leer una partícula reutilizable. La primera versión repintaba el trozo entero de una vez y daba tirones de 111 ms con 5.500 manchas; ahora se repinta de a 40 por paso, con pliegos de 10 segundos, y el peor paso medido fue de 1,7 a 4,1 ms. En la misma pelea, la memoria de esa capa subió de unos 12 a 24 MB a unos 42 a 57. Ver [[comprobar-que-nada-mas-cambio]] y [[fluidez-y-otros-hilos]].
