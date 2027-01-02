// 動物園の えさやり：えさの そうこの中身、トラックの木の実集めと買い物、おなかのすいた動物、飼育員。
// 待たせても動物は弱らず、いなくならない。
import Phaser from 'phaser';
import { FEEDS } from './keeper';
import { COLS, DIRS, idx, inBounds, parkTiles, type Tile } from './model';
import { sfx as rawSfx } from './sound';

/** そうこに、1種類につき いくつまで入るか */
const STOCK_MAX = 9;
/** トラックが いちどに積める木の実の数（肉と魚は、これとは別に買ってくる。木の実でいっぱいで買えない、とならないように） */
const CARGO_MAX = 8;
const FRUITS = ['f-acorn', 'f-apple', 'f-orange', 'f-peach', 'f-cherry'];
/** 重ねてできた木で とれる木の実（書いていない木は どんぐり） */
const FRUIT_OF: Record<string, string> = { 'm-apple': 'f-apple', 'm-orange': 'f-orange', 'm-peach': 'f-peach', 'm-sakura': 'f-cherry' };
/** 肉や魚を食べる動物。ほかの動物は木の実 */
const DIET: Record<string, string> = { 'a-lion': 'f-meat', 'a-crocodile': 'f-meat', 'a-penguin': 'f-fish', 'a-polarbear': 'f-fish' };
/** 肉と魚を売っているお店（ふつうの おみせ・コンビニ・デパート） */
const FOOD_SHOPS = ['m-convenience', 'm-department'];
/** はじめから そうこに入っている分 */
const FIRST_STOCK: Record<string, number> = { 'f-apple': 2, 'f-acorn': 2 };

/** 絵の大きさ（飼育員は 200×200 で、足の下が y=190） */
const KEEPER_SCALE = 0.36;
const KEEPER_SPEED = 95;
const BUBBLE_SCALE = 0.36;
const FIRST_HUNGRY = 12;
const nextHungry = () => 30 + Math.random() * 25;
/** 食べたあと、しばらくは おなかがすかない（秒） */
const FULL_TIME = 120;
/** 「おなかが すいた」と声で教える間隔（秒） */
const CALL_EVERY = 100;

export const feedName = (key: string) => FEEDS.find((f) => f.key === key)?.name ?? '';
const baseOf = (look?: string) => (look ?? '').replace(/-[12]$/, '');

interface Hungry {
  want: string;
  view: Phaser.GameObjects.Container;
  food: Phaser.GameObjects.Image;
  coming: boolean; // 飼育員が向かっている
}

interface Keeper {
  img: Phaser.GameObjects.Image;
  key: string;
  path: number[]; // 入口から動物まで（入口と動物のマスも含む）
  at: number; // path の何番目へ向かっているか
  feed: string;
  state: 'go' | 'feed' | 'back';
  wait: number;
  step: number;
}

export interface FeedingHost {
  tiles: () => Tile[];
  center: (x: number, y: number) => { x: number; y: number };
  /** そうこ store から、道で i のとなりまで行けるか */
  reach: (store: number, i: number) => boolean;
  sprite: (i: number) => Phaser.GameObjects.Image | undefined;
  hop: (i: number) => void;
  parkedAt: (store: number) => boolean; // トラックが そうこの中に見えているか
  say: (text: string) => void;
  sfx: typeof rawSfx;
  save: () => void;
  changed: () => void; // そうこや荷台の見た目を直す
}

export class Feeding {
  /** そうこの中身。null は、まだ動物園をもらっていないとき */
  stock: Record<string, number> | null = null;
  /** トラックに積んでいる物 */
  cargo: string[] = [];
  private hungry = new Map<number, Hungry>();
  private full = new Map<number, number>();
  private keepers: Keeper[] = [];
  private timer = FIRST_HUNGRY;
  private callIn = 0;
  private checkIn = 0;
  private unloading = false;
  private turn = 0;

  constructor(
    private scene: Phaser.Scene,
    private host: FeedingHost,
  ) {}

  open(): void {
    this.stock ??= { ...FIRST_STOCK };
  }

  count(key: string): number {
    return this.stock?.[key] ?? 0;
  }

