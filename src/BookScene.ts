// 「ずかん」。同じ物を重ねて できた お店・おうち・木と、プレゼントでもらった はたらく車・動物・野菜を集める。
// まだ持っていない物は影だけ見せる。遊びの画面（GameScene）は、開いているあいだ止まっている。
import Phaser from 'phaser';
import { BUILDINGS, lookName, type MergeBase } from './buildings';
import { CARD_INFO, skinName } from './model';
import { say, sayBoth, sfx } from './sound';
import { FAMILY_NAME, VARIANTS, type Family } from './variants';
import { ANIMALS } from './animals';
import { CROPS } from './farm';
import { englishName } from './english';
import { sharpKey } from './sharp';

/** もらって集める なかま。絵は1種類に1つ */
type GiftTab = 'fire' | 'police' | 'ambulance' | 'bus' | 'zoo' | 'farm';
type Tab = MergeBase | GiftTab;
const TABS: Tab[] = ['shop', 'restaurant', 'parking', 'house', 'tree', 'fire', 'police', 'ambulance', 'bus', 'zoo', 'farm'];
const TAB = { x0: 12, w: 96, h: 100, gap: 7, y: 8 };
const COLS = 4;
// 空を飛ぶ乗り物は、空港ができるまで もらえないので、のせない
const cars = (f: Family) => VARIANTS.filter((v) => v.family === f && v.checked && !v.flies).map((v) => v.key);
const GIFTS: Record<GiftTab, { icon: string; name: string; keys: string[] }> = {
  fire: { icon: 'fire', name: CARD_INFO.fire.name, keys: cars('fire') },
  police: { icon: 'police', name: CARD_INFO.police.name, keys: cars('police') },
  ambulance: { icon: 'ambulance', name: CARD_INFO.ambulance.name, keys: cars('ambulance') },
  bus: { icon: 'bus', name: CARD_INFO.bus.name, keys: cars('bus') },
  zoo: { icon: 'zoo', name: CARD_INFO.zoo.name, keys: [...ANIMALS.filter((a) => a.checked).map((a) => a.key), 'zootruck'] },
  farm: { icon: 'barn', name: 'はたけ', keys: [...CROPS.filter((c) => c.checked).map((c) => c.key), 'tractor'] },
};
const giftOf = (t: Tab): GiftTab | null => (t in GIFTS ? (t as GiftTab) : null);

export interface BookData {
  found: string[]; // 重ねて作ったことのある物
  got: string[]; // もらった車・動物・野菜（絵のキー）
  families: Family[]; // もう始まっている なかま
  port: boolean; // ふなつきばが まちにあるか（船がもらえるか）
  tab?: Tab;
}
const CELL = { w: 304, h: 288, x0: 640, y0: 122, gap: 8 };
const SHADOW = 0xb6c2d1;

export class BookScene extends Phaser.Scene {
  private tab: Tab = 'shop';
  private found: string[] = [];
  private got: string[] = [];
  private families: Family[] = [];
  private port = false;
  private page!: Phaser.GameObjects.Container;

  constructor() {
    super('book');
  }

  init(data: BookData): void {
    this.found = data.found;
    this.got = data.got;
    this.families = data.families;
    this.port = data.port;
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
    say('ずかん');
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
      const gift = giftOf(base);
      const all = gift ? GIFTS[gift].keys : BUILDINGS.filter((b) => b.base === base).flatMap((b) => [`${b.key}-1`, `${b.key}-2`]);
      const have = gift ? this.got : this.found;
      const name = gift ? GIFTS[gift].name : CARD_INFO[base as MergeBase].name;
      g.fillStyle(on ? 0xf59e0b : 0xffffff).fillRoundedRect(x, TAB.y, TAB.w, TAB.h, 20);
      g.lineStyle(4, 0xf59e0b).strokeRoundedRect(x, TAB.y, TAB.w, TAB.h, 20);
      const icon = add(this.add.image(x + TAB.w / 2, TAB.y + 31, gift ? GIFTS[gift].icon : base));
      icon.setScale(Math.min(74 / icon.width, 48 / icon.height));
      this.fit(add(this.text(x + TAB.w / 2, TAB.y + 66, name, 17, on ? '#ffffff' : '#78350f')), TAB.w - 10);
      // あつめた数
      const n = all.filter((k) => have.includes(k)).length;
      add(this.text(x + TAB.w / 2, TAB.y + 86, `${n} / ${all.length}`, 18, on ? '#fffbeb' : '#b45309'));
      add(this.add.zone(x, TAB.y, TAB.w, TAB.h).setOrigin(0))
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => {
          this.tab = base;
          sfx.pop();
          say(gift ? FAMILY_NAME[gift] : name);
          this.draw();
        });
    });

    const gift = giftOf(this.tab);
    if (gift) return this.drawGifts(gift, g, add);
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

  /** もらった車・動物・野菜。1つのカードに1つずつ、2段に並べる */
  private drawGifts(tab: GiftTab, g: Phaser.GameObjects.Graphics, add: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    const { keys } = GIFTS[tab];
    const cols = Math.max(3, Math.ceil(keys.length / 2));
    const w = Math.min(CELL.w, (1248 - (cols - 1) * CELL.gap) / cols);
    keys.forEach((key, i) => {
      const row = Math.floor(i / cols);
      const n = Math.min(cols, keys.length - row * cols);
      const cx = CELL.x0 + ((i % cols) - (n - 1) / 2) * (w + CELL.gap);
      const y = CELL.y0 + row * (CELL.h + CELL.gap);
      const has = this.got.includes(key);
      const name = skinName(key);
      g.fillStyle(0xffffff).fillRoundedRect(cx - w / 2, y, w, CELL.h, 20);
      g.lineStyle(5, has ? 0x22c55e : 0xe2e8f0).strokeRoundedRect(cx - w / 2, y, w, CELL.h, 20);
      this.fit(add(this.text(cx, y + 36, has ? name : '？？？', 27, has ? '#1f2937' : '#94a3b8')), w - 20);
      g.fillStyle(has ? 0x9ad86b : 0xf1f5f9).fillRoundedRect(cx - w / 2 + 12, y + 68, w - 24, CELL.h - 82, 14);
      const cy = y + 68 + (CELL.h - 82) / 2;
      const img = add(this.add.image(cx, cy, sharpKey(this, key)));
      const size = Math.min((w - 40) / img.width, 150 / img.height);
      img.setScale(size);
      if (!has) {
        img.setTintFill(SHADOW);
        add(this.text(cx, cy + 4, '？', 54, '#ffffff'));
      }
      add(this.add.zone(cx, y + CELL.h / 2, w, CELL.h))
        .setInteractive({ useHandCursor: true })
        .on('pointerup', () => {
          this.tweens.killTweensOf(img);
          img.setScale(size);
          this.tweens.add({ targets: img, scale: size * 1.1, duration: 120, yoyo: true });
          if (has) {
            sfx.pop();
            sayBoth(name, englishName(key));
          } else {
            sfx.soft();
            say(this.howToGet(tab, key));
          }
        });
    });
  }

  /** まだの物の、もらい方 */
  private howToGet(tab: GiftTab, key: string): string {
    if (!this.families.includes(tab)) return tab === 'fire' ? 'もんだいを とくと もらえるよ' : 'まちが ひろがると もらえるよ';
    if (!this.port && VARIANTS.find((v) => v.key === key)?.sails) return 'ふなつきばを おくと もらえるよ';
    return 'プレゼントで もらえるよ';
  }
}
