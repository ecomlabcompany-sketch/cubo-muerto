---
name: fluidez-y-otros-hilos
description: "Optimización y limpieza de CUBO MUERTO (2026-12-26): qué causaba los trabones, qué se movió a otros hilos, qué intentos se descartaron con datos, y qué se borró del proyecto"
metadata:
  type: project
---

El 2026-12-26 pidió limpiar el proyecto y hacerlo mucho más fluido **sin alterar nada**: ni reglas, ni aspecto, ni un píxel. Se trababa al cargar Cuarentena y Villa Guayacán, y con muchos refuerzos y torretas.

**Qué se borró, aprobado por él:** `propuestas/` completa (con sus herramientas y las opciones no elegidas), `IDEAS.md` y `.vitest/`. Fue a la Papelera, nunca a borrado permanente. Quiere la carpeta **solo con lo necesario**: láminas, opciones y herramientas nuevas van a la carpeta temporal, no al proyecto.

**Qué causaba los trabones:** dibujos nuevos hechos en plena partida. Ahora los hacen los talleres (`workshop.ts`) desde el menú principal, con el último mapa elegido; las recetas de las figuras están en `poses.ts`. Los caminos de los enemigos (`flow.ts`) dan el mismo resultado con menos cuentas.

**La trampa que más costó:** fuera de la página, el navegador no suaviza los bordes de `clip`. Cualquier dibujo que use un recorte sale distinto en otro hilo. El taller lo detecta y devuelve esas piezas de Cuarentena a la página. Una figura nueva no debe usar `clip`.

**Medido en plena pelea en Villa** (18 a 24 agentes, 16 torretas): GTX 1050, de 52 a 59 cuadros por segundo; Intel, de 23 a 26. En la Intel no se llega a 60 a esa resolución: hacen falta más de 16 ms de gráfica solo con la escena quieta.

**Desde [[cubos-redondeados]]** (mismo día, después): los jugadores también se guardan como posturas pintadas en otros hilos, que era lo que más le pesaba a la gráfica (unos 10 ms por cuadro cada uno); los edificios de Cuarentena ya no usan `clip` y se pintan todos en los talleres; y los menús guardan sus figuras con `drawPosed`.

**Probado y descartado, no repetir:**
- Juntar los dibujos en hojas: en 4 segundos de pelea aparecen 1.900 distintos y la hoja se vacía sin parar. Con más de 32 MB de imágenes por tanda, el navegador empeora mucho.
- Ordenar las partículas por capas: lo que gana la gráfica lo pierde el hilo del juego.
- Guardar el marcador como imagen: ahorraría de 2 a 6 ms, pero cambia en un nivel los bordes de las letras, y su regla es cero diferencias. Si algún día acepta eso, es lo primero que conviene hacer.
- Un cuarto hilo, y adelantar los materiales de Villa para quien juega otro mapa: sin mejora clara.

**Why:** lo pidió con el criterio de medir antes de tocar, hacer el cambio más pequeño y demostrarlo con números.

**How to apply:** para dibujar algo nuevo y caro, agregar su receta a `poses.ts` y pedirlo con `actors.want`, en vez de pintarlo al necesitarlo. Ver [[comprobar-que-nada-mas-cambio]], [[user-equipo-y-forma-de-trabajo]] y [[ciudades-nuevas]].
