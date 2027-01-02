// 地図・カード・山札のデータとルール。描画には依存しない。
import type { MissionType, Progresses } from './missions';
import type { QuizLog } from './quizLog';
import { VARIANTS, type Family } from './variants';
import { ANIMALS } from './animals';
import { CROPS } from './farm';
import { BUILDINGS, buildingOf, isBig, lookName, type MergeBase } from './buildings';

// 地図は広い「世界」。はじめは まんなかの 8×6 マスだけが使えて、問題をクリアすると広がる
export const COLS = 24;
export const ROWS = 18;
export const VIEW_COLS = 8; // 一度に見えるマス
export const VIEW_ROWS = 6;
export const START = { x: 8, y: 6 }; // はじめに使える場所の左上
export const CHUNK = { x: 4, y: 3 }; // 1回で広がる大きさ（画面の半分）
export const RIVER_COL = START.x + 5;
export const MAX_VEHICLES = 14;

export type Ground = 'grass' | 'water';
export type Building =
  | 'house'
  | 'tree'
  | 'station'
  | 'busstop'
  | 'shop'
  | 'restaurant'
  | 'parking'
  | 'firestation'
  | 'policestation'
  | 'hospital'
  | 'pier'
  | 'zoo' // 動物園の入口
  | 'animal' // 動物園の動物のマス（1マスに1匹。となりどうしで柵がつながる）
  | 'barn' // なや（トラクターが帰る）
  | 'feedstore' // えさの そうこ（動物園のトラックが帰る）
  | 'crop' // 畑のマス（1マスに1種類。となりどうしで土がつながる）
  | null;
export type Layer = 'road' | 'rail';
export type Shape = 'straight' | 'curve' | 'tee' | 'cross';

// 方向。DIRS の並びと同じ番号。道や線路は「どの辺に出口があるか」をビットで持つ
export const E = 0;
export const W = 1;
export const S = 2;
export const N = 3;
export const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
export const bit = (d: number) => 1 << d;
export const opp = (d: number) => d ^ 1;
export const dirsOf = (mask: number) => [E, W, S, N].filter((d) => mask & bit(d));

// 向きの一覧。タップするとこの順に時計回りに回る
export const SHAPES: Record<Shape, number[]> = {
  straight: [bit(E) | bit(W), bit(N) | bit(S)],
  curve: [bit(E) | bit(S), bit(S) | bit(W), bit(W) | bit(N), bit(N) | bit(E)],
  // T字（分かれ道）：出口が3つ。最初は南に分かれる形
  tee: [bit(E) | bit(W) | bit(S), bit(W) | bit(N) | bit(S), bit(E) | bit(W) | bit(N), bit(N) | bit(S) | bit(E)],
  cross: [bit(E) | bit(W) | bit(S) | bit(N)],
};
export const isStraight = (mask: number) => SHAPES.straight.includes(mask);
/** 出口の並びから、ピースの形を返す */
export function shapeOf(mask: number): Shape {
  const n = dirsOf(mask).length;
  if (n >= 4) return 'cross';
  if (n === 3) return 'tee';
  return isStraight(mask) ? 'straight' : 'curve';
}

export interface Tile {
  ground: Ground;
  road: number; // 出口のビット。0 なら道なし
  rail: number;
  building: Building;
  gate?: boolean; // 道と線路が交わるところに置いた踏切（遮断機）
  off?: boolean; // まだ広げていない場所（置けない・見えない）
  level?: number; // 建物のパワーアップの段（1〜3。ないときは1）。おみせ・レストラン・ちゅうしゃじょう・おうち・木では使わず、look を使う
  look?: string; // 重ねて できた物の絵のキー（m-bakery-1 は パンやさん、m-bakery-2 は 大きなパンやさん）
  homeCar?: boolean; // おうちの車（出かけていても、このおうちの車）
  deck?: { layer: Layer; mask: number }; // 立体交差の橋（上の段）。下の道・線路を十字にまたぐ
  over?: Layer; // 古い保存データの名残（上を通るほうの種類）。読みこむときに deck に直す
  garage?: string[]; // ふなつきばに とまっている船もここ（1そうだけ）。消防署・警察署の中に入っている乗り物の絵のキー（なかまの車も入る。消防署には救急車も入る）
  parked?: boolean; // 古い保存データの名残。読みこむときに garage に直す
  animal?: string; // 動物のマスにいる動物（絵のキー）
  crop?: string; // 畑のマスの野菜（絵のキー）
  cropDay?: string; // 植えた日（とったら、とった日）。ここからの日数で育つ
}

export type VehicleKind = 'car' | 'bus' | 'train' | 'fire' | 'ambulance' | 'police' | 'boat' | 'tractor' | 'zootruck';
export type TrackKind = 'road' | 'roadCurve' | 'roadTee' | 'roadCross' | 'rail' | 'railCurve' | 'railTee' | 'roadBridge' | 'railBridge';
export type CardKind =
  | TrackKind
  | 'station'
  | 'busstop'
  | 'shop'
  | 'restaurant'
  | 'parking'
  | 'house'
  | 'tree'
  | 'firestation'
  | 'policestation'
  | 'hospital'
  | 'crossing'
  | 'river'
  | 'pier'
  | 'zoo'
  | 'animal'
  | 'barn'
  | 'feedstore'
  | 'crop'
  | VehicleKind;
export type Category = 'track' | 'building' | 'vehicle';

export interface HandCard {
  kind: CardKind;
  uses: number;
  rot: number; // 道・線路のピースの向き（SHAPES の何番目か）。カードをタップすると回る
  skin?: string; // なかまの車の絵のキー（はしご車など）。ないときは kind の絵
  gift?: boolean; // その日のプレゼント
}

