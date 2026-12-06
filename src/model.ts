// 地図・カード・山札のデータとルール。描画には依存しない。

export const COLS = 8;
export const ROWS = 6;
export const RIVER_COL = 5;
export const MAX_VEHICLES = 14;

export type Ground = 'grass' | 'water';
export type Building = 'house' | 'tree' | 'station' | null;
export type Layer = 'road' | 'rail';

export interface Tile {
  ground: Ground;
  road: boolean;
  rail: boolean;
  building: Building;
}

export type VehicleKind = 'car' | 'bus' | 'train' | 'fire' | 'ambulance';
export type CardKind = 'road' | 'rail' | 'station' | 'house' | 'tree' | VehicleKind;
export type Category = 'track' | 'building' | 'vehicle';

export interface HandCard {
  kind: CardKind;
  uses: number;
}

export interface SavedVehicle {
  kind: VehicleKind;
  x: number;
  y: number;
}

export interface SaveData {
  version: 1;
  tiles: Tile[];
  vehicles: SavedVehicle[];
  hand: HandCard[];
  deckIndex: number;
}

export const CARD_INFO: Record<CardKind, { name: string; uses: number; category: Category }> = {
  road: { name: 'どうろ', uses: 3, category: 'track' },
  rail: { name: 'せんろ', uses: 3, category: 'track' },
  station: { name: 'えき', uses: 1, category: 'building' },
  house: { name: 'おうち', uses: 1, category: 'building' },
  tree: { name: 'き', uses: 1, category: 'building' },
  car: { name: 'くるま', uses: 1, category: 'vehicle' },
  bus: { name: 'バス', uses: 1, category: 'vehicle' },
  train: { name: 'でんしゃ', uses: 1, category: 'vehicle' },
  fire: { name: 'しょうぼうしゃ', uses: 1, category: 'vehicle' },
  ambulance: { name: 'きゅうきゅうしゃ', uses: 1, category: 'vehicle' },
};

export const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export const idx = (x: number, y: number) => y * COLS + x;
export const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < COLS && y < ROWS;

export function isVehicle(kind: CardKind): kind is VehicleKind {
  return CARD_INFO[kind].category === 'vehicle';
}

export function layerOf(kind: VehicleKind): Layer {
  return kind === 'train' ? 'rail' : 'road';
}

export function createMap(): Tile[] {
  const tiles: Tile[] = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      tiles.push({ ground: x === RIVER_COL ? 'water' : 'grass', road: false, rail: false, building: null });
    }
  }
  return tiles;
}

export function canPlace(kind: CardKind, tile: Tile, vehicleCount: number): boolean {
  switch (kind) {
    case 'road':
      // 線路の上に置くと踏切、川の上に置くと橋になる
      return !tile.road && tile.building === null;
    case 'rail':
      return !tile.rail && tile.building === null;
    case 'station':
      return tile.rail && !tile.road && tile.ground === 'grass' && tile.building === null;
    case 'house':
    case 'tree':
      return tile.ground === 'grass' && !tile.road && !tile.rail && tile.building === null;
    default:
      return vehicleCount < MAX_VEHICLES && tile[layerOf(kind)];
  }
}

/** 乗り物以外のカードを地図に反映する */
export function applyPlace(kind: CardKind, tile: Tile): void {
  if (kind === 'road') tile.road = true;
  else if (kind === 'rail') tile.rail = true;
  else if (kind === 'station' || kind === 'house' || kind === 'tree') tile.building = kind;
}

/** そのマスから同じ種類の道（線路）がつながっている方向 */
export function connections(tiles: Tile[], x: number, y: number, layer: Layer): Array<readonly [number, number]> {
  return DIRS.filter(([dx, dy]) => {
    const nx = x + dx;
    const ny = y + dy;
    return inBounds(nx, ny) && tiles[idx(nx, ny)][layer];
  });
}

/** なぜ置けないかを音声で伝えるためのヒント */
export function hintFor(kind: CardKind, tiles: Tile[], vehicleCount: number): string | null {
  if (isVehicle(kind) && vehicleCount >= MAX_VEHICLES) return 'のりものが いっぱいだよ';
  if (kind === 'station' || kind === 'train') {
    if (!tiles.some((t) => t.rail)) return 'さきに せんろを おいてね';
  }
  if (isVehicle(kind) && kind !== 'train' && !tiles.some((t) => t.road)) return 'さきに どうろを おいてね';
  return null;
}

// 試作では、置いたぶんだけ山札から自動で補充する（本番ではミッションの報酬になる）
const FIRST_HAND: CardKind[] = ['road', 'road', 'house', 'car'];
const SEQUENCE: CardKind[] = [
  'road', 'car', 'rail', 'rail', 'station', 'train', 'tree', 'bus',
  'rail', 'road', 'fire', 'house', 'ambulance', 'rail', 'tree', 'road',
];
const WEIGHTS: Array<[CardKind, number]> = [
  ['road', 3], ['rail', 3], ['station', 1], ['house', 2], ['tree', 2],
  ['car', 2], ['bus', 1], ['train', 2], ['fire', 1], ['ambulance', 1],
];

export function makeCard(kind: CardKind): HandCard {
  return { kind, uses: CARD_INFO[kind].uses };
}

export function firstHand(): HandCard[] {
  return FIRST_HAND.map(makeCard);
}

export function drawCard(deckIndex: number, hand: HandCard[]): { card: HandCard; deckIndex: number } {
  if (deckIndex < SEQUENCE.length) {
    return { card: makeCard(SEQUENCE[deckIndex]), deckIndex: deckIndex + 1 };
  }
  // 同じカードが3枚並ばないようにする
  const candidates = WEIGHTS.filter(([k]) => hand.filter((c) => c.kind === k).length < 2);
  const total = candidates.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [k, w] of candidates) {
    r -= w;
    if (r < 0) return { card: makeCard(k), deckIndex };
  }
  return { card: makeCard('road'), deckIndex };
}

const SAVE_KEY = 'tiny-transit-v1';

export function loadSave(): SaveData | null {
  try {
    if (new URLSearchParams(location.search).has('reset')) {
      localStorage.removeItem(SAVE_KEY);
      // 再読み込みのたびに消えないよう、URL から外しておく
      history.replaceState(null, '', location.pathname);
      return null;
    }
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as SaveData;
    if (data.version !== 1 || data.tiles.length !== COLS * ROWS || data.hand.length !== 4) return null;
    return data;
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
