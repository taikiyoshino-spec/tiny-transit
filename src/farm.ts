// 畑の野菜・くだもの、なや、トラクターの絵。すべてコードで描くオリジナル（実在のメーカーの色分けやマークはまねない）。
// 動物と同じく、一覧 → 絵 → 保護者が1つずつ確かめて（checked）から出す。
import Phaser from 'phaser';
import { Pen, oval, pen, sticker } from './animals';

type G = Phaser.GameObjects.Graphics;

export interface Crop {
  key: string; // 絵のキー。育ち方ごとに `${key}-0`（芽）`-1`（葉っぱ）`-2`（実）、key だけは とれたもの
  name: string; // 子どもに読む名前
  label: string; // 画面に出す名前
  pull: boolean; // 土から すぽっと抜く
  checked: boolean; // 保護者が「分かる」と確認したか
}

export const CROPS: Crop[] = [
  { key: 'c-tomato', name: 'とまと', label: 'トマト', pull: false, checked: true },
  { key: 'c-eggplant', name: 'なす', label: 'なす', pull: false, checked: true },
  { key: 'c-corn', name: 'とうもろこし', label: 'とうもろこし', pull: false, checked: true },
  { key: 'c-strawberry', name: 'いちご', label: 'いちご', pull: false, checked: true },
  { key: 'c-watermelon', name: 'すいか', label: 'すいか', pull: false, checked: true },
  { key: 'c-pumpkin', name: 'かぼちゃ', label: 'かぼちゃ', pull: false, checked: true },
  { key: 'c-carrot', name: 'にんじん', label: 'にんじん', pull: true, checked: true },
  { key: 'c-daikon', name: 'だいこん', label: 'だいこん', pull: true, checked: true },
  { key: 'c-sweetpotato', name: 'さつまいも', label: 'さつまいも', pull: true, checked: true },
  { key: 'c-cabbage', name: 'キャベツ', label: 'キャベツ', pull: false, checked: true },
];

const S = 2; // 座標は 100×100（1マス）で考え、2倍の細かさで描く
const LEAF = 0x4ade80;
const LEAF2 = 0x22c55e;
const LEAF3 = 0x16a34a;
const GO = 0x14532d; // 葉の縁取り
const SOIL_Y = 78; // うねの上（ここから生える）

function bake(scene: Phaser.Scene, key: string, h: number, draw: (g: G) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, 100 * S, h * S);
  g.destroy();
}

/** (x, y) から ang（度。0が上、右まわり）の向きへのびる葉 */
function leaf(p: Pen, x: number, y: number, len: number, wid: number, ang: number, c: number): void {
  const a = ((ang - 90) * Math.PI) / 180;
  p.p(oval(x + (Math.cos(a) * len) / 2, y + (Math.sin(a) * len) / 2, len / 2, wid / 2, a), c);
}

/** 葉のすじ */
function vein(d: Pen, x: number, y: number, len: number, ang: number, c = LEAF3): void {
  const a = ((ang - 90) * Math.PI) / 180;
  d.l([[x, y], [x + Math.cos(a) * len, y + Math.sin(a) * len]], 1, c, 0.7);
}

/** へた（星の形の葉） */
function calyx(p: Pen, x: number, y: number, r: number): void {
  for (const a of [-100, -50, 0, 50, 100]) leaf(p, x, y, r, r * 0.5, a + 180, LEAF3);
  p.l([[x, y], [x + r * 0.1, y - r * 0.7]], r * 0.28, LEAF3);
}

type Fruit = (g: G, x: number, y: number, k: number) => void;

