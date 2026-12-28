---
name: persecucion-y-oleadas
description: "Todos los enemigos persiguen por igual a jugador, FBI, militares y Juggernaut (el más cercano caminando), entran por todos los accesos a la vez y son el doble; integrado el 2026-12-25, con sus 8 respuestas"
metadata:
  type: project
---

El 2026-12-25 pidió que todos los enemigos persigan al FBI, a los militares y al Juggernaut igual que a él. Respondió 8 preguntas:

- **A quién van:** siempre el más cercano caminando, en todo el mapa. Lo eligió contra la recomendación («cercano y repartido»), avisado de que si el equipo está en medio casi todos los golpes son para ellos.
- **Cambio:** solo si otro queda claramente más cerca (1,5 casillas). No se voltean contra quien les dispara.
- **Vida del equipo:** igual (100, 100 y 300).
- **Entradas:** por todos los accesos a la vez, siempre, con equipo o sin él. En las dos ciudades también, a su paso normal: descartó que los lejanos corran, sabiendo que tardan 1 o 2 minutos.
- **Cantidad:** el doble de zombies comunes, más seguidos (la oleada tarda lo mismo en entrar). Diablos igual.

**Medido:** escoltándolo, el 100 % va por el equipo (antes 60 a 89 %), porque lo rodean; con el equipo en un puesto a 16 casillas, cerca del 40 % (antes 5 a 28 %).

**Decidí yo:** un acceso con un jugador a menos de 5 casillas no se usa (ya era así; el equipo no lo cierra); golpean a quien se les atraviese; las torretas atraen como antes; colgado del cable nadie va por él; en Cooperativo valen todos igual.

**Why:** quiere que el equipo sea un blanco tan real como él y que el mapa se sienta lleno.

**How to apply:** `HUNT`, `WAVES` y `DIFFICULTY` en `balance.ts`; `World.updateHunt`, `nearestQuarry` (`entities/enemies.ts`), tandas en `modes/survival.ts`; pruebas en `tests/hunt.test.ts`. Si dice que a él ya no lo atacan, ofrecer «cercano y repartido». Un enemigo nuevo ([[preso-gigante]]) debe usar esa misma búsqueda. Ver [[apoyo-en-helicoptero]], [[soldados-m16]], [[juggernaut]] y [[comprobar-que-nada-mas-cambio]].
