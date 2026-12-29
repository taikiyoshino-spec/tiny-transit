// おみせ・おうち・木を 重ねたときに できるもの。絵はすべてコードで描くオリジナル（実在のお店の色分けやマークはまねず、文字も入れない）。
// 動物や畑と同じく、一覧 → 絵 → 保護者が1つずつ確かめて（checked）から出す。
import Phaser from 'phaser';
import { Pen, oval, pen, sticker } from './animals';

type G = Phaser.GameObjects.Graphics;

export type MergeBase = 'shop' | 'restaurant' | 'parking' | 'house' | 'tree';
export interface Building {
  key: string; // 絵のキー。`${key}-1`（はじめて重ねた）と `${key}-2`（同じ物を重ねて大きくなった）
  base: MergeBase;
  name: string;
  checked: boolean; // 保護者が「分かる」と確認したか
}

export const BUILDINGS: Building[] = [
  { key: 'm-bakery', base: 'shop', name: 'パンやさん', checked: true },
  { key: 'm-cake', base: 'shop', name: 'ケーキやさん', checked: true },
  { key: 'm-flower', base: 'shop', name: 'おはなやさん', checked: true },
  { key: 'm-toy', base: 'shop', name: 'おもちゃやさん', checked: true },
  { key: 'm-ice', base: 'shop', name: 'アイスやさん', checked: true },
  { key: 'm-convenience', base: 'shop', name: 'コンビニ', checked: true },
  { key: 'm-department', base: 'shop', name: 'デパート', checked: true },
  { key: 'm-ramen', base: 'restaurant', name: 'ラーメンやさん', checked: true },
  { key: 'm-sushi', base: 'restaurant', name: 'おすしやさん', checked: true },
  { key: 'm-curry', base: 'restaurant', name: 'カレーやさん', checked: true },
  { key: 'm-burger', base: 'restaurant', name: 'ハンバーガーやさん', checked: true },
  { key: 'm-pizza', base: 'restaurant', name: 'ピザやさん', checked: true },
  { key: 'm-takoyaki', base: 'restaurant', name: 'たこやきやさん', checked: true },
  { key: 'm-gyudon', base: 'restaurant', name: 'ぎゅうどんやさん', checked: true },
  { key: 'm-multistory', base: 'parking', name: 'りったい ちゅうしゃじょう', checked: true },
  { key: 'm-gas', base: 'parking', name: 'ガソリンスタンド', checked: true },
  { key: 'm-carwash', base: 'parking', name: 'せんしゃじょう', checked: true },
  { key: 'm-charge', base: 'parking', name: 'じゅうでんスタンド', checked: true },
  { key: 'm-garage', base: 'parking', name: 'せいびこうじょう', checked: true },
  { key: 'm-tall', base: 'house', name: '2かいだての おうち', checked: true },
  { key: 'm-treehouse', base: 'house', name: 'ツリーハウス', checked: true },
  { key: 'm-sweets', base: 'house', name: 'おかしの おうち', checked: true },
  { key: 'm-mushroom', base: 'house', name: 'きのこの おうち', checked: true },
  { key: 'm-castle', base: 'house', name: 'おしろ', checked: true },
  { key: 'm-apple', base: 'tree', name: 'りんごの き', checked: true },
  { key: 'm-orange', base: 'tree', name: 'みかんの き', checked: true },
  { key: 'm-peach', base: 'tree', name: 'ももの き', checked: true },
  { key: 'm-sakura', base: 'tree', name: 'さくらの き', checked: true },
  { key: 'm-maple', base: 'tree', name: 'もみじの き', checked: true },
];

/** 絵のキー（m-bakery-1 など）から、その種類 */
export const buildingOf = (look: string): Building | undefined => BUILDINGS.find((b) => look.startsWith(`${b.key}-`));
/** いちばん大きくなった絵か */
export const isBig = (look: string): boolean => look.endsWith('-2');
/** 子どもに読む名前（大きくなった物は「おおきな 〇〇」） */
export function lookName(look: string): string {
  const b = buildingOf(look);
  if (!b) return '';
  return isBig(look) ? `おおきな ${b.name}` : b.name;
}

const S = 2; // 座標は 100×100（1マス）で考え、2倍の細かさで描く
const GLASS = 0xbfe9ff;
const WOOD = 0x92400e;

/** `${key}-big`（200×200）と、地図やカードに置く key（ほかの建物と同じ 100×100）の2枚を作る */
function bake(scene: Phaser.Scene, key: string, draw: (g: G) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(`${key}-big`, 100 * S, 100 * S);
  g.destroy();
  const small = scene.textures.createCanvas(key, 100, 100)!;
  small.context.imageSmoothingQuality = 'high';
  small.context.drawImage(scene.textures.get(`${key}-big`).getSourceImage() as HTMLCanvasElement, 0, 0, 100, 100);
  small.refresh();
}

const shade = (d: Pen, x: number, y: number, w: number) => d.e(x, y, w, 7, 0x000000, 0.13);

function star(x: number, y: number, r: number, inner = 0.45, n = 5): number[][] {
  return Array.from({ length: n * 2 }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / n;
    const q = k % 2 ? r * inner : r;
    return [x + Math.cos(a) * q, y + Math.sin(a) * q];
  });
}

function flag(p: Pen, x: number, y: number, h: number, c: number): void {
  p.l([[x, y], [x, y - h]], 1.4, 0x6b7280).p([[x + 0.5, y - h], [x + 9, y - h + 3], [x + 0.5, y - h + 6]], c);
}

/** 5まいの花びらの花 */
function bloom(p: Pen, x: number, y: number, r: number, c: number, mid = 0xfde047): void {
  for (let k = 0; k < 5; k++) {
    const a = -Math.PI / 2 + (k * Math.PI * 2) / 5;
    p.c(x + Math.cos(a) * r * 0.58, y + Math.sin(a) * r * 0.58, r * 0.46, c);
  }
  p.c(x, y, r * 0.34, mid);
}

// ───────────────────────── おみせ

interface ShopLook {
  out: number; // 縁取り
  wall: number;
  a: number; // 日よけの色
  b: number;
  goods: (d: Pen, x: number, y: number) => void; // 窓の品物1つ（下の まんなかが x, y）
  lantern?: number; // 両がわの ちょうちん
  icon: (g: G, x: number, y: number, k: number) => void; // 屋根の上の大きな目印（下の まんなかが x, y、高さは約32×k）
}

/** 駐車場つきの お店。big は2かいだてで、横はばいっぱい */
function shop(g: G, big: boolean, o: ShopLook): void {
  const d = pen(g);
  d.r(4, 66, 92, 30, 3, 0x9ca3af).r(48.5, 70, 3, 22, 1, 0xffffff);
  const [x, w, top] = big ? [5, 90, 21] : [18, 64, 40];
  const aw = big ? 42 : 40;
  sticker(g, o.out, (p) => p.r(x, top, w, 67 - top, big ? 4 : 2, o.wall));
  if (big) for (const wx of [10, 77]) d.r(wx, 26, 13, 11, 2, 0xffffff).r(wx + 1.5, 27.5, 10, 8, 1, GLASS);
  // まど と ドア
  const gx = x + 5;
  const gw = big ? 50 : 30;
  d.r(gx, aw + 9, gw, 14, 1.5, 0xffffff).r(gx + 1.5, aw + 9, gw - 3, 12.5, 1, GLASS);
  const n = big ? 5 : 3;
  for (let i = 0; i < n; i++) o.goods(d, gx + (gw * (i + 0.5)) / n, aw + 20.5);
  const dx = x + w - (big ? 27 : 23);
  const dw = big ? 21 : 17;
  d.r(dx, aw + 9, dw, 67 - aw - 9, 1.5, WOOD).r(dx + 2.5, aw + 11, dw - 5, 9, 1, GLASS).c(dx + dw - 4, aw + 21.5, 1.1, 0xfde047);
  // しましまの日よけ
  const k = big ? 9 : 7;
  const x0 = x - 3;
  const sw = (w + 6) / k;
  sticker(g, o.out, (p) => {
    p.r(x0, aw - 3, w + 6, 8, 1, o.a);
    for (let i = 0; i < k; i++) p.c(x0 + sw * (i + 0.5), aw + 5, sw / 2, i % 2 ? o.b : o.a);
  });
  for (let i = 0; i < k; i++) d.r(x0 + sw * i, aw - 3, sw, 8, 0, i % 2 ? o.b : o.a);
  if (o.lantern)
    for (const lx of big ? [7, 93] : [15, 85]) {
      sticker(g, o.out, (p) => p.r(lx - 2.5, aw + 8, 5, 13, 1, 0x1f2937).e(lx, aw + 14.5, 9.5, 10.5, o.lantern!));
      d.l([[lx - 3.6, aw + 12.5], [lx + 3.6, aw + 12.5]], 0.6, 0xffffff, 0.6).l([[lx - 3.6, aw + 16.5], [lx + 3.6, aw + 16.5]], 0.6, 0xffffff, 0.6);
    }
  o.icon(g, 50, aw - 4, big ? 1.12 : 1);
  if (big) sticker(g, 0x374151, (p) => (flag(p, 9, 20, 14, o.a), flag(p, 87, 20, 14, o.a)));
}