/** 実の絵。k=1 が、とれたときの大きさ */
const FRUIT: Record<string, Fruit> = {
  'c-tomato': (g, x, y, k) => {
    sticker(g, 0x991b1b, (p) => p.e(x, y + 4 * k, 62 * k, 54 * k, 0xef4444));
    const d = pen(g);
    d.e(x + 8 * k, y + 14 * k, 40 * k, 28 * k, 0xdc2626, 0.5).e(x - 15 * k, y - 2 * k, 13 * k, 9 * k, 0xffffff, 0.75);
    calyx(d, x, y - 19 * k, 19 * k);
  },
  'c-eggplant': (g, x, y, k) => {
    sticker(g, 0x2e1065, (p) => p.e(x, y + 12 * k, 40 * k, 50 * k, 0x6d28d9).e(x, y - 8 * k, 28 * k, 44 * k, 0x6d28d9));
    const d = pen(g);
    d.e(x + 6 * k, y + 16 * k, 24 * k, 36 * k, 0x4c1d95, 0.55).e(x - 9 * k, y + 6 * k, 7 * k, 26 * k, 0xffffff, 0.6);
    calyx(d, x, y - 27 * k, 19 * k);
  },
  'c-corn': (g, x, y, k) => {
    sticker(g, 0xa16207, (p) => p.e(x, y - 4 * k, 34 * k, 74 * k, 0xfde047));
    const d = pen(g);
    for (let r = 0; r < 8; r++) {
      const yy = y - 34 * k + r * 8 * k;
      const n = r === 0 ? 1 : 2;
      for (let q = -n; q <= n; q++) if (r > 0 || q === 0) d.c(x + q * 6.2 * k, yy, 2.8 * k, 0xf59e0b, 0.75);
    }
    sticker(g, GO, (p) => {
      p.p([[x - 2 * k, y + 38 * k], [x - 17 * k, y + 28 * k], [x - 25 * k, y - 8 * k], [x - 11 * k, y + 6 * k]], LEAF2);
      p.p([[x + 2 * k, y + 38 * k], [x + 17 * k, y + 28 * k], [x + 25 * k, y - 8 * k], [x + 11 * k, y + 6 * k]], LEAF2);
      p.p([[x - 14 * k, y + 28 * k], [x, y + 4 * k], [x + 14 * k, y + 28 * k], [x, y + 39 * k]], LEAF);
    });
  },
  'c-strawberry': (g, x, y, k) => {
    sticker(g, 0x9f1239, (p) =>
      p.c(x - 13 * k, y - 8 * k, 15 * k, 0xf43f5e).c(x + 13 * k, y - 8 * k, 15 * k, 0xf43f5e).c(x, y + 24 * k, 7 * k, 0xf43f5e)
        .p([[x - 27 * k, y - 3 * k], [x + 27 * k, y - 3 * k], [x + 6 * k, y + 28 * k], [x - 6 * k, y + 28 * k]], 0xf43f5e)
        .e(x, y - 8 * k, 40 * k, 30 * k, 0xf43f5e),
    );
    const d = pen(g);
    for (const [a, b] of [[-16, -2], [0, 0], [16, -2], [-9, 9], [9, 9], [0, 19]]) d.e(x + a * k, y + b * k, 3.4 * k, 5 * k, 0xfef08a);
    calyx(d, x, y - 20 * k, 20 * k);
  },
  'c-watermelon': (g, x, y, k) => {
    sticker(g, GO, (p) => p.c(x, y + 2 * k, 33 * k, 0x4ade80));
    const d = pen(g);
    for (const b of [-26, -13, 0, 13, 26]) {
      const h = Math.sqrt(31 * 31 - b * b);
      const pts: number[][] = [];
      for (let q = 0; q <= 8; q++) {
        const t = -1 + q / 4;
        const bend = b * Math.sqrt(1 - t * t * 0.85);
        pts.push([x + (bend + (q % 2 ? 2 : -2)) * k, y + (2 + t * (b ? Math.max(h, 24) * 0.98 : 31)) * k]);
      }
      if (Math.abs(b) < 20) d.l(pts, 5 * k, 0x166534);
      else d.l(pts.slice(2, 7), 4 * k, 0x166534);
    }
    d.e(x - 15 * k, y - 14 * k, 11 * k, 8 * k, 0xffffff, 0.55);
    d.l([[x, y - 31 * k], [x + 3 * k, y - 38 * k], [x + 9 * k, y - 39 * k]], 3.6 * k, 0x4d7c0f);
  },
  'c-pumpkin': (g, x, y, k) => {
    sticker(g, 0x9a3412, (p) => p.e(x - 20 * k, y + 6 * k, 36 * k, 46 * k, 0xf97316).e(x + 20 * k, y + 6 * k, 36 * k, 46 * k, 0xf97316).e(x, y + 6 * k, 40 * k, 52 * k, 0xf97316));
    const d = pen(g);
    d.e(x - 20 * k, y + 6 * k, 32 * k, 44 * k, 0xea580c).e(x + 20 * k, y + 6 * k, 32 * k, 44 * k, 0xea580c);
    d.e(x - 11 * k, y + 6 * k, 28 * k, 49 * k, 0xf97316).e(x + 11 * k, y + 6 * k, 28 * k, 49 * k, 0xf97316);
    d.e(x, y + 6 * k, 22 * k, 51 * k, 0xfb923c).e(x - 4 * k, y - 6 * k, 5 * k, 14 * k, 0xffffff, 0.5);
    sticker(g, GO, (p) => p.l([[x, y - 18 * k], [x + 2 * k, y - 28 * k], [x + 8 * k, y - 32 * k]], 7 * k, 0x65a30d));
  },
  'c-carrot': (g, x, y, k) => {
    sticker(g, GO, (p) => carrotTop(p, x, y - 16 * k, k));
    sticker(g, 0x9a3412, (p) => p.e(x, y - 9 * k, 32 * k, 24 * k, 0xfb923c).p([[x - 16 * k, y - 8 * k], [x + 16 * k, y - 8 * k], [x + 3 * k, y + 40 * k], [x - 3 * k, y + 40 * k]], 0xfb923c));
    const d = pen(g);
    d.l([[x - 13 * k, y - 4 * k], [x - 4 * k, y - 2 * k]], 2.2 * k, 0xc2410c).l([[x + 11 * k, y + 5 * k], [x + 3 * k, y + 7 * k]], 2.2 * k, 0xc2410c).l([[x - 7 * k, y + 16 * k], [x - 1 * k, y + 18 * k]], 2.2 * k, 0xc2410c);
  },
  'c-daikon': (g, x, y, k) => {
    sticker(g, GO, (p) => daikonTop(p, x, y - 14 * k, k));
    sticker(g, 0x64748b, (p) => p.r(x - 14 * k, y - 18 * k, 28 * k, 44 * k, 12 * k, 0xffffff).p([[x - 13 * k, y + 16 * k], [x + 13 * k, y + 16 * k], [x + 3 * k, y + 38 * k], [x - 2 * k, y + 43 * k]], 0xffffff));
    const d = pen(g);
    d.r(x - 14 * k, y - 18 * k, 28 * k, 16 * k, 10 * k, 0xbbf7a0).r(x + 5 * k, y - 4 * k, 6 * k, 26 * k, 3 * k, 0xe2e8f0);
    d.l([[x - 11 * k, y + 6 * k], [x - 5 * k, y + 7 * k]], 1.6 * k, 0xcbd5e1).l([[x - 9 * k, y + 20 * k], [x - 4 * k, y + 21 * k]], 1.6 * k, 0xcbd5e1);
  },
  'c-sweetpotato': (g, x, y, k) => {
    const one = (cx: number, cy: number, ang: number) => {
      sticker(g, 0x701a3c, (p) => {
        p.p(oval(cx, cy, 30 * k, 13 * k, ang), 0xbe3a6b);
        const c = Math.cos(ang) * 35 * k;
        const s = Math.sin(ang) * 35 * k;
        p.l([[cx - c, cy - s], [cx + c, cy + s]], 4 * k, 0xbe3a6b);
      });
      const d = pen(g);
      d.p(oval(cx - 2 * k, cy - 5 * k, 15 * k, 2.6 * k, ang), 0xf0a0bd, 0.8);
      for (const t of [-14, 6, 18]) d.c(cx + Math.cos(ang) * t * k, cy + (Math.sin(ang) * t + 4) * k, 1.5 * k, 0x831843);
    };
    one(x + 2 * k, y - 12 * k, -0.35);
    one(x - 2 * k, y + 14 * k, -0.2);
  },
  'c-cabbage': (g, x, y, k) => {
    sticker(g, 0x3f6212, (p) => p.e(x - 22 * k, y + 8 * k, 38 * k, 44 * k, 0x84cc16).e(x + 22 * k, y + 8 * k, 38 * k, 44 * k, 0x84cc16).e(x, y + 18 * k, 56 * k, 32 * k, 0x84cc16).c(x, y, 27 * k, 0xbef264));
    const d = pen(g);
    d.c(x, y, 27 * k, 0xd9f99d);
    d.p([[x - 26 * k, y - 4 * k], [x - 14 * k, y - 21 * k], [x + 4 * k, y - 12 * k], [x + 8 * k, y + 8 * k], [x - 4 * k, y + 26 * k], [x - 19 * k, y + 19 * k]], 0xbef264);
    const v = 0x84cc16;
    d.l([[x - 2 * k, y + 25 * k], [x - 8 * k, y + 6 * k], [x - 14 * k, y - 14 * k]], 2.6 * k, v);
    d.l([[x - 8 * k, y + 6 * k], [x - 20 * k, y + 2 * k]], 2 * k, v).l([[x - 9 * k, y + 2 * k], [x + 1 * k, y - 7 * k]], 2 * k, v);
    d.l([[x + 8 * k, y + 20 * k], [x + 16 * k, y + 2 * k], [x + 11 * k, y - 16 * k]], 2.2 * k, v).l([[x + 16 * k, y + 2 * k], [x + 23 * k, y - 5 * k]], 1.8 * k, v);
    d.l([[x - 28 * k, y + 22 * k], [x - 35 * k, y + 8 * k]], 2 * k, 0x4d7c0f).l([[x + 28 * k, y + 22 * k], [x + 35 * k, y + 8 * k]], 2 * k, 0x4d7c0f);
  },
};

