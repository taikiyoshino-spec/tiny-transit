// 動物園の えさやりの絵：飼育員、えさの そうこ、動物園のトラック、木の実。すべてコードで描くオリジナル。
// ほかの絵と同じく、保護者が確かめてから（checked）ゲームに出す。
import Phaser from 'phaser';
import { oval, pen, sticker, type Pen } from './animals';
import { body, cap, type Pose } from './people';

type G = Phaser.GameObjects.Graphics;
const S = 2;
const INK = 0x3f2a1d;
const WOOD = 0x5b2a0a;

/** 木の実（と、肉・魚）。from は、とれる木 */
export const FEEDS: Array<{ key: string; name: string; from: string; checked: boolean }> = [
  { key: 'f-acorn', name: 'どんぐり', from: 'ふつうの き', checked: true },
  { key: 'f-apple', name: 'りんご', from: 'りんごの き', checked: true },
  { key: 'f-orange', name: 'みかん', from: 'みかんの き', checked: true },
  { key: 'f-peach', name: 'もも', from: 'ももの き', checked: true },
  { key: 'f-cherry', name: 'さくらんぼ', from: 'さくらの き', checked: true },
  { key: 'f-meat', name: 'おにく', from: 'おみせ（なければ そうこに いつもある）', checked: true },
  { key: 'f-fish', name: 'おさかな', from: 'おみせ（なければ そうこに いつもある）', checked: true },
];
export const KEEPERS = [
  { key: 'z-keeper1', name: 'しいくいんさん 1', checked: true },
  { key: 'z-keeper2', name: 'しいくいんさん 2', checked: true },
];