  /** そうこに何か入っているか（絵を変える） */
  get filled(): boolean {
    return Object.values(this.stock ?? {}).some((n) => n > 0);
  }

  private stores(): number[] {
    return this.host.tiles().flatMap((t, i) => (t.building === 'feedstore' ? [i] : []));
  }

  private sellsFood(t: Tile): boolean {
    return t.building === 'shop' && (!t.look || FOOD_SHOPS.includes(baseOf(t.look)));
  }

  /** トラックが買いに行けるお店が、町にあるか。なければ、肉と魚は いつでもそうこにある */
  private hasShop(): boolean {
    const tiles = this.host.tiles();
    const stores = this.stores();
    return tiles.some((t, i) => this.sellsFood(t) && stores.some((s) => this.host.reach(s, i)));
  }

  /** まちの動物園にいる動物が食べる、肉・魚の種類 */
  private meats(): string[] {
    const tiles = this.host.tiles();
    return [...new Set([...parkTiles(tiles, 'zoo')].map((i) => DIET[tiles[i].animal ?? '']).filter(Boolean))];
  }

  // ───────────────────────── トラック

  private fruits(): number {
    return this.cargo.filter((c) => FRUITS.includes(c)).length;
  }

  /** i のマスで、トラックが いま積める物 */
  private goods(i: number): string[] {
    const t = this.host.tiles()[i];
    const loaded = (k: string) => this.cargo.filter((c) => c === k).length;
    const room = (k: string) => STOCK_MAX - this.count(k) - loaded(k);
    const out: string[] = [];
    if (t.building === 'tree') {
      const k = FRUIT_OF[baseOf(t.look)] ?? 'f-acorn';
      const n = t.look?.endsWith('-2') ? 3 : 2;
      for (let j = 0; j < Math.min(n, room(k), CARGO_MAX - this.fruits()); j++) out.push(k);
    } else if (this.sellsFood(t)) {
      for (const k of this.meats()) for (let j = 0; j < Math.min(2, room(k)); j++) out.push(k);
    }
    return out;
  }

  /** トラックが次に寄りたいマス（木と、肉や魚を売るお店）。seen は、この おでかけで もう寄ったマス */
  goals(seen: Set<number>): number[] {
    if (!this.stock) return [];
    return this.host.tiles().flatMap((t, i) => ((t.building === 'tree' || t.building === 'shop') && !seen.has(i) && this.goods(i).length ? [i] : []));
  }

  /** トラックが (x, y) を通った。となりの木から木の実をとり、お店で買う。何か積んだら、止まる秒数を返す */
  pass(x: number, y: number, seen: Set<number>, truck: Phaser.GameObjects.Image): number {
    if (!this.stock) return 0;
    const got: string[] = [];
    for (const [dx, dy] of DIRS) {
      if (!inBounds(x + dx, y + dy)) continue;
      const i = idx(x + dx, y + dy);
      if (seen.has(i)) continue;
      const items = this.goods(i);
      if (!items.length) continue;
      seen.add(i);
      this.cargo.push(...items);
      got.push(...items);
      const c = this.host.center(x + dx, y + dy);
      const s = this.host.sprite(i);
      if (s) this.scene.tweens.add({ targets: s, angle: { from: -4, to: 4 }, duration: 80, yoyo: true, repeat: 3, onComplete: () => s.setAngle(0) });
      items.forEach((k, j) => {
        const from = { x: c.x + (j - (items.length - 1) / 2) * 26, y: c.y - 16 };
        this.fly(k, from, () => ({ x: truck.x - (truck.flipX ? -14 : 14), y: truck.y - 34 }), j * 130);
      });
    }
    if (!got.length) return 0;
    this.host.sfx.pop();
    this.host.say([...new Set(got)].map((k) => `${feedName(k)}！`).join('。'));
    this.scene.time.delayedCall(900, () => this.host.changed());
    this.host.save();
    return 1.4;
  }