/** にんじんの葉（細かくギザギザ） */
function carrotTop(p: Pen, x: number, y: number, k: number): void {
  for (const a of [-38, 0, 38]) {
    const r = ((a - 90) * Math.PI) / 180;
    const len = (a ? 26 : 32) * k;
    p.l([[x, y], [x + Math.cos(r) * len, y + Math.sin(r) * len]], 2.6 * k, LEAF3);
    for (const t of [0.45, 0.7, 0.95]) {
      const bx = x + Math.cos(r) * len * t;
      const by = y + Math.sin(r) * len * t;
      leaf(p, bx, by, 10 * k, 5 * k, a - 55, LEAF2);
      leaf(p, bx, by, 10 * k, 5 * k, a + 55, LEAF);
    }
  }
}

/** だいこんの葉（長くて大きい） */
function daikonTop(p: Pen, x: number, y: number, k: number): void {
  for (const [a, l, c] of [[-52, 30, LEAF3], [52, 30, LEAF3], [-24, 34, LEAF2], [24, 34, LEAF2], [0, 36, LEAF]]) leaf(p, x, y, l * k, 13 * k, a, c);
}

/** 1株。big は実がなるころの大きさ */
function plant(g: G, key: string, x: number, big: boolean): void {
  const y = SOIL_Y;
  const d = pen(g);
  const m = big ? 1 : 0.72;
  switch (key) {
    case 'c-tomato':
    case 'c-eggplant': {
      const purple = key === 'c-eggplant';
      const st = purple ? 0x6b4a86 : LEAF3;
      // 支えの棒
      d.l([[x, y], [x, y - 66 * m]], 2.6, 0xb08968);
      sticker(g, GO, (p) => {
        p.l([[x, y], [x + 1, y - 54 * m]], 3, st);
        for (const [h, a, l] of [[14, -70, 20], [18, 68, 20], [32, -58, 21], [36, 58, 21], [50, -40, 19], [52, 40, 19], [54, 0, 16]]) leaf(p, x, y - h * m, l * m, (purple ? 14 : 11) * m, a, h > 40 ? LEAF : LEAF2);
      });
      return;
    }
    case 'c-corn':
      sticker(g, GO, (p) => {
        p.l([[x, y], [x, y - 66 * m]], 5, LEAF3);
        for (const [h, a, l] of [[8, -48, 30], [16, 48, 30], [30, -38, 28], [38, 40, 28], [52, -26, 22], [54, 28, 22]]) leaf(p, x, y - h * m, l * m, 8 * m, a, h % 4 ? LEAF : LEAF2);
      });
      if (big) for (const a of [-28, 0, 28]) leaf(d, x, y - 62, 15, 3.4, a, 0xeab308);
      return;
    case 'c-strawberry':
      sticker(g, GO, (p) => {
        for (const s of [-1, 1]) for (const a of [0, 55, 105]) leaf(p, x + s * 5 * m, y - 20 * m, 19 * m, 15 * m, s * a, a ? LEAF2 : LEAF);
        p.l([[x, y], [x, y - 20 * m]], 3, LEAF3);
      });
      if (!big) for (const s of [-10, 9]) {
        for (let q = 0; q < 5; q++) d.c(x + s + Math.cos(q * 1.257) * 3, y - 12 + Math.sin(q * 1.257) * 3, 2.4, 0xffffff);
        d.c(x + s, y - 12, 2, 0xfacc15);
      }
      return;
    case 'c-carrot':
      if (big) sticker(g, 0x9a3412, (p) => p.e(x, y, 25, 17, 0xfb923c));
      sticker(g, GO, (p) => carrotTop(p, x, y - (big ? 5 : 0), big ? 0.98 : 0.8));
      return;
    case 'c-daikon':
      if (big) {
        sticker(g, 0x64748b, (p) => p.r(x - 12, y - 17, 24, 24, 9, 0xffffff));
        d.r(x - 12, y - 17, 24, 11, 8, 0xbbf7a0);
      }
      sticker(g, GO, (p) => daikonTop(p, x, y - (big ? 14 : 0), big ? 0.98 : 0.85));
      return;
    case 'c-cabbage':
      if (big) return FRUIT[key](g, x, y - 13, 0.56);
      sticker(g, 0x3f6212, (p) => {
        for (const [a, c] of [[-80, 0x84cc16], [80, 0x84cc16], [-42, 0xa3e635], [42, 0xa3e635], [0, 0xbef264]]) leaf(p, x, y, 25, 18, a, c);
      });
      for (const a of [-80, -42, 0, 42, 80]) vein(d, x, y, 17, a, 0x4d7c0f);
      return;
  }
}

