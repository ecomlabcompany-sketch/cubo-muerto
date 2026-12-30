# CUBO MUERTO

Shooter de zombies en arenas, visto desde arriba, para 1 o 2 jugadores en el mismo teclado. Es un juego original: código, gráficos, tipografía, mapas y sonidos hechos desde cero, sin archivos externos.

## Jugar

Abre `dist/CUBO-MUERTO.html` con doble clic. No necesita internet ni instalación. Pensado para Chrome o Edge de escritorio.

| | Jugador 1 | Jugador 2 |
|---|---|---|
| Mover | Flechas | W A S D |
| Disparar / usar | tecla a la derecha del punto (`-` en teclado latinoamericano) | Espacio |
| Arma siguiente / anterior | `.` / `,` | E / Q |
| Recargar (mapas con refugios) | Mayús derecha | R |

`P` o `Esc` pausa y muestra las mejoras. `M` silencia. En **Un jugador** sirven los dos esquemas a la vez, y cada arma, defensa y refuerzo tiene su tecla (abajo). Ahí mismo, `Ctrl` + `F`, `G` o `H` ordena al FBI, a los soldados o al Juggernaut quedarse en su lugar; otra vez, y vuelven a seguirte. Lo de la tabla se puede reasignar en **Controles**. En los mapas con refugios, el botón de disparo también abre y cierra la puerta de uno, y abre su caja, estando al lado y mirándola. Con la botella de correr, dos toques a una dirección y mantenerla.

| Armas | | Defensas | | Refuerzos | |
|---|---|---|---|---|---|
| `1` | Pistola | `Z` | Barril | `F` | FBI |
| `2` | UZI | `X` | Barricada | `G` | Militares |
| `3` | Escopeta | `C` | Torreta | `H` | Juggernaut |
| `4` | AK-47 | `V` | Mortero | | |
| `5` | Granada | `B` | Lanzacohetes | | |
| `6` | Mina claymore | | | | |
| `7` | Lanzallamas | | | | |
| `8` | Cohete | | | | |
| `9` | Minigun | | | | |
| `0` | Cañón de riel | | | | |

**En Cuarentena y Villa Guayacán, contra zombies, tú escoges qué va del `1` al `0`:** armas de fuego, granadas, molotov, señuelos y minas. Empiezas con la pistola en el `1`, que no se mueve, y lo que consigues cae en la primera tecla libre. Se acomodan en cualquier caja de refugio o en la pausa, con **Teclas**. Defensas y refuerzos siguen en la suya.

Los números también valen en el teclado numérico. En los demás mapas, la carga remota no tiene tecla propia: se llega a ella con las de arma siguiente y anterior, que recorren todo en ese mismo orden, con la carga después del riel. El orden y las teclas están en `WEAPON_LIST`, en `src/config/weapons.ts`.

- **Un jugador** y **Cooperativo**: sobrevive a las oleadas. Cada baja sube el combo, y el combo desbloquea 18 armas y 73 mejoras. En Cuarentena y Villa Guayacán, todas se compran con monedas, y también la M16, el molotov y el señuelo.
- **Duelo**: pantalla dividida, gana quien llegue primero a la meta de bajas.

Opciones, controles y récords se guardan solo en ese navegador.

## Compilar

Requiere Node 20 o superior.

```
npm install
npm run dev      # desarrollo en http://localhost:5317
npm test         # pruebas automáticas
npm run build    # genera dist/CUBO-MUERTO.html
```

## Cambiar el equilibrio

Todos los números están en `src/config/balance.ts`, comentados: vida, velocidades, daño, cadencias, torretas, apoyo, combo, monedas, precios, cajas, oleadas y dificultades. Los hitos del combo están en `src/config/milestones.ts` y los colores en `src/config/palette.ts`. Después, `npm run build`.

## Agregar un mapa

Crea un archivo de texto en `src/world/maps/`, por ejemplo `21-mi-mapa.txt`. El número define el orden y el resto del nombre identifica sus récords.

```
nombre: Mi Mapa
tema: verde
---
#####EEE#####
#...........#
#..+..1..o..#
#.....2..+..#
#...........#
#####EEE#####
```

| Símbolo | Significado |
|---|---|
| `#` | muro |
| `.` | suelo |
| `o` | barril |
| `+` | caja |
| `1` `2` | aparición de cada jugador |
| `E` | entrada de enemigos, siempre en el borde |
| espacio | exterior del mapa |

Temas: `verde`, `azul`, `carbon`, `ciruela` y `ciudad`. `npm test` revisa que esté cerrado, conectado y completo; la prueba espera 20 mapas, así que actualiza ese número en `tests/maps.test.ts`.

Los muros sueltos se dibujan solos según su tamaño: 1×1 es un dado, 2×1 una ficha de dominó, 2×2 un cubo con letra y el resto, cajas de cartón.

### Mapas de ciudad

Con `tema: ciudad`, `#` es el muro de cuarentena y hay más símbolos. El suelo que queda debajo de un auto, una caja o un edificio se deduce del que lo rodea, y los carriles se pintan solos en toda calle de 4 a 10 casillas de ancho.

