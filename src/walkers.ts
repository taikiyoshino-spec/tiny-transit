// 道を歩く まちの人。おうちから出て、歩道を歩いて お店などに入り、買った物を持って おうちに帰る。
// 車道は横断歩道で、車が来ていないときに手をあげてわたる（わたっている間は車が待つ）。
// 駅に行く人は、ホームで電車を待って乗り、ほかの駅で降りて お店などに寄る（駅が1つなら、ぐるっと回って帰る）。
// 駐車場にとまった車からも人が降りて、近くのお店や駅へ行き、車にもどる。
// 保存はしない（開き直すと、またおうちから出てくる）。
import Phaser from 'phaser';
import { COLS, bit, isStraight, type Tile } from './model';
import { CARRY, PEOPLE, type Person } from './people';
import { buildingOf, isBig } from './buildings';
import { Sidewalks, isWalkPlace, type Crossing, type Pt } from './sidewalk';

/** 一度に歩く組の数と、1けんの おうちから出る組の数 */
const MAX_WALKERS = 6;
const PER_HOUSE = 2;
/** 町の中での大きさ（絵は 200×200 で、足の下が y=190） */
const SIZE = 56;
export const SCALE = SIZE / 200;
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
  track?: number; // ここへ行くのに、この駅の線路を横切る（電車が近ければ待つ）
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
  /** 駅 i の近くに電車がいるか */
  trainNear: (i: number) => boolean;
  /** 走っている電車がいるか */
  hasTrain: () => boolean;
  /** 駅 i のホームに並ぶ。立つ場所を返す（いっぱいなら null） */
  joinPlatform: (w: Walker, i: number) => Pt | null;
  leavePlatform: (w: Walker) => void;
  /** 電車に乗っているか */
  aboard: (w: Walker) => boolean;
}

/** 駅のホームで待つ秒数。電車が来なければ、あきらめて帰る */
const PLATFORM_WAIT = 50;
/** 1回のお出かけで電車に乗る回数の上限（いつまでも行ったり来たりしないように） */
const MAX_RIDES = 3;
/** 線路の手前で待つ秒数の上限（短い線路で、電車がずっと近くにいるとき） */
const TRACK_WAIT = 14;

export interface Walker {
  who: Person;
  view: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Image;
  item?: string;
  home: number; // 帰るところ（おうち。車で来た人は、車をとめた駐車場）
  dest: number;
  /** out: 行くところ、in: 建物の中、back: 帰るところ、platform: ホームで待つ、ride: 電車に乗っている（乗りおりの間も） */
  state: 'out' | 'in' | 'back' | 'platform' | 'ride';
  car?: Pt; // 車で来た人の、車の場所
  onEnd?: () => void; // いなくなるとき（車の人が もどったとき）に1回だけ呼ぶ
  origin: number; // はじめに電車に乗った駅（帰りは、ここで降りる）
  boarded: number; // さいごに電車に乗った駅（-1 は、まだ）
  rides: number;
  homeward: boolean; // 用事がすんで、帰るために駅へ向かっている
  path: Goal[];
  /** いまいるマス */
  at: number;
  wait: number; // 建物の中にいる残り秒
  hold: number; // 線路の手前で待っている秒
  greet: number; // あいさつしている残り秒
  step: number;
  last?: string; // さいごに通った歩道の点
  crossing: Crossing | null; // いま わたっている所
  dirty: boolean; // 町が変わったので、道順を考えなおす
}

