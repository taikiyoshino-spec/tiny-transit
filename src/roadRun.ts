// めいろの画面。車を指でなぞって、おうちまで連れていく。道の形と車の動きは roadMaze.ts。
import Phaser from 'phaser';
import { RoadCar, deadEnds, neighbours, type RoadMaze } from './roadMaze';
import { say, sfx } from './sound';

const SPEED = 9; // 1秒に進めるマスの数。指に遅れすぎない速さ
const GRAB = 1; // 車から このマス数までに指を置けば つかめる

export interface RoadRunEvents {
  onHint: () => void; // 長いあいだ進めず、正しい道を光らせたとき
  onGoal: (house: Phaser.GameObjects.Container) => void;
}

export class RoadRun {
  private car: RoadCar;
  private img: Phaser.GameObjects.Image;
  private rider: Phaser.GameObjects.Image | null = null;
  private house: Phaser.GameObjects.Container;
  private trail: Phaser.GameObjects.Graphics;
  private hint: Phaser.GameObjects.Graphics;
  private finger: Phaser.Input.Pointer | null = null;
  private aim: { x: number; y: number } | null = null; // 指のいる（いた）所。離したあとも、そこまでは走る
  private met = new Set<number>(); // 着いたことのある行き止まり
  private ends: number[];
  private near: Map<number, number[]>;
  private friend: number | null;
  private cell: number;
  private x0: number;
  private y0: number;
  private best = Infinity; // 目的地まで いちばん近づいたときの、のこりの長さ
  private stuck = 0; // それから たった秒数
  private hinting = false;
  private toldFriend = false;
  private clock = 0;
  private done = false;

