// 動物園の動物と入口。絵はすべてコードで描くオリジナル（実在の動物園のマークやキャラクターはまねない）。
// 車のなかまと同じく、一覧 → 絵 → 保護者が1匹ずつ確かめて（checked）から出す。
import Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

export interface Animal {
  key: string; // 絵のキー
  name: string; // 子どもに読む名前
  label: string; // 画面に出す正しい名前
  look: string; // 見分けるための目印（保護者の確認用）
  checked: boolean; // 保護者が「分かる」と確認したか
}

export const ANIMALS: Animal[] = [
  { key: 'a-elephant', name: 'ぞう', label: 'ゾウ', look: '灰色、長い鼻と大きな耳、白いきば', checked: true },
  { key: 'a-giraffe', name: 'きりん', label: 'キリン', look: '黄色に茶色のもよう、長い首、頭に2本のつの', checked: true },
  { key: 'a-lion', name: 'らいおん', label: 'ライオン', look: '茶色の大きなたてがみ、しっぽの先がふさふさ', checked: true },
  { key: 'a-panda', name: 'ぱんだ', label: 'ジャイアントパンダ', look: '白い体に黒い耳・目のまわり・手足。すわって ささを持つ', checked: true },
  { key: 'a-zebra', name: 'しまうま', label: 'シマウマ', look: '白と黒のしま、黒いたてがみ', checked: true },
  { key: 'a-hippo', name: 'かば', label: 'カバ', look: '紫がかった灰色、大きな頭と鼻の穴、短い足', checked: true },
  { key: 'a-gorilla', name: 'ごりら', label: 'ゴリラ', look: '黒くて大きな体、太い腕、灰色の顔', checked: true },
  { key: 'a-penguin', name: 'ぺんぎん', label: 'ペンギン', look: '黒い背中に白いおなか、黄色のくちばしと足、小さな池', checked: true },
  { key: 'a-polarbear', name: 'ほっきょくぐま', label: 'ホッキョクグマ', look: '白いくま、水色の氷の上', checked: true },
  { key: 'a-koala', name: 'こあら', label: 'コアラ', look: '灰色、大きな丸い耳と黒い鼻、木につかまる', checked: true },
  { key: 'a-monkey', name: 'おさる', label: 'ニホンザル', look: '茶色の毛に赤い顔、岩の上にすわる', checked: true },
  { key: 'a-flamingo', name: 'ふらみんご', label: 'フラミンゴ', look: 'ピンク、長い首と片足で立つ、黒い先のくちばし', checked: true },
  { key: 'a-crocodile', name: 'わに', label: 'ワニ', look: '緑の長い体、ぎざぎざの歯、水べにいる', checked: true },
];

// 絵の大きさ（座標は 100×84 で考え、S 倍の細かさで描く）
const W = 100;
const H = 84;
const S = 2;
const PINK = 0xf9a8b4;

/** いま、目をつぶった絵を描いているか */
let asleep = false;
/** 夜に見せる、目をつぶった絵のキー */
export const sleepKey = (key: string) => `${key}-sleep`;

/** 起きている絵と、目をつぶった絵の2枚を作る */
function bake(scene: Phaser.Scene, key: string, draw: (g: G) => void): void {
  for (const night of [false, true]) {
    const k = night ? sleepKey(key) : key;
    if (scene.textures.exists(k)) continue;
    asleep = night;
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    draw(g);
    g.generateTexture(k, W * S, H * S);
    g.destroy();
  }
  asleep = false;
}

export type Pts = number[][];

/**
 * 形を描くペン。mode 'out' は、同じ形を少し大きく縁取りの色で塗る（シールのような外まわりの線になる）。
 * 'fill' は、ふつうに色で塗る。
 */