const SHOPS: Record<string, ShopLook> = {
  'm-bakery': {
    out: 0x7c2d12, wall: 0xfef3c7, a: 0xf59e0b, b: 0xfffbeb,
    goods: (d, x, y) => d.e(x, y - 3, 8, 5.5, 0xd97706).l([[x - 1.5, y - 4.5], [x - 0.5, y - 2.5]], 0.8, 0xfef3c7).l([[x + 1, y - 4.5], [x + 2, y - 2.5]], 0.8, 0xfef3c7),
    icon: (g, x, y, k) => {
      // やまがたの食パン
      sticker(g, 0x7c2d12, (p) => p.r(x - 17 * k, y - 21 * k, 34 * k, 21 * k, 4 * k, 0xd97706).c(x - 10 * k, y - 21 * k, 9.5 * k, 0xd97706).c(x + 10 * k, y - 21 * k, 9.5 * k, 0xd97706).c(x, y - 23 * k, 9 * k, 0xd97706));
      const d = pen(g);
      d.r(x - 13.5 * k, y - 20 * k, 27 * k, 17 * k, 3 * k, 0xfef3c7).c(x - 8 * k, y - 20 * k, 7 * k, 0xfef3c7).c(x + 8 * k, y - 20 * k, 7 * k, 0xfef3c7).c(x, y - 21 * k, 7 * k, 0xfef3c7);
    },
  },
  'm-cake': {
    out: 0x831843, wall: 0xfdf2f8, a: 0xf472b6, b: 0xffffff,
    goods: (d, x, y) => d.p([[x - 4, y], [x + 4, y], [x + 4, y - 5], [x - 4, y - 5]], 0xfde68a).r(x - 4, y - 6.5, 8, 3, 1, 0xffffff).c(x, y - 7.5, 1.8, 0xef4444),
    icon: (g, x, y, k) => {
      // いちごの のった まるいケーキ
      sticker(g, 0x831843, (p) => p.r(x - 21 * k, y - 17 * k, 42 * k, 17 * k, 4 * k, 0xfde68a).e(x, y - 17 * k, 42 * k, 10 * k, 0xffffff));
      const d = pen(g);
      d.r(x - 21 * k, y - 17 * k, 42 * k, 5 * k, 0, 0xffffff);
      for (let i = -3; i <= 3; i++) d.c(x + i * 6 * k, y - 12 * k, 3 * k, 0xffffff);
      d.r(x - 21 * k, y - 6 * k, 42 * k, 2.4 * k, 0, 0xf87171);
      for (const i of [-13, 0, 13]) {
        const yy = y - (i ? 18 : 20) * k;
        sticker(g, 0x9f1239, (p) => p.p([[x + (i - 4.5) * k, yy - 5 * k], [x + (i + 4.5) * k, yy - 5 * k], [x + i * k, yy + 3 * k]], 0xef4444).e(x + i * k, yy - 5 * k, 9 * k, 6 * k, 0xef4444));
        d.p(star(x + i * k, yy - 7.5 * k, 3.4 * k), 0x22c55e);
      }
    },
  },
  'm-flower': {
    out: 0x14532d, wall: 0xecfccb, a: 0x22c55e, b: 0xf0fdf4,
    goods: (d, x, y) => {
      d.l([[x, y], [x, y - 5]], 1.2, 0x16a34a);
      bloom(d, x, y - 7, 4, [0xf43f5e, 0xa855f7, 0xfb923c][Math.round(x) % 3]);
    },
    icon: (g, x, y, k) => {
      // 大きな花たば
      sticker(g, 0x14532d, (p) => {
        for (const a of [-19, 19]) p.p(oval(x + a * k, y - 5 * k, 9 * k, 4.5 * k, a > 0 ? -0.5 : 0.5), 0x4ade80);
      });
      sticker(g, 0x9f1239, (p) => bloom(p, x - 14 * k, y - 13 * k, 10.5 * k, 0xfb7185));
      sticker(g, 0x6b21a8, (p) => bloom(p, x + 14 * k, y - 13 * k, 10.5 * k, 0xc084fc));
      sticker(g, 0x9a3412, (p) => bloom(p, x, y - 19 * k, 13 * k, 0xffffff, 0xfacc15));
    },
  },
  'm-toy': {
    out: 0x1e3a8a, wall: 0xdbeafe, a: 0xef4444, b: 0xfde047,
    goods: (d, x, y) => d.r(x - 3.5, y - 7, 7, 7, 1, [0xef4444, 0x3b82f6, 0x22c55e][Math.round(x) % 3]).c(x, y - 3.5, 1.7, 0xffffff),
    icon: (g, x, y, k) => {
      // くまの ぬいぐるみと つみき
      sticker(g, 0x1e3a8a, (p) => p.r(x - 31 * k, y - 11 * k, 12 * k, 11 * k, 1.5, 0x3b82f6).r(x + 19 * k, y - 11 * k, 12 * k, 11 * k, 1.5, 0x22c55e).p([[x + 18 * k, y - 12 * k], [x + 32 * k, y - 12 * k], [x + 25 * k, y - 21 * k]], 0xfacc15));
      sticker(g, 0x5b2c0b, (p) => p.c(x - 11 * k, y - 26 * k, 6 * k, 0xc2813f).c(x + 11 * k, y - 26 * k, 6 * k, 0xc2813f).e(x, y - 14 * k, 33 * k, 28 * k, 0xc2813f));
      const d = pen(g);
      d.c(x - 11 * k, y - 26 * k, 3 * k, 0xf5d0a9).c(x + 11 * k, y - 26 * k, 3 * k, 0xf5d0a9);
      d.e(x, y - 9 * k, 16 * k, 12 * k, 0xfde6c8).e(x, y - 12 * k, 6 * k, 4.4 * k, 0x3b1d0a);
      d.c(x - 8 * k, y - 17 * k, 2.2 * k, 0x111827).c(x + 8 * k, y - 17 * k, 2.2 * k, 0x111827);
      d.l([[x - 3 * k, y - 6.5 * k], [x, y - 5 * k], [x + 3 * k, y - 6.5 * k]], 1.1 * k, 0x3b1d0a);
    },
  },
  'm-ice': {
    out: 0x155e75, wall: 0xecfeff, a: 0x67e8f9, b: 0xffffff,
    goods: (d, x, y) => d.p([[x - 3, y - 5], [x + 3, y - 5], [x, y]], 0xd97706).c(x, y - 6.5, 3.4, [0xf9a8d4, 0x86efac, 0xfde68a][Math.round(x) % 3]),
    icon: (g, x, y, k) => {
      // 3だんの アイスクリーム
      k *= 0.86;
      sticker(g, 0x7c2d12, (p) => p.p([[x - 10 * k, y - 14 * k], [x + 10 * k, y - 14 * k], [x + 2 * k, y + 1 * k], [x - 2 * k, y + 1 * k]], 0xf0a94a));
      const d = pen(g);
      d.l([[x - 6 * k, y - 11 * k], [x + 2 * k, y - 1 * k]], 1, 0xb45309).l([[x + 6 * k, y - 11 * k], [x - 2 * k, y - 1 * k]], 1, 0xb45309);
      sticker(g, 0x831843, (p) => p.c(x - 8 * k, y - 18 * k, 8.5 * k, 0xf9a8d4).c(x + 8 * k, y - 18 * k, 8.5 * k, 0x86efac).c(x, y - 27 * k, 8.5 * k, 0xfffbeb));
      d.c(x + 8 * k, y - 18 * k, 8.5 * k, 0x86efac).c(x - 8 * k, y - 18 * k, 8.5 * k, 0xf9a8d4).c(x, y - 27 * k, 8.5 * k, 0xfffbeb);
      for (const [a, b] of [[6, -20], [11, -16], [7, -13]]) d.c(x + a * k, y + b * k, 1.3 * k, 0x5b2c0b);
      d.e(x - 11 * k, y - 21 * k, 4 * k, 3 * k, 0xffffff, 0.8).c(x + 1 * k, y - 34 * k, 2.8 * k, 0xef4444);
    },
  },
};

/** どんぶり・お皿の外がわ（上が y、深さ h） */
const bowl = (x: number, y: number, w: number, h: number): number[][] => {
  const pts: number[][] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    pts.push([x + (Math.cos(a) * w) / 2, y + Math.sin(a) * h]);
  }
  return pts;
};

