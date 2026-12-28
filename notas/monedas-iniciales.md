---
name: monedas-iniciales
description: "Casilla para escribir con cuántas monedas se empieza, en la pantalla de personaje y mapa; ya integrada el 2026-12-27: sus siete respuestas, qué decidí yo y dónde está"
metadata:
  type: project
---

La pidió después de terminar las nueve sesiones de refugios y tienda, y exigió que le hiciera todas las preguntas antes de empezar.

**Lo que eligió**, en siete preguntas:
- **Solo escribir** la cifra, sin flechas ni barra (yo recomendaba flechas y escribir).
- **De 0 a 999.999** (yo recomendaba hasta 100.000).
- En los mapas sin monedas y en Duelo **desaparece** (yo recomendaba dejarla apagada con un aviso).
- Va en la **tarjeta del mapa**, debajo de su nombre.
- En Cooperativo, **la misma para los dos**, completa para cada uno.
- El récord **siempre cuenta** (yo recomendaba anularlo con más de 500).
- Al abrir el juego vuelve **siempre a 500** (yo recomendaba recordar la última).

**Decidí yo, y se lo conté al entregar; si opina, manda lo que diga:** se conserva al reintentar y al cambiar de mapa mientras el juego siga abierto; el primer número reemplaza lo que había; Intro la acepta y deja lista «Jugar»; Escape la cancela; vacía se queda con lo anterior; la vista previa de esas dos ciudades se encoge un poco.

**Why:** quiere jugar con el dinero que se le antoje sin perder el récord, y que los demás mapas se vean igual.

**How to apply:** casilla en `src/ui/money-field.ts`, lugar en `src/ui/select.ts` (`COINS`, `arrange`), `Store.startMoney` (a propósito no se guarda), `MatchSetup.money` y `MONEY.max`. Pruebas en `tests/start-money.test.ts`. Ver [[monedas-y-caja-de-armas]] y [[comprobar-que-nada-mas-cambio]].
