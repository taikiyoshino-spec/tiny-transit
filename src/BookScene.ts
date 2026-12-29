// 「がったい ずかん」。同じ物を重ねて できた お店・おうち・木を集める。
// まだ作っていない物は影だけ見せる。遊びの画面（GameScene）は、開いているあいだ止まっている。
import Phaser from 'phaser';
import { BUILDINGS, lookName, type MergeBase } from './buildings';
import { CARD_INFO } from './model';
import { say, sfx } from './sound';

const TABS: MergeBase[] = ['shop', 'restaurant', 'parking', 'house', 'tree'];
const TAB = { x0: 16, w: 218, h: 92, gap: 8, y: 14 };
const COLS = 4;
const CELL = { w: 304, h: 288, x0: 640, y0: 122, gap: 8 };
const SHADOW = 0xb6c2d1;

export class BookScene extends Phaser.Scene {
  private tab: MergeBase = 'shop';
  private found: string[] = [];
  private page!: Phaser.GameObjects.Container;

  constructor() {
    super('book');
  }

  init(data: { found: string[]; tab?: MergeBase }): void {
    this.found = data.found;
    if (data.tab) this.tab = data.tab;
  }

  create(): void {
    this.add.rectangle(640, 360, 1280, 720, 0xfef3c7);
    this.page = this.add.container(0, 0);
    this.draw();
    // とじる（右上の ×）
    const g = this.add.graphics();
    g.fillStyle(0xef4444).fillCircle(1208, 60, 44);
    g.lineStyle(5, 0xffffff).strokeCircle(1208, 60, 42);
    g.lineStyle(11, 0xffffff).lineBetween(1190, 42, 1226, 78).lineBetween(1226, 42, 1190, 78);
    this.add
      .zone(1208, 60, 120, 110)
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => {
        sfx.select();
        this.scene.resume('game');
        this.scene.stop();
      });
    say('がったい ずかん');
  }

  private text(x: number, y: number, words: string, size: number, color: string): Phaser.GameObjects.Text {
    return this.add.text(x, y, words, { fontFamily: 'sans-serif', fontSize: `${size}px`, color, fontStyle: 'bold' }).setOrigin(0.5);
  }

  /** 長い言葉は、w に収まるように小さくする */
  private fit(t: Phaser.GameObjects.Text, w: number): void {
    if (t.width > w) t.setScale(w / t.width);
  }

  private draw(): void {
    this.page.removeAll(true);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.page.add(o);
      return o;
    };
    const g = add(this.add.graphics());
    TABS.forEach((base, i) => {
      const x = TAB.x0 + i * (TAB.w + TAB.gap);
      const on = base === this.tab;
      const all = BUILDINGS.filter((b) => b.base === base).flatMap((b) => [`${b.key}-1`, `${b.key}-2`]);
      g.fillStyle(on ? 0xf59e0b : 0xffffff).fillRoundedRect(x, TAB.y, TAB.w, TAB.h, 20);
      g.lineStyle(4, 0xf59e0b).strokeRoundedRect(x, TAB.y, TAB.w, TAB.h, 20);
      const icon = add(this.add.image(x + 38, TAB.y + TAB.h / 2, base));
      icon.setScale(64 / icon.width);
      this.fit(add(this.text(x + 142, TAB.y + 32, CARD_INFO[base].name, 27, on ? '#ffffff' : '#78350f')), 136);
      // あつめた数
      const n = all.filter((k) => this.found.includes(k)).length;
      add(this.text(x + 142, TAB.y + 66, `${n} / ${all.length}`, 22, on ? '#fffbeb' : '#b45309'));
      add(this.add.zone(x, TAB.y, TAB.w, TAB.h).setOrigin(0))
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => {
          this.tab = base;
          sfx.pop();
          say(CARD_INFO[base].name);
          this.draw();
        });
    });

    const list = BUILDINGS.filter((b) => b.base === this.tab);
    const cols = list.length <= 6 ? 3 : COLS;
    list.forEach((b, i) => {
      const row = Math.floor(i / cols);
      const n = Math.min(cols, list.length - row * cols);
      const cx = CELL.x0 + ((i % cols) - (n - 1) / 2) * (CELL.w + CELL.gap);
      const y = CELL.y0 + row * (CELL.h + CELL.gap);
      const got = [1, 2].map((k) => this.found.includes(`${b.key}-${k}`));
      const any = got[0] || got[1];
      g.fillStyle(0xffffff).fillRoundedRect(cx - CELL.w / 2, y, CELL.w, CELL.h, 20);
      g.lineStyle(5, got[0] && got[1] ? 0xfacc15 : any ? 0x22c55e : 0xe2e8f0).strokeRoundedRect(cx - CELL.w / 2, y, CELL.w, CELL.h, 20);
      this.fit(add(this.text(cx, y + 34, any ? b.name : '？？？', 27, any ? '#1f2937' : '#94a3b8')), CELL.w - 24);
      [1, 2].forEach((k) => {
        const has = got[k - 1];
        const x = cx + (k === 1 ? -1 : 1) * 74;
        const cy = y + 148;
        g.fillStyle(has ? 0x9ad86b : 0xf1f5f9).fillRoundedRect(x - 70, cy - 78, 140, 156, 14);
        const img = add(this.add.image(x, cy, `${b.key}-${k}-big`).setDisplaySize(136, 136));
        if (!has) {
          img.setTintFill(SHADOW);
          add(this.text(x, cy + 4, '？', 54, '#ffffff'));
        }
        add(this.text(x, y + 256, k === 1 ? '●' : '●●', 20, has ? '#f59e0b' : '#cbd5e1'));
        add(this.add.zone(x, y + 160, 146, 220))
          .setInteractive({ useHandCursor: true })
          .on('pointerup', () => {
            const s = img.scale;
            this.tweens.killTweensOf(img);
            this.tweens.add({ targets: img, scale: s * 1.12, duration: 120, yoyo: true, onComplete: () => img.setDisplaySize(136, 136) });
            if (has) sfx.pop();
            else sfx.soft();
            // まだの物は、作り方を教える
            if (has) say(lookName(`${b.key}-${k}`));
            else if (k === 2 && got[0]) say(`${b.name}を ふたつ かさねると、おおきくなるよ`);
            else say(`${CARD_INFO[b.base].name}を ふたつ かさねて みてね`);
          });
      });
    });
  }
}
