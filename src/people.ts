// 道を歩く まちの人。横向き（右向き）で、足を前後に出した2コマを入れかえて歩かせる（左へ行くときは左右を反転）。
// 100×100 の中に描き、足の下は y=95。お店から出てくるときに持つ物（CARRY）は、別の絵として手に重ねる。
import Phaser from 'phaser';
import { Pen, oval, pen, sticker } from './animals';

type G = Phaser.GameObjects.Graphics;

export interface Person {
  key: string;
  name: string;
  /** 保護者が絵を確かめたか */
  checked: boolean;
  /** 手の場所（持ち物を重ねる所） */
  hand: [number, number];
}

export const PEOPLE: Person[] = [
  { key: 'p-boy', name: 'おとこのこ', checked: true, hand: [65, 77] },
  { key: 'p-girl', name: 'おんなのこ', checked: true, hand: [65, 77] },
  { key: 'p-dad', name: 'おとうさん', checked: true, hand: [68, 73] },
  { key: 'p-mom', name: 'おかあさん', checked: true, hand: [67, 73] },
  { key: 'p-grandpa', name: 'おじいさん', checked: true, hand: [32, 75] },
  { key: 'p-grandma', name: 'おばあさん', checked: true, hand: [67, 75] },
  { key: 'p-baby', name: 'ベビーカーの おやこ', checked: true, hand: [16, 74] },
  { key: 'p-dog', name: 'いぬの さんぽ', checked: true, hand: [12, 74] },
];

/** お店から持って出てくる物。grip は手でにぎる所（絵の中の割合）、size は人にくらべた大きさ */
export const CARRY: Array<{ key: string; name: string; grip?: [number, number]; size?: number }> = [
  { key: 'k-bread', name: 'パン' },
  { key: 'k-cake', name: 'ケーキ' },
  { key: 'k-flower', name: 'おはな' },
  { key: 'k-toy', name: 'ふうせん', grip: [0.3, 0.95], size: 0.78 },
  { key: 'k-ice', name: 'アイス' },
  { key: 'k-bag', name: 'かいものぶくろ' },
];

const SKIN = 0xfcd9b6;
const INK = 0x3f2a1d;

export interface Look {
  x: number; // 体の まんなか
  head: number; // 頭の まんなかの y
  r: number; // 頭の大きさ
  hip: number; // 足のつけ根の y
  top: number; // 服の色
  legs: number;
  shoes: number;
  skirt?: number;
  /** 前に出した手の先。null なら ふつうに ふる */
  reach?: [number, number];
  back?: (p: Pen) => void; // 頭のうしろ（長い髪など）
  hair: (p: Pen) => void;
  extra?: (d: Pen, g: G) => void;
}

/** 歩く2コマ（0・1）、手をふる2コマ（w0・w1）、手をあげて歩く2コマ（h0・h1。横断歩道用） */
export type Pose = 0 | 1 | 'w0' | 'w1' | 'h0' | 'h1';