export interface SavedVehicle {
  kind: VehicleKind;
  skin?: string;
  x: number;
  y: number;
  up?: boolean; // 立体交差の橋の上を走っている
  home?: number; // 船が出てきた ふなつきばのマス（そこへ帰る）
}

export interface SaveData {
  version: 2;
  tiles: Tile[];
  vehicles: SavedVehicle[];
  hand: Array<HandCard | null>; // 手札のストック（種類ごとに1つ）。4枚固定だった版では null が空き
  deckIndex: number; // 試作1版の山札の名残。いまは使わない
  progress?: Progresses; // ミッションの種類ごとの難しさ
  graduated?: MissionType[]; // まちを広げる問題で、いちばん上の段をクリアした種類（もう広げる問題には出ない）
  quiz?: number; // 問題の段の版。2 で、かげと英語の段を作りなおした
  quizLog?: QuizLog; // 答えた記録（おうちの人が見る「もんだいの ようす」用）
  english?: Record<string, number>; // 英語の言葉ごとの、正解した数（english.ts）
  view?: { x: number; y: number }; // 見えている場所の左上のマス
  day?: { date: string; done: number; asleep?: boolean; stamped?: boolean }; // きょう（朝4時で切りかわる）クリアした問題の回数と、まちが眠ったか、きょうのスタンプをもらったか
  families?: Partial<Record<Family, string>>; // 手に入れた なかま と、その日付（事件は次の日から起きる）
  stamps?: number; // まちを広げるためのスタンプの数
  book?: string[]; // がったい ずかん：重ねて作ったことのある物（look と同じキー）
  owned?: string[]; // プレゼントでもらった なかまの車（絵のキー）
  feeds?: Record<string, number>; // えさの そうこの中身（feeding.ts）。ないのは、まだ そうこをもらっていないとき
  cargo?: string[]; // 動物園のトラックに積んでいる物
}

export const CARD_INFO: Record<CardKind, { name: string; uses: number; category: Category }> = {
  road: { name: 'まっすぐの どうろ', uses: 3, category: 'track' },
  roadCurve: { name: 'まがる どうろ', uses: 2, category: 'track' },
  roadTee: { name: 'ティーじろ', uses: 2, category: 'track' },
  roadCross: { name: 'じゅうじろ', uses: 1, category: 'track' },
  rail: { name: 'まっすぐの せんろ', uses: 3, category: 'track' },
  railCurve: { name: 'まがる せんろ', uses: 2, category: 'track' },
  railTee: { name: 'せんろの ぶんき', uses: 2, category: 'track' },
  roadBridge: { name: 'どうろの はし', uses: 2, category: 'track' },
  railBridge: { name: 'せんろの はし', uses: 2, category: 'track' },
  station: { name: 'えき', uses: 1, category: 'building' },
  busstop: { name: 'バスてい', uses: 1, category: 'building' },
  shop: { name: 'おみせ', uses: 2, category: 'building' },
  restaurant: { name: 'レストラン', uses: 2, category: 'building' },
  parking: { name: 'ちゅうしゃじょう', uses: 2, category: 'building' },
  house: { name: 'おうち', uses: 2, category: 'building' },
  tree: { name: 'き', uses: 2, category: 'building' },
  firestation: { name: 'しょうぼうしょ', uses: 1, category: 'building' },
  policestation: { name: 'けいさつしょ', uses: 1, category: 'building' },
  hospital: { name: 'びょういん', uses: 1, category: 'building' },
  crossing: { name: 'ふみきり', uses: 1, category: 'building' },
  river: { name: 'かわ', uses: 3, category: 'track' },
  pier: { name: 'ふなつきば', uses: 1, category: 'building' },
  zoo: { name: 'どうぶつえん', uses: 1, category: 'building' },
  animal: { name: 'どうぶつ', uses: 1, category: 'building' },
  barn: { name: 'なや', uses: 1, category: 'building' },
  feedstore: { name: 'えさの そうこ', uses: 1, category: 'building' },
  zootruck: { name: 'どうぶつえんの トラック', uses: 1, category: 'vehicle' },
  crop: { name: 'やさい', uses: 1, category: 'building' },
  tractor: { name: 'トラクター', uses: 1, category: 'vehicle' },
  car: { name: 'くるま', uses: 1, category: 'vehicle' },
  bus: { name: 'バス', uses: 1, category: 'vehicle' },
  train: { name: 'でんしゃ', uses: 1, category: 'vehicle' },
  fire: { name: 'しょうぼうしゃ', uses: 1, category: 'vehicle' },
  ambulance: { name: 'きゅうきゅうしゃ', uses: 1, category: 'vehicle' },
  police: { name: 'パトカー', uses: 1, category: 'vehicle' },
  boat: { name: 'ふね', uses: 1, category: 'vehicle' },
};

// bridge: 立体交差の橋。カードとしては もう出ない（川には まっすぐの道・線路を置くと橋になる）。
// 前に作った立体交差を動かすときと、のちの高速道路のために残してある
const TRACK: Record<TrackKind, { layer: Layer; shape: Shape; bridge: boolean }> = {
  road: { layer: 'road', shape: 'straight', bridge: false },
  roadCurve: { layer: 'road', shape: 'curve', bridge: false },
  roadTee: { layer: 'road', shape: 'tee', bridge: false },
  roadCross: { layer: 'road', shape: 'cross', bridge: false },
  rail: { layer: 'rail', shape: 'straight', bridge: false },
  railCurve: { layer: 'rail', shape: 'curve', bridge: false },
  railTee: { layer: 'rail', shape: 'tee', bridge: false },
  roadBridge: { layer: 'road', shape: 'straight', bridge: true },
  railBridge: { layer: 'rail', shape: 'straight', bridge: true },
};

export const idx = (x: number, y: number) => y * COLS + x;
export const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const otherLayer = (l: Layer): Layer => (l === 'road' ? 'rail' : 'road');

