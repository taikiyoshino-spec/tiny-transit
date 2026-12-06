// 絵はすべてコードで描くオリジナル。実在の車両・会社の色やロゴはまねない。
import Phaser from 'phaser';

export const TILE = 105;

export const COLOR = {
  grass: 0x9bd770,
  grassAlt: 0x93d066,
  water: 0x5bb4e5,
  wave: 0x8fd0f2,
  road: 0x8a8f98,
  roadLine: 0xffffff,
  tie: 0x9a6b3f,
  rail: 0x5b6470,
  bridge: 0xd6b07a,
  bridgeEdge: 0xa27a4a,
};

type G = Phaser.GameObjects.Graphics;

function bake(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

function wheels(g: G, xs: number[], y: number, r = 9): void {
  for (const x of xs) {
    g.fillStyle(0x1f2937).fillCircle(x, y, r);
    g.fillStyle(0xd1d5db).fillCircle(x, y, r * 0.42);
  }
}

export function makeTextures(scene: Phaser.Scene): void {
  // ── 乗り物（横から見た絵。右向きに描き、左へ進むときは反転する）
  bake(scene, 'car', 96, 64, (g) => {
    g.fillStyle(0xef4444).fillRoundedRect(6, 28, 84, 22, 8);
    g.fillStyle(0xef4444).fillRoundedRect(24, 12, 46, 22, { tl: 10, tr: 10, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(29, 16, 17, 13, 4).fillRoundedRect(50, 16, 16, 13, 4);
    g.fillStyle(0xfde047).fillCircle(87, 36, 4);
    wheels(g, [26, 70], 51);
  });

  bake(scene, 'bus', 96, 64, (g) => {
    g.fillStyle(0x14b8a6).fillRoundedRect(4, 8, 88, 42, 9);
    g.fillStyle(0xffffff).fillRect(4, 36, 88, 5);
    g.fillStyle(0xbfe9ff);
    for (const x of [10, 28, 46, 64]) g.fillRoundedRect(x, 14, 14, 15, 3);
    g.fillRoundedRect(80, 14, 9, 18, 3);
    g.fillStyle(0xfde047).fillCircle(89, 44, 3);
    wheels(g, [24, 72], 51);
  });

  bake(scene, 'train', 96, 64, (g) => {
    g.fillStyle(0x6b7280).fillRect(8, 46, 80, 5);
    g.fillStyle(0xfff7e6).fillRoundedRect(4, 10, 88, 38, { tl: 8, tr: 24, bl: 6, br: 6 });
    g.fillStyle(0x8b5cf6).fillRect(4, 36, 88, 6);
    g.fillStyle(0xbfe9ff);
    for (const x of [12, 32, 52]) g.fillRoundedRect(x, 17, 14, 13, 3);
    g.fillRoundedRect(72, 17, 13, 13, { tl: 3, tr: 9, bl: 3, br: 3 });
    g.fillStyle(0xfde047).fillCircle(89, 42, 3);
    wheels(g, [18, 36, 60, 78], 53, 6);
  });

  bake(scene, 'fire', 96, 64, (g) => {
    g.fillStyle(0xdc2626).fillRoundedRect(4, 22, 88, 28, 6);
    g.fillStyle(0xdc2626).fillRoundedRect(62, 10, 30, 20, { tl: 4, tr: 10, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(68, 14, 18, 11, 3);
    g.fillStyle(0xd1d5db).fillRect(8, 14, 50, 4).fillRect(8, 22, 50, 3);
    for (const x of [12, 22, 32, 42, 52]) g.fillRect(x, 14, 3, 10);
    g.fillStyle(0xfde047).fillRoundedRect(66, 5, 10, 6, 2);
    g.fillStyle(0xffffff).fillRect(4, 38, 88, 3);
    wheels(g, [22, 74], 51);
  });

  bake(scene, 'ambulance', 96, 64, (g) => {
    g.fillStyle(0xffffff).fillRoundedRect(4, 14, 88, 36, { tl: 8, tr: 16, bl: 6, br: 6 });
    g.lineStyle(2, 0x9ca3af).strokeRoundedRect(4, 14, 88, 36, { tl: 8, tr: 16, bl: 6, br: 6 });
    g.fillStyle(0xf97316).fillRect(5, 34, 86, 5);
    g.fillStyle(0xbfe9ff).fillRoundedRect(70, 19, 16, 12, { tl: 3, tr: 8, bl: 3, br: 3 });
    g.fillRoundedRect(14, 19, 14, 10, 3);
    g.fillStyle(0xef4444).fillRoundedRect(40, 6, 16, 8, 3);
    wheels(g, [24, 72], 51);
  });

  // ── 建物
  bake(scene, 'house', 100, 100, (g) => {
    g.fillStyle(0xfde68a).fillRect(20, 46, 60, 44);
    g.fillStyle(0xf87171).fillTriangle(10, 50, 50, 12, 90, 50);
    g.fillStyle(0x92400e).fillRoundedRect(43, 64, 15, 26, { tl: 6, tr: 6, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRect(26, 56, 13, 12).fillRect(62, 56, 13, 12);
  });

  bake(scene, 'tree', 100, 100, (g) => {
    g.fillStyle(0x92400e).fillRect(45, 58, 10, 32);
    g.fillStyle(0x16a34a).fillCircle(36, 54, 17).fillCircle(64, 54, 17);
    g.fillStyle(0x22c55e).fillCircle(50, 40, 25);
    g.fillStyle(0x4ade80).fillCircle(42, 32, 8);
  });

  bake(scene, 'station', TILE, TILE, (g) => {
    g.fillStyle(0xd1d5db).fillRect(2, 66, TILE - 4, 22);
    g.fillStyle(0xfacc15).fillRect(2, 66, TILE - 4, 4);
    g.fillStyle(0x6b7280).fillRect(14, 20, 6, 46).fillRect(TILE - 20, 20, 6, 46);
    g.fillStyle(0xf59e0b).fillRoundedRect(4, 10, TILE - 8, 14, 6);
    g.fillStyle(0xffffff).fillCircle(TILE / 2, 17, 4);
  });

  // ── カード用の道・線路の絵
  bake(scene, 'icon-road', 100, 100, (g) => {
    g.fillStyle(COLOR.grass).fillRoundedRect(0, 0, 100, 100, 14);
    g.fillStyle(COLOR.road).fillRect(0, 28, 100, 44);
    g.fillStyle(COLOR.roadLine);
    for (const x of [8, 40, 72]) g.fillRect(x, 47, 20, 6);
  });

  bake(scene, 'icon-rail', 100, 100, (g) => {
    g.fillStyle(COLOR.grass).fillRoundedRect(0, 0, 100, 100, 14);
    g.fillStyle(COLOR.tie);
    for (const x of [6, 26, 46, 66, 86]) g.fillRect(x, 30, 9, 40);
    g.fillStyle(COLOR.rail).fillRect(0, 36, 100, 6).fillRect(0, 58, 100, 6);
  });
}

export function iconKey(kind: string): string {
  return kind === 'road' || kind === 'rail' ? `icon-${kind}` : kind;
}