export function body(g: G, o: Look, pose: Pose): void {
  const d = pen(g);
  const { x, head, r, hip } = o;
  const neck = head + r - 3;
  const wave = typeof pose === 'string';
  const s = pose === 'w0' || pose === 'w1' ? 0.5 : pose === 1 || pose === 'h1' ? 1 : -1;
  d.e(x, 95, 34, 5, 0x000000, 0.14);
  const w = r * 0.62;
  sticker(g, INK, (p) => {
    // うしろの手と、足2本
    if (!wave) p.l([[x - 2, neck + 5], [x - s * 10, neck + 16]], 5, o.top).c(x - s * 10.5, neck + 17, 3, SKIN);
    p.l([[x - 2, hip], [x - s * 7, 91]], 6.5, o.legs).l([[x + 2, hip], [x + s * 7, 91]], 6.5, o.legs);
    p.e(x - s * 7 + 2, 93, 11, 5.5, o.shoes).e(x + s * 7 + 2, 93, 11, 5.5, o.shoes);
    o.back?.(p);
  });
  sticker(g, INK, (p) => {
    p.p([[x - w * 0.8, neck], [x + w * 0.8, neck], [x + w + 2, hip + 2], [x - w - 2, hip + 2]], o.top);
    if (o.skirt !== undefined) p.p([[x - w, hip - 7], [x + w, hip - 7], [x + w + 6, hip + 6], [x - w - 6, hip + 6]], o.skirt);
  });
  // 頭
  sticker(g, INK, (p) => {
    p.c(x, head, r, SKIN).c(x - r * 0.35, head + 2, 0.1, SKIN);
    o.hair(p);
  });
  // 顔（右のほうを向く）
  d.e(x + r * 0.18, head + 3, 2.8, 4, 0x1f2937).e(x + r * 0.72, head + 3, 2.8, 4, 0x1f2937);
  d.c(x - r * 0.12, head + 8.5, 2.6, 0xf9a8a8, 0.8).c(x + r * 0.84, head + 8, 2, 0xf9a8a8, 0.8);
  d.l([[x + r * 0.32, head + 8.3], [x + r * 0.46, head + 9.8], [x + r * 0.62, head + 8.3]], 1.3, 0x9a3412);
  if (wave) {
    // うしろの手を上げて、ふる
    const up = pose === 'h0' || pose === 'h1';
    const hx = x - r - (pose === 'w0' ? 11 : 5);
    const hy = head + (up ? -10 : pose === 'w0' ? 0 : -5);
    sticker(g, INK, (p) => p.l([[x - w * 0.7, neck + 5], [x - r - 3, neck + 3], [hx, hy]], 5, o.top).c(hx, hy - 1, 4, SKIN));
  }
  // 前の手
  const [hx, hy] = o.reach ?? [x + s * 10, neck + 17];
  sticker(g, INK, (p) => p.l([[x + 1, neck + 5], [hx, hy]], 5, o.top).c(hx, hy, 3, SKIN));
  o.extra?.(d, g);
}

/** 頭の上はんぶんの髪。front は おでこの生えぎわの高さ */
export const cap = (p: Pen, x: number, y: number, r: number, c: number, front = 0.25): Pen => {
  const pts: number[][] = [];
  for (let i = 0; i <= 14; i++) {
    const a = Math.PI * 0.86 + (i / 14) * Math.PI * 1.08;
    pts.push([x + Math.cos(a) * (r + 1.2), y + Math.sin(a) * (r + 1.2)]);
  }
  pts.push([x + r * 0.55, y - r * front], [x - r * 0.1, y - r * (front + 0.1)], [x - r * 0.45, y + r * 0.1]);
  return p.p(pts, c);
};