  constructor(
    private scene: Phaser.Scene,
    private layer: Phaser.GameObjects.Container,
    private maze: RoadMaze,
    vehicle: string,
    friendKey: string,
    private patience: number, // 進めないまま この秒数たったら、正しい道を光らせる
    private events: RoadRunEvents,
  ) {
    const { cols, rows } = maze;
    this.car = new RoadCar(maze);
    this.near = neighbours(maze.links);
    this.ends = deadEnds(maze);
    this.friend = maze.friend;
    this.cell = Math.min(178, 604 / rows, 1000 / cols);
    this.x0 = 640 - ((cols - 1) * this.cell) / 2;
    this.y0 = 405 - ((rows - 1) * this.cell) / 2;
    const c = this.cell;

    const g = scene.add.graphics();
    const w = cols * c + 24;
    const h = rows * c;
    g.fillStyle(0x86d57f).fillRoundedRect(640 - w / 2, 405 - h / 2, w, h, 30);
    this.roads(g, 0xe5e0d2, c * 0.33);
    this.roads(g, 0x6b7280, c * 0.275);
    g.fillStyle(0xffffff);
    for (const [a, b] of maze.links) {
      const p = this.at(a);
      const q = this.at(b);
      for (let k = 1; k < 8; k += 2) {
        const x = p.x + ((q.x - p.x) * k) / 8;
        const y = p.y + ((q.y - p.y) * k) / 8;
        if (p.y === q.y) g.fillRect(x - c * 0.05, y - 2, c * 0.1, 4);
        else g.fillRect(x - 2, y - c * 0.05, 4, c * 0.1);
      }
    }
    const s = this.at(maze.start);
    g.fillStyle(0xffffff).fillCircle(s.x, s.y, c * 0.2);
    this.trail = scene.add.graphics();
    this.hint = scene.add.graphics();
    layer.add([g, this.trail, this.hint]);

    for (const n of this.ends) {
      const p = this.at(n);
      const tree = scene.add.image(p.x, p.y, 'tree');
      layer.add(tree.setScale((c * 0.5) / tree.width));
    }
    if (this.friend !== null) {
      const p = this.at(this.friend);
      const f = scene.add.image(p.x, p.y, friendKey);
      this.rider = f.setScale((c * 0.62) / f.height);
      layer.add(f);
      scene.tweens.add({ targets: f, y: p.y - c * 0.07, duration: 380, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
    const e = this.at(maze.goal);
    const home = scene.add.image(0, 0, 'house');
    this.house = scene.add.container(e.x, e.y, [home.setScale((c * 0.72) / home.width)]);
    layer.add(this.house);

    this.img = scene.add.image(s.x, s.y, vehicle);
    this.img.setScale((c * 0.6) / this.img.width);
    layer.add(this.img);
    // はじめに、ここから動かすことが分かるように ゆらす
    scene.tweens.add({ targets: this.img, angle: 5, duration: 160, yoyo: true, repeat: 5, delay: 500 });
  }

  private at(n: number): { x: number; y: number } {
    return { x: this.x0 + (n % this.maze.cols) * this.cell, y: this.y0 + Math.floor(n / this.maze.cols) * this.cell };
  }

  private roads(g: Phaser.GameObjects.Graphics, color: number, r: number): void {
    g.fillStyle(color);
    for (const n of this.near.keys()) {
      const p = this.at(n);
      g.fillCircle(p.x, p.y, r);
    }
    for (const [a, b] of this.maze.links) this.bar(g, this.at(a), this.at(b), r);
  }

  /** 縦か横の太い線（両はしは丸めない） */
  private bar(g: Phaser.GameObjects.Graphics, p: { x: number; y: number }, q: { x: number; y: number }, r: number): void {
    if (Math.abs(p.y - q.y) < 0.5) g.fillRect(Math.min(p.x, q.x), p.y - r, Math.abs(p.x - q.x), r * 2);
    else g.fillRect(p.x - r, Math.min(p.y, q.y), r * 2, Math.abs(p.y - q.y));
  }

  /** 指を置いた。車の近くなら つかむ */
  down(p: Phaser.Input.Pointer): void {
    if (this.done) return;
    const c = this.car.pos;
    const x = (p.x - this.x0) / this.cell;
    const y = (p.y - this.y0) / this.cell;
    if (Math.hypot(x - c.x, y - c.y) <= GRAB) {
      this.finger = p;
      sfx.select();
    } else if (!this.finger?.isDown) {
      // 遠くをさわったら、車のいる所を教える
      this.scene.tweens.killTweensOf(this.img);
      this.img.setAngle(0);
      this.scene.tweens.add({ targets: this.img, angle: 8, duration: 90, yoyo: true, repeat: 3 });
      say('くるまに ゆびを おいて、みちを なぞってね');
    }
  }

  update(delta: number): void {
    if (this.done) return;
    const dt = Math.min(delta, 100) / 1000;
    this.clock += dt;
    if (this.finger) this.aim = { x: this.finger.x, y: this.finger.y };
    if (this.finger && !this.finger.isDown) this.finger = null;
    if (this.aim) {
      const before = this.car.pos;
      this.car.follow((this.aim.x - this.x0) / this.cell, (this.aim.y - this.y0) / this.cell, SPEED * dt);
      const now = this.car.pos;
      if (Math.abs(now.x - before.x) > 0.002) this.img.setFlipX(now.x < before.x);
      if (now.x !== before.x || now.y !== before.y) this.moved(now);
      else if (!this.finger) this.aim = null;
      if (this.done) return;
    }
    // しばらく目的地に近づけなければ、正しい道を光らせる
    const target = this.friend ?? this.maze.goal;
    const { nodes, dist } = this.car.routeTo(target);
    if (dist < this.best - 0.2) {
      this.best = dist;
      this.stuck = 0;
    } else this.stuck += dt;
    if (!this.hinting && this.stuck > this.patience) {
      this.hinting = true;
      say('ひかって いる みちだよ');
      this.events.onHint();
    }
    if (this.hinting) this.drawHint(nodes);
  }

  private moved(pos: { x: number; y: number }): void {
    const x = this.x0 + pos.x * this.cell;
    const y = this.y0 + pos.y * this.cell;
    this.img.setPosition(x, y);
    if (this.rider && this.friend === null) this.rider.setPosition(x, y - this.cell * 0.3);
    this.drawTrail(x, y);

    if (this.friend !== null && this.car.at(this.friend)) {
      this.pickUp(x, y);
      return;
    }
    const end = this.ends.find((n) => !this.met.has(n) && this.car.at(n));
    if (end !== undefined) {
      this.met.add(end);
      sfx.soft();
      say('いきどまり！ もどって みよう');
    }
    if (!this.car.at(this.maze.goal)) {
      this.toldFriend = false;
      return;
    }
    if (this.friend !== null) {
      if (!this.toldFriend) say('さきに おともだちを のせてね');
      this.toldFriend = true;
      return;
    }
    this.done = true;
    this.finger = null;
    this.hint.clear();
    this.scene.tweens.add({ targets: [this.img, this.rider].filter(Boolean), alpha: 0, scale: 0.2, duration: 350 });
    sfx.honk();
    this.events.onGoal(this.house);
  }

  private pickUp(x: number, y: number): void {
    this.friend = null;
    this.best = Infinity;
    this.stuck = 0;
    const r = this.rider!;
    this.scene.tweens.killTweensOf(r);
    r.setPosition(x, y - this.cell * 0.3).setScale(r.scaleX * 0.62);
    this.layer.bringToTop(this.img);
    sfx.pop();
    say('のったよ！ おうちへ いこう');
  }

  /** スタートから車までの道を黄色くぬる。戻ると消えるので、行き止まりの分は残らない */
  private drawTrail(x: number, y: number): void {
    const { nodes } = this.car.routeTo(this.maze.start);
    const pts = [{ x, y }, ...nodes.map((n) => this.at(n))];
    const r = this.cell * 0.09;
    this.trail.clear().fillStyle(0xfde047);
    pts.forEach((p, i) => {
      this.trail.fillCircle(p.x, p.y, r);
      if (i) this.bar(this.trail, pts[i - 1], p, r);
    });
  }

  /** 車から目的地までの道に、流れる緑の丸を出す */
  private drawHint(nodes: number[]): void {
    const { x, y } = this.img;
    const pts = [{ x, y }, ...nodes.map((n) => this.at(n))];
    this.hint.clear().fillStyle(0x4ade80);
    const gap = this.cell / 3;
    let next = (this.clock * this.cell * 0.8) % gap;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1];
      const q = pts[i];
      const len = Math.hypot(q.x - p.x, q.y - p.y);
      for (; next < len; next += gap) {
        this.hint.fillCircle(p.x + ((q.x - p.x) * next) / len, p.y + ((q.y - p.y) * next) / len, this.cell * 0.08);
      }
      next -= len;
    }
  }
}