/** 橋のカードは、同じ層の まっすぐのカードとして扱う */
export const plainKind = (kind: CardKind): CardKind => (kind === 'roadBridge' ? 'road' : kind === 'railBridge' ? 'rail' : kind);

/** 地図のピース（層と形、立体交差の橋か）から、それにあたるカードの種類を返す */
export function trackKindOf(layer: Layer, mask: number, deck = false): TrackKind {
  if (deck) return layer === 'road' ? 'roadBridge' : 'railBridge';
  const shape = shapeOf(mask);
  if (layer === 'road') return shape === 'straight' ? 'road' : shape === 'curve' ? 'roadCurve' : shape === 'tee' ? 'roadTee' : 'roadCross';
  return shape === 'straight' ? 'rail' : shape === 'curve' ? 'railCurve' : 'railTee';
}

export function trackOf(kind: CardKind): { layer: Layer; shape: Shape; bridge: boolean } | null {
  return kind in TRACK ? TRACK[kind as TrackKind] : null;
}

/** 回せるピースのカードか（十字路は回しても同じなので回さない） */
export function canRotate(kind: CardKind): boolean {
  const track = trackOf(kind);
  return !!track && SHAPES[track.shape].length > 1;
}

export function isVehicle(kind: CardKind): kind is VehicleKind {
  return CARD_INFO[kind].category === 'vehicle';
}

export function layerOf(kind: VehicleKind): Layer {
  return kind === 'train' ? 'rail' : 'road';
}

/** 「かわ」ボタンで、草のマスを川に変えられるか。まっすぐの道・線路は、そのまま橋になる */
export function canFlood(tile: Tile): boolean {
  if (tile.off || tile.ground !== 'grass' || tile.building || tile.deck || tile.gate) return false;
  return (!tile.road || isStraight(tile.road)) && (!tile.rail || isStraight(tile.rail));
}

/** i のマスの上下左右に川があるか */
export function nearWater(tiles: Tile[], i: number): boolean {
  const x = i % COLS;
  const y = Math.floor(i / COLS);
  return DIRS.some(([dx, dy]) => {
    const nx = x + dx;
    const ny = y + dy;
    if (!inBounds(nx, ny)) return false;
    const t = tiles[idx(nx, ny)];
    return !t.off && t.ground === 'water';
  });
}

/** 道路のとなりにだけ建てる物（動物園の入口と、えさの そうこ） */
export const needsRoad = (kind: CardKind): boolean => kind === 'zoo' || kind === 'feedstore';
/** i のマスの上下左右に道があるか */
export const nearRoad = (tiles: Tile[], i: number): boolean => neighborsOf(tiles, i).some((n) => !!tiles[n].road);

/** となりのマスの番号（世界の外と、まだ使えないマスは除く） */
function neighborsOf(tiles: Tile[], i: number): number[] {
  const x = i % COLS;
  const y = Math.floor(i / COLS);
  return DIRS.map(([dx, dy]) => [x + dx, y + dy])
    .filter(([nx, ny]) => inBounds(nx, ny) && !tiles[idx(nx, ny)].off)
    .map(([nx, ny]) => idx(nx, ny));
}

/** つなげて広げる園の、はじまりの建物と、そこへつなげていくマス（動物園は入口と動物、畑は なやと野菜） */
export type ParkGate = 'zoo' | 'barn';
const PARK_CELL = { zoo: 'animal', barn: 'crop' } as const;
/** この建物が入る園。動物園・畑の物でなければ null */
export const parkOf = (b: Tile['building']): ParkGate | null => (b === 'zoo' || b === 'animal' ? 'zoo' : b === 'barn' || b === 'crop' ? 'barn' : null);

/** 入口（畑は なや）から、動物（畑は野菜）のマスをたどってつながっているマス（入口も含む） */
export function parkTiles(tiles: Tile[], gate: ParkGate): Set<number> {
  const seen = new Set<number>();
  const queue: number[] = [];
  tiles.forEach((t, i) => {
    if (t.building === gate) queue.push(i);
  });
  queue.forEach((i) => seen.add(i));
  while (queue.length) {
    for (const n of neighborsOf(tiles, queue.pop()!)) {
      if (seen.has(n) || tiles[n].building !== PARK_CELL[gate]) continue;
      seen.add(n);
      queue.push(n);
    }
  }
  return seen;
}

/**
 * 動物（畑は野菜）を i に置けるか：入口（なや）からつながるマスで、入口のまわりをふさがないところ（道をつなぐ場所を残す）。
 * 畑は、この決まりの前に なやとはなして植えた畑の となりでもよい
 */
export function joinsPark(tiles: Tile[], i: number, gate: ParkGate): boolean {
  const park = parkTiles(tiles, gate);
  const near = neighborsOf(tiles, i);
  if (!near.some((n) => park.has(n) || (gate === 'barn' && tiles[n].building === 'crop'))) return false;
  return near
    .filter((n) => tiles[n].building === gate)
    .every((g) => {
      const around = neighborsOf(tiles, g);
      if (!around.some((n) => tiles[n].building === PARK_CELL[gate])) return true; // はじめの1つは、どこでもよい
      return around.some((n) => n !== i && (tiles[n].road || (tiles[n].ground === 'grass' && !tiles[n].rail && !tiles[n].building)));
    });
}

/** 船着場の、川がある向き（E/W/S/N の番号）。川がなければ E */
export function pierSide(tiles: Tile[], i: number): number {
  const x = i % COLS;
  const y = Math.floor(i / COLS);
  for (const d of [E, W, S, N]) {
    const nx = x + DIRS[d][0];
    const ny = y + DIRS[d][1];
    if (inBounds(nx, ny) && !tiles[idx(nx, ny)].off && tiles[idx(nx, ny)].ground === 'water') return d;
  }
  return E;
}