| Símbolo | Significado |
|---|---|
| `.` `=` | calle y paso peatonal |
| `,` `;` `_` `:` | acera, plaza, patio y pasto |
| `*` `'` | callejón de piedra y césped de cancha |
| `a` `t` `p` `m` `q` | auto, taxi, patrulla, ambulancia y auto quemado. Ocupan dos casillas: la letra y, delante, `<` `>` `^` o `v` según hacia dónde miren (`a>`, `<t`) |
| `A` `B` · `T` `S` · `C` `D` | edificio, tienda y casa. Cada una tiene dos letras para poder pegar dos sin que se unan |
| `H` `P` `M` `G` | hospital, comisaría, mercado y taller |
| `K` `L` · `W` · `U` · `N` | contenedor, camión militar, bus y basura |
| `J` `X` `V` `Y` | barrera, sacos de arena, torre y carpa (médica en la plaza, militar en lo demás) |
| `R` `F` `I` | árbol (cuatro en cuadro hacen uno grande), monumento y semáforo |

Arriba, junto al nombre, hay dos datos opcionales que sirven en cualquier tema: `minimapa: sí` y `duelo: 40`, la mayor distancia del rival a la que se reaparece en Duelo.

### Mapas con piezas

Un mapa de ciudad puede tener una segunda sección, separada por otra línea `---`, con un renglón por cosa: su nombre, su lugar (`columna,fila`), su tamaño y sus datos. Así está hecha Villa Guayacán:

```
barrio B3 "Mercado callejero" suelo=mercado 43,94 10x21 ; 53,86 46x29
comercio 44,108 8x5 pisos=2 color=cielo letrero=PESCADERÍA
taxi 127,66 mira=arriba giro=14        // un comentario
```

Las piezas y su tamaño normal están en `src/world/pieces.ts`; quién las dibuja, en `src/render/villa/catalog.ts`. Con `estilo: real` arriba, junto al nombre, el mapa entero usa el dibujo realista de `src/render/villa/`, como las dos ciudades de hoy; sin él sale en cartón, como una maqueta. Si algo se encima o está mal escrito, el juego dice en qué línea.

Junto a `estilo: real` caben estos datos. Hoy solo los usa Cuarentena; una ciudad sin ellos queda como Villa Guayacán.

| Dato | Qué hace |
|---|---|
| `muro: 20` | altura del muro de la orilla, en unidades |
| `doble línea: 5` | desde cuántas casillas de ancho lleva doble línea amarilla una calle; lo normal son 6 |
| `variedad: 40396` | cinco versiones de cada cosa pequeña (árboles, carpas, contenedores, sacos, torres), con otros daños y otras manchas. El número las reparte, y también los colores de los autos: si al mover algo `npm test` encuentra dos iguales juntos, se prueba con otro |
| `carga: completa` | el suelo de toda la ciudad se pinta una sola vez y queda guardado comprimido. No es para ciudades enormes |
| `adelanto: 5` | cuántas casillas se adelanta el dibujo a lo que se ve; lo normal son 12. Menos es menos memoria |

**Refugios.** Con estos renglones, una ciudad tiene edificios en los que se entra. Solo existen contra zombies: en Duelo el mapa queda como está dibujado. Hoy los tienen Cuarentena y Villa Guayacán.

```
refugio armas 9,2 8x7      // qué guarda (armas, explosivos o apoyo), su esquina y su tamaño
inicio 58,40 60,41         // dónde empieza cada jugador cuando hay refugios
```

La puerta queda en medio de la pared de abajo. Lo que haya en su lugar, o en las tres casillas frente a la puerta, se quita solo; si tapa una caja, el juego avisa. `npm test` revisa el mapa con refugios y sin ellos.

**Retocar Villa Guayacán.** Se edita `src/world/maps/20-villa-guayacan.txt`; sus barrios están en los renglones `barrio`. No le cambies el nombre: identifica los récords.


**Retocar Cuarentena.** Se edita `src/world/maps/19-cuarentena.txt`, y tampoco se le cambia el nombre. El plano de letras decide qué hay y dónde. La segunda sección solo trae los barrios, los árboles en flor y lo que va pintado en el piso, que no estorba ni a quien camina ni a las balas. Sus construcciones están en `src/render/cuarentena/`: `buildings.ts` (edificios, tiendas y casas), `fronts.ts` (fachadas y letreros), `police.ts` (comisaría), `public.ts` (hospital, mercado y taller) y `street.ts` (contenedores, barreras en columna, basura, bus y monumento). Cada una conserva la altura que tenía en cartón: son los números de `RISE`, en `src/render/city/structures.ts`. `npm test` vigila esas alturas, que nada de lo pintado estorbe y que no queden juntos dos autos, árboles o carpas idénticos.