/** 地面をはう つる（すいか・かぼちゃ・さつまいも）。マス全体で1つ */
function vines(g: G, key: string, big: boolean): void {
  const potato = key === 'c-sweetpotato';
  const n: number[][] = big
    ? [[10, 72, 9], [27, 61, 10], [47, 56, 10], [68, 59, 10], [89, 70, 9]]
    : [[22, 72, 8], [40, 64, 9], [60, 65, 9], [79, 72, 8]];
  if (potato && big) for (const x of [24, 51, 78]) sticker(g, 0x701a3c, (p) => p.p(oval(x, 77, 11, 7, 0.15), 0xbe3a6b));
  sticker(g, GO, (p) => {
    p.l(n.map(([x, y]) => [x, y + 6]), 3, 0x65a30d);
    for (const [x, y, r] of n) {
      if (potato) p.c(x - r * 0.45, y - 2, r * 0.62, LEAF2).c(x + r * 0.45, y - 2, r * 0.62, LEAF2).p([[x - r, y], [x + r, y], [x, y + r * 1.15]], LEAF2);
      else p.c(x - r * 0.6, y + 1, r * 0.62, LEAF2).c(x + r * 0.6, y + 1, r * 0.62, LEAF2).c(x, y - r * 0.5, r * 0.72, LEAF).c(x, y + 2, r * 0.6, LEAF2);
    }
  });
  const d = pen(g);
  for (const [x, y, r] of n) d.l([[x, y - r * 0.6], [x, y + r * 0.6]], 1.2, LEAF3);
  if (!big && !potato) for (const [x, y] of [[31, 76], [69, 77]]) {
    for (let q = 0; q < 5; q++) d.c(x + Math.cos(q * 1.257 - 1.57) * 3.6, y + Math.sin(q * 1.257 - 1.57) * 3.6, 2.8, 0xfde047);
    d.c(x, y, 2, 0xf59e0b);
  }
}