export function createMap(): Tile[] {
  const tiles: Tile[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const inStart = x >= START.x && x < START.x + VIEW_COLS && y >= START.y && y < START.y + VIEW_ROWS;
      const t: Tile = { ground: x === RIVER_COL ? 'water' : 'grass', road: 0, rail: 0, building: null };
      if (!inStart) t.off = true;
      tiles.push(t);
    }
  }
  return tiles;
}

// ───────────────────────── 広げる

export type Dir = 'left' | 'right' | 'up' | 'down';
export const DIR_LIST: Dir[] = ['left', 'right', 'up', 'down'];
/** 使える場所（四角）。x1, y1 もふくむ */
export interface Region {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function regionOf(tiles: Tile[]): Region {
  const r = { x0: COLS, y0: ROWS, x1: -1, y1: -1 };
  tiles.forEach((t, i) => {
    if (t.off) return;
    const x = i % COLS;
    const y = Math.floor(i / COLS);
    r.x0 = Math.min(r.x0, x);
    r.y0 = Math.min(r.y0, y);
    r.x1 = Math.max(r.x1, x);
    r.y1 = Math.max(r.y1, y);
  });
  return r;
}

/** dir の向きに広げたあとの場所。世界のはしで広げられなければ null */
export function grownRegion(r: Region, dir: Dir): Region | null {
  const n = { ...r };
  if (dir === 'left') n.x0 -= CHUNK.x;
  if (dir === 'right') n.x1 += CHUNK.x;
  if (dir === 'up') n.y0 -= CHUNK.y;
  if (dir === 'down') n.y1 += CHUNK.y;
  return n.x0 < 0 || n.y0 < 0 || n.x1 >= COLS || n.y1 >= ROWS ? null : n;
}

/** まちを何回広げたか（はじめの広さからの差で数える） */
export function growCount(tiles: Tile[]): number {
  const r = regionOf(tiles);
  return (r.x1 - r.x0 + 1 - VIEW_COLS) / CHUNK.x + (r.y1 - r.y0 + 1 - VIEW_ROWS) / CHUNK.y;
}

/** dir の向きに広げる。広げられたら true */
export function growMap(tiles: Tile[], dir: Dir): boolean {
  const n = grownRegion(regionOf(tiles), dir);
  if (!n) return false;
  for (let y = n.y0; y <= n.y1; y++) {
    for (let x = n.x0; x <= n.x1; x++) {
      delete tiles[idx(x, y)].off;
    }
  }
  return true;
}

/** まちを1回広げるのに必要なスタンプの数。その日はじめて遊ぶときに1個もらえるので、毎日遊ぶと1週間に1回 */
export const GROW_STAMPS = 7;

/** まちを まだ どこかの向きに広げられるか */
export function hasRoomToGrow(tiles: Tile[]): boolean {
  const r = regionOf(tiles);
  return DIR_LIST.some((d) => grownRegion(r, d));
}

/** カードのピースのいまの向き（出口のビット） */
export function cardMask(card: HandCard): number {
  const track = trackOf(card.kind);
  if (!track) return 0;
  const list = SHAPES[track.shape];
  return list[card.rot % list.length];
}

/** カードをタップして、ピースを時計回りに90度回す */
export function rotateCard(card: HandCard): void {
  const track = trackOf(card.kind);
  if (track) card.rot = (card.rot + 1) % SHAPES[track.shape].length;
}

/**
 * そのマスに置けるか。道・線路は mask（カードの向き）で判定する。
 * mask を省くと「どれかの向きなら置けるか」を返す。
 */
export function canPlace(kind: CardKind, tile: Tile, vehicleCount: number, mask?: number): boolean {
  if (tile.off) return false;
  const track = trackOf(kind);
  if (track) {
    // 草の上の橋は立体交差：まっすぐの道か線路を1本だけ、十字にまたぐ（道どうし・線路どうしもOK）
    if (track.bridge && tile.ground !== 'water') {
      if (tile.deck || tile.building || tile.gate) return false;
      const under = tile.road && tile.rail ? 0 : tile.road || tile.rail;
      if (!under || !isStraight(under)) return false;
      return mask === undefined || (mask & under) === 0;
    }
    const other = tile[otherLayer(track.layer)];
    if (tile[track.layer] || tile.building || tile.deck) return false;
    // 川の上には まっすぐだけ（橋になる）
    if (tile.ground === 'water' && track.shape !== 'straight') return false;
    if (other) {
      if (track.shape !== 'straight' || !isStraight(other)) return false;
      // 踏切は十字に交わる向きだけ
      if (mask !== undefined && (mask & other) !== 0) return false;
    }
    return true;
  }
  switch (kind) {
    case 'station':
      return isStraight(tile.rail) && !tile.road && !tile.deck && tile.ground === 'grass' && tile.building === null;
    case 'busstop':
      // まっすぐの道の上（ふちに看板が立つ）
      return isStraight(tile.road) && !tile.rail && !tile.deck && tile.ground === 'grass' && tile.building === null;
    case 'crossing':
      // 道と線路が十字に交わっているところだけ
      return tile.road !== 0 && tile.rail !== 0 && !tile.gate && !tile.deck;
    case 'house':
    case 'tree':
    case 'firestation':
    case 'policestation':
    case 'hospital':
    case 'shop':
    case 'restaurant':
    case 'parking':
    case 'pier':
    case 'zoo':
    case 'animal':
    case 'barn':
    case 'feedstore':
    case 'crop':
      return tile.ground === 'grass' && !tile.road && !tile.rail && tile.building === null;
    case 'river':
      // 川は、何もない草のマスに（となりに川があるかは canPlaceInTown で見る）
      return tile.ground === 'grass' && !tile.road && !tile.rail && tile.building === null && !tile.deck && !tile.gate;
    case 'boat':
      return vehicleCount < MAX_VEHICLES && tile.ground === 'water';
    default:
      return vehicleCount < MAX_VEHICLES && (tile[layerOf(kind as VehicleKind)] !== 0 || tile.deck?.layer === layerOf(kind as VehicleKind));
  }
}

/** マスの道・線路のピース。up なら立体交差の橋（上の段）のほう */
export function pieceOf(tile: Tile, layer: Layer, up: boolean): number {
  return up ? (tile.deck?.layer === layer ? tile.deck.mask : 0) : tile[layer];
}

/**
 * side の辺から入ってきたとき、下の段と上の段（橋）のどちらにつながるか。
 * 橋は下のピースと十字なので、同じ辺に出口があるのはどちらか片方だけ。つながらなければ null
 */
export function entryLevel(tile: Tile, layer: Layer, side: number): boolean | null {
  if (tile[layer] & bit(side)) return false;
  if (tile.deck?.layer === layer && tile.deck.mask & bit(side)) return true;
  return null;
}

/** d の方向へ、となりのマスと本当につながっているか（両方に出口があるか）。up は橋の上から出るとき */
export function linked(tiles: Tile[], x: number, y: number, layer: Layer, d: number, up = false): boolean {
  if (!(pieceOf(tiles[idx(x, y)], layer, up) & bit(d))) return false;
  const nx = x + DIRS[d][0];
  const ny = y + DIRS[d][1];
  return inBounds(nx, ny) && entryLevel(tiles[idx(nx, ny)], layer, opp(d)) !== null;
}

/** マスの道か線路を時計回りに90度回す。踏切は回さない */
export function rotateTile(tile: Tile): boolean {
  if ((tile.road && tile.rail) || tile.deck) return false;
  const layer: Layer | null = tile.road ? 'road' : tile.rail ? 'rail' : null;
  if (!layer) return false;
  const list = SHAPES[shapeOf(tile[layer])];
  if (list.length <= 1) return false; // 十字路は回しても同じ
  const i = list.indexOf(tile[layer]);
  tile[layer] = list[(i + 1) % list.length];
  return true;
}

// 事件で出動する乗り物（消防車・パトカー・救急車）
export type Incident = 'fire' | 'police' | 'ambulance';
// 自分の建物に帰る乗り物（事件で出動する車と、トラクター）と、その乗り物が入る建物
// 救急車は消防署で待機する。トラクターは なやに帰るが、事件には出動しない
export type Responder = Incident | 'tractor' | 'zootruck';
export const RESPONDERS: Responder[] = ['fire', 'police', 'ambulance', 'tractor', 'zootruck'];
export const STATION_OF: Record<Responder, 'firestation' | 'policestation' | 'barn' | 'feedstore'> = {
  fire: 'firestation',
  police: 'policestation',
  ambulance: 'firestation',
  tractor: 'barn',
  zootruck: 'feedstore',
};
export const isResponder = (kind: CardKind): kind is Responder => (RESPONDERS as CardKind[]).includes(kind);
/** その建物に入る乗り物の一覧。消防署・警察署でなければ空 */
export function respondersOf(building: Building): Responder[] {
  return RESPONDERS.filter((r) => STATION_OF[r] === building);
}
/** なかまの車（絵のキー）が、どの はたらく車として走るか */
export function kindOfSkin(skin: string): VehicleKind {
  const v = VARIANTS.find((x) => x.key === skin);
  if (v?.sails) return 'boat';
  if (v?.family === 'fire' || v?.family === 'ambulance' || v?.family === 'police' || v?.family === 'bus') return v.family;
  return (CARD_INFO as Record<string, unknown>)[skin] ? (skin as VehicleKind) : 'car';
}
/** 車庫に入っている車（絵のキー）が、どの出動に使えるか */
export function responderOfSkin(skin: string): Responder | null {
  const k = kindOfSkin(skin);
  return isResponder(k) ? k : null;
}
/** なかまの車の、子どもに読む名前 */
export function skinName(skin: string): string {
  if ((CARD_INFO as Record<string, unknown>)[skin]) return CARD_INFO[skin as CardKind].name;
  const animal = ANIMALS.find((a) => a.key === skin);
  if (animal) return animal.name;
  const crop = CROPS.find((c) => c.key === skin);
  if (crop) return crop.name;
  if (buildingOf(skin)) return lookName(skin);
  return VARIANTS.find((x) => x.key === skin)?.name ?? '';
}
/** 1つの建物に入れられる車の数 */
export const GARAGE_MAX = 10;
/** その乗り物が建物の中にいるか */
export const inGarage = (tile: Tile, kind: Responder) => !!tile.garage?.some((s) => responderOfSkin(s) === kind);

/** 乗り物 kind を入れられる（まだ入れられる）建物か */
export const canPark = (tile: Tile, kind: Responder) => tile.building === STATION_OF[kind] && (tile.garage?.length ?? 0) < GARAGE_MAX;

export const hasHospital = (tiles: Tile[]) => tiles.some((t) => t.building === 'hospital');

/** その乗り物の建物が街にあるか。消防車・パトカーは、建物がないと置けない */
export const hasStation = (tiles: Tile[], kind: Responder) => tiles.some((t) => t.building === STATION_OF[kind]);

/** canPlace に加えて、街全体の条件（消防車には消防署、パトカーには警察署がいる）も見る */
/** 建物は同じ種類を重ねると、3段までパワーアップする */
export const MAX_BUILDING_LEVEL = 3;
export const levelOf = (tile: Tile) => tile.level ?? 1;

/** 重ねると、お楽しみの種類に変わる物（おみせ・レストラン・ちゅうしゃじょう・おうち・木） */
export const isMergeBase = (kind: CardKind | Building): kind is MergeBase => BUILDINGS.some((b) => b.base === kind);

/**
 * base を2つ重ねたときに できる物の絵のキー。
 * まちとカードに、同じ種類が2つあるか 大きい物があれば、その種類は出さない（ぜんぶ そうなったら、どれでも出る）。
 * 1つだけある種類は、そろえて大きくしやすいように出やすくする
 */
export function rollMerge(base: MergeBase, tiles: Tile[], hand: HandCard[]): string {
  const looks = [...tiles.map((t) => t.look), ...hand.flatMap((c) => Array<string | undefined>(c.uses).fill(c.skin))];
  const all = BUILDINGS.filter((b) => b.base === base);
  const count = (key: string) => looks.filter((l) => l === `${key}-1`).length;
  const open = all.filter((b) => count(b.key) < 2 && !looks.includes(`${b.key}-2`));
  const bag = (open.length ? open : all).flatMap((b) => Array<string>(open.length && count(b.key) === 1 ? 3 : 1).fill(b.key));
  return `${pick(bag)}-1`;
}

/** 重ねられないときに、わけを言うことば（同じ なかまの建物でないときは null） */
export function mergeHint(kind: CardKind, tile: Tile, skin?: string): string | null {
  if (tile.off || !isMergeBase(kind) || tile.building !== kind || canMerge(kind, tile, skin)) return null;
  return 'おなじ ものを かさねてね';
}

// 前の版で重ねた建物（段で覚えていた）を、近い絵の物に直す
const OLD_LOOKS: Partial<Record<MergeBase, [string, string]>> = {
  house: ['m-tall-1', 'm-tall-2'],
  tree: ['m-apple-1', 'm-sakura-2'],
  shop: ['m-department-1', 'm-department-2'],
  parking: ['m-multistory-1', 'm-multistory-2'],
};

/**
 * もう大きい物があるのに、同じ種類がもう1つあって重ねられないとき、片方を もとの物に分ける。
 * 分けてできる数（大きい物は4つ、小さい物は2つ）。分けるときでなければ 0
 */
export function splitCount(kind: CardKind, tile: Tile, skin?: string): number {
  if (tile.off || !isMergeBase(kind) || tile.building !== kind || !skin || !tile.look) return 0;
  if (buildingOf(skin) !== buildingOf(tile.look) || !(isBig(skin) || isBig(tile.look))) return 0;
  return isBig(skin) && isBig(tile.look) ? 4 : 2;
}

/** 同じ種類がもう大きくなっているとき、もう1つを n こ（2か4）に分けたことを言うことば */
export const splitWords = (base: MergeBase, n: number): string =>
  `おなじ ものが あったから、${CARD_INFO[base].name}が ${n === 4 ? (base === 'tree' ? 'よんほん' : 'よっつ') : base === 'tree' ? 'にほん' : 'ふたつ'} もどってきたよ！`;

/** kind の建物（skin は、重ねてできた物のとき）を、このマスの建物に重ねてパワーアップできるか */
export function canMerge(kind: CardKind, tile: Tile, skin?: string): boolean {
  // おみせ・おうちなどは、同じ物どうし（ふつうの物どうしか、同じ種類の まだ大きくない物どうし）だけ
  if (splitCount(kind, tile, skin)) return true;
  if (isMergeBase(kind)) return !tile.off && tile.building === kind && (tile.look ?? null) === (skin ?? null);
  // 動物園・畑の物は重ねない（動物や野菜は、となりに並べて広げる）
  if (kind === 'zoo' || kind === 'animal' || kind === 'barn' || kind === 'feedstore' || kind === 'crop') return false;
  return !tile.off && tile.building !== null && tile.building === kind && levelOf(tile) < MAX_BUILDING_LEVEL;
}

/** 畑のマスの育ちぐあい（0 芽、1 葉っぱ、2 実がなって とれる）。1日に1つ進み、実がなったら そのまま待つ */
export function cropStage(tile: Tile, today: string): 0 | 1 | 2 {
  const day = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d) / 86400000;
  };
  const n = day(today) - day(tile.cropDay ?? today);
  return n >= 2 ? 2 : n >= 1 ? 1 : 0;
}

