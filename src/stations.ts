// パワーアップした駅の絵（2段め：おおきな えき、3段め：ターミナル えき）。すべてコードで描くオリジナルで、文字やマークは入れない。
// 線路の向きごとに、電車の後ろ（駅舎とホーム）と、電車の手前（屋根。`-top`）の2枚に分ける。電車は屋根の下をくぐる。
import Phaser from 'phaser';
import { pen, sticker, type Pen } from './animals';
import { TILE } from './textures';

type G = Phaser.GameObjects.Graphics;

const S = 2; // 座標は 100×100（1マス）で考え、2倍の細かさで描く
/** 塔や大屋根が、マスの上へはみ出す高さ */
export const STATION_RISE = 40;
/** 段ごとの名前（1段めは ふつうの「えき」） */
export const STATION_NAMES: Record<number, string> = { 2: 'おおきな えき', 3: 'ターミナル えき' };
const LINE = 0x334155;
const BRICK = 0xc2573a;
const CREAM = 0xfff3d6;
const GLASS = 0xbfe9ff;
const NAVY = 0x1d4ed8;

function bake(scene: Phaser.Scene, key: string, draw: (g: G) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.translateCanvas(0, STATION_RISE * S);
  draw(g);
  g.generateTexture(`${key}-big`, 100 * S, (100 + STATION_RISE) * S);
  g.destroy();
  // 地図に置くほうは、ちょうど1マスの幅
  const h = Math.round(((100 + STATION_RISE) / 100) * TILE);
  const small = scene.textures.createCanvas(key, TILE, h)!;
  small.context.imageSmoothingQuality = 'high';
  small.context.drawImage(scene.textures.get(`${key}-big`).getSourceImage() as HTMLCanvasElement, 0, 0, TILE, h);
  small.refresh();
}