const RESTAURANTS: Record<string, ShopLook> = {
  // かさねる前の レストラン：お皿と フォーク・ナイフ
  restaurant: {
    out: 0x7f1d1d, wall: 0xfff7ed, a: 0xdc2626, b: 0xffffff,
    goods: (d, x, y) => d.e(x, y - 1.2, 8, 2.6, 0xffffff).c(x, y - 3.2, 2.4, 0xf59e0b),
    icon: (g, x, y, k) => {
      sticker(g, 0x7f1d1d, (p) => p.c(x, y - 14 * k, 13.5 * k, 0xffffff));
      const d = pen(g);
      d.c(x, y - 14 * k, 9 * k, 0xfde68a).e(x, y - 13 * k, 13 * k, 9 * k, 0xa16207).l([[x - 3 * k, y - 14.5 * k], [x + 2 * k, y - 12 * k]], 1.4 * k, 0xfacc15);
      sticker(g, 0x334155, (p) => {
        p.l([[x - 21 * k, y - 2 * k], [x - 21 * k, y - 17 * k]], 2.4 * k, 0xcbd5e1).l([[x + 21 * k, y - 2 * k], [x + 21 * k, y - 14 * k]], 2.4 * k, 0xcbd5e1);
        for (const q of [-3.4, 0, 3.4]) p.l([[x + (q - 21) * k, y - 18 * k], [x + (q - 21) * k, y - 26 * k]], 1.5 * k, 0xcbd5e1);
        p.l([[x - 24.4 * k, y - 18 * k], [x - 17.6 * k, y - 18 * k]], 1.8 * k, 0xcbd5e1).p(oval(x + 21 * k, y - 19 * k, 3.4 * k, 8 * k, 0), 0xcbd5e1);
      });
    },
  },
  'm-ramen': {
    out: 0x7f1d1d, wall: 0xfde8c8, a: 0xb91c1c, b: 0xef4444, lantern: 0xef4444,
    goods: (d, x, y) => d.e(x, y - 4, 7.5, 2.6, 0xfcd34d).p(bowl(x, y - 4, 7.5, 4), 0xdc2626),
    icon: (g, x, y, k) => {
      const t = y - 15 * k;
      sticker(g, 0x451a03, (p) => p.l([[x + 6 * k, t], [x + 25 * k, t - 15 * k]], 1.9 * k, 0xd9a05b).l([[x + 10 * k, t], [x + 27 * k, t - 10 * k]], 1.9 * k, 0xd9a05b));
      sticker(g, 0x7f1d1d, (p) => p.r(x - 8 * k, y - 3 * k, 16 * k, 3 * k, 1, 0xdc2626).p(bowl(x, t, 44 * k, 14 * k), 0xdc2626).e(x, t, 44 * k, 13 * k, 0xffffff));
      const d = pen(g);
      d.e(x, t, 38 * k, 9.5 * k, 0xd97706);
      for (let i = -3; i <= 3; i++) d.l([[x + (i * 4 - 3) * k, t + 2.8 * k], [x + i * 4 * k, t - 0.5 * k], [x + (i * 4 + 3) * k, t + 2.8 * k]], 1.3 * k, 0xfde68a);
      // のり、たまご、なると
      sticker(g, 0x14532d, (p) => p.p([[x - 17 * k, t - 13 * k], [x - 8 * k, t - 14.5 * k], [x - 8 * k, t - 0.5 * k], [x - 16 * k, t - 0.5 * k]], 0x1f4d36));
      sticker(g, 0x7c2d12, (p) => p.e(x - 3 * k, t - 4 * k, 11 * k, 9 * k, 0xffffff));
      sticker(g, 0x831843, (p) => p.c(x + 9 * k, t - 4 * k, 5.4 * k, 0xffffff));
      d.c(x - 3 * k, t - 4 * k, 2.8 * k, 0xf59e0b).c(x + 9 * k, t - 4 * k, 3 * k, 0xf472b6).c(x + 9.7 * k, t - 3.6 * k, 1.5 * k, 0xffffff);
      for (const q of [-13, 0, 13]) d.l([[x + (q - 2) * k, t + 7.5 * k - Math.abs(q) * 0.12 * k], [x + (q + 2) * k, t + 7.5 * k - Math.abs(q) * 0.12 * k]], 1.5 * k, 0xfde047);
    },
  },
  'm-gyudon': {
    out: 0x422006, wall: 0xfef3c7, a: 0x78350f, b: 0xfde68a, lantern: 0xfacc15,
    goods: (d, x, y) => d.e(x, y - 4, 7.5, 2.8, 0x92400e).p(bowl(x, y - 4, 7.5, 4), 0x2563eb).c(x, y - 5, 1.3, 0xfacc15),
    icon: (g, x, y, k) => {
      const t = y - 15 * k;
      sticker(g, 0x451a03, (p) => p.l([[x + 8 * k, t], [x + 25 * k, t - 14 * k]], 1.9 * k, 0xd9a05b).l([[x + 12 * k, t], [x + 27 * k, t - 9 * k]], 1.9 * k, 0xd9a05b));
      // ごはんと、その上に もりあがった牛肉
      sticker(g, 0x451a03, (p) => p.e(x, t - 1 * k, 40 * k, 18 * k, 0xffffff).p(oval(x, t - 4 * k, 18 * k, 9.5 * k, 0), 0xa0522d));
      sticker(g, 0x1e3a8a, (p) => p.r(x - 8 * k, y - 3 * k, 16 * k, 3 * k, 1, 0xffffff).p(bowl(x, t + 1 * k, 45 * k, 13.5 * k), 0xffffff));
      const d = pen(g);
      d.p(bowl(x, t + 1 * k, 45 * k, 13.5 * k), 0xffffff);
      d.l([[x - 21 * k, t + 3.2 * k], [x + 21 * k, t + 3.2 * k]], 1.8 * k, 0x2563eb);
      for (const q of [-11, 0, 11]) d.c(x + q * k, t + 8 * k, 2.2 * k, 0x2563eb).c(x + q * k, t + 8 * k, 1 * k, 0xffffff);
      // うす切りの肉の ひだと、たまねぎ
      for (const [a, b, r] of [[-12, -4, 0.3], [-5, -9, -0.2], [5, -9.5, 0.25], [12, -4.5, -0.3], [-4, -3, 0.15], [6, -3, -0.1]] as const) {
        d.p(oval(x + a * k, t + b * k, 6.4 * k, 2.7 * k, r), 0x7c3a1a).p(oval(x + (a - 0.4) * k, t + (b - 0.9) * k, 5.2 * k, 1.5 * k, r), 0xc27a4e);
      }
      for (const [a, b] of [[-14, -7], [1, -5.6], [13, -8]]) d.l([[x + (a - 2) * k, t + b * k], [x + a * k, t + (b - 1.4) * k], [x + (a + 2) * k, t + b * k]], 1.3 * k, 0xfef9c3);
      // たまごと、べにしょうが
      sticker(g, 0x9a3412, (p) => p.c(x + 0.5 * k, t - 10 * k, 5 * k, 0xfbbf24));
      d.e(x - 1 * k, t - 11.8 * k, 3 * k, 2 * k, 0xffffff, 0.8);
      for (const [a, b] of [[-11, -9], [-9.5, -11], [-8.4, -8.6]]) d.l([[x + (a - 1.8) * k, t + b * k], [x + (a + 1.8) * k, t + (b - 1) * k]], 1.3 * k, 0xef4444);
    },
  },
  'm-sushi': {
    out: 0x1e3a8a, wall: 0xf5deb3, a: 0x1d4ed8, b: 0x3b82f6, lantern: 0xfef3c7,
    goods: (d, x, y) => d.r(x - 3.8, y - 3, 7.6, 3, 1.3, 0xffffff).r(x - 4.2, y - 5.2, 8.4, 3, 1.4, [0xfb7185, 0xfb923c, 0xfde047][Math.round(x) % 3]),
    icon: (g, x, y, k) => {
      // まぐろと たまごの にぎり
      const one = (cx: number, cy: number, c: number, line: number, egg: boolean) => {
        sticker(g, 0x44403c, (p) => p.r(cx - 12 * k, cy - 10 * k, 24 * k, 10 * k, 5 * k, 0xffffff));
        sticker(g, egg ? 0xa16207 : 0x9f1239, (p) => p.r(cx - 14 * k, cy - 17 * k, 28 * k, 9 * k, egg ? 2 * k : 4.5 * k, c));
        const d = pen(g);
        if (egg) sticker(g, 0x111827, (p) => p.r(cx - 3 * k, cy - 17 * k, 6 * k, 16 * k, 0.5, 0x1f4d36));
        else for (const q of [-8, -1, 6]) d.l([[cx + q * k, cy - 15.5 * k], [cx + (q + 3) * k, cy - 10 * k]], 1.4 * k, line, 0.8);
      };
      one(x + 14 * k, y, 0xfde047, 0, true);
      one(x - 14 * k, y, 0xf43f5e, 0xfecdd3, false);
      one(x, y - 13 * k, 0xfb923c, 0xffedd5, false);
    },
  },
  'm-curry': {
    out: 0x713f12, wall: 0xfef9c3, a: 0xeab308, b: 0x92400e,
    goods: (d, x, y) => d.e(x, y - 1.4, 9, 3, 0xffffff).e(x - 1.8, y - 2.6, 4, 3, 0xfffbeb).e(x + 1.8, y - 2.4, 4.4, 2.6, 0xb45309),
    icon: (g, x, y, k) => {
      sticker(g, 0x713f12, (p) => p.e(x, y - 10 * k, 50 * k, 20 * k, 0xffffff));
      const d = pen(g);
      d.e(x, y - 11 * k, 42 * k, 14.5 * k, 0xe2e8f0).e(x + 6 * k, y - 11 * k, 29 * k, 13 * k, 0xa8560f);
      sticker(g, 0x78716c, (p) => p.p([[x - 20 * k, y - 10 * k], [x - 17 * k, y - 19 * k], [x - 9 * k, y - 23 * k], [x - 1 * k, y - 18 * k], [x + 1 * k, y - 9 * k], [x - 8 * k, y - 6 * k]], 0xffffff));
      d.e(x + 7 * k, y - 11.5 * k, 26 * k, 10.5 * k, 0xa8560f).e(x + 5 * k, y - 13.5 * k, 14 * k, 3 * k, 0xc97a2b);
      // にんじん・じゃがいも・グリーンピース
      sticker(g, 0x7c2d12, (p) => p.r(x + 2 * k, y - 16 * k, 6.5 * k, 5 * k, 1.5, 0xfb923c).r(x + 11 * k, y - 13.5 * k, 6.5 * k, 5 * k, 2, 0xfde68a).r(x + 4 * k, y - 9.5 * k, 5.5 * k, 4 * k, 1.5, 0xfb923c));
      for (const [a, b] of [[12, -17], [0.5, -9], [15, -7]]) d.c(x + a * k, y + b * k, 1.6 * k, 0x22c55e);
      sticker(g, 0x334155, (p) => p.l([[x + 20 * k, y - 14 * k], [x + 27 * k, y - 26 * k]], 1.8 * k, 0xcbd5e1).p(oval(x + 19 * k, y - 12 * k, 5.4 * k, 3.4 * k, -1), 0xcbd5e1));
    },
  },
  'm-burger': {
    out: 0x7c2d12, wall: 0xffedd5, a: 0x16a34a, b: 0xfde047,
    goods: (d, x, y) => d.r(x - 2.6, y - 5, 5.2, 5, 0.8, 0xef4444).r(x - 2.2, y - 8, 1.1, 4, 0.3, 0xfde047).r(x - 0.5, y - 8.6, 1.1, 4, 0.3, 0xfde047).r(x + 1.2, y - 7.8, 1.1, 4, 0.3, 0xfde047),
    icon: (g, x, y, k) => {
      const dome: number[][] = [];
      for (let i = 0; i <= 16; i++) dome.push([x + Math.cos(Math.PI + (i / 16) * Math.PI) * 19 * k, y - 16 * k + Math.sin(Math.PI + (i / 16) * Math.PI) * 14 * k]);
      sticker(g, 0x7c2d12, (p) => p.r(x - 19 * k, y - 6 * k, 38 * k, 6 * k, 3 * k, 0xe19a47).r(x - 20 * k, y - 16 * k, 40 * k, 11 * k, 3 * k, 0x6b3410).p(dome, 0xe8a552));
      const d = pen(g);
      d.r(x - 20 * k, y - 16.5 * k, 40 * k, 3.4 * k, 1.5, 0xef4444);
      for (let i = -4; i <= 4; i++) d.c(x + i * 4.7 * k, y - 12.6 * k, 2.6 * k, 0x4ade80);
      d.r(x - 20 * k, y - 10.6 * k, 40 * k, 4.8 * k, 2, 0x6b3410).p([[x - 14 * k, y - 11 * k], [x + 2 * k, y - 11 * k], [x - 6 * k, y - 5.5 * k]], 0xfacc15).p([[x + 4 * k, y - 11 * k], [x + 17 * k, y - 11 * k], [x + 10.5 * k, y - 6 * k]], 0xfacc15);
      for (const [a, b] of [[-10, -22], [-3, -26], [5, -23], [11, -20], [-1, -20]]) d.e(x + a * k, y + b * k, 3 * k, 1.8 * k, 0xfff7ed);
    },
  },
  'm-pizza': {
    out: 0x7f1d1d, wall: 0xfef3c7, a: 0x16a34a, b: 0xffffff,
    goods: (d, x, y) => d.p([[x - 4, y - 7], [x + 4, y - 7], [x, y]], 0xfcd34d).r(x - 4.4, y - 8.4, 8.8, 2, 1, 0xc97a2b).c(x - 0.8, y - 4.8, 1.1, 0xdc2626),
    icon: (g, x, y, k) => {
      const c = y - 15 * k;
      sticker(g, 0x7c2d12, (p) => p.c(x, c, 16 * k, 0xd98b3a));
      const d = pen(g);
      d.c(x, c, 13 * k, 0xfcd34d);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4 + 0.2;
        d.l([[x - Math.cos(a) * 15 * k, c - Math.sin(a) * 15 * k], [x + Math.cos(a) * 15 * k, c + Math.sin(a) * 15 * k]], 0.8 * k, 0xb45309, 0.7);
      }
      for (const [a, b] of [[-6, -7], [6, -5], [-8, 3], [1, 1], [8, 5], [-1, 9]]) sticker(g, 0x991b1b, (p) => p.c(x + a * k, c + b * k, 2.5 * k, 0xef4444));
      for (const [a, b] of [[0, -10], [-3, -2], [4, 8], [10, 0]]) d.p(oval(x + a * k, c + b * k, 2.4 * k, 1.3 * k, a), 0x16a34a);
    },
  },
  'm-takoyaki': {
    out: 0x431407, wall: 0xffe4c4, a: 0xf97316, b: 0xffffff, lantern: 0xf97316,
    goods: (d, x, y) => d.c(x - 2.4, y - 2.4, 2.4, 0xb45309).c(x + 2.4, y - 2.4, 2.4, 0xb45309).c(x, y - 5.4, 2.4, 0xb45309).c(x, y - 6.4, 1.1, 0x4d2308),
    icon: (g, x, y, k) => {
      // ふねに のった たこやき
      const ball = (cx: number, cy: number) => {
        const r = 10 * k;
        sticker(g, 0x5b2309, (p) => p.c(cx, cy, r, 0xe9a24c));
        const d = pen(g);
        // ソース、マヨネーズ、青のり
        d.e(cx, cy - r * 0.5, r * 1.6, r * 0.85, 0x7c3a10).c(cx - r * 0.5, cy - r * 0.1, r * 0.22, 0x7c3a10).c(cx + r * 0.35, cy, r * 0.24, 0x7c3a10);
        d.l([[cx - r * 0.6, cy - r * 0.45], [cx - r * 0.2, cy - r * 0.75], [cx + r * 0.1, cy - r * 0.35], [cx + r * 0.55, cy - r * 0.6]], r * 0.17, 0xfffbeb);
        for (const [a, b] of [[-0.35, -0.2], [0.35, -0.25], [0, -0.9]]) d.c(cx + a * r, cy + b * r, r * 0.1, 0x4ade80);
      };
      sticker(g, 0x5b2309, (p) => p.l([[x + 2 * k, y - 26 * k], [x + 9 * k, y - 34 * k]], 1.3 * k, 0xf5deb3));
      ball(x, y - 21 * k);
      ball(x - 12.5 * k, y - 11 * k);
      ball(x + 12.5 * k, y - 11 * k);
      sticker(g, 0x431407, (p) => p.p([[x - 28 * k, y - 8 * k], [x + 28 * k, y - 8 * k], [x + 21 * k, y], [x - 21 * k, y]], 0xf0c987));
    },
  },
};

