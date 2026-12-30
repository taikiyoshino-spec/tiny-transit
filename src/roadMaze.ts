// めいろ：道の形づくりと、指についてくる車の動き。描画には依存しない（描くのは roadRun.ts）。
//
// 道は、マス目の点を線でつないだ「木」の形（輪がない）。だから、どの2点の間も道すじは1つだけ。

export interface RoadMaze {
  cols: number;
  rows: number;
  links: Array<[number, number]>; // つながっている点の組（点の番号は y * cols + x）
  start: number;
  goal: number;
  friend: number | null; // 先に乗せる おともだちがいる点（5段目だけ）
}

interface Shape {
  cols: number;
  rows: number;
  path: [number, number]; // スタートからゴールまでの長さ（最短・最長）
  branches: number | 'all'; // 行き止まりの道の数。all なら、ぜんぶのマスを道にする
}
const SHAPES: Record<number, Shape> = {
  1: { cols: 4, rows: 3, path: [5, 8], branches: 0 },
  2: { cols: 4, rows: 3, path: [5, 9], branches: 1 },
  3: { cols: 5, rows: 3, path: [6, 11], branches: 2 },
  4: { cols: 6, rows: 4, path: [9, 16], branches: 'all' },
  5: { cols: 6, rows: 4, path: [8, 15], branches: 'all' },
};

const rand = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(a: readonly T[]): T => a[rand(a.length)];

/** つながりの一覧から、点ごとの となりの点を引けるようにする */
export function neighbours(links: Array<[number, number]>): Map<number, number[]> {
  const m = new Map<number, number[]>();
  const add = (a: number, b: number) => m.set(a, [...(m.get(a) ?? []), b]);
  for (const [a, b] of links) {
    add(a, b);
    add(b, a);
  }
  return m;
}

/** 2つの点の間の道すじ（両はしを含む） */
export function routeBetween(near: Map<number, number[]>, from: number, to: number): number[] {
  const walk = (at: number, prev: number): number[] | null => {
    if (at === to) return [at];
    for (const n of near.get(at) ?? []) {
      if (n === prev) continue;
      const rest = walk(n, at);
      if (rest) return [at, ...rest];
    }
    return null;
  };
  return walk(from, -1) ?? [];
}

/** 行き止まりの点（スタート・ゴール・おともだちの所は除く） */
export function deadEnds(m: RoadMaze): number[] {
  return [...neighbours(m.links)].filter(([n, to]) => to.length === 1 && n !== m.start && n !== m.goal && n !== m.friend).map(([n]) => n);
}

export function makeRoadMaze(level: number): RoadMaze {
  const shape = SHAPES[level];
  for (;;) {
    const m = tryMaze(shape, level === 5);
    if (m) return m;
  }
}

function tryMaze({ cols, rows, path: [min, max], branches }: Shape, withFriend: boolean): RoadMaze | null {
  // 左はしから始めて、行ける所へ でたらめに進み、行き止まったら戻る。ぜんぶのマスがつながる
  const start = rand(rows) * cols;
  const links: Array<[number, number]> = [];
  const seen = new Set([start]);
  const grid = (n: number) => {
    const x = n % cols;
    const y = Math.floor(n / cols);
    return [x > 0 ? n - 1 : -1, x < cols - 1 ? n + 1 : -1, y > 0 ? n - cols : -1, y < rows - 1 ? n + cols : -1].filter((k) => k >= 0);
  };
  const stack = [start];
  while (stack.length) {
    const at = stack[stack.length - 1];
    const free = grid(at).filter((n) => !seen.has(n));
    if (!free.length) {
      stack.pop();
      continue;
    }
    const n = pick(free);
    seen.add(n);
    links.push([at, n]);
    stack.push(n);
  }
  const near = neighbours(links);
  // ゴールは右はしの行き止まり。1〜3段目は、あとで先の道を切るので どこでもよい
  const goals = Array.from({ length: rows }, (_, y) => y * cols + cols - 1).filter((n) => {
    const len = routeBetween(near, start, n).length - 1;
    return len >= min && len <= max && (branches !== 'all' || near.get(n)!.length === 1);
  });
  if (!goals.length) return null;
  const goal = pick(goals);
  const path = routeBetween(near, start, goal);

  if (branches === 'all') {
    const maze: RoadMaze = { cols, rows, links, start, goal, friend: null };
    const ends = deadEnds(maze);
    if (ends.length < 2) return null;
    if (withFriend) {
      // おともだちは、行き止まりの1つに。道すじから離れすぎない所
      const off = (n: number) => routeBetween(near, start, n).filter((k) => !path.includes(k)).length;
      const spots = ends.filter((n) => off(n) <= 4);
      if (!spots.length) return null;
      maze.friend = pick(spots);
    }
    return maze;
  }

  // 1〜3段目：ゴールまでの道と、短い行き止まりだけを残す
  const keep: Array<[number, number]> = path.slice(1).map((n, i) => [path[i], n]);
  const forks = path.slice(1, -1).filter((n) => near.get(n)!.some((k) => !path.includes(k)));
  if (forks.length < branches) return null;
  for (const fork of [...forks].sort(() => Math.random() - 0.5).slice(0, branches)) {
    let prev = fork;
    let at = near.get(fork)!.find((k) => !path.includes(k))!;
    for (let left = 1 + rand(3); ; left--) {
      keep.push([prev, at]);
      const next = near.get(at)!.filter((k) => k !== prev);
      if (left <= 1 || !next.length) break;
      prev = at;
      at = pick(next);
    }
  }
  return { cols, rows, links: keep, start, goal, friend: null };
}