/** 建物の入口（マスのまんなかから、足の下まで） */
function doorOf(t: Tile): Pt {
  // たての線路の駅は、ホームが右がわにある
  if (t.building === 'station') return isStraight(t.rail) && t.rail & bit(0) ? { x: 0, y: 24 } : { x: 36, y: 20 };
  if (t.building === 'parking') return { x: 0, y: 36 };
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
  private late = false; // 夕方。電車を待たずに、みんな おうちへ帰る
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
      this.leave(w);
      if (animate) this.scene.tweens.add({ targets: w.view, alpha: 0, delay: 1200, duration: 1600, onComplete: () => w.view.destroy() });
      else w.view.destroy();
    }
    this.list = [];
    this.timer = 3;
  }

  /** spawn が false のときは、新しい人は出てこない（夕方）。frozen は、物を持ち上げている間 */
  update(dt: number, spawn: boolean, frozen: boolean): void {
    this.late = !spawn;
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
      if (w.state === 'in' || w.state === 'ride' || w.view.alpha < 0.5) continue;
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
    if (w.state === 'platform') return 'でんしゃを まってるよ';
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
    if (this.list.filter((w) => !w.car).length >= MAX_WALKERS) return;
    const tiles = this.host.tiles();
    const homes = tiles
      .map((_, i) => i)
      .filter((i) => tiles[i].building === 'house' && !tiles[i].off && !this.host.trouble(i) && this.list.filter((w) => w.home === i).length < PER_HOUSE);
    if (!homes.length) return;
    const home = Phaser.Utils.Array.GetRandom(homes);
    // 2回に1回は お店・レストラン、電車が走っていれば 10回に3回は駅、のこりは よそのおうち・動物園など
    const r = Math.random();
    const want = r < 0.5 ? 'shop' : r < 0.8 && this.host.hasTrain() ? 'station' : r < 0.67 ? 'shop' : 'other';
    const found = this.routeFrom(home, this.destsFor(want, home));
    if (found) this.add(home, found);
  }

  /** 行き先を、行きたい順に並べる。だれかが向かっている所は あとまわし */
  private destsFor(want: 'shop' | 'station' | 'other', except: number): number[] {
    const tiles = this.host.tiles();
    const group = (i: number) => (['shop', 'restaurant'].includes(tiles[i].building!) ? 'shop' : tiles[i].building === 'station' ? 'station' : 'other');
    const dests = tiles.map((_, i) => i).filter((i) => i !== except && this.isDest(i));
    const score = new Map(dests.map((i) => [i, Math.random() + (group(i) === want ? 2 : 0) - (this.list.some((w) => w.dest === i) ? 0.7 : 0)]));
    return dests.sort((a, b) => score.get(b)! - score.get(a)!);
  }

  /** 新しい人を町に出す。みんな出かけていて だれもいなければ false */
  private add(home: number, found: { to: number; path: Goal[] }, car?: Pt, onEnd?: () => void): boolean {
    const free = PEOPLE.filter((p) => !this.list.some((w) => w.who === p));
    if (!free.length) return false;
    const who = Phaser.Utils.Array.GetRandom(free);
    const body = this.scene.add.image(0, 0, `${who.key}-0`).setOrigin(0.5, 0.95);
    const view = this.scene.add.container(0, 0, [body]).setScale(SCALE).setAlpha(0);
    const w: Walker = { who, view, body, home, dest: found.to, state: 'out', car, onEnd, origin: -1, boarded: -1, rides: 0, homeward: false, path: [], at: -1, wait: 0, hold: 0, greet: 0, step: Math.random(), crossing: null, dirty: false };
    this.list.push(w);
    this.start(w, found.path);
    return true;
  }

  /**
   * 駐車場 lot にとまった車（人が降りる場所 at）から人が降りて、近くのお店や駅へ歩く。
   * もどってきたら（もどれなくなったときも）onEnd を呼ぶ。歩いて行ける所がなければ false
   */
  fromCar(lot: number, at: Pt, onEnd: () => void): boolean {
    const tiles = this.host.tiles();
    const station = Math.random() < 0.35 && this.host.hasTrain();
    const c = (i: number) => this.host.center(i % COLS, Math.floor(i / COLS));
    const near = new Map(tiles.map((_, i) => [i, Phaser.Math.Distance.Between(c(i).x, c(i).y, at.x, at.y) * (0.6 + Math.random() * 0.8)]));
    const first = (i: number) => (tiles[i].building === 'station') === station;
    const dests = tiles
      .map((_, i) => i)
      .filter((i) => this.isDest(i) && tiles[i].building !== 'house')
      .sort((a, b) => Number(first(b)) - Number(first(a)) || near.get(a)! - near.get(b)!);
    const found = this.routeFrom(lot, dests, at);
    return !!found && this.add(lot, found, at, onEnd);
  }

  // ───────────────────────── 道順

  /** 建物 b の前の歩道の点と、入口をつなぐ点（歩道 → 入口の順） */
  private doorway(b: number, n: Pt & { up: boolean }, side: number, i: number, car?: Pt): Goal[] {
    const c = this.host.center(b % COLS, Math.floor(b / COLS));
    const d = doorOf(this.host.tiles()[b]);
    const pt = (x: number, y: number): Goal => ({ x, y, i, up: false });
    // 車で来た人は、駐車場では自分の車のところ
    const door = car && this.host.tiles()[b].building === 'parking' ? car : { x: c.x + d.x, y: c.y + d.y };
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
  private routeFrom(from: number, goals: number[], car?: Pt): { to: number; path: Goal[] } | null {
    const m = this.walks();
    const out = m.access(from);
    if (!out.length) return null;
    const found = this.pick(m, out.map((a) => a.n), goals, car);
    if (!found) return null;
    const a = out.find((o) => m.nodes[o.n].key === found.path[0].key)!;
    const head = this.doorway(from, m.nodes[a.n], a.side, a.i, car).reverse();
    return { to: found.to, path: this.markTrack([...head, ...found.path], from) };
  }

  /** 駅 b の出入りで、線路のまんなかを横切るところに しるしをつける */
  private markTrack(path: Goal[], b: number): Goal[] {
    const t = this.host.tiles()[b];
    if (t.building !== 'station') return path;
    const c = this.host.center(b % COLS, Math.floor(b / COLS));
    const side = (p: Pt) => (isStraight(t.rail) && t.rail & bit(0) ? p.y > c.y : p.x > c.x);
    for (let k = 1; k < path.length; k++) {
      // 歩道どうしの間は、踏切が見てくれる
      if ((!path[k].key || !path[k - 1].key) && side(path[k]) !== side(path[k - 1])) path[k].track = b;
    }
    return path;
  }

  private pick(m: Sidewalks, starts: number[], goals: number[], car?: Pt): { to: number; path: Goal[] } | null {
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
      return { to, path: this.markTrack([...steps, ...this.doorway(to, m.nodes[best.n], best.side, best.i, car)], to) };
    }
    return null;
  }

  /** 帰れるところ。車の人は車だけ。歩きの人は自分のおうち（others なら、つながっている ほかのおうちも） */
  private basesOf(w: Walker, others = true): number[] {
    const tiles = this.host.tiles();
    if (w.car) return this.isBase(w, w.home) ? [w.home] : [];
    return [w.home, ...(others ? tiles.map((_, i) => i).filter((i) => i !== w.home && i !== w.dest) : [])].filter((i) => this.isBase(w, i));
  }

  private isBase(w: Walker, i: number): boolean {
    const t = this.host.tiles()[i];
    return !t.off && t.building === (w.car ? 'parking' : 'house');
  }

  /** 建物から出てくる（ホームに立っている人は、そこから歩きだす） */
  private start(w: Walker, path: Goal[]): void {
    const p = path[0];
    if (w.view.alpha < 0.5 || !w.view.visible) w.view.setPosition(p.x, p.y).setAlpha(0).setDepth(10 + p.y);
    w.view.setVisible(true);
    w.path = path;
    w.at = p.i;
    w.last = undefined;
    w.dirty = false;
  }

  /** 町が変わったので、いまいる歩道の点から道順を引きなおす。行けなければ おうちへ、それもだめなら そっと消える */
  private replan(w: Walker): void {
    w.dirty = false;
    const goal = w.state === 'out' ? w.dest : w.home;
    const ok = (i: number) => (w.state === 'out' ? this.isDest(i) : this.isBase(w, i));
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
    const back = this.pick(m, [at], this.basesOf(w), w.car);
    if (!back) return this.vanish(w);
    w.home = back.to;
    w.path = back.path;
  }

  /** いなくなる前の片づけ：ホームの列からぬけ、車の人なら車に知らせる */
  private leave(w: Walker): void {
    this.host.leavePlatform(w);
    const end = w.onEnd;
    w.onEnd = undefined;
    end?.();
  }

  /** そっと消える（おうちや車に入ったときも） */
  vanish(w: Walker): void {
    if (!this.list.includes(w)) return;
    this.leave(w);
    this.list = this.list.filter((o) => o !== w);
    this.scene.tweens.add({ targets: w.view, alpha: 0, duration: 400, onComplete: () => w.view.destroy() });
  }

  // ───────────────────────── 毎コマ

  private step(w: Walker, dt: number, frozen: boolean): void {
    w.step += dt;
    if (w.state === 'ride') return this.riding(w, dt);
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
    if (w.state === 'platform') {
      // ホームの列の場所まで歩いて、電車を待つ
      const p = w.path[0];
      const d = p ? Phaser.Math.Distance.Between(w.view.x, w.view.y, p.x, p.y) : 0;
      const go = Math.min(d, 42 * dt);
      if (d > 1) w.view.setPosition(w.view.x + ((p.x - w.view.x) * go) / d, w.view.y + ((p.y - w.view.y) * go) / d);
      w.view.setDepth(10 + w.view.y);
      pose(d > 1 ? `${Math.floor(w.step * 4) % 2}` : '0');
      w.wait -= dt;
      if ((w.wait <= 0 || this.late) && !frozen) {
        // 電車が来ない駅だったとき（夕方は、待っている人みんな）は、あきらめて帰る
        this.host.leavePlatform(w);
        w.rides = MAX_RIDES;
        this.goBack(w, w.dest);
      }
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
          const back = n >= 0 ? this.pick(m, [n], this.basesOf(w, false), w.car) : null;
          if (!back) return this.vanish(w);
          w.path = back.path;
        }
        pose('0');
        return;
      }
      // 駅の線路を横切る前に、電車が近ければ待つ
      if (p.track !== undefined) {
        if (this.host.trainNear(p.track) && w.hold < TRACK_WAIT) {
          w.hold += dt;
          pose('0');
          return;
        }
        w.hold = 0;
        p.track = undefined;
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
    if (this.host.tiles()[w.dest].building === 'station' && this.toPlatform(w)) return;
    w.state = 'in';
    w.wait = 4 + Math.random() * 5;
  }

  // ───────────────────────── 電車

  /** 駅 w.dest のホームに並ぶ。電車がいない・もう何度も乗った・いっぱいのときは false */
  private toPlatform(w: Walker): boolean {
    if (this.late || !this.host.hasTrain() || w.rides >= MAX_RIDES) return false;
    const spot = this.host.joinPlatform(w, w.dest);
    if (!spot) return false;
    if (w.view.alpha < 0.5) {
      const c = this.host.center(w.dest % COLS, Math.floor(w.dest / COLS));
      const d = doorOf(this.host.tiles()[w.dest]);
      w.view.setPosition(c.x + d.x, c.y + d.y);
    }
    w.state = 'platform';
    w.wait = PLATFORM_WAIT;
    this.stand(w, spot);
    return true;
  }

  /** ホームで立つ場所が決まった（前の人が乗って、つめたときも） */
  stand(w: Walker, spot: Pt): void {
    w.path = [{ x: spot.x, y: spot.y, i: w.dest, up: false }];
  }

  /** 電車が来て、乗りはじめる（絵を動かすのは GameScene） */
  board(w: Walker): void {
    w.state = 'ride';
    w.boarded = w.dest;
    if (w.origin < 0) w.origin = w.dest;
    w.rides++;
    w.wait = 5;
    w.greet = 0;
    w.path = [];
    w.view.setAlpha(1);
    w.body.setTexture(`${w.who.key}-0`);
  }

  /** 乗っているか（乗りおりの絵の間は、しばらく待つ）。電車がカードにもどされたら、いなくなる */
  private riding(w: Walker, dt: number): void {
    if (this.host.aboard(w)) w.wait = 5;
    else if ((w.wait -= dt) <= 0) this.vanish(w);
  }

  /** 駅 i で電車を降りた。まだ用事がすんでいなければ近くのお店などへ、すんでいれば帰る */
  alight(w: Walker, i: number): void {
    if (!this.list.includes(w)) return;
    w.view.setVisible(true).setAlpha(1).setScale(SCALE);
    w.dirty = false;
    w.dest = i;
    if (this.host.tiles()[i].building !== 'station') return this.vanish(w);
    if (i !== w.boarded && !w.homeward && !this.late) {
      const tiles = this.host.tiles();
      const places = this.destsFor(Math.random() < 0.8 ? 'shop' : 'other', i).filter((k) => k !== w.home && tiles[k].building !== 'station');
      const found = this.routeFrom(i, places);
      if (found) {
        w.dest = found.to;
        w.state = 'out';
        this.start(w, found.path);
        return;
      }
    }
    this.goBack(w, i);
  }

  /** 建物 from から帰る。歩いて帰れなければ、駅から電車で。それもだめなら、つながっている ほかのおうちへ */
  private goBack(w: Walker, from: number): void {
    const go = (found: { to: number; path: Goal[] } | null, state: 'back' | 'out'): boolean => {
      if (!found) return false;
      if (state === 'back') w.home = found.to;
      else w.dest = found.to;
      w.state = state;
      this.start(w, found.path);
      return true;
    };
    if (go(this.routeFrom(from, this.basesOf(w, false), w.car), 'back')) return;
    const tiles = this.host.tiles();
    if (!this.late && w.boarded >= 0 && w.rides < MAX_RIDES && this.host.hasTrain()) {
      w.homeward = true;
      if (tiles[from].building === 'station') {
        w.dest = from;
        if (this.toPlatform(w)) return;
        // ホームがいっぱいなので、駅の中で空くのを待つ
        w.state = 'in';
        w.wait = 3;
        return;
      }
      const stations = tiles.map((_, i) => i).filter((i) => tiles[i].building === 'station' && this.isDest(i));
      if (go(this.routeFrom(from, stations), 'out')) return;
    }
    const homes = this.basesOf(w);
    if (go(this.routeFrom(from, homes, w.car), 'back')) return;
    // 道がつながるまで、中で待つ。車の人、ホームにいる人、電車で来て帰れなくなった人は、そこで おしまい
    if (!homes.length || w.car || w.rides > 0 || tiles[from].building === 'station') return this.vanish(w);
    w.state = 'in';
    w.wait = 3;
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
    // 帰りに駅で空くのを待っていた人は、もう一度ホームへ。はじめて来た人も、ホームが空いていれば乗る
    if (t.building === 'station' && (w.homeward || w.rides === 0) && this.toPlatform(w)) return;
    if (t.building === 'shop' && !w.item) this.give(w, (t.look && ITEM_OF[buildingOf(t.look)?.key ?? '']) || 'k-bag');
    this.goBack(w, w.dest);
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