export class Pen {
  constructor(
    private g: G,
    private mode: 'out' | 'fill',
    private o = 0,
    private ow = 2,
  ) {}
  private get d(): number {
    return this.mode === 'out' ? this.ow : 0;
  }
  private col(c: number, a: number): void {
    if (this.mode === 'out') this.g.fillStyle(this.o, 1);
    else this.g.fillStyle(c, a);
  }
  /** だ円 */
  e(x: number, y: number, w: number, h: number, c: number, a = 1): this {
    this.col(c, a);
    this.g.fillEllipse(x * S, y * S, (w + this.d * 2) * S, (h + this.d * 2) * S);
    return this;
  }
  /** 円 */
  c(x: number, y: number, r: number, c: number, a = 1): this {
    this.col(c, a);
    this.g.fillCircle(x * S, y * S, (r + this.d) * S);
    return this;
  }
  /** 角の丸い四角 */
  r(x: number, y: number, w: number, h: number, rad: number, c: number, a = 1): this {
    const d = this.d;
    const ww = w + d * 2;
    const hh = h + d * 2;
    this.col(c, a);
    this.g.fillRoundedRect((x - d) * S, (y - d) * S, ww * S, hh * S, Math.min(rad + d, ww / 2, hh / 2) * S);
    return this;
  }
  /** 多角形 */
  p(pts: Pts, c: number, a = 1): this {
    const sp = pts.map(([x, y]) => ({ x: x * S, y: y * S }));
    this.col(c, a);
    this.g.fillPoints(sp, true);
    if (this.mode === 'out') {
      this.g.lineStyle(this.ow * 2 * S, this.o).strokePoints(sp, true);
      for (const q of sp) this.g.fillCircle(q.x, q.y, this.ow * S);
    }
    return this;
  }
  /** 太い線（はしと曲がり角は丸い） */
  l(pts: Pts, w: number, c: number, a = 1): this {
    const ww = w + this.d * 2;
    const color = this.mode === 'out' ? this.o : c;
    const sp = pts.map(([x, y]) => ({ x: x * S, y: y * S }));
    this.g.lineStyle(ww * S, color, this.mode === 'out' ? 1 : a).strokePoints(sp, false);
    this.g.fillStyle(color, this.mode === 'out' ? 1 : a);
    for (const q of sp) this.g.fillCircle(q.x, q.y, (ww / 2) * S);
    return this;
  }
}

/** ひとまとまりの形を、外まわりに縁取りをつけて描く */
export function sticker(g: G, outline: number, draw: (p: Pen) => void): void {
  draw(new Pen(g, 'out', outline));
  draw(new Pen(g, 'fill'));
}
export const pen = (g: G) => new Pen(g, 'fill');

/** かたむいた だ円を多角形にする */
export function oval(cx: number, cy: number, rx: number, ry: number, ang: number): Pts {
  const pts: Pts = [];
  for (let i = 0; i < 24; i++) {
    const t = (i / 24) * Math.PI * 2;
    const x = rx * Math.cos(t);
    const y = ry * Math.sin(t);
    pts.push([cx + x * Math.cos(ang) - y * Math.sin(ang), cy + x * Math.sin(ang) + y * Math.cos(ang)]);
  }
  return pts;
}

/** つぶった目（下にふくらんだ線） */
function lid(d: Pen, x: number, y: number, r: number, c = 0x111827): void {
  const pts: Pts = [];
  for (let i = 0; i <= 8; i++) {
    const a = Math.PI * (0.08 + 0.84 * (i / 8));
    pts.push([x + Math.cos(a) * r * 1.45, y - r * 0.3 + Math.sin(a) * r * 1.05]);
  }
  d.l(pts, 1.5, c);
}

/** 黒い目に、白い光。寝ているときは、つぶった目 */
function eye(d: Pen, x: number, y: number, r = 2.6): void {
  if (asleep) return lid(d, x, y, r);
  d.c(x, y, r, 0x111827).c(x + r * 0.35, y - r * 0.35, r * 0.38, 0xffffff);
}
const cheek = (d: Pen, x: number, y: number, r = 3) => d.c(x, y, r, PINK, 0.6);
const shadow = (d: Pen, x: number, w: number) => d.e(x, 80.5, w, 6, 0x000000, 0.12);

