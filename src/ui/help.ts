/** Instrucciones en siete páginas, con los controles vigentes. */
import { SQUADS } from '../config/agents';
import { BODIES, COMBO, CONVICT, CRATE, DECOY, DIFFICULTY, MONEY, SODA } from '../config/balance';
import { MILESTONES } from '../config/milestones';
import { BONE, GREEN, GREY, INK, KRAFT, PLAYER_COLORS, RED } from '../config/palette';
import type { SmokeId, SquadId, TurretId, WeaponId } from '../config/types';
import { AIR_SUPPORT, ARMORY, BUNDLES, DEFENSE_IDS, EXPLOSIVES, infoOf, isPack, isSmoke, isSoda, isTurret, priceOf, REFUGE_ONLY, SMOKE_IDS, SODAS, SQUAD_OF, TURRET_IDS, WEAPON_INFO, WEAPON_LIST } from '../config/weapons';
import { TAU } from '../core/math';
import { ACTIONS } from '../core/input';
import type { Sprite } from '../core/screen';
import { type Airlift, createEnemy, type Enemy } from '../entities/entities';
import type { Block } from '../render/blocks';
import { drawCoin, grouped } from '../render/coin';
import { aircraft, LOOKS, member } from '../render/squads';
import { drawPosed, nearest } from '../render/raster';
import type { Pose } from '../render/parts';
import { Convicts } from '../render/convict';
import { character, devil, STANDING, zombie } from '../render/figures';
import { blockText } from '../render/font';
import { drawGear } from '../render/gear';
import { drawRotors, tiltOf } from '../render/helicopter';
import { Props } from '../render/props';
import { headingOf } from '../weapons/airlift';
import type { App } from './app';
import { matPatch, paintBackdrop } from './art';
import { CREW } from './loadout';
import { UiScreen } from './screen';
import { Button, Choices, keycap, label, paragraph, sticker } from './widgets';

type Page = 'controls' | 'combo' | 'weapons' | 'defenses' | 'support' | 'enemies' | 'refuges';

const DEFENSE_HELP = {
  sentry: 'Disparo rápido contra el enemigo más cercano que tenga a la vista.',
  mortar: 'Bombardea al grupo más apretado, incluso detrás de los muros. No alcanza lo que tiene pegado.',
  launcher: 'Cohetes de largo alcance en línea recta. Busca primero a diablos y presos gigantes.',
} as const satisfies Record<TurretId, string>;

/** Quiénes bajan con cada granada y con qué arma. */
const SMOKE_HELP = {
  smoke: 'Humo violeta. Tres agentes del FBI con la pistola del inicio. Primero, Díaz, Tanaka y Rossi.',
  armySmoke: 'Humo amarillo. Tres soldados con M16, con la fuerza de la AK-47. Primero, Mora, Novak y Okoro.',
  juggernaut: 'Humo blanco. Un blindado con minigun: frena al diablo y revienta autos y barriles.',
} as const satisfies Record<SmokeId, string>;
/** Tamaño de cada helicóptero en su recuadro. */
const SMOKE_CRAFT = { fbi: 0.62, army: 0.47, heavy: 0.5 } as const satisfies Record<SquadId, number>;

/** Separación entre las fichas de la caja de apoyo aéreo, más juntas que las demás para dejar texto al lado. */
const BESIDE = { pitch: 60 };

export class HelpScreen extends UiScreen {
  private page: Page = 'controls';
  private props: Props | null = null;
  /** El preso gigante de la página de enemigos. Se empieza a preparar al abrir las instrucciones. */
  private readonly convicts = new Convicts(Math.min(3, this.app.screen.scale));
  private readonly inmate: Enemy = Object.assign(createEnemy(), { kind: 'convict', turn: TAU / 4 });

  constructor(app: App) {
    super(app);
    this.widgets = [
      new Choices<Page>(196, 30, 420, 28, [
        { value: 'controls', label: 'Controles' }, { value: 'combo', label: 'Combo' },
        { value: 'weapons', label: 'Armas' }, { value: 'defenses', label: 'Defensas' }, { value: 'support', label: 'Apoyo' },
        { value: 'enemies', label: 'Cajas y enemigos' }, { value: 'refuges', label: 'Refugios' },
      ], () => this.page, (p) => { this.page = p; }),
      new Button(486, 414, 130, 34, 'Volver', () => this.back(), { primary: true }),
    ];
    this.setFocus(this.widgets[0]);
  }