  /** 食べ物が、ぽんと出て to へ飛んでいく */
  private fly(key: string, from: { x: number; y: number }, to: () => { x: number; y: number }, delay: number, done?: () => void): void {
    const img = this.scene.add.image(from.x, from.y, key).setScale(0.05).setDepth(1500);
    this.scene.tweens.chain({
      targets: img,
      tweens: [
        { y: from.y - 22, scale: 0.24, duration: 300, delay, ease: 'Back.easeOut' },
        { x: () => to().x, y: () => to().y, scale: 0.12, duration: 340, delay: 160, ease: 'Quad.easeIn' },
      ],
      onComplete: () => {
        img.destroy();
        done?.();
      },
    });
  }

  /** トラックが そうこに帰っていたら、積んできた物を棚に入れる */
  private unload(): void {
    if (!this.cargo.length || this.unloading || !this.stock) return;
    const store = this.stores().find((i) => this.host.parkedAt(i));
    if (store === undefined) return;
    const items = this.cargo;
    this.cargo = [];
    for (const k of items) this.stock[k] = Math.min(STOCK_MAX, this.count(k) + 1);
    this.unloading = true;
    const c = this.host.center(store % COLS, Math.floor(store / COLS));
    items.forEach((k, j) =>
      this.fly(k, { x: c.x - 20 + ((j * 17) % 50), y: c.y + 14 }, () => ({ x: c.x + 14, y: c.y + 4 }), j * 120, () => {
        if (j < items.length - 1) return;
        this.unloading = false;
        this.host.changed();
      }),
    );
    this.host.changed();
    this.host.save();
  }

  // ───────────────────────── おなかのすいた動物

  /** この動物に あげられる えさ。なければ null */
  private feedFor(h: Hungry): string | null {
    if (!FRUITS.includes(h.want)) return this.count(h.want) > 0 || !this.hasShop() ? h.want : null;
    if (this.count(h.want) > 0) return h.want;
    return FRUITS.find((k) => this.count(k) > 0) ?? null;
  }

  private startHungry(): void {
    const tiles = this.host.tiles();
    if (!this.stores().length) return;
    const all = [...parkTiles(tiles, 'zoo')].filter((i) => tiles[i].building === 'animal');
    if (this.hungry.size >= (all.length > 5 ? 3 : 2)) return;
    const free = all.filter((i) => !this.hungry.has(i) && !this.full.has(i));
    if (!free.length) return;
    this.makeHungry(Phaser.Utils.Array.GetRandom(free));
    if (this.callIn > 0) return;
    this.callIn = CALL_EVERY;
    this.host.say('おなかが すいた どうぶつが いるよ');
  }