/** 動物園の入口（ほかの建物と同じ 100×100）。木の柱に葉っぱのアーチ、看板は足あと（文字やマークは入れない） */
function makeZooGate(scene: Phaser.Scene): void {
  if (scene.textures.exists('zoo')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xe8d5a3).fillRect(30, 62, 40, 38);
  // ひらいた門の扉
  g.lineStyle(3, 0x78350f);
  for (const x of [30, 35, 40]) g.lineBetween(x, 58, x - 4, 92);
  for (const x of [60, 65, 70]) g.lineBetween(x, 58, x + 4, 92);
  g.lineBetween(24, 62, 42, 62).lineBetween(58, 62, 76, 62);
  // 柱
  for (const x of [8, 74]) {
    g.fillStyle(0x5b2a0a).fillRoundedRect(x - 1, 33, 20, 65, 5);
    g.fillStyle(0xa16207).fillRoundedRect(x + 1, 35, 16, 61, 4);
    g.fillStyle(0xca8a04).fillRect(x + 4, 38, 3, 55);
  }
  // 葉っぱのアーチ
  g.lineStyle(13, 0x14532d);
  g.beginPath().arc(50, 44, 33, Math.PI, 0).strokePath();
  g.lineStyle(9, 0x22c55e);
  g.beginPath().arc(50, 44, 33, Math.PI, 0).strokePath();
  g.fillStyle(0x16a34a);
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI + (k / 8) * Math.PI;
    g.fillCircle(50 + 33 * Math.cos(a), 44 + 33 * Math.sin(a), 5);
  }
  for (const x of [17, 83]) g.fillStyle(0x14532d).fillCircle(x, 34, 10).fillStyle(0x22c55e).fillCircle(x, 33, 8);
  // 足あとの看板
  g.fillStyle(0x7c2d12).fillCircle(50, 15, 15);
  g.fillStyle(0xfffbeb).fillCircle(50, 15, 12.5);
  g.fillStyle(0x92400e).fillEllipse(50, 19, 10, 8);
  for (const [x, y] of [[43.5, 12], [47.5, 8.5], [52.5, 8.5], [56.5, 12]]) g.fillCircle(x, y, 2.6);
  g.generateTexture('zoo', 100, 100);
  g.destroy();
}