/** 半円やアーチの点（左はしから、上を通って右はしへ） */
function arch(cx: number, cy: number, rx: number, ry: number, n = 24): number[][] {
  return Array.from({ length: n + 1 }, (_, k) => {
    const a = Math.PI + (k * Math.PI) / n;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
}

function clock(p: Pen, x: number, y: number, r: number): void {
  p.c(x, y, r + 1.8, 0xfacc15).c(x, y, r, 0xffffff);
  p.l([[x, y], [x, y - r * 0.62]], 1.4, LINE).l([[x, y], [x + r * 0.5, y + r * 0.18]], 1.4, LINE);
}

/** アーチ形の窓 */
function win(p: Pen, x: number, y: number, w: number, h: number): void {
  p.p([...arch(x + w / 2, y + w / 2, w / 2, w / 2, 10), [x + w, y + h], [x, y + h]], GLASS);
  p.l([[x + w / 2, y + 1], [x + w / 2, y + h]], 0.8, 0xffffff);
}

function flag(p: Pen, x: number, y: number, c: number): void {
  p.l([[x, y], [x, y - 11]], 1.3, 0x64748b).p([[x + 0.5, y - 11], [x + 9, y - 8], [x + 0.5, y - 5]], c);
}

function lamp(p: Pen, x: number, y: number, h: number): void {
  p.l([[x, y], [x, y - h]], 1.6, LINE).c(x, y - h - 2, 3.4, 0xfde68a).c(x, y - h - 2, 1.8, 0xffffff);
}

/** ホーム（電車の側に黄色い線） */
function platformH(p: Pen): void {
  p.r(0, 72, 100, 25, 0, 0xd6d9df).r(0, 72, 100, 4, 0, 0xfacc15).r(0, 94, 100, 3, 0, 0x9ca3af);
  for (const x of [20, 40, 60, 80]) p.l([[x, 78], [x, 93]], 0.7, 0xbcc1ca);
}
function platformV(p: Pen): void {
  p.r(72, 0, 28, 100, 0, 0xd6d9df).r(72, 0, 4, 100, 0, 0xfacc15).r(97, 0, 3, 100, 0, 0x9ca3af);
  for (const y of [20, 40, 60, 80]) p.l([[78, y], [96, y]], 0.7, 0xbcc1ca);
}

// ───────────────────────── 2段め：おおきな えき

function house2(g: G, x: number, w: number, base: number): void {
  const m = x + w / 2;
  sticker(g, LINE, (p) => {
    p.r(x, base - 32, w, 32, 1, CREAM);
    p.p([[x - 4, base - 31], [x + 5, base - 44], [x + w - 5, base - 44], [x + w + 4, base - 31]], 0xe2553d);
    // まんなかの三角屋根
    p.p([[m - 14, base - 34], [m, base - 56], [m + 14, base - 34]], 0xe2553d);
    p.p([[m - 9, base - 35], [m, base - 49], [m + 9, base - 35], [m + 9, base - 28], [m - 9, base - 28]], CREAM);
  });
  const p = pen(g);
  p.l([[x + 6, base - 38], [x + w - 6, base - 38]], 1, 0xb83a26, 0.5);
  clock(p, m, base - 36, 5.2);
  p.r(x, base - 6, w, 6, 0, 0xd9b98a);
  p.r(m - 6, base - 20, 12, 20, 2, 0x92400e).r(m - 4.6, base - 18, 4, 12, 1, GLASS).r(m + 0.6, base - 18, 4, 12, 1, GLASS);
  for (let k = x + 5; k + 9 < m - 7; k += 13) {
    win(p, k, base - 24, 8, 14);
    win(p, x + w - (k - x) - 8, base - 24, 8, 14);
  }
}

function level2H(g: G): void {
  house2(g, 9, 82, 33);
  platformH(pen(g));
}
/** 手前のホームの屋根は細い柱だけにして、待っている人の顔をかくさない */
function level2HTop(g: G): void {
  const p = pen(g);
  lamp(p, 5, 92, 26);
  lamp(p, 95, 92, 26);
}
function level2V(g: G): void {
  platformV(pen(g));
  house2(g, 3, 32, 34);
}
function level2VTop(g: G): void {
  sticker(g, LINE, (p) => p.p([[69, 5], [73, -7], [98, -7], [99, 5]], 0xe2553d));
  const p = pen(g);
  p.r(69, 3, 30, 3, 0, 0xffffff);
  lamp(p, 95, 94, 24);
}

// ───────────────────────── 3段め：ターミナル えき

function tower(g: G, x: number, w: number, top: number, base: number): void {
  const m = x + w / 2;
  sticker(g, LINE, (p) => {
    p.r(x, top, w, base - top, 1, BRICK);
    p.r(x - 2, top - 2, w + 4, 5, 1, CREAM);
    p.p([[x - 1, top - 2], [m, top - 17], [x + w + 1, top - 2]], 0x2f7d6d);
    p.c(m, top - 18, 1.6, 0xfacc15);
  });
  const p = pen(g);
  p.r(x, top + 21, w, 2.5, 0, CREAM);
  clock(p, m, top + 12, Math.min(7, w / 2 - 3));
}

function hall3(g: G, x: number, w: number, top: number, base: number): void {
  sticker(g, LINE, (p) => {
    p.r(x, top, w, base - top, 1, BRICK);
    p.p([[x - 2, top + 1], [x + 4, top - 9], [x + w - 4, top - 9], [x + w + 2, top + 1]], 0x2f7d6d);
  });
  const p = pen(g);
  p.r(x, top + 1, w, 3, 0, CREAM).r(x, base - 5, w, 5, 0, CREAM);
  for (let k = x + 4; k + 8 <= x + w - 2; k += 11) win(p, k, top + 7, 7.5, base - top - 14);
}

function level3H(g: G): void {
  hall3(g, 2, 96, -4, 33);
  tower(g, 39, 22, -20, 33);
  const p = pen(g);
  flag(p, 12, -13, 0xf43f5e);
  flag(p, 82, -13, NAVY);
  platformH(p);
  // 赤いじゅうたんのような ホームのかざり
  p.r(0, 82, 100, 5, 0, 0xf0b7a4);
}

/** 横向きの大屋根：線路にそって続く、すきとおったガラスの屋根。柱は両はしだけ */
function level3HTop(g: G): void {
  const p = pen(g);
  for (const x of [3, 97]) p.l([[x, 34], [x, 92]], 3.4, LINE).l([[x, 34], [x, 92]], 1.8, 0x5eead4);
  p.p([[0, 16], [100, 16], [100, 34], [0, 34]], GLASS, 0.42);
  p.p([[0, 16], [100, 16], [100, 20], [0, 20]], 0xffffff, 0.45);
  for (let x = 0; x <= 100; x += 12.5) p.l([[x, 16], [x, 34]], 1.1, 0x0f766e, 0.75);
  p.l([[0, 16], [100, 16]], 2.4, 0x0f766e).l([[0, 34], [100, 34]], 3.4, 0x0f766e).l([[0, 33.4], [100, 33.4]], 1.2, 0x5eead4);
  for (let x = 12.5; x < 100; x += 25) p.c(x, 37, 2.2, 0xfde68a);
}

function level3V(g: G): void {
  const p = pen(g);
  platformV(p);
  p.r(84, 0, 5, 100, 0, 0xf0b7a4);
  p.r(0, 0, 24, 100, 0, 0xd6d9df).r(20, 0, 4, 100, 0, 0xfacc15);
  // 両わきの れんがの塔（ホームの人より後ろ）
  sticker(g, LINE, (q) => {
    for (const x of [1, 86]) {
      q.r(x, -2, 13, 58, 1, BRICK);
      q.p([[x - 1, -2], [x + 6.5, -16], [x + 14, -2]], 0x2f7d6d);
    }
  });
  for (const x of [1, 86]) {
    p.r(x, 0, 13, 3, 0, CREAM).r(x, 51, 13, 5, 0, CREAM);
    win(p, x + 3, 8, 7, 14);
    win(p, x + 3, 29, 7, 16);
  }
  flag(p, 7.5, -16, 0xf43f5e);
  flag(p, 90, -16, NAVY);
}

/** 縦向きの大屋根：線路をまたぐ、ガラスの大きなアーチ。電車はアーチの下をくぐる */
function level3VTop(g: G): void {
  const p = pen(g);
  p.p([...arch(50, 22, 37, 50), [87, 22], [13, 22]], GLASS, 0.5);
  // ガラスの わく
  for (const a of [30, 60, 90, 120, 150]) {
    const r = (a * Math.PI) / 180;
    p.l([[50 + Math.cos(r) * 15, 22 - Math.sin(r) * 20], [50 + Math.cos(r) * 36, 22 - Math.sin(r) * 49]], 1.1, 0x0f766e, 0.8);
  }
  p.l(arch(50, 22, 26, 35), 1.1, 0x0f766e, 0.8);
  p.l(arch(50, 22, 37, 50), 5, LINE).l(arch(50, 22, 37, 50), 3, 0x5eead4);
  p.l([[13, 22], [87, 22]], 4, LINE).l([[13, 22], [87, 22]], 2.2, 0x5eead4);
  p.c(50, 8, 11.5, LINE);
  clock(p, 50, 8, 8.4);
}

export function makeStationTextures(scene: Phaser.Scene): void {
  bake(scene, 'station-h-2', level2H);
  bake(scene, 'station-h-2-top', level2HTop);
  bake(scene, 'station-v-2', level2V);
  bake(scene, 'station-v-2-top', level2VTop);
  bake(scene, 'station-h-3', level3H);
  bake(scene, 'station-h-3-top', level3HTop);
  bake(scene, 'station-v-3', level3V);
  bake(scene, 'station-v-3-top', level3VTop);
}