/** 車のいない おうちには、車を止められる */
export const canParkHome = (tile: Tile) => tile.building === 'house' && !tile.homeCar;

/** 船がとまっていない ふなつきばか（1つに1そう） */
export const canDock = (tile: Tile) => tile.building === 'pier' && !tile.garage?.length;

export function canPlaceInTown(kind: CardKind, tiles: Tile[], tile: Tile, vehicleCount: number, mask?: number, skin?: string): boolean {
  if (kind === 'boat' && canDock(tile)) return true;
  if (kind === 'car' && canParkHome(tile)) return true;
  if (canMerge(kind, tile, skin)) return true;
  // 船着場は川のとなりに建てる
  if (kind === 'pier') return canPlace(kind, tile, vehicleCount) && nearWater(tiles, tiles.indexOf(tile));
  if (needsRoad(kind)) return canPlace(kind, tile, vehicleCount) && nearRoad(tiles, tiles.indexOf(tile));
  // 動物は動物園の入口から、野菜は なやから つなげて置く
  if (kind === 'animal' || kind === 'crop') return canPlace(kind, tile, vehicleCount) && joinsPark(tiles, tiles.indexOf(tile), parkOf(kind)!);
  if (isResponder(kind)) {
    if (!hasStation(tiles, kind)) return false;
    // 空いている消防署・警察署に、カードからじかに入れてもよい
    if (canPark(tile, kind)) return true;
  }
  return canPlace(kind, tile, vehicleCount, mask);
}