/** コンビニ：平たい屋根と、光る白い看板に横のライン、大きなガラス、のぼりと背の高い看板。
 * 本物らしい つくりにするが、実在のお店の ラインの色のならびや マークは使わない（一般に公開しているため） */
function convenience(g: G, big: boolean): void {
  const d = pen(g);
  const out = 0x1e3a5f;
  d.r(4, 66, 92, 30, 3, 0x9ca3af).r(48.5, 70, 3, 22, 1, 0xffffff);
  const [x, w, top] = big ? [4, 92, 24] : [12, 76, 36];
  sticker(g, out, (p) => p.r(x, top, w, 67 - top, 2, 0xf8fafc));
  const by = big ? 24 : 34;
  sticker(g, out, (p) => p.r(x - 1, by, w + 2, 12, 2, 0xffffff));
  d.r(x - 1, by + 1.5, w + 2, 3, 0, 0x0ea5e9).r(x - 1, by + 4.5, w + 2, 3, 0, 0xfacc15).r(x - 1, by + 7.5, w + 2, 3, 0, 0xec4899);
  if (big) for (let i = 0; i < 6; i++) d.r(x + 4 + i * 14.4, 37, 12, 7, 1, GLASS);
  // ガラスばり：たなに品物、まんなかに 自動ドア
  const gy = big ? 47 : 48;
  const gh = 66 - gy;
  d.r(x + 3, gy, w - 6, gh, 1, GLASS);
  const goods = [0xef4444, 0x22c55e, 0xf59e0b, 0x3b82f6, 0xec4899];
  for (let r = 0; r < 2; r++) {
    const yy = gy + 6.5 + r * 8;
    for (let i = 0; i < (big ? 14 : 11); i++) {
      const gx = x + 6 + i * 6.1;
      if (Math.abs(gx + 2 - 50) > 12) d.r(gx, yy - 4, 4, 4.5, 0.8, goods[(i + r * 2) % 5]);
    }
    d.r(x + 3, yy + 0.6, w - 6, 1.2, 0, 0x94a3b8);
  }
  d.r(39, gy, 22, gh + 1, 0, 0x64748b).r(40.5, gy + 1.5, 9, gh - 0.5, 0, 0xe0f2fe).r(50.5, gy + 1.5, 9, gh - 0.5, 0, 0xe0f2fe);
  // おにぎり
  const k = big ? 1.12 : 1;
  const y = big ? 35 : 38;
  const rice = (r: number, h: number): number[][] => {
    // 3つの角の丸を つないだ形（ふくらみすぎない三角）
    const pts: number[][] = [];
    for (const [cx, cy, a0] of [[50, y - h, -150], [50 + 11 * k, y - r, -30], [50 - 11 * k, y - r, 90]])
      for (let i = 0; i <= 8; i++) {
        const a = ((a0 + i * 15) * Math.PI) / 180;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
    return pts;
  };
  sticker(g, out, (p) => p.p(rice(6 * k, 21 * k), 0xffffff));
  d.r(50 - 7 * k, y - 11 * k, 14 * k, 10.5 * k, 1.5, 0x1f2937);
  if (big) sticker(g, 0x374151, (p) => (flag(p, 10, 22, 15, 0x0ea5e9), flag(p, 85, 22, 15, 0xec4899)));
  else {
    // 道から見える、背の高い看板
    sticker(g, out, (p) => p.r(5, 24, 2.4, 44, 0, 0x94a3b8).r(1.5, 12, 14, 15, 2, 0xffffff));
    d.r(1.5, 14, 14, 3, 0, 0x0ea5e9).r(1.5, 17, 14, 3, 0, 0xfacc15).r(1.5, 20, 14, 3, 0, 0xec4899);
  }
  // ごみばこと、のぼり
  for (const [q, c] of [[0, 0x22c55e], [1, 0x3b82f6], [2, 0xf59e0b]]) sticker(g, out, (p) => p.r(x + w - 17 + q * 5.2, 59.5, 3.6, 7, 0.6, c));
  sticker(g, out, (p) => p.l([[x + 5, 68], [x + 5, 50]], 1, 0x94a3b8).r(x + 5.5, 50, 5, 13, 0.5, 0xf97316));
}

/** デパート：窓のならんだ高いビル。大きくなると、まんなかに時計のある塔と、両がわに ききゅう */
function department(g: G, big: boolean): void {
  const d = pen(g);
  const out = 0x312e81;
  d.r(4, 66, 92, 30, 3, 0x9ca3af).r(48.5, 70, 3, 22, 1, 0xffffff);
  const block = (x: number, w: number, top: number, cols: number, rows: number, from: number) => {
    sticker(g, out, (p) => p.r(x, top, w, 67 - top, 2, 0xe0e7ff).r(x - 1.5, top - 3, w + 3, 6, 1.5, 0xfacc15));
    const cw = (w - 6) / cols;
    for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) d.r(x + 3 + cw * i + 1.2, from + r * 9, cw - 2.4, 6.5, 1, (r + i) % 3 === 1 ? 0xfde68a : GLASS);
  };
  if (big) {
    block(4, 92, 29, 9, 1, 35);
    block(29, 42, 12, 4, 1, 35);
    sticker(g, out, (p) => p.c(50, 23.5, 7, 0xffffff));
    d.l([[50, 23.5], [50, 19]], 1.3, 0x1f2937).l([[50, 23.5], [53.5, 25]], 1.3, 0x1f2937);
    for (const [x, c] of [[15, 0xef4444], [85, 0x3b82f6]]) {
      sticker(g, out, (p) => p.l([[x, 26], [x, 18]], 0.6, 0x94a3b8).c(x, 11, 7.5, c));
      d.e(x, 11, 6, 15, 0xffffff, 0.55);
    }
    sticker(g, 0x374151, (p) => (flag(p, 36, 9, 6, 0x22c55e), flag(p, 56, 9, 6, 0xec4899)));
  } else {
    block(22, 56, 16, 4, 3, 21);
    sticker(g, 0x374151, (p) => (flag(p, 30, 12, 9, 0xef4444), flag(p, 50, 12, 9, 0x22c55e), flag(p, 70, 12, 9, 0x3b82f6)));
  }
  const [x, w] = big ? [4, 92] : [22, 56];
  sticker(g, out, (p) => p.r(x - 2, 46, w + 4, 5, 1.5, 0xef4444));
  const sw = (w - 26) / 2;
  d.r(x + 3, 53, sw, 12, 1, GLASS).r(x + w - 3 - sw, 53, sw, 12, 1, GLASS);
  // ショーウインドーの ふく
  const n = big ? 3 : 1;
  for (const side of [x + 3, x + w - 3 - sw])
    for (let i = 0; i < n; i++) {
      const c = side + (sw * (i + 0.5)) / n;
      d.p([[c - 3.4, 65], [c + 3.4, 65], [c + 1, 58], [c - 1, 58]], [0xf43f5e, 0x3b82f6, 0xf59e0b][(i + (side > 50 ? 1 : 0)) % 3]).c(c, 56.6, 1.9, 0xf5c9a0);
    }
  d.r(41, 52.5, 18, 14.5, 1, WOOD).r(42.5, 54, 7, 12.5, 0.5, 0xfef3c7).r(50.5, 54, 7, 12.5, 0.5, 0xfef3c7);
}

