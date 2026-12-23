// ずかんの確認画面（?zukan で開く）。はたらく車のなかまの絵を、番号・名前・目印と一緒に並べる。
// 保護者が「この車だと分かるか」を1台ずつ確かめるための画面。絵をさわると名前を読む。
import Phaser from 'phaser';
import { makeTextures } from './textures';
import { FAMILY_NAME, VARIANTS, makeVariantTextures, type Family } from './variants';
import { say, sfx } from './sound';
import { ANIMALS, makeAnimalTextures } from './animals';

export class ZukanScene extends Phaser.Scene {
  constructor() {
    super('zukan');
  }

  create(): void {
    makeTextures(this);
    makeVariantTextures(this);
    makeAnimalTextures(this);
    const param = new URLSearchParams(location.search).get('zukan') || 'ambulance';
    // ?zukan=zoo は動物園の動物
    const zoo = param === 'zoo';
    const family = param as Family;
    const list = zoo ? ANIMALS : VARIANTS.filter((v) => v.family === family);

    this.add.rectangle(640, 360, 1280, 720, 0xf0f9ff);
    this.add
      .text(30, 40, zoo ? 'どうぶつえんの なかま' : (FAMILY_NAME[family] ?? ''), { fontFamily: 'sans-serif', fontSize: '36px', color: '#0f172a', fontStyle: 'bold' })
      .setOrigin(0, 0.5);

    // ほかのなかまへ切りかえるボタン（右上）
    const families: string[] = [...new Set(VARIANTS.map((v) => v.family as string)), 'zoo'];
    // 右はしから左へ、ボタンの幅に合わせてすき間をあけて並べる
    let right = 1260;
    [...families].reverse().forEach((f) => {
      const active = f === param;
      const b = this.add
        .text(right, 40, f === 'zoo' ? 'どうぶつえん' : FAMILY_NAME[f as Family].replace(' なかま', ''), {
          fontFamily: 'sans-serif',
          fontSize: '18px',
          color: active ? '#ffffff' : '#1e3a8a',
          backgroundColor: active ? '#2563eb' : '#dbeafe',
          padding: { x: 10, y: 6 },
        })
        .setOrigin(1, 0.5)
        .setInteractive({ useHandCursor: true });
      right -= b.width + 10;
      b.on('pointerup', () => {
        if (!active) location.search = `?zukan=${f}`;
      });
    });

    // 9台以上なら5列にして、2段に収める
    const cols = list.length > 10 ? 7 : list.length > 8 ? 5 : 4;
    const w = cols === 7 ? 168 : cols === 5 ? 236 : 290;
    const h = 300;
    list.forEach((v, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const inRow = Math.min(cols, list.length - row * cols);
      const x = 640 + (col - (inRow - 1) / 2) * (w + 14);
      const y = 230 + row * (h + 18);
      const c = this.add.container(x, y);
      const bg = this.add.graphics();
      bg.fillStyle(0xffffff).fillRoundedRect(-w / 2, -h / 2, w, h, 20);
      bg.lineStyle(5, v.checked ? 0x22c55e : 0xf59e0b).strokeRoundedRect(-w / 2, -h / 2, w, h, 20);
      c.add(bg);
      const img = this.add.image(0, -50, v.key);
      img.setScale(Math.min((w - 40) / img.width, 120 / img.height, 2.4));
      const num = this.add
        .text(-w / 2 + 14, -h / 2 + 10, String(i + 1), { fontFamily: 'sans-serif', fontSize: '28px', color: '#64748b', fontStyle: 'bold' })
        .setOrigin(0, 0);
      // 正しい名前（漢字）と、その下に読み上げる よみ
      const name = this.add
        .text(0, 32, v.label, { fontFamily: 'sans-serif', fontSize: '24px', color: '#0f172a', fontStyle: 'bold' })
        .setOrigin(0.5);
      const reading = this.add
        .text(0, 58, v.label === v.name ? '' : v.name, { fontFamily: 'sans-serif', fontSize: '16px', color: '#334155' })
        .setOrigin(0.5);
      const look = this.add
        .text(0, 76, v.look, { fontFamily: 'sans-serif', fontSize: '15px', color: '#475569', wordWrap: { width: w - 30, useAdvancedWrap: true } })
        .setOrigin(0.5, 0);
      const mark = this.add
        .text(w / 2 - 14, -h / 2 + 12, v.checked ? 'OK' : 'かくにん', { fontFamily: 'sans-serif', fontSize: '18px', color: v.checked ? '#16a34a' : '#d97706', fontStyle: 'bold' })
        .setOrigin(1, 0);
      // 長い名前や説明は、カードからはみ出さないように小さくする
      if (name.width > w - 20) name.setScale((w - 20) / name.width);
      if (reading.width > w - 20) reading.setScale((w - 20) / reading.width);
      for (let size = 14; look.height > h / 2 - 82 && size >= 11; size--) look.setFontSize(size);
      c.add([img, num, name, reading, look, mark]);
      c.setSize(w, h).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => {
        sfx.pop();
        say(v.name);
        this.tweens.add({ targets: img, scale: img.scale * 1.12, duration: 120, yoyo: true });
      });
    });
  }
}
