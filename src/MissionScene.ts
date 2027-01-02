// ミッションの画面。街の画面の上に重ねて開き、3問クリアしたらカードを1枚選んでもらう。
import Phaser from 'phaser';
import { CARD_INFO, type CardKind, type Reward } from './model';
import {
  MAX_LEVELS,
  PRAISE,
  makeQuestion,
  type Choice,
  type MissionType,
  type Progress,
  type Question,
} from './missions';
import type { SoundName } from './missions';
import { coloredVehicle, iconKey } from './textures';
import { say, sayParts, sfx } from './sound';
import { learnWords } from './english';
import { RoadRun } from './roadRun';

export interface MissionStart {
  /** 1問ずつの種類（ふだんは同じ種類が3つ、まちを広げるときは6問） */
  plan: MissionType[];
  /** その種類の問題を、何段目で出すか */
  levelOf: (type: MissionType) => number;
  rewards: Reward[];
  /** 1問ごとに呼ぶ。種類・1回目で正解したか・出した段を渡す */
  onAnswer: (type: MissionType, firstTry: boolean, level: number) => Progress;
  onReward: (kinds: Reward) => void;
  onClose: () => void;
  /** まちを広げるための、ちょっと難しい問題。クリアするとカードの代わりに onGrow を呼ぶ */
  harder?: boolean;
  onGrow?: () => void;
  /** その日のプレゼント。あるときは、カードを選んだあと（まちを広げる問題なら、広がる前）に箱をあけてもらう */
  present?: Present;
}

/** プレゼントの中身。tex は見せる絵のキー */
export interface Present {
  items: Array<{ kind: CardKind; skin?: string; tex: string; name: string }>;
  words: string;
}

const CATEGORY_COLOR = { track: 0x94a3b8, building: 0xf59e0b, vehicle: 0x3b82f6 };
// 建物の絵（乗り物より少し小さく描く）
const BUILDINGS = ['house', 'tree', 'policestation', 'firestation', 'hospital', 'station-h', 'busstop', 'parking', 'shop'];

export class MissionScene extends Phaser.Scene {
  private start!: MissionStart;
  private qIndex = 0;
  private question!: Question;
  private level = 1; // いまの問題の段
  private attempts = 0;
  private busy = false;
  private closeBtn!: Phaser.GameObjects.Container;
  private layer!: Phaser.GameObjects.Container;
  private choiceViews: Phaser.GameObjects.Container[] = [];
  private stars: Phaser.GameObjects.Image[] = [];
  private counted = new Map<Phaser.GameObjects.Image, number>();
  private pairFirst: number | null = null; // ペアさがしで、先に選んだ絵
  private seqDone = 0; // 順番にさわる問題で、いくつまで さわったか
  private covers: Phaser.GameObjects.Container[] = []; // おぼえてめくる：絵の上にかぶせる うらの面
  private hold = false; // 絵を見せているあいだなど、選択肢をさわれないとき
  private soundTimer?: Phaser.Time.TimerEvent;
  private road: RoadRun | null = null; // めいろ

  constructor() {
    super('mission');
  }