// ───────────────────────── 駐車場の なかま（下の y 66〜96 に、車を2台止める）

/** 小さな車（横向き。x, y は下の まんなか） */
function miniCar(g: G, x: number, y: number, k: number, c: number): void {
  sticker(g, 0x1f2937, (p) => p.r(x - 8 * k, y - 6.4 * k, 16 * k, 4.8 * k, 1.6 * k, c).p([[x - 5 * k, y - 6 * k], [x - 3.2 * k, y - 10 * k], [x + 3.2 * k, y - 10 * k], [x + 5.4 * k, y - 6 * k]], c));
  const d = pen(g);
  d.p([[x - 3.6 * k, y - 6.2 * k], [x - 2.5 * k, y - 9 * k], [x - 0.4 * k, y - 9 * k], [x - 0.4 * k, y - 6.2 * k]], GLASS).p([[x + 0.5 * k, y - 6.2 * k], [x + 0.5 * k, y - 9 * k], [x + 2.6 * k, y - 9 * k], [x + 4 * k, y - 6.2 * k]], GLASS);
  for (const q of [-4.4, 4.4]) d.c(x + q * k, y - 1.7 * k, 1.9 * k, 0x111827).c(x + q * k, y - 1.7 * k, 0.8 * k, 0xd1d5db);
}
const lot = (g: G) => pen(g).r(4, 66, 92, 30, 3, 0x9ca3af).r(48.5, 70, 3, 22, 1, 0xffffff);
const bolt = (x: number, y: number, k: number): number[][] => [[x + 1.5 * k, y - 7 * k], [x - 4.5 * k, y + 1 * k], [x - 0.6 * k, y + 1 * k], [x - 1.5 * k, y + 7 * k], [x + 4.5 * k, y - 1.4 * k], [x + 0.6 * k, y - 1.4 * k]];
/** 水のしずく・火花など */
const drop = (p: Pen, x: number, y: number, r: number, c: number) => p.c(x, y, r, c).p([[x - r * 0.9, y - r * 0.3], [x, y - r * 2.1], [x + r * 0.9, y - r * 0.3]], c);