  back(): void {
    this.app.pop();
  }

  protected paint(ctx: CanvasRenderingContext2D): void {
    this.convicts.work(false);
    paintBackdrop(ctx, this.app.screen);
    blockText(ctx, 'Instrucciones', 24, 51, 17, { color: INK, maxWidth: 158 });
    sticker(ctx, 20, 72, 600, 330);
    if (this.page === 'controls') this.controls(ctx);
    else if (this.page === 'combo') this.combo(ctx);
    else if (this.page === 'weapons') this.weapons(ctx);
    else if (this.page === 'defenses') this.defenses(ctx);
    else if (this.page === 'support') this.support(ctx);
    else if (this.page === 'enemies') this.enemies(ctx);
    else this.refuges(ctx);
    label(ctx, '← → cambian de página', 24, 436, 12, '#5a3a20');
  }

  private controls(ctx: CanvasRenderingContext2D): void {
    const { bindings } = this.app.store;
    paragraph(ctx, 'Disparas hacia donde miras y miras hacia donde caminas. No se apunta con el ratón. Al quedarte quieto conservas la última dirección. En los mapas con refugios, dispara junto a la puerta de uno para abrirla o cerrarla.', 38, 94, 560, 13.5);
    for (const player of [0, 1] as const) {
      const x = 38 + player * 290;
      ctx.fillStyle = PLAYER_COLORS[player];
      ctx.fillRect(x, 140, 6, 16);
      blockText(ctx, `Jugador ${player + 1}`, x + 14, 154, 12.5, { color: INK });
      const key = (code: string, kx: number, ky: number, w = 34): void => keycap(ctx, this.app.keys.get(code), kx, ky, w, 26);
      const b = bindings[player];
      key(b.up, x + 48, 170);
      key(b.left, x + 10, 200);
      key(b.down, x + 48, 200);
      key(b.right, x + 86, 200);
      label(ctx, 'Mover', x + 66, 246, 12, GREY, 'center');
      ACTIONS.slice(4).forEach(({ id, label: name }, i) => {
        keycap(ctx, this.app.keys.get(b[id]), x + 138, 162 + i * 25.4, 62, 22);
        label(ctx, name, x + 206, 177 + i * 25.4, 11.5, INK, 'left', 600, 74);
      });
    }
    ctx.fillStyle = 'rgba(27,23,20,0.14)';
    ctx.fillRect(38, 266, 564, 1);
    const list = (ids: readonly WeaponId[], between: string): string => ids.map((id) => this.app.keys.ofWeapon(id)).join(between);
    const rows: [string, string][] = [
      ['1 - 9, 0', 'Elegir arma directamente (solo en Un jugador)'],
      [list(DEFENSE_IDS, '  '), 'Defensas: barril, barricada, torreta, mortero y lanzacohetes (solo en Un jugador)'],
      [list(SMOKE_IDS, '  '), 'Refuerzos: FBI, militares y Juggernaut (solo en Un jugador)'],
      [`Ctrl + ${list(SMOKE_IDS, ' / ')}`, 'Tu equipo se queda en ese punto o vuelve a seguirte (solo en Un jugador)'],
      ['P', 'Pausa y lista de mejoras. También con Esc o al cambiar de ventana'],
      ['M', 'Silenciar el sonido'],
    ];
    rows.forEach(([k, text], i) => {
      keycap(ctx, k, 38, 269.5 + i * 18.7, 92, 16.5);
      label(ctx, text, 140, 282 + i * 18.7, 12.5, INK);
    });
    label(ctx, 'En Un jugador puedes usar cualquiera de los dos esquemas. Cámbialos en Controles.', 38, 395, 11.5, GREY);
  }

