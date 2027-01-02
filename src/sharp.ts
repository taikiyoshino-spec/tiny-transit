// 乗り物の絵を、大きく見せる画面（ずかん）のために、こまかく描きなおす。
// 地図用の絵は小さいので、そのまま広げると ぼやける。使うときに はじめて作る。
import type Phaser from 'phaser';

type Draw = (g: Phaser.GameObjects.Graphics) => void;
const drawings = new Map<string, { w: number; h: number; draw: Draw }>();
const ZOOM = 3;

/** 絵の描き方を覚えておく */
export const remember = (key: string, w: number, h: number, draw: Draw): void => void drawings.set(key, { w, h, draw });

/** 大きく見せるための絵のキー。描き方を覚えていない絵（もともと こまかい絵）は、そのままのキー */
export function sharpKey(scene: Phaser.Scene, key: string): string {
  const d = drawings.get(key);
  if (!d) return key;
  const big = `${key}-sharp`;
  if (!scene.textures.exists(big)) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    d.draw(g);
    g.setScale(ZOOM).generateTexture(big, d.w * ZOOM, d.h * ZOOM);
    g.destroy();
  }
  return big;
}