const PARKINGS: Record<string, (g: G, big: boolean) => void> = {
  // 階が重なっていて、中に車が見える
  'm-multistory': (g, big) => {
    lot(g);
    const d = pen(g);
    const o = 0x1e3a5f;
    const [x, w, top, n] = big ? [6, 88, 14, 4] : [16, 68, 25, 2];
    const h = big ? 13 : 20.5;
    sticker(g, o, (p) => p.r(x, top, w, 67 - top, 2, 0x475569));
    const cars = [0xef4444, 0xfacc15, 0x38bdf8, 0x4ade80, 0xfb923c, 0xc084fc, 0xffffff, 0xf472b6];
    let q = 0;
    for (let i = 0; i < n; i++) {
      const y = top + h * (i + 1);
      const last = i === n - 1;
      // いちばん下は、まんなかが入口
      for (const cx of big ? [18, 39, 61, 82] : [31, 69]) if (!(last && big && cx > 30 && cx < 70)) miniCar(g, cx, y - 1.6, big ? 0.88 : 1.25, cars[q++ % 8]);
      d.r(x, y - (last ? 0 : 2.6), w, last ? 1 : 3.6, 0, 0xe2e8f0);
    }
    for (const px of [x, x + w - 4]) d.r(px, top, 4, 66 - top, 0, 0xcbd5e1);
    d.r(big ? 40 : 43, 67 - (big ? 11 : 15), big ? 20 : 14, big ? 11 : 15, 1, 0x1e293b).l([[big ? 41 : 44, 67 - (big ? 5 : 7)], [big ? 59 : 56, 67 - (big ? 5 : 7)]], 1.6, 0xfacc15);
    sticker(g, o, (p) => p.r(x - 2, top - 3, w + 4, 5, 1.5, 0x3b82f6));
    if (!big) sticker(g, o, (p) => p.r(41, 3, 18, 18, 4, 0x2563eb));
    if (!big) {
      // 車の しるしの看板（上に うかぶ ように柱をつける）
      miniCar(g, 50, 16.5, 0.85, 0xffffff);
    } else for (const cx of [26, 74]) miniCar(g, cx, 10.6, 0.8, cx < 50 ? 0x4ade80 : 0xef4444);
  },
  // 大きな屋根と 給油機
  'm-gas': (g, big) => {
    lot(g);
    const d = pen(g);
    const o = 0x7f1d1d;
    if (big) {
      sticker(g, o, (p) => p.r(28, 40, 44, 27, 2, 0xfef3c7));
      windowAt(d, 32, 47, 14, 12);
      door(d, 53, 46, 14, 21);
    }
    const posts = big ? [10, 90] : [20, 80];
    sticker(g, 0x475569, (p) => posts.forEach((x) => p.r(x - 2, 30, 4, 38, 0, 0xcbd5e1)));
    const [x, w] = big ? [2, 96] : [11, 78];
    sticker(g, o, (p) => p.r(x, 22, w, 13, 3, 0xffffff));
    d.r(x, 26, w, 5, 0, 0xef4444);
    for (let i = 0; i < (big ? 6 : 4); i++) d.e(x + (w * (i + 0.5)) / (big ? 6 : 4), 34, 7, 1.8, 0xfef08a);
    // しずくの看板
    sticker(g, o, (p) => p.c(50, 14, 11.5, 0xfacc15));
    drop(d, 50, 17, 5, 0xdc2626);
    d.e(48.2, 17.6, 1.8, 3, 0xffffff, 0.75);
    const pump = (px: number, c: number) => {
      sticker(g, 0x1f2937, (p) => p.l([[px + 6, 60], [px + 10, 62], [px + 10, 48], [px + 7, 46]], 1.5, 0x374151).r(px - 6, 43, 12, 24, 2, c));
      d.r(px - 4, 45.5, 8, 6.5, 1, 0xecfeff).r(px - 3, 47, 6, 1.4, 0, 0x64748b).r(px - 3, 49.4, 4, 1.4, 0, 0x64748b);
      d.c(px, 58, 3, 0xffffff);
      drop(d, px, 58.8, 1.3, c);
    };
    if (big) [[18, 0xef4444], [80, 0x22c55e]].forEach(([px, col]) => pump(px, col));
    else [[36, 0xef4444], [62, 0x22c55e]].forEach(([px, col]) => pump(px, col));
  },
  // ブラシと あわの せんしゃ機
  'm-carwash': (g, big) => {
    lot(g);
    const d = pen(g);
    const o = 0x155e75;
    const [x, w] = big ? [5, 90] : [18, 64];
    const top = big ? 18 : 26;
    sticker(g, o, (p) => p.r(x, top, w, 49 - (big ? 0 : 8), 4, 0x22d3ee));
    d.r(x + 9, top + 13, w - 18, 54 - top, 2, 0x164e63);
    // しまの屋根
    for (let i = 0; i < (big ? 9 : 7); i++) d.r(x + 2 + i * (w - 4) / (big ? 9 : 7), top + 2, (w - 4) / (big ? 9 : 7), 8, 0, i % 2 ? 0xffffff : 0x0ea5e9);
    // 車と、まわるブラシ
    const cars = big ? [[36, 0xef4444], [66, 0xfacc15]] : [[50, 0xef4444]];
    cars.forEach(([cx, col]) => miniCar(g, cx, 66, big ? 1.25 : 1.6, col));
    const brush = (bx: number, col: number) => {
      sticker(g, o, (p) => p.r(bx - 3.6, top + 14, 7.2, 53 - top, 3, col));
      for (let y = top + 18; y < 65; y += 5) d.l([[bx - 3, y + 1.5], [bx + 3, y - 1.5]], 1.2, 0xffffff, 0.8);
    };
    (big ? [15, 51, 85] : [29, 71]).forEach((bx, i) => brush(bx, i % 2 ? 0xf472b6 : 0xa855f7));
    // あわ
    const foam = big ? [[28, 53, 3.4], [33, 49, 2.6], [42, 54, 3], [59, 53, 3], [67, 49, 3], [74, 54, 3.4], [24, 63, 3], [78, 64, 3]] : [[42, 48, 4], [50, 45, 3.4], [58, 49, 3.8], [37, 61, 3.6], [63, 62, 3.6], [47, 51, 2.6]];
    foam.forEach(([a, b, r]) => d.c(a, b, r, 0x67e8f9).c(a, b, r - 0.7, 0xffffff).c(a - r * 0.3, b - r * 0.3, r * 0.22, 0xa5f3fc));
    // 看板：あわと しずく
    sticker(g, o, (p) => p.c(50, big ? 11 : 15, big ? 9.5 : 11, 0xffffff));
    drop(d, 50, big ? 14 : 18.5, big ? 4.2 : 5, 0x0ea5e9);
    for (const [a, b, r] of big ? [[12, 11, 4], [22, 7, 2.8], [80, 6, 3], [89, 11, 4]] : [[26, 18, 3.6], [33, 11, 2.4], [70, 11, 2.8], [76, 19, 3.6]]) sticker(g, 0x0891b2, (p) => p.c(a, b, r, 0xecfeff));
  },
  // いなずまの看板と 充電器。大きいほうは 太陽光パネルの屋根
  'm-charge': (g, big) => {
    lot(g);
    const d = pen(g);
    const o = 0x14532d;
    if (big) {
      sticker(g, 0x475569, (p) => [10, 90].forEach((x) => p.r(x - 2, 30, 4, 38, 0, 0xcbd5e1)));
      sticker(g, 0x172554, (p) => p.p([[10, 17], [98, 17], [90, 35], [2, 35]], 0x1d4ed8));
      for (let i = 1; i < 7; i++) d.l([[10 + (i * 88) / 7, 17.5], [2 + (i * 88) / 7, 34.5]], 0.9, 0x93c5fd);
      d.l([[6, 26], [94, 26]], 0.9, 0x93c5fd).p([[16, 18], [24, 18], [17, 34], [9, 34]], 0xffffff, 0.22);
    }
    const unit = (x: number) => {
      sticker(g, o, (p) => p.l([[x + 6, 50], [x + 12, 53], [x + 11, 64], [x + 7, 63]], 1.8, 0x166534).r(x - 7, 40, 14, 27, 3.5, 0xffffff));
      d.r(x - 5, 42.5, 10, 7, 1.5, 0x0f172a).r(x - 3.6, 44.5, 7.2, 3, 0.8, 0x4ade80).r(x - 7, 61, 14, 3, 0, 0x22c55e).p(bolt(x, 55.4, 0.6), 0x16a34a);
    };
    (big ? [20, 74] : [30, 66]).forEach(unit);
    if (big) {
      // まんなかで、みどりの車が充電中
      miniCar(g, 47, 66.5, 1.5, 0x34d399);
      sticker(g, o, (p) => p.l([[26, 51], [31, 56], [35, 60]], 1.6, 0x166534));
    }
    const [y, r] = big ? [12, 10.5] : [21, 15];
    if (!big) sticker(g, 0x475569, (p) => p.r(48, 32, 4, 35, 0, 0xcbd5e1));
    sticker(g, o, (p) => p.c(50, y, r, 0x22c55e));
    d.p(bolt(50, y, r / 9.5), 0xfef08a);
  },
  // スパナの看板、シャッターの中で 車を なおす
  'm-garage': (g, big) => {
    lot(g);
    const d = pen(g);
    const o = 0x7c2d12;
    const [x, w, top] = big ? [4, 92, 22] : [16, 68, 29];
    sticker(g, o, (p) => p.r(x, top, w, 67 - top, 2, 0xfed7aa).r(x - 2, top - 3, w + 4, 8, 2, 0xf97316));
    const bay = (bx: number, bw: number, lift: boolean, col: number) => {
      const by = top + 9;
      d.r(bx, by, bw, 67 - by, 1.5, 0x334155);
      for (let i = 0; i < 2; i++) d.r(bx, by + i * 2.6, bw, 2, 0, 0xcbd5e1);
      const cx = bx + bw / 2;
      if (lift) {
        // リフトで持ち上げた車
        d.r(cx - 1.6, 56, 3.2, 11, 0, 0xfacc15).r(cx - 11, 54.6, 22, 2.2, 1, 0xfacc15);
        miniCar(g, cx, 54.6, big ? 1.2 : 1.4, col);
      } else {
        miniCar(g, cx, 66.5, 1.3, col);
        d.c(cx + 8, 48, 1.4, 0xfef08a).c(cx + 11, 51, 1, 0xfef08a);
      }
    };
    if (big) {
      bay(8, 38, true, 0x38bdf8);
      bay(54, 38, true, 0xf472b6);
      sticker(g, 0x111827, (p) => [[50, 63.5], [50, 58.5], [50, 53.5]].forEach(([a, b]) => p.e(a, b, 6, 3.6, 0x374151)));
    } else {
      bay(22, 38, true, 0x38bdf8);
      d.r(65, 41, 14, 10, 1, 0xffffff).r(66.3, 42.3, 11.4, 7.4, 1, GLASS);
      sticker(g, 0x111827, (p) => [[72, 64], [72, 59.4], [72, 54.8]].forEach(([a, b]) => p.e(a, b, 9, 3.6, 0x374151)));
    }
    // スパナ（ななめ）
    const y = big ? 12 : 16;
    const k = big ? 1 : 1.15;
    sticker(g, 0x1e293b, (p) => p.l([[50 - 11 * k, y + 5 * k], [50 + 10 * k, y - 4.5 * k]], 4.4 * k, 0xcbd5e1).c(50 - 13 * k, y + 6 * k, 5.4 * k, 0xcbd5e1).c(50 + 12.5 * k, y - 5.5 * k, 5.4 * k, 0xcbd5e1));
    d.p([[50 + 11 * k, y - 5 * k], [50 + 20 * k, y - 13 * k], [50 + 20.5 * k, y - 5 * k]], big ? 0x475569 : 0x475569).c(50 - 13 * k, y + 6 * k, 2.3 * k, 0x475569);
  },
};

// ───────────────────────── おうち

const windowAt = (d: Pen, x: number, y: number, w: number, h: number) =>
  d.r(x, y, w, h, 1.5, 0xffffff).r(x + 1.5, y + 1.5, w - 3, h - 3, 1, GLASS).r(x + w / 2 - 0.6, y + 1, 1.2, h - 2, 0, 0xffffff);
const door = (d: Pen, x: number, y: number, w: number, h: number, c = WOOD) =>
  d.r(x, y, w, h, Math.min(5, w / 2), c).r(x, y + h - 5, w, 5, 0, c).c(x + w - 3.2, y + h * 0.58, 1.2, 0xfacc15);