/** なぜ置けないかを音声で伝えるためのヒント */
export function hintFor(kind: CardKind, tiles: Tile[], vehicleCount: number): string | null {
  if (isVehicle(kind) && vehicleCount >= MAX_VEHICLES) return 'のりものが いっぱいだよ';
  if (isResponder(kind) && !hasStation(tiles, kind)) return `さきに ${CARD_INFO[STATION_OF[kind]].name}を おいてね`;
  if (kind === 'animal') return tiles.some((t) => t.building === 'zoo') ? 'どうぶつえんの となりに つなげてね' : 'さきに どうぶつえんの いりぐちを おいてね';
  if (kind === 'crop') return tiles.some((t) => t.building === 'barn' || t.building === 'crop') ? 'なやか はたけの となりに つなげてね' : 'さきに なやを おいてね';
  if (needsRoad(kind)) return tiles.some((t) => t.road) ? 'どうろの となりに おいてね' : 'さきに どうろを おいてね';
  if (kind === 'crossing') return 'どうろと せんろが まじわる ところに おいてね';
  if (kind === 'station' || kind === 'train') {
    if (!tiles.some((t) => t.rail)) return 'さきに せんろを おいてね';
  }
  if (kind === 'station') return 'まっすぐの せんろに おいてね';
  if (kind === 'busstop') return tiles.some((t) => t.road) ? 'まっすぐの どうろに おいてね' : 'さきに どうろを おいてね';
  if (kind === 'pier' || kind === 'boat') {
    if (!tiles.some((t) => !t.off && t.ground === 'water')) return 'うえの かわの ボタンで、かわを つくってね';
  }
  if (kind === 'pier') return 'かわの となりの くさに おいてね';
  if (kind === 'boat') return 'かわに おいてね';
  if (kind === 'car' && tiles.some(canParkHome)) return null;
  if (isVehicle(kind) && kind !== 'train' && !tiles.some((t) => t.road)) return 'さきに どうろを おいてね';
  return null;
}

