import Phaser from 'phaser';
import {
  COLS,
  ROWS,
  CARD_INFO,
  DIRS,
  applyPlace,
  canPlace,
  connections,
  createMap,
  drawCard,
  firstHand,
  hintFor,
  idx,
  inBounds,
  isVehicle,
  layerOf,
  loadSave,
  writeSave,
  type CardKind,
  type HandCard,
  type Layer,
  type SaveData,
  type Tile,
  type VehicleKind,
} from './model';
import { COLOR, TILE, iconKey, makeTextures } from './textures';
import { say, sfx } from './sound';

// 画面の配置（1280×720 を基準に端末へ合わせて拡大縮小する）
const MAP_X = 120;
const MAP_Y = 45;
const CARD_W = 270;
const CARD_H = 150;
const CARD_X = 1125; // カードの中心
const cardY = (slot: number) => 105 + slot * 170;
const UNDO = { x: 60, y: 100, r: 46 };
const DRAG_START = 18;

const SPEED: Record<VehicleKind, number> = { car: 1.2, bus: 0.9, train: 1.4, fire: 1.5, ambulance: 1.5 };
const CATEGORY_COLOR = { track: 0x94a3b8, building: 0xf59e0b, vehicle: 0x3b82f6 };

interface Vehicle {
  kind: VehicleKind;
  sprite: Phaser.GameObjects.Image;
  fx: number; // 出発したマス
  fy: number;
  tx: number; // 向かっているマス
  ty: number;
  t: number; // 0→1 で fx→tx
  wait: number;
  stopped: boolean; // 駅で止まった直後か
}

interface Press {
  kind: 'card' | 'map' | 'undo';
  slot: number;
  x: number;
  y: number;
}

const center = (x: number, y: number) => ({ x: MAP_X + x * TILE + TILE / 2, y: MAP_Y + y * TILE + TILE / 2 });

export class GameScene extends Phaser.Scene {
  private tiles: Tile[] = [];
  private hand: HandCard[] = [];
  private deckIndex = 0;
  private vehicles: Vehicle[] = [];
  private history: string[] = [];

  private mapGfx!: Phaser.GameObjects.Graphics;
  private glowGfx!: Phaser.GameObjects.Graphics;
  private undoBtn!: Phaser.GameObjects.Container;
  private buildingSprites = new Map<number, Phaser.GameObjects.Image>();
  private cards: Phaser.GameObjects.Container[] = [];

  private selected: number | null = null;
  private press: Press | null = null;
  private dragging = false;
  private ghost: Phaser.GameObjects.Image | null = null;
  private strokeSaved = false;
  private lastPainted = -1;
  private lastMove: { x: number; y: number } | null = null;
  private painting = false;
  private paintedCount = 0;

  constructor() {
    super('game');
  }