  private combo(ctx: CanvasRenderingContext2D): void {
    let y = paragraph(ctx, 'Cada baja sube el multiplicador y llena la mecha que rodea el número. Si la mecha se consume, el multiplicador baja un nivel. Cuanto más alto llegas, más rápido se quema.', 38, 98, 560, 13.5);
    y += 8;
    const weapons = MILESTONES.filter((m) => !m.upgrade).length;
    const cards: [string, string][] = [
      ['100 × combo', 'por cada zombie'], ['1000 × combo', 'por cada diablo'], ['3000 × combo', 'por cada preso gigante'],
      [`${MILESTONES.length} hitos`, `${weapons} armas y ${MILESTONES.length - weapons} mejoras`],
    ];
    cards.forEach(([big, small], i) => {
      const x = 38 + i * 142;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.roundRect(x, y, 134, 54, 4);
      ctx.fill();
      blockText(ctx, big, x + 67, y + 28, 12, { align: 'center', color: i === 3 ? GREEN : BONE, maxWidth: 120 });
      label(ctx, small, x + 67, y + 45, 11.5, '#c8bca6', 'center');
    });
    y += 82;
    blockText(ctx, 'Lo que ganas no se pierde', 38, y, 13, { color: RED });
    y = paragraph(ctx, 'La primera vez que el combo llega a un número con premio, consigues un arma o una mejora para toda la partida, aunque después baje. Las mejoras de la misma familia se reemplazan. En la pausa está la lista completa.', 38, y + 21, 560, 13.5);
    y += 14;
    blockText(ctx, 'Empezar más arriba', 38, y, 13, { color: RED });
    const starts = [DIFFICULTY.intermediate, DIFFICULTY.expert, DIFFICULTY.nightmare].map((d) => `×${d.multiplier}`);
    paragraph(ctx, `Intermedio empieza en ${starts[0]}, Experto en ${starts[1]} y Pesadilla en ${starts[2]}, con sus premios activos. Las armas tendrás que sacarlas de las cajas, y la horda llega mucho más fuerte. Al inicio la mecha espera ${COMBO.startGrace} segundos.`, 38, y + 21, 560, 13.5);
  }

  private weapons(ctx: CanvasRenderingContext2D): void {
    const { next, prev } = this.app.store.bindings[1];
    WEAPON_LIST.filter((w) => w.id !== 'barricade' && !REFUGE_ONLY.includes(w.id) && !isTurret(w.id) && !isSmoke(w.id)).forEach((w, i) => {
      const x = 34 + (i % 2) * 290;
      const y = 80 + Math.floor(i / 2) * 53;
      matPatch(ctx, x, y, 56, 48, '#33756a', 14);
      this.holding(ctx, w.id, x + 26, y + 42);
      blockText(ctx, w.name, x + 66, y + 15, 11, { color: INK, maxWidth: 160 });
      if (w.key) keycap(ctx, this.app.keys.get(w.key), x + 244, y, 24, 18);
      else keycap(ctx, `${this.app.keys.get(next)} / ${this.app.keys.get(prev)}`, x + 226, y, 42, 18);
      paragraph(ctx, w.help, x + 66, y + 30, 204, 11.5, '#4e4538', 1.24);
    });
  }

  private holding(ctx: CanvasRenderingContext2D, weapon: WeaponId, x: number, y: number): void {
    // La minigun es mucho más larga que las demás: más pequeña y un poco atrás para que quepa entera.
    const [scale, back] = weapon === 'minigun' ? [0.8, 8] : [0.98, 0];
    drawPosed(ctx, `tito${weapon}`, () => character('tito', weapon, STANDING), x - back, y - back, TAU / 8, { scale, outline: 1.2 });
  }

  private get art(): Props {
    return (this.props ??= new Props(Math.min(3, this.app.screen.scale)));
  }

  /** Copia un dibujo de la partida, ampliado. */
  private sprite(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, k = 1.3): void {
    ctx.drawImage(s.image, x - s.ax * k, y - s.ay * k, s.w * k, s.h * k);
  }

  private defenses(ctx: CanvasRenderingContext2D): void {
    const props = this.art;
    const text = '#4e4538';
    const barricade = WEAPON_INFO.barricade;
    matPatch(ctx, 34, 82, 112, 66, '#33756a', 17.5);
    [0, 1, 2].forEach((i) => this.sprite(ctx, props.barricade(i, 0, 0, false), 56 + i * 34, 130, 0.98));
    blockText(ctx, barricade.name, 160, 97, 13, { color: INK });
    keycap(ctx, this.app.keys.ofWeapon('barricade'), 578, 82, 24, 18);
    paragraph(ctx, 'Cierra el paso a los enemigos, que la golpean hasta romperla. Tus disparos la atraviesan sin dañarla; solo tus cohetes chocan. Para quitar una, mírala con otra en la mano y mantén el botón de usar.', 160, 116, 442, 12.5, text, 1.3);

    TURRET_IDS.forEach((id, i) => {
      const info = WEAPON_INFO[id];
      const x = 34 + i * 194;
      matPatch(ctx, x, 162, 180, 78, '#33756a', 17.5);
      this.sprite(ctx, props.shadow(21), x + 80, 224, 1.3);
      this.sprite(ctx, props.turretBase(id, false), x + 90, 216, 1.3);
      this.sprite(ctx, props.turretHead(id, TAU / 4 + Math.sin(this.time * 0.8 + i) * 1.1, 0, false), x + 90, 216, 1.3);
      blockText(ctx, info.name, x, 261, 11.5, { color: INK, maxWidth: 148 });
      keycap(ctx, this.app.keys.ofWeapon(id), x + 156, 247, 24, 18);
      paragraph(ctx, DEFENSE_HELP[id], x, 278, 180, 12, text, 1.28);
    });
    ctx.fillStyle = 'rgba(27,23,20,0.14)';
    ctx.fillRect(34, 330, 568, 1);
    paragraph(ctx, 'Coloca todas las torretas que quieras: no se quedan sin balas y sus bajas suben tu combo. Los enemigos que pasan cerca van a romperlas, así que protégelas con barricadas. Para quitar una, mírala con cualquier torreta en la mano y mantén el botón de usar. En Duelo no aparecen.', 34, 349, 568, 12.5, INK, 1.32);
  }