type Draw = (g: G, x: number, y: number, k: number) => void;
/** k=1 で、100×100 のまんなかに大きく描く */
const FEED: Record<string, Draw> = {
  'f-acorn': (g, x, y, k) => {
    sticker(g, 0x451a03, (p) => p.e(x, y + 10 * k, 44 * k, 52 * k, 0xc2782e).p([[x - 6 * k, y + 32 * k], [x + 6 * k, y + 32 * k], [x, y + 42 * k]], 0xc2782e));
    pen(g).e(x - 9 * k, y + 12 * k, 8 * k, 24 * k, 0xfcd9a0, 0.7);
    sticker(g, 0x451a03, (p) => p.l([[x, y - 24 * k], [x + 4 * k, y - 36 * k]], 6 * k, 0x78350f).e(x, y - 12 * k, 58 * k, 28 * k, 0x92561d));
    const d = pen(g);
    for (const [a, b] of [[-18, -11], [-6, -8], [6, -8], [18, -11], [-12, -18], [0, -17], [12, -18]]) d.c(x + a * k, y + b * k, 2.6 * k, 0x6b3a10);
  },
  'f-apple': (g, x, y, k) => {
    sticker(g, 0x7f1d1d, (p) => p.e(x - 12 * k, y + 6 * k, 42 * k, 54 * k, 0xef4444).e(x + 12 * k, y + 6 * k, 42 * k, 54 * k, 0xef4444));
    pen(g).p(oval(x - 18 * k, y - 4 * k, 5 * k, 10 * k, 0.4), 0xffffff, 0.75).l([[x, y - 16 * k], [x + 3 * k, y - 32 * k]], 4.4 * k, 0x5b2c0b);
    sticker(g, 0x14532d, (p) => p.p(oval(x + 15 * k, y - 27 * k, 11 * k, 5.5 * k, -0.4), 0x4ade80));
  },
  'f-orange': (g, x, y, k) => {
    sticker(g, 0x9a3412, (p) => p.e(x, y + 4 * k, 66 * k, 56 * k, 0xfb923c));
    const d = pen(g);
    d.p(oval(x - 17 * k, y - 8 * k, 5 * k, 9 * k, 0.6), 0xffffff, 0.7);
    for (const [a, b] of [[10, 14], [-6, 18], [20, 4], [2, 6]]) d.c(x + a * k, y + b * k, 1.5 * k, 0xea580c);
    for (let q = 0; q < 5; q++) d.p(oval(x + Math.cos(q * 1.257 - 1.57) * 6 * k, y - 21 * k + Math.sin(q * 1.257 - 1.57) * 3 * k, 6 * k, 2.6 * k, q * 1.257 - 1.57), 0x166534);
  },
  'f-peach': (g, x, y, k) => {
    sticker(g, 0x9f1239, (p) => p.e(x - 9 * k, y + 5 * k, 50 * k, 54 * k, 0xfda4af).e(x + 9 * k, y + 5 * k, 50 * k, 54 * k, 0xfda4af).p([[x - 7 * k, y - 18 * k], [x + 7 * k, y - 18 * k], [x + 1 * k, y - 31 * k]], 0xfda4af));
    const d = pen(g);
    d.e(x + 14 * k, y + 8 * k, 30 * k, 36 * k, 0xfb7185, 0.55).l([[x, y - 26 * k], [x - 5 * k, y - 6 * k], [x - 2 * k, y + 14 * k]], 2.6 * k, 0xe11d62, 0.8).p(oval(x - 20 * k, y - 2 * k, 4 * k, 9 * k, 0.4), 0xffffff, 0.75);
    sticker(g, 0x14532d, (p) => p.p(oval(x - 19 * k, y + 29 * k, 13 * k, 5 * k, 0.35), 0x4ade80).p(oval(x + 19 * k, y + 29 * k, 13 * k, 5 * k, -0.35), 0x4ade80));
  },
  'f-cherry': (g, x, y, k) => {
    sticker(g, 0x14532d, (p) => p.l([[x - 15 * k, y + 8 * k], [x - 4 * k, y - 16 * k], [x + 6 * k, y - 32 * k], [x + 13 * k, y - 10 * k], [x + 17 * k, y + 10 * k]], 2.6 * k, 0x65a30d));
    for (const [a, b] of [[-16, 18], [17, 20]]) {
      sticker(g, 0x881337, (p) => p.c(x + a * k, y + b * k, 15 * k, 0xe11d48));
      pen(g).c(x + (a - 5) * k, y + (b - 5) * k, 3.6 * k, 0xffffff, 0.8);
    }
    sticker(g, 0x14532d, (p) => p.p(oval(x + 20 * k, y - 32 * k, 13 * k, 5.5 * k, 0.3), 0x4ade80));
  },
  'f-meat': (g, x, y, k) => {
    sticker(g, INK, (p) => p.l([[x - 34 * k, y + 2 * k], [x + 34 * k, y + 2 * k]], 9 * k, 0xfffbeb).c(x - 36 * k, y - 3 * k, 6 * k, 0xfffbeb).c(x - 36 * k, y + 7 * k, 6 * k, 0xfffbeb).c(x + 36 * k, y - 3 * k, 6 * k, 0xfffbeb).c(x + 36 * k, y + 7 * k, 6 * k, 0xfffbeb));
    sticker(g, INK, (p) => p.e(x, y + 2 * k, 50 * k, 46 * k, 0xb45309));
    pen(g).e(x - 2 * k, y - 3 * k, 38 * k, 28 * k, 0xd97745, 0.8).p(oval(x - 10 * k, y - 9 * k, 8 * k, 4 * k, -0.4), 0xffffff, 0.6);
  },
  'f-fish': (g, x, y, k) => {
    sticker(g, 0x1e3a5f, (p) => p.p([[x + 18 * k, y], [x + 40 * k, y - 16 * k], [x + 34 * k, y], [x + 40 * k, y + 16 * k]], 0x38bdf8).e(x - 6 * k, y, 64 * k, 36 * k, 0x7dd3fc));
    const d = pen(g);
    d.e(x - 6 * k, y + 8 * k, 48 * k, 16 * k, 0xe0f2fe, 0.9).c(x - 25 * k, y - 4 * k, 3.6 * k, 0x111827).c(x - 24 * k, y - 5.4 * k, 1.2 * k, 0xffffff);
    d.l([[x - 13 * k, y - 10 * k], [x - 9 * k, y], [x - 13 * k, y + 10 * k]], 2 * k, 0x0284c7);
    for (const a of [0, 10]) d.l([[x + a * k, y - 7 * k], [x + (a + 4) * k, y], [x + a * k, y + 7 * k]], 1.8 * k, 0x0ea5e9);
  },
};