  create(): void {
    makeTextures(this);

    const saved = loadSave();
    if (saved) {
      this.tiles = saved.tiles;
      this.hand = saved.hand;
      this.deckIndex = saved.deckIndex;
    } else {
      this.tiles = createMap();
      this.hand = firstHand();
    }

    this.mapGfx = this.add.graphics().setDepth(0);
    this.glowGfx = this.add.graphics().setDepth(1);
    this.tweens.add({ targets: this.glowGfx, alpha: 0.45, duration: 600, yoyo: true, repeat: -1 });

    this.createUndoButton();
    this.redrawMap();
    for (let i = 0; i < 4; i++) this.renderCard(i, false);
    this.refreshCards();
    for (const v of saved?.vehicles ?? []) this.spawnVehicle(v.kind, v.x, v.y, false);

    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 100) / 1000;
    for (const v of this.vehicles) {
      if (v.wait > 0) {
        v.wait -= dt;
        continue;
      }
      v.t = Math.min(1, v.t + SPEED[v.kind] * dt);
      this.positionVehicle(v);
      if (v.t >= 1) this.arrive(v);
    }
  }

  // ───────────────────────── 入力

  private onDown(p: Phaser.Input.Pointer): void {
    this.dragging = false;
    this.painting = false;
    const slot = this.cardAt(p.x, p.y);
    if (slot !== null) {
      this.press = { kind: 'card', slot, x: p.x, y: p.y };
    } else if (Phaser.Math.Distance.Between(p.x, p.y, UNDO.x, UNDO.y) <= UNDO.r + 10) {
      this.press = { kind: 'undo', slot: -1, x: p.x, y: p.y };
    } else {
      this.press = { kind: 'map', slot: -1, x: p.x, y: p.y };
      // 道・線路のカードを選んでいるときは、地図をなぞると続けて置ける
      const tile = this.tileAt(p.x, p.y);
      if (this.selected !== null && tile && CARD_INFO[this.hand[this.selected].kind].category === 'track') {
        this.painting = true;
        this.strokeSaved = false;
        this.paintedCount = 0;
        this.lastPainted = -1;
        this.lastMove = { x: p.x, y: p.y };
        this.paintAt(p.x, p.y);
      }
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.press || !p.isDown) return;

    if (this.painting) {
      // 指が速く動いても間のマスを飛ばさないよう、前の位置から細かくたどる
      const from = this.lastMove ?? { x: p.x, y: p.y };
      const steps = Math.max(1, Math.ceil(Phaser.Math.Distance.Between(from.x, from.y, p.x, p.y) / 20));
      for (let s = 1; s <= steps && this.painting; s++) {
        this.paintAt(Phaser.Math.Linear(from.x, p.x, s / steps), Phaser.Math.Linear(from.y, p.y, s / steps));
      }
      this.lastMove = { x: p.x, y: p.y };
      return;
    }

    // カードを地図へ引っぱって置く
    if (this.press.kind !== 'card') return;
    const slot = this.press.slot;
    if (!this.dragging) {
      if (Phaser.Math.Distance.Between(p.x, p.y, this.press.x, this.press.y) < DRAG_START) return;
      if (!this.hasValidTile(this.hand[slot].kind)) return;
      this.dragging = true;
      this.select(slot);
      this.ghost = this.add
        .image(p.x, p.y, iconKey(this.hand[slot].kind))
        .setDepth(2000)
        .setAlpha(0.85)
        .setScale(0.9);
    }
    this.ghost?.setPosition(p.x, p.y - 30);
  }

  private paintAt(px: number, py: number): void {
    if (this.selected === null) {
      this.painting = false;
      return;
    }
    const tile = this.tileAt(px, py);
    if (tile && tile.i !== this.lastPainted && this.placeAt(this.selected, tile.x, tile.y)) {
      this.lastPainted = tile.i;
      this.paintedCount++;
    }
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const press = this.press;
    this.press = null;
    if (!press) return;

    if (this.painting || this.paintedCount > 0) {
      if (this.painting && this.paintedCount === 0) sfx.soft();
      this.painting = false;
      this.paintedCount = 0;
      return;
    }

    if (this.dragging) {
      this.dragging = false;
      this.ghost?.destroy();
      this.ghost = null;
      const tile = this.tileAt(p.x, p.y);
      this.strokeSaved = false;
      if (tile) this.placeAt(press.slot, tile.x, tile.y);
      return;
    }

    if (press.kind === 'card') {
      if (this.cardAt(p.x, p.y) === press.slot) this.onCardTap(press.slot);
    } else if (press.kind === 'undo') {
      this.undo();
    } else {
      this.onMapTap(p.x, p.y);
    }
  }

  private onCardTap(slot: number): void {
    const kind = this.hand[slot].kind;
    if (this.selected === slot) {
      this.select(null);
      sfx.soft();
      return;
    }
    if (!this.hasValidTile(kind)) {
      this.wiggle(this.cards[slot]);
      sfx.soft();
      const hint = hintFor(kind, this.tiles, this.vehicles.length);
      if (hint) say(hint);
      return;
    }
    this.select(slot);
  }

  private onMapTap(px: number, py: number): void {
    const tile = this.tileAt(px, py);
    if (this.selected !== null && tile) {
      this.strokeSaved = false;
      if (!this.placeAt(this.selected, tile.x, tile.y)) sfx.soft();
      return;
    }
    // カードを持っていないときは、乗り物や建物をさわって遊べる
    const v = this.vehicleAt(px, py);
    if (v) {
      this.bounce(v.sprite);
      if (v.kind === 'train') sfx.whistle();
      else if (v.kind === 'fire' || v.kind === 'ambulance') sfx.siren();
      else sfx.honk();
      say(CARD_INFO[v.kind].name);
      return;
    }
    if (tile) {
      const sprite = this.buildingSprites.get(tile.i);
      const b = this.tiles[tile.i].building;
      if (sprite && b) {
        this.bounce(sprite);
        sfx.pop();
        say(CARD_INFO[b].name);
      }
    }
  }

  // ───────────────────────── 置く・もどす

  private placeAt(slot: number, x: number, y: number): boolean {
    const card = this.hand[slot];
    const tile = this.tiles[idx(x, y)];
    if (!canPlace(card.kind, tile, this.vehicles.length)) return false;

    // なぞって置くときは、ひとなぞりを1回の「もどす」で戻せるようにする
    if (!this.painting || !this.strokeSaved) {
      this.pushHistory();
      this.strokeSaved = true;
    }

    if (isVehicle(card.kind)) {
      this.spawnVehicle(card.kind, x, y, true);
      say(CARD_INFO[card.kind].name);
    } else {
      applyPlace(card.kind, tile);
      this.redrawMap();
      const sprite = this.buildingSprites.get(idx(x, y));
      if (sprite) this.popIn(sprite);
      this.sparkle(x, y);
    }
    sfx.pop();

    card.uses -= 1;
    if (card.uses <= 0) {
      const next = drawCard(this.deckIndex, this.hand);
      this.deckIndex = next.deckIndex;
      this.hand[slot] = next.card;
      this.select(null, false);
      // カードを使い切ったらなぞるのも終わり
      this.painting = false;
      this.renderCard(slot, true);
    } else {
      this.renderCard(slot, false);
      if (this.selected === slot) this.select(slot, false);
    }
    this.refreshCards();
    this.save();
    return true;
  }

  private snapshot(): SaveData {
    return {
      version: 1,
      tiles: this.tiles,
      vehicles: this.vehicles.map((v) => ({ kind: v.kind, x: v.tx, y: v.ty })),
      hand: this.hand,
      deckIndex: this.deckIndex,
    };
  }

  private save(): void {
    writeSave(this.snapshot());
  }

  private pushHistory(): void {
    this.history.push(JSON.stringify(this.snapshot()));
    if (this.history.length > 30) this.history.shift();
    this.undoBtn.setAlpha(1);
  }

  private undo(): void {
    const raw = this.history.pop();
    if (!raw) {
      sfx.soft();
      return;
    }
    const data = JSON.parse(raw) as SaveData;
    this.tiles = data.tiles;
    this.hand = data.hand;
    this.deckIndex = data.deckIndex;
    for (const v of this.vehicles) v.sprite.destroy();
    this.vehicles = [];
    for (const v of data.vehicles) this.spawnVehicle(v.kind, v.x, v.y, false);
    this.select(null, false);
    this.redrawMap();
    for (let i = 0; i < 4; i++) this.renderCard(i, false);
    this.refreshCards();
    this.undoBtn.setAlpha(this.history.length ? 1 : 0.4);
    this.bounce(this.undoBtn);
    sfx.undo();
    this.save();
  }

  // ───────────────────────── 乗り物

  private spawnVehicle(kind: VehicleKind, x: number, y: number, animate: boolean): void {
    const sprite = this.add.image(0, 0, kind).setOrigin(0.5, 0.85);
    const v: Vehicle = { kind, sprite, fx: x, fy: y, tx: x, ty: y, t: 1, wait: animate ? 0.4 : 0, stopped: false };
    this.vehicles.push(v);
    this.positionVehicle(v);
    if (animate) this.popIn(sprite);
  }

  private positionVehicle(v: Vehicle): void {
    const a = center(v.fx, v.fy);
    const b = center(v.tx, v.ty);
    const x = Phaser.Math.Linear(a.x, b.x, v.t);
    const y = Phaser.Math.Linear(a.y, b.y, v.t) + 22;
    v.sprite.setPosition(x, y).setDepth(10 + y);
  }

  private arrive(v: Vehicle): void {
    const layer: Layer = layerOf(v.kind);
    const here = this.tiles[idx(v.tx, v.ty)];

    if (v.kind === 'train' && here.building === 'station' && !v.stopped) {
      v.stopped = true;
      v.wait = 1.6;
      sfx.chime();
      return;
    }
    v.stopped = false;

    const options = connections(this.tiles, v.tx, v.ty, layer).filter(
      ([dx, dy]) => !(v.tx + dx === v.fx && v.ty + dy === v.fy),
    );
    let nx: number;
    let ny: number;
    if (options.length) {
      const [dx, dy] = Phaser.Utils.Array.GetRandom(options as Array<readonly [number, number]>);
      nx = v.tx + dx;
      ny = v.ty + dy;
    } else if ((v.fx !== v.tx || v.fy !== v.ty) && this.tiles[idx(v.fx, v.fy)][layer]) {
      // 行き止まりでは折り返す
      nx = v.fx;
      ny = v.fy;
    } else {
      // 1マスだけの道では、その場で待つ
      v.fx = v.tx;
      v.fy = v.ty;
      v.wait = 0.6;
      return;
    }
    v.fx = v.tx;
    v.fy = v.ty;
    v.tx = nx;
    v.ty = ny;
    v.t = 0;
    if (nx !== v.fx) v.sprite.setFlipX(nx < v.fx);
  }

  private vehicleAt(px: number, py: number): Vehicle | null {
    let best: Vehicle | null = null;
    let bestD = 60;
    for (const v of this.vehicles) {
      const d = Phaser.Math.Distance.Between(px, py, v.sprite.x, v.sprite.y - 25);
      if (d < bestD) {
        best = v;
        bestD = d;
      }
    }
    return best;
  }

  // ───────────────────────── 地図の描画

  private redrawMap(): void {
    const g = this.mapGfx;
    g.clear();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const t = this.tiles[idx(x, y)];
        const px = MAP_X + x * TILE;
        const py = MAP_Y + y * TILE;
        if (t.ground === 'water') {
          g.fillStyle(COLOR.water).fillRect(px, py, TILE, TILE);
          g.fillStyle(COLOR.wave);
          g.fillRoundedRect(px + 14, py + 24, 30, 6, 3).fillRoundedRect(px + 56, py + 64, 30, 6, 3);
        } else {
          g.fillStyle((x + y) % 2 ? COLOR.grassAlt : COLOR.grass).fillRect(px, py, TILE, TILE);
        }
        if (t.ground === 'water' && (t.road || t.rail)) this.drawBridge(g, x, y, t);
        if (t.road) this.drawRoad(g, x, y);
        if (t.rail) this.drawRail(g, x, y);
      }
    }
    g.lineStyle(6, 0x6aa84f).strokeRoundedRect(MAP_X - 3, MAP_Y - 3, COLS * TILE + 6, ROWS * TILE + 6, 10);

    // 建物は画像で置き直す
    for (const s of this.buildingSprites.values()) s.destroy();
    this.buildingSprites.clear();
    this.tiles.forEach((t, i) => {
      if (!t.building) return;
      const c = center(i % COLS, Math.floor(i / COLS));
      const s = this.add.image(c.x, c.y, t.building).setDepth(t.building === 'station' ? 5 : 10 + c.y + 30);
      this.buildingSprites.set(i, s);
    });
  }

  /** つながっている方向。どこともつながっていなければ横向きに描く */
  private armsOf(x: number, y: number, layer: Layer): Array<readonly [number, number]> {
    const arms = connections(this.tiles, x, y, layer);
    return arms.length ? arms : [DIRS[0], DIRS[1]];
  }

  private drawBridge(g: Phaser.GameObjects.Graphics, x: number, y: number, t: Tile): void {
    const c = center(x, y);
    const half = TILE / 2;
    const w = TILE * 0.72;
    const arms = [...this.armsOf(x, y, t.road ? 'road' : 'rail'), ...(t.rail && t.road ? this.armsOf(x, y, 'rail') : [])];
    for (const [dx, dy] of arms) {
      const rx = dx === 0 ? c.x - w / 2 : dx > 0 ? c.x : c.x - half;
      const ry = dy === 0 ? c.y - w / 2 : dy > 0 ? c.y : c.y - half;
      const rw = dx === 0 ? w : half;
      const rh = dy === 0 ? w : half;
      g.fillStyle(COLOR.bridgeEdge).fillRect(rx - 3, ry - 3, rw + 6, rh + 6);
      g.fillStyle(COLOR.bridge).fillRect(rx, ry, rw, rh);
    }
    g.fillStyle(COLOR.bridge).fillRect(c.x - w / 2, c.y - w / 2, w, w);
  }

  private drawRoad(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const c = center(x, y);
    const half = TILE / 2;
    const w = TILE * 0.5;
    g.fillStyle(COLOR.road);
    g.fillRect(c.x - w / 2, c.y - w / 2, w, w);
    const arms = this.armsOf(x, y, 'road');
    for (const [dx, dy] of arms) {
      if (dx !== 0) g.fillRect(dx > 0 ? c.x : c.x - half, c.y - w / 2, half, w);
      else g.fillRect(c.x - w / 2, dy > 0 ? c.y : c.y - half, w, half);
    }
    // 白い破線
    g.fillStyle(COLOR.roadLine);
    for (const [dx, dy] of arms) {
      if (dx !== 0) g.fillRect(dx > 0 ? c.x + 12 : c.x - half + 8, c.y - 3, 24, 6);
      else g.fillRect(c.x - 3, dy > 0 ? c.y + 12 : c.y - half + 8, 6, 24);
    }
  }

  private drawRail(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    const c = center(x, y);
    const half = TILE / 2;
    const gauge = TILE * 0.13;
    const arms = this.armsOf(x, y, 'rail');
    g.fillStyle(COLOR.tie);
    for (const [dx, dy] of arms) {
      for (let k = 0; k < 3; k++) {
        // マスの境目をまたいでも枕木が等間隔に並ぶ位置
        const o = ((k + 0.5) * TILE) / 6;
        if (dx !== 0) g.fillRect(c.x + dx * o - 4, c.y - gauge - 9, 8, gauge * 2 + 18);
        else g.fillRect(c.x - gauge - 9, c.y + dy * o - 4, gauge * 2 + 18, 8);
      }
    }
    g.fillStyle(COLOR.rail);
    for (const [dx, dy] of arms) {
      if (dx !== 0) {
        const rx = dx > 0 ? c.x - gauge : c.x - half;
        g.fillRect(rx, c.y - gauge - 3, half + gauge, 6).fillRect(rx, c.y + gauge - 3, half + gauge, 6);
      } else {
        const ry = dy > 0 ? c.y - gauge : c.y - half;
        g.fillRect(c.x - gauge - 3, ry, 6, half + gauge).fillRect(c.x + gauge - 3, ry, 6, half + gauge);
      }
    }
  }

  // ───────────────────────── カード

  private renderCard(slot: number, animateIn: boolean): void {
    this.cards[slot]?.destroy();
    const card = this.hand[slot];
    const info = CARD_INFO[card.kind];
    const c = this.add.container(CARD_X, cardY(slot)).setDepth(1000);

    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.12).fillRoundedRect(-CARD_W / 2 + 4, -CARD_H / 2 + 6, CARD_W, CARD_H, 18);
    bg.fillStyle(0xffffff).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
    bg.lineStyle(8, CATEGORY_COLOR[info.category]).strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
    c.add(bg);

    const icon = this.add.image(-12, 0, iconKey(card.kind));
    icon.setScale(Math.min(120 / icon.width, 120 / icon.height, 1.6));
    c.add(icon);

    // 残り回数は数字ではなく丸で見せる
    if (info.uses > 1) {
      for (let i = 0; i < info.uses; i++) {
        const dot = this.add.circle(CARD_W / 2 - 30, -40 + i * 40, 11, i < card.uses ? 0x22c55e : 0xe5e7eb);
        dot.setStrokeStyle(3, 0xffffff);
        c.add(dot);
      }
    }

    this.cards[slot] = c;
    if (animateIn) {
      c.x = CARD_X + 320;
      this.tweens.add({ targets: c, x: CARD_X, duration: 380, ease: 'Back.easeOut', delay: 120 });
    }
  }

  private select(slot: number | null, withSound = true): void {
    const prev = this.selected;
    this.selected = slot;
    this.cards.forEach((c, i) => {
      const on = i === slot;
      this.tweens.killTweensOf(c);
      c.setScale(on ? 1.05 : 1);
      c.x = on ? CARD_X - 22 : CARD_X;
      const glow = c.getData('glow') as Phaser.GameObjects.Graphics | undefined;
      glow?.destroy();
      if (on) {
        const gl = this.add.graphics();
        gl.lineStyle(8, 0xfacc15).strokeRoundedRect(-CARD_W / 2 - 8, -CARD_H / 2 - 8, CARD_W + 16, CARD_H + 16, 24);
        c.addAt(gl, 0);
        c.setData('glow', gl);
      } else {
        c.setData('glow', undefined);
      }
    });
    if (slot !== null && withSound && slot !== prev) {
      sfx.select();
      say(CARD_INFO[this.hand[slot].kind].name);
    }
    this.drawGlow();
  }

  /** 置けるマスを光らせる */
  private drawGlow(): void {
    const g = this.glowGfx;
    g.clear();
    if (this.selected === null) return;
    const kind = this.hand[this.selected].kind;
    this.tiles.forEach((t, i) => {
      if (!canPlace(kind, t, this.vehicles.length)) return;
      const px = MAP_X + (i % COLS) * TILE;
      const py = MAP_Y + Math.floor(i / COLS) * TILE;
      g.fillStyle(0xfff59d, 0.45).fillRoundedRect(px + 6, py + 6, TILE - 12, TILE - 12, 14);
      g.lineStyle(5, 0xfacc15).strokeRoundedRect(px + 6, py + 6, TILE - 12, TILE - 12, 14);
    });
  }

  private refreshCards(): void {
    this.cards.forEach((c, i) => c.setAlpha(this.hasValidTile(this.hand[i].kind) ? 1 : 0.4));
    this.drawGlow();
  }

  private hasValidTile(kind: CardKind): boolean {
    return this.tiles.some((t) => canPlace(kind, t, this.vehicles.length));
  }

  // ───────────────────────── 小物

  private createUndoButton(): void {
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.12).fillCircle(3, 5, UNDO.r);
    g.fillStyle(0xffffff).fillCircle(0, 0, UNDO.r);
    g.lineStyle(9, 0x3b82f6);
    g.beginPath();
    g.arc(0, 4, 20, Phaser.Math.DegToRad(-200), Phaser.Math.DegToRad(30), false);
    g.strokePath();
    // 矢印の先
    const ax = Math.cos(Phaser.Math.DegToRad(-200)) * 20;
    const ay = 4 + Math.sin(Phaser.Math.DegToRad(-200)) * 20;
    g.fillStyle(0x3b82f6).fillTriangle(ax - 14, ay - 2, ax + 8, ay - 2, ax - 3, ay + 16);
    this.undoBtn = this.add.container(UNDO.x, UNDO.y, [g]).setDepth(1000).setAlpha(0.4);
  }

  private cardAt(px: number, py: number): number | null {
    for (let i = 0; i < 4; i++) {
      if (Math.abs(px - CARD_X) <= CARD_W / 2 + 10 && Math.abs(py - cardY(i)) <= CARD_H / 2 + 10) return i;
    }
    return null;
  }

  private tileAt(px: number, py: number): { x: number; y: number; i: number } | null {
    const x = Math.floor((px - MAP_X) / TILE);
    const y = Math.floor((py - MAP_Y) / TILE);
    return inBounds(x, y) ? { x, y, i: idx(x, y) } : null;
  }

  private popIn(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container): void {
    obj.setScale(0.2);
    this.tweens.add({ targets: obj, scale: 1, duration: 320, ease: 'Back.easeOut' });
  }

  private bounce(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container): void {
    this.tweens.killTweensOf(obj);
    obj.setScale(1);
    this.tweens.add({ targets: obj, scaleX: 1.18, scaleY: 0.86, duration: 110, yoyo: true, repeat: 1 });
  }

  private wiggle(obj: Phaser.GameObjects.Container): void {
    this.tweens.killTweensOf(obj);
    obj.angle = 0;
    this.tweens.add({ targets: obj, angle: 4, duration: 70, yoyo: true, repeat: 3, onComplete: () => (obj.angle = 0) });
  }

  private sparkle(x: number, y: number): void {
    const c = center(x, y);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const star = this.add.circle(c.x, c.y, 6, 0xfde047).setDepth(1500);
      this.tweens.add({
        targets: star,
        x: c.x + Math.cos(a) * 55,
        y: c.y + Math.sin(a) * 55,
        alpha: 0,
        scale: 0.3,
        duration: 450,
        onComplete: () => star.destroy(),
      });
    }
  }
}
