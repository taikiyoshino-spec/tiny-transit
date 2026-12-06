// ミッションの画面。街の画面の上に重ねて開き、3問クリアしたらカードを1枚選んでもらう。
import Phaser from 'phaser';
import { CARD_INFO, type Reward } from './model';
import {
  PRAISE,
  QUESTIONS_PER_MISSION,
  makeQuestion,
  type Choice,
  type MissionType,
  type Progress,
  type Question,
} from './missions';
import { coloredVehicle, iconKey } from './textures';
import { say, sayParts, sfx } from './sound';

export interface MissionStart {
  type: MissionType;
  progress: Progress;
  rewards: Reward[];
  /** 1問ごとに呼ぶ。1回目で正解したかを渡し、更新後の難しさを受け取る */
  onAnswer: (firstTry: boolean) => Progress;
  onReward: (kinds: Reward) => void;
  onClose: () => void;
  /** まちを広げるための、ちょっと難しい問題。クリアするとカードの代わりに onGrow を呼ぶ */
  harder?: boolean;
  onGrow?: () => void;
}

const CATEGORY_COLOR = { track: 0x94a3b8, building: 0xf59e0b, vehicle: 0x3b82f6 };
const BUILDINGS = ['house', 'tree'];

export class MissionScene extends Phaser.Scene {
  private start!: MissionStart;
  private progress!: Progress;
  private qIndex = 0;
  private question!: Question;
  private attempts = 0;
  private busy = false;
  private layer!: Phaser.GameObjects.Container;
  private choiceViews: Phaser.GameObjects.Container[] = [];
  private stars: Phaser.GameObjects.Image[] = [];
  private counted = new Map<Phaser.GameObjects.Image, number>();

  constructor() {
    super('mission');
  }

  create(data: MissionStart): void {
    this.start = data;
    this.progress = data.progress;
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
    const close = this.add.container(1215, 62);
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
    for (let i = 0; i < QUESTIONS_PER_MISSION; i++) {
      this.stars.push(this.add.image(560 + i * 80, 52, 'star').setScale(0.55).setAlpha(0.25));
    }

    this.layer = this.add.container(0, 0);
    this.nextQuestion();
  }

  // ───────────────────────── 問題

  private nextQuestion(): void {
    this.layer.removeAll(true);
    this.choiceViews = [];
    this.counted.clear();
    this.attempts = 0;
    this.busy = false;
    this.question = makeQuestion(this.start.type, this.progress.level + (this.start.harder ? 1 : 0));
    this.buildPrompt(this.question);
    this.buildChoices(this.question);
    this.time.delayedCall(300, () => this.ask());
  }

  /** 問題を読む。英語の問題は、日本語のあとに英語で読む */
  private ask(): void {
    const q = this.question;
    if (q.en) sayParts([{ text: q.say }, { text: q.en, en: true }]);
    else say(q.say);
  }

  private buildPrompt(q: Question): void {
    const p = q.prompt;
    if (p.kind === 'listen') {
      // 英語の問題：大きなスピーカーをさわると、もういちど聞ける
      const bubble = this.add.graphics();
      bubble.fillStyle(0xffffff).fillRoundedRect(470, 130, 340, 150, 40);
      bubble.lineStyle(8, 0x6366f1).strokeRoundedRect(470, 130, 340, 150, 40);
      const big = this.add.image(560, 205, 'speaker').setScale(1.6).setInteractive({ useHandCursor: true });
      big.on('pointerup', () => {
        this.bounce(big);
        this.ask();
      });
      const label = this.add
        .text(700, 205, 'English', { fontFamily: 'sans-serif', fontSize: '40px', color: '#4f46e5', fontStyle: 'bold' })
        .setOrigin(0.5);
      this.layer.add([bubble, big, label]);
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

    const shadow = this.add.image(640, 205, p.key).setScale(BUILDINGS.includes(p.key) ? 2.1 : 2.4).setTintFill(0x334155);
    this.layer.add(shadow);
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
        cloud.fillCircle(640 + side * 95 + dx * 0.85, 205 + dy * 0.85, r * 0.8);
      }
      this.layer.add(cloud);
    }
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

