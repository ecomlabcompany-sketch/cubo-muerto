---
name: monedas-y-caja-de-armas
description: "Sesión 2 del encargo de refugios y tienda, ya integrada el 2026-12-27: monedas, racha, caja de armas con M16 y teclas 1 a 0 a gusto del jugador; qué eligió, qué decidí yo, dónde enganchan las sesiones que faltan y que nadie ha oído sus sonidos"
metadata:
  node_type: memory
  type: project
  originSessionId: 8fe4f126-f3b2-4764-986a-c97b5f3153e3
  modified: 2026-12-27T10:19:05.354Z
---

El encargo es `CEREBRO\prompts\desarrollo\cubo-muerto-refugios-y-tienda.md`; él abre cada sesión por separado, a veces antes de que termine la anterior. **La Sesión 2 quedó en el juego el 2026-12-27**, sobre [[refugios]].

**La M16 y los precios de los fusiles cambiaron después: [[ajustes-velocidad-m16-y-vidas]].**

**Lo que eligió**, en cuatro preguntas:
- Racha en Cooperativo: **una para los dos**; el premio de +200 lo cobran ambos y cada baja, quien la hizo.
- Las 10 bajas seguidas se cortan **cuando se apaga la mecha** y el × baja.
- Qué llevas en cada tecla se ve **solo en la caja y en la pausa**: contra mi recomendación, no quiso una fila en pantalla. No añadirla por cuenta propia (importa en las sesiones 3 y 4, que piden indicador de balas y unidades).
- Con Intermedio, Experto y Pesadilla **se empieza con** los explosivos, defensas y humos que su racha inicial ya había ganado.

**Decidí yo, y se lo conté al entregar; si opina, manda lo que diga:** lo comprado queda en la mano; las cajas sueltas dan la que falte de UZI y escopeta; las defensas y los refuerzos siguen en el recorrido de arma siguiente y anterior, porque en Cooperativo no hay otra forma de sacarlos; una baja de nadie se reparte entre los dos; la M16 conserva el ritmo total de la AK-47; con las nueve teclas llenas lo nuevo queda guardado; la caja se abre mirándola, como la puerta; las tres cajas sirven para acomodar teclas; el panel es la tapa del baúl, con su color; en Cooperativo el Jugador 2 va a la izquierda y el 1 a la derecha; página «Refugios» en las instrucciones.

**Dinero medido con las fórmulas, sin premios de racha:** en Principiante quedan 1.700 al terminar la oleada 1 y 5.300 en la 3, y todo el catálogo (31.750) alcanza en la 10; en Experto, 5.110 en la 1 y todo en la 6.

**Why:** pidió que las armas se compren y que lo demás del juego no cambie en nada.

**How to apply:** lo que vende cada caja es `GOODS` en `src/systems/shop.ts`: los explosivos ya venden ([[explosivos-por-unidades]]), y la de apoyo, los humos ([[apoyo-aereo-por-llamadas]]). `World.milestones` decide qué hitos valen en la partida, y `giveStartingKit` da lo que la racha inicial ya había ganado: sigue haciendo falta aunque ya todo se venda. `hurtEnemy` y `scorchEnemy` reciben `by`, quien cobra. `Arsenal.keys` es null en los mapas sin refugios. Nadie ha oído los sonidos `carbine` (M16 del jugador), `buy` y `bonus`: preguntarle. Ver [[teclado-uzi-y-minigun]], [[soldados-m16]] y [[comprobar-que-nada-mas-cambio]].
