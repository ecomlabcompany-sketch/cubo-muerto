---
name: revivir
description: "Sesión 9 y última del encargo de refugios y tienda, ya integrada el 2026-12-27: botella de revivir y refuerzos que cuidan el sitio; qué eligió para Cooperativo, qué decidí yo y qué quedó sin probar"
metadata:
  type: project
---

**Desde los ajustes del 2026-12-27 las botellas de revivir se acumulan: [[ajustes-velocidad-m16-y-vidas]].** Va sobre [[botellas-de-gaseosa]], solo en Cuarentena y Villa Guayacán, en Un jugador y Cooperativo. Con esta quedan hechas las nueve sesiones del documento.

**Lo que eligió**, en dos preguntas, las dos contra mi recomendación:
- En Cooperativo, con la botella se vuelve **junto al compañero**, no en el refugio de armas, porque comparten la pantalla (yo recomendaba dividirla mientras estuvieran lejos).
- En Cooperativo, sin la botella, los refuerzos **siguen al compañero**, como antes (yo recomendaba que cuidaran el sitio siempre).

**Venía pedido en su documento:** 3.000; a los 3 segundos; quedan el dinero, la pistola y las mejoras; se pierde lo comprado y todas las botellas; lo ya puesto sigue en el mapa; sin límite de veces; Ctrl + F, G o H los llama desde cualquier parte, y en Cooperativo, acercarse.

**Decidí yo, y se lo conté al entregar; si opina, manda lo que diga:** vuelve con 100 de vida; si en Cooperativo caen los dos, el de la botella aparece en el refugio de armas; la carga remota pendiente queda en la tecla 2 para poder detonarla; los refuerzos que venían en el helicóptero cuidan donde bajen; solo su jefe los recoge en Cooperativo, a menos de 4 casillas; cuenta «Vuelves en 3» en pantalla; la cámara pasa de una vez al refugio, sin barrer el mapa; la oleada no se detiene; recorté la página «Refugios».

**Why:** quiere que morir cueste lo comprado, pero no la partida, y que lo demás no cambie.

**How to apply:** números en `SODA.revive`, `SODA_PRICES` y `AGENT.recall` (`balance.ts`); reglas en `src/modes/survival.ts` (`playerDied`, `returnSpot`), `Arsenal.strip` y `holdGround`, `stayIfLate` y `recallNear` de `src/entities/agents.ts`. `Agent.vigil` distingue a quien cuida el sitio de quien recibió la orden. Pruebas en `tests/revive.test.ts`. No tiene sonidos nuevos. Ver [[apoyo-aereo-por-llamadas]], [[soldados-m16]] y [[comprobar-que-nada-mas-cambio]].