| Pieza | Datos |
|---|---|
| `comercio` | `estilo` (`vidrio`, `viejo`, `oficinas`, `popular`), `pisos`, `color`, `letrero`, `avisos=PAN+TINTO` |
| `vecindad` · `casas` | `n`, `pintadas` (porcentaje), `pisos`, `aviso` · `n` |
| `apartamentos` | `pisos`, `muro`, `mural` con `parte` y `lado`, `balcones=1`, `fuego`, `sabana`, `azotea` |
| `contencion`, `escalera` | `mural`: `colibri`, `jaguar`, `ojo`, `guacamaya`, `barrio`, `puno`, `calavera`, `serpiente`, `condor`, o `letras` con `texto` |
| `gradas` · `pilon` | `lado`, `colores`, `letrero`, `tablero`, `marcador`, `luces=1` · `letrero` |
| `autobus`, `tanqueta`, `convoy`, `contenedor` | `giro` en grados, `estado` (`quemado` o `quemada`), `color`; la tanqueta, `torreta` |
| `combate` · `barricada`, `alambre`, `escombros` · `aviso` | `sangre=0` · `n` · `texto` |
| `pintada` · `hollin` · `cascotes` | en el piso: `texto`, letras blancas gastadas · `fuerza`, de 0 a 1 · trozos de pared, sin choque |

Con `semilla=n`, dos piezas pintadas en el piso con las mismas medidas salen distintas. `florece amarillo 8,2 ; 64,9` no es una pieza: pone en flor los árboles `R` del plano que estén en esas casillas, de `amarillo` o `rosa`.

Un edificio asoma casi una casilla hacia arriba: deja dos casillas detrás. Sus dibujos corren en otros hilos: no pueden usar `document`, `window` ni `Math.random`.

## Modo depuración

Añade `?debug=1` a la dirección: fijar multiplicador, sumar dinero, dar armas y botellas, invocar enemigos, invulnerabilidad, ver colisiones y campo de flujo, y contador de fps. Con `&seed=123` la partida se repite igual. Una partida modificada desde ahí no cuenta para récords.

## Decisiones de diseño

