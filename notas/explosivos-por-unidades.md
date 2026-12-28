---
name: explosivos-por-unidades
description: "Sesión 4 del encargo de refugios y tienda, ya integrada el 2026-12-27: caja de explosivos y defensas por unidades; qué eligió, qué decidí yo"
metadata:
  type: project
---

Va sobre [[monedas-y-caja-de-armas]] y [[recarga]], solo en Cuarentena y Villa Guayacán, en Un jugador y Cooperativo.

**Lo que eligió**, en cuatro preguntas:
- Recuperar la última defensa: **su tecla la sigue sacando con 0** mientras quede una puesta; con 0 solo desmonta.
- Con la racha inicial alta se empieza con **un paquete de cada** explosivo y defensa ya ganados.
- **Todo una por toque, también las barricadas** (yo recomendaba dejar las barricadas en fila).
- En Cooperativo desmonta cualquiera, pero **vuelve a quien la puso**.

**Decidí yo, y se lo conté al entregar; si opina, manda lo que diga:** lo comprado por unidades no cambia lo que lleva en la mano; al gastar la última vuelve a la última arma de fuego, no a la pistola; las unidades se ven sobre la cabeza, en el recuadro de las balas, en la caja y en la pausa; ocho mejoras de munición (granada, claymore, carga, barril) no salen en la lista de esos mapas; una defensa dañada vuelve como nueva al recolocarla; los dibujos de las defensas en la caja.

**Why:** pidió que se gasten y se recuperen al desmontar, y que los demás mapas no cambien.

**How to apply:** unidades y precios en `PACKS` (`balance.ts`); así entraron el señuelo ([[senuelo]]) y el molotov ([[molotov]]); en `EXPLOSIVES` sale solo. Con más de ocho, el panel crece una fila y encoge las tarjetas solo si no cabe. La página «Refugios» de las instrucciones está llena: para sumar algo hay que recortar texto. `Arsenal.counts(id)` dice si algo va por unidades y `fill` suma un paquete. Los humos también van por unidades desde la Sesión 7 ([[apoyo-aereo-por-llamadas]]).