/** 飼育員。みどりの ぼうしと つなぎ、長ぐつ。前の手に えさのバケツ */
function keeper(g: G, pose: Pose, two: boolean): void {
  const hair = two ? 0x7c2d12 : 0x292524;
  body(g, {
    x: 46, head: 31, r: 17, hip: 74, top: two ? 0xfde68a : 0xfef3c7, legs: 0x4d7c0f, shoes: 0xf59e0b, reach: [68, 66],
    back: two ? (p) => p.p(oval(26, 42, 5, 11, 0.45), hair) : undefined,
    hair: (p) => cap(p, 46, 30.5, 17.2, hair, 0.05).p([[27.5, 27], [29, 17], [38, 11], [50, 10.5], [60, 15], [64, 24]], 0x65a30d).e(64, 25, 21, 5.5, 0x4d7c0f),
    extra: (d, g2) => {
      // つなぎの むねあてと、ひも
      d.p([[37, 59], [55, 59], [57, 76], [34, 76]], 0x65a30d).l([[39, 50], [40, 60]], 3, 0x65a30d).l([[54, 50], [53, 60]], 3, 0x65a30d).c(40, 60, 1.6, 0xfacc15).c(53, 60, 1.6, 0xfacc15);
      d.r(42, 65, 9, 6, 1.5, 0x4d7c0f);
      // ぼうしの足あと
      d.e(46, 20, 7, 5, 0xfef9c3);
      for (const [a, b] of [[41.5, 16], [44.5, 14], [47.8, 14], [50.6, 16]]) d.c(a, b, 1.4, 0xfef9c3);
      // うで（むねあての手前に もう一度）と、バケツ
      sticker(g2, INK, (p) => p.l([[47, 50], [68, 66]], 5, two ? 0xfde68a : 0xfef3c7));
      FEED['f-apple'](g2, 65, 71, 0.15);
      FEED['f-orange'](g2, 74, 71, 0.15);
      FEED['f-acorn'](g2, 70, 69, 0.15);
      sticker(g2, INK, (p) => p.p([[58, 73], [81, 73], [78, 89], [61, 89]], 0x60a5fa));
      d.r(59.5, 76, 20, 2.4, 1, 0xbfdbfe).l([[59, 73], [63, 66], [75, 66], [80, 73]], 1.8, 0x475569).c(68.5, 66, 3.2, 0xfcd9b6);
    },
  }, pose);
}

/** えさの そうこ。棚に木の実のかごが並ぶ（full が false なら、かごは からっぽ） */
function store(g: G, full: boolean): void {
  const d = pen(g);
  d.e(50, 95, 92, 8, 0x000000, 0.12);
  sticker(g, WOOD, (p) => p.p([[10, 40], [90, 40], [90, 94], [10, 94]], 0xf0d9a8));
  for (const x of [17, 83]) d.r(x - 3, 42, 6, 50, 2, 0xca8a04);
  // 葉っぱ色の屋根
  sticker(g, 0x14532d, (p) => p.p([[4, 42], [16, 20], [84, 20], [96, 42]], 0x4d9a3a));
  for (const x of [22, 36, 50, 64, 78]) d.l([[50 + (x - 50) * 0.86, 22], [50 + (x - 50) * 1.18, 41]], 1.4, 0x2f6b25);
  // 足あとの看板
  sticker(g, WOOD, (p) => p.c(50, 17, 13, 0xfffbeb));
  d.e(50, 21, 11, 8.5, 0x92400e);
  for (const [x, y] of [[43, 14], [47.4, 10.5], [52.6, 10.5], [57, 14]]) d.c(x, y, 2.4, 0x92400e);
  // ひらいた入口と、2段の棚
  sticker(g, WOOD, (p) => p.r(22, 47, 56, 47, 3, 0x4a2c17));
  const basket = (x: number, y: number, key: string) => {
    if (full) for (const [a, b] of [[-5, 0], [5, 0], [0, -3.5]]) FEED[key](g, x + a, y + b, 0.12);
    sticker(g, WOOD, (p) => p.p([[x - 10, y + 2], [x + 10, y + 2], [x + 8, y + 10], [x - 8, y + 10]], 0xe0ac69));
    d.l([[x - 8, y + 6], [x + 8, y + 6]], 1.1, 0xa3672f);
  };
  for (const y of [70, 92]) d.r(24, y - 1, 52, 3, 1, 0xa16207);
  basket(37, 58, 'f-apple');
  basket(63, 58, 'f-orange');
  basket(37, 80, 'f-acorn');
  basket(63, 80, 'f-peach');
}

