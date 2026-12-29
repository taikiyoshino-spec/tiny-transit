// 道を歩く まちの人。おうちから出て、道のはしを歩いて お店などに入り、買った物を持って おうちに帰る。
// 保存はしない（開き直すと、またおうちから出てくる）。
import Phaser from 'phaser';
import { COLS, type Tile } from './model';
import { TILE } from './textures';
import { CARRY, PEOPLE, type Person } from './people';
import { buildingOf, isBig } from './buildings';

/** 一度に歩く組の数と、1けんの おうちから出る組の数 */
const MAX_WALKERS = 6;
const PER_HOUSE = 2;
/** 町の中での大きさ（絵は 200×200 で、足の下が y=190） */
const SIZE = 62;
const SCALE = SIZE / 200;
/** 1秒に進む長さ */
const SPEED: Record<string, number> = { 'p-boy': 52, 'p-girl': 48, 'p-grandpa': 32, 'p-grandma': 34, 'p-baby': 38 };
/** お店から持って出てくる物（書いていないお店は、かいものぶくろ） */
const ITEM_OF: Record<string, string> = { 'm-bakery': 'k-bread', 'm-cake': 'k-cake', 'm-flower': 'k-flower', 'm-toy': 'k-toy', 'm-ice': 'k-ice' };

type Pt = { x: number; y: number; i: number }; // i: その点のあるマス
type Cell = { x: number; y: number };

/** まちの側（GameScene）に聞くこと */
export interface WalkHost {
  tiles: () => Tile[];
  center: (x: number, y: number) => Cell;
  /** 道だけを通る道順（たどり着けなければ null） */
  route: (sx: number, sy: number, tx: number, ty: number) => Cell[] | null;
  /** 踏切が しまっているか */
  closed: (i: number) => boolean;
  /** 事件が起きているおうちか */
  trouble: (i: number) => boolean;
}

interface Walker {
  who: Person;
  view: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  item?: string;
  home: number;
  dest: number;
  /** out: 行くところ、in: 建物の中、back: 帰るところ */
  state: 'out' | 'in' | 'back';
  path: Pt[];
  /** いまいる道のマス（-1 は建物から出たばかり） */
  at: number;
  wait: number; // 建物の中にいる残り秒
  greet: number; // あいさつしている残り秒
  step: number;
  side: 1 | -1; // 道の手前のはし（1）か、奥のはし（-1）か
  head: number; // 道に出るまでの、のこりの点の数
  tail: number; // 道から行き先の入口までの、点の数
  dirty: boolean; // 町が変わったので、つぎのマスで道順を考えなおす
}

const xy = (i: number): Cell => ({ x: i % COLS, y: Math.floor(i / COLS) });

/** 建物の入口（マスのまんなかから、足の下まで） */
function doorOf(t: Tile): Cell {
  if (t.building === 'station') return { x: 0, y: 24 };
  if (t.building === 'shop' || t.building === 'restaurant') {
    const key = t.look && buildingOf(t.look)?.key;
    if (key === 'm-department' || key === 'm-convenience') return { x: 0, y: 19 };
    return { x: t.look && isBig(t.look) ? 28 : 18, y: 19 };
  }
  return { x: 0, y: 42 };
}

export class Walkers {
  private list: Walker[] = [];
  private timer = 3;
  private sign = '';

  constructor(
    private scene: Phaser.Scene,
    private host: WalkHost,
  ) {}

  get count(): number {
    return this.list.length;
  }

  /** 町が変わった（道や建物を置いた・動かした・もどした） */
  mapChanged(): void {
    // 車の出入りなどの描きなおしでは、道順は変わらない
    const sign = this.host.tiles().map((t) => `${t.off ? 1 : 0}${t.building ?? ''}${t.road}/${t.deck?.layer ?? ''}${t.deck?.mask ?? ''}`).join();
    if (sign === this.sign) return;
    this.sign = sign;
    for (const w of this.list) w.dirty = true;
  }

  /** 夜：みんな帰る */
  clear(animate: boolean): void {
    for (const w of this.list) {
      if (animate) this.scene.tweens.add({ targets: w.view, alpha: 0, delay: 1200, duration: 1600, onComplete: () => w.view.destroy() });
      else w.view.destroy();
    }
    this.list = [];
    this.timer = 3;
  }