- **Aspecto y mapas propios.** El mundo es una maqueta de cartón sobre un tapete de corte, menos las dos ciudades, que son realistas. Las 23 arenas tienen trazado y concepto originales, de sala pequeña a ciudad entera.
- **Cubos redondeados:** todo lo que se dibuja tiene las esquinas suaves; las letras, los menús y el marcador, no. Cuánto se redondea cada cosa son números sueltos: `ROUND` y `SPOT` en `src/render/blocks.ts` (figuras, y sus ojos, botones y manchas), `CORNER` en `src/render/walls.ts` (cajas, dominós y dados), `corner` en `src/render/city/paint.ts` (ciudad de cartón) y `BEVEL` en `src/render/villa/mesh.ts` (objetos de las dos ciudades). Un bloque con `round: 0` queda en punta. Los dibujos por cuadritos, como las letras FBI o el camuflaje, van con `pixels()`, que solo redondea las puntas de la mancha entera. Las figuras no se trazan en el lienzo: sus píxeles se calculan uno por uno (`src/render/raster.ts`, y `deep.ts` para el preso gigante), que con tantas curvas resulta más rápido.
- **Manchas del suelo:** la sangre, las marcas de las explosiones, las quemaduras y los restos duran 60 segundos, cada una con su propio reloj, y se desvanecen en los últimos 5. Lo que ya viene pintado en el mapa se queda. Se cambia con `LASTS` y `FADES` en `src/render/decals.ts`.
- **Munición infinita.** Un arma conseguida ya no se agota, aunque en los mapas con refugios hay que recargarla; las cajas siguen dando las que falten. Se cambia con `AMMO.infinite` en `src/config/balance.ts`: en `false` vuelve la munición limitada.
- **Curva de cada dificultad.** Cada una tiene su propio ritmo de aparición y crecimiento, ajustado con partidas simuladas.
- **Sin daño propio:** tus armas y tus explosiones nunca te hieren, en ningún modo. En Cooperativo tampoco hieren al compañero, y las balas lo atraviesan. En Duelo, el rival recibe el 75 % de tus explosiones. La única excepción es el fuego de un molotov, que quema a cualquiera.
- **De quién es una explosión:** de quien la detonó, con toda la cadena de barriles que provoque. Si a un barril lo revienta un enemigo, es de quien lo colocó. Los del mapa que detona un enemigo no son de nadie y hieren con el 40 % (`EXPLOSION.mapBarrelFactor`).
- **UZI:** la primera arma que se gana, en ×2, con el dibujo, el sonido y los números que tuvo antes de que llegara la AK-47. Tiene tres mejoras: fuego rápido en ×7, largo alcance en ×12 y daño doble en ×19. En Duelo no existe.
- **AK-47:** dispara un poco más lento que la UZI, pero cada bala pega más y llega más lejos: en total hace un tercio más de daño.
- **M16:** la de los soldados, en manos del jugador. Cada toque suelta una ráfaga de tres balas; mantener el botón no encadena otra. Cada bala pega y llega como la de la AK-47, y comparte todas sus mejoras, pero entre una ráfaga y otra pasan al menos 0,55 segundos: hace cerca de 20 % menos daño por segundo. Un toque dado hasta 0,25 segundos antes de tiempo no se pierde: sale en cuanto pueda (`BURST.early`). Solo se compra: no sale en el combo ni en las cajas sueltas, y en Duelo no existe. La de los soldados no cambió. Sus números están en `WEAPONS.m16` y `BURST`.
- **Minigun:** se gana en ×93 y es la misma del Juggernaut: 40 de daño, 10 balas por segundo y 12 casillas de alcance, así que un zombie cae con dos. Mientras se dispara, se camina al 65 % (`PLAYER.minigunSpeed`). Gana largo alcance en ×101 y daño doble en ×107; la del Juggernaut nunca mejora. En Duelo no existe.
- **Lanzallamas:** chorro de 4 casillas que atraviesa grupos y hace estallar barriles. Lo detienen los muros, pero no tus barricadas, y no daña ninguna defensa. Los zombies siguen ardiendo 2,5 segundos y caen carbonizados. El diablo recibe la mitad, no queda ardiendo y puede seguir atacando; en los mapas con refugios es inmune. Sus números están en `WEAPONS.flamethrower` y `FLAME`.
- **Lanzallamas en Duelo:** el rival recibe el 20 % y se apaga en un segundo. Sirve para presionar, no para matar de un toque.
- **Barriles y zombies:** si un barril tapa el único paso, los zombies lo golpean hasta que estalla.
- **Barricadas:** solo las rompen los zombies, los diablos, los presos gigantes y las explosiones que provoque un enemigo con un barril o un auto del mapa. Los disparos de los jugadores y de sus equipos las atraviesan sin dañarlas, y también el fuego del lanzallamas. El cohete del jugador es la excepción: estalla al tocarlas, sin romperlas. Para quitar una, se mira con otra en la mano y se mantiene el botón 0,6 segundos, como con las torretas; en Cooperativo cada quien puede quitar también las del compañero.
- **Barricadas en Duelo:** cada uno atraviesa las suyas y choca con las del rival, y solo el rival las rompe a tiros. Cada uno quita únicamente las suyas.
- **Torretas:** no hay límite de cuántas se colocan ni se quedan sin balas. Torreta (el enemigo más cercano), mortero (el grupo más apretado, por encima de los muros) y lanzacohetes (primero los diablos y los presos gigantes). Sus bajas cuentan para el combo y el puntaje. Cada una se pone con una pulsación; manteniendo el botón frente a ella, se desmonta.
- **Qué las amenaza:** un zombie o un preso gigante a menos de 4 casillas de una torreta, o un diablo a menos de 9, va a romperla si le queda más cerca que su presa. El diablo aplasta lo que pisa y las balas de torreta no lo aturden: solo las tuyas.
- **Tus explosiones no rompen tus defensas** ni las de tu compañero. En Duelo, las del rival sí.
- **Sin torretas en Duelo:** ni salen en las cajas ni figuran en su lista de mejoras.
- **Apoyo en helicóptero:** hay tres granadas de humo, y las tres salen también en las cajas. La violeta se gana en ×28 y trae a tres agentes del FBI; la amarilla, en ×46, a tres soldados; la blanca, en ×99, al Juggernaut. Se lanzan como un arma más y vuelves solo a la que llevabas. Donde sueltan humo llega el helicóptero, y bajan por tres cuerdas o, el Juggernaut, colgado de un cable. No hay límite: cada granada trae más. En los mapas con refugios no salen por racha ni en cajas sueltas: se compran, y cada una es una sola llamada. En Duelo no existen. Sus números están en `SUPPORT`, `AGENT`, `BODIES`, `SQUAD_GUNS` y `WEAPONS.minigun`.
- **Soldados:** visten el uniforme de Beto, pieza por pieza, y siguen las mismas reglas que los agentes. Solo cambia el arma: una M16 con el daño, el alcance y el ritmo de la AK-47 sin mejoras, repartidos en ráfagas de tres. Nunca mejora.
- **Juggernaut:** un blindado negro, solo, con una minigun calibre .50. Un zombie cae con dos balas, que no lo atraviesan; dispara diez por segundo y llega a 12 casillas: 2,4 veces el daño de la M16. Tiene 300 de vida, el triple que los demás, y las cajas le devuelven 35 como a todos. Baja despacio y disparando, y mientras cuelga nada lo toca. Camina más lento que tú, pero si corres te alcanza; busca primero a los diablos y, si queda muy lejos, deja de pelear para volver contigo.
- **Quedarse o seguir:** en Un jugador, `Ctrl` más la tecla de su granada. Si alguno de ese equipo te sigue, todos se plantan donde están; quienes ya cuidaban un punto no se mueven, y así cubres varios. Si ya están todos quietos, vuelven contigo. En su puesto llevan un escudo junto al nombre, disparan a lo que se acerque, ceden unos pasos si los rodean y regresan. Los que siguen en el helicóptero o colgados del cable no reciben la orden.
- **Ctrl + W:** cierra la pestaña y ninguna página lo puede impedir. Si pasa en plena partida, el navegador pregunta antes.
- **Agentes:** tienen la misma vida que el jugador y la pistola del inicio, siempre sin mejoras. Van con quien los pidió, a dos o tres casillas y repartidos a su alrededor. Retroceden si los rodean, se cuidan más si están heridos y se curan cuando su jefe abre una caja. Sus bajas cuentan para el combo y el puntaje.
- **A quién persiguen los enemigos:** zombies, diablos y presos gigantes van por quien tengan más cerca caminando, en todo el mapa: un jugador, un agente, un soldado o el Juggernaut valen lo mismo. Solo cambian de presa si otra les queda más cerca por una casilla y media, y golpean a quien se les atraviese. Un señuelo sonando puede más que todos ellos, menos con el preso gigante. Como el equipo que te escolta te rodea, casi siempre van primero por él. Sus números están en `HUNT`.
- **Oleadas:** entran por todos los accesos a la vez, uno por cada acceso en cada tanda, menos por los que un jugador tenga a menos de 5 casillas. Sus números están en `WAVES` y `DIFFICULTY`.
- **Preso gigante:** un zombie enorme de overol naranja, con bozal de hierro y cadenas rotas, que camina encorvado sobre los puños. Tiene 3.600 de vida, seis veces la del diablo, y cada golpe quita 18, el triple que el de un zombie. Camina más lento que el más lento de ellos, pero nada lo frena: ni las balas, ni el Juggernaut, ni una explosión. Las defensas las rompe a golpes, no las aplasta. Sale desde el nivel 7, uno más cada cuatro niveles y hasta cinco por oleada: en Principiante, en la oleada 7; en Intermedio, en la 4; en Experto y Pesadilla, desde la primera. La opción «Diablos» no lo quita.
- **Golpe del preso gigante:** levanta los dos puños y los descarga una vez por segundo. En el último instante ya no se arrepiente: si te apartas a tiempo, dan en el suelo. Al perder cada tercio de su vida se le rompe el overol y se le abren heridas. Muere de rodillas y luego de cara, vale 3.000 puntos y deja una caja al deshacerse. Sus números están en `CONVICT` y `WAVES`; su figura, en `src/render/bozal.ts`, y sus movimientos, en `src/render/convict-moves.ts`.
- **Refugios:** tres edificios en Cuarentena y tres en Villa Guayacán, uno de armas, uno de explosivos y uno de apoyo aéreo, cada uno con su baúl, su color y su icono en el minimapa. Los tres venden, y en los tres se acomodan las teclas. Al entrar se quita el techo y se ve el cuarto, y lo de afuera se sigue viendo. Se puede estar adentro sin límite: la oleada continúa. Las ventanas están tapiadas, así que desde adentro no se dispara hacia afuera. Adentro y frente a la puerta no se coloca nada.
- **Puerta de un refugio:** empieza cerrada. Cerrada es un muro más: no la rompen ni la atraviesan las balas, las explosiones, el fuego del diablo ni el preso gigante. Al abrirla se pasa de una vez; al cerrarla tarda un tercio de segundo, y empuja afuera a los zombies y diablos que estén en el marco, y a los tuyos hacia el lado desde donde la cierras. Al preso gigante no lo mueve: con él en el marco, no cierra. Sus números están en `REFUGE`.
- **Monedas:** solo en los mapas con refugios, en Un jugador y Cooperativo. Se empieza con 500, o con las que se escojan antes de jugar, y cada baja paga: 50 por zombie, 120 por diablo y 250 por preso gigante, también las de torretas, refuerzos, barriles y fuego. Cada 10 bajas seguidas dan 200 más; si la mecha del combo se consume y el multiplicador baja, la cuenta vuelve a cero. En Cooperativo cada quien tiene su dinero y cobra lo suyo, la racha es de los dos y el premio lo cobran ambos; lo que no mató nadie, como un barril del mapa que revienta un enemigo, se reparte. Sus números están en `MONEY`.
- **Monedas iniciales:** se escriben en la pantalla donde se escogen el personaje y el mapa, debajo del nombre del mapa, de 0 a 999.999 (`MONEY.max`). La casilla solo aparece en los mapas con refugios, en Un jugador y Cooperativo; ahí la vista previa se encoge para hacerle lugar. En Cooperativo es la misma cantidad para los dos, completa para cada uno. El récord cuenta con cualquier cantidad. Se conserva al reintentar y al cambiar de mapa, pero no se guarda: al abrir el juego vuelve a 500. La casilla está en `src/ui/money-field.ts`.
- **Caja de armas:** UZI 750, escopeta 1.000, M16 2.000, AK-47 2.500, lanzallamas 4.000, cohete 5.000, minigun 7.500 y cañón de riel 9.000 (`PRICES`). Se abre con el botón de disparo, al lado y mirándola, y la partida no se detiene. Mientras está abierta el jugador se queda quieto: las teclas de moverse escogen, la de disparo compra o levanta un arma para cambiarla de tecla, y cualquiera de las de cambiar de arma la cierra. En Un jugador también basta con señalar un arma y pulsar un número. Lo que se compra queda en la mano. Las reglas están en `src/systems/shop.ts` y el panel, en `src/ui/counter.ts`.
- **Caja de explosivos:** granada, molotov, señuelo, mina claymore, carga remota, barril y barricada, de a 3 unidades por 600, 750, 1.000, 900, 1.200, 600 y 400; torreta, mortero y lanzacohetes, de a 1 por 1.500, 2.500 y 3.000 (`PACKS`). Funciona igual que la de armas, pero cada compra suma unidades, sin tope, y no cambia lo que llevas en la mano.
- **Caja de apoyo aéreo:** la granada de humo del FBI por 2.000, la de los militares por 3.500 y la del Juggernaut por 8.000 (`CALLS`). Cada compra es una sola llamada de helicóptero, y se pueden juntar las que se quiera. Se lanzan igual que siempre, con `F`, `G` y `H`; al soltarla se vuelve a lo que se llevaba en la mano, también con la última. Bajo techo no sale y no se gasta. En Cooperativo cada quien compra las suyas y el equipo escolta a quien lo llamó.
- **Botellas de gaseosa:** en esa misma caja, después de los humos: correr por 2.000, vida ×3 por 2.500 y revivir por 3.000 (`SODA_PRICES`). Al comprar una se cierra la caja y el jugador la bebe ahí mismo, de cara a la cámara: durante 1 segundo no se mueve ni dispara, y pueden herirlo. Su efecto dura hasta que muera, y solo se puede tener una de cada una, menos la de revivir, que se toma cuantas veces se quiera, una por una: cada botella es una vida. Las activas se ven pequeñas debajo de las monedas, y con dos o más vidas, cuántas quedan. En Cooperativo cada quien tiene las suyas. Los números están en `SODA`; las reglas, en `src/systems/sodas.ts`, y el dibujo, en `src/render/sodas.ts`.
- **Revivir:** quien muere habiendo bebido esa botella vuelve a los 3 segundos (`SODA.revive`) en el refugio de armas, con 100 de vida. Conserva el dinero, la pistola y las mejoras del combo, y pierde las armas, los explosivos, las defensas sin colocar, los humos y las otras botellas. Cada muerte gasta una sola de revivir: con 25 se vuelve 25 veces. Lo que ya estaba puesto en el mapa sigue ahí y sigue siendo suyo: con su tecla se desmonta una torreta o una barricada, y una carga remota pendiente queda en el `2` para detonarla. Se pueden comprar sin límite. Mientras vuelve, la oleada no se detiene. En Un jugador, sin la botella, es el fin de la partida.
- **Revivir en Cooperativo:** con la botella se vuelve a los 3 segundos junto al compañero, porque los dos comparten la pantalla; si él también cayó, en el refugio de armas. Sin ella se vuelve en la siguiente oleada junto al compañero, con media vida, la pistola y el dinero. La partida termina cuando los dos están caídos y ninguno va a volver. Las reglas están en `src/modes/survival.ts`.
- **Los refuerzos de quien revive:** se quedan cuidando el sitio donde murió, con el escudo junto al nombre, y también los que venían en el helicóptero, donde bajen. Quienes ya cuidaban otro punto no se mueven. En Un jugador se les llama con `Ctrl` + `F`, `G` o `H` desde cualquier parte; en Cooperativo, su jefe los recoge al pasar a menos de 4 casillas (`AGENT.recall`). En Cooperativo, sin la botella, se van con el compañero hasta que su jefe vuelva.
- **Correr:** dos toques a una misma dirección en 0,3 segundos de reloj, y mantenerla: un 50 % más rápido que caminando, sin cansarse (`SODA.speed`). Se puede girar sin parar; termina al soltar todas las direcciones o al disparar, que frena y dispara a la vez. Con el botón de disparo apretado no se empieza a correr. Los refuerzos no corren tanto y se quedan atrás hasta que uno pare.
- **Vida ×3:** de 100 a 300, y queda llena al terminar de beberla. La barra se parte en tres tramos, uno por cada vida normal. Las cajas sueltas curan lo mismo de siempre, 35.
- **Explosivos y defensas por unidades:** solo en los mapas con refugios, en Un jugador y Cooperativo; en los demás siguen infinitos. Cada toque usa una, también las barricadas. Las que quedan se ven sobre la cabeza, en el recuadro de las balas, en las cajas y en la pausa, igual que las llamadas de los refuerzos. Al gastar la última se vuelve a la última arma de fuego que se llevaba, que no dispara hasta soltar el botón.
- **Molotov:** una botella con el trapo encendido. Solo existe en los mapas con refugios, en Un jugador y Cooperativo, y solo se consigue comprándola. Pasa por encima de todos, se rompe a 4,5 casillas o contra el primer muro y deja en el piso un fuego de 4 casillas de ancho que dura 5 segundos. El zombie que lo toca arde hasta morir, en unos 3 segundos. El preso gigante arde mientras lo pisa y 5 segundos más, con la mitad del daño. A los jugadores y a los refuerzos, sean de quien sean, les quita 20 de vida por segundo, y solo mientras lo pisan. No tiene mejoras, y dos fuegos encimados queman como uno. Sus números están en `WEAPONS.molotov` y `MOLOTOV`; sus reglas, en `src/weapons/molotov.ts`, y la botella y las llamas, en `src/render/molotov.ts`.
- **Hasta dónde llega ese fuego:** lo detienen los muros, los autos y las puertas cerradas; si se cierra una puerta, lo corta. Pasa por debajo de barricadas y torretas sin dañarlas, revienta los barriles y calienta los autos y los surtidores hasta que estallan.
- **El diablo y el fuego:** en los mapas con refugios es inmune. Ni el molotov ni el lanzallamas lo hieren, lo encienden o lo aturden.
- **Los refuerzos y el fuego:** no pisan el de un molotov. Lo rodean, esperan en la orilla a que se apague o, si les cae encima, salen corriendo por lo más corto (`src/entities/shun.ts`).
- **Señuelo:** un tití de peluche que toca los platillos, con tres barras de dinamita en la mochila. Se lanza como la granada, cae sentado y suena 5 segundos, contados desde que toca el suelo; después estalla igual que ella, con las mismas mejoras y sin herir a los tuyos. Mientras suena, los zombies y los diablos que lo tengan a 12 casillas o menos, contadas caminando, sueltan a quien perseguían y van a rodearlo: solo golpean a quien se les atraviese en el camino, y los diablos no lanzan fuego. El preso gigante no le hace caso. Con varios sonando, cada quien va al que le quede más cerca. Nada lo rompe ni adelanta su explosión, y si cae sobre un auto o una defensa, queda a su lado. Solo existe en los mapas con refugios, en Un jugador y Cooperativo, y solo se consigue comprándolo. Sus números están en `DECOY`; su dibujo y sus movimientos, en `src/render/titi.ts`.
- **Desmontar por unidades:** la torreta o la barricada vuelve al inventario de quien la puso, aunque la quite su compañero, y al ponerla otra vez está como nueva. Con 0 unidades, su tecla la sigue sacando mientras quede una puesta: así se puede recuperar la última.
- **Recarga:** solo en los mapas con refugios, en Un jugador y Cooperativo. Cada arma de fuego tiene su cargador y su tiempo: pistola 12 y 1 s, UZI 32 y 1,5 s, escopeta 8 y 2,5 s, AK-47 y M16 30 y 2 s, lanzallamas 100 pulsos y 3 s, cohete 1 y 2 s, minigun 200 y 4 s, cañón de riel 3 y 2,5 s (`MAGAZINES`). Recarga sola al vaciarse o con la tecla de recargar, y mientras tanto no dispara, pero se camina normal. Al cambiar de arma la recarga queda en pausa y sigue donde iba al volver a sacarla. La cadencia no cambió. Las mejoras de munición agrandan el cargador al doble y al cuádruple desde la siguiente recarga: con ellas el cohete dispara 2 o 4 seguidos. Las reglas están en `src/weapons/reload.ts`.
- **Balas en pantalla:** abajo a la izquierda, con un arma de fuego en la mano: su nombre, las balas que le quedan y una barra que se vacía al disparar y se llena, en ámbar, al recargar. En Cooperativo, el Jugador 2 la tiene a la izquierda y el 1 a la derecha.
- **Recarga de los refuerzos:** en esos mapas, los agentes y los soldados llevan los cargadores de la pistola y de la M16, sin mejoras. Recargan al vaciarlos y también si pasan 1,2 segundos sin nadie a la vista (`AGENT.calmReload`). No muestran ninguna señal. El Juggernaut no recarga nunca, y las torretas tampoco.
- **Teclas que se escogen:** hay nueve libres, del 2 al 0, y si se llenan lo nuevo queda guardado sin tecla hasta que se le haga lugar. Las de arma siguiente y anterior recorren lo equipado en ese orden y, después, las defensas y los refuerzos, que en Cooperativo no tienen otra forma de sacarse. En Cooperativo los números no eligen arma: ahí el lugar es solo el orden.
- **El combo donde las armas se compran:** solo da mejoras, 65 de las 73, que esperan a que compres el arma. Las otras ocho son las de munición de granada, claymore, carga y barril, que por unidades no harían nada: no salen en la lista. En Experto y Pesadilla se empieza con un paquete de cada explosivo y defensa que su combo inicial ya había ganado y con una llamada de cada refuerzo: el FBI en Experto; el FBI y los militares en Pesadilla.
- **Cajas sueltas en esos mapas:** curan, también al equipo, y dan la UZI o la escopeta que falte. Con las dos, solo curan. Las que dejan los diablos y los presos gigantes son iguales.
- **Enemigos con la puerta cerrada:** si todas sus presas están encerradas, caminan hasta la zona y la recorren cada uno por su lado, sin amontonarse en la puerta (`src/entities/roam.ts`). Apenas se abra, o si alguien quedó afuera, vuelven a perseguir.
- **Equipos de apoyo y refugios:** entran contigo, menos los que tienen la orden de quedarse. Si cierras con alguno afuera, pelea junto a la puerta hasta que la abras. Bajo techo no se puede lanzar una granada de humo, y se conserva.
- **Qué hiere a un agente:** solo los golpes de los enemigos, el fuego del diablo y el de un molotov. Nunca tus balas ni una explosión, venga de donde venga. A cambio, sus balas no aturden al diablo ni dañan barriles o autos, y atraviesan las barricadas sin dañarlas. Las del Juggernaut sí lo aturden y revientan barriles y autos.
- **Quiénes bajan:** primero Díaz, Tanaka y Rossi, o Mora, Novak y Okoro. Si alguno sigue en pie, viene otra persona; son nueve en cada equipo y no se repiten mientras queden libres.
- **Varios helicópteros:** si pides dos en el mismo lugar, sean del equipo que sean, el segundo espera a que se vaya el primero. El que tapa a un jugador se vuelve translúcido.
- **Beto, Toro y Lupe:** el soldado, el comando y la agente del FBI. Los tres son originales y, como los demás personajes, solo cambian por fuera. Lupe lleva las letras FBI, pero no el escudo oficial.
- **Cuarentena:** la primera ciudad, el mapa 19. Mide 116×80 casillas, el doble de superficie que Tierra de Nadie, y tiene minimapa. Los zombies entran solo por las orillas, por todos los accesos: los más lejanos tardan uno o dos minutos en llegar. Contra zombies, la partida empieza en la avenida del centro, lejos de los tres refugios; en Duelo, junto al retén del oeste. Nació de cartón y desde diciembre de 2026 tiene el dibujo realista de Villa Guayacán: nada cambió de lugar, de tamaño ni de altura, y lo nuevo del piso va pintado. De sus 74 árboles, 19 son guayacanes en flor. Los semáforos están apagados.
- **Villa Guayacán:** el mapa 20, una ciudad latinoamericana después de una evacuación que fracasó. Mide 160×116 casillas, el doble que Cuarentena, con ocho barrios. Es de aspecto realista y de día, como Cuarentena; los personajes, los zombies y las armas son los mismos. Contra zombies, la partida empieza en la plaza central; en Duelo, en el retén del oeste. El estadio está vacío a propósito: es grande, tiene solo dos puertas y sirve de base para tus defensas. Que siga así lo vigila `tests/villa.test.ts`.
- **Gasolinera de Villa Guayacán:** los surtidores y el tanque se portan como los autos, y basta uno para que vuele todo. La del tanque es la explosión más grande del juego. Sus números están en `GAS`.
- **Dibujo en otros hilos:** otros núcleos del procesador van pintando lo que está por verse (`src/render/workshop.ts`), para que la partida no se detenga: el suelo y los edificios de las dos ciudades, y las posturas de los jugadores, los zombies, los diablos, los equipos de apoyo, los helicópteros, las torretas, el señuelo y el molotov con sus llamas (`src/render/poses.ts`). Empiezan en el menú, con el último mapa elegido. Si al darle a Jugar aún falta algo de lo que se verá en una de las dos ciudades, se espera con una barra; en los demás mapas, lo que no alcance a llegar se pinta en el momento. De Cuarentena se adelanta además todo lo que no se ve: los autos y el suelo, que queda guardado comprimido (unos 24 MB) y se abre al acercarse. Mientras se juega, ese trabajo de fondo usa un solo hilo, y lo que está por verse va primero. Si el navegador no lo permite, todo se dibuja en el hilo de la partida. Si la postura exacta de un jugador no ha llegado, se ve un instante la más parecida. En esos otros hilos el navegador no suaviza el borde de los recortes (`clip`): una ciudad de cartón devuelve a la página lo que los use, y ningún dibujo nuevo debe usarlos; para eso están las formas de `src/render/shapes.ts` y, en las ciudades realistas, `slab`, `soft` y `nip` de `src/render/villa/masonry.ts`. Las posturas del preso gigante se pintan igual, en un hilo aparte y en todos los mapas: cada una cuesta unos milisegundos y hacen falta decenas por segundo.
- **Autos:** a tiros humean, arden y estallan como un barril más grande, y encienden a los de al lado. Aguantan unas cinco balas. El chasis quemado se queda: sigue dando cobertura y no abre ni cierra pasos. Detienen los disparos, menos los de tus torretas y el cañón de riel. Si los revienta un enemigo, hieren al jugador con el 30 %. Sus números están en `CAR`.
- **Octavio Mesa:** el arriero paisa. Como los demás personajes, solo cambia por fuera. Lleva el carriel en la cadera izquierda, al revés de lo usual, porque en la derecha lo taparía el brazo del arma.
- **Cambio automático:** al recibir la UZI, la AK-47 o la escopeta con la pistola en la mano, el jugador pasa a esa arma. Al estrenar la AK-47 también se pasa desde la UZI. Con las demás no, para no disparar un cohete sin querer.
- **Duelo:** cada vida empieza solo con la pistola. Nadie puede matarse solo, así que las bajas nunca restan.
- **Teclas repetidas:** al reasignar una tecla ya usada, las dos acciones la intercambian y se avisa.
- **Toda la ventana:** la partida llena la ventana, sea cual sea su forma, sin bordes negros. Todo conserva su tamaño, así que en una pantalla ancha se ve más mapa a los lados: un tercio más en 16:9. Si el mapa no alcanza para llenarla, la cámara se acerca lo justo. Con F11 se oculta el navegador.
- **Menús:** van en una caja de 640×480, siempre entera y centrada, y el cartón sigue de orilla a orilla.
- **Cooperativo a lo ancho:** nadie puede alejarse de su compañero más allá de la orilla de la pantalla, así que en una ventana ancha se pueden separar más. Los récords comparten tabla con los de antes, aunque ver más mapa ayude un poco.
- **Resolución:** el dibujo interno llega hasta 1440 píxeles de alto; en pantallas 4K el navegador amplía el resto.

## Estructura

`core/` bucle, teclado, audio, guardado · `config/` datos y números · `world/` mapas, colisión y navegación · `entities/` jugadores, agentes, enemigos y proyectiles · `weapons/` armas, torretas, explosiones y apoyo · `systems/` combo, desbloqueos, cajas, refugios, dinero y compras · `modes/` reglas de cada modo · `render/` dibujo (`render/villa/`, el estilo realista de las dos ciudades; `render/cuarentena/`, las construcciones de Cuarentena; `render/city/`, la ciudad de cartón y las medidas de cada construcción; `render/refuge/`, los refugios) · `ui/` pantallas · `debug/` panel de depuración · `tests/` pruebas