  private support(ctx: CanvasRenderingContext2D): void {
    const text = '#4e4538';
    SMOKE_IDS.forEach((id, i) => {
      const { name } = WEAPON_INFO[id];
      const squad = SQUAD_OF[id];
      const x = 34 + i * 194;
      matPatch(ctx, x, 82, 180, 92, '#33756a', 17.5);
      this.helicopter(ctx, squad, x, 82, 180, 92);
      const people = SQUADS[squad].slice(0, 3);
      people.forEach((_, k) => {
        // La minigun es larga: el Juggernaut va solo y un poco más arriba.
        const [px, py] = people.length > 1 ? [106 + k * 29, 142 + (k === 1 ? 5 : 0)] : [132, 130];
        const turn = nearest(Math.sin(this.time * 0.8 + k + i) * 0.5, 20);
        drawPosed(ctx, `${squad}${k}:${turn}`, () => member(squad, k, STANDING), x + px, py, TAU / 4 - 0.35 + turn, { scale: 0.96, outline: 1.2 });
      });
      blockText(ctx, name, x, 192, 11, { color: INK, maxWidth: 116 });
      label(ctx, `×${MILESTONES.find((m) => m.weapon === id)!.at}`, x + 148, 192, 12.5, RED, 'right', 700);
      keycap(ctx, this.app.keys.ofWeapon(id), x + 156, 178, 24, 18);
      paragraph(ctx, SMOKE_HELP[id], x, 209, 180, 11.5, text, 1.26);
    });
    ctx.fillStyle = 'rgba(27,23,20,0.14)';
    ctx.fillRect(34, 252, 568, 1);

    const facts: [string, string][] = [
      ['Te escoltan', 'Se reparten a tu alrededor, disparan a lo que se acerca y retroceden si los rodean.'],
      ['Aguantan', `${BODIES.fbi.maxHealth} de vida, y el Juggernaut ${BODIES.heavy.maxHealth}. Solo los hieren los enemigos, nunca tus armas. Las cajas los curan.`],
      ['Quédense ahí', 'Cuidan ese punto, con un escudo junto al nombre. Otra vez, y te siguen. Solo en Un jugador.'],
    ];
    facts.forEach(([title, body], i) => {
      const x = 34 + i * 194;
      blockText(ctx, title, x, 271, 11.5, { color: INK, maxWidth: 180 });
      paragraph(ctx, body, x, 287, 180, 11.5, text, 1.26);
    });
    keycap(ctx, 'Ctrl', 422, 327, 36, 18);
    label(ctx, '+', 467, 340, 12, INK, 'center', 700);
    SMOKE_IDS.forEach((id, i) => keycap(ctx, this.app.keys.ofWeapon(id), 476 + i * 29, 327, 24, 18));
    paragraph(ctx, 'Pide todo el apoyo que quieras: cada granada trae su helicóptero. Al lanzarla vuelves solo al arma que llevabas. Sus armas nunca mejoran, pero sus bajas suben tu combo. En Cooperativo cada jugador tiene su equipo; en Duelo no hay apoyo.', 34, 361, 568, 11.5, INK, 1.25);
  }