/** 畑の土（1マス）。うねは横に続くので、となりのマスとつながって見える */
export function drawSoil(g: G, x: number, y: number, size: number): void {
  const u = size / 100;
  g.fillStyle(0x9b6a42).fillRect(x, y, size, size);
  g.fillStyle(0x7f5232).fillRect(x, y + 66 * u, size, 30 * u);
  g.fillStyle(0xb88457).fillRect(x, y + 68 * u, size, 21 * u);
  g.fillStyle(0xc99a6b).fillRect(x, y + 70 * u, size, 5 * u);
  g.fillStyle(0x875a38);
  for (const [a, b] of [[12, 14], [38, 30], [66, 12], [86, 36], [20, 48], [58, 50]]) g.fillEllipse(x + a * u, y + b * u, 7 * u, 3.5 * u);
}

/** なや（ほかの建物と同じ 100×100）。木の壁に青いとたん屋根、中にわら、前にとれた野菜のかご */
function makeBarn(scene: Phaser.Scene): void {
  if (scene.textures.exists('barn')) return;
  bake(scene, 'barn-big', 100, (g) => {
    const d = pen(g);
    d.e(50, 95, 92, 8, 0x000000, 0.12);
    sticker(g, 0x5b2a0a, (p) => p.p([[12, 44], [50, 14], [88, 44], [88, 94], [12, 94]], 0xc98b4e));
    for (const x of [22, 32, 42, 52, 62, 72, 80]) d.l([[x, 46], [x, 92]], 1, 0xa3672f);
    // 屋根
    sticker(g, 0x1e3a5f, (p) => p.p([[50, 5], [97, 41], [92, 49], [50, 18], [8, 49], [3, 41]], 0x4f8fc0));
    d.l([[50, 8], [93, 41]], 1.8, 0x93c5e8).l([[50, 8], [7, 41]], 1.8, 0x93c5e8);
    // 屋根裏の窓
    sticker(g, 0x5b2a0a, (p) => p.c(50, 32, 6, 0xfef3c7));
    d.l([[50, 27], [50, 37]], 1.4, 0x5b2a0a).l([[45, 32], [55, 32]], 1.4, 0x5b2a0a);
    // ひらいた大きな入口と、中のわら
    sticker(g, 0x5b2a0a, (p) => p.r(23, 50, 54, 44, 3, 0x4a2c17));
    for (const [x, y] of [[34, 86], [48, 86], [41, 76]]) {
      d.r(x - 7, y - 5, 14, 10, 3, 0xa16207).r(x - 6, y - 4, 12, 8, 2, 0xfacc15);
      d.l([[x - 3, y - 3], [x - 3, y + 3]], 1, 0xca8a04).l([[x + 3, y - 3], [x + 3, y + 3]], 1, 0xca8a04);
    }
    // くわ
    d.l([[63, 88], [68, 57]], 2, 0xd6a872).l([[68, 57], [60, 60]], 3.4, 0x94a3b8);
    // 野菜のかご
    FRUIT['c-tomato'](g, 73, 80, 0.17);
    FRUIT['c-carrot'](g, 82, 79, 0.22);
    FRUIT['c-tomato'](g, 90, 80, 0.17);
    sticker(g, 0x5b2a0a, (p) => p.p([[66, 82], [97, 82], [94, 96], [69, 96]], 0xe0ac69));
    d.l([[68, 87], [95, 87]], 1.4, 0xa3672f).l([[69, 92], [94, 92]], 1.4, 0xa3672f);
  });
  // 地図には、ほかの建物と同じ 100×100 で置く
  const small = scene.textures.createCanvas('barn', 100, 100)!;
  small.context.drawImage(scene.textures.get('barn-big').getSourceImage() as HTMLCanvasElement, 0, 0, 100, 100);
  small.refresh();
}

