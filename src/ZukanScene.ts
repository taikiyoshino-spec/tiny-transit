// ずかんの確認画面（?zukan で開く）。はたらく車のなかまの絵を、番号・名前・目印と一緒に並べる。
// 保護者が「この車だと分かるか」を1台ずつ確かめるための画面。絵をさわると名前を読む。
import Phaser from 'phaser';
import { TILE, drawRailPiece, drawRoadPiece, makeTextures } from './textures';
import { FAMILY_NAME, VARIANTS, makeVariantTextures, type Family } from './variants';
import { say, sfx } from './sound';
import { ANIMALS, makeAnimalTextures } from './animals';
import { CROPS, drawSoil, makeFarmTextures } from './farm';
import { CARRY, PEOPLE, makePeopleTextures } from './people';
import { FEEDS, KEEPERS, makeKeeperTextures } from './keeper';
import { BUILDINGS, makeBuildingTextures } from './buildings';
import { SCALE } from './walkers';
import { STATION_RISE, makeStationTextures } from './stations';

const PERSON = SCALE * 200; // まちを歩く人の大きさ

export class ZukanScene extends Phaser.Scene {
  constructor() {
    super('zukan');
  }

  create(): void {
    makeTextures(this);
    makeVariantTextures(this);
    makeAnimalTextures(this);
    makeFarmTextures(this);
    const param = new URLSearchParams(location.search).get('zukan') || 'ambulance';
    // ?zukan=zoo は動物園の動物
    const zoo = param === 'zoo';
    // ?zukan=farm は畑の野菜、?zukan=farm2 は なや・トラクターと、畑を並べた見本
    if (param === 'farm' || param === 'farm2') {
      this.farm(param === 'farm2');
      return;
    }
    // ?zukan=merge は重ねてできるお店、?zukan=merge2 は おうちと木、?zukan=merge3 は レストラン、?zukan=merge4 は ちゅうしゃじょう
    if (param.startsWith('merge')) {
      makeBuildingTextures(this);
      this.merged(Number(param.slice(5)) || 1);
      return;
    }
    // ?zukan=people は 道を歩く まちの人
    if (param === 'people') {
      makeBuildingTextures(this);
      makePeopleTextures(this);
      this.people();
      return;
    }
    // ?zukan=station は パワーアップした えき
    if (param === 'station') {
      makeStationTextures(this);
      makePeopleTextures(this);
      this.stations();
      return;
    }
    // ?zukan=keeper は 動物園の えさやり
    if (param === 'keeper') {
      makeBuildingTextures(this);
      makePeopleTextures(this);
      makeKeeperTextures(this);
      this.keeper();
      return;
    }
    const family = param as Family;
    const list = zoo ? ANIMALS : VARIANTS.filter((v) => v.family === family);

    this.add.rectangle(640, 360, 1280, 720, 0xf0f9ff);
    this.add
      .text(30, 40, zoo ? 'どうぶつえんの なかま' : (FAMILY_NAME[family] ?? ''), { fontFamily: 'sans-serif', fontSize: '36px', color: '#0f172a', fontStyle: 'bold' })
      .setOrigin(0, 0.5);

    // ほかのなかまへ切りかえるボタン（右上）
    const families: string[] = [...new Set(VARIANTS.map((v) => v.family as string)), 'zoo', 'farm'];
    // 右はしから左へ、ボタンの幅に合わせてすき間をあけて並べる
    let right = 1260;
    [...families].reverse().forEach((f) => {
      const active = f === param;
      const b = this.add
        .text(right, 40, f === 'zoo' ? 'どうぶつえん' : f === 'farm' ? 'はたけ' : FAMILY_NAME[f as Family].replace(' なかま', ''), {
          fontFamily: 'sans-serif',
          fontSize: '15px',
          color: active ? '#ffffff' : '#1e3a8a',
          backgroundColor: active ? '#2563eb' : '#dbeafe',
          padding: { x: 8, y: 6 },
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

  private label(x: number, y: number, text: string, size: number, color = '#0f172a'): Phaser.GameObjects.Text {
    return this.add.text(x, y, text, { fontFamily: 'sans-serif', fontSize: `${size}px`, color, fontStyle: 'bold' }).setOrigin(0.5);
  }

  /** 動物園の えさやり：飼育員・そうこ・トラック・木の実と、町に置いた見本 */
  private keeper(): void {
    this.add.rectangle(640, 360, 1280, 720, 0xf0f9ff);
    this.label(640, 28, 'どうぶつえんの えさやり', 30);
    const card = (x: number, y: number, w: number, h: number, title: string) => {
      this.add.graphics().fillStyle(0xffffff).fillRoundedRect(x, y, w, h, 16).lineStyle(3, 0xf59e0b).strokeRoundedRect(x, y, w, h, 16);
      this.label(x + w / 2, y + h - 18, title, 18);
    };
    const pic = (x: number, y: number, key: string, size: number) => {
      const i = this.add.image(x, y, key);
      return i.setScale(size / i.width);
    };
    KEEPERS.forEach((k, i) => {
      card(16 + i * 206, 56, 198, 224, `${i + 1}. ${k.name}`);
      pic(115 + i * 206, 152, `${k.key}-${i ? 'w0' : '0'}`, 178);
    });
    card(428, 56, 420, 224, '3. えさの そうこ（からっぽ → いっぱい）');
    pic(533, 150, 'z-store-0', 176);
    pic(743, 150, 'z-store-1', 176);
    card(856, 56, 408, 224, '4. どうぶつえんの トラック');
    pic(960, 150, 'z-truck-0', 184);
    pic(1160, 150, 'z-truck-1', 184);
    FEEDS.forEach((f, i) => {
      const x = 16 + i * 179;
      card(x, 290, 171, 130, `${i + 5}. ${f.name}`);
      pic(x + 85, 330, f.key, 74);
      this.label(x + 85, 379, f.from, 13, '#475569');
    });
    // 町に置いた見本（1マス = 105）
    const T = 105;
    const [ox, oy] = [16, 432];
    const g = this.add.graphics();
    g.fillStyle(0x9ad86b).fillRoundedRect(ox, oy, 1248, 276, 16);
    const road = this.add.graphics();
    for (let k = 0; k < 6; k++) drawRoadPiece(road, ox + 4 + (k + 0.5) * T, oy + 200, T, 3);
    ['tree-big', 'm-apple-1', 'm-orange-1', 'm-peach-1'].forEach((k, i) => {
      const key = this.textures.exists(k) ? k : 'tree';
      this.add.image(ox + 4 + (i + 0.5) * T, oy + 90, key).setDisplaySize(T, T);
    });
    this.add.image(ox + 4 + 4.5 * T, oy + 90, 'z-store-1').setDisplaySize(T, T);
    this.add.image(ox + 4 + 2.4 * T, oy + 192, 'z-truck-1').setDisplaySize(82, 69);
    ['f-apple', 'f-orange'].forEach((k, i) => pic(ox + 4 + (2.15 + i * 0.3) * T, oy + 142 + i * 8, k, 24));
    // 園（入口と、つながった動物）
    const zx = ox + 660;
    g.fillStyle(0xe9d8a6).fillRect(zx, oy + 45, T * 4, T * 2);
    g.lineStyle(5, 0x92561d).strokeRect(zx, oy + 45, T * 4, T * 2);
    const put = (c: number, r: number, key: string) => this.add.image(zx + (c + 0.5) * T, oy + 45 + (r + 0.5) * T, key).setDisplaySize(T, T);
    put(0, 1, 'zoo');
    put(0, 0, 'a-giraffe');
    put(1, 0, 'a-panda');
    put(2, 0, 'a-lion');
    put(3, 0, 'a-monkey');
    put(1, 1, 'a-elephant');
    put(2, 1, 'a-koala');
    put(3, 1, 'a-gorilla');
    pic(zx + 1.88 * T, oy + 45 + 1.62 * T, 'z-keeper1-0', 62);
    pic(zx + 3.82 * T, oy + 40, 'z-hungry', 50);
    pic(zx + 1.5 * T, oy + 45 + 1.02 * T, 'z-heart', 34);
    this.label(zx + T * 4 + 82, oy + 90, 'おなかが すくと\nふきだしが でる', 17, '#334155').setAlign('center');
    this.label(zx + T * 4 + 82, oy + 190, 'さわると\nしいくいんさんが\nえさを あげにくる', 17, '#334155').setAlign('center');
  }

  /** 重ねてできる建物と木の一覧 */
  private merged(page: number): void {
    const second = page === 2;
    this.add.rectangle(640, 360, 1280, 720, 0xf0f9ff);
    this.label(640, 32, ['おみせを かさねたら…', 'おうちと 木を かさねたら…', 'レストランを かさねたら…', 'ちゅうしゃじょうを かさねたら…'][page - 1], 32);
    this.label(1170, 32, ['おうち・木 →', 'レストラン →', 'ちゅうしゃじょう →', 'おみせ →'][page - 1], 20, '#1d4ed8')
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => (location.search = `?zukan=merge${(page % 4) + 1}`));
    const list = BUILDINGS.filter((b) => ({ shop: 1, restaurant: 3, parking: 4, house: 2, tree: 2 })[b.base] === page);
    const cols = second ? 5 : page === 4 ? 3 : 4;
    const w = second ? 244 : 306;
    const T = second ? 112 : 142;
    if (page === 3) {
      // かさねる前の レストラン
      this.add.graphics().fillStyle(0x9ad86b).fillRoundedRect(20, 440, 130, 130, 8);
      this.add.image(85, 505, 'restaurant-big').setDisplaySize(124, 124);
      this.label(85, 595, 'かさねる まえ', 17, '#475569');
    }
    list.forEach((b, i) => {
      const row = Math.floor(i / cols);
      const n = Math.min(cols, list.length - row * cols);
      const x = 640 + ((i % cols) - (n - 1) / 2) * (w + 8);
      const y = 64 + row * 326;
      const g = this.add.graphics();
      g.fillStyle(0xffffff).fillRoundedRect(x - w / 2, y, w, 316, 18);
      g.lineStyle(4, b.checked ? 0x22c55e : 0xf59e0b).strokeRoundedRect(x - w / 2, y, w, 316, 18);
      this.label(x - w / 2 + 22, y + 26, String(i + 1 + [0, 14, 7, 24][page - 1]), 22, '#64748b');
      const title = this.label(x + 14, y + 26, b.name, second ? 20 : 25);
      if (title.width > w - 80) title.setScale((w - 80) / title.width);
      const imgs = [1, 2].map((k) => {
        const cx = x + (k === 1 ? -1 : 1) * (T / 2 + 3);
        const cy = y + (second ? 128 : 138);
        g.fillStyle(0x9ad86b).fillRoundedRect(cx - T / 2, cy - T / 2, T, T, 8);
        return this.add.image(cx, cy, `${b.key}-${k}-big`).setDisplaySize(T * 0.95, T * 0.95);
      });
      this.label(x - T / 2 - 3, y + (second ? 202 : 226), '1かいめ', 16, '#475569');
      this.label(x + T / 2 + 3, y + (second ? 202 : 226), 'おおきい', 16, '#475569');
      // ゲームの中での大きさの目安
      imgs.forEach((_, k) => this.add.image(x + (k ? 1 : -1) * (T / 2 + 3), y + (second ? 260 : 274), `${b.key}-${k + 1}`).setDisplaySize(72, 72));
      this.add.zone(x - w / 2, y, w, 316).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => {
        sfx.pop();
        say(b.name);
      });
    });
  }

  /** 道を歩く人の一覧。下は、ゲームと同じ大きさで町を歩いているところの見本 */
  private people(): void {
    this.add.rectangle(640, 360, 1280, 720, 0xf0f9ff);
    this.label(640, 28, 'みちを あるく ひと', 30);
    const w = 150;
    const walkers: Array<[Phaser.GameObjects.Image, string]> = [];
    const person = (x: number, y: number, key: string, size: number, left = false): Phaser.GameObjects.Image => {
      const img = this.add.image(x, y, `${key}-0`).setOrigin(0.5, 0.95).setDisplaySize(size, size).setFlipX(left);
      walkers.push([img, key]);
      return img;
    };
    PEOPLE.forEach((p, i) => {
      const x = 640 + (i - 3.5) * (w + 7);
      const g = this.add.graphics();
      g.fillStyle(0xffffff).fillRoundedRect(x - w / 2, 54, w, 196, 16);
      g.lineStyle(4, p.checked ? 0x22c55e : 0xf59e0b).strokeRoundedRect(x - w / 2, 54, w, 196, 16);
      this.label(x - w / 2 + 18, 74, String(i + 1), 20, '#64748b');
      person(x, 212, p.key, 140);
      const t = this.label(x, 232, p.name, 18);
      if (t.width > w - 12) t.setScale((w - 12) / t.width);
      this.add.zone(x - w / 2, 54, w, 196).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => {
        sfx.pop();
        say(p.name);
      });
    });
    // お店から 持って出てくる物
    this.label(110, 300, 'おみせから', 18, '#475569');
    this.label(110, 324, 'もって でてくる もの', 18, '#475569');
    CARRY.forEach((c, i) => {
      const x = 290 + i * 165;
      this.add.graphics().fillStyle(0xffffff).fillRoundedRect(x - 75, 262, 150, 88, 14);
      this.add.image(x - 30, 306, c.key).setDisplaySize(88, 88);
      const t = this.label(x + 34, 306, c.name, 16);
      if (t.width > 74) t.setScale(74 / t.width);
    });
    // 町の見本（ゲームと同じ大きさ）
    const x0 = 640 - TILE * 5;
    const y0 = 372;
    const g = this.add.graphics();
    for (let y = 0; y < 3; y++) for (let x = 0; x < 10; x++) g.fillStyle((x + y) % 2 ? 0x8fd063 : 0x9ad86b).fillRect(x0 + x * TILE, y0 + y * TILE, TILE, TILE);
    for (let x = 0; x < 10; x++) drawRoadPiece(g, x0 + (x + 0.5) * TILE, y0 + 1.5 * TILE, TILE, 0b0011);
    const top = ['house', 'm-cake-1', 'm-apple-1', 'm-ramen-1', 'm-tall-2', 'm-flower-1', 'm-gyudon-2', 'm-castle-1', 'm-ice-1', 'm-sakura-2'];
    top.forEach((k, i) => this.add.image(x0 + (i + 0.5) * TILE, y0 + 0.5 * TILE, k).setDisplaySize(TILE * 0.95, TILE * 0.95));
    ['m-mushroom-1', 'm-orange-1', 'm-toy-2', 'm-convenience-1', 'm-sweets-1', 'tree', 'm-bakery-1', 'house', 'm-pizza-1', 'm-treehouse-1'].forEach((k, i) => this.add.image(x0 + (i + 0.5) * TILE, y0 + 2.5 * TILE, k).setDisplaySize(TILE * 0.95, TILE * 0.95));
    this.add.image(x0 + 4.6 * TILE, y0 + 1.5 * TILE + 14, 'car').setOrigin(0.5, 0.85);
    const near = y0 + 1.5 * TILE + 30; // 手前のはし
    const far = y0 + 1.5 * TILE - 12; // 奥のはし
    const size = 62;
    const walk = (tx: number, y: number, key: string, left: boolean, carry?: string) => {
      const x = x0 + tx * TILE;
      person(x, y, key, size, left);
      if (!carry) return;
      const [hx, hy] = PEOPLE.find((p) => p.key === key)!.hand;
      const { grip: [gx, gy] = [0.5, 0.4], size: k = 0.62 } = CARRY.find((c) => c.key === carry)!;
      this.add.image(x + ((left ? 50 - hx : hx - 50) / 100) * size, y + ((hy - 95) / 100) * size, carry).setOrigin(gx, gy).setDisplaySize(size * k, size * k);
    };
    walk(0.5, far, 'p-boy', false);
    walk(1.55, far, 'p-girl', true, 'k-cake');
    walk(2.7, far, 'p-dog', false);
    walk(5.6, far, 'p-grandma', true, 'k-flower');
    walk(7.2, far, 'p-dad', false);
    walk(8.6, far, 'p-girl', false, 'k-ice');
    walk(0.9, near, 'p-baby', false);
    walk(2.4, near, 'p-boy', false, 'k-toy');
    walk(3.6, near, 'p-mom', false, 'k-bag');
    walk(6.4, near, 'p-dad', true, 'k-bread');
    walk(7.8, near, 'p-grandpa', true);
    let n = 0;
    this.time.addEvent({ delay: 260, loop: true, callback: () => {
      n = 1 - n;
      for (const [img, key] of walkers) img.setTexture(`${key}-${n}`);
    } });
  }

  /** 畑の1マス（土と野菜） */
  private plot(x: number, y: number, size: number, key: string): void {
    drawSoil(this.add.graphics(), x, y, size);
    this.add.image(x + size / 2, y + size / 2, key).setDisplaySize(size, size);
  }

  /** 畑の一覧 */
  private farm(second: boolean): void {
    this.add.rectangle(640, 360, 1280, 720, 0xf0f9ff);
    this.label(640, 32, second ? 'なや・トラクターと、はたけを ならべた ところ' : 'はたけの やさい', 32);
    this.label(1180, 32, second ? '← やさい' : 'なや・トラクター →', 18, '#1d4ed8')
      .setInteractive({ useHandCursor: true })
      .on('pointerup', () => (location.search = second ? '?zukan=farm' : '?zukan=farm2'));
    if (second) {
      this.add.graphics().fillStyle(0xffffff).fillRoundedRect(30, 70, 390, 300, 20).fillRoundedRect(30, 390, 390, 310, 20);
      this.add.image(225, 205, 'barn-big').setDisplaySize(230, 230);
      this.label(225, 345, 'なや', 26);
      this.add.image(225, 530, 'tractor').setDisplaySize(290, 243.6);
      this.label(225, 675, 'トラクター', 26);
      // ゲームと同じ、くっつけて置いた様子
      const T = 130;
      this.add.graphics().fillStyle(0x9ad86b).fillRoundedRect(445, 70, 810, 630, 20);
      const rows = [
        ['c-tomato-2', 'c-eggplant-2', 'c-corn-2', 'c-strawberry-2'],
        ['c-watermelon-2', 'c-pumpkin-2', 'c-cabbage-2', 'c-carrot-2'],
        ['c-daikon-2', 'c-sweetpotato-2', 'c-tomato-1', 'c-corn-0'],
      ];
      rows.forEach((row, j) => row.forEach((k, i) => this.plot(600 + i * T, 95 + j * T, T, k)));
      this.add.graphics().lineStyle(5, 0x5f3b20).strokeRect(600, 95, T * 4, T * 3);
      this.add.graphics().fillStyle(0x6b7280).fillRect(445, 550, 810, 120).fillStyle(0xffffff).fillRect(500, 607, 60, 6).fillRect(640, 607, 60, 6).fillRect(1000, 607, 60, 6).fillRect(1140, 607, 60, 6);
      this.add.image(850, 600, 'tractor').setDisplaySize(130, 109);
      this.add.image(520, 480, 'barn-big').setDisplaySize(T, T);
      return;
    }
    CROPS.forEach((c, i) => {
      const x = 20 + (i % 2) * 625;
      const y = 62 + Math.floor(i / 2) * 131;
      const bg = this.add.graphics();
      bg.fillStyle(0xffffff).fillRoundedRect(x, y, 612, 125, 14);
      bg.lineStyle(3, c.checked ? 0x22c55e : 0xf59e0b).strokeRoundedRect(x, y, 612, 125, 14);
      this.label(x + 68, y + 44, String(i + 1), 24, '#64748b');
      const n = this.label(x + 68, y + 76, c.label, 22);
      if (n.width > 122) n.setScale(122 / n.width);
      [0, 1, 2].forEach((st) => {
        this.plot(x + 138 + st * 113, y + 4, 98, `${c.key}-${st}`);
        this.label(x + 187 + st * 113, y + 113, ['1日目 め', '2日目 はっぱ', '3日目 とれる'][st], 14, '#475569');
      });
      const img = this.add.image(x + 545, y + 53, c.key).setDisplaySize(100, 100);
      this.label(x + 545, y + 113, 'とった ところ', 14, '#475569');
      this.add.zone(x, y, 612, 125).setOrigin(0).setInteractive({ useHandCursor: true }).on('pointerup', () => {
        sfx.pop();
        say(c.name);
        this.tweens.add({ targets: img, scale: img.scale * 1.12, duration: 120, yoyo: true });
      });
    });
  }

  /** えき：1〜3段めを、横向き（上）と縦向き（下）の線路に置いて、電車が止まったところ・いないところを並べる */
  private stations(): void {
    this.add.rectangle(640, 360, 1280, 720, 0xa3d977);
    const title = (x: number, t: string) =>
      this.add.text(x, 28, t, { fontFamily: 'sans-serif', fontSize: '26px', color: '#0f172a', fontStyle: 'bold' }).setOrigin(0.5);
    title(150, '1 えき（いま）');
    title(500, '2 おおきな えき');
    title(970, '3 ターミナル えき');
    const place = (x: number, y: number, dir: 'h' | 'v', lv: number, train: boolean, k = 2) => {
      const g = this.add.graphics();
      drawRailPiece(g, x, y, TILE * k, dir === 'h' ? 3 : 12);
      const put = (key: string) => {
        if (!this.textures.exists(key)) return;
        const rise = lv > 1 ? STATION_RISE : 0;
        this.add.image(x, y - (rise / 2) * (TILE / 100) * k, lv > 1 ? `${key}-big` : key).setDisplaySize(TILE * k, (lv > 1 ? 100 + rise : 100) * (TILE / 100) * k);
      };
      put(lv > 1 ? `station-${dir}-${lv}` : `station-${dir}`);
      if (train) {
        const t = this.add.image(x, y + 22 * k, 'train').setOrigin(0.5, 0.85);
        t.setScale(k * Math.min(1, 112 / t.width, 72 / t.height));
      }
      put(`station-${dir}-${lv}-top`);
      PEOPLE.slice(lv, lv + 2).forEach((q, n) => {
        const px = dir === 'h' ? x + (n * 40 - 20) * k : x + 36 * k;
        const py = dir === 'h' ? y + 46 * k : y + (n * 40 + 4) * k;
        const im = this.add.image(px, py, this.textures.exists(q.key) ? q.key : `${q.key}-0`).setOrigin(0.5, 0.95);
        im.setScale((PERSON * k) / im.height);
      });
    };
    place(150, 235, 'h', 1, true);
    place(385, 235, 'h', 2, false);
    place(615, 235, 'h', 2, true);
    place(850, 235, 'h', 3, false);
    place(1090, 235, 'h', 3, true);
    place(150, 575, 'v', 1, true);
    place(385, 575, 'v', 2, false);
    place(615, 575, 'v', 2, true);
    place(850, 575, 'v', 3, false);
    place(1090, 575, 'v', 3, true);
  }
}