export function makeAnimalTextures(scene: Phaser.Scene): void {
  makeZooGate(scene);
  // ゾウ
  bake(scene, 'a-elephant', (g) => {
    const d = pen(g);
    const c = 0x9ca3af;
    const dk = 0x8792a2;
    const o = 0x4b5563;
    shadow(d, 50, 72);
    sticker(g, o, (p) => {
      p.l([[18, 44], [12, 56]], 3, c).c(12, 58, 2.6, dk);
      p.r(32, 56, 11, 23, 5, dk).r(62, 56, 11, 23, 5, dk);
    });
    sticker(g, o, (p) => {
      p.r(22, 56, 12, 23, 5, c).r(52, 56, 12, 23, 5, c);
      p.e(44, 46, 60, 40, c).c(76, 34, 18, c);
      p.l([[84, 40], [89, 52], [89, 63], [85, 71]], 9, c);
    });
    d.e(38, 34, 32, 10, 0xb8c0cc);
    for (const x of [22, 52]) d.c(x + 3.5, 77.5, 1.8, 0xe5e7eb).c(x + 8.5, 77.5, 1.8, 0xe5e7eb);
    sticker(g, o, (p) => p.e(65, 36, 22, 30, dk));
    d.e(66, 37, 13, 20, 0xf2c4cf);
    sticker(g, o, (p) => p.p([[83, 46], [92, 50], [84, 52]], 0xfffbeb));
    eye(d, 82, 28, 2.8);
    cheek(d, 85, 37, 3.5);
  });

  // キリン
  bake(scene, 'a-giraffe', (g) => {
    const d = pen(g);
    const c = 0xfacc15;
    const dk = 0xeab308;
    const sp = 0xc2741a;
    const o = 0x92400e;
    shadow(d, 44, 56);
    sticker(g, o, (p) => {
      p.l([[18, 46], [13, 60]], 2.5, c).c(13, 62, 3, sp);
      p.r(30, 54, 6, 25, 3, dk).r(56, 54, 6, 25, 3, dk);
    });
    sticker(g, o, (p) => {
      p.r(22, 54, 6, 25, 3, c).r(48, 54, 6, 25, 3, c);
      p.e(40, 48, 46, 26, c);
      p.p([[48, 44], [60, 48], [82, 16], [72, 10]], c);
      p.l([[77, 8], [76, 2]], 2.5, c).l([[83, 8], [83, 2]], 2.5, c);
      p.e(73, 9, 9, 4.5, c).e(82, 13, 24, 13, c);
    });
    d.c(76, 1.5, 2.6, sp).c(83, 1.5, 2.6, sp);
    for (const x of [22, 30, 48, 56]) d.r(x, 75, 6, 4, 1.5, 0x78350f);
    for (const [x, y, w, h] of [[27, 42, 7, 6], [37, 48, 8, 7], [47, 40, 6, 5], [32, 54, 6, 4], [46, 54, 6, 4], [57, 36, 5, 5], [63, 27, 5, 5], [69, 19, 4, 4], [22, 47, 4, 4]])
      d.r(x, y, w, h, 2, sp);
    d.l([[51, 42], [73, 12]], 2.4, sp);
    d.e(91, 15, 9, 8, 0xfde68a).c(93, 13.5, 0.9, o);
    eye(d, 84, 11, 2.2);
    cheek(d, 85, 16, 2.4);
  });

  // ライオン
  bake(scene, 'a-lion', (g) => {
    const d = pen(g);
    const c = 0xf2b54a;
    const dk = 0xe0a23a;
    const m = 0xb45309;
    const o = 0x7c2d12;
    shadow(d, 46, 62);
    sticker(g, o, (p) => {
      p.l([[20, 50], [10, 44], [7, 37]], 3, c).c(7, 34, 5, m);
      p.r(30, 58, 9, 21, 4, dk).r(58, 58, 9, 21, 4, dk);
    });
    sticker(g, o, (p) => {
      p.r(22, 58, 9, 21, 4, c).r(50, 58, 9, 21, 4, c);
      p.e(42, 52, 52, 28, c);
    });
    d.e(38, 44, 30, 8, 0xf6c76c);
    for (const x of [22, 50]) d.e(x + 4.5, 78, 10, 3.5, 0xfde68a);
    sticker(g, o, (p) => {
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        p.c(72 + 18 * Math.cos(a), 36 + 18 * Math.sin(a), 8, m);
      }
      p.c(72, 36, 19, m);
    });
    d.c(72, 36, 17, 0xa1460b);
    sticker(g, o, (p) => p.c(62, 23, 5, c).c(82, 23, 5, c).c(72, 38, 14, c));
    d.c(62, 23, 2.4, PINK).c(82, 23, 2.4, PINK);
    d.c(69, 44, 4.5, 0xfff1d6).c(75, 44, 4.5, 0xfff1d6);
    d.p([[69, 40], [75, 40], [72, 43.5]], 0x7c2d12);
    eye(d, 66.5, 35, 2.4);
    eye(d, 77.5, 35, 2.4);
    cheek(d, 62.5, 42, 2.6);
    cheek(d, 81.5, 42, 2.6);
  });

  // ジャイアントパンダ（すわって、ささを持つ）
  bake(scene, 'a-panda', (g) => {
    const d = pen(g);
    const k = 0x1f2937;
    const w = 0xffffff;
    const o = 0x374151;
    shadow(d, 50, 70);
    sticker(g, 0x3f6212, (p) => {
      p.l([[75, 79], [84, 26]], 5, 0x65a30d);
      p.p([[83, 31], [93, 24], [88, 35]], 0x84cc16).p([[82, 40], [92, 43], [84, 45]], 0x84cc16);
    });
    d.l([[78.4, 62], [82.4, 62.8]], 1.2, 0x3f6212).l([[80.8, 48], [84.8, 48.8]], 1.2, 0x3f6212);
    sticker(g, o, (p) => {
      p.e(32, 70, 24, 18, k).e(68, 70, 24, 18, k);
      p.e(50, 56, 52, 42, w);
    });
    d.e(30, 72, 10, 8, 0x4b5563).e(70, 72, 10, 8, 0x4b5563);
    d.e(50, 66, 30, 12, 0xf1f5f9);
    sticker(g, o, (p) => p.e(27, 52, 16, 30, k).e(75, 50, 16, 28, k));
    sticker(g, o, (p) => {
      p.c(33, 14, 8, k).c(67, 14, 8, k);
      p.e(50, 32, 48, 40, w);
    });
    d.c(33, 14, 3.8, 0x4b5563).c(67, 14, 3.8, 0x4b5563);
    d.p(oval(40.5, 31, 6, 8.5, 0.55), k).p(oval(59.5, 31, 6, 8.5, -0.55), k);
    if (asleep) for (const x of [41, 59]) lid(d, x, 31, 2.5, w);
    else for (const x of [41.5, 58.5]) d.c(x, 30, 1.7, w).c(x - 1.2, 32, 0.7, w);
    d.e(50, 39, 7, 4.5, k);
    d.l([[50, 41], [50, 43]], 1.1, k).l([[47, 44], [50, 43], [53, 44]], 1.1, k);
    cheek(d, 35, 40, 3.2);
    cheek(d, 65, 40, 3.2);
  });

  // シマウマ
  bake(scene, 'a-zebra', (g) => {
    const d = pen(g);
    const wh = 0xffffff;
    const gr = 0xe5e7eb;
    const k = 0x1f2937;
    const o = 0x374151;
    const neck: Pts = [[52, 40], [64, 48], [82, 20], [70, 13]];
    const head: Pts = [[68, 18], [76, 10], [97, 30], [95, 40], [84, 39]];
    shadow(d, 42, 56);
    sticker(g, o, (p) => {
      p.l([[16, 42], [11, 57]], 2.5, gr).c(11, 59, 3, k);
      p.r(30, 52, 7, 26, 3, gr).r(56, 52, 7, 26, 3, gr);
    });
    sticker(g, o, (p) => {
      p.r(22, 52, 7, 26, 3, wh).r(48, 52, 7, 26, 3, wh);
      p.e(40, 46, 50, 28, wh).p(neck, wh).p([[72, 13], [76, 3], [79, 14]], wh).p(head, wh);
    });
    for (const x of [22, 30, 48, 56]) d.r(x, 60, 7, 3, 1, k).r(x, 67, 7, 3, 1, k).r(x, 75, 7, 3.5, 1, k);
    for (const x of [22, 30, 38, 46, 54]) {
      const half = 14 * Math.sqrt(Math.max(0, 1 - ((x + 2 - 40) / 25) ** 2)) * 0.8;
      d.r(x, 46 - half, 4, half * 2, 2, k);
    }
    for (const t of [0.25, 0.5, 0.75]) {
      const cx = 58 + 18 * t;
      const cy = 44 - 30 * t;
      d.l([[cx - 5, cy - 3], [cx + 5, cy + 3]], 3.2, k);
    }
    d.l([[80, 25], [85, 32]], 2.6, k).l([[86, 25], [90, 31]], 2.4, k);
    d.p([[66, 14], [72, 8], [74, 12], [56, 38], [52, 36]], k);
    d.p([[74.5, 11.5], [76.2, 6], [77.5, 12]], PINK);
    d.e(93, 36, 9, 8, 0x4b5563).c(94, 34, 1, k);
    eye(d, 80, 20, 2.3);
  });

  // カバ
  bake(scene, 'a-hippo', (g) => {
    const d = pen(g);
    const c = 0x9d8ab3;
    const dk = 0x8b78a3;
    const lt = 0xc4b5d6;
    const o = 0x4c3d63;
    shadow(d, 48, 72);
    sticker(g, o, (p) => {
      p.l([[13, 50], [8, 57]], 2.5, c);
      p.r(30, 64, 12, 15, 5, dk).r(60, 64, 12, 15, 5, dk);
    });
    sticker(g, o, (p) => {
      p.r(20, 64, 12, 15, 5, c).r(50, 64, 12, 15, 5, c);
      p.e(44, 54, 66, 38, c);
      p.c(68, 26, 5, c).c(80, 24, 5, c);
      p.r(62, 28, 30, 32, 13, c).e(85, 49, 28, 24, lt);
    });
    d.c(68, 26, 2.5, PINK).c(80, 24, 2.5, PINK);
    d.e(38, 42, 36, 10, 0xb3a3c6);
    for (const x of [20, 50]) d.c(x + 3, 78, 1.6, lt).c(x + 6, 78.5, 1.6, lt).c(x + 9, 78, 1.6, lt);
    d.e(85.5, 42, 3.5, 5, o).e(92.5, 42, 3.5, 5, o);
    d.l([[75, 55], [86, 57.5], [97, 54.5]], 1.5, o);
    d.r(79, 57.6, 3, 3.6, 1, 0xffffff).r(89, 57.3, 3, 3.6, 1, 0xffffff);
    eye(d, 76, 34, 2.6);
    cheek(d, 75, 46, 3.4);
  });

  // ゴリラ（すわって前を向く）
  bake(scene, 'a-gorilla', (g) => {
    const d = pen(g);
    const c = 0x374151;
    const face = 0x6b7280;
    const o = 0x111827;
    shadow(d, 50, 74);
    sticker(g, o, (p) => {
      p.e(34, 74, 22, 10, c).e(66, 74, 22, 10, c);
      p.e(50, 56, 50, 44, c);
    });
    d.e(50, 58, 28, 26, 0x4b5563).e(50, 52, 20, 8, 0x566173);
    sticker(g, o, (p) => p.r(16, 38, 17, 41, 8, c).r(67, 38, 17, 41, 8, c));
    d.e(24.5, 77, 13, 5, face).e(75.5, 77, 13, 5, face);
    sticker(g, o, (p) => {
      p.c(32, 28, 5, c).c(68, 28, 5, c);
      p.e(50, 14, 22, 14, c).c(50, 27, 18, c);
    });
    d.c(32, 28, 2.4, face).c(68, 28, 2.4, face);
    d.e(50, 30, 27, 22, face);
    d.r(37, 19, 26, 6, 3, c);
    d.e(50, 35, 16, 10, 0x9ca3af);
    eye(d, 44, 26, 2.6);
    eye(d, 56, 26, 2.6);
    d.c(47.5, 33.5, 1.4, o).c(52.5, 33.5, 1.4, o);
    d.l([[46, 38], [50, 39], [54, 38]], 1.2, o);
  });

  // ペンギン（小さな池つき）
  bake(scene, 'a-penguin', (g) => {
    const d = pen(g);
    const k = 0x1f2937;
    const w = 0xffffff;
    const y = 0xf59e0b;
    const o = 0x111827;
    sticker(g, 0x2b7bb9, (p) => p.e(22, 77, 40, 11, 0x5bb4e5));
    d.e(17, 75.5, 16, 3, 0x8fd0f2).e(30, 78.5, 10, 2, 0x8fd0f2);
    shadow(d, 62, 36);
    sticker(g, 0xb45309, (p) => p.e(54, 79, 13, 6, y).e(70, 79, 13, 6, y));
    sticker(g, o, (p) => {
      p.p(oval(44, 50, 5, 15, 0.35), k).p(oval(80, 50, 5, 15, -0.35), k);
      p.e(62, 46, 36, 62, k);
    });
    d.e(62, 55, 25, 42, w);
    d.c(56, 25, 7, w).c(68, 25, 7, w).e(62, 31, 22, 12, w);
    eye(d, 57, 25, 2.6);
    eye(d, 67, 25, 2.6);
    sticker(g, 0xb45309, (p) => p.p([[58, 31], [66, 31], [62, 37]], y));
    cheek(d, 53, 32, 2.6);
    cheek(d, 71, 32, 2.6);
  });

  // ホッキョクグマ（氷の上）
  bake(scene, 'a-polarbear', (g) => {
    const d = pen(g);
    const w = 0xf8fafc;
    const sh = 0xe2e8f0;
    const o = 0x64748b;
    sticker(g, 0x60a5fa, (p) => p.r(4, 68, 92, 14, 5, 0xbfe9ff));
    d.r(10, 70.5, 40, 2.5, 1, 0xeff9ff).r(58, 75, 26, 2, 1, 0xeff9ff);
    sticker(g, o, (p) => {
      p.c(15, 42, 4, w);
      p.r(30, 52, 12, 17, 5, sh).r(62, 52, 12, 17, 5, sh);
    });
    sticker(g, o, (p) => {
      p.r(18, 52, 12, 17, 5, w).r(50, 52, 12, 17, 5, w);
      p.e(44, 46, 58, 32, w);
      p.c(70, 24, 5, w).c(76, 36, 14, w).e(88, 40, 18, 12, w);
    });
    d.e(44, 56, 44, 9, 0xeef2f7);
    d.c(70, 24, 2.4, 0xcbd5e1);
    d.c(96, 38, 3, 0x111827).c(96.8, 37.2, 0.9, 0xffffff);
    d.l([[90, 44], [94, 45]], 1, o);
    eye(d, 79, 32, 2.3);
    cheek(d, 80, 41, 3);
  });

  // コアラ（木につかまる）
  bake(scene, 'a-koala', (g) => {
    const d = pen(g);
    const c = 0x9ca3af;
    const lt = 0xe5e7eb;
    const o = 0x4b5563;
    sticker(g, 0x5b2a0a, (p) => {
      p.r(62, -4, 16, 92, 3, 0x92400e);
      p.l([[76, 14], [90, 6]], 4, 0x92400e);
    });
    d.l([[66, 30], [66, 40]], 1.4, 0x78350f).l([[73, 52], [73, 63]], 1.4, 0x78350f).l([[67, 72], [67, 80]], 1.4, 0x78350f);
    sticker(g, 0x14532d, (p) => p.e(89, 6, 11, 6, 0x22c55e).e(83, 3, 9, 5, 0x16a34a).e(91, 13, 10, 5, 0x16a34a));
    sticker(g, o, (p) => {
      p.e(50, 54, 30, 36, c);
      p.e(66, 44, 14, 9, c).e(66, 64, 14, 9, c);
    });
    d.e(48, 57, 16, 22, lt);
    sticker(g, o, (p) => {
      p.c(30, 16, 10, c).c(62, 16, 10, c);
      p.e(46, 28, 36, 32, c);
    });
    d.c(30, 16, 5.5, lt).c(62, 16, 5.5, lt);
    d.e(46, 32, 10, 13, 0x1f2937).e(44.5, 28.5, 2.5, 3.5, 0x6b7280);
    eye(d, 36, 26, 2.4);
    eye(d, 56, 26, 2.4);
    cheek(d, 34, 33, 3);
    cheek(d, 58, 33, 3);
  });

  // ニホンザル（岩の上）
  bake(scene, 'a-monkey', (g) => {
    const d = pen(g);
    const c = 0xa16207;
    const face = 0xf87171;
    const o = 0x451a03;
    sticker(g, 0x4b5563, (p) => p.p([[6, 86], [22, 60], [78, 58], [94, 86]], 0x9ca3af));
    d.p([[24, 61], [76, 59], [70, 64], [30, 66]], 0xb8bec7);
    d.l([[40, 70], [46, 76]], 1.4, 0x6b7280).l([[66, 72], [62, 79]], 1.4, 0x6b7280);
    sticker(g, o, (p) => {
      p.l([[36, 56], [26, 54], [21, 47], [23, 41], [28, 40]], 3.5, c);
      p.e(42, 60, 16, 8, c).e(58, 60, 16, 8, c);
      p.e(50, 46, 30, 32, c);
    });
    d.e(50, 49, 17, 20, 0xd4a373);
    sticker(g, o, (p) => p.c(35, 22, 5, c).c(65, 22, 5, c).c(50, 22, 15, c));
    d.c(35, 22, 2.6, face).c(65, 22, 2.6, face);
    d.e(50, 25, 21, 18, face);
    eye(d, 45, 22, 2.3);
    eye(d, 55, 22, 2.3);
    d.c(48.5, 28, 0.9, 0x7f1d1d).c(51.5, 28, 0.9, 0x7f1d1d);
    d.l([[47, 31], [50, 32], [53, 31]], 1, 0x7f1d1d);
  });

  // フラミンゴ（片足で立つ）
  bake(scene, 'a-flamingo', (g) => {
    const d = pen(g);
    const c = 0xf472b6;
    const dk = 0xdb2777;
    const o = 0x9d174d;
    sticker(g, 0x2b7bb9, (p) => p.e(44, 79, 52, 8, 0x5bb4e5));
    d.e(44, 78, 22, 2.4, 0x8fd0f2);
    sticker(g, o, (p) => {
      p.l([[44, 46], [44, 78]], 2.4, dk);
      p.l([[47, 46], [57, 55], [47, 60]], 2.4, dk);
    });
    sticker(g, o, (p) => {
      p.p([[26, 35], [18, 33], [21, 40]], c);
      p.e(42, 38, 40, 22, c);
      p.l([[56, 33], [66, 22], [62, 12], [67, 5]], 6, c);
      p.c(70, 7, 6, c);
    });
    d.e(35, 37, 22, 13, 0xec4899).e(44, 31, 18, 5, 0xf9a8d4);
    sticker(g, o, (p) => p.p([[74, 3], [83, 5], [86, 12], [82, 15], [78, 9], [74, 10]], 0xfce7f3));
    d.p([[83.6, 9.5], [86, 12], [82, 15], [80.6, 12]], 0x1f2937);
    eye(d, 69.5, 5, 1.9);
  });

  // ワニ（水べで口をあける）
  bake(scene, 'a-crocodile', (g) => {
    const d = pen(g);
    const c = 0x65a30d;
    const dk = 0x4d7c0f;
    const o = 0x1a2e05;
    sticker(g, 0x2b7bb9, (p) => p.r(0, 67, 100, 18, 6, 0x5bb4e5));
    d.r(8, 71, 24, 2.5, 1, 0x8fd0f2).r(60, 76, 20, 2.5, 1, 0x8fd0f2);
    sticker(g, o, (p) => p.r(36, 58, 9, 11, 3, dk).r(64, 58, 9, 11, 3, dk));
    sticker(g, o, (p) => {
      p.p([[2, 58], [30, 48], [30, 62]], c);
      p.r(28, 58, 9, 12, 3, c).r(56, 58, 9, 12, 3, c);
      p.e(46, 56, 44, 16, c);
      p.p([[62, 49], [95, 42], [95, 48], [64, 57]], c);
      p.p([[62, 58], [93, 55], [93, 61], [62, 64]], c);
      p.c(66, 46, 6, c);
    });
    d.e(46, 60, 34, 6, 0xa3c95a);
    d.p([[64, 57], [95, 48], [93, 55], [62, 58]], 0xf9a8d4);
    for (const x of [70, 77, 84]) {
      const y = 57 - ((x - 64) / 31) * 9;
      d.p([[x, y], [x + 4, y - 1], [x + 2, y + 3]], 0xffffff);
    }
    for (const x of [72, 79, 86]) {
      const y = 58 - ((x - 62) / 31) * 3;
      d.p([[x, y], [x + 4, y], [x + 2, y - 3]], 0xffffff);
    }
    for (const x of [32, 38, 44, 50, 56]) d.p([[x, 50], [x + 5, 50], [x + 2.5, 45.5]], dk);
    d.c(92, 43.3, 1, o);
    if (asleep) lid(d, 66, 45, 2.8, o);
    else d.c(66, 45, 3.6, 0xfde047).e(66, 45, 1.6, 5, 0x111827).c(66.8, 43.6, 0.7, 0xffffff);
  });
}
