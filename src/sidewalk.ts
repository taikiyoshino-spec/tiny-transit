// 歩道と横断歩道の地図。人は歩道の点から点へ歩き、車道は横断歩道でだけわたる。
// どの点も、道のマスのまんなかから SIDE だけ外がわ（歩道のまんなか）にある。
import { COLS, DIRS, ROWS, bit, inBounds, isStraight, type Tile } from './model';
import { TILE } from './textures';

/** 道のまんなかから、歩道のまんなかまで */
export const SIDE = TILE * 0.395;
const HALF = TILE / 2;
/** 横断歩道のない所をわたるのは、ほかに行き方がないときだけ（遠まわりのほうを選ぶ） */
const JAYWALK = 1500;

export interface Pt {
  x: number;
  y: number;
}
/** 車道をわたる所（道のまんなかの点）。up は橋の上の道 */
export interface Crossing extends Pt {
  up: boolean;
}
interface Edge {
  to: number;
  cost: number;
  i: number; // この線のあるマス
  up: boolean; // 橋の上の線か
  cross?: Crossing;
}
export interface Node extends Pt {
  key: string;
  up: boolean;
  edges: Edge[];
}
export interface Step extends Node {
  i: number;
  cross?: Crossing;
}

const WALK_TO = ['shop', 'restaurant', 'house', 'station', 'hospital', 'zoo'];
export const isWalkPlace = (t: Tile): boolean => !t.off && WALK_TO.includes(t.building ?? '');

const arms = (m: number) => [0, 1, 2, 3].filter((d) => m & bit(d));

/** まっすぐの道のうち、横断歩道をつけるマス。となりに人の行く建物があるところに、間をあけて置く */
export function zebraTiles(tiles: Tile[]): Set<number> {
  const out = new Set<number>();
  const plain = (i: number) => {
    const t = tiles[i];
    return !!t.road && isStraight(t.road) && !t.rail && !t.deck && !t.building && !t.off && t.ground !== 'water';
  };
  for (const need of [2, 1]) {
    tiles.forEach((t, i) => {
      if (!plain(i) || out.has(i)) return;
      const x = i % COLS;
      const y = Math.floor(i / COLS);
      const horiz = !!(t.road & bit(0));
      const beside = (horiz ? [2, 3] : [0, 1]).filter((d) => {
        const [nx, ny] = [x + DIRS[d][0], y + DIRS[d][1]];
        const n = inBounds(nx, ny) ? tiles[ny * COLS + nx] : null;
        // 駐車場は、とめた車から人が降りて歩くので、横断歩道をつける
        return !!n && (isWalkPlace(n) || (!n.off && n.building === 'parking'));
      });
      if (beside.length < need) return;
      // 近くに もう横断歩道があれば、つけない
      for (const d of horiz ? [0, 1] : [2, 3]) {
        for (let k = 1; k <= 2; k++) {
          const [nx, ny] = [x + DIRS[d][0] * k, y + DIRS[d][1] * k];
          if (!inBounds(nx, ny)) break;
          const n = tiles[ny * COLS + nx];
          if (!n.road) break;
          if (out.has(ny * COLS + nx) || (k === 1 && arms(n.road).length >= 3)) return;
        }
      }
      out.add(i);
    });
  }
  return out;
}

export class Sidewalks {
  readonly nodes: Node[] = [];
  private byKey = new Map<string, number>();
  /** 道のマス → そのマスの点（橋の上の道は、マス＋COLS*ROWS） */
  private inTile = new Map<number, Set<number>>();

  constructor(
    tiles: Tile[],
    private center: (x: number, y: number) => Pt,
  ) {
    const zebra = zebraTiles(tiles);
    tiles.forEach((t, i) => {
      if (t.off) return;
      if (t.road) this.addTile(i, t.road, false, zebra.has(i));
      if (t.deck?.layer === 'road') this.addTile(i, t.deck.mask, true, false);
    });
  }

  find(key: string): number {
    return this.byKey.get(key) ?? -1;
  }