/** 動物園のトラック（右向き。200×140 で描く）。荷台に木の実をのせる。きりんの もよう */
function truck(g: G, full: boolean): void {
  const d = pen(g);
  const o = 0x5b2a0a;
  const c = 0xfcd34d;
  d.e(51, 80, 92, 6, 0x000000, 0.14);
  if (full) {
    const pile: Array<[string, number, number]> = [['f-apple', 14, 41], ['f-orange', 25, 41], ['f-peach', 36, 41], ['f-acorn', 47, 41], ['f-orange', 19, 33], ['f-acorn', 30, 32], ['f-apple', 41, 33]];
    for (const [k, x, y] of [...pile].reverse()) FEED[k](g, x, y, 0.2);
  }
  // 荷台（木の さく）
  sticker(g, o, (p) => p.r(5, 43, 53, 20, 3, 0xc98b4e));
  d.r(6, 49, 51, 1.8, 0, 0x8a5a2b).r(6, 56, 51, 1.8, 0, 0x8a5a2b);
  for (const x of [7, 22, 38, 53]) d.r(x, 42, 4, 21, 1, 0xa3672f);
  // 運転席
  sticker(g, o, (p) => p.p([[60, 30], [78, 30], [87, 46], [95, 49], [95, 66], [60, 66]], c));
  d.p([[64.5, 34], [76, 34], [83, 46], [64.5, 46]], 0xcffafe).p([[66, 35], [71, 35], [68, 45], [66, 45]], 0xffffff, 0.7);
  // きりんの もよう
  for (const [x, y, a, b, r] of [[66, 53, 4.6, 3.2, 0.3], [76, 57, 5, 3.4, -0.3], [66, 62, 4, 2.4, -0.2], [85, 53, 4, 2.8, 0.4], [87, 61.5, 3.6, 2.2, 0]]) d.p(oval(x, y, a, b, r), 0xc2782e);
  // 屋根の上の耳と つの
  sticker(g, o, (p) => p.p(oval(61.5, 26, 4.4, 2.6, 0.5), c).p(oval(79, 26, 4.4, 2.6, -0.5), c).l([[67, 29], [66, 21]], 2.6, c).l([[74, 29], [75, 21]], 2.6, c).c(66, 20, 2.8, 0x92400e).c(75, 20, 2.8, 0x92400e));
  sticker(g, o, (p) => p.c(93.5, 54, 2.6, 0xfef9c3));
  sticker(g, 0x374151, (p) => p.r(3, 63, 94, 5, 2, 0x64748b));
  for (const x of [22, 78]) {
    sticker(g, 0x111827, (p) => p.c(x, 69, 10, 0x1f2937));
    d.c(x, 69, 5.4, 0xe2e8f0).c(x, 69, 2.2, 0x64748b);
  }
}

function hungry(g: G): void {
  // ふきだし。中の食べ物は、動物に合わせて上に重ねる
  sticker(g, 0x475569, (p) => p.r(12, 10, 76, 60, 24, 0xffffff).p([[36, 66], [54, 66], [40, 86]], 0xffffff));
}

function heart(p: Pen, x: number, y: number, k: number, c: number): void {
  p.c(x - 9 * k, y - 5 * k, 11 * k, c).c(x + 9 * k, y - 5 * k, 11 * k, c).p([[x - 19 * k, y + 1 * k], [x + 19 * k, y + 1 * k], [x, y + 21 * k]], c);
}

export function makeKeeperTextures(scene: Phaser.Scene): void {
  const bake = (key: string, h: number, draw: (g: G) => void) => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    draw(g);
    g.generateTexture(key, 100 * S, h * S);
    g.destroy();
  };
  for (const n of [0, 1, 'w0', 'w1'] as const) {
    bake(`z-keeper1-${n}`, 100, (g) => keeper(g, n, false));
    bake(`z-keeper2-${n}`, 100, (g) => keeper(g, n, true));
  }
  for (const f of FEEDS) bake(f.key, 100, (g) => FEED[f.key](g, 50, 50, 1));
  bake('z-store-0', 100, (g) => store(g, false));
  bake('z-store-1', 100, (g) => store(g, true));
  bake('z-truck-0', 84, (g) => truck(g, false));
  bake('z-truck-1', 84, (g) => truck(g, true));
  bake('z-hungry', 100, hungry);
  // 地図とカードでは、ほかの建物・車と同じ名前と大きさで使う
  const small = (key: string, from: string, w: number, h: number) => {
    if (scene.textures.exists(key)) return;
    const t = scene.textures.createCanvas(key, w, h)!;
    t.context.imageSmoothingQuality = 'high';
    t.context.drawImage(scene.textures.get(from).getSourceImage() as HTMLCanvasElement, 0, 0, w, h);
    t.refresh();
  };
  small('feedstore', 'z-store-0', 100, 100);
  small('feedstore-full', 'z-store-1', 100, 100);
  small('zootruck', 'z-truck-0', 200, 168);
  small('zootruck-full', 'z-truck-1', 200, 168);
  bake('z-heart', 100, (g) => sticker(g, 0x9f1239, (p) => heart(p, 50, 45, 1.6, 0xfb7185)));
}
