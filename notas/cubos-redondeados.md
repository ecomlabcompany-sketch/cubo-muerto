---
name: cubos-redondeados
description: "Acabado de esquinas suaves en todo CUBO MUERTO (2026-12-26), ya integrado: nivel que aprobó, qué quedó igual a propósito, qué decidí yo, dónde se ajusta y qué medí"
metadata:
  type: project
---

El 2026-12-26 pidió que el juego dejara de verse «tan pixelado»: cubos redondeados, mismos personajes y mismo diseño. Vio una muestra con la comparación lado a lado y la aprobó sin cambios («Apruebo, sigue»). Ya está integrado en todo: figuras, armas, equipos, helicópteros, cajas, barriles, autos, partículas y las dos ciudades.

**Nivel aprobado:** `ROUND = { part: 0.33, most: 4.2 }` en `blocks.ts`. Es el más redondo de los que probé.

**Lo que él fijó:** letras, títulos, menús y marcador no se tocan; el contorno negro, igual de grueso; las rayas siguen siendo rayas; la fluidez manda. No subir la resolución interna: ya se probó y casi no se nota.

**Lo que decidí yo y él no ha comentado:** en Villa Guayacán el redondeo es leve, para que siga realista (unas 4 unidades en los edificios, contra 8,5 en la Cuarentena de cartón; desde el 2026-12-30 Cuarentena también va leve); el casco de la tanqueta conserva sus planchas rectas; el muro perimetral de la villa y las graderías siguen en ángulo recto porque son piezas continuas; las figuras dentro de los menús también se redondearon.

**Descartado con datos:** trazar las figuras en el lienzo con curvas (ahoga la gráfica; por eso todas se calculan punto por punto), redondear cada cuadrito de `pixels()` (deshace las letras FBI) y una línea blanca de brillo en las aristas (parecía una raya; ahora la luz cambia poco a poco).

**Medido** con pelea grande, 6 torretas y refuerzos, en la Intel, a 1280×586 con escala 300 %: Tierra de Nadie de 60 a 88 cuadros por segundo, Cuarentena de 34 a 60, Villa de 47 a 55. El menú principal pasó de 16 a 60. Se midió en un navegador oculto, no en su pantalla.

**Why:** lo aprobó viendo la muestra; cualquier cambio de nivel necesita otra muestra.

**How to apply:** lo nuevo hecho con bloques sale redondeado solo. Para formas planas en las dos ciudades, `slab`, `soft` y `nip` de `villa/masonry.ts`; para lo demás, `shapes.ts`. Nunca `clip`. Ver [[fluidez-y-otros-hilos]], [[ciudades-nuevas]] y [[comprobar-que-nada-mas-cambio]].