const LOOKS: Record<string, (g: G, pose: Pose) => void> = {
  'p-boy': (g, pose) =>
    body(g, {
      x: 50, head: 47, r: 18, hip: 80, top: 0xef4444, legs: 0x2563eb, shoes: 0xfacc15,
      hair: (p) => cap(p, 50, 45, 17.5, 0x2563eb).e(66, 38.5, 19, 5.5, 0x1d4ed8),
      extra: (d) => d.c(50, 28.5, 2.4, 0xfacc15).l([[43, 69], [57, 69]], 3, 0xffffff),
    }, pose),
  'p-girl': (g, pose) =>
    body(g, {
      x: 50, head: 47, r: 18, hip: 79, top: 0xfacc15, skirt: 0xf472b6, legs: SKIN, shoes: 0xdb2777,
      back: (p) => p.p(oval(29, 53, 5.5, 10, 0.35), 0x5b3416).p(oval(70, 55, 4, 8, -0.3), 0x5b3416),
      hair: (p) => cap(p, 50, 47, 18, 0x5b3416),
      extra: (d) => d.c(32, 44, 3.4, 0xf43f5e).c(68, 47, 2.6, 0xf43f5e),
    }, pose),
  'p-dad': (g, pose) =>
    body(g, {
      x: 50, head: 27, r: 17, hip: 72, top: 0x16a34a, legs: 0x475569, shoes: 0x78350f,
      hair: (p) => cap(p, 50, 26, 17, 0x292524, 0.35),
      extra: (d) => d.r(41, 53, 18, 3, 1, 0xbbf7d0).r(41, 60, 18, 3, 1, 0xbbf7d0),
    }, pose),
  'p-mom': (g, pose) =>
    body(g, {
      x: 50, head: 29, r: 17, hip: 72, top: 0xfb7185, skirt: 0x7c3aed, legs: SKIN, shoes: 0x7c3aed,
      back: (p) => p.r(31, 24, 24, 31, 9, 0x7c2d12),
      hair: (p) => cap(p, 50, 28.5, 17.4, 0x7c2d12),
      extra: (d) => d.p([[43, 47], [57, 47], [50, 53]], 0xffffff),
    }, pose),
  'p-grandpa': (g, pose) =>
    body(g, {
      x: 48, head: 35, r: 17, hip: 75, top: 0x92400e, legs: 0x64748b, shoes: 0x1f2937, reach: [67, 69],
      hair: (p) => p.p(oval(32.5, 38, 4.5, 7.5, 0), 0xf1f5f9),
      extra: (d, g2) => {
        // つえ・めがね・ひげ
        sticker(g2, INK, (p) => p.l([[62, 67], [66, 64], [69, 68], [70, 94]], 2.4, 0xd97706));
        d.c(67, 69, 3, SKIN);
        d.p(oval(56.5, 43.8, 7, 2.6, 0), 0xf1f5f9);
        d.l([[47, 38], [47, 35], [55, 35], [55, 41], [47, 41], [47, 38]], 1.1, 0x334155).l([[57, 38], [57, 35], [64, 35], [64, 41], [57, 41], [57, 38]], 1.1, 0x334155);
        d.l([[47, 31.5], [53, 31]], 2.2, 0xe2e8f0).l([[58, 31], [63, 31.5]], 2.2, 0xe2e8f0);
      },
    }, pose),
  'p-grandma': (g, pose) =>
    body(g, {
      x: 50, head: 37, r: 17, hip: 76, top: 0xa78bfa, skirt: 0x0f766e, legs: SKIN, shoes: 0x7f1d1d,
      back: (p) => p.c(38, 20, 8, 0xe5e7eb),
      hair: (p) => cap(p, 50, 36.5, 17.4, 0xe5e7eb),
      extra: (d) => {
        d.l([[49, 40], [49, 37], [57, 37], [57, 43], [49, 43], [49, 40]], 1.1, 0xb45309).l([[59, 40], [59, 37], [66, 37], [66, 43], [59, 43], [59, 40]], 1.1, 0xb45309);
        for (const x of [44, 50, 56]) d.c(x, 56, 1.8, 0xffffff);
      },
    }, pose),
  'p-baby': (g, pose) => {
    body(g, {
      x: 31, head: 31, r: 16, hip: 73, top: 0x38bdf8, legs: 0x1e3a8a, shoes: 0xffffff, reach: [52, 63],
      back: (p) => p.p(oval(14, 33, 4.5, 9, 0.5), 0x3b2314),
      hair: (p) => cap(p, 31, 30.5, 16.4, 0x3b2314),
      extra: (d) => d.c(16.5, 27, 2.6, 0xfacc15),
    }, pose);
    // ベビーカー（ほろの中から 赤ちゃんの顔）
    const d = pen(g);
    d.e(75, 95, 38, 4, 0x000000, 0.14);
    sticker(g, INK, (p) => p.l([[52, 63], [60, 72]], 2.6, 0x64748b).l([[64, 80], [84, 91]], 2.6, 0x94a3b8).l([[88, 80], [66, 91]], 2.6, 0x94a3b8).c(65, 91, 4.6, 0x475569).c(86, 91, 4.6, 0x475569));
    d.c(65, 91, 1.8, 0xe2e8f0).c(86, 91, 1.8, 0xe2e8f0);
    sticker(g, INK, (p) => p.c(80, 65, 8.5, SKIN));
    d.e(79, 65, 2, 2.8, 0x1f2937).e(85, 65, 2, 2.8, 0x1f2937).c(82, 69, 1.3, 0xfb7185).l([[79, 57.5], [81, 55.5], [83, 57.5]], 1.4, 0x3b2314);
    sticker(g, INK, (p) => p.p([[58, 70], [94, 70], [90, 82], [63, 82]], 0xfb923c).p([[58, 70], [57, 60], [62, 51], [71, 48], [73, 70]], 0xfdba74));
    d.l([[64.5, 51.5], [66, 70]], 1.2, 0xea580c).r(60, 74, 32, 2.6, 1, 0xffedd5);
  },
  'p-dog': (g, pose) => {
    body(g, {
      x: 31, head: 34, r: 16, hip: 74, top: 0xf97316, legs: 0x0f766e, shoes: 0xffffff, reach: [49, 64],
      hair: (p) => cap(p, 31, 33, 16, 0x15803d, 0.3).e(45, 27.5, 17, 5, 0x166534),
    }, pose);
    const d = pen(g);
    const s = pose === 1 || pose === 'h1' ? 1.6 : pose === 0 || pose === 'h0' ? -1.6 : 0;
    d.e(76, 95, 34, 4, 0x000000, 0.14);
    d.l([[49, 64], [60, 73], [74, 74]], 1.6, 0xdc2626);
    sticker(g, INK, (p) => {
      p.l([[62, 78], [57, 71], [59, 66]], 4, 0xf5f5f4);
      for (const [a, k] of [[65, s], [70, -s], [79, s], [84, -s]]) p.l([[a, 84], [a + k, 93]], 4, 0xf5f5f4);
      p.r(60, 75, 27, 12, 6, 0xf5f5f4).c(85, 69, 8.5, 0xf5f5f4).e(92, 72, 8, 6, 0xf5f5f4);
    });
    d.e(69, 79.5, 11, 7, 0xb45309).p(oval(80, 67, 3.4, 6.5, 0.25), 0xb45309).c(87.5, 67.5, 1.5, 0x111827).c(95.4, 70.6, 1.7, 0x111827).l([[90, 74.6], [94, 74.4]], 1, 0x7f1d1d).l([[77.5, 73.5], [81.5, 77]], 2.4, 0xdc2626);
  },
};