  private buildChoices(q: Question): void {
    const n = q.choices.length;
    const w = 230;
    const h = 220;
    const gap = 40;
    const x0 = 640 - ((n - 1) * (w + gap)) / 2;
    q.choices.forEach((choice, i) => {
      const c = this.add.container(x0 + i * (w + gap), 505);
      const bg = this.add.graphics();
      bg.fillStyle(0x000000, 0.1).fillRoundedRect(-w / 2 + 4, -h / 2 + 6, w, h, 22);
      bg.fillStyle(0xffffff).fillRoundedRect(-w / 2, -h / 2, w, h, 22);
      bg.lineStyle(6, 0x93c5fd).strokeRoundedRect(-w / 2, -h / 2, w, h, 22);
      c.add(bg);
      this.drawChoice(c, choice);
      c.setSize(w, h).setInteractive({ useHandCursor: true });
      c.on('pointerup', () => this.onChoice(i));
      this.layer.add(c);
      this.choiceViews.push(c);
    });
  }

  private drawChoice(c: Phaser.GameObjects.Container, choice: Choice): void {
    if (choice.kind === 'vehicle') {
      c.add(this.add.image(0, 10, coloredVehicle(this, choice.vehicle, choice.color)).setScale(1.8));
    } else if (choice.kind === 'thing') {
      c.add(this.add.image(0, 10, choice.key).setScale(BUILDINGS.includes(choice.key) ? 1.5 : 1.8));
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

  private onChoice(i: number): void {
    if (this.busy) return;
    const view = this.choiceViews[i];
    if (i !== this.question.answer) {
      this.attempts++;
      this.wiggle(view);
      sfx.soft();
      if (this.attempts === 1) {
        say('おしいね。もういちど');
      } else {
        // 2回まちがえたら、正解を光らせて教える
        if (this.question.enAnswer) sayParts([{ text: 'これだよ' }, { text: this.question.enAnswer, en: true }]);
        else say('これだよ');
        const right = this.choiceViews[this.question.answer];
        this.tweens.add({ targets: right, scale: 1.08, duration: 380, yoyo: true, repeat: -1 });
      }
      return;
    }

    this.busy = true;
    this.progress = this.start.onAnswer(this.attempts === 0);
    this.tweens.killTweensOf(view);
    view.setScale(1);
    this.tweens.add({ targets: view, scale: 1.15, duration: 160, yoyo: true });
    this.burst(view.x, view.y, 0xfde047);
    sfx.correct();
    const praise = Phaser.Utils.Array.GetRandom(PRAISE);
    // 英語の問題は、ほめたあとに英語の名前をもう一度
    if (this.question.enAnswer) sayParts([{ text: praise }, { text: this.question.enAnswer, en: true }]);
    else say(praise);

    const star = this.stars[this.qIndex];
    star.setAlpha(1);
    this.tweens.add({ targets: star, scale: 0.8, duration: 180, yoyo: true });

    this.qIndex++;
    this.time.delayedCall(1400, () => {
      if (this.qIndex >= QUESTIONS_PER_MISSION) this.clearMission();
      else this.nextQuestion();
    });
  }

  // ───────────────────────── クリアとごほうび

  private clearMission(): void {
    this.layer.removeAll(true);
    this.choiceViews = [];
    const big = this.add.image(640, 230, 'star').setScale(0.2);
    this.layer.add(big);
    this.tweens.add({ targets: big, scale: 2.2, angle: 360, duration: 700, ease: 'Back.easeOut' });
    this.burst(640, 230, 0xfacc15, 14);
    sfx.fanfare();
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
      // 5枚まで横に並べる。枚数が少なくてもまんなかにそろえる
      const n = this.start.rewards.length;
      const step = 248;
      this.start.rewards.forEach((kind, i) => this.rewardCard(kind, 640 + (i - (n - 1) / 2) * step, 470));
      this.busy = false;
    });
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
      sfx.pop();
      say(extra ? `${info.name} と ${CARD_INFO[extra].name}` : info.name);
      // 選んだカードは右の手札のいちばん上へ飛んでいく
      this.tweens.add({ targets: c, x: 1125, y: 135, scale: 0.5, angle: 10, duration: 550, ease: 'Cubic.easeIn' });
      this.time.delayedCall(650, () => {
        this.start.onReward(kinds);
        this.scene.stop();
      });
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