const HOUSES: Record<string, (g: G, big: boolean) => void> = {
  'm-tall': (g, big) => {
    const d = pen(g);
    const o = 0x7c2d12;
    if (!big) {
      shade(d, 50, 91, 66);
      sticker(g, o, (p) => p.r(64, 12, 8, 18, 1, 0x9ca3af).r(24, 36, 52, 55, 2, 0xfde68a).p([[15, 39], [50, 10], [85, 39]], 0xf87171));
      windowAt(d, 30, 44, 15, 13);
      windowAt(d, 55, 44, 15, 13);
      windowAt(d, 57, 66, 14, 13);
      d.r(24, 60, 52, 2.5, 0, 0xf59e0b);
      door(d, 34, 66, 16, 25);
      return;
    }
    // 大きなおやしき
    shade(d, 50, 92, 96);
    sticker(g, o, (p) => p.r(5, 48, 90, 43, 2, 0xfef3c7).p([[2, 50], [10, 34], [90, 34], [98, 50]], 0xef4444));
    sticker(g, o, (p) => p.r(30, 30, 40, 61, 2, 0xfde68a).p([[23, 33], [50, 6], [77, 33]], 0xdc2626));
    d.c(50, 22, 4.5, 0xffffff).c(50, 22, 3, GLASS);
    windowAt(d, 34, 39, 13, 13);
    windowAt(d, 53, 39, 13, 13);
    for (const x of [9, 76]) windowAt(d, x, 57, 15, 14);
    d.r(30, 57, 40, 2.5, 0, 0xf59e0b);
    door(d, 41, 65, 18, 26, 0x7c2d12);
    sticker(g, 0x14532d, (p) => [8, 19, 81, 92].forEach((x) => p.c(x, 86, 6, 0x22c55e)));
    [6, 21, 80, 93].forEach((x, i) => d.c(x, 84, 1.8, i % 2 ? 0xfde047 : 0xf472b6));
  },
  'm-treehouse': (g, big) => {
    const d = pen(g);
    shade(d, 50, 92, 60);
    sticker(g, 0x451a03, (p) => p.p([[42, 40], [58, 40], [60, 82], [68, 92], [32, 92], [40, 82]], 0xa0652f));
    sticker(g, 0x14532d, (p) => (big ? [[20, 32, 17], [80, 32, 17], [50, 21, 18], [34, 40, 15], [66, 40, 15]] : [[31, 32, 17], [69, 32, 17], [50, 21, 18]]).forEach(([x, y, r]) => p.c(x, y, r, 0x22c55e)));
    d.c(big ? 42 : 43, 12, 7, 0x4ade80).c(big ? 14 : 25, 24, 5, 0x4ade80);
    const hut = (x: number, y: number, w: number, roof: number) => {
      sticker(g, 0x451a03, (p) => p.r(x - w / 2, y - 19, w, 19, 1, 0xf5c98a).p([[x - w / 2 - 5, y - 17], [x, y - 32], [x + w / 2 + 5, y - 17]], roof).r(x - w / 2 - 5, y, w + 10, 4, 1, 0x7c4a1e));
      d.l([[x - w / 2, y - 9.5], [x + w / 2, y - 9.5]], 0.7, 0xc98f4c);
    };
    if (!big) {
      hut(50, 62, 30, 0xef4444);
      windowAt(d, 38, 48, 10, 9);
      door(d, 52, 47, 9, 15);
      sticker(g, 0x451a03, (p) => {
        p.l([[62, 66], [70, 92]], 2, 0xd9a05b).l([[70, 66], [78, 92]], 2, 0xd9a05b);
        for (let i = 0; i < 4; i++) p.l([[64 + i * 2, 71 + i * 6], [72 + i * 2, 71 + i * 6]], 1.8, 0xd9a05b);
      });
      return;
    }
    // 小屋が2つ。つりばしと、すべりだい
    hut(24, 60, 24, 0x3b82f6);
    hut(74, 52, 26, 0xef4444);
    windowAt(d, 19, 46, 10, 9);
    windowAt(d, 63, 38, 9, 9);
    door(d, 76, 37, 8, 15);
    sticker(g, 0x451a03, (p) => p.l([[40, 61], [48, 64], [56, 55]], 3, 0xd9a05b));
    d.l([[40, 53], [48, 57], [56, 47]], 1, 0x7c4a1e);
    sticker(g, 0x713f12, (p) => p.l([[84, 57], [89, 76], [96, 90]], 6, 0xfacc15));
    sticker(g, 0x451a03, (p) => {
      p.l([[14, 65], [10, 92]], 2, 0xd9a05b).l([[22, 65], [20, 92]], 2, 0xd9a05b);
      for (let i = 0; i < 4; i++) p.l([[13.5 - i, 70 + i * 6], [21.5 - i * 0.4, 70 + i * 6]], 1.8, 0xd9a05b);
    });
    sticker(g, 0x374151, (p) => flag(p, 74, 20, 12, 0xfacc15));
  },
  'm-sweets': (g, big) => {
    const d = pen(g);
    const o = 0x5b2c0b;
    shade(d, 50, 92, big ? 96 : 70);
    const icing = (x0: number, x1: number, y: number, r: number) => {
      const n = Math.round((x1 - x0) / (r * 2));
      const w = (x1 - x0) / n;
      for (let i = 0; i < n; i++) d.c(x0 + w * (i + 0.5), y + (i % 2 ? 2 : 0), w / 2 + 0.4, 0xffffff);
    };
    const drops = [0xef4444, 0x22c55e, 0xfacc15, 0x3b82f6, 0xa855f7];
    const lolly = (x: number, y: number, r: number, c: number) => {
      sticker(g, 0x831843, (p) => p.l([[x, y], [x, 91]], 1.8, 0xffffff).c(x, y, r, c));
      d.c(x, y, r * 0.62, 0xffffff).c(x, y, r * 0.32, c);
    };
    if (big) {
      sticker(g, o, (p) => p.r(12, 56, 76, 35, 2, 0xd9995a).p([[4, 58], [18, 38], [82, 38], [96, 58]], 0x7b3f1d));
      icing(5, 95, 57, 4);
      sticker(g, o, (p) => p.r(30, 34, 40, 24, 1, 0xe8b27a));
    } else sticker(g, o, (p) => p.r(23, 48, 54, 43, 2, 0xd9995a));
    // 屋根：チョコレートに、クリームと あめ
    const [rx, ry, rt] = big ? [27, 37, 9] : [36, 50, 13];
    sticker(g, o, (p) => p.p([[50 - rx, ry], [50, rt], [50 + rx, ry]], 0x7b3f1d));
    icing(50 - rx, 50 + rx, ry, 4);
    const h = ry - rt;
    [[0, 0.38], [-0.3, 0.68], [0.3, 0.68], [0, 0.72]].forEach(([a, b], i) => d.c(50 + a * rx, rt + b * h, 2.8, drops[i]).c(49.2 + a * rx, rt + b * h - 0.8, 0.8, 0xffffff));
    sticker(g, 0x9f1239, (p) => p.c(50, rt - 1, 4, 0xef4444));
    // ビスケットの窓と、板チョコのドア
    const biscuit = (x: number, y: number) => {
      sticker(g, o, (p) => p.r(x - 7, y - 7, 14, 14, 3, 0xfde68a));
      d.r(x - 4.5, y - 4.5, 9, 9, 1, 0xf9a8d4).r(x - 0.6, y - 4.5, 1.2, 9, 0, 0xfde68a).r(x - 4.5, y - 0.6, 9, 1.2, 0, 0xfde68a);
    };
    const chocoDoor = (x: number, y: number, w: number) => {
      sticker(g, 0x3b1d0a, (p) => p.r(x, y, w, 91 - y, 1.5, 0x8b4a22));
      for (let r = 0; r < 3; r++) for (let q = 0; q < 2; q++) d.r(x + 1.5 + (q * (w - 1.5)) / 2, y + 1.8 + (r * (90 - y)) / 3, w / 2 - 2.2, (91 - y) / 3 - 2, 0.8, 0xa9622f);
    };
    if (big) {
      biscuit(41, 48);
      biscuit(59, 48);
      biscuit(25, 74);
      biscuit(75, 74);
      chocoDoor(41, 66, 18);
      lolly(7, 68, 6.5, 0xf472b6);
      lolly(93, 68, 6.5, 0x38bdf8);
    } else {
      biscuit(65, 67);
      chocoDoor(32, 63, 17);
      lolly(13, 70, 6, 0xf472b6);
    }
  },
  'm-mushroom': (g, big) => {
    const d = pen(g);
    shade(d, 50, 92, big ? 96 : 60);
    const one = (x: number, w: number, top: number, cap: number, cy: number, rich: boolean) => {
      // かさの下の じくが おうち
      sticker(g, 0x5b3a1a, (p) => p.p([[x - w * 0.27, cy], [x + w * 0.27, cy], [x + w * 0.33, 91], [x - w * 0.33, 91]], 0xfff1d6));
      const h = cy - top;
      const dome: number[][] = [];
      for (let i = 0; i <= 20; i++) {
        const a = Math.PI + (i / 20) * Math.PI;
        dome.push([x + (Math.cos(a) * w) / 2, cy + Math.sin(a) * h]);
      }
      sticker(g, 0x7f1d1d, (p) => p.p(dome, cap).e(x, cy, w, h * 0.3, cap));
      for (const [a, b, r] of [[0, 0.62, 0.1], [-0.27, 0.36, 0.075], [0.28, 0.38, 0.08], [-0.05, 0.16, 0.05], [0.4, 0.08, 0.045], [-0.4, 0.06, 0.05]]) d.c(x + a * w, cy - b * h, r * w, 0xffffff);
      if (rich) {
        door(d, x - 13, cy + 13, 13, 91 - cy - 13);
        d.c(x + 10, cy + 20, 6, WOOD).c(x + 10, cy + 20, 4.6, GLASS).r(x + 9.4, cy + 15.5, 1.2, 9, 0, WOOD);
      } else door(d, x - 5, 77, 10, 14);
    };
    if (big) {
      one(15, 28, 48, 0xfb923c, 66, false);
      one(85, 28, 48, 0xa855f7, 66, false);
      sticker(g, 0x374151, (p) => p.r(66, 8, 7, 18, 1, 0xd6b48a));
    }
    one(50, big ? 74 : 66, big ? 7 : 16, 0xef4444, big ? 50 : 54, true);
    if (big) windowAt(d, 43, 56, 14, 0.1 + 6);
  },
  'm-castle': (g, big) => {
    const d = pen(g);
    const o = 0x334155;
    shade(d, 50, 92, big ? 98 : 78);
    const tower = (x: number, w: number, top: number, roof: number, rh: number) => {
      sticker(g, o, (p) => p.r(x - w / 2, top, w, 91 - top, 1, 0xf1f5f9).p([[x - w / 2 - 3, top + 1], [x, top - rh], [x + w / 2 + 3, top + 1]], roof));
      d.r(x - 2.5, top + 7, 5, 8, 2.5, 0x475569);
      sticker(g, 0x374151, (p) => flag(p, x, top - rh, 6, 0xfacc15));
    };
    const wall = (x: number, w: number, top: number) => {
      sticker(g, o, (p) => {
        p.r(x, top, w, 91 - top, 0, 0xe2e8f0);
        const n = Math.round(w / 9);
        for (let i = 0; i < n; i += 2) p.r(x + (w * i) / n, top - 5, w / n, 6, 0, 0xe2e8f0);
      });
      for (const [a, b] of [[0.12, 0.25], [0.78, 0.35], [0.1, 0.7], [0.82, 0.75]]) d.r(x + w * a, top + (91 - top) * b, 6, 2.6, 0.8, 0xcbd5e1);
    };
    if (big) {
      tower(50, 24, 32, 0x7c3aed, 20);
      wall(16, 68, 56);
      tower(12, 16, 46, 0x3b82f6, 18);
      tower(88, 16, 46, 0x3b82f6, 18);
      tower(31, 13, 44, 0xec4899, 15);
      tower(69, 13, 44, 0xec4899, 15);
      d.p(star(50, 48, 5), 0xfacc15);
    } else {
      wall(26, 48, 52);
      tower(22, 17, 42, 0x3b82f6, 20);
      tower(78, 17, 42, 0x3b82f6, 20);
    }
    const w = big ? 20 : 18;
    sticker(g, 0x451a03, (p) => p.r(50 - w / 2, 65, w, 26, 9, WOOD).r(50 - w / 2, 80, w, 11, 0, WOOD));
    d.l([[50, 66], [50, 90]], 1, 0x451a03).c(47, 80, 1.3, 0xfacc15).c(53, 80, 1.3, 0xfacc15);
  },
};