/** 持ち物。手の場所が (50, 40)、下にぶらさげるか、上に持つ */
const ITEMS: Record<string, (g: G) => void> = {
  'k-bread': (g) => {
    sticker(g, INK, (p) => p.l([[42, 48], [38, 22]], 8, 0xd97706).l([[53, 48], [56, 18]], 8, 0xf59e0b).r(33, 38, 34, 38, 3, 0xe7c79a));
    pen(g).l([[55, 24], [59, 27]], 1.8, 0xfef3c7).l([[54.5, 31], [58.5, 34]], 1.8, 0xfef3c7).e(50, 58, 16, 10, 0xb45309).l([[47, 55], [48, 60]], 1.6, 0xfde68a).l([[52, 55], [53, 60]], 1.6, 0xfde68a);
  },
  'k-cake': (g) => {
    sticker(g, INK, (p) => p.l([[42, 52], [50, 40], [58, 52]], 3, 0xffffff).r(30, 51, 40, 28, 3, 0xffffff));
    pen(g).r(30, 62, 40, 5, 0, 0xf472b6).r(47.5, 51, 5, 28, 0, 0xf472b6).c(50, 64, 5.5, 0xef4444).c(48.6, 62.4, 1.3, 0xffffff);
  },
  'k-flower': (g) => {
    sticker(g, INK, (p) => p.c(37, 22, 8, 0xfb7185).c(63, 22, 8, 0xc084fc).c(50, 15, 9, 0xfde047).c(44, 28, 7, 0xffffff).c(57, 28, 7, 0xfb923c).p([[34, 30], [66, 30], [53, 58], [47, 58]], 0x86efac));
    pen(g).c(37, 22, 2.6, 0xfef08a).c(63, 22, 2.6, 0xfef08a).c(50, 15, 3, 0xf97316).c(44, 28, 2.2, 0xfacc15).c(57, 28, 2.2, 0xfef08a).l([[46, 42], [54, 42]], 3, 0xef4444);
  },
  'k-toy': (g) => {
    pen(g).l([[30, 95], [44, 68], [62, 34]], 2.2, 0x475569);
    sticker(g, INK, (p) => p.e(64, 19, 25, 29, 0xef4444).p([[60, 36], [67, 37], [64, 32]], 0xef4444));
    pen(g).p(oval(58, 13, 2.6, 4.2, 0.4), 0xffffff, 0.8);
  },
  'k-ice': (g) => {
    sticker(g, INK, (p) => p.p([[40, 26], [60, 26], [50, 50]], 0xf0a94a).c(50, 23, 10.5, 0xf9a8d4).c(50, 13.5, 8, 0xfffbeb));
    pen(g).c(45, 22, 1.6, 0xffffff).l([[45, 29], [52, 43]], 1.2, 0xb45309).l([[55, 29], [48, 43]], 1.2, 0xb45309).c(50, 5.5, 2.6, 0xef4444);
  },
  'k-bag': (g) => {
    sticker(g, INK, (p) => p.l([[42, 52], [45, 41], [55, 41], [58, 52]], 2.6, 0x0ea5e9).l([[59, 53], [64, 40]], 5, 0x4ade80).c(41, 50, 6.5, 0xef4444).p([[31, 51], [69, 51], [65, 80], [35, 80]], 0x7dd3fc));
    pen(g).c(50, 65, 7, 0xffffff).c(47.6, 64, 1.2, 0x0f172a).c(52.4, 64, 1.2, 0x0f172a).l([[47, 67.4], [50, 69.4], [53, 67.4]], 1.2, 0x0f172a);
  },
};