  /** Los mapas donde las armas se compran. */
  private refuges(ctx: CanvasRenderingContext2D): void {
    const text = '#4e4538';
    let y = paragraph(ctx, 'Contra zombies, en Cuarentena y Villa Guayacán todo se compra. Eliges con cuánto empiezas.', 38, 95, 564, 12.5, INK, 1.3);
    const pays: [number, string][] = [[MONEY.kill.zombie, 'por zombie'], [MONEY.kill.devil, 'por diablo'], [MONEY.kill.convict, 'por preso gigante'], [MONEY.bonus, `cada ${MONEY.streak} bajas seguidas`]];
    y -= 3;
    pays.forEach(([amount, why], i) => {
      const x = 38 + i * 142;
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.roundRect(x, y, 138, 32, 4);
      ctx.fill();
      drawCoin(ctx, x + 17, y + 16, 9);
      blockText(ctx, i === 3 ? `+${amount}` : String(amount), x + 32, y + 14.6, 9.5, { color: i === 3 ? '#ffcf4a' : BONE });
      label(ctx, why, x + 32, y + 26.8, 10.5, '#c8bca6', 'left', 600, 102);
    });
    y += 48;
    for (const [title, goods] of [['Caja de armas', ARMORY], ['Caja de explosivos', EXPLOSIVES], ['Caja de apoyo aéreo', [...AIR_SUPPORT, ...SODAS]]] as const) {
      blockText(ctx, title, 38, y, 10.5, { color: RED });
      // Hasta ocho van holgados; con más, las fichas se angostan y las unidades suben al lado del dibujo.
      const support = goods.length === AIR_SUPPORT.length + SODAS.length;
      const pitch = support ? BESIDE.pitch : Math.min(71, 568 / goods.length);
      const tight = pitch < 64;
      goods.forEach((id, i) => {
        const [x, top, w] = [38 + i * pitch, y + 6, pitch - 4];
        ctx.fillStyle = KRAFT.light;
        ctx.beginPath();
        ctx.roundRect(x, top, w, 45, 4);
        ctx.fill();
        label(ctx, !isSoda(id) && isSmoke(id) ? CREW[id] : infoOf(id).short, x + w / 2, top + 10.5, 9.6, INK, 'center', 800, w - 6);
        drawGear(ctx, id, x + (tight && isPack(id) ? 21 : w / 2), top + 22.5, tight ? 32 : 52, 18, 0.95);
        drawCoin(ctx, x + (tight ? 9 : 10), top + 38.5, 4.2);
        label(ctx, grouped(priceOf(id)), x + (tight ? 15.5 : 16.5), top + 42, 10.5, INK, 'left', 800);
        if (isPack(id)) label(ctx, `×${BUNDLES[id].units}`, x + w - 5, top + (tight ? 26.5 : 42), 10.5, RED, 'right', 800);
      });
      y += 63.5;
    }
    const { keys, store } = this.app;
    const schemes = store.bindings.map((b) => keys.get(b.fire)).join(' o ');
    const reload = [...store.bindings].reverse().map((b) => keys.get(b.reload)).join(' o ');
    // Lo del apoyo es poco: a su derecha queda lugar para explicar cómo se compra.
    const beside = 38 + (AIR_SUPPORT.length + SODAS.length) * BESIDE.pitch + 6;
    paragraph(ctx, `Verde, armas; rojo, explosivos; azul, apoyo. Frente a la caja, disparar (${schemes}) la abre: moverte escoge, disparar compra y cambiar de arma cierra.`, beside, y - 63.5, 602 - beside, 10.6, text, 1.17);
    paragraph(ctx, `Lo comprado cae en la primera tecla libre del 1 al 0; lo acomodas en una caja o en la pausa. Las armas se recargan solas o con ${reload}. Las botellas se beben al comprarlas y duran hasta que mueras. Correr: toca dos veces una dirección y mantenla. Revivir: cada una es una vida y vuelves a los ${SODA.revive} segundos con la pistola, tu dinero y tus mejoras; tus refuerzos cuidan donde caíste hasta que los llames. Una defensa desmontada vuelve a quien la puso. El señuelo atrae enemigos y estalla a los ${DECOY.life} segundos. El molotov quema a todos, menos al diablo.`, 38, y - 1, 564, 10.6, text, 1.17);
  }

