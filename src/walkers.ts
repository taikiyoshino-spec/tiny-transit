// 道を歩く まちの人。おうちから出て、歩道を歩いて お店などに入り、買った物を持って おうちに帰る。
// 車道は横断歩道で、車が来ていないときに手をあげてわたる（わたっている間は車が待つ）。
// 保存はしない（開き直すと、またおうちから出てくる）。
import Phaser from 'phaser';
import { COLS, type Tile } from './model';
import { CARRY, PEOPLE, type Person } from './people';
import { buildingOf, isBig } from './buildings';
import { Sidewalks, isWalkPlace, type Crossing, type Pt } from './sidewalk';

/** 一度に歩く組の数と、1けんの おうちから出る組の数 */
const MAX_WALKERS = 6;
const PER_HOUSE = 2;
/** 町の中での大きさ（絵は 200×200 で、足の下が y=190） */
const SIZE = 56;
const SCALE = SIZE / 200;
/** 1秒に進む長さ */
const SPEED: Record<string, number> = { 'p-boy': 52, 'p-girl': 48, 'p-grandpa': 32, 'p-grandma': 34, 'p-baby': 38 };
/** お店から持って出てくる物（書いていないお店は、かいものぶくろ） */
const ITEM_OF: Record<string, string> = { 'm-bakery': 'k-bread', 'm-cake': 'k-cake', 'm-flower': 'k-flower', 'm-toy': 'k-toy', 'm-ice': 'k-ice' };
/** 橋の上を歩くときの深さ（橋より手前） */
const ON_BRIDGE = 120;

/** 歩く点。i: マス、key: 歩道の点なら その名前、cross: ここへ行くのに車道をわたる */
interface Goal extends Pt {
  i: number;
  up: boolean;
  key?: string;
  cross?: Crossing;
}

/** まちの側（GameScene）に聞くこと */
export interface WalkHost {
  tiles: () => Tile[];
  center: (x: number, y: number) => Pt;
  /** 踏切が しまっているか */
  closed: (i: number) => boolean;
  /** 事件が起きているおうちか */
  trouble: (i: number) => boolean;
  /** 車が来ていて、わたれないか */
  carNear: (c: Crossing) => boolean;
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
  path: Goal[];
  /** いまいるマス */
  at: number;
  wait: number; // 建物の中にいる残り秒
  greet: number; // あいさつしている残り秒
  step: number;
  last?: string; // さいごに通った歩道の点
  crossing: Crossing | null; // いま わたっている所
  dirty: boolean; // 町が変わったので、道順を考えなおす
}