const S = 2;

/** `${key}-0`・`-1`（歩く2コマ）、`-w0`・`-w1`（手をふる2コマ）、`-h0`・`-h1`（手をあげて歩く2コマ）と、持ち物。どれも 200×200 */
/** 絵の中の頭の場所（まんなかの x, y と半径。100 が絵の幅）。電車の窓に見える顔に使う */
const HEADS: Record<string, [number, number, number]> = {
  'p-boy': [51, 44, 22],
  'p-girl': [50, 46, 22],
  'p-dad': [50, 24, 21],
  'p-mom': [50, 27, 21],
  'p-grandpa': [50, 34, 21],
  'p-grandma': [52, 35, 21],
  'p-baby': [34, 29, 21],
  'p-dog': [32, 32, 21],
};

/** 立っている絵から頭だけを丸く切りぬいて、head-p-boy などを作る */
function makeHeads(scene: Phaser.Scene): void {
  for (const [key, [x, y, r]] of Object.entries(HEADS)) {
    if (scene.textures.exists(`head-${key}`)) continue;
    const src = scene.textures.get(`${key}-0`).getSourceImage() as HTMLCanvasElement;
    const k = src.width / 100;
    const size = Math.ceil(r * 2 * k);
    const tex = scene.textures.createCanvas(`head-${key}`, size, size)!;
    const c = tex.getContext();
    c.beginPath();
    c.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    c.clip();
    c.drawImage(src, (r - x) * k, (r - y) * k);
    tex.refresh();
  }
}

export function makePeopleTextures(scene: Phaser.Scene): void {
  const bake = (key: string, draw: (g: G) => void) => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    draw(g);
    g.generateTexture(key, 100 * S, 100 * S);
    g.destroy();
  };
  for (const p of PEOPLE) for (const n of [0, 1, 'w0', 'w1', 'h0', 'h1'] as const) bake(`${p.key}-${n}`, (g) => LOOKS[p.key](g, n));
  for (const c of CARRY) bake(c.key, ITEMS[c.key]);
  makeHeads(scene);
}