// 最初の手札。使い切ったら、ミッションをクリアしてカードをもらう
// 車と電車は1台ずつ、木は1本。おうちもある。はたらく車は、プレゼントでもらう
const FIRST_HAND: CardKind[] = ['road', 'roadCurve', 'rail', 'house', 'tree', 'car', 'train'];
const pick = <T>(list: T[]): T => list[Math.floor(Math.random() * list.length)];
// 問題のごほうびは、まちを作るものだけ。乗り物や、事件に使う建物は プレゼントや まちを広げたときにもらう
const OTHER_WEIGHTS: Array<[CardKind, number]> = [
  ['station', 2], ['house', 3], ['tree', 3], ['crossing', 2], ['shop', 3], ['restaurant', 3], ['parking', 3],
];
/** ごほうびに出るカードか */
export const isRewardKind = (kind: CardKind) => !!trackOf(kind) || OTHER_WEIGHTS.some(([k]) => k === kind);

export function makeCard(kind: CardKind): HandCard {
  return { kind, uses: CARD_INFO[kind].uses, rot: 0 };
}

export function firstHand(): HandCard[] {
  return FIRST_HAND.map((k) => (k === 'tree' ? { ...makeCard(k), uses: 1 } : makeCard(k)));
}

function weighted(list: Array<[CardKind, number]>): CardKind {
  const total = list.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of list) {
    r -= w;
    if (r < 0) return k;
  }
  return list[0][0];
}

/** ごほうびの1つ分。乗り物には、走る道か線路のカードがおまけで付く */
export type Reward = CardKind[];

/** 乗り物に付けるおまけのカード */
function companionOf(kind: VehicleKind, hasRail: boolean): CardKind {
  if (kind === 'boat') return 'river';
  if (kind === 'train') return hasRail ? pick<TrackKind>(['rail', 'railCurve']) : 'rail';
  return pick<TrackKind>(['road', 'roadCurve']);
}

// ごほうびの なかま分け。並べるときは、道2つ・線路2つ・建物など4つにする
const ROAD_POOL: Array<[CardKind, number]> = [['road', 3], ['roadCurve', 3], ['roadTee', 2], ['roadCross', 2]];
const RAIL_POOL: Array<[CardKind, number]> = [['rail', 3], ['railCurve', 3], ['railTee', 2], ['crossing', 2]];
const PLACE_POOL: Array<[CardKind, number]> = OTHER_WEIGHTS.filter(([k]) => k !== 'crossing');
const groupOf = (kind: CardKind): 'road' | 'rail' | 'place' =>
  ROAD_POOL.some(([k]) => k === kind) ? 'road' : RAIL_POOL.some(([k]) => k === kind) ? 'rail' : 'place';

/**
 * ミッションのごほうびに並べる8つ：道が2つ、線路が2つ、建物など（えき・おうち・き・おみせ・レストラン・ちゅうしゃじょう）が4つ。
 * この順（道・道・線路・線路・建物×4）で返す。まちに道がないときは、建物などは3つになる。線路がまだないときは、1つめを まっすぐの線路にする。
 * need（事件を片づけるのに足りないカード）があれば、同じ なかまの1つと入れかえて必ず並べる。
 */

export function rewardChoices(tiles: Tile[], need: CardKind | null = null): Reward[] {
  const hasRail = tiles.some((t) => t.rail);
  const skip = new Set<CardKind>();
  const boost = new Set<CardKind>();
  // 踏切は、道と線路がどちらもできてから
  if (!tiles.some((t) => t.rail) || !tiles.some((t) => t.road)) skip.add('crossing');
  if (!tiles.some((t) => t.road)) {
    skip.add('shop');
    skip.add('restaurant');
    skip.add('parking');
  }
  if (need && !isRewardKind(need)) need = null;
  // 線路がまだないときは、1つめを まっすぐの線路にする
  const firstRail: Array<[CardKind, number]> = hasRail ? RAIL_POOL : [['rail', 1]];
  /** pool から、まだ並べていない物を1つ（選べる物がなければ null） */
  const draw = (pool: Array<[CardKind, number]>, taken: CardKind[]): CardKind | null => {
    const left = pool.filter(([k]) => !taken.includes(k) && !skip.has(k)).map(([k, w]): [CardKind, number] => [k, boost.has(k) ? 2 : w]);
    return left.length ? weighted(left) : null;
  };
  const kinds: CardKind[] = [];
  const plan: Array<Array<[CardKind, number]>> = [ROAD_POOL, ROAD_POOL, firstRail, RAIL_POOL, PLACE_POOL, PLACE_POOL, PLACE_POOL, PLACE_POOL];
  for (const pool of plan) {
    const k = draw(pool, kinds);
    if (k) kinds.push(k);
  }
  // 事件に足りないカードは、同じ なかまの いちばん後ろと入れかえる
  if (need && !kinds.includes(need)) {
    const g = groupOf(need);
    let at = -1;
    kinds.forEach((k, i) => {
      if (groupOf(k) === g) at = i;
    });
    if (at >= 0) kinds[at] = need;
    else kinds.push(need);
  }
  // 道・道・線路・線路・建物×4 の順（画面では、なかまごとに縦に並ぶ）
  return kinds.map((k): Reward => (isVehicle(k) ? [k, companionOf(k, hasRail)] : [k]));
}

