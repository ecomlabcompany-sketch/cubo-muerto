---
name: ajustes-velocidad-m16-y-vidas
description: "Ajustes del 2026-12-27 tras probar la tienda, ya integrados: correr 25 % menos, M16 a 2.000 con una ráfaga por toque, AK-47 a 2.500 y botellas de revivir sin límite; qué eligió y qué decidí yo"
metadata:
  type: project
---

Los pidió después de jugar con [[monedas-y-caja-de-armas]], [[botellas-de-gaseosa]] y [[revivir]]. Donde esas notas digan otra cosa, vale esta.

**Lo que pidió:** correr 25 % más lento (de 300 a 225; caminar es 150); M16 en ráfagas; precios intercambiados: M16 2.000 y AK-47 2.500; botellas de revivir infinitas, cada una una vida (25 botellas, 25 veces).

**Lo que eligió**, en cuatro preguntas:
- M16: **una ráfaga de tres por toque**; mantener el botón no encadena (yo recomendaba mantenerlo con pausa clara).
- Fuerza: cada bala igual que la AK-47, cerca de 20 % menos por segundo, y **las dos con alcance de 8,5** (esto lo añadió él; antes la M16 llegaba a 10).
- Botellas de revivir: **una por una**, la caja se cierra con cada una (yo recomendaba comprar varias y un solo trago).
- Al morir se gasta una vida y se pierde lo demás, como antes, también correr y vida ×3.

**Decidí yo, y se lo conté al entregar; si opina, manda lo que diga:** un toque dado hasta 0,25 s antes de tiempo no se pierde; la M16 va antes que la AK-47 en la caja, por precio; con dos o más vidas se ve «×N» junto a la botella, bajo las monedas; el precio de revivir sigue en 3.000 siempre.

**Why:** probó y sintió el correr muy rápido y la M16 como fuego continuo, porque la pausa entre ráfagas era de 0,3 s.

**How to apply:** `WEAPONS.m16.rate`, `BURST.early`, `PRICES` y `SODA.speed` en `balance.ts`; `Arsenal.pulled` guarda el toque; `Player.sodas` es un Map con cuántas lleva, y `stacks` dice cuál suma. La M16 de los soldados no cambió. En la caja la descripción solo tiene dos renglones y la página «Refugios» cinco: medir los textos con una captura. Ver [[comprobar-que-nada-mas-cambio]].