  /** spawn が false のときは、新しい人は出てこない（夕方・作業中） */
  update(dt: number, spawn: boolean, frozen: boolean): void {
    this.timer -= dt;
    if (spawn && this.timer <= 0) {
      this.timer = 2.5 + Math.random() * 4;
      this.trySpawn();
    }
    for (const w of [...this.list]) this.step(w, dt, frozen);
  }

  /** その場所にいる人（重なっていたら、いちばん近い人） */
  at(px: number, py: number): Walker | null {
    let best: Walker | null = null;
    let bd = 34;
    for (const w of this.list) {
      if (w.state === 'in' || w.view.alpha < 0.5) continue;
      const d = Phaser.Math.Distance.Between(px, py, w.view.x, w.view.y - SIZE * 0.4);
      if (d < bd) [best, bd] = [w, d];
    }
    return best;
  }

  /** さわった人が立ち止まって手をふる。言うことばを返す */
  greet(w: Walker): string {
    w.greet = 2;
    this.scene.tweens.add({ targets: w.body, y: -26, duration: 130, yoyo: true, repeat: 1, onComplete: () => w.body.setY(0) });
    const item = CARRY.find((c) => c.key === w.item);
    if (item?.key === 'k-bag') return 'おかいもの したよ';
    if (item) return `${item.name}を かったよ`;
    return Phaser.Utils.Array.GetRandom(w.who.key === 'p-dog' ? ['こんにちは', 'わんちゃんの おさんぽだよ'] : ['こんにちは', 'おさんぽ たのしいな']);
  }

  // ───────────────────────── 出かける

  private isDest(i: number): boolean {
    const t = this.host.tiles()[i];
    return !t.off && ['shop', 'restaurant', 'house', 'station', 'hospital', 'zoo'].includes(t.building ?? '') && !this.host.trouble(i);
  }

  private trySpawn(): void {
    if (this.list.length >= MAX_WALKERS) return;
    const tiles = this.host.tiles();
    const homes = tiles
      .map((_, i) => i)
      .filter((i) => tiles[i].building === 'house' && !tiles[i].off && !this.host.trouble(i) && this.list.filter((w) => w.home === i).length < PER_HOUSE);
    const free = PEOPLE.filter((p) => !this.list.some((w) => w.who === p));
    if (!homes.length || !free.length) return;
    const home = Phaser.Utils.Array.GetRandom(homes);
    // 3回に2回は お店・レストラン、のこりは よそのおうち・駅・動物園など。だれかが向かっている所は あとまわし
    const shopping = Math.random() < 0.67;
    const dests = tiles.map((_, i) => i).filter((i) => i !== home && this.isDest(i));
    const score = new Map(
      dests.map((i) => [i, Math.random() + (['shop', 'restaurant'].includes(tiles[i].building!) === shopping ? 2 : 0) - (this.list.some((w) => w.dest === i) ? 0.7 : 0)]),
    );
    dests.sort((a, b) => score.get(b)! - score.get(a)!);
    for (const dest of dests) {
      const h = xy(home);
      const d = xy(dest);
      const route = this.host.route(h.x, h.y, d.x, d.y);
      if (!route?.length) continue;
      const who = Phaser.Utils.Array.GetRandom(free);
      const body = this.scene.add.image(0, 0, `${who.key}-0`).setOrigin(0.5, 0.95);
      const view = this.scene.add.container(0, 0, [body]).setScale(SCALE).setAlpha(0);
      const w: Walker = { who, view, body, home, dest, state: 'out', path: [], at: -1, wait: 0, greet: 0, step: Math.random(), side: Math.random() < 0.5 ? 1 : -1, head: 0, tail: 0, dirty: false };
      this.list.push(w);
      this.leave(w, home, route, dest);
      return;
    }
  }

  // ───────────────────────── 道順