interface Target {
  via: number[]; // 通っていく点
  from: number; // 最後の道の、手前の点
  to: number;
  t: number; // from から to へ どれだけ進んだ所か
  dist: number; // 道にそった長さ
}

const REACH = 1.3; // 車から この長さ（マス）までの道だけを見る。となりの道へ飛びうつらないように

/** 道の上の車。いつも道の上にいて、指にいちばん近い所へ、道にそって動く */
export class RoadCar {
  private near: Map<number, number[]>;
  private a: number;
  private b: number;
  private t = 0; // a から b へ どれだけ進んだ所か

  constructor(private maze: RoadMaze) {
    this.near = neighbours(maze.links);
    this.a = maze.start;
    this.b = this.near.get(maze.start)![0];
  }

  private xy(n: number): [number, number] {
    return [n % this.maze.cols, Math.floor(n / this.maze.cols)];
  }

  get pos(): { x: number; y: number } {
    const [ax, ay] = this.xy(this.a);
    const [bx, by] = this.xy(this.b);
    return { x: ax + (bx - ax) * this.t, y: ay + (by - ay) * this.t };
  }

  /** その点のすぐ近くにいるか */
  at(n: number): boolean {
    const [x, y] = this.xy(n);
    const p = this.pos;
    return Math.hypot(p.x - x, p.y - y) < 0.22;
  }

  /** 点までの道すじ（自分のいる所は含まない）と長さ */
  routeTo(n: number): { nodes: number[]; dist: number } {
    const viaA = routeBetween(this.near, this.a, n);
    // b のほうが近ければ、a からの道すじは b を通っている
    if (viaA[1] === this.b) return { nodes: viaA.slice(1), dist: 1 - this.t + viaA.length - 2 };
    return { nodes: viaA, dist: this.t + viaA.length - 1 };
  }

  /** 指の場所（マスの単位）へ、最大 step だけ進む */
  follow(x: number, y: number, step: number): void {
    const goal = this.seek(x, y);
    let left = Math.min(step, goal.dist);
    const via = [...goal.via];
    while (left > 1e-6) {
      if (!via.length) {
        // 同じ道の上
        const t = goal.from === this.a ? goal.t : 1 - goal.t;
        const d = t - this.t;
        this.t += Math.sign(d) * Math.min(Math.abs(d), left);
        return;
      }
      const node = via[0];
      const toNode = node === this.a ? this.t : 1 - this.t;
      if (left < toNode) {
        this.t += node === this.a ? -left : left;
        return;
      }
      left -= toNode;
      via.shift();
      this.a = node;
      this.b = via[0] ?? goal.to;
      this.t = 0;
    }
  }

  /** 車から REACH までの道の上で、指にいちばん近い所 */
  private seek(x: number, y: number): Target {
    let best: Target = { via: [], from: this.a, to: this.b, t: this.t, dist: 0 };
    let bestScore = Infinity;
    // from から to への道の、t0〜t1 の間を見る。used は t0 までの長さ
    const look = (from: number, to: number, t0: number, t1: number, used: number, via: number[]) => {
      const [fx, fy] = this.xy(from);
      const [tx, ty] = this.xy(to);
      const t = Math.max(t0, Math.min(t1, (x - fx) * (tx - fx) + (y - fy) * (ty - fy)));
      const d = Math.hypot(fx + (tx - fx) * t - x, fy + (ty - fy) * t - y);
      const dist = used + t - t0;
      const score = d + dist * 0.02; // 同じくらい近ければ、車に近いほう
      if (score < bestScore) {
        bestScore = score;
        best = { via, from, to, t, dist };
      }
    };
    const spread = (node: number, prev: number, used: number, via: number[]) => {
      if (used >= REACH) return;
      for (const n of this.near.get(node)!) {
        if (n === prev) continue;
        look(node, n, 0, Math.min(1, REACH - used), used, via);
        spread(n, node, used + 1, [...via, n]);
      }
    };
    look(this.a, this.b, this.t, Math.min(1, this.t + REACH), 0, []);
    look(this.b, this.a, 1 - this.t, Math.min(1, 1 - this.t + REACH), 0, []);
    spread(this.b, this.a, 1 - this.t, [this.b]);
    spread(this.a, this.b, this.t, [this.a]);
    return best;
  }
}