  makeHungry(i: number): void {
    const have = FRUITS.filter((k) => this.count(k) > 0);
    const want = DIET[this.host.tiles()[i].animal ?? ''] ?? Phaser.Utils.Array.GetRandom(have.length ? have : FRUITS.slice(0, 2));
    const c = this.host.center(i % COLS, Math.floor(i / COLS));
    const food = this.scene.add.image(0, -20, want).setScale(0.6);
    const view = this.scene.add
      .container(c.x + 24, c.y - 36, [this.scene.add.image(0, 0, 'z-hungry'), food])
      .setScale(0.05)
      .setDepth(1400);
    this.scene.tweens.add({ targets: view, scale: BUBBLE_SCALE, duration: 350, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: food, angle: { from: -7, to: 7 }, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.hungry.set(i, { want, view, food, coming: false });
    this.host.sfx.soft();
  }

  private drop(i: number): void {
    const h = this.hungry.get(i);
    if (!h) return;
    this.scene.tweens.killTweensOf([h.view, h.food]);
    h.view.destroy();
    this.hungry.delete(i);
  }

  /** 地図の点 (x, y) の ふきだし */
  bubbleAt(x: number, y: number): number | null {
    for (const [i, h] of this.hungry) if (Phaser.Math.Distance.Between(x, y, h.view.x, h.view.y - 6) < 32) return i;
    return null;
  }

  /** 動物をさわった。おなかがすいていて、えさやりを始めたか、わけを言ったら true */
  tap(i: number): boolean {
    const h = this.hungry.get(i);
    if (!h || !this.stock) return false;
    this.host.hop(i);
    if (h.coming) {
      this.host.sfx.pop();
      return true;
    }
    const feed = this.feedFor(h);
    if (!feed) {
      this.host.sfx.soft();
      this.host.say(h.want === 'f-meat' ? 'トラックで おにくを かってこよう' : h.want === 'f-fish' ? 'トラックで おさかなを かってこよう' : 'トラックで きのみを あつめてこよう');
      // どこをさわるか わかるように、そうこを ゆらす
      for (const s of this.stores()) {
        const img = this.host.sprite(s);
        if (img) this.scene.tweens.add({ targets: img, scaleX: 1.15, scaleY: 0.88, duration: 130, yoyo: true, repeat: 2, onComplete: () => img.setScale(1) });
      }
      return true;
    }
    const path = this.zooPath(i);
    if (!path) return false;
    if (this.count(feed) > 0) this.stock[feed]--;
    h.coming = true;
    h.food.setTexture(feed);
    const c = this.host.center(path[0] % COLS, Math.floor(path[0] / COLS));
    const key = `z-keeper${(this.turn++ % 2) + 1}`;
    const img = this.scene.add.image(c.x, c.y + 40, `${key}-0`).setOrigin(0.5, 0.95).setScale(KEEPER_SCALE).setAlpha(0);
    this.scene.tweens.add({ targets: img, alpha: 1, duration: 250 });
    this.keepers.push({ img, key, path, at: 1, feed, state: 'go', wait: 0.25, step: 0 });
    this.host.sfx.pop();
    this.host.say('しいくいんさんが いくよ');
    this.host.changed();
    this.host.save();
    return true;
  }

  /** 入口から動物 i までの、園の中の道 */
  private zooPath(i: number): number[] | null {
    const tiles = this.host.tiles();
    const zoo = parkTiles(tiles, 'zoo');
    if (!zoo.has(i)) return null;
    const prev = new Map<number, number>([[i, -1]]);
    const queue = [i];
    while (queue.length) {
      const u = queue.shift()!;
      if (tiles[u].building === 'zoo') {
        const path = [u];
        while (prev.get(path[path.length - 1])! >= 0) path.push(prev.get(path[path.length - 1])!);
        return path;
      }
      for (const [dx, dy] of DIRS) {
        const x = (u % COLS) + dx;
        const y = Math.floor(u / COLS) + dy;
        if (!inBounds(x, y)) continue;
        const n = idx(x, y);
        if (zoo.has(n) && !prev.has(n)) {
          prev.set(n, u);
          queue.push(n);
        }
      }
    }
    return null;
  }

  /** 飼育員が path の k 番目で立つところ（動物の足もと。えさをあげるときは、動物の左） */
  private spot(k: Keeper, n: number): { x: number; y: number } {
    const i = k.path[n];
    const c = this.host.center(i % COLS, Math.floor(i / COLS));
    return n === k.path.length - 1 ? { x: c.x - 32, y: c.y + 42 } : { x: c.x, y: c.y + 42 };
  }

  private stepKeeper(k: Keeper, dt: number): boolean {
    k.img.setDepth(10 + k.img.y);
    if (k.wait > 0) {
      k.wait -= dt;
      return true;
    }
    const goal = k.path[k.path.length - 1];
    if (k.state === 'feed') {
      k.state = 'back';
      k.at = k.path.length - 2;
    }
    if (k.at < 0) {
      this.scene.tweens.add({ targets: k.img, alpha: 0, duration: 250, onComplete: () => k.img.destroy() });
      return false;
    }
    const to = this.spot(k, k.at);
    const d = Phaser.Math.Distance.Between(k.img.x, k.img.y, to.x, to.y);
    const move = KEEPER_SPEED * dt;
    if (Math.abs(to.x - k.img.x) > 2) k.img.setFlipX(to.x < k.img.x);
    k.step += dt;
    k.img.setTexture(`${k.key}-${Math.floor(k.step * 6) % 2 ? 'w1' : 'w0'}`);
    if (d > move) {
      k.img.x += ((to.x - k.img.x) / d) * move;
      k.img.y += ((to.y - k.img.y) / d) * move;
      return true;
    }
    k.img.setPosition(to.x, to.y);
    if (k.state === 'back') {
      k.at--;
      return true;
    }
    if (k.at < k.path.length - 1) {
      k.at++;
      return true;
    }
    // 動物のところに着いた
    k.img.setTexture(`${k.key}-1`).setFlipX(false);
    k.state = 'feed';
    k.wait = 2;
    this.eat(goal, k);
    return true;
  }

  private eat(i: number, k: Keeper): void {
    this.drop(i);
    this.full.set(i, FULL_TIME);
    const c = this.host.center(i % COLS, Math.floor(i / COLS));
    this.fly(k.feed, { x: k.img.x + 14, y: k.img.y - 26 }, () => ({ x: c.x + 8, y: c.y - 4 }), 0, () => {
      if (this.host.tiles()[i].building !== 'animal') return;
      this.host.hop(i);
      this.host.sfx.chime();
      this.host.say('もぐもぐ。おいしいね！');
      for (let n = 0; n < 3; n++) {
        const heart = this.scene.add.image(c.x + (n - 1) * 24, c.y - 24, 'z-heart').setScale(0.05).setDepth(1501);
        this.scene.tweens.chain({
          targets: heart,
          tweens: [
            { scale: n === 1 ? 0.24 : 0.16, y: c.y - 44, duration: 300, delay: n * 140, ease: 'Back.easeOut' },
            { y: c.y - 86, alpha: 0, duration: 800, ease: 'Sine.easeIn' },
          ],
          onComplete: () => heart.destroy(),
        });
      }
    });
  }

  // ───────────────────────── 毎コマ

  /** calm は、新しく おなかをすかせてよいとき（問題や事件の最中でない） */
  update(dt: number, calm: boolean): void {
    if (!this.stock) return;
    this.callIn -= dt;
    for (const [i, s] of this.full) {
      if (s <= dt) this.full.delete(i);
      else this.full.set(i, s - dt);
    }
    this.keepers = this.keepers.filter((k) => {
      // 園の形が変わって道がなくなったら、飼育員は帰る（もっていた えさは そうこへ もどす）
      const zoo = k.path.every((i) => ['animal', 'zoo'].includes(this.host.tiles()[i].building ?? ''));
      if (zoo) return this.stepKeeper(k, dt);
      if (k.state === 'go') {
        this.stock![k.feed] = Math.min(STOCK_MAX, this.count(k.feed) + 1);
        const h = this.hungry.get(k.path[k.path.length - 1]);
        if (h) h.coming = false;
      }
      this.scene.tweens.killTweensOf(k.img);
      k.img.destroy();
      return false;
    });
    this.unload();
    this.checkIn -= dt;
    if (this.checkIn <= 0) {
      this.checkIn = 0.4;
      const tiles = this.host.tiles();
      const zoo = parkTiles(tiles, 'zoo');
      const open = this.stores().length > 0;
      for (const [i, h] of [...this.hungry]) {
        const diet = DIET[tiles[i].animal ?? ''];
        // 動物がいなくなったり、ほかの動物に入れかわったりしたら、ふきだしを消す
        if (!open || !zoo.has(i) || tiles[i].building !== 'animal' || (diet ? diet !== h.want : !FRUITS.includes(h.want))) {
          if (!h.coming) this.drop(i);
          continue;
        }
        // ほしい木の実が なくなって、ほかの木の実があれば、ふきだしの絵も かえる
        const feed = h.coming ? null : this.feedFor(h);
        if (feed && feed !== h.want) {
          h.want = feed;
          h.food.setTexture(feed);
        }
      }
    }
    if (!calm) return;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = nextHungry();
    this.startHungry();
  }

  /** 夜になるとき、ふきだしと飼育員を片づける */
  clear(): void {
    for (const i of [...this.hungry.keys()]) this.drop(i);
    for (const k of this.keepers) {
      if (k.state === 'go' && this.stock) this.stock[k.feed] = Math.min(STOCK_MAX, this.count(k.feed) + 1);
      this.scene.tweens.killTweensOf(k.img);
      k.img.destroy();
    }
    this.keepers = [];
    this.timer = FIRST_HUNGRY;
  }

  /** 動作確認用 */
  debug() {
    return { stock: this.stock, cargo: this.cargo, hungry: [...this.hungry].map(([i, h]) => [i, h.want, h.coming]), keepers: this.keepers.map((k) => k.state) };
  }
}