  /** 道のマス cells を、はしに寄って歩く点の列にする。from は、その前にいたマス（なければ null）、to は その先のマス */
  private along(w: Walker, cells: Cell[], from: Cell | null, to: Cell): Pt[] {
    const pts: Pt[] = [];
    const off = (c: Cell): Cell => ({ x: c.x + w.side * 17, y: c.y + (w.side > 0 ? 27 : -9) });
    cells.forEach((c, k) => {
      const i = c.y * COLS + c.x;
      const m = this.host.center(c.x, c.y);
      const prev = k ? cells[k - 1] : from;
      const next = cells[k + 1] ?? null;
      const half = TILE / 2;
      if (prev) pts.push({ ...off({ x: m.x + (prev.x - c.x) * half, y: m.y + (prev.y - c.y) * half }), i });
      // 曲がり角は、道のカーブに合わせて内がわへ寄る
      const last = !next;
      const bx = last ? 0 : ((prev?.x ?? c.x) - c.x + next.x - c.x) * 15;
      const by = last ? 0 : ((prev?.y ?? c.y) - c.y + next.y - c.y) * 15;
      if (last && to.x === c.x) return; // 上か下の建物へは、doorway が続きをつなぐ
      pts.push({ ...off({ x: m.x + (prev ? bx : 0), y: m.y + (prev ? by : 0) }), i });
    });
    return pts;
  }

  /** 道のマス road と、建物 b の入口をつなぐ点（道 → 入口の順）。上の道からは、建物の横を通って手前へまわる */
  private doorway(w: Walker, road: Cell, b: number): Pt[] {
    const p = xy(b);
    const c = this.host.center(p.x, p.y);
    const d = doorOf(this.host.tiles()[b]);
    const door = { x: c.x + d.x, y: c.y + d.y };
    const r = this.host.center(road.x, road.y);
    const i = road.y * COLS + road.x;
    const ry = r.y + (w.side > 0 ? 27 : -9);
    const front = { x: door.x, y: door.y + 7, i };
    if (road.y > p.y) return [{ x: door.x, y: ry, i }, { ...door, i }];
    if (road.y < p.y) {
      const sx = c.x + (door.x >= c.x ? 49 : -49);
      return [{ x: sx, y: ry, i }, { x: sx, y: front.y, i }, front, { ...door, i }];
    }
    return [{ x: r.x + w.side * 17, y: front.y, i }, front, { ...door, i }];
  }

  /** 建物 from から出て、to へ向かう */
  private leave(w: Walker, from: number, route: Cell[], to: number): void {
    const out = this.doorway(w, route[0], from).reverse();
    w.view.setPosition(out[0].x, out[0].y).setAlpha(0).setDepth(1000 + out[0].y);
    const end = this.doorway(w, route[route.length - 1], to);
    w.path = [...out, ...this.along(w, route, null, xy(to)), ...end];
    w.head = out.length;
    w.tail = end.length;
    w.at = out[0].i;
    w.dirty = false;
  }

  /** いまいる道のマスから、行き先へ道順を引きなおす。行けなければ おうちへ、それもだめなら そっと消える */
  private replan(w: Walker): void {
    w.dirty = false;
    const tiles = this.host.tiles();
    // もう入口の前まで来ていて、行き先もあるなら、そのまま入る
    if (w.path.length < w.tail && (w.state === 'out' ? this.isDest(w.dest) : tiles[w.home].building === 'house')) return;
    const here = tiles[w.at];
    if (!here || (!here.road && here.deck?.layer !== 'road')) return this.vanish(w);
    const cur = xy(w.at);
    const go = (to: number): boolean => {
      const t = xy(to);
      const route = this.host.route(cur.x, cur.y, t.x, t.y);
      if (!route) return false;
      const cells = route.length ? this.along(w, route, cur, t) : [];
      const end = this.doorway(w, route[route.length - 1] ?? cur, to);
      w.path = [...cells, ...end];
      w.tail = end.length;
      return true;
    };
    if (w.state === 'out') {
      if (this.isDest(w.dest) && go(w.dest)) return;
      w.state = 'back';
    }
    // おうちが動いていたら、つながっている ほかのおうちへ
    const homes = [w.home, ...tiles.map((_, i) => i).filter((i) => i !== w.home)].filter((i) => tiles[i].building === 'house' && !tiles[i].off);
    for (const h of homes) {
      if (!go(h)) continue;
      w.home = h;
      return;
    }
    this.vanish(w);
  }

  private vanish(w: Walker): void {
    this.list = this.list.filter((o) => o !== w);
    this.scene.tweens.add({ targets: w.view, alpha: 0, duration: 400, onComplete: () => w.view.destroy() });
  }

  // ───────────────────────── 毎コマ

