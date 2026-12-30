---
name: cuarentena-realista
description: "Mapa 19, Cuarentena, con el estilo realista de Villa Guayacán, ya integrado el 2026-12-30: qué decidió, qué decidí yo, qué costó y qué quedó sin probar"
metadata:
  node_type: memory
  type: project
  originSessionId: 67cefc96-7ae9-45e7-8c27-334db589d624
---

El 2026-12-29 pidió que Cuarentena se viera como Villa Guayacán, realista y no infantil, sin mover nada ni cambiar cómo se juega. Vio primero una muestra y la aprobó: «Apruebo, casas B». **Está en el juego desde el 2026-12-30.**

**Lo que decidió:**
- Cada construcción conserva la altura que tenía (el muro, 20) aunque en Villa sea otra. En las casas eligió la B: pared de 22 y techo tendido, con el mismo total de 28. La A, con pared de 15, se veía pobre.
- Fuera los adornos de juguete. Árboles verdes y frondosos, con algunos guayacanes rosados y amarillos. Semáforos apagados.
- En el piso, solo piezas planas. Refugios de ladrillo, cada uno con su color y su icono.
- Personajes, zombies, cajas rojas y barriles, iguales. El nombre del mapa no se toca.
- Aceptó una barra de carga al empezar, si después no hay trabones.

**Decidí yo, y se lo conté al entregar:** la policía, verde como la de Villa (era azul); 19 de los 74 árboles en flor; rayas de parqueo en la comisaría, el parqueadero, el mercado y el taller; «PARE» en tres cruces, «ALTO» en los dos retenes y «AMBULANCIAS» en el hospital; las calles de cinco casillas conservan su doble línea amarilla; el piso de la base militar pasó de patio gris a tierra pisada; los nombres de los locales, y un banco con el cajero reventado.

**Medido** corriendo por toda la ciudad con 170 zombies y 7 refuerzos, contra la versión de cartón: de 4,9 a 5,4 ms por cuadro (hay 16,7), los cuadros lentos de 13,8 a 14,5 ms y la memoria de 1.217 a 1.258 MB. Lo que sube es lo que pesan los materiales realistas, los mismos de Villa. La barra dura 1,8 s si se entra de golpe y casi nada pasando por el menú. Detalles en [[fluidez-y-otros-hilos]].

**Quedó sin probar:** nadie la ha jugado a mano ni la ha visto en una pantalla 4K de verdad. Preguntarle cómo la siente.

**Sigue en el código, sin que ningún mapa lo use:** el dibujo de cartón de una ciudad (casi todo `src/render/city/` y `src/render/refuge/paper.ts`), que saldría en un mapa con `tema: ciudad` y sin `estilo: real`. Se lo conté; borrarlo solo si lo pide.

**Why:** Cuarentena le parecía infantil al lado de Villa, y quería lo mismo que le gustó allá sin perder el mapa que ya conoce.

**How to apply:** leer «Retocar Cuarentena» en el README. Lo que solo es de este mapa va en su encabezado (`muro`, `doble línea`, `variedad`, `carga`, `adelanto`) para no tocar Villa; lo que se cambie en `src/render/villa/` se ve en las dos ciudades. Ver [[ciudades-nuevas]], [[personajes-nuevos-y-ciudad]], [[refugios]], [[fluidez-y-otros-hilos]] y [[comprobar-que-nada-mas-cambio]].
