---
name: apoyo-aereo-por-llamadas
description: "Sesión 7 del encargo de refugios y tienda, ya integrada el 2026-12-27: caja de apoyo aéreo, cada humo es una sola llamada; qué venía pedido, qué decidí yo y dónde engancha la sesión 8"
metadata:
  type: project
---

Va sobre [[explosivos-por-unidades]], solo en Cuarentena y Villa Guayacán, en Un jugador y Cooperativo. No hizo falta preguntarle nada.

**Venía pedido en su documento:** humo FBI 2.000, militares 3.500, Juggernaut 8.000; cada compra es una sola llamada; se lanzan como siempre con F, G y H; ya no salen por racha. Sin tope de compra.

**Decidí yo, y se lo conté al entregar; si opina, manda lo que diga:**
- En Experto se empieza con una llamada del FBI, y en Pesadilla con una del FBI y una de los militares: sale de lo que eligió en las sesiones 2 y 4 (empezar con lo que la racha inicial ya había ganado).
- Al lanzar la última se vuelve a lo que llevaba en la mano, aunque sea una granada o una defensa, no a la última arma de fuego.
- Las llamadas que quedan se ven donde las demás unidades, y en la pausa los refuerzos tienen su fila al lado de las defensas.
- La página «Refugios» de las instrucciones se reacomodó y quedó llena hasta el borde.

**Why:** quiere que nada fuerte sea gratis en esos mapas, y que los demás no cambien.

**How to apply:** precios en `CALLS` (`balance.ts`); `BUNDLES` (`weapons.ts`) junta `PACKS` y `CALLS`, y `AIR_SUPPORT` es lo que vende la caja. Las botellas de la sesión 8 ya van en esa misma caja ([[botellas-de-gaseosa]]): cinco fichas en dos columnas, y caben seis sin encoger. En esos mapas los hitos de la racha son solo mejoras (65), y los dibujos del Juggernaut se adelantan al comprarlo (`stock`, en `render/support.ts`). Pruebas en `tests/air-support.test.ts`. Ver [[apoyo-en-helicoptero]], [[soldados-m16]], [[juggernaut]] y [[comprobar-que-nada-mas-cambio]].