  create(data: MissionStart): void {
    this.start = data;
    this.qIndex = 0;
    this.busy = false;
    this.stars = [];

    // 後ろの街をうすく隠す
    this.add.rectangle(640, 360, 1280, 720, 0xe0f2fe, 0.96).setInteractive();

    // もういちど聞く
    const speaker = this.add.image(90, 90, 'speaker').setScale(0.95).setInteractive({ useHandCursor: true });
    speaker.on('pointerup', () => {
      this.bounce(speaker);
      this.ask();
    });

    // とじる（保護者や、やめたいとき用。小さめにする）
    const close = (this.closeBtn = this.add.container(1215, 62));
    const cg = this.add.graphics();
    cg.fillStyle(0xffffff).fillCircle(0, 0, 30);
    cg.lineStyle(6, 0x94a3b8).lineBetween(-11, -11, 11, 11).lineBetween(11, -11, -11, 11);
    close.add(cg).setSize(64, 64).setInteractive({ useHandCursor: true });
    close.on('pointerup', () => {
      if (this.busy) return;
      this.start.onClose();
      this.scene.stop();
    });

    // 何問目か（星がたまっていく）
    const n = this.start.plan.length;
    for (let i = 0; i < n; i++) {
      this.stars.push(this.add.image(640 + (i - (n - 1) / 2) * 80, 52, 'star').setScale(0.55).setAlpha(0.25));
    }

    this.layer = this.add.container(0, 0);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.busy) this.road?.down(p);
    });
    this.nextQuestion();
  }

  update(_time: number, delta: number): void {
    if (!this.busy) this.road?.update(delta);
  }

  // ───────────────────────── 問題

  private nextQuestion(): void {
    this.layer.removeAll(true);
    this.choiceViews = [];
    this.counted.clear();
    this.pairFirst = null;
    this.seqDone = 0;
    this.covers = [];
    this.hold = false;
    this.road = null;
    this.soundTimer?.remove();
    this.attempts = 0;
    this.busy = false;
    const type = this.start.plan[this.qIndex];
    this.level = this.start.levelOf(type);
    this.question = makeQuestion(type, this.level);
    this.showLevel(MAX_LEVELS[type]);
    this.buildPrompt(this.question);
    this.buildChoices(this.question);
    this.time.delayedCall(300, () => this.ask());
    if (this.question.flip) this.hideAfterLook(6000, 'おなじ えは どれと どれかな？');
  }

  /** いまの問題のレベル：スピーカーの右に「レベル 3」と、だんだん高くなる棒を出す */
  private showLevel(max: number): void {
    const g = this.add.graphics();
    g.fillStyle(0xffffff).fillRoundedRect(158, 28, 236, 48, 24);
    g.lineStyle(4, 0x93c5fd).strokeRoundedRect(158, 28, 236, 48, 24);
    for (let i = 0; i < max; i++) {
      const h = 10 + i * 5;
      g.fillStyle(i < this.level ? 0xf59e0b : 0xe2e8f0).fillRoundedRect(296 + i * 16, 67 - h, 11, h, 3);
    }
    const text = this.add
      .text(176, 52, `レベル ${this.level}`, { fontFamily: 'sans-serif', fontSize: '26px', color: '#334155', fontStyle: 'bold' })
      .setOrigin(0, 0.5);
    this.layer.add([g, text]);
  }

  private keyWords: Phaser.GameObjects.Text[] = []; // 英語の問題で、大きく出している色と乗り物の名前

  /** 問題を読む。英語の問題は、日本語のあとに英語で読む（色と乗り物の名前は、ゆっくり強く） */
  private ask(): void {
    const q = this.question;
    if (q.en && q.enKey) {
      const key = q.enKey.map((k) => k.text).join(' ');
      const lead = q.en.slice(0, q.en.indexOf(key)).trim();
      sayParts([
        { text: q.say },
        ...(q.intro ? [this.enAnswerPart()] : []),
        { text: lead, en: true }, { text: key + '?', en: true, stress: true, onStart: () => this.pulseKey() },
      ]);
    } else if (q.en) sayParts([{ text: q.say }, { text: q.en, en: true }]);
    else if (q.prompt.kind === 'sound') {
      // おとあて：読み終わってから音を鳴らす
      const sounds = q.prompt.sounds;
      const asked = q;
      sayParts([{ text: q.say }], () => {
        if (this.question === asked && this.scene.isActive()) this.playSounds(sounds);
      });
    } else if (q.flip && this.covers.some((c) => c.visible)) say('おなじ えは どれと どれかな？');
    else say(q.say);
  }

  /**
   * 英語の問題：大きなスピーカー（さわると、もういちど聞ける）と、英語の問題文。
   * 音が出せないときにも分かるように文を出し、色と乗り物の名前は大きく出す
   */
  private listenPrompt(q: Question): void {
    this.keyWords = [];
    const left = 250;
    const right = 1030;
    const bubble = this.add.graphics();
    bubble.fillStyle(0xffffff).fillRoundedRect(left, 122, right - left, 172, 40);
    bubble.lineStyle(8, 0x6366f1).strokeRoundedRect(left, 122, right - left, 172, 40);
    const big = this.add.image(left + 95, 208, 'speaker').setScale(1.5).setInteractive({ useHandCursor: true });
    big.on('pointerup', () => {
      this.bounce(big);
      this.ask();
    });
    const tag = this.add
      .text(left + 210, 124, 'English', {
        fontFamily: 'sans-serif',
        fontSize: '26px',
        color: '#ffffff',
        fontStyle: 'bold',
        backgroundColor: '#6366f1',
        padding: { x: 14, y: 4 },
      })
      .setOrigin(0, 0.5);
    this.layer.add([bubble, big, tag]);
    if (q.hint) this.showHint(q.hint);
    if (!q.en) return;
    const key = q.enKey ?? [];
    const keyText = key.map((k) => k.text).join(' ');
    const lead = keyText ? q.en.slice(0, q.en.indexOf(keyText)).trim() : q.en;
    const areaL = left + 190;
    const areaW = right - 40 - areaL;
    const cx = areaL + areaW / 2;
    const leadText = this.add
      .text(cx, keyText ? 170 : 208, lead, { fontFamily: 'sans-serif', fontSize: '38px', color: '#334155', fontStyle: 'bold' })
      .setOrigin(0.5);
    if (leadText.width > areaW) leadText.setScale(areaW / leadText.width);
    this.layer.add(leadText);
    if (!keyText) return;
    // 色と乗り物の名前：大きく太く。文字の色で答えが分からないように、どれも同じ色にする
    const words = key.map((k, i) => {
      const last = i === key.length - 1;
      return this.add
        .text(0, 236, k.text + (last ? '?' : ''), { fontFamily: 'sans-serif', fontSize: '70px', fontStyle: 'bold', color: '#4f46e5' })
        .setOrigin(0.5);
    });
    const gap = 24;
    const total = words.reduce((w, t) => w + t.width, 0) + gap * (words.length - 1);
    const k = Math.min(1, areaW / total);
    let x = cx - (total * k) / 2;
    for (const t of words) {
      t.setScale(k);
      t.x = x + (t.width * k) / 2;
      x += (t.width + gap) * k;
      t.setData('k', k);
    }
    // ことばの下に線を引いて、さらに目立たせる
    const line = this.add.graphics();
    line.fillStyle(0xc7d2fe).fillRoundedRect(cx - (total * k) / 2 - 8, 268, total * k + 16, 10, 5);
    this.layer.add(line);
    this.layer.add(words);
    this.keyWords = words;
  }

  /** 英語の問題のヒント：右に、かげの絵を出す */
  private showHint(key: string): void {
    const x = 1140;
    const c = this.add.container(x, 208);
    const g = this.add.graphics();
    g.fillStyle(0xffffff).fillRoundedRect(-92, -86, 184, 172, 26);
    g.lineStyle(6, 0xa5b4fc).strokeRoundedRect(-92, -86, 184, 172, 26);
    const img = this.add.image(0, 0, key).setTintFill(0x334155);
    img.setScale(Math.min(150 / img.width, 130 / img.height));
    c.add([g, img]).setScale(0.3);
    this.layer.add(c);
    this.tweens.add({ targets: c, scale: 1, duration: 300, ease: 'Back.easeOut' });
  }

  /** 色と乗り物の名前を読むときに、画面のことばも ぴょんと動かす */
  private pulseKey(): void {
    for (const t of this.keyWords) {
      if (!t.active) continue;
      const k = (t.getData('k') as number) ?? 1;
      this.tweens.killTweensOf(t);
      t.setScale(k);
      this.tweens.add({ targets: t, scale: k * 1.18, duration: 220, yoyo: true, repeat: 1 });
    }
  }

  /** 正解（2回まちがえたとき）に読む英語の名前。ゆっくり強く読み、画面のことばも動かす */
  private enAnswerPart(): { text: string; en: boolean; stress: boolean; onStart: () => void } {
    return { text: this.question.enAnswer ?? '', en: true, stress: !this.question.enPlain, onStart: () => this.pulseKey() };
  }

  /** 音を順に鳴らす。1つめが鳴り終わってから、少しあけて2つめ */
  private playSounds(names: SoundName[]): void {
    this.soundTimer?.remove();
    sfx[names[0]]();
    if (names.length > 1) this.soundTimer = this.time.delayedCall(2700, () => this.playSounds(names.slice(1)));
  }

  private buildPrompt(q: Question): void {
    const p = q.prompt;
    if (p.kind === 'pair' || p.kind === 'size' || p.kind === 'odd') return; // 選択肢だけを大きく並べる
    if (p.kind === 'road') {
      this.road = new RoadRun(this, this.layer, p.maze, p.vehicle, p.friend, 16 + this.level * 4, {
        // 正しい道を光らせたら、「1回でできた」には数えない
        onHint: () => this.attempts++,
        onGoal: (house) => this.succeed([house]),
      });
      return;
    }
    if (p.kind === 'quarter') {
      this.quarterPrompt(p.key, p.gap);
      return;
    }
    if (p.kind === 'pattern') {
      // 並びと、「？」の枠（5段目は並びの途中、ほかは最後）
      const n = p.items.length + 1;
      const step = Math.min(150, 1060 / n);
      const x0 = 640 - ((n - 1) * step) / 2;
      const frame = this.add.graphics();
      frame.fillStyle(0xffffff).fillRoundedRect(x0 - step / 2 - 10, 120, n * step + 20, 180, 26);
      frame.lineStyle(6, 0x34d399).strokeRoundedRect(x0 - step / 2 - 10, 120, n * step + 20, 180, 26);
      const qx = x0 + p.gap * step;
      frame.fillStyle(0xfef9c3).fillRoundedRect(qx - step / 2 + 8, 135, step - 16, 150, 18);
      frame.lineStyle(5, 0xfacc15).strokeRoundedRect(qx - step / 2 + 8, 135, step - 16, 150, 18);
      this.layer.add(frame);
      p.items.forEach((item, i) => {
        const c = this.add.container(x0 + (i < p.gap ? i : i + 1) * step, 205);
        this.drawChoice(c, item, (step / 230) * 0.95);
        this.layer.add(c);
      });
      const qmark = this.add
        .text(qx, 210, '？', { fontFamily: 'sans-serif', fontSize: '72px', color: '#ca8a04', fontStyle: 'bold' })
        .setOrigin(0.5);
      this.layer.add(qmark);
      return;
    }
    if (p.kind === 'order') {
      // 1列の道に並べる。右がまえ（乗り物は右を向いている）
      const n = p.keys.length;
      const step = 170;
      const x0 = 640 - ((n - 1) * step) / 2 - 40;
      const road = this.add.graphics();
      road.fillStyle(0x94a3b8).fillRoundedRect(x0 - 110, 238, n * step + 200, 30, 12);
      road.fillStyle(0xffffff);
      for (let x = x0 - 90; x < x0 + n * step + 70; x += 60) road.fillRect(x, 250, 30, 6);
      // まえの旗
      const fx = x0 + (n - 1) * step + 120;
      road.fillStyle(0x64748b).fillRect(fx - 3, 130, 6, 110);
      road.fillStyle(0xef4444).fillTriangle(fx + 3, 132, fx + 60, 152, fx + 3, 172);
      this.layer.add(road);
      const label = (x: number, text: string, color: string) =>
        this.add
          .text(x, 295, text, { fontFamily: 'sans-serif', fontSize: '34px', color, fontStyle: 'bold', stroke: '#ffffff', strokeThickness: 6 })
          .setOrigin(0.5);
      this.layer.add(label(fx, 'まえ', '#dc2626'));
      if (p.back) this.layer.add(label(x0 - 80, 'うしろ', '#475569'));
      p.keys.forEach((key, i) => {
        this.layer.add(this.add.image(x0 + i * step, 205, key).setScale(1.15));
      });
      return;
    }
    if (p.kind === 'half') {
      // 左半分の絵と、右側の「？」の枠
      const frame = this.add.graphics();
      frame.fillStyle(0xffffff).fillRoundedRect(440, 115, 400, 190, 26);
      frame.lineStyle(6, 0xf472b6).strokeRoundedRect(440, 115, 400, 190, 26);
      frame.fillStyle(0xfdf2f8).fillRoundedRect(646, 130, 174, 160, 18);
      frame.lineStyle(4, 0xf472b6).strokeRoundedRect(646, 130, 174, 160, 18);
      this.layer.add(frame);
      const c = this.add.container(640, 215);
      this.drawChoice(c, p.item, 1.05);
      this.layer.add(c);
      const qmark = this.add
        .text(733, 210, '？', { fontFamily: 'sans-serif', fontSize: '72px', color: '#db2777', fontStyle: 'bold' })
        .setOrigin(0.5);
      this.layer.add(qmark);
      return;
    }
    if (p.kind === 'sound') {
      // おとあて：大きなスピーカーをさわると、音だけもう一度
      const bubble = this.add.graphics();
      bubble.fillStyle(0xffffff).fillRoundedRect(490, 130, 300, 150, 40);
      bubble.lineStyle(8, 0xf59e0b).strokeRoundedRect(490, 130, 300, 150, 40);
      const big = this.add.image(580, 205, 'speaker').setScale(1.6).setInteractive({ useHandCursor: true });
      big.on('pointerup', () => {
        this.bounce(big);
        this.playSounds(p.sounds);
      });
      const label = this.add
        .text(p.sounds.length > 1 ? 720 : 705, 205, p.sounds.length > 1 ? 'ふたつ' : 'おと', { fontFamily: 'sans-serif', fontSize: p.sounds.length > 1 ? '34px' : '48px', color: '#d97706', fontStyle: 'bold' })
        .setOrigin(0.5);
      this.layer.add([bubble, big, label]);
      return;
    }
    if (p.kind === 'maze') {
      this.mazePrompt(q, p);
      return;
    }
    if (p.kind === 'diff') {
      // お手本：下の選択肢と同じ並びで、上に小さめに描く
      const layout = this.choiceLayout(p.items.length, 1);
      const left = layout[0].x - layout[0].w / 2 - 16;
      const right = layout[layout.length - 1].x + layout[0].w / 2 + 16;
      const frame = this.add.graphics();
      frame.fillStyle(0xfef9c3).fillRoundedRect(left, 134, right - left, 170, 24);
      frame.lineStyle(6, 0xfacc15).strokeRoundedRect(left, 134, right - left, 170, 24);
      this.layer.add(frame);
      p.items.forEach((item, i) => {
        const c = this.add.container(layout[i].x, 214);
        this.drawChoice(c, item, layout[i].k * 0.75);
        this.layer.add(c);
      });
      // 上と下をつなぐ矢印
      const arrow = this.add.graphics();
      arrow.fillStyle(0xfacc15).fillTriangle(620, 318, 660, 318, 640, 342);
      this.layer.add(arrow);
      return;
    }
    if (p.kind === 'match') {
      // なかまの絵：まんなかに大きく。となりに「？」の建物（乗り物）の枠
      const panel = this.add.graphics();
      panel.fillStyle(0xffffff).fillRoundedRect(400, 110, 480, 200, 30);
      panel.lineStyle(6, 0xa78bfa).strokeRoundedRect(400, 110, 480, 200, 30);
      panel.lineStyle(5, 0xa78bfa).strokeRoundedRect(670, 140, 170, 140, 20);
      panel.fillStyle(0xa78bfa).fillCircle(615, 210, 16);
      this.layer.add(panel);
      const img = this.add.image(510, 215, p.key).setScale(BUILDINGS.includes(p.key) ? 1.5 : 1.8);
      const qmark = this.add
        .text(755, 210, '？', { fontFamily: 'sans-serif', fontSize: '80px', color: '#7c3aed', fontStyle: 'bold' })
        .setOrigin(0.5);
      this.layer.add([img, qmark]);
      return;
    }
    if (p.kind === 'listen') {
      this.listenPrompt(q);
      return;
    }
    if (p.kind === 'color') {
      const bx = p.vehicle ? 560 : 640;
      const blob = this.add.graphics();
      blob.fillStyle(0x000000, 0.1).fillCircle(bx + 4, 196, 72);
      blob.fillStyle(p.color).fillCircle(bx, 190, 72);
      blob.lineStyle(10, 0xffffff).strokeCircle(bx, 190, 72);
      this.layer.add(blob);
      if (p.vehicle) {
        // 「あかい バス」：色と、乗り物の形の2つを見せる
        const shape = this.add.image(750, 200, p.vehicle).setScale(1.8).setTintFill(0x64748b);
        this.layer.add(shape);
      }
      return;
    }

    if (p.kind === 'count' && p.arriving > 0) {
      this.arrivingPrompt(p.key, p.n, p.arriving);
      return;
    }
    if (p.kind === 'count' && p.leaving > 0) {
      this.leavingPrompt(p.key, p.n, p.leaving);
      return;
    }
    if (p.kind === 'count') {
      const spacing = Math.min(130, 1000 / p.n);
      const x0 = 640 - (spacing * (p.n - 1)) / 2;
      for (let i = 0; i < p.n; i++) {
        const img = this.add.image(x0 + i * spacing, 205, p.key).setScale(1.25).setInteractive();
        // 指でさわると、ひとつずつ数えてくれる
        img.on('pointerup', () => this.countTap(img));
        this.layer.add(img);
      }
      return;
    }

    if (p.kind === 'peep') {
      this.peepPrompt(p.key);
      return;
    }

    const shade = (key: string, x: number, w: number, h: number) => {
      const img = this.add.image(x, 208, key).setTintFill(0x334155);
      img.setScale(Math.min(w / img.width, h / img.height));
      this.layer.add(img);
      return img;
    };
    if (p.also) {
      // 2つを少しずらして重ねる。重なった所だけ こくなる
      shade(p.key, 640 - 62, 250, 170).setAlpha(0.72);
      shade(p.also, 640 + 62, 250, 170).setAlpha(0.72);
      return;
    }
    // 横向きにすると高さと幅が入れかわるので、少し小さくする
    const img = shade(p.key, 640, p.turn && p.turn !== 180 ? 190 : 280, 180).setAngle(p.turn ?? 0);
    if (p.cloud) {
      // 4割くらいを雲でかくす
      const side = Math.random() < 0.5 ? -1 : 1;
      const cloud = this.add.graphics();
      cloud.fillStyle(0xffffff);
      for (const [dx, dy, r] of [
        [0, 0, 62],
        [45, -30, 48],
        [55, 35, 50],
        [-35, 40, 44],
        [-30, -38, 42],
      ]) {
        cloud.fillCircle(640 + side * img.displayWidth * 0.32 + dx * 0.85, 205 + dy * 0.85, r * 0.8);
      }
      this.layer.add(cloud);
    }
  }

  /**
   * のぞきあな：暗い板に まるい窓があいていて、窓が ゆっくり動く。その下の絵が、窓の所だけ見える。
   * 板は大きめに作っておき、はみ出した分を切り取りながら動かす
   */
  private peepPrompt(key: string): void {
    const W = 330;
    const H = 200;
    const HOLE = 46;
    const cx = 640;
    const cy = 208;
    const tex = 'peep-board';
    if (!this.textures.exists(tex)) {
      const canvas = this.textures.createCanvas(tex, W * 2, H * 2)!;
      const ctx = canvas.getContext();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, W * 2, H * 2);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.beginPath();
      ctx.arc(W, H, HOLE, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#facc15';
      ctx.stroke();
      canvas.refresh();
    }
    const paper = this.add.rectangle(cx, cy, W - 4, H - 4, 0xffffff);
    const img = this.add.image(cx, cy, key);
    img.setScale(Math.min((W - 40) / img.width, (H - 26) / img.height));
    const board = this.add.image(cx, cy, tex);
    const frame = this.add.graphics();
    frame.lineStyle(8, 0x64748b).strokeRoundedRect(cx - W / 2 - 2, cy - H / 2 - 2, W + 4, H + 4, 10);
    this.layer.add([paper, img, board, frame]);
    // 絵のある所を、左右に行ったり来たりしながら上下にもゆれる
    const rx = Math.min(W / 2 - HOLE, img.displayWidth / 2 - HOLE * 0.6);
    const ry = Math.min(H / 2 - HOLE, img.displayHeight / 2 - HOLE * 0.5);
    const move = { t: Math.random() * Math.PI * 2 };
    const place = () => {
      if (!board.active) return;
      const dx = Math.cos(move.t) * rx;
      const dy = Math.sin(move.t * 2) * ry * 0.8;
      board.setPosition(cx + dx, cy + dy).setCrop(W / 2 - dx, H / 2 - dy, W, H);
    };
    place();
    const tween = this.tweens.add({ targets: move, t: move.t + Math.PI * 2, duration: 11000, repeat: -1, onUpdate: place });
    board.once('destroy', () => tween.remove());
  }

  /**
   * せんたどり：上の乗り物から、下の選択肢の枠まで線を引く。
   * 線は途中で左右にふれて、ほかの線と交わる。
   */
  private mazePrompt(q: Question, p: Extract<Question['prompt'], { kind: 'maze' }>): void {
    const layout = this.choiceLayout(q.choices.length, 1);
    // 5本のときは左はしが スピーカーに近いので、少し下げる
    const cy = p.keys.length > 4 ? 172 : 140;
    const top = cy + 42;
    const bottom = layout[0].y - layout[0].h / 2 - 2;
    const lineColors = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b]; // 色ちがいの線は3本まで
    const left = layout[0].x - layout[0].w / 2;
    const right = layout[layout.length - 1].x + layout[0].w / 2;
    const g = this.add.graphics();
    p.keys.forEach((_, i) => {
      const x0 = layout[i].x;
      const x1 = layout[p.to[i]].x;
      // 途中の点：wiggle が大きいほど、左右に大きくふれる
      const mids = 1 + p.wiggle;
      const pts = [new Phaser.Math.Vector2(x0, top)];
      for (let k = 1; k <= mids; k++) {
        const t = k / (mids + 1);
        const base = x0 + (x1 - x0) * t;
        const swing = p.wiggle ? (Math.random() - 0.5) * (right - left) * (p.wiggle === 2 ? 0.28 : 0.18) : 0;
        pts.push(new Phaser.Math.Vector2(Phaser.Math.Clamp(base + swing, left + 20, right - 20), top + (bottom - top) * t));
      }
      pts.push(new Phaser.Math.Vector2(x1, bottom));
      const curve = new Phaser.Curves.Spline(pts);
      const color = p.colored ? lineColors[i % lineColors.length] : 0x64748b;
      g.lineStyle(16, 0xffffff);
      curve.draw(g, 64);
      g.lineStyle(9, color);
      curve.draw(g, 64);
    });
    this.layer.add(g);
    p.keys.forEach((key, i) => {
      const bg = this.add.circle(layout[i].x, cy, 52, 0xffffff).setStrokeStyle(5, 0x93c5fd);
      this.layer.add([bg, this.add.image(layout[i].x, cy, key).setScale(0.95)]);
    });
  }

  /**
   * たし算の問題（あとから何台か来る）。はじめからいた車は青い枠、
   * あとから来た車は「＋」のあとの黄色い枠に入れて、ふえた分が見て分かるようにする。
   */
  private arrivingPrompt(key: string, n: number, late: number): void {
    const before = n - late;
    const spacing = 100;
    const boxA = spacing * (before - 1) + 96 + 40;
    const boxB = spacing * (late - 1) + 96 + 40;
    const plus = 70;
    const left = 640 - (boxA + plus + boxB) / 2;
    const y = 205;
    const g = this.add.graphics();
    g.fillStyle(0xffffff, 0.9).fillRoundedRect(left, y - 62, boxA, 124, 20);
    g.lineStyle(6, 0x3b82f6).strokeRoundedRect(left, y - 62, boxA, 124, 20);
    const bx = left + boxA + plus;
    g.fillStyle(0xfffbeb, 0.95).fillRoundedRect(bx, y - 62, boxB, 124, 20);
    g.lineStyle(6, 0xf59e0b).strokeRoundedRect(bx, y - 62, boxB, 124, 20);
    // ＋のしるし
    const px = left + boxA + plus / 2;
    g.fillStyle(0x22c55e).fillRoundedRect(px - 22, y - 7, 44, 14, 6).fillRoundedRect(px - 7, y - 22, 14, 44, 6);
    this.layer.add(g);

    const x0 = left + 20 + 48;
    for (let i = 0; i < before; i++) {
      const img = this.add.image(x0 + i * spacing, y + 4, key).setInteractive();
      img.on('pointerup', () => this.countTap(img));
      this.layer.add(img);
    }
    // 枠の下に、それぞれの台数を数字で出す（「3 ＋ 2」のように読める）。来た分の数字は、車が来てから出す
    const digit = (x: number, text: string, color: string) =>
      this.add
        .text(x, y + 112, text, { fontFamily: 'sans-serif', fontSize: '60px', color, fontStyle: 'bold', stroke: '#ffffff', strokeThickness: 8 })
        .setOrigin(0.5);
    const plus2 = this.add.graphics();
    plus2.fillStyle(0x16a34a).fillRoundedRect(px - 18, y + 106, 36, 12, 5).fillRoundedRect(px - 6, y + 94, 12, 36, 5);
    this.layer.add([digit(left + boxA / 2, String(before), '#2563eb'), plus2]);
    const lateDigit = digit(bx + boxB / 2, String(late), '#d97706').setScale(0);
    this.layer.add(lateDigit);
    this.tweens.add({ targets: lateDigit, scale: 1, duration: 350, delay: 2600 + (late - 1) * 500 + 1000, ease: 'Back.easeOut' });

    // あとから来る車は、1台ずつ順に黄色い枠に走りこむ
    const bx0 = bx + 20 + 48;
    for (let k = 0; k < late; k++) {
      const img = this.add.image(1400, y + 4, key).setInteractive();
      img.on('pointerup', () => this.countTap(img));
      this.layer.add(img);
      const delay = 2600 + k * 500;
      this.tweens.add({ targets: img, x: bx0 + k * spacing, duration: 1000, delay, ease: 'Cubic.easeOut' });
      this.time.delayedCall(delay, () => sfx.honk());
      this.time.delayedCall(delay + 1000, () => this.tweens.add({ targets: img, scale: 1.2, duration: 160, yoyo: true, repeat: 1 }));
    }
  }

  /** ひき算の問題：1列に並んだ車のうち、右の何台かが走って帰る。帰った所には点線の枠が残る */
  private leavingPrompt(key: string, n: number, leaving: number): void {
    const before = n + leaving;
    const spacing = Math.min(130, 1000 / before);
    const x0 = 640 - (spacing * (before - 1)) / 2;
    const y = 195;
    const digit = (x: number, text: string, color: string) =>
      this.add
        .text(x, 310, text, { fontFamily: 'sans-serif', fontSize: '60px', color, fontStyle: 'bold', stroke: '#ffffff', strokeThickness: 8 })
        .setOrigin(0.5);
    // 「5 − 2」。帰った分の数字は、車が帰ってから出す
    const minus = this.add.graphics();
    minus.fillStyle(0xdc2626).fillRoundedRect(622, 304, 36, 12, 5);
    const late = digit(710, String(leaving), '#d97706');
    this.layer.add([digit(570, String(before), '#2563eb'), minus.setAlpha(0), late.setAlpha(0)]);
    for (let i = 0; i < before; i++) {
      const x = x0 + i * spacing;
      const img = this.add.image(x, y, key).setScale(1.2);
      if (i < n) {
        // 指でさわると、のこりを数えられる
        img.setInteractive().on('pointerup', () => this.countTap(img));
        this.layer.add(img);
        continue;
      }
      const slot = this.add.graphics().setAlpha(0);
      slot.lineStyle(4, 0x94a3b8);
      const w = spacing - 14;
      for (let k = 0; k < 8; k++) {
        const dx = -w / 2 + (k * w) / 8 + 3;
        slot.lineBetween(x + dx, y - 48, x + dx + w / 16, y - 48).lineBetween(x + dx, y + 48, x + dx + w / 16, y + 48);
      }
      for (let k = 0; k < 6; k++) {
        const dy = -45 + k * 16;
        slot.lineBetween(x - w / 2, y + dy, x - w / 2, y + dy + 9).lineBetween(x + w / 2, y + dy, x + w / 2, y + dy + 9);
      }
      this.layer.add([slot, img]);
      // 右の車から1台ずつ
      const delay = 2800 + (before - 1 - i) * 650;
      this.tweens.add({ targets: img, x: 1400, duration: 1100, delay, ease: 'Cubic.easeIn' });
      this.tweens.add({ targets: slot, alpha: 1, duration: 300, delay: delay + 500 });
      this.time.delayedCall(delay, () => sfx.honk());
    }
    this.tweens.add({ targets: [minus, late], alpha: 1, duration: 300, delay: 2800 + leaving * 650 + 600 });
  }

  /** 4つに分けた絵。gap 番目だけ「？」にする */
  private quarterPrompt(key: string, gap: number): void {
    const src = this.textures.get(key).getSourceImage();
    const s = 200 / src.height;
    const w = (src.width * s) / 2;
    const h = 100;
    const cy = 208;
    const frame = this.add.graphics();
    frame.fillStyle(0xffffff).fillRoundedRect(640 - w - 26, cy - h - 18, w * 2 + 52, h * 2 + 36, 26);
    frame.lineStyle(6, 0xf472b6).strokeRoundedRect(640 - w - 26, cy - h - 18, w * 2 + 52, h * 2 + 36, 26);
    this.layer.add(frame);
    for (let q = 0; q < 4; q++) {
      const x = 640 + (q % 2 ? 1 : -1) * (w / 2 + 3);
      const y = cy + (q > 1 ? 1 : -1) * (h / 2 + 3);
      if (q === gap) {
        const hole = this.add.graphics();
        hole.fillStyle(0xfce7f3).fillRect(x - w / 2, y - h / 2, w, h);
        hole.lineStyle(4, 0xf472b6).strokeRect(x - w / 2, y - h / 2, w, h);
        const mark = this.add
          .text(x, y, '？', { fontFamily: 'sans-serif', fontSize: '64px', color: '#db2777', fontStyle: 'bold' })
          .setOrigin(0.5);
        this.layer.add([hole, mark]);
      } else this.layer.add(this.quarterImage(key, q, x, y, s));
    }
  }

  /** 絵を4つに分けた q 番目を、まんなかが x, y に来るように描く */
  private quarterImage(key: string, q: number, x: number, y: number, s: number): Phaser.GameObjects.Image {
    const img = this.add.image(0, 0, key).setScale(s);
    const w = img.width / 2;
    const h = img.height / 2;
    const right = q % 2;
    const low = q > 1 ? 1 : 0;
    return img.setCrop(right * w, low * h, w, h).setPosition(x + (right ? -1 : 1) * (w / 2) * s, y + (low ? -1 : 1) * (h / 2) * s);
  }

  private countTap(img: Phaser.GameObjects.Image): void {
    this.bounce(img);
    let n = this.counted.get(img);
    if (n === undefined) {
      n = this.counted.size + 1;
      this.counted.set(img, n);
      const badge = this.add.container(img.x, img.y - 70);
      const bg = this.add.circle(0, 0, 22, 0xf97316).setStrokeStyle(4, 0xffffff);
      const t = this.add
        .text(0, 0, String(n), { fontFamily: 'sans-serif', fontSize: '28px', color: '#ffffff', fontStyle: 'bold' })
        .setOrigin(0.5);
      badge.add([bg, t]);
      this.layer.add(badge);
    }
    say(String(n));
  }

  /** 選択肢の場所と大きさ。数が多いと小さくし、rows 段に分ける */
  private choiceLayout(n: number, rows: number): { x: number; y: number; w: number; h: number; k: number }[] {
    const perRow = Math.ceil(n / rows);
    const gap = rows > 1 ? 26 : 40;
    const w = Math.min(230, (1180 - (perRow - 1) * gap) / perRow);
    const h = rows > 1 ? 200 : 220;
    const k = Math.min(w / 230, h / 220);
    const ys = rows > 1 ? [300, 525] : [505];
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, n - row * perRow);
      const col = i - row * perRow;
      const x0 = 640 - ((inRow - 1) * (w + gap)) / 2;
      return { x: x0 + col * (w + gap), y: ys[row], w, h, k };
    });
  }

  private buildChoices(q: Question): void {
    const layout = this.choiceLayout(q.choices.length, q.rows ?? 1);
    q.choices.forEach((choice, i) => {
      const { x, y, w, h, k } = layout[i];
      const c = this.add.container(x, y);
      const bg = this.add.graphics();
      bg.fillStyle(0x000000, 0.1).fillRoundedRect(-w / 2 + 4, -h / 2 + 6, w, h, 22);
      bg.fillStyle(0xffffff).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
      bg.lineStyle(6, 0x93c5fd).strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
      c.add(bg);
      this.drawChoice(c, choice, k);
      c.setSize(w, h).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => this.onChoice(i));
      if (q.flip) {
        // うらの面（はじめは見えない）
        const back = this.add.graphics();
        back.fillStyle(0x60a5fa).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
        back.lineStyle(6, 0x2563eb).strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
        back.lineStyle(5, 0xbfdbfe).strokeRoundedRect(-w / 2 + 16, -h / 2 + 16, w - 32, h - 32, 14);
        const cover = this.add.container(0, 0, [back, this.add.image(0, 0, 'star').setScale(0.7)]).setVisible(false);
        c.add(cover);
        this.covers.push(cover);
      }
      this.layer.add(c);
      this.choiceViews.push(c);
    });
  }

  private drawChoice(c: Phaser.GameObjects.Container, choice: Choice, k = 1): void {
    if (choice.kind === 'thing' && choice.quarter !== undefined) {
      const src = this.textures.get(choice.key).getSourceImage();
      const s = Math.min(370 / src.width, 330 / src.height) * k;
      const [w, h] = [(src.width * s) / 2, (src.height * s) / 2];
      const edge = this.add.graphics();
      edge.lineStyle(4, 0xf9a8d4).strokeRect(-w / 2, -h / 2, w, h);
      c.add([this.quarterImage(choice.key, choice.quarter, 0, 0, s), edge]);
    } else if (choice.kind === 'vehicle' || choice.kind === 'thing') {
      const key = choice.kind === 'vehicle' ? coloredVehicle(this, choice.vehicle, choice.color) : choice.key;
      const base = choice.kind === 'thing' && BUILDINGS.includes(choice.key) ? 1.5 : 1.8;
      const img = this.add.image(0, 10 * k, key);
      // なかまの車や動物は 絵の大きさがまちまちなので、枠に合わせる
      const fit = /^[vac]-/.test(key) ? Math.min(190 / img.width, 150 / img.height) : base;
      const s = fit * k * (choice.scale ?? 1);
      img.setScale(s);
      if (choice.half) {
        // 半分だけ見せる。左半分は中心の左に、右半分は枠のまんなかに来るようにずらす
        const w = img.frame.width;
        const h = img.frame.height;
        if (choice.half === 'left') img.setCrop(0, 0, w / 2, h);
        else img.setCrop(w / 2, 0, w / 2, h).setX((-w * s) / 4);
      }
      c.add(img);
    } else if (choice.kind === 'scene') {
      this.drawScene(c, choice, k);
    } else if (choice.kind === 'group') {
      this.drawGroup(c, choice, k);
    } else {
      // 数は、点（さわって数えられる量）と数字の両方で見せる
      const perRow = 5;
      const rows = Math.ceil(choice.n / perRow);
      for (let k = 0; k < choice.n; k++) {
        const row = Math.floor(k / perRow);
        const inRow = row === rows - 1 ? choice.n - row * perRow : perRow;
        const col = k % perRow;
        const x = (col - (inRow - 1) / 2) * 36;
        const y = -55 + row * 36 - ((rows - 1) * 36) / 2;
        c.add(this.add.circle(x, y, 14, 0xf97316));
      }
      c.add(
        this.add
          .text(0, 55, String(choice.n), {
            fontFamily: 'sans-serif',
            fontSize: '72px',
            color: '#334155',
            fontStyle: 'bold',
          })
          .setOrigin(0.5),
      );
    }
  }

  /** 英語の短い文の絵：乗っている・持っている・ならんでいる */
  private drawScene(c: Phaser.GameObjects.Container, s: Extract<Choice, { kind: 'scene' }>, k: number): void {
    const put = (key: string, x: number, y: number, w: number, h: number) => {
      const img = this.add.image(x * k, y * k, key);
      img.setScale(Math.min(w / img.width, h / img.height) * k);
      c.add(img);
    };
    const [a, b] = s.keys;
    if (s.pose === 'ride') {
      put(b, 0, 48, 175, 118);
      put(a, -4, -46, 130, 104);
    } else if (s.pose === 'hold') {
      put(a, -16, -12, 185, 158);
      put(b, 58, 50, 92, 92);
    } else {
      put(a, 0, -50, 140, 92);
      put(b, 0, 50, 140, 92);
    }
  }

  /** 同じ絵を n こ。大きさのちがいが ひと目で分かるようにする */
  private drawGroup(c: Phaser.GameObjects.Container, s: Extract<Choice, { kind: 'group' }>, k: number): void {
    const key = s.color === undefined ? s.key : coloredVehicle(this, s.key as 'car' | 'bus', s.color);
    const one = s.n === 1;
    const size = (s.size === 'big' ? (one ? 185 : 104) : s.size === 'small' ? (one ? 76 : 54) : 68) * k;
    const top = s.n <= 2 ? s.n : Math.ceil(s.n / 2);
    for (let i = 0; i < s.n; i++) {
      const row = i < top ? 0 : 1;
      const inRow = row ? s.n - top : top;
      const col = row ? i - top : i;
      const x = (col - (inRow - 1) / 2) * (size + 4 * k);
      const y = s.n <= 2 ? 0 : (row - 0.5) * size * 0.95;
      const img = this.add.image(x, y, key);
      img.setScale(Math.min(size / img.width, size / img.height));
      c.add(img);
    }
  }

  private onChoice(i: number): void {
    if (this.busy || this.hold) return;
    if (this.question.seq) {
      this.onSeqChoice(i, this.question.seq);
      return;
    }
    if (this.question.pair) {
      this.onPairChoice(i);
      return;
    }
    const view = this.choiceViews[i];
    if (i !== this.question.answer) {
      this.attempts++;
      this.wiggle(view);
      sfx.soft();
      if (this.attempts === 1) {
        const q = this.question;
        if (q.lateHint) this.showHint(q.lateHint);
        if (q.retry) sayParts([{ text: 'おしいね。もういちど' }, ...q.retry.map((text) => ({ text, en: true, stress: true }))]);
        else if (q.enPlain && q.en) sayParts([{ text: 'おしいね。もういちど' }, { text: q.en, en: true }]);
        else say('おしいね。もういちど');
      } else {
        // 2回まちがえたら、正解を光らせて教える
        if (this.question.enAnswer) sayParts([{ text: 'これだよ' }, this.enAnswerPart()]);
        else say('これだよ');
        const right = this.choiceViews[this.question.answer];
        this.tweens.add({ targets: right, scale: 1.08, duration: 380, yoyo: true, repeat: -1 });
      }
      return;
    }

    this.succeed([view]);
  }

  /**
   * 順番にさわる問題（おおきさくらべ・おとあての5段目）：合っていれば番号がつく。
   * 2回まちがえると、つぎにさわる物が光る
   */
  private onSeqChoice(i: number, seq: number[]): void {
    if (seq.indexOf(i) >= 0 && seq.indexOf(i) < this.seqDone) return; // もう さわった物
    const view = this.choiceViews[i];
    const showNext = () => {
      const next = this.choiceViews[seq[this.seqDone]];
      this.tweens.killTweensOf(next);
      next.setScale(1).setAngle(0);
      this.tweens.add({ targets: next, scale: 1.08, duration: 380, yoyo: true, repeat: -1 });
    };
    if (i !== seq[this.seqDone]) {
      this.attempts++;
      this.wiggle(view);
      sfx.soft();
      if (this.attempts === 1) say('おしいね。もういちど');
      else {
        say('つぎは これだよ');
        showNext();
      }
      return;
    }
    this.seqDone++;
    const badge = this.add.container(-view.width / 2 + 22, -view.height / 2 + 22, [
      this.add.circle(0, 0, 28, 0xf97316).setStrokeStyle(5, 0xffffff),
      this.add
        .text(0, 0, String(this.seqDone), { fontFamily: 'sans-serif', fontSize: '36px', color: '#ffffff', fontStyle: 'bold' })
        .setOrigin(0.5),
    ]);
    view.add(badge);
    if (this.seqDone === seq.length) {
      this.succeed(seq.map((k) => this.choiceViews[k]));
      return;
    }
    sfx.select();
    this.bounceView(view);
    say(String(this.seqDone));
    if (this.attempts >= 2) showNext();
  }

  /** おぼえてめくる：wait ミリ秒 絵を見せたら、うらがえして words を言う */
  private hideAfterLook(wait: number, words: string): void {
    this.hold = true;
    const asked = this.question;
    this.time.delayedCall(wait, () => {
      if (this.question !== asked || this.busy) return;
      this.covers.forEach((_, i) => i !== this.pairFirst && this.cover(i, true));
      sfx.rotate();
      say(words);
      this.hold = false;
    });
  }

  /** うらの面を かぶせる・はずす（幅がのび縮みして、めくれたように見せる） */
  private cover(i: number, on: boolean): void {
    const c = this.covers[i];
    if (!c || c.visible === on) return;
    this.tweens.killTweensOf(c);
    if (on) {
      c.setVisible(true).setScale(0, 1);
      this.tweens.add({ targets: c, scaleX: 1, duration: 200 });
    } else this.tweens.add({ targets: c, scaleX: 0, duration: 200, onComplete: () => c.setVisible(false) });
  }

  /**
   * ペアさがし：同じ絵の1まいめを選ぶと黄色い枠がつき、2まいめを選ぶと正解。
   * ペアでない絵を選んだら「おしいね」。2回まちがえると、ペアの2まいが光る
   */
  private onPairChoice(i: number): void {
    const [a, b] = this.question.pair!;
    const view = this.choiceViews[i];
    if (this.pairFirst === i) return;
    this.cover(i, false);
    if ((i === a || i === b) && this.pairFirst === null) {
      this.pairFirst = i;
      sfx.select();
      this.bounceView(view);
      const mark = this.add.graphics();
      const w = view.width;
      const h = view.height;
      mark.lineStyle(8, 0xfacc15).strokeRoundedRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 26);
      view.add(mark);
      say('もう ひとつは どれかな？');
      return;
    }
    if ((i === a || i === b) && this.pairFirst !== null) {
      this.succeed([this.choiceViews[a], this.choiceViews[b]]);
      return;
    }
    this.attempts++;
    this.wiggle(view);
    sfx.soft();
    if (this.attempts === 1 && this.question.flip) {
      // もう一度ぜんぶ見せてから、うらがえす
      say('おしいね。もういちど みせるよ');
      this.covers.forEach((_, k) => this.cover(k, false));
      this.hideAfterLook(4500, 'おなじ えは どれと どれかな？');
    } else if (this.attempts === 1) {
      say('おしいね。もういちど');
    } else {
      say('これと これだよ');
      this.covers.forEach((_, k) => this.cover(k, false));
      for (const k of [a, b]) this.tweens.add({ targets: this.choiceViews[k], scale: 1.08, duration: 380, yoyo: true, repeat: -1 });
    }
  }

  private bounceView(view: Phaser.GameObjects.Container): void {
    this.tweens.killTweensOf(view);
    view.setScale(1);
    this.tweens.add({ targets: view, scale: 1.1, duration: 140, yoyo: true });
  }

  /** 正解したとき：ほめて、星を1つためて、次の問題へ */
  private succeed(views: Phaser.GameObjects.Container[]): void {
    this.busy = true;
    this.soundTimer?.remove();
    learnWords(this.question, this.attempts === 0);
    this.start.onAnswer(this.question.type, this.attempts === 0, this.level);
    for (const view of views) {
      this.tweens.killTweensOf(view);
      view.setScale(1);
      this.tweens.add({ targets: view, scale: 1.15, duration: 160, yoyo: true });
      this.burst(view.x, view.y, 0xfde047);
    }
    sfx.correct();
    const praise = Phaser.Utils.Array.GetRandom(PRAISE);
    // 英語の問題は、ほめたあとに英語の名前をもう一度
    if (this.question.enAnswer) sayParts([{ text: praise }, this.enAnswerPart()]);
    else say(praise);

    const star = this.stars[this.qIndex];
    star.setAlpha(1);
    this.tweens.add({ targets: star, scale: 0.8, duration: 180, yoyo: true });

    this.qIndex++;
    this.time.delayedCall(1400, () => {
      if (this.qIndex >= this.start.plan.length) this.clearMission();
      else this.nextQuestion();
    });
  }

  // ───────────────────────── クリアとごほうび

  private clearMission(): void {
    this.layer.removeAll(true);
    this.choiceViews = [];
    this.road = null;
    const big = this.add.image(640, 230, 'star').setScale(0.2);
    this.layer.add(big);
    this.tweens.add({ targets: big, scale: 2.2, angle: 360, duration: 700, ease: 'Back.easeOut' });
    this.burst(640, 230, 0xfacc15, 14);
    sfx.fanfare();
    if (this.start.harder && this.start.present) {
      // まちを広げる問題で、プレゼントもあるとき：箱をあけたあとに、まちが広がる。
      // プレゼントを見たあとに閉じて なくさないように、×は消しておく
      this.closeBtn.setVisible(false);
      say('クリア！ プレゼントだよ！ さわって あけてね', true);
      this.time.delayedCall(1500, () => {
        this.tweens.add({ targets: big, y: 110, scale: 1, duration: 400 });
        this.showPresent(() => {
          this.start.onGrow?.();
          this.scene.stop();
        });
      });
      return;
    }
    if (this.start.harder) {
      // まちを広げる問題：カードの代わりに、まちが広がる
      say('クリア！ まちが ひろがるよ', true);
      this.time.delayedCall(1600, () => {
        this.start.onGrow?.();
        this.scene.stop();
      });
      return;
    }
    say('ミッション クリア！ カードを ひとつ えらんでね');

    this.time.delayedCall(1500, () => {
      this.tweens.add({ targets: big, y: 130, scale: 1.2, duration: 400 });
      this.showRewards();
    });
  }

  /** 選ぶカードを並べる。4列×2段で、左から道・線路・建物など・建物など（rewards は この順に2つずつ並んでいる） */
  private showRewards(): void {
    this.start.rewards.forEach((kind, i) => this.rewardCard(kind, 640 + (Math.floor(i / 2) - 1.5) * 270, i % 2 === 0 ? 345 : 588));
    this.busy = false;
  }

  private rewardCard(kinds: Reward, x: number, y: number): void {
    const w = 226;
    const h = 220;
    const [kind, extra] = kinds;
    const info = CARD_INFO[kind];
    const c = this.add.container(x, 900);
    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.12).fillRoundedRect(-w / 2 + 4, -h / 2 + 6, w, h, 22);
    bg.fillStyle(0xffffff).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
    bg.lineStyle(10, CATEGORY_COLOR[info.category]).strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
    c.add(bg);
    const icon = this.add.image(0, extra ? -30 : 0, iconKey(kind));
    const size = extra ? 130 : 150;
    icon.setScale(Math.min(size / icon.width, size / icon.height, 2));
    c.add(icon);
    if (extra) {
      // おまけの道・線路は「＋」と小さな絵で下に添える
      const plus = this.add.graphics();
      plus.fillStyle(0x22c55e).fillCircle(-40, 62, 22);
      plus.fillStyle(0xffffff).fillRect(-52, 58, 24, 8).fillRect(-44, 50, 8, 24);
      const small = this.add.image(30, 62, iconKey(extra)).setScale(0.7);
      c.add([plus, small]);
    }
    c.setSize(w, h).setInteractive({ useHandCursor: true });
    this.layer.add(c);
    this.tweens.add({ targets: c, y, duration: 450, ease: 'Back.easeOut', delay: 150 });
    c.on('pointerup', () => {
      if (this.busy) return;
      this.busy = true;
      // このあとプレゼントがあるときは、途中で閉じて なくさないように、×を消しておく
      if (this.start.present) this.closeBtn.setVisible(false);
      sfx.pop();
      say(extra ? `${info.name} と ${CARD_INFO[extra].name}` : info.name);
      // 選んだカードは右の手札のいちばん上へ飛んでいく
      this.tweens.add({ targets: c, x: 1125, y: 135, scale: 0.5, angle: 10, duration: 550, ease: 'Cubic.easeIn' });
      this.time.delayedCall(650, () => {
        const finish = () => {
          this.start.onReward(kinds);
          this.scene.stop();
        };
        if (!this.start.present) return finish();
        // その日の3つめの問題：選んだあとに、プレゼントの箱が出る
        this.layer.removeAll(true);
        this.time.delayedCall(500, () => say('つぎは プレゼントだよ！ さわって あけてね', true));
        this.showPresent(finish);
      });
    });
  }

  /** プレゼントの箱。さわるとあいて、中の車や建物が出てくる。もう一度さわると（しばらくたつと）カード置き場へ飛んでいく */
  private showPresent(done: () => void): void {
    const present = this.start.present!;
    const box = this.add.container(640, 900);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.12).fillRoundedRect(-120 + 6, -100 + 8, 240, 200, 20);
    g.fillStyle(0xef4444).fillRoundedRect(-120, -70, 240, 170, 18);
    g.fillStyle(0xf87171).fillRoundedRect(-136, -110, 272, 56, 16);
    g.fillStyle(0xfacc15).fillRect(-18, -110, 36, 210);
    g.fillStyle(0xfacc15).fillEllipse(-40, -122, 70, 40).fillEllipse(40, -122, 70, 40);
    g.fillStyle(0xeab308).fillCircle(0, -118, 16);
    box.add(g);
    box.setSize(300, 260).setInteractive({ useHandCursor: true });
    this.layer.add(box);
    this.tweens.add({ targets: box, y: 440, duration: 500, ease: 'Back.easeOut' });
    this.tweens.add({ targets: box, angle: 6, duration: 160, yoyo: true, repeat: -1, repeatDelay: 900, delay: 700 });
    let opened = false;
    let flown = false;
    const items: Phaser.GameObjects.Container[] = [];
    const fly = () => {
      if (flown) return;
      flown = true;
      sfx.pop();
      items.forEach((c, i) =>
        this.tweens.add({ targets: c, x: 1125, y: 135, scale: 0.3, alpha: 0.6, duration: 550, delay: i * 120, ease: 'Cubic.easeIn' }),
      );
      this.time.delayedCall(700 + items.length * 120, () => {
        items.forEach((c) => c.destroy());
        done();
      });
    };
    box.on('pointerup', () => {
      if (opened) return;
      opened = true;
      this.tweens.killTweensOf(box);
      sfx.fanfare();
      this.tweens.add({ targets: box, scale: 1.3, alpha: 0, duration: 350, onComplete: () => box.destroy() });
      this.burst(640, 440, 0xfacc15, 16);
      const n = present.items.length;
      present.items.forEach((it, i) => {
        // 4つ以上は、画面に収まるように少し小さく並べる
        const step = Math.min(330, 1240 / n);
        const x = 640 + (i - (n - 1) / 2) * step;
        const c = this.add.container(640, 440).setScale(0.2);
        const bg = this.add.graphics();
        bg.fillStyle(0xffffff).fillRoundedRect(-150, -130, 300, 260, 26);
        bg.lineStyle(10, 0xfacc15).strokeRoundedRect(-150, -130, 300, 260, 26);
        const img = this.add.image(0, -20, it.tex);
        img.setScale(Math.min(240 / img.width, 160 / img.height, 2.2));
        const name = this.add
          .text(0, 92, it.name, { fontFamily: 'sans-serif', fontSize: '28px', color: '#0f172a', fontStyle: 'bold' })
          .setOrigin(0.5);
        if (name.width > 280) name.setScale(280 / name.width);
        c.add([bg, img, name]);
        c.setSize(300, 260).setInteractive({ useHandCursor: true });
        c.on('pointerup', fly);
        this.layer.add(c);
        items.push(c);
        this.tweens.add({ targets: c, x, y: 450, scale: step / 330, duration: 500, delay: 200 + i * 150, ease: 'Back.easeOut' });
      });
      this.time.delayedCall(600, () => say(present.words, true));
      this.time.delayedCall(6000, fly);
    });
  }

  // ───────────────────────── 小物

  private burst(x: number, y: number, color: number, n = 8): void {
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const dot = this.add.circle(x, y, 9, color).setDepth(100);
      this.tweens.add({
        targets: dot,
        x: x + Math.cos(a) * 140,
        y: y + Math.sin(a) * 140,
        alpha: 0,
        scale: 0.3,
        duration: 600,
        onComplete: () => dot.destroy(),
      });
    }
  }

  private bounce(obj: Phaser.GameObjects.Image): void {
    const sx = obj.scaleX;
    const sy = obj.scaleY;
    this.tweens.killTweensOf(obj);
    obj.setScale(sx, sy);
    this.tweens.add({ targets: obj, scaleX: sx * 1.15, scaleY: sy * 0.88, duration: 110, yoyo: true });
  }

  private wiggle(obj: Phaser.GameObjects.Container): void {
    this.tweens.killTweensOf(obj);
    obj.angle = 0;
    this.tweens.add({ targets: obj, angle: 5, duration: 70, yoyo: true, repeat: 3, onComplete: () => (obj.angle = 0) });
  }
}