  /** El helicóptero de un equipo, flotando en la mitad izquierda de un recuadro. */
  private helicopter(ctx: CanvasRenderingContext2D, squad: SquadId, x: number, y: number, w: number, h: number): void {
    const { craft } = LOOKS[squad];
    const scale = SMOKE_CRAFT[squad];
    const lift = { squad, side: 1 } as Airlift;
    const flight = { x: 0, y: 0, height: 24 + Math.sin(this.time * 2.4) * 1.6, pitch: nearest(Math.sin(this.time * 1.7) * 0.02, 250), roll: 0 };
    const blink = Math.floor(this.time * 2.6) % 2 === 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    // Centrado entre la nariz y la cola, no en su rotor.
    ctx.translate(x + 48 + ((craft.reach.tail - craft.reach.nose) / 2) * scale, y + 66);
    ctx.scale(scale, scale);
    ctx.fillStyle = 'rgba(8,12,14,0.26)';
    ctx.beginPath();
    ctx.ellipse(-26, 16, craft.reach.tail * 0.62, craft.reach.tail * 0.22, 0.18, 0, TAU);
    ctx.fill();
    drawPosed(ctx, `nave${squad}${blink}:${flight.pitch}`, () => aircraft(squad, blink, 1, []), 0, -flight.height * 0.8, headingOf(lift), { outline: 1.4, ...tiltOf(flight) });
    drawRotors(ctx, craft, lift, flight, this.time, 1);
    ctx.restore();
  }

  /** Camina en su sitio con los mismos dibujos de la partida. */
  private convict(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    const { convicts, inmate } = this;
    inmate.walk = this.time * CONVICT.speed;
    convicts.update(0, [inmate], 1, () => 0);
    const sprite = convicts.sprite(inmate);
    if (sprite) this.sprite(ctx, sprite, x, y, 1);
  }

  /** Un enemigo que camina en su sitio, de frente. */
  private walker(ctx: CanvasRenderingContext2D, name: string, make: (pose: Pose) => Block[], step: number, x: number, y: number): void {
    const phase = nearest(((step % TAU) + TAU) % TAU, 6);
    drawPosed(ctx, `${name}:${phase}`, () => make({ ...STANDING, moving: true, step: phase }), x, y, TAU / 4, { scale: 1 });
  }

  private enemies(ctx: CanvasRenderingContext2D): void {
    const props = this.art;
    const row = (i: number, title: string, text: string, draw: (cx: number, cy: number) => void): void => {
      const y = 80 + i * 64.5;
      matPatch(ctx, 34, y, 92, 56, '#33756a', 14);
      draw(80, y + 48);
      blockText(ctx, title, 140, y + 11.5, 11.5, { color: INK });
      paragraph(ctx, text, 140, y + 26, 462, 11.5, '#4e4538', 1.2);
    };
    row(0, 'Cajas', `Curan ${CRATE.heal} de vida y dan un arma al azar entre las desbloqueadas, con la munición completa. Vuelven al mismo lugar a los ${CRATE.respawn} segundos.`,
      (cx, cy) => this.sprite(ctx, props.crate(), cx, cy - 7, 1.1));
    row(1, 'Zombie', 'Lento y débil, pero nunca viene solo. Uno rasguña; varios a la vez matan en segundos. Rompe lo que le cierre el paso y se desvía por las torretas cercanas.',
      (cx, cy) => { for (const [dx, v] of [[-22, 0], [0, 2], [22, 3]]) this.walker(ctx, `zombie${v}`, (pose) => zombie(v, pose), this.time * 4 + dx, cx + dx, cy - 3 + Math.abs(dx) * -0.2); });
    row(2, 'Diablo', 'Resistente y peligroso: lanza bolas de fuego que detonan barriles y aplasta barricadas y torretas. No puede atacar mientras tú le disparas. El lanzallamas le hace la mitad y, en los mapas con refugios, ningún fuego le hace nada. Al morir deja una caja.',
      (cx, cy) => this.walker(ctx, 'diablo', devil, this.time * 3, cx, cy));
    row(3, 'Preso gigante', `Enorme y lento: aguanta seis veces lo que el diablo y cada golpe quita ${CONVICT.damage}. Nada lo frena, ni tus balas ni tus explosiones, y rompe lo que le cierre el paso. Al morir deja una caja.`,
      (cx, cy) => this.convict(ctx, cx, cy - 11));
    row(4, 'Barriles y autos', 'Los barriles estallan con cualquier daño y encienden a los de al lado. En la ciudad, los autos también: a tiros humean, arden y explotan. Tus explosiones no te hieren, pero aléjate de lo que detone un enemigo.',
      (cx, cy) => { this.sprite(ctx, props.barrel(false), cx - 28, cy - 5, 0.9); this.sprite(ctx, props.car('auto', 0, 0, 0, -1, false), cx + 13, cy - 9, 0.74); });
  }
}
