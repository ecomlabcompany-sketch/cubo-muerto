---
name: recarga
description: "Sesión 3 del encargo de refugios y tienda, ya integrada el 2026-12-27: recarga y cargadores del jugador, el FBI y los soldados; qué eligió, qué decidí yo y que nadie ha oído sus sonidos"
metadata:
  type: project
---

Va sobre [[monedas-y-caja-de-armas]], solo en Cuarentena y Villa Guayacán, en Un jugador y Cooperativo.

**Lo que eligió**, en cuatro preguntas:
- Cohete: las mejoras de munición sí le agrandan el cargador, a 2 y a 4; recarga al vaciarlo.
- Al cambiar de arma, la recarga **se pausa** y sigue al volver a sacarla (yo recomendaba cancelarla).
- Balas y barra **en una esquina, abajo a la izquierda** (yo recomendaba sobre el personaje). El nombre sobre la cabeza quedó igual.
- FBI y militares recargan al vaciarse **o en calma**.

**Decidí yo, y se lo conté al entregar; si opina, manda lo que diga:** en Cooperativo, el Jugador 2 a la izquierda y el 1 a la derecha; con granadas, minas o defensas en la mano no se muestra nada; la barra se vacía al disparar y se llena en ámbar al recargar, y el número se pone rojo con un cuarto del cargador; no se dispara durante una recarga aunque queden balas; la calma son 1,2 s sin nadie a la vista; los refuerzos no muestran señal ni suenan al recargar; una mejora de munición vale desde la siguiente recarga; la minigun no frena el paso mientras recarga; los controles guardados se conservan y se les busca una tecla libre.

**Medido con las fórmulas, manteniendo el botón:** sin mejoras conservan de su daño por segundo pistola 86 %, minigun 84, escopeta 76, riel 75, lanzallamas 74, UZI 72, AK-47 y M16 70, cohete 42. Con todas las mejoras la UZI baja a 52 % porque no tiene mejora de munición.

**Why:** pidió que lo demás no cambiara: 56 partidas simuladas y 27 escenas de imagen dieron idénticas con el compilado anterior.

**How to apply:** números en `MAGAZINES`; reglas en `src/weapons/reload.ts` y en `reload` de `entities/agents.ts`; `World.reloads` dice si se recarga. Desde la Sesión 4 el mismo recuadro (`drawMagazine`, en `hud.ts`) muestra las unidades de [[explosivos-por-unidades]]. Mayús derecha cinco veces seguidas, sin otra tecla en medio, abre el aviso de teclas especiales de Windows: se lo dije. Nadie ha oído `reloadOut` ni `reloadIn`. Ver [[comprobar-que-nada-mas-cambio]].