/** トラクター（右向き。ほかの車と同じ向き）。大きな後ろのタイヤと、後ろに土をたがやす刃 */
function makeTractor(scene: Phaser.Scene): void {
  bake(scene, 'tractor', 84, (g) => {
    const d = pen(g);
    const c = 0x14b8a6;
    const o = 0x134e4a;
    d.e(52, 80, 88, 6, 0x000000, 0.14);
    // たがやす道具
    sticker(g, 0x374151, (p) => {
      p.l([[24, 52], [10, 56]], 4, 0x94a3b8);
      p.r(5, 54, 15, 10, 4, 0xf59e0b);
      for (const x of [7, 12, 17]) p.l([[x, 65], [x - 1, 73], [x + 2, 76]], 2, 0x94a3b8);
    });
    // えんとつ
    sticker(g, 0x374151, (p) => p.r(73, 21, 4, 20, 2, 0x64748b));
    // 運転席（まど）
    sticker(g, o, (p) => p.p([[27, 13], [57, 13], [62, 44], [25, 44]], 0xcffafe));
    d.p([[31, 16], [40, 16], [33, 42], [28, 42]], 0xffffff, 0.7);
    // ハンドルと座席
    d.l([[55, 41], [50, 32]], 2, 0x475569).l([[46, 33], [54, 30]], 2.6, 0x1f2937).r(33, 29, 5, 14, 2, 0x475569).r(33, 38, 13, 5, 2, 0x475569);
    // 屋根
    sticker(g, o, (p) => p.r(22, 6, 41, 8, 4, 0xfef3c7));
    d.c(59, 10, 2, 0xf59e0b);
    // 車体
    sticker(g, o, (p) => p.p([[24, 43], [60, 43], [62, 38], [86, 40], [91, 46], [91, 61], [34, 63]], c));
    d.p([[64, 40.5], [85, 42], [88, 46], [63, 45]], 0x5eead4);
    for (const x of [69, 74, 79]) d.l([[x, 49], [x, 56]], 2, 0x0f766e);
    sticker(g, o, (p) => p.c(88.5, 50, 3, 0xfef08a));
    // タイヤ
    const wheel = (x: number, y: number, r: number) => {
      for (let q = 0; q < 14; q++) {
        const a = (q / 14) * Math.PI * 2;
        d.l([[x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8], [x + Math.cos(a + 0.12) * r, y + Math.sin(a + 0.12) * r]], r * 0.2, 0x111827);
      }
      d.c(x, y, r * 0.92, 0x1f2937).c(x, y, r * 0.58, 0x92400e).c(x, y, r * 0.52, 0xfbbf24).c(x, y, r * 0.2, 0x92400e);
      for (let q = 0; q < 5; q++) d.c(x + Math.cos(q * 1.257) * r * 0.36, y + Math.sin(q * 1.257) * r * 0.36, r * 0.06, 0x92400e);
    };
    // 後ろのタイヤのどろよけ
    sticker(g, o, (p) => p.c(35, 56, 23.5, 0x0d9488));
    wheel(35, 58, 21);
    wheel(79, 66, 13);
  });
}