// 遊び方を大きく変えたので、前の版（tiny-transit-v2）の街は読まずに、最初から始める
export const SAVE_KEY = 'tiny-transit-v3';

/**
 * 手札（ストック）を整える。空き(null)を除き、同じ種類のカードは1つにまとめて残り回数を足す。
 * 4枚固定だったころの保存データもこれで読める。
 */
export function normalizeStock(hand: Array<HandCard | null>): HandCard[] {
  const out: HandCard[] = [];
  for (const card of hand) {
    if (!card || card.uses <= 0) continue;
    if (card.kind === 'river') continue; // 川は「かわ」ボタンで いつでも作れるようになったので、前の版の川のカードは外す
    // 前の版の橋のカードは、まっすぐのカードに変える（川に置けば橋になる）
    const c = { ...card, kind: plainKind(card.kind) };
    const same = out.find((o) => sameCard(o, c));
    if (same) {
      same.uses += c.uses;
      if (c.gift) same.gift = true;
    } else out.push({ kind: c.kind, uses: c.uses, rot: c.rot ?? 0, skin: c.skin, gift: c.gift });
  }
  return out;
}

/** 野菜は、動物と同じで1種類に1つ。2つもらえたころのカードは1つに減らし、もう畑にある野菜のカードは外す */
export function oneOfEachCrop(hand: HandCard[], tiles: Tile[]): HandCard[] {
  const planted = new Set(tiles.filter((t) => t.building === 'crop').map((t) => t.crop));
  return hand.filter((c) => c.kind !== 'crop' || !planted.has(c.skin)).map((c) => (c.kind === 'crop' ? { ...c, uses: 1 } : c));
}

/** 同じカードか（なかまの車は、絵のキーまで同じとき） */
const sameCard = (a: { kind: CardKind; skin?: string }, b: { kind: CardKind; skin?: string }) =>
  a.kind === b.kind && (a.skin ?? null) === (b.skin ?? null);

/** もらったカードをストックに足す。同じ種類があれば重ね、いちばん上（先頭）に出す */
export function addToStock(stock: HandCard[], kind: CardKind, opt: { skin?: string; gift?: boolean } = {}): HandCard[] {
  const key = { kind, skin: opt.skin };
  const same = stock.find((c) => sameCard(c, key));
  const rest = stock.filter((c) => c !== same);
  const card: HandCard = same ? { ...same, uses: same.uses + CARD_INFO[kind].uses } : { ...makeCard(kind), skin: opt.skin };
  if (opt.gift) card.gift = true;
  return [card, ...rest];
}

/** 地図から回収したものを、1回ぶんのカードとしてストックに戻す。いちばん上に出す */
export function returnToStock(stock: HandCard[], kind: CardKind, rot = 0, skin?: string): HandCard[] {
  const key = { kind, skin };
  const same = stock.find((c) => sameCard(c, key));
  const rest = stock.filter((c) => c !== same);
  const card: HandCard = same ? { ...same, uses: same.uses + 1 } : { kind, uses: 1, rot, skin };
  return [card, ...rest];
}

export function loadSave(): SaveData | null {
  try {
    localStorage.removeItem('tiny-transit-v1'); // 試作1版の保存は形が違うので捨てる
    if (new URLSearchParams(location.search).has('reset')) {
      localStorage.removeItem(SAVE_KEY);
      // 再読み込みのたびに消えないよう、URL から外しておく
      history.replaceState(null, '', location.pathname);
      return null;
    }
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    // 地図が 8×6 だったころの保存は、広い世界のまんなかに移す
    if (data.version === 2 && data.tiles.length === VIEW_COLS * VIEW_ROWS) {
      const world = createMap();
      data.tiles.forEach((t, i) => {
        const w = { ...t };
        delete w.off;
        world[idx(START.x + (i % VIEW_COLS), START.y + Math.floor(i / VIEW_COLS))] = w;
      });
      data.tiles = world;
      data.vehicles = data.vehicles.map((v) => ({ ...v, x: v.x + START.x, y: v.y + START.y }));
    }
    if (data.version !== 2 || data.tiles.length !== COLS * ROWS || !Array.isArray(data.hand)) return null;
    for (const t of data.tiles) {
      delete t.parked;
      // 前の版の立体交差（上を通るほうを over で覚えていた）を、上の段に移す
      if (t.over) {
        if (t[t.over]) t.deck = { layer: t.over, mask: t[t.over] };
        t[t.over] = 0;
      }
      delete t.over;
      if (isMergeBase(t.building) && t.level) {
        const old = OLD_LOOKS[t.building];
        if (old && !t.look && t.level > 1) t.look = old[t.level > 2 ? 1 : 0];
        delete t.level;
      }
    }
    return { ...data, hand: normalizeStock(data.hand) };
  } catch {
    return null;
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // 保存できなくても遊びは止めない
  }
}
