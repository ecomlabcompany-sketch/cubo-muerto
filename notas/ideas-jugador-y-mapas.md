---
name: ideas-jugador-y-mapas
description: "Lectura del juego como jugador (2026-12-29): qué le falta a la partida, ideas de reglas y de mapas ordenadas por valor, los tres mapas nuevos (21-23) y qué queda para decidir"
metadata:
  type: project
---

Pidió pensar el juego como jugador y desarrollarlo con ideas nuevas para el juego y los mapas. Esta nota dice qué encontré, qué agregué ya y qué propongo. Nada de lo de «Ideas» está hecho salvo los tres mapas.

## Lo que veo como jugador

- **Los 18 primeros mapas son la misma partida con otra forma.** Mismas reglas, mismos tres enemigos, misma pregunta: aguantar oleadas. La variedad está en el trazado, no en lo que pasa dentro.
- **Economía solo en dos mapas.** Monedas, caja de armas y refugios existen únicamente en Cuarentena y Villa Guayacán. El resto se juega con el combo, y ahí no hay decisiones de gasto.
- **Solo tres enemigos** (`zombie`, `devil`, `convict`). Ninguno dispara ni explota ni corre ni llama a otros. A partir de cierta oleada, lo único que cambia es la cantidad.
- **Ninguna meta fuera de sobrevivir.** No hay objetivos, tiempo límite ni rescates. Una partida es «cuántas oleadas aguanto».
- **Ningún cambio de condiciones.** No hay noche, niebla, lluvia ni rondas con reglas distintas.
- **Duelo es el modo más pobre.** No tiene torretas, UZI, M16 ni minigun.
- **Lo único que se puede romper** son barricadas, autos, barriles y torretas. Ni puentes, ni puertas de metal, ni nada que cambie el mapa con el tiempo.

## Ideas de reglas, de la más barata a la más cara

1. **Modificadores de oleada** (cada 5 oleadas, o al azar): niebla (el radio de visión baja y el minimapa sigue igual), oleada silenciosa (los zombies solo siguen el ruido: los disparos y el señuelo mandan), sin cajas, solo pistola, o doble vida de enemigos con dinero doble. Es casi solo balance y una capa de oscurecimiento.
2. **Objetivos por mapa**, cada uno con su premio:
   - *Generador*: defender un punto 60 segundos; al terminar, monedas dobles por esa oleada.
   - *Suministros*: recoger tres cajas rojas en 90 segundos, antes de que se las lleven.
   - *Rescate*: un civil espera en el refugio; escoltarlo a la salida da un refuerzo gratis.
3. **Dos enemigos nuevos**, pensados para leerse a simple vista:
   - *Corredor*: rápido y frágil, aparece desde la oleada 6. Obliga a tener la pistola o la UZI a mano.
   - *Gordo*: lento y tanque; al morir explota con radio de 2 casillas sin dañar a los tuyos. Es el que obliga a alejar los refuerzos.
   - *Llamador*: grita y atrae zombies de todo el mapa. Es prioridad de caza, y el señuelo le responde.
4. **Jefes cada 10 oleadas**, distintos cada vez: uno que pone zombies a su alrededor, uno con escudo que solo cae por la espalda, y el preso gigante como el de la cima.
5. **Trampas del mapa**: un puente que se cae con un barril, un tren que cruza un carril cada 20 segundos, contenedores que caen de una grúa al pisar una zona marcada.
6. **Puertas con botón** (un interruptor en el mapa abre o cierra un paso): crea rutas que cambian durante la partida.
7. **Duelo completo**: torretas, UZI y minigun, y un mapa pensado solo para dos.

## Mapas nuevos: qué agregué hoy

- **21 · Patio de la cárcel** (tema `carbon`): cuatro celdas arriba, cada una con su caja, y un patio abierto con muretes. Las celdas son callejones sin salida: sirven para esconder una caja y también para quedar atrapado. Va con el preso gigante.
- **22 · Anillo** (tema `verde`): un bloque central con dos bocas y cuatro pilares en las esquinas. Se rodea el bloque en círculo; sirve para kitear con la AK-47 y la M16.
- **23 · Pista** (tema `azul`): una avenida larga con pilares en dos filas y salidas en los extremos. Casi no hay cobertura: es el mapa de la minigun, del cañón de riel y del Juggernaut.

Los tres pasan `npm test` (la prueba de mapas ahora espera 23) y `npm run build`.

## Mapas que propongo después

- **Metro abandonado** (`ciudad`): andenes angostos, un vagón atravesado en medio, el túnel como ruta de escape.
- **Puerto de grúas** (`ciudad`): contenedores que se caen con la trampa 5.
- **Alcantarillas** (`carbon`): pasillos de dos casillas, ideal para el molotov y el lanzallamas; el agua no cambia nada, solo la vista.
- **Cementerio** (`verde`): lápidas como cobertura y tumbas que se abren y sueltan zombies (oleadas nuevas).
- **Mercado de noche** (`ciudad`): puestos llenos de barriles; un solo disparo puede encadenar medio mapa.
- **Mina** (`carbon`): visión baja con lámpara; ideal para la niebla de la idea 1.

## Orden sugerido para desarrollar

1. Modificadores de oleada y Duelo completo: cambian mucho la experiencia sin tocar mapas.
2. Enemigos nuevos (Corredor y Gordo) y los objetivos Generador y Suministros.
3. Jefes y trampas de mapa, con el metro y el puerto como primeros mapas que las usen.

## Por decidir

- ¿Qué va primero: modificadores, enemigos nuevos o mapas nuevos?
- ¿Las trampas de mapa cuentan para el combo?
- ¿Los mapas con objetivo tienen récord aparte?
