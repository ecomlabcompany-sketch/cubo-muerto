---
name: botellas-de-gaseosa
description: "Sesión 8 del encargo de refugios y tienda, ya integrada el 2026-12-27: botellas de correr y de vida ×3; diseño elegido, qué no marcó, qué decidí yo y que nadie ha oído sus sonidos"
metadata:
  type: project
---

**Correr y revivir cambiaron después: [[ajustes-velocidad-m16-y-vidas]].** Va sobre [[apoyo-aereo-por-llamadas]], solo en Cuarentena y Villa Guayacán, en Un jugador y Cooperativo.

**Lo que eligió**, viendo tres diseños a tamaño real dentro del juego:
- Botella **A, Retornable** (vidrio de tienda, las tres iguales: limón para correr, fresa para vida, uva para revivir). Yo recomendaba la B, Cada una su forma; tampoco marcó la C, Tapón.
- Se bebe **ahí mismo** al comprarla; no ocupa tecla.
- Disparar corriendo **frena y dispara** (yo recomendaba que no disparara).
- **Iconos pequeños** bajo las monedas, siempre a la vista (yo recomendaba solo en caja y pausa, como con las armas).

**Venía pedido en su documento:** 2.000 y 2.500; una de cada una; beber tarda 1 segundo y detiene; doble de velocidad con dos toques, sin cansancio; vida de 100 a 300, llena al tomarla, sin chaleco.

**Decidí yo, y se lo conté al entregar; si opina, manda lo que diga:** al beber gira hacia la cámara, y pueden herirlo; los dos toques cuentan en 0,3 s de reloj, igual en cualquier velocidad del juego; se puede girar sin dejar de correr; las botellas se pierden al morir, también en Cooperativo; las cajas sueltas siguen curando 35; la barra de vida se parte en tres; corriendo deja atrás a sus refuerzos; polvo al correr.

**Why:** pidió botellas originales y sin marcas. Una aureola en la de revivir se descartó antes de mostrarla porque parecía una imagen religiosa.

**How to apply:** números en `SODA` y `SODA_PRICES` (`balance.ts`); reglas en `src/systems/sodas.ts` y `sprint` de `entities/players.ts`; el doble toque, en `Input.down`. La de revivir se vende desde la Sesión 9 ([[revivir]]). La página «Refugios» de las instrucciones está llena. **Nadie ha oído** `soda` (tapa, gas y tres tragos) ni `boost` (ya hizo efecto): solo medí que suenan al nivel de los demás. Ver [[comprobar-que-nada-mas-cambio]].