// ───────────────────────── 木

interface TreeLook {
  out: number;
  c: number;
  light: number;
  fruit?: (g: G, x: number, y: number, r: number) => void;
}

const stalk = (d: Pen, x: number, y: number, r: number) => d.l([[x, y - r * 0.8], [x + r * 0.2, y - r * 1.5]], r * 0.28, 0x5b2c0b).p(oval(x + r * 0.8, y - r * 1.25, r * 0.55, r * 0.28, -0.4), 0xbbf7d0);

const TREES: Record<string, TreeLook> = {
  'm-apple': {
    out: 0x14532d, c: 0x22c55e, light: 0x4ade80,
    fruit: (g, x, y, r) => {
      sticker(g, 0x7f1d1d, (p) => p.c(x - r * 0.35, y, r * 0.8, 0xef4444).c(x + r * 0.35, y, r * 0.8, 0xef4444));
      stalk(pen(g).c(x - r * 0.5, y - r * 0.3, r * 0.25, 0xffffff, 0.8), x, y, r);
    },
  },
  'm-orange': {
    out: 0x14532d, c: 0x16a34a, light: 0x22c55e,
    fruit: (g, x, y, r) => {
      sticker(g, 0x9a3412, (p) => p.e(x, y, r * 2.3, r * 2, 0xfb923c));
      pen(g).c(x - r * 0.4, y - r * 0.3, r * 0.25, 0xffffff, 0.8).p(star(x, y - r * 0.75, r * 0.55), 0x166534);
    },
  },
  'm-peach': {
    out: 0x14532d, c: 0x4ade80, light: 0x86efac,
    fruit: (g, x, y, r) => {
      r *= 1.35;
      const d = pen(g);
      for (const q of [-1, 1]) d.p(oval(x + q * r * 0.6, y - r * 0.95, r * 0.6, r * 0.27, q * 0.45), 0x166534);
      sticker(g, 0xbe185d, (p) => p.c(x - r * 0.28, y, r * 0.78, 0xfecdd3).c(x + r * 0.28, y, r * 0.78, 0xfecdd3).p([[x - r * 0.95, y + r * 0.3], [x + r * 0.95, y + r * 0.3], [x, y + r * 1.02]], 0xfecdd3));
      d.c(x + r * 0.4, y + r * 0.05, r * 0.5, 0xfb7185, 0.45).l([[x, y - r * 0.7], [x - r * 0.18, y - r * 0.05], [x, y + r * 0.6]], r * 0.13, 0xe11d48, 0.75);
    },
  },
  'm-sakura': { out: 0x9d174d, c: 0xf9a8d4, light: 0xfbcfe8, fruit: (g, x, y, r) => bloom(pen(g), x, y, r * 1.15, 0xffffff, 0xf472b6) },
  'm-maple': { out: 0x7f1d1d, c: 0xea580c, light: 0xfb923c, fruit: (g, x, y, r) => pen(g).p(star(x, y, r * 1.5, 0.42, 5), 0xdc2626).l([[x, y], [x, y + r * 1.7]], r * 0.25, 0x991b1b) },
};

function tree(g: G, big: boolean, key: string): void {
  const o = TREES[key];
  const d = pen(g);
  shade(d, 50, 92, big ? 74 : 44);
  if (big) sticker(g, 0x451a03, (p) => p.p([[42, 52], [58, 52], [59, 80], [68, 92], [32, 92], [41, 80]], 0x8b5a2b));
  else sticker(g, 0x451a03, (p) => p.r(45, 58, 10, 34, 2, 0x8b5a2b));
  const crown = big ? [[22, 42, 19], [78, 42, 19], [34, 22, 18], [66, 22, 18], [50, 46, 21]] : [[33, 52, 16], [67, 52, 16], [50, 38, 19]];
  sticker(g, o.out, (p) => crown.forEach(([x, y, r]) => p.c(x, y, r, o.c)));
  if (big) d.c(50, 30, 20, o.c);
  (big ? [[28, 14, 7], [14, 36, 6], [60, 12, 6]] : [[43, 29, 6], [25, 48, 4]]).forEach(([x, y, r]) => d.c(x, y, r, o.light));
  const at = big
    ? [[26, 26], [48, 17], [70, 24], [14, 46], [36, 42], [58, 38], [82, 44], [48, 58]]
    : [[42, 38], [60, 44], [32, 56], [50, 59 - 3]];
  at.forEach(([x, y]) => o.fruit!(g, x, y, big ? 4.6 : 4.4));
  if (!big) return;
  // 大きな木の足もと：実は かごに いっぱい、花や葉は まいちる
  if (key === 'm-sakura' || key === 'm-maple') {
    const c = key === 'm-sakura' ? 0xf472b6 : 0xdc2626;
    for (const [x, y] of [[12, 74], [24, 86], [78, 72], [90, 82], [72, 90], [30, 70]]) key === 'm-sakura' ? d.p(oval(x, y, 3, 1.8, x), c) : d.p(star(x, y, 4, 0.42), c);
    return;
  }
  for (const [x, y] of [[73, 79], [81, 77], [89, 79]]) o.fruit!(g, x, y, 4.2);
  sticker(g, 0x451a03, (p) => p.p([[67, 81], [95, 81], [91, 93], [71, 93]], 0xd9a05b));
  d.l([[69, 85], [93, 85]], 1, 0xa0652f).l([[70, 89], [92, 89]], 1, 0xa0652f);
}

export function makeBuildingTextures(scene: Phaser.Scene): void {
  bake(scene, 'restaurant', (g) => shop(g, false, RESTAURANTS.restaurant));
  for (const b of BUILDINGS)
    for (const n of [1, 2]) {
      const big = n === 2;
      bake(scene, `${b.key}-${n}`, (g) => {
        if (b.key === 'm-convenience') convenience(g, big);
        else if (b.key === 'm-department') department(g, big);
        else if (b.base === 'shop') shop(g, big, SHOPS[b.key]);
        else if (b.base === 'restaurant') shop(g, big, RESTAURANTS[b.key]);
        else if (b.base === 'parking') PARKINGS[b.key](g, big);
        else if (b.base === 'house') HOUSES[b.key](g, big);
        else tree(g, big, b.key);
      });
    }
}