/** 建物の入口（マスのまんなかから、足の下まで） */
function doorOf(t: Tile): Pt {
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
  private map: Sidewalks | null = null;

  constructor(
    private scene: Phaser.Scene,
    private host: WalkHost,
  ) {}

  /** 町が変わった（道や建物を置いた・動かした・もどした） */
  mapChanged(): void {
    // 車の出入りなどの描きなおしでは、道順は変わらない
    const sign = this.host.tiles().map((t) => `${t.off ? 1 : 0}${t.building ?? ''}${t.road}/${t.rail}${t.deck?.layer ?? ''}${t.deck?.mask ?? ''}`).join();
    if (sign === this.sign) return;
    this.sign = sign;
    this.map = null;
    for (const w of this.list) w.dirty = true;
  }

  private walks(): Sidewalks {
    return (this.map ??= new Sidewalks(this.host.tiles(), this.host.center));
  }

  /** いま人がわたっている所（車は手前で止まる） */
  crossings(): Crossing[] {
    return this.list.flatMap((w) => (w.crossing ? [w.crossing] : []));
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

  /** spawn が false のときは、新しい人は出てこない（夕方）。frozen は、物を持ち上げている間 */
  update(dt: number, spawn: boolean, frozen: boolean): void {
    this.timer -= dt;
    if (spawn && !frozen && this.timer <= 0) {
      this.timer = 2.5 + Math.random() * 4;
      this.trySpawn();
    }
    for (const w of [...this.list]) this.step(w, dt, frozen);
  }

  /** その場所にいる人（重なっていたら、いちばん近い人） */
  at(px: number, py: number): Walker | null {
    let best: Walker | null = null;
    let bd = 32;
    for (const w of this.list) {
      if (w.state === 'in' || w.view.alpha < 0.5) continue;
      const d = Phaser.Math.Distance.Between(px, py, w.view.x, w.view.y - SIZE * 0.4);
      if (d < bd) [best, bd] = [w, d];
    }
    return best;
  }

  /** さわった人が立ち止まって手をふる。言うことばを返す */
  greet(w: Walker): string {
    // 車道の上では立ち止まらない（歩きながら こたえる）
    if (!w.crossing) w.greet = 2;
    this.scene.tweens.add({ targets: w.body, y: -26, duration: 130, yoyo: true, repeat: 1, onComplete: () => w.body.setY(0) });
    const item = CARRY.find((c) => c.key === w.item);
    if (item?.key === 'k-bag') return 'おかいもの したよ';
    if (item) return `${item.name}を かったよ`;
    return Phaser.Utils.Array.GetRandom(w.who.key === 'p-dog' ? ['こんにちは', 'わんちゃんの おさんぽだよ'] : ['こんにちは', 'おさんぽ たのしいな']);
  }

  // ───────────────────────── 出かける

  private isDest(i: number): boolean {
    return isWalkPlace(this.host.tiles()[i]) && !this.host.trouble(i);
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
    const found = this.routeFrom(home, dests);
    if (!found) return;
    const who = Phaser.Utils.Array.GetRandom(free);
    const body = this.scene.add.image(0, 0, `${who.key}-0`).setOrigin(0.5, 0.95);
    const view = this.scene.add.container(0, 0, [body]).setScale(SCALE).setAlpha(0);
    const w: Walker = { who, view, body, home, dest: found.to, state: 'out', path: [], at: -1, wait: 0, greet: 0, step: Math.random(), crossing: null, dirty: false };
    this.list.push(w);
    this.start(w, found.path);
  }

  // ───────────────────────── 道順

  /** 建物 b の前の歩道の点と、入口をつなぐ点（歩道 → 入口の順） */
  private doorway(b: number, n: Pt & { up: boolean }, side: number, i: number): Goal[] {
    const c = this.host.center(b % COLS, Math.floor(b / COLS));
    const d = doorOf(this.host.tiles()[b]);
    const pt = (x: number, y: number): Goal => ({ x, y, i, up: false });
    const door = { x: c.x + d.x, y: c.y + d.y };
    if (side === 2) return [pt(door.x, n.y), pt(door.x, door.y)];
    const front = pt(door.x, door.y + 7);
    if (side === 3) {
      // 上の道からは、建物の横を通って手前へまわる
      const sx = c.x + (door.x >= c.x ? 49 : -49);
      return [pt(sx, n.y), pt(sx, front.y), front, pt(door.x, door.y)];
    }
    return [pt(n.x, front.y), front, pt(door.x, door.y)];
  }

  /** 建物 from を出て、goals のうち行けるところ（前のほうを先に）へ行く道 */
  private routeFrom(from: number, goals: number[]): { to: number; path: Goal[] } | null {
    const m = this.walks();
    const out = m.access(from);
    if (!out.length) return null;
    const found = this.pick(m, out.map((a) => a.n), goals);
    if (!found) return null;
    const a = out.find((o) => m.nodes[o.n].key === found.path[0].key)!;
    const head = this.doorway(from, m.nodes[a.n], a.side, a.i).reverse();
    return { to: found.to, path: [...head, ...found.path] };
  }

  private pick(m: Sidewalks, starts: number[], goals: number[]): { to: number; path: Goal[] } | null {
    const { dist, path } = m.search(starts);
    for (const to of goals) {
      const c = this.host.center(to % COLS, Math.floor(to / COLS));
      let best: { n: number; side: number; i: number } | null = null;
      let bd = Infinity;
      for (const a of m.access(to)) {
        const d = dist[a.n] + Math.hypot(m.nodes[a.n].x - c.x, m.nodes[a.n].y - c.y);
        if (d < bd) [best, bd] = [a, d];
      }
      if (!best) continue;
      const steps = path(best.n).map((p): Goal => ({ x: p.x, y: p.y, i: p.i, up: p.up, key: p.key, cross: p.cross }));
      if (steps[0].i < 0) steps[0].i = steps[1]?.i ?? best.i;
      return { to, path: [...steps, ...this.doorway(to, m.nodes[best.n], best.side, best.i)] };
    }
    return null;
  }

  /** 建物から出てくる */
  private start(w: Walker, path: Goal[]): void {
    const p = path[0];
    w.view.setPosition(p.x, p.y).setAlpha(0).setDepth(10 + p.y);
    w.path = path;
    w.at = p.i;
    w.last = undefined;
    w.dirty = false;
  }

  /** 町が変わったので、いまいる歩道の点から道順を引きなおす。行けなければ おうちへ、それもだめなら そっと消える */
  private replan(w: Walker): void {
    w.dirty = false;
    const tiles = this.host.tiles();
    const goal = w.state === 'out' ? w.dest : w.home;
    const ok = (i: number) => (w.state === 'out' ? this.isDest(i) : tiles[i].building === 'house' && !tiles[i].off);
    // もう歩道から入口へ向かっていて、行き先もあるなら、そのまま入る
    if (!w.path.some((p) => p.key) && ok(goal)) return;
    const m = this.walks();
    // つぎの点か、通ったばかりの点が残っていれば、そこから
    const at = [w.path.find((p) => p.key)?.key, w.last].map((k) => (k ? m.find(k) : -1)).find((n) => n >= 0);
    if (at === undefined) return this.vanish(w);
    const found = w.state === 'out' && ok(w.dest) ? this.pick(m, [at], [w.dest]) : null;
    if (found) {
      w.path = found.path;
      return;
    }
    // おうちが動いていたら、つながっている ほかのおうちへ
    w.state = 'back';
    const homes = [w.home, ...tiles.map((_, i) => i).filter((i) => i !== w.home)].filter(ok);
    const back = this.pick(m, [at], homes);
    if (!back) return this.vanish(w);
    w.home = back.to;
    w.path = back.path;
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
    const pose = (name: string) => w.body.setTexture(`${w.who.key}-${name}`);
    if (w.greet > 0) {
      w.greet -= dt;
      pose(`w${Math.floor(w.step * 5) % 2}`);
      return;
    }
    if (w.state === 'in') {
      w.wait -= dt;
      if (w.wait <= 0 && !frozen) this.comeOut(w);
      return;
    }
    // 子どもが物を持ち上げている間は、町が仮の形なので、道順は考えなおさない。車道の上でも、わたりきってから
    if (w.dirty && !frozen && !w.crossing) {
      this.replan(w);
      if (!this.list.includes(w)) return;
    }
    let left = (SPEED[w.who.key] ?? 42) * dt;
    while (left > 0 && w.path.length) {
      const p = w.path[0];
      // しまっている踏切の手前では、立ち止まって待つ
      if (p.i !== w.at && this.host.closed(p.i)) {
        pose('0');
        return;
      }
      // 事件が起きたおうちには入らない
      if (w.path.length === 1 && this.host.trouble(w.state === 'out' ? w.dest : w.home)) {
        if (w.state === 'out') {
          w.state = 'back';
          const m = this.walks();
          const n = w.last ? m.find(w.last) : -1;
          const back = n >= 0 ? this.pick(m, [n], [w.home]) : null;
          if (!back) return this.vanish(w);
          w.path = back.path;
        }
        pose('0');
        return;
      }
      // 車が来ていたら、行ってしまうまで歩道で待つ
      if (p.cross && !w.crossing) {
        const same = this.crossings().some((c) => c.x === p.cross!.x && c.y === p.cross!.y);
        if (!same && this.host.carNear(p.cross)) {
          pose('0');
          return;
        }
        w.crossing = p.cross;
      }
      w.at = p.i;
      const d = Phaser.Math.Distance.Between(w.view.x, w.view.y, p.x, p.y);
      if (Math.abs(p.x - w.view.x) > 2) w.view.setScale(p.x < w.view.x ? -SCALE : SCALE, SCALE);
      w.view.setDepth(10 + w.view.y + (p.up ? ON_BRIDGE : 0));
      if (d <= left) {
        w.view.setPosition(p.x, p.y);
        w.path.shift();
        if (p.key) w.last = p.key;
        w.crossing = null;
        left -= d;
      } else {
        w.view.setPosition(w.view.x + ((p.x - w.view.x) * left) / d, w.view.y + ((p.y - w.view.y) * left) / d);
        left = 0;
      }
    }
    pose(`${w.crossing ? 'h' : ''}${Math.floor(w.step * 4) % 2}`);
    if (!w.path.length) this.goIn(w);
  }

  /** 入口に着いた：中に入る */
  private goIn(w: Walker): void {
    if (w.state === 'back') {
      this.vanish(w);
      return;
    }
    w.state = 'in';
    w.wait = 4 + Math.random() * 5;
  }

  /** お店などから出て、おうちへ帰る */
  private comeOut(w: Walker): void {
    const tiles = this.host.tiles();
    const t = tiles[w.dest];
    if (!isWalkPlace(t)) {
      // 建物がなくなっていたら、そのまま おしまい
      this.vanish(w);
      return;
    }
    const homes = [w.home, ...tiles.map((_, i) => i).filter((i) => i !== w.home && i !== w.dest)].filter((i) => tiles[i].building === 'house' && !tiles[i].off);
    const back = this.routeFrom(w.dest, homes);
    if (!back) {
      if (!homes.length) this.vanish(w);
      else w.wait = 3; // 道がつながるまで、中で待つ
      return;
    }
    w.home = back.to;
    w.state = 'back';
    if (t.building === 'shop') this.give(w, (t.look && ITEM_OF[buildingOf(t.look)?.key ?? '']) || 'k-bag');
    this.start(w, back.path);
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