export function makeFarmTextures(scene: Phaser.Scene): void {
  makeBarn(scene);
  makeTractor(scene);
  for (const { key } of CROPS) {
    const vine = key === 'c-watermelon' || key === 'c-pumpkin' || key === 'c-sweetpotato';
    bake(scene, `${key}-0`, 100, (g) => {
      // 芽はどれも小さな双葉
      for (const x of [27, 73]) {
        pen(g).e(x, SOIL_Y + 1, 15, 5, 0x7f5232);
        sticker(g, GO, (p) => {
          p.l([[x, SOIL_Y], [x, SOIL_Y - 13]], 3, LEAF2);
          leaf(p, x, SOIL_Y - 12, 15, 9, -58, LEAF);
          leaf(p, x, SOIL_Y - 12, 15, 9, 58, LEAF);
        });
      }
    });
    for (const st of [1, 2]) {
      bake(scene, `${key}-${st}`, 100, (g) => {
        const big = st === 2;
        if (vine) vines(g, key, big);
        else for (const x of [27, 73]) plant(g, key, x, big);
        if (!big) return;
        const f = FRUIT[key];
        if (key === 'c-tomato') for (const x of [27, 73]) for (const [a, b] of [[-11, 28], [11, 35], [-1, 53]]) f(g, x + a, SOIL_Y - b + 8, 0.29);
        if (key === 'c-eggplant') for (const x of [27, 73]) for (const [a, b] of [[-11, 22], [11, 32]]) f(g, x + a, SOIL_Y - b + 6, 0.36);
        if (key === 'c-corn') for (const x of [27, 73]) for (const [a, b] of [[-9, 20], [9, 36]]) f(g, x + a, SOIL_Y - b, 0.4);
        if (key === 'c-strawberry') for (const x of [27, 73]) for (const [a, b] of [[-13, 4], [13, 4], [0, -1]]) f(g, x + a, SOIL_Y - b, 0.32);
        if (key === 'c-watermelon') f(g, 50, 72, 0.68);
        if (key === 'c-pumpkin') f(g, 50, 73, 0.66);
      });
    }
    bake(scene, key, 100, (g) => (key === 'c-carrot' || key === 'c-daikon' ? FRUIT[key](g, 50, 58, 0.86) : FRUIT[key](g, 50, 50, 1)));
  }
}