  private addTile(i: number, mask: number, up: boolean, zebra: boolean): void {
    const x = i % COLS;
    const y = Math.floor(i / COLS);
    const c = this.center(x, y);
    const mine = new Set<number>();
    this.inTile.set(i + (up ? COLS * ROWS : 0), mine);
    const node = (dx: number, dy: number): number => {
      // マスの境目の点は、となりのマスと同じ点になる
      const edge = Math.abs(dx) > HALF - 1 || Math.abs(dy) > HALF - 1;
      const key = `${Math.round(c.x + dx)},${Math.round(c.y + dy)}${up && !edge ? 'u' : ''}`;
      let n = this.byKey.get(key);
      if (n === undefined) {
        n = this.nodes.length;
        this.nodes.push({ x: c.x + dx, y: c.y + dy, key, up, edges: [] });
        this.byKey.set(key, n);
      }
      mine.add(n);
      return n;
    };
    const join = (list: number[]): void => {
      for (let k = 1; k < list.length; k++) this.link(list[k - 1], list[k], i, up);
    };
    const cross = (a: number, b: number, dx: number, dy: number, painted: boolean): void =>
      this.link(a, b, i, up, { x: c.x + dx, y: c.y + dy, up }, painted ? 10 : JAYWALK);

    const open = arms(mask);
    if (open.length >= 3) {
      // 四すみの点。出口のある辺は横断歩道、ない辺は歩道でつなぐ
      const at = (sx: number, sy: number) => node(sx * SIDE, sy * SIDE);
      for (let d = 0; d < 4; d++) {
        const [dx, dy] = DIRS[d];
        const a = dx ? at(dx, -1) : at(-1, dy);
        const b = dx ? at(dx, 1) : at(1, dy);
        if (open.includes(d)) {
          join([a, dx ? node(dx * HALF, -SIDE) : node(-SIDE, dy * HALF)]);
          join([b, dx ? node(dx * HALF, SIDE) : node(SIDE, dy * HALF)]);
          cross(a, b, dx * SIDE, dy * SIDE, true);
        } else join([a, node(dx * SIDE, dy * SIDE), b]);
      }
      return;
    }
    if (isStraight(mask)) {
      const horiz = !!(mask & bit(0));
      const line = (s: number) => [-HALF, 0, HALF].map((o) => (horiz ? node(o, s) : node(s, o)));
      const a = line(-SIDE);
      const b = line(SIDE);
      join(a);
      join(b);
      cross(a[1], b[1], 0, 0, zebra);
      return;
    }
    // カーブ：マスの角を中心にした、内がわと外がわの弧
    const h = mask & bit(0) ? 1 : -1;
    const v = mask & bit(2) ? 1 : -1;
    const arc = (r: number, n: number) =>
      Array.from({ length: n + 1 }, (_, k) => {
        const a = (k / n) * (Math.PI / 2);
        // k=0 は 横の出口、k=n は たての出口（丸めの差が出ないよう、はしは ぴったり辺の上に）
        const dx = k === 0 ? h * HALF : h * (HALF - Math.sin(a) * r);
        const dy = k === n ? v * HALF : v * (HALF - Math.cos(a) * r);
        return node(dx, dy);
      });
    const inner = arc(HALF - SIDE, 2);
    const outer = arc(HALF + SIDE, 4);
    join(inner);
    join(outer);
    const m = HALF - HALF * Math.SQRT1_2;
    cross(inner[1], outer[2], h * m, v * m, false);
  }

  private link(a: number, b: number, i: number, up: boolean, cross?: Crossing, extra = 0): void {
    const cost = Math.hypot(this.nodes[a].x - this.nodes[b].x, this.nodes[a].y - this.nodes[b].y) + extra;
    this.nodes[a].edges.push({ to: b, cost, i, up, cross });
    this.nodes[b].edges.push({ to: a, cost, i, up, cross });
  }

  /** 建物 b の前の歩道の点。side は、建物から見た道の向き */
  access(b: number): Array<{ n: number; side: number; i: number }> {
    const x = b % COLS;
    const y = Math.floor(b / COLS);
    const out: Array<{ n: number; side: number; i: number }> = [];
    DIRS.forEach(([dx, dy], side) => {
      if (!inBounds(x + dx, y + dy)) return;
      const i = (y + dy) * COLS + x + dx;
      for (const id of [i, i + COLS * ROWS]) {
        const mine = [...(this.inTile.get(id) ?? [])];
        const far = (n: number) => this.nodes[n].x * dx + this.nodes[n].y * dy; // 小さいほど建物に近い
        const near = Math.min(...mine.map(far));
        for (const n of mine) if (far(n) < near + 2) out.push({ n, side, i });
      }
    });
    return out;
  }

  /** 点 from（いくつでも）から、すべての点への いちばん近い道 */
  search(from: number[]): { dist: Float64Array; path: (n: number) => Step[] } {
    const N = this.nodes.length;
    const dist = new Float64Array(N).fill(Infinity);
    const prev = new Int32Array(N).fill(-1);
    const via: Array<Edge | undefined> = new Array(N);
    // 小さい順に取り出す木（ヒープ）
    const heap: Array<[number, number]> = [];
    const push = (d: number, n: number) => {
      let k = heap.push([d, n]) - 1;
      while (k) {
        const p = (k - 1) >> 1;
        if (heap[p][0] <= heap[k][0]) break;
        [heap[p], heap[k]] = [heap[k], heap[p]];
        k = p;
      }
    };
    const pop = (): [number, number] => {
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        for (let k = 0; ; ) {
          let c = k * 2 + 1;
          if (c >= heap.length) break;
          if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
          if (heap[k][0] <= heap[c][0]) break;
          [heap[c], heap[k]] = [heap[k], heap[c]];
          k = c;
        }
      }
      return top;
    };
    for (const n of from) {
      dist[n] = 0;
      push(0, n);
    }
    while (heap.length) {
      const [d, n] = pop();
      if (d > dist[n]) continue;
      for (const e of this.nodes[n].edges) {
        if (d + e.cost >= dist[e.to]) continue;
        dist[e.to] = d + e.cost;
        prev[e.to] = n;
        via[e.to] = e;
        push(dist[e.to], e.to);
      }
    }
    return {
      dist,
      path: (n) => {
        const out: Step[] = [];
        for (let k = n; k >= 0; k = prev[k]) out.unshift({ ...this.nodes[k], i: via[k]?.i ?? -1, up: via[k]?.up ?? this.nodes[k].up, cross: via[k]?.cross });
        return out;
      },
    };
  }
}