  private step(w: Walker, dt: number, frozen: boolean): void {
    w.step += dt;
    // 建物に入ると消えて、出てくると見えてくる
    w.view.setAlpha(Phaser.Math.Clamp(w.view.alpha + (w.state === 'in' ? -dt : dt) * 3, 0, 1));
    if (w.greet > 0) {
      w.greet -= dt;
      w.body.setTexture(`${w.who.key}-w${Math.floor(w.step * 5) % 2}`);
      return;
    }
    if (w.state === 'in') {
      w.wait -= dt;
      if (w.wait <= 0 && !frozen) this.comeOut(w);
      return;
    }
    // 子どもが物を持ち上げている間は、町が仮の形なので、道順は考えなおさない
    if (w.dirty && !frozen && w.head <= 0) {
      this.replan(w);
      if (!this.list.includes(w)) return;
    }
    let left = (SPEED[w.who.key] ?? 42) * dt;
    while (left > 0 && w.path.length) {
      const p = w.path[0];
      // しまっている踏切の手前では、立ち止まって待つ
      if (p.i !== w.at && this.host.closed(p.i)) {
        w.body.setTexture(`${w.who.key}-0`);
        return;
      }
      // 事件が起きたおうちには入らない
      if (w.path.length === 1 && this.host.trouble(w.state === 'out' ? w.dest : w.home)) {
        if (w.state === 'out') w.dirty = true;
        w.body.setTexture(`${w.who.key}-0`);
        return;
      }
      w.at = p.i;
      const d = Phaser.Math.Distance.Between(w.view.x, w.view.y, p.x, p.y);
      if (Math.abs(p.x - w.view.x) > 2) w.view.setScale(p.x < w.view.x ? -SCALE : SCALE, SCALE);
      if (d <= left) {
        w.view.setPosition(p.x, p.y);
        w.path.shift();
        w.head--;
        left -= d;
      } else {
        w.view.setPosition(w.view.x + ((p.x - w.view.x) * left) / d, w.view.y + ((p.y - w.view.y) * left) / d);
        left = 0;
      }
    }
    w.view.setDepth(1000 + w.view.y);
    w.body.setTexture(`${w.who.key}-${Math.floor(w.step * 4) % 2}`);
    if (!w.path.length) this.goIn(w);
  }

  /** 入口に着いた：中に入る */
  private goIn(w: Walker): void {
    if (w.state === 'back') {
      this.list = this.list.filter((o) => o !== w);
      this.scene.tweens.add({ targets: w.view, alpha: 0, duration: 300, onComplete: () => w.view.destroy() });
      return;
    }
    w.state = 'in';
    w.wait = 4 + Math.random() * 5;
  }

  /** お店などから出て、おうちへ帰る */
  private comeOut(w: Walker): void {
    const tiles = this.host.tiles();
    const t = tiles[w.dest];
    const d = xy(w.dest);
    const gone = !this.isDest(w.dest);
    const homes = [w.home, ...tiles.map((_, i) => i).filter((i) => i !== w.home && i !== w.dest)].filter((i) => tiles[i].building === 'house' && !tiles[i].off);
    for (const h of gone ? [] : homes) {
      const p = xy(h);
      const route = this.host.route(d.x, d.y, p.x, p.y);
      if (!route?.length) continue;
      w.home = h;
      w.state = 'back';
      if (t.building === 'shop') this.give(w, (t.look && ITEM_OF[buildingOf(t.look)?.key ?? '']) || 'k-bag');
      this.leave(w, w.dest, route, h);
      return;
    }
    // 建物がなくなったり、道が切れたりしていたら、そのまま おしまい
    if (gone || !homes.length) {
      this.list = this.list.filter((o) => o !== w);
      w.view.destroy();
    } else w.wait = 3; // 道がつながるまで、中で待つ
  }

  private give(w: Walker, key: string): void {
    const c = CARRY.find((o) => o.key === key)!;
    const [gx, gy] = c.grip ?? [0.5, 0.4];
    const [hx, hy] = w.who.hand;
    const size = 200 * (c.size ?? 0.62);
    w.item = key;
    w.view.add(this.scene.add.image((hx - 50) * 2, (hy - 95) * 2, key).setOrigin(gx, gy).setDisplaySize(size, size));
  }
}
