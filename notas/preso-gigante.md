---
name: preso-gigante
description: "Zombie gigante (preso fugado, overol naranja): eligió la B, Bozal, ya integrada el 2026-12-25; sus 16 respuestas, qué no marcó, qué decidí yo y que nadie ha oído sus sonidos"
metadata:
  node_type: memory
  type: project
  originSessionId: 669d1c6a-fd01-4282-a99e-ffaee88dfe11
  modified: 2026-12-26T00:51:22.903Z
---

El 2026-12-25 pidió un zombie «un poco más grande que el demonio rojo», con el triple de su vida, más lento que cualquier zombie y con el triple del daño de un zombie normal, en el mismo estilo de los zombies y el demonio. Pidió 3 variantes y que le hiciera todas las preguntas antes. Respondió 16 en cuatro tandas, viendo una lámina de bocetos con tamaños y cuerpos.

**Eligió la B, Bozal** (contra mi recomendación, que era la C) y ese mismo día quedó en el juego, con sus pruebas y en las instrucciones. La A y la C se borraron el 2026-12-26 ([[fluidez-y-otros-hilos]]).

- **Cuerpo:** musculoso en las tres. **Quién era:** solo marcó preso fugado. **Uniforme:** naranja en las tres; cambian el corte, la cabeza y las cadenas.
- **De la cárcel:** grilletes con cadenas rotas y bozal de hierro. **No** marcó bola de hierro ni reja.
- **Tamaño:** 15 % más alto que el demonio. **Crudeza:** algo más que los zombies.
- **Camina distinto en cada variante:** A pisa firme, B como gorila sobre los puños, C cojea con la cadena arrastrada.
- **Golpe:** dos puños desde arriba, 18 de daño, uno por segundo. **Nada lo frena.** Rompe las defensas a golpes de 18, no las aplasta.
- **Aparición:** desde el nivel 7, uno más cada 4 niveles, tope 5 por oleada.
- **Detalles:** se le nota el daño a 2/3 y 1/3 de vida, y rugido propio al entrar. **No** marcó barra de vida ni pisadas que retumban: no ponerlas.
- **Muerte:** de rodillas y luego de cara, con polvo. **Premio:** una caja y 3000 puntos. **De las tres elige una**, y solo esa entra al juego.

**Vida doblada el 2026-12-26:** de 1.800 a 3.600, seis veces la del diablo (ya no el triple), igual en todas las dificultades y modos. Eligió dejar lo demás como estaba: 3000 puntos y una caja, heridas en cada tercio (2.400 y 1.200) y hasta 5 por oleada.

**Why:** quiere un trabajo «impecable», con el diseño y los movimientos justo como lo imagina, y elegir viéndolo en acción.

**Decidí yo, sin preguntarle:** camina a 26; el lanzacohetes y el mortero lo buscan primero, igual que al diablo; la opción «Diablos» apagada no lo quita; punto naranja en el minimapa; su caja sale cuando termina de deshacerse; si te apartas en el último instante, los puños dan en el suelo. En las instrucciones compacté la página de enemigos para que cupiera una quinta fila.

**How to apply:** si pide retocarlo, los números están en `CONVICT` y `WAVES` de `balance.ts`, la figura en `src/render/bozal.ts` y los movimientos en `convict-moves.ts`. El cuerpo de choque no puede pasar de 17 unidades de radio: con 22 no entra en Telaraña ni en media Tres en Raya. Nadie ha oído sus sonidos (rugido, golpe y muerte): preguntarle. Sus posturas las pinta un hilo aparte (`easel`, en `workshop.ts`): pintarlas dentro de la partida lo dejaba a saltitos en su pantalla de 30 Hz, y calcular sus cadenas de golpe detenía el juego 200 ms. Mismo método que [[juggernaut]] y [[comprobar-que-nada-mas-cambio]].
