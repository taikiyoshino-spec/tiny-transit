import Phaser from 'phaser';
import {
  COLS,
  ROWS,
  CARD_INFO,
  DIRS,
  bit,
  canPlace,
  canPlaceInTown,
  canPark,
  GARAGE_MAX,
  kindOfSkin,
  responderOfSkin,
  skinName,
  CHUNK,
  DIR_LIST,
  VIEW_COLS,
  VIEW_ROWS,
  GROW_STAMPS,
  hasRoomToGrow,
  growMap,
  growCount,
  pierSide,
  grownRegion,
  regionOf,
  type Dir,
  canParkHome,
  canDock,
  type SavedVehicle,
  canMerge,
  isMergeBase,
  mergeHint,
  rollMerge,
  splitCount,
  canFlood,
  needsRoad,
  nearRoad,
  splitWords,
  levelOf,
  MAX_BUILDING_LEVEL,
  MAX_VEHICLES,
  hasStation,
  isResponder,
  respondersOf,
  inGarage,
  hasHospital,
  STATION_OF,
  cropStage,
  oneOfEachCrop,
  type Incident,
  type Responder,
  cardMask,
  createMap,
  dirsOf,
  addToStock,
  returnToStock,
  normalizeStock,
  rewardChoices,
  firstHand,
  hintFor,
  joinsPark,
  parkOf,
  parkTiles,
  plainKind,
  idx,
  inBounds,
  isStraight,
  isVehicle,
  layerOf,
  linked,
  pieceOf,
  entryLevel,
  loadSave,
  opp,
  rotateCard,
  rotateTile,
  SHAPES,
  shapeOf,
  canRotate,
  trackKindOf,
  trackOf,
  writeSave,
  type CardKind,
  type HandCard,
  type Layer,
  type SaveData,
  type Tile,
  type VehicleKind,
} from './model';
import { PIER_LAYOUT, RIDER_COLORS, COLOR, TILE, drawBridgePiece, drawRailPiece, drawRoadPiece, drawZebra, carryKey, iconKey, makeTextures } from './textures';
import { say as rawSay, sayBoth, sfx as rawSfx } from './sound';
import type { BookData } from './BookScene';
import { BUILDINGS, buildingOf, isBig, lookName, makeBuildingTextures, type MergeBase } from './buildings';
import { makePeopleTextures } from './people';
import { hideWake, showWake } from './parentGate';
import { STATION_NAMES, STATION_RISE, makeStationTextures } from './stations';
import { makeKeeperTextures } from './keeper';
import { Feeding } from './feeding';
import { SCALE as WALKER_SCALE, Walkers, type Walker } from './walkers';
import { SIDE, zebraTiles, type Crossing } from './sidewalk';
import { emptyLog, logAnswer, type QuizLog } from './quizLog';
import { englishName, englishScores, setEnglishScores } from './english';

/** 問題をやっている間は、まちの音（効果音・読み上げ）を鳴らさない。問題の声が聞き取りにくくなるため */
let townQuiet = false;
const sfx = new Proxy(rawSfx, {
  get: (o, k) => (townQuiet ? () => {} : Reflect.get(o, k)),
}) as typeof rawSfx;
const say: typeof rawSay = (...args) => {
  if (!townQuiet) rawSay(...args);
};
import {
  MAX_LEVELS,
  QUESTIONS_PER_MISSION,
  defaultProgress,
  levelCap,
  growPlan,
  nextMissionType,
  recordAnswer,
  unlockedTypes,
  type MissionType,
  type Progresses,
} from './missions';
import type { MissionStart, Present } from './MissionScene';
import { FAMILY_NAME, VARIANTS, makeVariantTextures, type Family } from './variants';
import { ANIMALS, makeAnimalTextures, sleepKey } from './animals';
import { CROPS, drawSoil, makeFarmTextures } from './farm';

// 画面の配置（1280×720 を基準に端末へ合わせて拡大縮小する）
const MAP_X = 120;
const MAP_Y = 45;
const CARD_W = 270;
const CARD_H = 130;
const CARD_X = 1125; // カードの中心
const cardY = (slot: number) => 135 + slot * 144;
// 地図から持ち上げた物をここ（カード置き場）で離すと、カードに戻る
const RETURN_X = CARD_X - CARD_W / 2 - 20;
const SLOTS = 4; // 一度に見せるカードの数
// 選んでいるカードの左上に出る「×」（カードの中心からの位置）。さわると選ぶのをやめる
const CANCEL = { dx: -CARD_W / 2 + 30, dy: -CARD_H / 2 + 28, r: 22 };
const PAGE_UP = { x: CARD_X, y: 34 };
const PAGE_DOWN = { x: CARD_X, y: 684 };
const PAGE_W = 150;
const PAGE_H = 48;
const UNDO = { x: 60, y: 100, r: 46 };
const MISSION = { x: 60, y: 604, r: 50 };
const DRAG_START = 18;
// 地図の見える窓（この中で、広い世界の一部を見せる）
const VIEW_W = VIEW_COLS * TILE;
const VIEW_H = VIEW_ROWS * TILE;
// 地図のふちの矢印ボタン（見る場所を動かす／まちを広げる）
const ARROW_R = 30;
const ARROW_POS: Record<Dir, { x: number; y: number }> = {
  left: { x: 60, y: 352 },
  right: { x: MAP_X + VIEW_W - 12, y: MAP_Y + VIEW_H / 2 },
  up: { x: MAP_X + VIEW_W / 2, y: MAP_Y - 14 },
  down: { x: MAP_X + VIEW_W / 2, y: MAP_Y + VIEW_H + 14 },
};
// まちを広げたときに もらう なかま（この順番）。建物と、その なかまの車1台（動物園は ぞう、畑は トラクターと とまと）をセットで もらう
type StarterItem = CardKind | { kind: CardKind; skin: string };
const FAMILY_STARTERS: Array<{ family: Family; items: StarterItem[]; words: string }> = [
  { family: 'police', items: ['police', 'policestation'], words: 'けいさつしょと パトカー！ まちに おいてね' },
  { family: 'zoo', items: ['zootruck', 'feedstore', { kind: 'animal', skin: 'a-elephant' }, 'zoo'], words: 'どうぶつえんと ぞうと、えさの そうこと トラック！ まちに おいてね' },
  { family: 'farm', items: [{ kind: 'crop', skin: 'c-tomato' }, 'tractor', 'barn'], words: 'なやと トラクターと とまと！ まちに おいてね' },
  { family: 'ambulance', items: ['ambulance', 'hospital'], words: 'びょういんと きゅうきゅうしゃ！ まちに おいてね' },
  { family: 'port', items: ['boat', 'pier'], words: 'ふなつきばと ふね！ ふなつきばは、かわの となりに おいてね' },
  { family: 'bus', items: ['bus', 'busstop'], words: 'バスていと バス！ まちに おいてね' },
];

const SPEED: Record<VehicleKind, number> = { car: 1.2, bus: 0.9, train: 1.4, fire: 1.5, ambulance: 1.5, police: 1.5, boat: 0.55, tractor: 0.7, zootruck: 1.1 };
// 事件（火事・どろぼう）が起きるまでの秒数（おうちがあるときだけ数える）
const FIRST_INCIDENT = 20;
// 動物園のトラックが、木の実集めと買い物をあきらめて帰りはじめるまでの秒数（ふつうは、集め終わると すぐ帰る）
const TRUCK_TIME = 60;
const nextIncident = () => 40 + Math.random() * 30;

// 1日に遊ぶ問題の回数。これだけクリアすると夕方になる。
// 夕方は問題は出ないが好きなだけ遊べて、子どもが月のボタンで「おやすみ」を選ぶと、まちが眠る（次の日の朝4時まで）
const MISSIONS_PER_DAY = 3;
// 夕方のあいだ、「そろそろ おやすみ」と声をかける間隔（ミリ秒）。声だけで、勝手に夜にはしない
const EVENING_CALL_MS = 180000;
// 夕方の地図にかける、夕焼け色のこさ
const DUSK_ALPHA = 0.26;
// もどすボタンの下（左の「ひろげる」ボタンと重ならない高さ）
const SUN = { x: 60, y: 218 };
// 左の「ひろげる」ボタンと、星のボタンのあいだ。あと何個スタンプをためると まちを広げられるか
const GROW_METER = { x: 60, y: 478, w: 100, h: 108 };
// 月を押したあとの画面。大きな「おやすみ」と、すみの小さな「もどる」
const ASK = { sleep: { x: 640, y: 372, w: 460, h: 270 }, back: { x: 356, y: 550, w: 116, h: 52 } };
// スタンプカード（画面いっぱいに出す）。左からスタンプが7つ並び、右はしが「まちが ひろがる」ゴール
const STAMP_CARD = { x0: 150, step: 126, y: 345, r: 50, goalX: 1080, goalR: 84, btn: { x: 640, y: 572, w: 300, h: 88 } };
// 「ずかん」のボタン（地図の左上のふち）
const BOOK = { x: 215, y: 22, w: 176, h: 40 };
// 草と川を いつでも変えられるボタン（ずかんの右）。使わないまま しばらくたつと、しぜんに終わる
const RIVER_BTN = { x: 405, y: 22, w: 176, h: 40 };
const RIVER_IDLE_MS = 20000;
/** きょうの日付。朝4時で次の日になる */
const today = () => {
  const d = new Date(Date.now() - 4 * 3600 * 1000);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

// 事件ごとの、乗り物・建物・ことば
const INCIDENT: Record<Incident, { start: string; go: string; done: string }> = {
  ambulance: {
    start: 'たいへん！ けがを した ひとが いるよ。',
    go: 'きゅうきゅうしゃ しゅつどう！',
    done: 'びょういんで げんきに なったよ！ ありがとう',
  },
  fire: { start: 'たいへん！ おうちが かじだよ。', go: 'しょうぼうしゃ しゅつどう！', done: 'しょうか できたね！ ありがとう' },
  police: {
    start: 'たいへん！ おうちに どろぼうが はいったよ。じけんだよ！',
    go: 'パトカー しゅつどう！',
    done: 'どろぼうを つかまえたよ！ ありがとう',
  },
};
const sirenOf = (r: Responder) => (r === 'police' ? sfx.police : r === 'ambulance' ? sfx.ambulance : r === 'tractor' ? sfx.tractor : r === 'zootruck' ? sfx.honk : sfx.siren);
// 車庫のどこに、どの大きさで見せるか（建物のまんなかからのずれ）
const GARAGE_SLOT: Record<Responder, { dx: number; dy: number; w: number; h: number; scale: number }> = {
  fire: { dx: -21, dy: 22, w: 38, h: 40, scale: 0.38 },
  ambulance: { dx: 21, dy: 22, w: 38, h: 40, scale: 0.38 },
  police: { dx: 11, dy: 21, w: 44, h: 38, scale: 0.44 },
  tractor: { dx: -6, dy: 24, w: 40, h: 40, scale: 0.44 },
  zootruck: { dx: -12, dy: 26, w: 40, h: 40, scale: 0.46 },
};
const nameOf = (k: CardKind) => CARD_INFO[k].name;
/** 車庫の車（絵のキー）を、カードや乗り物の skin にするとき。ふつうの車（ポンプ車など）は skin なし */
const cardSkin = (s: string): string | undefined => (kindOfSkin(s) === s ? undefined : s);
/** 事件が起きる順番を決めるときの並び */
const RESPONDER_ORDER: Incident[] = ['fire', 'police', 'ambulance'];

const CATEGORY_COLOR = { track: 0x94a3b8, building: 0xf59e0b, vehicle: 0x3b82f6 };

/**
 * 乗り物は「いまいるマス」と「入ってきた辺 → 出ていく辺」を持ち、
 * t（0→1）でピースの形（まっすぐ／カーブ）に沿って進む。
 */
interface Vehicle {
  kind: VehicleKind;
  skin?: string; // なかまの車の絵（はしご車など）
  up?: boolean; // 立体交差の橋（上の段）を走っている
  sprite: Phaser.GameObjects.Image;
  x: number;
  y: number;
  ent: number;
  ex: number;
  t: number;
  wait: number;
  stopped: boolean; // このマスの駅にもう止まったか
  noPark?: number; // 消防署から出たばかりの消防車が、すぐ入り直さないための秒数
  home?: number; // 出てきた建物のマス（-1 は決まっていない）。しばらく走ったら、ここへ帰る
  homeAfter?: number; // 帰りはじめるまでの秒数（0 になったら、道をたどって建物へ向かう）
  riders?: Rider[]; // 乗っているお客さん（バス・電車）
  seen?: Set<number>; // 動物園のトラックが、このおでかけで もう寄った木やお店
}

/** 乗っているお客さん。dest のマスの駅・バス停で降りる */
interface Rider {
  color: number;
  dest: number;
  stops: number; // 乗ってから止まった回数（同じ駅にもどって降りるときに使う）
  walker?: Walker; // 歩いてきた まちの人（walkers.ts）。いなければ、ホームにいる小さなお客さん
}

// バス・電車に乗れる人数と、窓から見える顔の位置（乗り物のまんなか下からのずれ）
const SEATS: Partial<Record<VehicleKind, Array<[number, number]>>> = {
  bus: [[-31, -33], [-13, -33], [5, -33], [23, -33]],
  train: [[-29, -31], [-9, -31], [11, -31]],
  boat: [[-18, -26], [0, -26], [18, -26]],
};
// おうちの車の止める場所と、お店・駐車場の止める場所（マスのまんなかからのずれ）
// 遊びに出た はたらく車が、帰りはじめるまでの秒数
const HOME_AFTER = 25;
const HOME_SLOT = { dx: 34, dy: 40, scale: 0.36 };
/** 道を走る乗り物の大きさ。たての道でも、歩道の人に重ならないように */
const ROAD_SIZE = 0.8;
/** おうちや駐車場に止まるときの大きさ（道を走る絵をもとにした倍率） */
const PARKED_SCALE = HOME_SLOT.scale / ROAD_SIZE;
const LOT_SLOTS: Record<'shop' | 'restaurant' | 'parking', Array<[number, number]>> = {
  shop: [[-23, 31], [23, 31]],
  restaurant: [[-23, 31], [23, 31]],
  parking: [[-23, -20], [23, -20], [-23, 23], [23, 23]],
};
// 車を止められる建物（船着場は駐車場つき）
const isLot = (b: Tile['building']): b is 'shop' | 'restaurant' | 'parking' | 'pier' => b === 'shop' || b === 'restaurant' || b === 'parking' || b === 'pier';
const SIDE_KEY = ['e', 'w', 's', 'n'] as const;
// 船・水の上の橋の深さ。船は橋の下をくぐり、道の乗り物は橋の上を走る
const BOAT_DEPTH = 7;
const WATER_BRIDGE_DEPTH = 8;
/** ふなつきばに とまっている船の大きさ（横を通る船と重ならないよう、小さめ） */
const DOCK_SCALE = 0.62;
// おうちの車が、人を送っていく施設（人が降りて中に入り、しばらくして戻ってくる）。
// 一般の人が行く施設を足したら、ここにも加える
const VISIT_PLACES: Array<Tile['building']> = ['hospital', 'zoo'];
const VISIT_WORDS: Partial<Record<Exclude<Tile['building'], null>, string>> = {
  hospital: 'びょういんに ついたよ',
  zoo: 'どうぶつえんに ついたよ',
};
/** 動物のマスに描く動物の大きさ（絵は 200×168） */
const ANIMAL_SCALE = 0.46;
const animalName = (key?: string) => ANIMALS.find((a) => a.key === key)?.name ?? CARD_INFO.animal.name;
/** 柵でつながる、動物園のマスか */
const isZooTile = (t: Tile) => parkOf(t.building) === 'zoo';
const isFarmTile = (t: Tile) => parkOf(t.building) === 'barn';
/** 畑のマスに描く野菜の大きさ（絵は 200×200 で、1マスいっぱい） */
const CROP_SCALE = TILE / 200;
const cropOf = (key?: string) => CROPS.find((c) => c.key === key) ?? CROPS[0];

// 立体交差の橋を、下をくぐる乗り物より手前に描くための深さ
const OVER_DEPTH = 60;
// 駅・バス停で、その乗り物が止まる
const STOP_FOR: Partial<Record<VehicleKind, Tile['building']>> = { train: 'station', bus: 'busstop' };

/** 横断歩道のまんなかから、車が止まるところまで */
const CAR_STOP = 62;
const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
/** 点 p と、線 a-b の近さ */
function gapToLine(p: { x: number; y: number }, l: { ax: number; ay: number; bx: number; by: number }): number {
  const dx = l.bx - l.ax;
  const dy = l.by - l.ay;
  const len = dx * dx + dy * dy;
  const k = len ? Phaser.Math.Clamp(((p.x - l.ax) * dx + (p.y - l.ay) * dy) / len, 0, 1) : 0;
  return Math.hypot(p.x - l.ax - dx * k, p.y - l.ay - dy * k);
}

interface Press {
  kind: 'card' | 'map' | 'undo' | 'mission' | 'pageUp' | 'pageDown' | 'arrow' | 'growMeter' | 'book' | 'river';
  slot: number;
  dir?: Dir;
  x: number;
  y: number;
}

/** 地図から持ち上げて動かしている物 */
interface Moving {
  from: { x: number; y: number };
  before: string; // 持ち上げる前の状態（もどす用）
  vehicle?: Vehicle;
  dock?: number; // その船が とまっていた ふなつきばのマス
  building?: Exclude<Tile['building'], null>;
  garage?: string[]; // 動かしている消防署・警察署に入っていた乗り物
  homeCar?: boolean; // 動かしている おうちの車
  level?: number; // 動かしている建物のパワーアップの段
  look?: string; // 動かしている、重ねてできた物の絵
  animal?: string; // 動かしている動物のマスの動物
  park?: number[]; // 動物・動物園の入口（畑は野菜・なや）を動かすとき、入口からつながっていた ほかのマス（はなればなれにしない）
  crop?: string; // 動かしている畑のマスの野菜と、植えた日
  cropDay?: string;
  gate?: boolean; // 踏切（遮断機）を動かしている
  track?: { kind: CardKind; layer: Layer; mask: number; carried: Vehicle[]; deck: boolean };
  ghost?: Phaser.GameObjects.Image;
}

const center = (x: number, y: number) => ({ x: MAP_X + x * TILE + TILE / 2, y: MAP_Y + y * TILE + TILE / 2 });

// 柵の色（横木・くい・くいのふち）。畑は土が茶色なので、まぎれないように明るい木の色にする
const FENCE = { zoo: [0xb45309, 0x78350f, 0x78350f], farm: [0xf0d3a0, 0xfff3d6, 0x8a5a2b] };
/** 動物・畑のマスの d の辺に、木の柵を描く（px, py はマスの左上） */
function drawFence(g: Phaser.GameObjects.Graphics, px: number, py: number, d: number, [rail, post, edge] = FENCE.zoo): void {
  const horizontal = d === 2 || d === 3; // 南・北の辺
  const at = d === 0 ? px + TILE - 5 : d === 1 ? px + 5 : d === 2 ? py + TILE - 5 : py + 5;
  // 横木2本と、くい
  g.fillStyle(rail);
  for (const off of [-3, 3]) {
    if (horizontal) g.fillRect(px, at + off - 1.5, TILE, 3);
    else g.fillRect(at + off - 1.5, py, 3, TILE);
  }
  for (let k = 0; k <= 5; k++) {
    const along = (k / 5) * (TILE - 8) + 4;
    const [x, y] = horizontal ? [px + along, at] : [at, py + along];
    if (edge !== post) g.fillStyle(edge).fillRoundedRect(x - 4, y - 9, 8, 18, 3);
    g.fillStyle(post).fillRoundedRect(x - 3, y - 8, 6, 16, 2);
  }
}

export class GameScene extends Phaser.Scene {
  private tiles: Tile[] = [];
  private hand: HandCard[] = []; // 手札のストック（種類ごとに1つ）
  private page = 0; // カード置き場の何ページ目を見せているか
  private pageUpBtn!: Phaser.GameObjects.Container;
  private pageDownBtn!: Phaser.GameObjects.Container;
  private progress: Progresses = defaultProgress();
  private lastMission: MissionType | null = null;
  private quizLog: QuizLog = emptyLog(); // 答えた記録（おうちの人が見る画面用）
  private graduated: MissionType[] = []; // 広げる問題を卒業した種類
  private missionBtn!: Phaser.GameObjects.Container;
  private vehicles: Vehicle[] = [];
  private history: string[] = [];

  private mapGfx!: Phaser.GameObjects.Graphics;
  private waterBridgeGfx!: Phaser.GameObjects.Graphics; // 川にかかる橋（船より手前に描く）
  private overpasses: Phaser.GameObjects.Graphics[] = [];
  private glowGfx!: Phaser.GameObjects.Graphics;
  private returnGfx!: Phaser.GameObjects.Graphics; // 動かしている間、カード置き場を「もどせるよ」と光らせる
  private bookBtn!: Phaser.GameObjects.Container;
  private riverBtn!: Phaser.GameObjects.Container;
  private riverMode = false; // 「かわ」ボタンを押していて、地図をさわると草と川が変わる
  private riverOffAt = 0;
  private riverStroke: { to: 'water' | 'grass'; last: number; x: number; y: number } | null = null; // なぞっているあいだは、はじめのマスと同じほうへ変える
  private revealView: Phaser.GameObjects.Container | null = null; // 重ねて何になったかを見せている絵
  private undoBtn!: Phaser.GameObjects.Container;
  private buildingSprites = new Map<number, Phaser.GameObjects.Image>();
  // 踏切の遮断機。down は 0（あいている）〜1（しまっている）
  private gates = new Map<number, { view: Phaser.GameObjects.Container; bars: Phaser.GameObjects.Image[]; lights: Phaser.GameObjects.Arc[]; down: number }>();
  private dingTimer = 0;
  // 駅・バス停で待っているお客さん（マス → 人）。保存はしない
  private waiting = new Map<number, Array<{ color: number; img: Phaser.GameObjects.Image | Phaser.GameObjects.Container; walker?: Walker }>>();
  private riderTimer = 3;
  private heads = new Map<Vehicle, Phaser.GameObjects.Container>();
  // おうちの車のお出かけ
  private away = new Set<number>(); // 出かけている車の おうち
  private lotUse = new Map<number, Set<number>>(); // お店・駐車場の、ふさがっている場所
  private tripTimer = 6;
  // 道を歩く人
  private walkers = new Walkers(this, {
    tiles: () => this.tiles,
    center,
    closed: (i) => (this.gates.get(i)?.down ?? 0) > 0.15,
    trouble: (i) => this.incidents.has(i),
    carNear: (c) => this.carNear(c),
    // となりまでにいるか、近づいてくる電車が4マス以内にいる（わたりきるのに3秒ほどかかる）
    trainNear: (i) =>
      this.vehicles.some((v) => {
        if (v.kind !== 'train') return false;
        const far = (x: number, y: number) => Math.abs(x - (i % COLS)) + Math.abs(y - Math.floor(i / COLS));
        const d = far(v.x, v.y);
        return d <= 1 || (d <= 4 && far(v.x + DIRS[v.ex][0], v.y + DIRS[v.ex][1]) < d);
      }),
    hasTrain: () => this.vehicles.some((v) => v.kind === 'train'),
    joinPlatform: (w, i) => {
      const list = this.waiting.get(i) ?? [];
      if (list.length >= 3 || this.tiles[i].building !== 'station') return null;
      this.waiting.set(i, list);
      list.push({ color: 0, img: w.view, walker: w });
      return this.waitSpots(i)[list.length - 1];
    },
    leavePlatform: (w) => {
      for (const list of this.waiting.values()) {
        const k = list.findIndex((r) => r.walker === w);
        if (k >= 0) list.splice(k, 1);
      }
    },
    aboard: (w) => this.vehicles.some((v) => v.riders?.some((r) => r.walker === w)),
  });
  // 動物園の えさやり
  private feeding = new Feeding(this, {
    tiles: () => this.tiles,
    center,
    reach: (store, i) => !!this.roadRoute(store % COLS, Math.floor(store / COLS), i % COLS, Math.floor(i / COLS)),
    sprite: (i) => this.buildingSprites.get(i),
    hop: (i) => {
      const s = this.buildingSprites.get(i);
      if (s) this.hop(s);
    },
    parkedAt: (i) => this.parkedSprites.has(`${i}:zootruck`),
    say: (t) => say(t),
    sfx,
    save: () => this.save(),
    changed: () => this.syncFeedLooks(),
  });
  // お出かけや出動で道を走っている車が、いま進んでいるところ（a から b へ）
  private tripCars = new Set<Phaser.GameObjects.Image>(); // お出かけ中の おうちの車
  private driving = new Map<Phaser.GameObjects.Image, { ax: number; ay: number; bx: number; by: number }>();
  private tripCount = 0;
  private shopSaidAt = 0;
  private parkedSprites = new Map<string, Phaser.GameObjects.Image>(); // 車庫に見える乗り物（"マス:種類"）
  private docked = new Map<number, Phaser.GameObjects.Image>(); // ふなつきばに とまっている船
  private garageDoors: Array<Phaser.GameObjects.Shape | Phaser.GameObjects.Text> = []; // 開いた車庫の扉と、台数
  private decor: Phaser.GameObjects.Image[] = []; // パワーアップのしるし（旗・星）
  private cards: Phaser.GameObjects.Container[] = [];

  private selected: number | null = null;
  private feedNews = false; // そうことトラックが届いたことを、まだ言っていない
  private press: Press | null = null;
  private dragging = false;
  private ghost: Phaser.GameObjects.Image | null = null;
  private painting = false;
  private paintedCount = 0;
  private strokeSaved = false;
  private lastPainted: { x: number; y: number } | null = null;
  private lastMove: { x: number; y: number } | null = null;
  private rotateHintSaid = false;
  private moveCandidate = false;
  private moving: Moving | null = null;
  // 事件（火事・どろぼう）が起きているおうちのマスと、その上の炎やどろぼう。保存はしない（開き直すと消えている）
  private incidents = new Map<number, { type: Incident; marker: Phaser.GameObjects.Container }>();
  private incidentTimer = FIRST_INCIDENT;
  private incidentBag: Incident[] = [];
  private lastIncident: Incident | null = null;
  private glintTimer = 4; // 実がなった畑を、ときどき光らせるまでの秒数
  private dispatching = false; // 消防車・パトカーが出動中

  // 画面は3つのカメラで描く。地図のカメラは窓の中だけを写して、広い世界の中を動く
  private mapCam!: Phaser.Cameras.Scene2D.Camera;
  private topCam!: Phaser.Cameras.Scene2D.Camera; // 引っぱっている物など、地図の上に重ねる物
  private layerMode: 'map' | 'ui' | 'top' = 'map'; // これから作る物を、どのカメラで写すか
  private view = { x: 0, y: 0 }; // 見えている場所の左上のマス
  private arrows = new Map<Dir, { state: 'move' | 'grow'; view: Phaser.GameObjects.Container }>();
  // きょうの問題の回数と、夜（眠ったまち）
  private dayDate = today();
  private missionsDone = 0;
  private evening = false; // 最後の問題が終わって、夕方になっているところ（まだ遊べる）
  private eveningCallAt = 0; // 次に「そろそろ おやすみ」と声をかける時刻
  private dusk: Phaser.GameObjects.Rectangle | null = null; // 地図にかける夕焼け色
  private duskSky: Phaser.GameObjects.Rectangle | null = null; // 地図のまわりの、夕焼けの空
  private moonBtn!: Phaser.GameObjects.Container; // 夕方だけ、星のボタンの代わりに出る
  private stampCard: { objs: Phaser.GameObjects.GameObject[]; ready: boolean } | null = null; // 開いているスタンプカード
  private askObjs: Phaser.GameObjects.GameObject[] | null = null; // 月を押したあとの「おやすみ」の画面
  private dateCheckAt = 0;
  private sleeping = false;
  private nightObjs: Phaser.GameObjects.GameObject[] = [];
  private sunGfx!: Phaser.GameObjects.Graphics;
  private sleepSaidAt = -99999;
  private growHintSaid = false;
  private stampedToday = false; // きょうのスタンプを、もうもらったか
  private stamps = 0; // まちを広げるためのスタンプ（広げると GROW_STAMPS 個減る）
  private growGfx!: Phaser.GameObjects.Graphics;
  private growText!: Phaser.GameObjects.Text;
  // なかま（消防車のなかま など）と、プレゼントでもらった車
  private families: Partial<Record<Family, string>> = {};
  private owned: string[] = [];
  private book: string[] = []; // がったい ずかん：重ねて作ったことのある物
  private heldMerge: Partial<Record<MergeBase, string>> = {}; // 「もどす」で取り消した合体。つぎに重ねたときも同じ物になる
  private presentToday = false; // きょうのプレゼントを もらったか
  // 出動した車が着いて、子どもがさわるのを待っているところ（炎・どろぼう・けがをした人・病院）
  private tapTask: {
    i: number; // さわってほしいマス
    at: { x: number; y: number }; // 光らせる場所
    ring: Phaser.GameObjects.Arc;
    hintAt: number;
    onTap: () => void;
    lost: () => boolean; // おうちや病院がなくなったら true
    onLost: () => void;
  } | null = null;
  // 消防署をさわったときの、中の車を選ぶ画面
  private picker: { objs: Phaser.GameObjects.GameObject[]; hits: Array<{ x: number; y: number; w: number; h: number; skin: string }>; sx: number; sy: number } | null = null;

  constructor() {
    super('game');
  }

  create(): void {
    makeTextures(this);
    makeVariantTextures(this);
    makeAnimalTextures(this);
    makeFarmTextures(this);
    makeBuildingTextures(this);
    makeStationTextures(this);
    makePeopleTextures(this);
    makeKeeperTextures(this);
    this.setupCameras();

    const saved = loadSave();
    if (saved) {
      this.tiles = saved.tiles;
      this.hand = oneOfEachCrop(normalizeStock(saved.hand), this.tiles);
      this.progress = { ...defaultProgress(), ...saved.progress };
      this.graduated = saved.graduated ?? [];
      this.quizLog = { ...emptyLog(), ...saved.quizLog };
      setEnglishScores(saved.english ?? {});
      // かげと英語の段を作りなおす前の記録は、かげは新しい2段目、英語は1段目から。卒業も取り消す
      if ((saved.quiz ?? 1) < 2) {
        this.progress.shadow = defaultProgress().shadow;
        this.progress.english = defaultProgress().english;
        this.graduated = this.graduated.filter((t) => t !== 'shadow' && t !== 'english');
      }
      if (saved.day?.date === this.dayDate) {
        this.missionsDone = saved.day.done;
        // 3つめの問題でスタンプをもらっていたころの記録は、3つ終わっていれば もうもらっている
        this.stampedToday = saved.day.stamped ?? saved.day.done >= MISSIONS_PER_DAY;
      }
      // 次の日になったら、きのうのプレゼントは ふつうのカード
      else for (const c of this.hand) delete c.gift;
      this.families = saved.families ?? {};
      this.owned = saved.owned ?? [];
      this.feeding.stock = saved.feeds ?? null;
      this.feeding.cargo = saved.cargo ?? [];
      // そうこができる前に動物園をもらっていた町には、そうことトラックを届ける
      if (this.families.zoo && !this.feeding.stock) {
        this.feeding.open();
        for (const k of ['zootruck', 'feedstore'] as const) this.hand = addToStock(this.hand, k, { gift: true });
        this.feedNews = true;
      }
      // まちにある物は、ずかんにも入っていることにする（大きい物があれば、小さいほうも）
      this.book = saved.book ?? [];
      for (const l of [...this.tiles.map((t) => t.look), ...this.hand.map((c) => c.skin)]) if (l && buildingOf(l)) this.addToBook(l);
      // スタンプで広がるようになる前の記録は、すぐ1回広げられるようにしておく
      this.stamps = saved.stamps ?? GROW_STAMPS;
    } else {
      this.tiles = createMap();
      this.hand = firstHand();
    }

    this.mapGfx = this.add.graphics().setDepth(0);
    this.waterBridgeGfx = this.add.graphics().setDepth(WATER_BRIDGE_DEPTH);
    this.glowGfx = this.add.graphics().setDepth(1);
    this.returnGfx = this.inLayer('top', () => this.add.graphics().setDepth(1001));
    this.tweens.add({ targets: this.glowGfx, alpha: 0.45, duration: 600, yoyo: true, repeat: -1 });

    this.inLayer('ui', () => {
      // 地図の窓のふち
      this.add
        .graphics()
        .lineStyle(6, 0x6aa84f)
        .strokeRoundedRect(MAP_X - 3, MAP_Y - 3, VIEW_W + 6, VIEW_H + 6, 10);
      this.createUndoButton();
      this.createSunMeter();
      this.createGrowMeter();
      this.createMissionButton();
      this.createPageButtons();
      this.createBookButton();
      this.createRiverButton();
    });
    const r = regionOf(this.tiles);
    this.view = saved?.view ? { ...saved.view } : { x: r.x0, y: r.y0 };
    this.applyView(false);
    this.redrawMap();
    this.renderAllCards();
    this.refreshCards();
    for (const v of saved?.vehicles ?? []) this.restoreVehicle(v);
    // 「おやすみ」を選んだあとなら眠ったまちから、問題が終わっただけなら夕方から始める
    if (saved?.day?.date === this.dayDate) {
      if (saved.day.asleep) this.startNight(false);
      else if (this.missionsDone >= MISSIONS_PER_DAY) this.startEvening(false);
    }

    this.input.on('pointerdown', this.onDown, this);
    this.input.on('pointermove', this.onMove, this);
    this.input.on('pointerup', this.onUp, this);
    this.input.on('pointerupoutside', this.onUp, this);
  }

  update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 100) / 1000;
    this.checkNewDay();
    // 眠ったまちでは、乗り物も事件も止まる
    if (this.sleeping) return;
    this.giveTodaysStamp();
    this.tickEvening();
    if (this.riverMode && !this.riverStroke && this.time.now > this.riverOffAt) this.setRiverMode(false);
    this.updateGates(dt);
    // さわるのを待っているとき：しばらくさわらなければ声で教える。おうちや病院がなくなったら先へ進む
    if (this.tapTask) {
      const task = this.tapTask;
      if (task.lost()) {
        this.endTap();
        task.onLost();
      } else if (this.time.now > task.hintAt) {
        task.hintAt = this.time.now + 9000;
        say('ひかっている ところを さわってね');
      }
    }
    for (const v of this.vehicles) {
      if (v.kind === 'boat') this.stepBoat(v, dt);
      else this.stepVehicle(v, dt);
    }
    this.tickRiders(dt);
    this.tickTrips(dt);
    this.walkers.update(dt, !this.evening, !!this.moving);
    this.tickCrops(dt);
    this.feeding.update(dt, !this.busy() && !this.incidents.size && !this.tapTask);
    this.syncHeads();
    this.tickIncident(dt);
  }

  // ───────────────────────── 入力

  private onDown(p: Phaser.Input.Pointer): void {
    if (this.feedNews && !this.sleeping) {
      this.feedNews = false;
      this.time.delayedCall(700, () => say('えさの そうこと、どうぶつえんの トラックが とどいたよ。まちに おいてね'));
    }
    if (this.picker) {
      this.press = null;
      this.onPickerDown(p);
      return;
    }
    if (this.stampCard) {
      this.press = null;
      if (this.stampCard.ready) this.closeStampCard();
      return;
    }
    if (this.askObjs) {
      this.press = null;
      this.onAskDown(p);
      return;
    }
    if (this.sleeping) {
      this.press = null;
      this.onSleepingDown();
      return;
    }
    // 炎などをさわるのを待っているときは、カードを選んでいても そちらが先
    if (this.tapTask && !this.moving && this.onTaskTap(p.x, p.y)) {
      this.press = null;
      return;
    }
    this.dragging = false;
    this.painting = false;
    this.paintedCount = 0;
    const dir = this.arrowAt(p.x, p.y);
    if (dir) {
      this.press = { kind: 'arrow', slot: -1, x: p.x, y: p.y, dir };
      return;
    }
    const slot = this.cardAt(p.x, p.y);
    if (slot !== null) {
      this.press = { kind: 'card', slot, x: p.x, y: p.y };
    } else if (Phaser.Math.Distance.Between(p.x, p.y, UNDO.x, UNDO.y) <= UNDO.r + 10) {
      this.press = { kind: 'undo', slot: -1, x: p.x, y: p.y };
    } else if (this.hitMission(p.x, p.y)) {
      this.press = { kind: 'mission', slot: -1, x: p.x, y: p.y };
    } else if (this.hitGrowMeter(p.x, p.y)) {
      this.press = { kind: 'growMeter', slot: -1, x: p.x, y: p.y };
    } else if (this.hitBook(p.x, p.y)) {
      this.press = { kind: 'book', slot: -1, x: p.x, y: p.y };
    } else if (this.hitRiverButton(p.x, p.y)) {
      this.press = { kind: 'river', slot: -1, x: p.x, y: p.y };
    } else if (this.hitPageButton(p.x, p.y, PAGE_UP)) {
      this.press = { kind: 'pageUp', slot: -1, x: p.x, y: p.y };
    } else if (this.hitPageButton(p.x, p.y, PAGE_DOWN)) {
      this.press = { kind: 'pageDown', slot: -1, x: p.x, y: p.y };
    } else {
      this.press = { kind: 'map', slot: -1, x: p.x, y: p.y };
      const tile = this.tileAt(p.x, p.y);
      if (this.riverMode) {
        if (tile) this.startRiverStroke(tile.i, p.x, p.y);
        return;
      }
      const card = this.selected !== null ? this.slotCard(this.selected) : null;
      const paints = !!card && !!trackOf(card.kind);
      const canPaintHere =
        paints && !!tile && canPlaceInTown(card!.kind, this.tiles, this.tiles[tile.i], this.vehicles.length, cardMask(card!), card!.skin);
      // 置いてある物の上を押したときは、引っぱると動かせる（タップなら今までどおり回す・鳴らす）
      if (tile && !canPaintHere && this.movableAt(p.x, p.y)) {
        this.moveCandidate = true;
        return;
      }
      // 道・線路のカードを選んでいるときは、地図をなぞると続けて置ける
      if (card && tile && paints) {
        this.painting = true;
        this.strokeSaved = false;
        this.lastPainted = null;
        this.lastMove = { x: p.x, y: p.y };
        this.paintAt(p.x, p.y);
      }
    }
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (!this.press || !p.isDown) return;

    if (this.riverStroke) {
      this.moveRiverStroke(p.x, p.y);
      return;
    }

    if (this.painting) {
      // 指が速く動いても間のマスを飛ばさないよう、前の位置から細かくたどる
      const from = this.lastMove ?? { x: p.x, y: p.y };
      const steps = Math.max(1, Math.ceil(Phaser.Math.Distance.Between(from.x, from.y, p.x, p.y) / 20));
      for (let s = 1; s <= steps && this.painting; s++) {
        this.paintAt(Phaser.Math.Linear(from.x, p.x, s / steps), Phaser.Math.Linear(from.y, p.y, s / steps));
      }
      this.lastMove = { x: p.x, y: p.y };
      return;
    }

    // 置いてある物を持ち上げて動かす
    if (this.moving) {
      this.dragMoving(p.x, p.y);
      return;
    }
    if (this.moveCandidate) {
      if (Phaser.Math.Distance.Between(p.x, p.y, this.press.x, this.press.y) >= DRAG_START) {
        this.moveCandidate = false;
        this.startMove(this.press.x, this.press.y);
        this.dragMoving(p.x, p.y);
      }
      return;
    }

    // カードを地図へ引っぱって置く
    if (this.press.kind !== 'card') return;
    const slot = this.press.slot;
    const card = this.slotCard(slot);
    if (!card) return;
    if (!this.dragging) {
      if (Phaser.Math.Distance.Between(p.x, p.y, this.press.x, this.press.y) < DRAG_START) return;
      if (!this.hasValidTile(card)) return;
      this.dragging = true;
      this.select(slot);
      this.ghost = this.inLayer('top', () => this.add.image(p.x, p.y, carryKey(card.skin ?? card.kind)).setDepth(2000).setAlpha(0.85).setScale(0.9));
      // 動物や野菜の絵は大きく描いてあるので、1マスくらいに そろえる
      this.ghost.setScale(Math.min(0.9, 110 / this.ghost.width));
      if (trackOf(card.kind)) this.ghost.angle = card.rot * 90;
    }
    this.ghost?.setPosition(p.x, p.y - 30);
  }

  private paintAt(px: number, py: number): void {
    if (this.selected === null) {
      this.painting = false;
      return;
    }
    const tile = this.tileAt(px, py);
    if (!tile || (this.lastPainted && this.lastPainted.x === tile.x && this.lastPainted.y === tile.y)) return;
    if (this.placeAt(this.selected, tile.x, tile.y)) {
      this.lastPainted = { x: tile.x, y: tile.y };
      this.paintedCount++;
    }
  }

  private onUp(p: Phaser.Input.Pointer): void {
    const press = this.press;
    this.press = null;
    this.moveCandidate = false;
    if (!press) return;

    if (this.riverStroke) {
      this.riverStroke = null;
      return;
    }
    if (this.moving) {
      this.finishMove(p.x, p.y);
      return;
    }

    if (this.painting || this.paintedCount > 0) {
      const placedNothing = this.paintedCount === 0;
      const wasTap = Phaser.Math.Distance.Between(p.x, p.y, press.x, press.y) < DRAG_START;
      this.painting = false;
      this.paintedCount = 0;
      // 置けないマスをタップしたときは、そのマスのピースを回す
      if (placedNothing && wasTap) this.onMapTap(p.x, p.y);
      else if (placedNothing) sfx.soft();
      return;
    }

    if (this.dragging) {
      this.dragging = false;
      this.ghost?.destroy();
      this.ghost = null;
      const tile = this.tileAt(p.x, p.y);
      this.strokeSaved = false;
      if (tile) this.placeAt(press.slot, tile.x, tile.y);
      return;
    }

    if (press.kind === 'card') {
      if (this.selected === press.slot && this.hitCancel(press.x, press.y) && this.hitCancel(p.x, p.y)) this.deselect();
      else if (this.cardAt(p.x, p.y) === press.slot) this.onCardTap(press.slot);
    } else if (press.kind === 'undo') {
      this.undo();
    } else if (press.kind === 'pageUp' || press.kind === 'pageDown') {
      this.turnPage(press.kind === 'pageUp' ? -1 : 1);
    } else if (press.kind === 'mission') {
      if (!this.hitMission(p.x, p.y)) return;
      if (this.evening) this.askNight();
      else this.openMission();
    } else if (press.kind === 'growMeter') {
      if (this.hitGrowMeter(p.x, p.y)) this.onGrowMeter();
    } else if (press.kind === 'book') {
      if (this.hitBook(p.x, p.y)) this.openBook();
    } else if (press.kind === 'river') {
      if (this.hitRiverButton(p.x, p.y)) this.onRiverButton();
    } else if (press.kind === 'arrow') {
      if (press.dir && this.arrowAt(p.x, p.y) === press.dir) this.onArrow(press.dir);
    } else if (!this.riverMode) {
      this.onMapTap(p.x, p.y);
    }
  }

  private onCardTap(slot: number): void {
    const card = this.slotCard(slot);
    // 空いている枠をさわったら、ミッションでカードをもらいに行く
    if (!card) {
      if (this.evening) say('きょうの もんだいは おしまいだよ');
      else this.openMission();
      return;
    }
    const kind = card.kind;
    if (this.selected === slot) {
      // 道・線路のカードは、もう一度さわるとピースが回る。それ以外は選ぶのをやめる
      if (canRotate(kind)) this.spinCard(slot);
      else if (trackOf(kind)) say(CARD_INFO[kind].name);
      else this.deselect();
      return;
    }
    if (!this.hasValidTile(card)) {
      this.wiggle(this.cards[slot]);
      sfx.soft();
      const hint = hintFor(kind, this.tiles, this.vehicles.length);
      if (hint) say(hint);
      return;
    }
    this.select(slot);
  }

  /** カードを選ぶのをやめる */
  private deselect(): void {
    this.select(null);
    sfx.soft();
  }

  /** 選んでいるカードの「×」をさわったか */
  private hitCancel(px: number, py: number): boolean {
    if (this.selected === null) return false;
    const c = this.cards[this.selected];
    return Phaser.Math.Distance.Between(px, py, c.x + CANCEL.dx * c.scale, c.y + CANCEL.dy * c.scale) <= CANCEL.r + 12;
  }

  private onMapTap(px: number, py: number): void {
    const tile = this.tileAt(px, py);
    // 地図の外の、何もない所をさわったら、選ぶのをやめる
    if (this.selected !== null && !this.inView(px, py)) {
      this.deselect();
      return;
    }
    // 事件のときに、出動できる車のいる建物をさわったら、カードを選んでいても出動が先
    if (this.selected !== null && tile && !this.dispatching) {
      const t = this.tiles[tile.i];
      const rs = t.building ? respondersOf(t.building) : [];
      if ([...this.incidents.values()].some((v) => rs.includes(v.type) && inGarage(t, v.type))) {
        this.select(null, false);
        this.onStationTap(tile.x, tile.y, rs);
        return;
      }
    }
    if (this.selected !== null && tile) {
      this.strokeSaved = false;
      if (this.placeAt(this.selected, tile.x, tile.y)) return;
    }
    // おなかのすいた動物の ふきだしは、となりのマスに はみ出しているので先に見る
    if (this.inView(px, py)) {
      const w = this.toWorld(px, py);
      const hungry = this.feeding.bubbleAt(w.x, w.y);
      if (hungry !== null && this.feeding.tap(hungry)) return;
    }
    // ふなつきばに とまっている船をさわると、しゅっぱつする
    const dock = this.dockedAt(px, py);
    if (dock !== null) {
      this.launchBoat(dock);
      return;
    }
    // 乗り物をさわると、音と名前
    const v = this.vehicleAt(px, py);
    if (v) {
      this.bounce(v.sprite);
      if (v.kind === 'train') sfx.whistle();
      else if (v.kind === 'boat') sfx.boat();
      else if (isResponder(v.kind)) sirenOf(v.kind)();
      else sfx.honk();
      sayBoth(skinName(v.skin ?? v.kind), englishName(v.skin ?? v.kind));
      return;
    }
    // 歩いている人をさわると、手をふって あいさつ
    const w = this.walkers.at(px, py);
    if (w) {
      sfx.pop();
      say(this.walkers.greet(w));
      return;
    }
    if (!tile) return;
    const t = this.tiles[tile.i];
    const sprite = this.buildingSprites.get(tile.i);
    if (sprite && t.building === 'animal') {
      // おなかがすいていたら、飼育員さんが えさをあげに行く
      if (this.feeding.tap(tile.i)) return;
      // 動物をさわると、ぴょんと はねて名前
      this.hop(sprite);
      sfx.pop();
      sayBoth(animalName(t.animal), t.animal && englishName(t.animal));
      return;
    }
    if (sprite && t.building === 'crop') {
      // 実がなった畑は とれる。まだのときは、水をあげる
      if (cropStage(t, this.dayDate) === 2) {
        this.harvest(tile.i);
        sayBoth(`${cropOf(t.crop).name}！`, englishName(cropOf(t.crop).key));
      } else this.waterCrop(tile.i, sprite);
      return;
    }
    if (sprite && t.building) {
      this.bounce(sprite);
      if (t.building === 'pier' && t.garage?.length) {
        this.launchBoat(tile.i);
        return;
      }
      const rs = respondersOf(t.building);
      if (rs.length) {
        this.onStationTap(tile.x, tile.y, rs);
        return;
      }
      // 車のある おうちをさわると、お出かけする
      if (t.building === 'house' && t.homeCar && !this.away.has(tile.i) && !this.incidents.has(tile.i) && this.startTrip(tile.i)) return;
      if (t.building === 'station' || t.building === 'busstop' || t.building === 'pier') sfx.chime();
      else sfx.pop();
      const inc = this.incidents.get(tile.i);
      if (inc) say(this.advice(inc.type));
      else say(t.look ? lookName(t.look) : ((t.building === 'station' && STATION_NAMES[levelOf(t)]) || CARD_INFO[t.building].name));
      return;
    }
    // 踏切をさわると、カンカンと名前
    if (t.gate) {
      sfx.ding();
      say(CARD_INFO.crossing.name);
      return;
    }
    // 道や線路のピースをさわると、くるっと回る
    if (this.rotateAt(tile.x, tile.y)) return;
    sfx.soft();
    // 川に まがる道などを置こうとしたときは、わけを言う
    const card = this.selected !== null ? this.slotCard(this.selected) : null;
    const track = card ? trackOf(card.kind) : null;
    if (track && t.ground === 'water' && track.shape !== 'straight') {
      say(track.layer === 'road' ? 'かわには まっすぐの どうろを おいてね' : 'かわには まっすぐの せんろを おいてね');
    }
    if (card && (card.kind === 'animal' || card.kind === 'crop' || needsRoad(card.kind))) say(hintFor(card.kind, this.tiles, 0)!);
  }

  // ───────────────────────── 置く・回す・もどす

  private placeAt(slot: number, x: number, y: number): boolean {
    const card = this.slotCard(slot);
    const tile = this.tiles[idx(x, y)];
    if (!card || !canPlaceInTown(card.kind, this.tiles, tile, this.vehicles.length, cardMask(card), card.skin)) {
      const why = card && mergeHint(card.kind, tile, card.skin);
      if (why) say(why, true);
      return false;
    }

    // なぞって置くときは、ひとなぞりを1回の「もどす」で戻せるようにする
    if (!this.painting || !this.strokeSaved) {
      this.pushHistory();
      this.strokeSaved = true;
    }

    const track = trackOf(card.kind);
    const split = splitCount(card.kind, tile, card.skin);
    if (isResponder(card.kind) && canPark(tile, card.kind)) {
      this.park(x, y, card.skin ?? card.kind);
    } else if (card.kind === 'car' && canParkHome(tile)) {
      this.parkHome(x, y);
    } else if (card.kind === 'boat' && canDock(tile)) {
      this.dockByHand(idx(x, y), card.skin ?? card.kind);
    } else if (canMerge(card.kind, tile, card.skin)) {
      // 分けるときは、このカードを使ったあとで（下の splitInto）
      if (split) sfx.pop();
      else if (isMergeBase(card.kind)) this.transform(x, y);
      else this.powerUp(x, y, 1);
    } else if (isVehicle(card.kind)) {
      this.spawnVehicle(card.kind, x, y, true, false, card.skin);
      say(skinName(card.skin ?? card.kind));
    } else {
      // 道・線路はカードに描かれた向きのまま置く
      if (track) {
        tile[track.layer] = cardMask(card);
        if (tile.ground === 'water') say('はしに なったよ');
      } else if (card.kind === 'crossing') tile.gate = true;
      else tile.building = card.kind as Tile['building'];
      if (isMergeBase(card.kind)) tile.look = card.skin;
      if (card.kind === 'animal') tile.animal = card.skin;
      if (card.kind === 'crop') {
        tile.crop = card.skin;
        tile.cropDay = this.dayDate;
      }
      this.redrawMap();
      const sprite = this.buildingSprites.get(idx(x, y));
      if (sprite) this.popIn(sprite);
      this.sparkle(x, y);
      if (card.kind === 'animal') say(animalName(card.skin));
      if (card.kind === 'crop') say(cropOf(card.skin).name);
      // 事件のときに、その事件に使う建物（消防署・警察署・病院）を置いたら、次にすることを教える
      const inc = [...this.incidents.values()][0];
      const useful = inc && (STATION_OF[inc.type] === tile.building || (inc.type === 'ambulance' && tile.building === 'hospital'));
      if (inc && useful) this.time.delayedCall(500, () => say(this.advice(inc.type)));
    }
    sfx.pop();

    card.uses -= 1;
    if (card.uses <= 0) {
      // 使い切ったカードはストックから外し、下のカードを詰める
      this.hand.splice(this.page * SLOTS + slot, 1);
      this.page = Math.min(this.page, this.pageCount() - 1);
      this.select(null, false);
      // カードを使い切ったらなぞるのも終わり
      this.painting = false;
      this.renderAllCards();
    } else {
      this.renderCard(slot, false);
      if (this.selected === slot) this.select(slot, false);
    }
    if (split) this.splitInto(x, y, card.kind as MergeBase, card.skin!, split);
    this.refreshCards();
    this.save();
    return true;
  }

  private rotateAt(x: number, y: number): boolean {
    const tile = this.tiles[idx(x, y)];
    const before = JSON.stringify(this.snapshot());
    if (!rotateTile(tile)) return false;
    this.history.push(before);
    if (this.history.length > 30) this.history.shift();
    this.undoBtn.setAlpha(1);
    this.redrawMap();
    this.spinEffect(x, y);
    sfx.rotate();
    this.refreshCards();
    this.save();
    return true;
  }

  // ───────────────────────── 置いた物を動かす

  private movableAt(px: number, py: number): boolean {
    if (this.dockedAt(px, py) !== null || this.vehicleAt(px, py)) return true;
    const tile = this.tileAt(px, py);
    if (!tile) return false;
    const t = this.tiles[tile.i];
    if (this.incidents.has(tile.i)) return false;
    return !!(t.building || t.gate || t.road || t.rail);
  }

  private startMove(px: number, py: number): void {
    const before = JSON.stringify(this.snapshot());
    const dock = this.dockedAt(px, py);
    const v = dock !== null ? this.undock(dock) : this.vehicleAt(px, py);
    const tile = this.tileAt(px, py);
    if (v) {
      v.wait = Infinity;
      // 乗り物は地図からかくして、指の下には上のカメラの絵を出す（カード置き場まで運べるように）
      v.sprite.setVisible(false);
      const ghost = this.inLayer('top', () => this.add.image(px, py, v.sprite.texture.key).setFlipX(v.sprite.flipX));
      this.moving = { from: { x: v.x, y: v.y }, before, vehicle: v, dock: dock ?? undefined, ghost };
    } else if (tile) {
      const t = this.tiles[tile.i];
      const from = { x: tile.x, y: tile.y };
      const c = this.toScreen(center(tile.x, tile.y));
      if (t.gate) {
        this.moving = { from, before, gate: true, ghost: this.inLayer('top', () => this.add.image(c.x, c.y, 'crossing')) };
        t.gate = false;
      } else if (t.building) {
        const key = this.buildingSprites.get(tile.i)?.texture.key ?? t.building;
        this.moving = {
          from,
          before,
          building: t.building,
          garage: t.garage,
          homeCar: t.homeCar,
          level: t.level,
          look: t.look,
          animal: t.animal,
          park: this.parkMates(tile.i),
          crop: t.crop,
          cropDay: t.cropDay,
          ghost: this.inLayer('top', () => this.add.image(c.x, c.y, key).setScale(t.building === 'animal' ? ANIMAL_SCALE : t.building === 'crop' ? CROP_SCALE : 1)),
        };
        t.level = undefined;
        t.look = undefined;
        t.animal = undefined;
        t.crop = undefined;
        t.cropDay = undefined;
        t.building = null;
        t.garage = undefined;
        t.homeCar = undefined;
        // お出かけ中の車は、帰ってきても おうちがないので消える
        this.away.delete(tile.i);
      } else {
        // 立体交差では上の橋を、踏切では線路のほうを持ち上げる
        const deck = t.deck;
        const layer: Layer = deck ? deck.layer : t.rail ? 'rail' : 'road';
        const mask = deck ? deck.mask : t[layer];
        if (deck) t.deck = undefined;
        else t[layer] = 0;
        // そのピースの上を走っていた乗り物も一緒に運ぶ
        const carried = this.vehicles.filter(
          (w) => w.kind !== 'boat' && w.x === tile.x && w.y === tile.y && layerOf(w.kind) === layer && !!w.up === !!deck,
        );
        for (const w of carried) {
          w.wait = Infinity;
          w.sprite.setVisible(false);
        }
        const kind = trackKindOf(layer, mask, !!deck);
        const ghost = this.inLayer('top', () => this.add.image(c.x, c.y, iconKey(kind)));
        ghost.angle = SHAPES[shapeOf(mask)].indexOf(mask) * 90;
        this.moving = { from, before, track: { kind, layer, mask, carried, deck: !!deck }, ghost };
      }
      this.redrawMap();
    } else {
      return;
    }
    const ghost = this.moving.ghost;
    ghost?.setDepth(2000).setAlpha(0.9).setScale(ghost.scale * 1.1);
    sfx.select();
    this.drawGlow();
  }

  private dragMoving(px: number, py: number): void {
    const m = this.moving;
    if (!m) return;
    m.ghost?.setPosition(px, m.vehicle ? py + 20 : py - 20);
  }

  private canDrop(m: Moving, x: number, y: number): boolean {
    const tile = this.tiles[idx(x, y)];
    if (m.vehicle && isResponder(m.vehicle.kind) && canPark(tile, m.vehicle.kind)) return true;
    if (m.vehicle?.kind === 'car' && canParkHome(tile)) return true;
    if (m.vehicle?.kind === 'boat' && canDock(tile)) return true;
    if (m.dock !== undefined && this.vehicles.length > MAX_VEHICLES) return false;
    if (m.vehicle) return canPlace(m.vehicle.kind, tile, 0);
    if (m.gate) return canPlace('crossing', tile, 0);
    if (m.building && needsRoad(m.building) && !nearRoad(this.tiles, idx(x, y))) return false;
    if (m.park) {
      const gate = parkOf(m.building!)!;
      return canPlace(m.building!, tile, 0) && this.keepsPark(m, idx(x, y)) && (m.building === gate || joinsPark(this.tiles, idx(x, y), gate));
    }
    if (m.building === 'pier') return canPlaceInTown('pier', this.tiles, tile, 0) || canMerge('pier', tile);
    if (m.building) return canPlace(m.building, tile, 0) || canMerge(m.building, tile, m.look);
    if (m.track) return canPlace(m.track.kind, tile, 0, m.track.mask) || canPlace(plainKind(m.track.kind), tile, 0, m.track.mask);
    return false;
  }

  /** i が動物園・畑の物なら、入口（畑は なや）からつながっている動物・野菜のマス（i は除く）。ほかの建物なら undefined */
  private parkMates(i: number): number[] | undefined {
    const gate = parkOf(this.tiles[i].building);
    return gate ? [...parkTiles(this.tiles, gate)].filter((n) => n !== i && this.tiles[n].building !== gate) : undefined;
  }

  /** 動物・入口（畑は野菜・なや）を at に置いても（null はカードに戻したとき）、つながっていた物が つながったままか */
  private keepsPark(m: Moving, at: number | null): boolean {
    if (!m.park) return true;
    const tiles = at === null ? this.tiles : this.tiles.map((t, i) => (i === at ? { ...t, building: m.building! } : t));
    const park = parkTiles(tiles, parkOf(m.building!)!);
    // 前に なやとはなして植えた畑には、野菜を寄せてもよい
    return m.park.every((i) => park.has(i)) && (at === null || m.building === 'crop' || park.has(at));
  }

  private finishMove(px: number, py: number): void {
    const m = this.moving;
    if (!m) return;
    this.moving = null;
    const toCards = px >= RETURN_X;
    const splits = !this.keepsPark(m, null); // ぬくと動物園や畑がばらばらになる物か（元に戻す前に調べる）
    if (toCards && !splits) {
      this.recover(m);
      return;
    }
    const tile = toCards ? null : this.tileAt(px, py);
    const ok = !!tile && this.canDrop(m, tile.x, tile.y);
    // 置けないところで離したら、元の場所に戻す
    const dest = ok && tile ? { x: tile.x, y: tile.y } : m.from;
    const settle = (w: Vehicle) => {
      w.x = dest.x;
      w.y = dest.y;
      // 橋といっしょに運んだ乗り物は、橋の上に乗せる
      w.up = this.levelFor(this.tiles[idx(dest.x, dest.y)], layerOf(w.kind), !!m.track && m.track.deck);
      this.pickPath(w, Math.random() < 0.5);
      w.t = 0.5;
      w.wait = 0.3;
      w.stopped = false;
      w.sprite.setVisible(true);
      this.positionVehicle(w);
    };
    const destTile = this.tiles[idx(dest.x, dest.y)];
    // 船は、空いている ふなつきばの上で離したら とまる。とまっていた船は、置けないところで離したら もとの ふなつきばへ
    const dockTo = m.vehicle?.kind !== 'boat' ? undefined : ok && canDock(destTile) ? idx(dest.x, dest.y) : ok ? undefined : m.dock;
    if (m.vehicle && dockTo !== undefined) {
      const spot = this.dockSpot(dockTo);
      m.vehicle.sprite.setPosition(spot.x, spot.y);
      this.serveStop(m.vehicle, dockTo, true);
      this.removeVehicle(m.vehicle);
      this.tiles[dockTo].garage = [m.vehicle.skin ?? m.vehicle.kind];
    } else if (m.vehicle && isResponder(m.vehicle.kind) && ok && canPark(destTile, m.vehicle.kind)) {
      // 消防署・警察署の上で離したら、中に入る
      this.removeVehicle(m.vehicle);
      destTile.garage = [...(destTile.garage ?? []), m.vehicle.skin ?? m.vehicle.kind];
    } else if (m.vehicle && m.vehicle.kind === 'car' && ok && canParkHome(destTile)) {
      // おうちの上で離したら、おうちの車になる
      this.removeVehicle(m.vehicle);
      destTile.homeCar = true;
    } else if (m.vehicle) settle(m.vehicle);
    let merged = false;
    if (m.building && destTile.building === m.building) {
      // 同じ建物の上で離したら、重ねてパワーアップ
      merged = true;
      this.mergeMoved(dest.x, dest.y, m);
    } else if (m.building) {
      destTile.building = m.building;
      destTile.garage = m.garage;
      destTile.homeCar = m.homeCar;
      destTile.level = m.level;
      destTile.look = m.look;
      destTile.animal = m.animal;
      destTile.crop = m.crop;
      destTile.cropDay = m.cropDay;
    }
    if (m.gate) destTile.gate = true;
    if (m.track) {
      // 立体交差の橋は、道・線路をまたぐところなら上の段に、ほかの場所なら ふつうの道・線路になる
      if (m.track.deck && destTile.ground !== 'water' && canPlace(m.track.kind, destTile, 0, m.track.mask)) destTile.deck = { layer: m.track.layer, mask: m.track.mask };
      else destTile[m.track.layer] = m.track.mask;
      m.track.carried.forEach(settle);
    }
    m.ghost?.destroy();
    this.redrawMap();

    // ふなつきばから持ち上げた船は、もとの ふなつきばに もどらなければ 動いたことになる
    const moved = m.dock !== undefined ? dockTo !== m.dock : dest.x !== m.from.x || dest.y !== m.from.y;
    if (moved) {
      this.history.push(m.before);
      if (this.history.length > 30) this.history.shift();
      this.undoBtn.setAlpha(1);
      const sprite = this.buildingSprites.get(idx(dest.x, dest.y));
      if (sprite) this.popIn(sprite);
      this.sparkle(dest.x, dest.y);
      if (!merged) sfx.pop();
      if (m.vehicle && dockTo !== undefined) this.dockWords(m.vehicle.skin ?? m.vehicle.kind, true);
    } else {
      sfx.soft();
      if (m.vehicle?.kind === 'boat' && tile && !ok && this.tiles[tile.i].building === 'pier') say('この ふなつきばは いっぱいだよ');
      const why = m.building && tile && tile.i !== idx(m.from.x, m.from.y) && mergeHint(m.building, this.tiles[tile.i], m.look);
      if (why) say(why);
      // 動物園や畑がつながらない置き方のときは、わけを言う
      const farm = m.building === 'crop' || m.building === 'barn';
      const torn = farm ? 'はたけが ばらばらに なっちゃうよ' : 'どうぶつえんが ばらばらに なっちゃうよ';
      if (m.park && toCards) say(torn);
      else if (m.building && needsRoad(m.building) && tile && !ok && canPlace(m.building, this.tiles[tile.i], 0) && tile.i !== idx(m.from.x, m.from.y) && !nearRoad(this.tiles, tile.i))
        say('どうろの となりに おいてね');
      else if (m.park && tile && !ok && canPlace(m.building!, this.tiles[tile.i], 0) && tile.i !== idx(m.from.x, m.from.y))
        say(m.building === 'zoo' || m.building === 'barn' || splits ? torn : farm ? 'なやか はたけの となりに つなげてね' : 'どうぶつえんの となりに つなげてね');
    }
    this.refreshCards();
    this.save();
  }

  /** 持ち上げた物をカード置き場で離したら、カードに戻す。乗っていた乗り物や車庫の消防車も一緒に戻す */
  private recover(m: Moving): void {
    const back: Array<{ kind: CardKind; rot: number; skin?: string }> = [];
    const flying: Phaser.GameObjects.Image[] = [];
    const takeVehicle = (v: Vehicle) => {
      // 地図の乗り物は消して、カードへは上のカメラの絵が飛んでいく
      this.removeVehicle(v);
      back.push({ kind: v.kind, rot: 0, skin: v.skin });
    };
    if (m.vehicle) takeVehicle(m.vehicle);
    if (m.gate) back.push({ kind: 'crossing', rot: 0 });
    if (m.building) {
      back.push({ kind: m.building, rot: 0, skin: m.animal ?? m.crop ?? m.look });
      // パワーアップした建物は、重ねた数だけカードに戻る（おみせ・おうちなどは、できた物のまま1枚のカードになる）
      for (let k = 1; k < (m.level ?? 1); k++) back.push({ kind: m.building, rot: 0 });
      for (const g of m.garage ?? []) back.push({ kind: kindOfSkin(g), rot: 0, skin: cardSkin(g) });
      if (m.homeCar) back.push({ kind: 'car', rot: 0 });
    }
    if (m.track) {
      const shapes = SHAPES[shapeOf(m.track.mask)];
      back.push({ kind: plainKind(m.track.kind), rot: Math.max(0, shapes.indexOf(m.track.mask)) });
      m.track.carried.forEach(takeVehicle);
    }
    if (m.ghost) flying.push(m.ghost);

    // 動かす前に戻せるようにしておく
    this.history.push(m.before);
    if (this.history.length > 30) this.history.shift();
    this.undoBtn.setAlpha(1);

    // 先に回収したものがいちばん上に来るよう、逆順に積む
    for (const b of [...back].reverse()) this.hand = returnToStock(this.hand, b.kind, b.rot, b.skin);
    this.page = 0;
    for (const obj of flying) {
      this.tweens.add({
        targets: obj,
        x: CARD_X,
        y: cardY(0),
        scale: 0.3,
        alpha: 0.2,
        duration: 300,
        onComplete: () => obj.destroy(),
      });
    }
    this.redrawMap();
    this.renderAllCards();
    this.renderCard(0, true);
    this.refreshCards();
    sfx.pop();
    say('カードに もどったよ');
    this.save();
  }

  private snapshot(): SaveData {
    return {
      version: 2,
      tiles: this.tiles,
      vehicles: this.vehicles.map((v) => ({ kind: v.kind, skin: v.skin, x: v.x, y: v.y, up: v.up || undefined, home: v.kind === 'boat' ? v.home : undefined })),
      hand: this.hand,
      deckIndex: 0,
      progress: this.progress,
      graduated: this.graduated,
      quizLog: this.quizLog,
      quiz: 2,
      english: englishScores(),
      view: { ...this.view },
      day: { date: this.dayDate, done: this.missionsDone, asleep: this.sleeping || undefined, stamped: this.stampedToday },
      families: this.families,
      owned: this.owned,
      book: this.book,
      stamps: this.stamps,
      feeds: this.feeding.stock ?? undefined,
      cargo: this.feeding.cargo.length ? this.feeding.cargo : undefined,
    };
  }

  private save(): void {
    writeSave(this.snapshot());
  }

  private pushHistory(): void {
    this.history.push(JSON.stringify(this.snapshot()));
    if (this.history.length > 30) this.history.shift();
    this.undoBtn.setAlpha(1);
  }

  private undo(): void {
    const raw = this.history.pop();
    if (!raw) {
      sfx.soft();
      return;
    }
    const river = this.riverMode;
    const data = JSON.parse(raw) as SaveData;
    const count = (tiles: Tile[], hand: Array<HandCard | null>, look: string) =>
      tiles.filter((t) => t.look === look).length + hand.reduce((s, c) => s + (c?.skin === look ? c.uses : 0), 0);
    for (const b of BUILDINGS) {
      const look = `${b.key}-1`;
      // 大きくしたのを もどすときは、小さいほうが増えるだけなので かからない
      if (count(this.tiles, this.hand, look) > count(data.tiles, data.hand, look)) this.heldMerge[b.base] = look;
    }
    this.tiles = data.tiles;
    this.hand = normalizeStock(data.hand);
    this.page = Math.min(this.page, this.pageCount() - 1);
    for (const v of this.vehicles) v.sprite.destroy();
    this.vehicles = [];
    for (const v of data.vehicles) this.restoreVehicle(v);
    this.select(null, false);
    this.redrawMap();
    this.renderAllCards();
    this.refreshCards();
    this.undoBtn.setAlpha(this.history.length ? 1 : 0.4);
    this.bounce(this.undoBtn);
    if (river) this.setRiverMode(true);
    sfx.undo();
    this.save();
  }

  // ───────────────────────── 乗り物

  private spawnVehicle(kind: VehicleKind, x: number, y: number, animate: boolean, up = false, skin?: string): void {
    const sprite = this.add.image(0, 0, this.texOf(skin ?? kind, kind !== 'train' && kind !== 'boat')).setOrigin(0.5, 0.85);
    const v: Vehicle = { kind, skin, sprite, x, y, ent: 0, ex: 1, t: 0.5, wait: animate ? 0.4 : 0, stopped: false };
    // はたらく車は、しばらく走ったら いちばん近い（道でつながった）建物へ帰る。消防署から出た車は sendOut で その建物にする
    if (isResponder(kind)) {
      v.home = -1;
      v.homeAfter = HOME_AFTER;
    }
    v.up = this.levelFor(this.tiles[idx(x, y)], layerOf(kind), up);
    this.pickPath(v, Math.random() < 0.5);
    this.vehicles.push(v);
    this.positionVehicle(v);
    if (animate) this.popIn(sprite);
    if (kind === 'zootruck') {
      v.homeAfter = TRUCK_TIME;
      this.syncFeedLooks();
    }
  }

  /** なかまの車の絵を、地図の上で走る大きさ（ふつうの車くらい）にそろえた絵のキー */
  private texOf(key: string, road = false): string {
    const fit = `${road ? 'r' : 'm'}-${key}`;
    if (this.textures.exists(fit)) return fit;
    if (!this.textures.exists(key)) return key;
    const src = this.textures.get(key).getSourceImage() as HTMLCanvasElement;
    const k = Math.min(1, 112 / src.width, 72 / src.height) * (road ? ROAD_SIZE : 1);
    if (k >= 1) return key;
    const w = Math.ceil(src.width * k);
    const h = Math.ceil(src.height * k);
    const canvas = this.textures.createCanvas(fit, w, h)!;
    canvas.context.imageSmoothingQuality = 'high';
    canvas.context.drawImage(src, 0, 0, w, h);
    canvas.refresh();
    return fit;
  }

  /**
   * そのマスで、乗り物が上の段（立体交差の橋）を走るか。
   * preferUp なら橋があれば橋の上。そうでなければ、下にピースがあれば下、なければ橋の上
   */
  private levelFor(tile: Tile, layer: Layer, preferUp: boolean): boolean {
    const deck = tile.deck?.layer === layer;
    if (preferUp && deck) return true;
    return tile[layer] === 0 && deck;
  }

  /** いまのマスのピースに合わせて、入る辺と出る辺を決め直す */
  private pickPath(v: Vehicle, flip: boolean): void {
    if (v.kind === 'boat') {
      // 船は、となりの川のマスへ進む。行き止まりなら反対の岸まで行って折り返す
      const ws = dirsOf(this.waterMask(v.x, v.y));
      if (ws.length >= 2) [v.ent, v.ex] = flip ? [ws[1], ws[0]] : [ws[0], ws[1]];
      else if (ws.length === 1) [v.ent, v.ex] = [opp(ws[0]), ws[0]];
      return;
    }
    const ds = dirsOf(pieceOf(this.tiles[idx(v.x, v.y)], layerOf(v.kind), !!v.up));
    if (ds.length < 2) return;
    [v.ent, v.ex] = flip ? [ds[1], ds[0]] : [ds[0], ds[1]];
  }

  private stepVehicle(v: Vehicle, dt: number): void {
    if (v.wait > 0) {
      v.wait -= dt;
      return;
    }
    const layer: Layer = layerOf(v.kind);
    const here = this.tiles[idx(v.x, v.y)];
    // ピースが回されたら、新しい形に合わせて走り直す
    const piece = pieceOf(here, layer, !!v.up);
    if (!(piece & bit(v.ent)) || !(piece & bit(v.ex))) this.pickPath(v, false);

    const before = v.t;
    const was = layer === 'road' ? this.pathPoint(v) : null;
    v.t += SPEED[v.kind] * dt;
    // 人が横断歩道をわたっていたら、手前で止まって待つ
    if (was) {
      const t = v.t;
      v.t = Math.min(1, t);
      const now = this.pathPoint(v);
      v.t = t;
      if (this.walkers.crossings().some((c) => c.up === !!v.up && gap(now, c) < CAR_STOP && gap(now, c) < gap(was, c))) {
        v.t = before;
        return;
      }
    }

    // 道の乗り物は、次のマスの踏切がしまっていたら手前で待つ
    const STOP = 0.72;
    if (layer === 'road' && before <= STOP + 0.001 && v.t > STOP) {
      const nx = v.x + DIRS[v.ex][0];
      const ny = v.y + DIRS[v.ex][1];
      if (inBounds(nx, ny) && (this.gates.get(idx(nx, ny))?.down ?? 0) > 0.05) v.t = STOP;
    }
    if (v.noPark) v.noPark = Math.max(0, v.noPark - dt);
    if (v.homeAfter) v.homeAfter = Math.max(0, v.homeAfter - dt);

    // トラクターは、となりの畑に実がなっていたら とる
    if (v.kind === 'tractor' && !v.up && before < 0.5 && v.t >= 0.5) this.tractorHarvest(v);
    // 動物園のトラックは、となりの木から木の実をとり、お店で肉や魚を買う
    if (v.kind === 'zootruck' && !v.up && before < 0.5 && v.t >= 0.5) {
      v.wait = this.feeding.pass(v.x, v.y, (v.seen ??= new Set()), v.sprite);
      // 寄るところが もうなければ、そうこへ帰る
      if (this.feeding.cargo.length && !this.feeding.goals(v.seen).some((i) => this.roadRoute(v.x, v.y, i % COLS, Math.floor(i / COLS)))) {
        v.homeAfter = 0;
        v.noPark = 0;
      }
    }

    // 消防車・パトカーは、空いている自分の建物のとなりのマスのまんなかまで来たら、中に入る。
    // 帰る時間になった車は、同じ種類の車が中にいても入る（車庫がいっぱいでなければ）
    if (isResponder(v.kind) && !v.noPark && before < 0.5 && v.t >= 0.5) {
      const r = v.kind;
      const goingHome = v.home !== undefined && !v.homeAfter;
      for (const [dx, dy] of DIRS) {
        const nx = v.x + dx;
        const ny = v.y + dy;
        if (inBounds(nx, ny) && canPark(this.tiles[idx(nx, ny)], r) && (goingHome || !inGarage(this.tiles[idx(nx, ny)], r))) {
          this.driveIntoStation(v, nx, ny);
          return;
        }
      }
    }

    // 電車は駅、バスはバス停のまんなかで止まって、お客さんを乗せたりおろしたりする
    const stopAt = STOP_FOR[v.kind];
    if (stopAt && here.building === stopAt && !v.stopped && before < 0.5 && v.t >= 0.5) {
      v.t = 0.5;
      v.stopped = true;
      v.wait = Math.max(1.6, this.serveStop(v, idx(v.x, v.y)));
      sfx.chime();
    }

    if (v.t >= 1) {
      v.t -= 1;
      if (linked(this.tiles, v.x, v.y, layer, v.ex, !!v.up)) {
        v.x += DIRS[v.ex][0];
        v.y += DIRS[v.ex][1];
        v.ent = opp(v.ex);
        // 次のマスでは、入ってきた辺につながっている段（下か、橋の上か）を走る
        v.up = entryLevel(this.tiles[idx(v.x, v.y)], layer, v.ent) === true;
        const exits = dirsOf(pieceOf(this.tiles[idx(v.x, v.y)], layer, v.up)).filter((d) => d !== v.ent);
        v.ex = exits.length ? Phaser.Utils.Array.GetRandom(exits) : v.ent;
        const home = this.feedDir(v, exits) ?? this.homeDir(v, exits);
        if (home !== null) v.ex = home;
      } else {
        // 行き止まりでは折り返す
        [v.ent, v.ex] = [v.ex, v.ent];
        v.t = 0;
      }
      v.stopped = false;
    }
    this.positionVehicle(v);
  }

  /**
   * 遊びに出た はたらく車が、しばらく走ったあと、建物へ帰るための向き。
   * 出てきた建物（いっぱいなら、空いている同じ種類の建物）まで道をたどる。道がつながっていなければ null（そのまま走る）
   */
  private homeDir(v: Vehicle, exits: number[]): number | null {
    if (v.home === undefined || v.homeAfter || !isResponder(v.kind) || !exits.length) return null;
    const r = v.kind;
    const free = (i: number) => canPark(this.tiles[i], r);
    const others = this.tiles.map((_, i) => i).filter((i) => i !== v.home && free(i));
    const goals = v.home >= 0 && free(v.home) ? [v.home, ...others] : others;
    for (const g of goals) {
      const route = this.roadRoute(v.x, v.y, g % COLS, Math.floor(g / COLS));
      if (!route) continue;
      // もう建物のとなりにいる（このマスのまんなかで入る）なら、向きはそのまま
      if (!route.length) return null;
      const d = exits.find((e) => v.x + DIRS[e][0] === route[0].x && v.y + DIRS[e][1] === route[0].y);
      if (d !== undefined) return d;
    }
    return null;
  }

  /** 動物園のトラックが、いちばん近い木（や、肉と魚を買うお店）へ向かうための向き。もう帰るときや、行ける所がなければ null */
  private feedDir(v: Vehicle, exits: number[]): number | null {
    if (v.kind !== 'zootruck' || !v.homeAfter) return null;
    let best: { d: number; n: number } | null = null;
    for (const g of this.feeding.goals(v.seen ?? new Set())) {
      const route = this.roadRoute(v.x, v.y, g % COLS, Math.floor(g / COLS));
      if (!route) continue;
      // もう となりにいる（このマスのまんなかで寄る）
      if (!route.length) return null;
      const d = exits.find((e) => v.x + DIRS[e][0] === route[0].x && v.y + DIRS[e][1] === route[0].y);
      if (d !== undefined && (!best || route.length < best.n)) best = { d, n: route.length };
    }
    return best?.d ?? null;
  }

  /** そうこの棚と、トラックの荷台の見た目を、中身に合わせる */
  private syncFeedLooks(): void {
    const full = this.feeding.cargo.length > 0;
    this.tiles.forEach((t, i) => {
      if (t.building !== 'feedstore') return;
      this.buildingSprites.get(i)?.setTexture(this.feeding.filled ? 'feedstore-full' : 'feedstore');
      this.parkedSprites.get(`${i}:zootruck`)?.setTexture(this.texOf(full ? 'zootruck-full' : 'zootruck'));
    });
    for (const v of this.vehicles) if (v.kind === 'zootruck') v.sprite.setTexture(this.texOf(full ? 'zootruck-full' : 'zootruck', true));
  }

  /** (x, y) の上下左右で、川がつづいている向き */
  private waterMask(x: number, y: number): number {
    let m = 0;
    DIRS.forEach(([dx, dy], d) => {
      const nx = x + dx;
      const ny = y + dy;
      if (!inBounds(nx, ny)) return;
      const t = this.tiles[idx(nx, ny)];
      if (!t.off && t.ground === 'water') m |= bit(d);
    });
    return m;
  }

  /** (x, y) の川のマスのとなりにある船着場。なければ -1 */
  private pierNear(x: number, y: number): number {
    for (const [dx, dy] of DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (inBounds(nx, ny) && this.tiles[idx(nx, ny)].building === 'pier') return idx(nx, ny);
    }
    return -1;
  }

  /** 保存や「もどす」の乗り物を、地図に出す */
  private restoreVehicle(s: SavedVehicle): void {
    this.spawnVehicle(s.kind, s.x, s.y, false, s.up, s.skin);
    if (s.kind !== 'boat' || s.home === undefined) return;
    const v = this.vehicles[this.vehicles.length - 1];
    v.home = s.home;
    v.homeAfter = HOME_AFTER;
  }

  // ───────────────────────── ふなつきば（船のおうち）

  /** ふなつきば i の、船がとまる川のマス */
  private dockCell(i: number): { x: number; y: number } {
    const [dx, dy] = DIRS[pierSide(this.tiles, i)];
    return { x: (i % COLS) + dx, y: Math.floor(i / COLS) + dy };
  }

  /** とまっている船の絵の場所（桟橋のすぐ横の水の上） */
  private dockSpot(i: number): { x: number; y: number; flip: boolean } {
    const c = center(i % COLS, Math.floor(i / COLS));
    const side = SIDE_KEY[pierSide(this.tiles, i)];
    const half = TILE / 2;
    if (side === 'e') return { x: c.x + half + 37, y: c.y - 16, flip: false };
    if (side === 'w') return { x: c.x - half - 37, y: c.y + 46, flip: true }; // 向かいの桟橋の船と重ならない高さ
    if (side === 's') return { x: c.x, y: c.y + half + 32, flip: false };
    return { x: c.x, y: c.y - half - 4, flip: false };
  }

  private drawDocks(): void {
    for (const s of this.docked.values()) s.destroy();
    this.docked.clear();
    this.tiles.forEach((t, i) => {
      if (t.building !== 'pier' || !t.garage?.length) return;
      const p = this.dockSpot(i);
      const img = this.add.image(p.x, p.y, this.texOf(t.garage[0])).setOrigin(0.5, 0.85).setScale(DOCK_SCALE).setFlipX(p.flip);
      this.docked.set(i, img.setDepth(WATER_BRIDGE_DEPTH + 0.5));
    });
  }

  /** さわったところに とまっている船の、ふなつきばのマス */
  private dockedAt(px: number, py: number): number | null {
    if (!this.inView(px, py)) return null;
    const w = this.toWorld(px, py);
    for (const [i, s] of this.docked) if (Phaser.Math.Distance.Between(w.x, w.y, s.x, s.y - 14) < 38) return i;
    return null;
  }

  private dockWords(skin: string, byHand: boolean): void {
    sfx.boat();
    say(`${skinName(skin)}が ふなつきばに とまったよ${byHand ? '。さわると しゅっぱつするよ' : ''}`);
  }

  /** カードの船を、ふなつきばに とめる */
  private dockByHand(i: number, skin: string): void {
    this.tiles[i].garage = [skin];
    this.drawDocks();
    const s = this.docked.get(i);
    if (s) this.tweens.add({ targets: s, scale: { from: 0.1, to: DOCK_SCALE }, duration: 300, ease: 'Back.easeOut' });
    this.dockWords(skin, true);
  }

  /** とまっている船を、となりの川へ出す */
  private undock(i: number): Vehicle {
    const skin = this.tiles[i].garage![0];
    this.tiles[i].garage = undefined;
    this.drawDocks();
    const c = this.dockCell(i);
    this.spawnVehicle('boat', c.x, c.y, false, false, cardSkin(skin));
    return this.vehicles[this.vehicles.length - 1];
  }

  /** とまっている船が しゅっぱつする。待っている人を乗せて、しばらく走ったら自分で帰ってくる */
  private launchBoat(i: number): void {
    if (this.vehicles.length >= MAX_VEHICLES) {
      sfx.boat();
      say('のりものが いっぱいだよ');
      return;
    }
    this.pushHistory();
    const from = this.dockSpot(i);
    const v = this.undock(i);
    v.home = i;
    v.homeAfter = HOME_AFTER;
    v.stopped = true;
    // 桟橋の横から、川のまんなかへ出ていく
    const to = { x: v.sprite.x, y: v.sprite.y };
    v.sprite.setPosition(from.x, from.y).setScale(DOCK_SCALE).setFlipX(from.flip);
    this.tweens.add({ targets: v.sprite, x: to.x, y: to.y, scale: 1, duration: 700, ease: 'Sine.easeInOut' });
    v.wait = Math.max(0.9, this.serveStop(v, i));
    sfx.boat();
    say(`${skinName(v.skin ?? v.kind)} いってらっしゃい`);
    this.refreshCards();
    this.save();
  }

  /** 川をつたって行ける、空いている ふなつきば。出てきた ふなつきばを先に。dir は そこへ進む向き（もう横にいれば -1） */
  private freeDock(v: Vehicle): { i: number; dir: number } | null {
    const start = idx(v.x, v.y);
    const first = new Map<number, number>([[start, -1]]);
    const queue = [start];
    for (let k = 0; k < queue.length; k++) {
      const x = queue[k] % COLS;
      const y = Math.floor(queue[k] / COLS);
      for (const d of dirsOf(this.waterMask(x, y))) {
        const n = idx(x + DIRS[d][0], y + DIRS[d][1]);
        if (first.has(n)) continue;
        first.set(n, k === 0 ? d : first.get(queue[k])!);
        queue.push(n);
      }
    }
    const docks = this.tiles
      .map((_, i) => i)
      .filter((i) => canDock(this.tiles[i]))
      .map((i) => ({ i, at: queue.indexOf(idx(this.dockCell(i).x, this.dockCell(i).y)) }))
      .filter((d) => d.at >= 0)
      .sort((a, b) => Number(b.i === v.home) - Number(a.i === v.home) || a.at - b.at);
    return docks.length ? { i: docks[0].i, dir: first.get(queue[docks[0].at])! } : null;
  }

  /** 走ってきた船が、ふなつきば i に横づけして とまる。乗っていた人は みんな降りる */
  private dockBoat(v: Vehicle, i: number): void {
    const skin = v.skin ?? v.kind;
    this.serveStop(v, i, true);
    this.vehicles = this.vehicles.filter((w) => w !== v);
    this.tiles[i].garage = [skin]; // 先に とまったことにして、ほかの船が来ないようにする
    const p = this.dockSpot(i);
    v.sprite.setFlipX(p.flip);
    this.tweens.add({
      targets: v.sprite,
      x: p.x,
      y: p.y,
      scale: DOCK_SCALE,
      duration: 900,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        v.sprite.destroy();
        this.drawDocks();
        this.dockWords(skin, false);
        this.refreshCards();
        this.save();
      },
    });
  }

  /** 夜になるとき、駅・バス停・船着場で待っている人と、乗っている人は みんな帰り、お出かけ中の車は おうちに止まる */
  private emptyStreets(animate: boolean): void {
    const away = (o: Phaser.GameObjects.Image | Phaser.GameObjects.Container) => {
      this.tweens.killTweensOf(o);
      if (animate) this.tweens.add({ targets: o, alpha: 0, delay: 600, duration: 1200, onComplete: () => o.destroy() });
      else o.destroy();
    };
    for (const list of this.waiting.values()) for (const r of list) if (!r.walker) away(r.img);
    this.waiting.clear();
    for (const car of this.tripCars) {
      car.setActive(false); // このあとの「着いたら」「帰ったら」を止める
      this.driving.delete(car);
      away(car);
    }
    this.tripCars.clear();
    this.tripCount = 0;
    this.away.clear();
    this.lotUse.clear();
    this.redrawMap();
  }

  /** 夜になるとき、川の船は空いている ふなつきばに帰って眠る。空きがない船は、ほかの乗り物と同じように見えなくなる */
  private dockForNight(animate: boolean): void {
    const came: number[] = [];
    for (const v of this.vehicles.filter((b) => b.kind === 'boat')) {
      const to = this.freeDock(v);
      if (!to) continue;
      this.tiles[to.i].garage = [v.skin ?? v.kind];
      came.push(to.i);
      this.vehicles = this.vehicles.filter((w) => w !== v);
      this.heads.get(v)?.destroy();
      this.heads.delete(v);
      if (animate) this.tweens.add({ targets: v.sprite, alpha: 0, delay: 1200, duration: 1000, onComplete: () => v.sprite.destroy() });
      else v.sprite.destroy();
    }
    this.drawDocks();
    if (!animate) return;
    for (const i of came) {
      const s = this.docked.get(i);
      if (s) this.tweens.add({ targets: s, alpha: { from: 0, to: 1 }, delay: 2000, duration: 1000 });
    }
  }

  /** 船は川のマスをつたって進み、船着場のとなりで止まってお客さんを乗せたり降ろしたりする */
  private stepBoat(v: Vehicle, dt: number): void {
    if (v.wait > 0) {
      v.wait -= dt;
      return;
    }
    // 川が足されたり、草に変わったりしたら、走り直す
    const here = this.waterMask(v.x, v.y);
    if (this.tiles[idx(v.x, v.y)].ground !== 'water') return;
    if (v.homeAfter) v.homeAfter = Math.max(0, v.homeAfter - dt);
    const goingHome = v.home !== undefined && !v.homeAfter;
    // 1マスだけの池では、岸にはみ出さないように まんなかで浮かんでいる
    if (!here) {
      v.t = 0.5;
      this.positionVehicle(v);
      const pond = goingHome ? this.freeDock(v) : null;
      if (pond) this.dockBoat(v, pond.i);
      return;
    }
    if (!(here & bit(v.ex)) && !(here & bit(v.ent))) this.pickPath(v, false);
    const before = v.t;
    v.t += SPEED.boat * dt;
    // 帰る時間になった船は、空いている ふなつきばの横まで来たら とまる
    if (goingHome && before < 0.5 && v.t >= 0.5) {
      const to = this.freeDock(v);
      if (to && to.dir < 0) {
        this.dockBoat(v, to.i);
        return;
      }
    }
    if (!v.stopped && before < 0.5 && v.t >= 0.5) {
      const p = this.pierNear(v.x, v.y);
      if (p >= 0) {
        v.t = 0.5;
        v.stopped = true;
        v.wait = Math.max(2, this.serveStop(v, p));
        sfx.boat();
      }
    }
    if (v.t >= 1) {
      v.t -= 1;
      if (this.waterMask(v.x, v.y) & bit(v.ex)) {
        v.x += DIRS[v.ex][0];
        v.y += DIRS[v.ex][1];
        v.ent = opp(v.ex);
        const exits = dirsOf(this.waterMask(v.x, v.y)).filter((d) => d !== v.ent);
        v.ex = exits.length ? Phaser.Utils.Array.GetRandom(exits) : opp(v.ent);
        const to = goingHome ? this.freeDock(v) : null;
        if (to && exits.includes(to.dir)) v.ex = to.dir;
      } else {
        // 行き止まりでは折り返す
        [v.ent, v.ex] = [v.ex, v.ent];
        v.t = 0;
      }
      v.stopped = false;
    }
    this.positionVehicle(v);
  }

  private pathPoint(v: Vehicle): { x: number; y: number } {
    const c = center(v.x, v.y);
    const half = TILE / 2;
    const [ex1, ey1] = DIRS[v.ent];
    const [ex2, ey2] = DIRS[v.ex];
    if (v.ent === opp(v.ex) || v.ent === v.ex) {
      return {
        x: Phaser.Math.Linear(c.x + ex1 * half, c.x + ex2 * half, v.t),
        y: Phaser.Math.Linear(c.y + ey1 * half, c.y + ey2 * half, v.t),
      };
    }
    // カーブ：マスの角を中心に、半径 half の弧の上を進む
    const ox = c.x + (ex1 + ex2) * half;
    const oy = c.y + (ey1 + ey2) * half;
    const a1 = Math.atan2(c.y + ey1 * half - oy, c.x + ex1 * half - ox);
    const a2 = Math.atan2(c.y + ey2 * half - oy, c.x + ex2 * half - ox);
    const a = a1 + Phaser.Math.Angle.Wrap(a2 - a1) * v.t;
    return { x: ox + Math.cos(a) * half, y: oy + Math.sin(a) * half };
  }

  private positionVehicle(v: Vehicle): void {
    const pt = this.pathPoint(v);
    const y = pt.y + 22;
    const dx = pt.x - v.sprite.x;
    if (Math.abs(dx) > 0.05) v.sprite.setFlipX(dx < 0);
    const onBridge = !!v.up;
    v.sprite.setPosition(pt.x, y).setDepth(v.kind === 'boat' ? BOAT_DEPTH : 10 + y + (onBridge ? OVER_DEPTH + 60 : 0));
  }

  private vehicleAt(px: number, py: number): Vehicle | null {
    if (!this.inView(px, py)) return null;
    const w = this.toWorld(px, py);
    let best: Vehicle | null = null;
    let bestD = 60;
    for (const v of this.vehicles) {
      const d = Phaser.Math.Distance.Between(w.x, w.y, v.sprite.x, v.sprite.y - 25);
      if (d < bestD) {
        best = v;
        bestD = d;
      }
    }
    return best;
  }

  // ───────────────────────── 地図の描画

  private redrawMap(): void {
    const g = this.mapGfx;
    g.clear();
    const wb = this.waterBridgeGfx;
    wb.clear();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const t = this.tiles[idx(x, y)];
        if (t.off) continue;
        const px = MAP_X + x * TILE;
        const py = MAP_Y + y * TILE;
        const c = center(x, y);
        if (t.ground === 'water') {
          g.fillStyle(COLOR.water).fillRect(px, py, TILE, TILE);
          g.fillStyle(COLOR.wave);
          g.fillRoundedRect(px + 14, py + 24, 30, 6, 3).fillRoundedRect(px + 56, py + 64, 30, 6, 3);
          // 川にかかる橋は、下をくぐる船より手前に描く
          if (t.road || t.rail) {
            drawBridgePiece(wb, c.x, c.y, TILE, t.road || t.rail, !!t.road);
            if (t.road) drawRoadPiece(wb, c.x, c.y, TILE, t.road);
            if (t.rail) drawRailPiece(wb, c.x, c.y, TILE, t.rail);
          }
          continue;
        } else {
          g.fillStyle((x + y) % 2 ? COLOR.grassAlt : COLOR.grass).fillRect(px, py, TILE, TILE);
        }
        if (t.building === 'barn') g.fillStyle(0xc99a6b).fillRect(px, py, TILE, TILE); // なやも、畑とひとつづきの土の地面
        if (t.building === 'zoo') g.fillStyle(0xe9d8a6).fillRect(px, py, TILE, TILE); // 入口も、園の中と同じ土の地面
        if (t.building === 'animal') {
          // 動物のマス：土の地面と、外がわだけの柵（となりの動物・入口とは柵がつながって、ひとつの動物園になる）
          g.fillStyle(0xe9d8a6).fillRect(px, py, TILE, TILE);
          g.fillStyle(0xd6c08a).fillEllipse(px + 30, py + 70, 34, 10).fillEllipse(px + 74, py + 30, 26, 8);
          for (const d of [0, 1, 2, 3]) {
            const nx = x + DIRS[d][0];
            const ny = y + DIRS[d][1];
            const n = inBounds(nx, ny) ? this.tiles[idx(nx, ny)] : null;
            if (!n || n.off || !isZooTile(n)) drawFence(g, px, py, d);
          }
        }
        if (t.building === 'crop') {
          // 畑のマス：うねのある土と、外がわだけの柵（となりの畑・なやとは土がつながって、ひとつの畑になる。動物園と同じ見た目）
          drawSoil(g, px, py, TILE);
          for (const d of [0, 1, 2, 3]) {
            const nx = x + DIRS[d][0];
            const ny = y + DIRS[d][1];
            const n = inBounds(nx, ny) ? this.tiles[idx(nx, ny)] : null;
            if (!n || n.off || !isFarmTile(n)) drawFence(g, px, py, d, FENCE.farm);
          }
        }
        if (t.road) drawRoadPiece(g, c.x, c.y, TILE, t.road);
        if (t.rail) drawRailPiece(g, c.x, c.y, TILE, t.rail);
      }
    }

    // 横断歩道：分かれ道の出口と、建物の前の まっすぐな道
    const zebra = zebraTiles(this.tiles);
    this.tiles.forEach((t, i) => {
      if (!t.road || t.off) return;
      const x = i % COLS;
      const y = Math.floor(i / COLS);
      const c = center(x, y);
      if (zebra.has(i)) drawZebra(g, c.x, c.y, TILE, !!(t.road & bit(0)));
      const open = dirsOf(t.road);
      if (open.length < 3) return;
      for (const d of open) if (linked(this.tiles, x, y, 'road', d)) drawZebra(g, c.x + DIRS[d][0] * SIDE, c.y + DIRS[d][1] * SIDE, TILE, d < 2);
    });

    // 立体交差の橋（上を通るほう）
    for (const b of this.overpasses) b.destroy();
    this.overpasses = [];
    this.tiles.forEach((t, i) => {
      if (!t.deck) return;
      const c = center(i % COLS, Math.floor(i / COLS));
      const top = this.add.graphics().setDepth(10 + c.y + OVER_DEPTH);
      // 下に落ちる影、橋げた、その上の道・線路
      const mask = t.deck.mask;
      top.fillStyle(0x000000, 0.18);
      if (mask & bit(0)) top.fillRect(c.x - TILE / 2, c.y - TILE * 0.36 + 10, TILE, TILE * 0.72);
      else top.fillRect(c.x - TILE * 0.36 + 8, c.y - TILE / 2, TILE * 0.72, TILE);
      drawBridgePiece(top, c.x, c.y, TILE, mask, t.deck.layer === 'road');
      if (t.deck.layer === 'road') drawRoadPiece(top, c.x, c.y, TILE, mask);
      else drawRailPiece(top, c.x, c.y, TILE, mask);
      this.overpasses.push(top);
    });

    // 建物は画像で置き直す
    for (const s of this.buildingSprites.values()) s.destroy();
    this.buildingSprites.clear();
    for (const d of this.decor) d.destroy();
    this.decor = [];
    this.tiles.forEach((t, i) => {
      if (!t.building) return;
      const c = center(i % COLS, Math.floor(i / COLS));
      const key =
        t.building === 'station'
          ? isStraight(t.rail) && t.rail & bit(0)
            ? 'station-h'
            : 'station-v'
          : t.building === 'busstop'
            ? t.road & bit(0)
              ? 'busstop-h'
              : 'busstop-v'
            : t.building === 'pier'
              ? `pier-${SIDE_KEY[pierSide(this.tiles, i)]}`
              : t.building === 'animal'
                ? this.sleeping
                  ? sleepKey(t.animal ?? 'a-elephant')
                  : (t.animal ?? 'a-elephant')
                : (t.look ?? t.building);
      if (t.building === 'animal') {
        const s = this.add.image(c.x, c.y + 6, key).setScale(ANIMAL_SCALE).setDepth(10 + c.y + 30);
        this.buildingSprites.set(i, s);
        return;
      }
      if (t.building === 'crop') {
        const s = this.add.image(c.x, c.y, `${cropOf(t.crop).key}-${cropStage(t, this.dayDate)}`).setScale(CROP_SCALE).setDepth(10 + c.y + 30);
        this.buildingSprites.set(i, s);
        return;
      }
      const flat = t.building === 'station' || t.building === 'busstop' || t.building === 'pier';
      // パワーアップした建物：専用の絵があればそれ、なければ旗や星のしるしをつける
      const lv = levelOf(t);
      const fancy = `${key}-${lv}`;
      const own = lv > 1 && this.textures.exists(fancy);
      const depth = flat ? 5 : 10 + c.y + 30;
      // 大きくなった駅は、駅舎が上へのびる。屋根は別の絵で、電車の手前に重ねる
      const rise = own && t.building === 'station' ? ((STATION_RISE / 2) * TILE) / 100 : 0;
      const s = this.add.image(c.x, c.y - rise, own ? fancy : key).setDepth(depth);
      this.buildingSprites.set(i, s);
      if (rise) this.decor.push(this.add.image(c.x, c.y - rise, `${fancy}-top`).setDepth(10 + c.y + 32));
      if (lv >= 2 && !own) this.decor.push(this.add.image(c.x - 36, c.y - 36, 'decor-flag').setDepth(depth + 0.5));
      if (lv >= 3 && !own) {
        const star = this.add.image(c.x + 36, c.y - 36, 'decor-star').setDepth(depth + 0.6);
        this.tweens.add({ targets: star, scale: 1.2, angle: 15, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.decor.push(star);
      }
    });
    this.walkers.mapChanged();
    this.rebuildGates();
    this.placeWaiting();
    for (const s of this.parkedSprites.values()) s.destroy();
    this.parkedSprites.clear();
    for (const d of this.garageDoors) d.destroy();
    this.garageDoors = [];
    this.tiles.forEach((t, i) => {
      const c = center(i % COLS, Math.floor(i / COLS));
      if (t.building === 'house' && t.homeCar && !this.away.has(i)) {
        const img = this.add.image(c.x + HOME_SLOT.dx, c.y + HOME_SLOT.dy, 'car').setScale(HOME_SLOT.scale).setDepth(10 + c.y + 31);
        this.parkedSprites.set(`${i}:home`, img);
      }
      for (const r of respondersOf(t.building)) {
        const mine = (t.garage ?? []).filter((g) => responderOfSkin(g) === r);
        if (!mine.length) continue;
        // 扉が開いて、中に車が見える（いちばん新しく入った車）。2台より多いときは台数も見せる
        const slot = GARAGE_SLOT[r];
        const depth = 10 + c.y + 31;
        // なやと えさの そうこは、いつも入口がひらいている
        if (r !== 'tractor' && r !== 'zootruck') this.garageDoors.push(this.add.rectangle(c.x + slot.dx, c.y + slot.dy, slot.w, slot.h, 0x374151).setDepth(depth));
        const img = this.add
          .image(c.x + slot.dx, c.y + slot.dy + 4, this.texOf(mine[mine.length - 1]))
          .setScale(slot.scale)
          .setDepth(depth + 0.5);
        this.parkedSprites.set(`${i}:${r}`, img);
        if (mine.length > 1) {
          const bx = c.x + slot.dx + slot.w / 2 - 2;
          const by = c.y + slot.dy - slot.h / 2 + 2;
          this.garageDoors.push(this.add.circle(bx, by, 13, 0x22c55e).setStrokeStyle(3, 0xffffff).setDepth(depth + 1));
          this.garageDoors.push(
            this.add
              .text(bx, by, String(mine.length), { fontFamily: 'sans-serif', fontSize: '17px', color: '#ffffff', fontStyle: 'bold' })
              .setOrigin(0.5)
              .setDepth(depth + 1.1),
          );
        }
      }
    });
    this.drawDocks();
    this.syncFeedLooks();
    this.updateArrows();
    // もどす などでおうちがなくなったら、その事件もおしまい
    for (const [i, inc] of this.incidents) {
      if (this.tiles[i].building !== 'house') {
        inc.marker.destroy();
        this.incidents.delete(i);
      }
    }
  }

  // ───────────────────────── カード

  private renderCard(slot: number, animateIn: boolean): void {
    this.inLayer('ui', () => this.renderCardBody(slot, animateIn));
  }

  private renderCardBody(slot: number, animateIn: boolean): void {
    this.cards[slot]?.destroy();
    const card = this.slotCard(slot);
    const c = this.add.container(CARD_X, cardY(slot)).setDepth(1000);
    this.cards[slot] = c;

    if (!card) {
      // 空いている枠：うすい枠と星で「ミッションでもらえるよ」と見せる
      const g = this.add.graphics();
      g.fillStyle(0xffffff, 0.35).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
      g.lineStyle(5, 0xffffff, 0.9).strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
      c.add([g, this.add.image(0, 0, 'star').setScale(0.8).setAlpha(0.55)]);
      return;
    }

    const info = CARD_INFO[card.kind];

    const bg = this.add.graphics();
    bg.fillStyle(0x000000, 0.12).fillRoundedRect(-CARD_W / 2 + 4, -CARD_H / 2 + 6, CARD_W, CARD_H, 18);
    bg.fillStyle(0xffffff).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
    bg.lineStyle(8, CATEGORY_COLOR[info.category]).strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 18);
    c.add(bg);

    // 2回以上置けるときは、重なったカードに見せる
    if (card.uses > 1) {
      bg.fillStyle(0xffffff).fillRoundedRect(-CARD_W / 2 + 8, -CARD_H / 2 - 8, CARD_W - 16, 10, { tl: 10, tr: 10, bl: 0, br: 0 });
      bg.lineStyle(3, CATEGORY_COLOR[info.category], 0.6).strokeRoundedRect(-CARD_W / 2 + 8, -CARD_H / 2 - 8, CARD_W - 16, 14, 10);
    }

    const icon = this.add.image(-12, 0, iconKey(card.skin ?? card.kind));
    icon.setScale(Math.min(105 / icon.width, 105 / icon.height, 1.6));
    c.add(icon);
    c.setData('icon', icon);

    if (trackOf(card.kind)) {
      // ピースはカードの上で向きを決める。いまの向きで絵を描き、回せる印を付ける
      icon.angle = card.rot * 90;
      if (canRotate(card.kind)) {
        const badge = this.add.image(-CARD_W / 2 + 32, CARD_H / 2 - 28, 'rotate').setScale(0.65);
        c.add(badge);
        c.setData('badge', badge);
      }
    }

    // あと何回置けるか（同じカードを重ねてためられる）
    if (card.uses > 1) {
      const count = this.add.container(CARD_W / 2 - 36, 0);
      count.add(this.add.circle(0, 0, 27, 0x22c55e).setStrokeStyle(4, 0xffffff));
      count.add(
        this.add
          .text(0, 1, String(card.uses), { fontFamily: 'sans-serif', fontSize: '30px', color: '#ffffff', fontStyle: 'bold' })
          .setOrigin(0.5),
      );
      c.add(count);
    }

    if (animateIn) {
      c.x = CARD_X + 320;
      this.tweens.add({ targets: c, x: CARD_X, duration: 380, ease: 'Back.easeOut', delay: 120 });
    }
  }

  private select(slot: number | null, withSound = true): void {
    this.inLayer('ui', () => this.selectBody(slot, withSound));
  }

  private selectBody(slot: number | null, withSound: boolean): void {
    const prev = this.selected;
    this.setRiverMode(false);
    this.selected = slot;
    this.cards.forEach((c, i) => {
      const on = i === slot;
      this.tweens.killTweensOf(c);
      c.setScale(on ? 1.05 : 1);
      c.x = on ? CARD_X - 22 : CARD_X;
      const glow = c.getData('glow') as Phaser.GameObjects.Graphics | undefined;
      glow?.destroy();
      (c.getData('cancel') as Phaser.GameObjects.Graphics | undefined)?.destroy();
      c.setData('cancel', undefined);
      if (on) {
        const gl = this.add.graphics();
        gl.lineStyle(8, 0xfacc15).strokeRoundedRect(-CARD_W / 2 - 8, -CARD_H / 2 - 8, CARD_W + 16, CARD_H + 16, 24);
        c.addAt(gl, 0);
        c.setData('glow', gl);
        const x = this.add.graphics({ x: CANCEL.dx, y: CANCEL.dy });
        x.fillStyle(0x64748b).fillCircle(0, 0, CANCEL.r).lineStyle(4, 0xffffff).strokeCircle(0, 0, CANCEL.r);
        x.lineStyle(6, 0xffffff).lineBetween(-8, -8, 8, 8).lineBetween(8, -8, -8, 8);
        c.add(x);
        c.setData('cancel', x);
      } else {
        c.setData('glow', undefined);
      }
    });
    const selectedCard = slot !== null ? this.slotCard(slot) : null;
    if (selectedCard && withSound && slot !== prev) {
      sfx.select();
      const kind = selectedCard.kind;
      // 道・線路のカードを初めて選んだときは、回せることを声で伝える
      if (canRotate(kind) && !this.rotateHintSaid) {
        this.rotateHintSaid = true;
        say(`${CARD_INFO[kind].name}。もういちど さわると まわるよ`);
      } else {
        say(skinName(selectedCard.skin ?? kind));
      }
    }
    this.drawGlow();
  }

  /** 選んでいる道・線路のカードのピースを、カードの上で90度回す */
  private spinCard(slot: number): void {
    const card = this.slotCard(slot);
    if (!card) return;
    rotateCard(card);
    const c = this.cards[slot];
    const icon = c.getData('icon') as Phaser.GameObjects.Image;
    const badge = c.getData('badge') as Phaser.GameObjects.Image | undefined;
    this.tweens.killTweensOf(icon);
    const target = card.rot * 90;
    // 270°→0° のときも逆回りしないよう、いまの角度から +90° 回してから整える
    this.tweens.add({
      targets: icon,
      angle: icon.angle + 90,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => (icon.angle = target),
    });
    if (badge) this.tweens.add({ targets: badge, angle: badge.angle + 360, duration: 400 });
    sfx.rotate();
    this.drawGlow();
    this.save();
  }

  /** 置けるマスを光らせる */
  private drawGlow(): void {
    const g = this.glowGfx;
    g.clear();
    const moving = this.moving;
    this.returnGfx.clear();
    if (moving) {
      // カード置き場にも戻せることを見せる
      const r = this.returnGfx;
      r.fillStyle(0xfff59d, 0.3).fillRoundedRect(RETURN_X + 6, 70, 1280 - RETURN_X - 12, 590, 20);
      r.lineStyle(6, 0xfacc15).strokeRoundedRect(RETURN_X + 6, 70, 1280 - RETURN_X - 12, 590, 20);
    }
    if (this.riverMode) {
      // 川に変えられる草は水色のふち、草に戻せる川は緑のふち
      this.tiles.forEach((t, i) => {
        if (t.off || !(t.ground === 'water' || canFlood(t))) return;
        const px = MAP_X + (i % COLS) * TILE;
        const py = MAP_Y + Math.floor(i / COLS) * TILE;
        g.lineStyle(4, t.ground === 'water' ? 0xbbf7d0 : 0x38bdf8).strokeRoundedRect(px + 8, py + 8, TILE - 16, TILE - 16, 14);
      });
      return;
    }
    let ok: (t: Tile, i: number) => boolean;
    if (moving) {
      // 動かしている物を置けるマス
      ok = (_t, i) => this.canDrop(moving, i % COLS, Math.floor(i / COLS));
    } else if (this.selected !== null && this.slotCard(this.selected)) {
      const card = this.slotCard(this.selected)!;
      const mask = cardMask(card);
      ok = (t) => canPlaceInTown(card.kind, this.tiles, t, this.vehicles.length, mask, card.skin);
    } else {
      return;
    }
    this.tiles.forEach((t, i) => {
      if (!ok(t, i)) return;
      const px = MAP_X + (i % COLS) * TILE;
      const py = MAP_Y + Math.floor(i / COLS) * TILE;
      g.fillStyle(0xfff59d, 0.45).fillRoundedRect(px + 6, py + 6, TILE - 12, TILE - 12, 14);
      g.lineStyle(5, 0xfacc15).strokeRoundedRect(px + 6, py + 6, TILE - 12, TILE - 12, 14);
    });
  }

  private refreshCards(): void {
    this.cards.forEach((c, i) => {
      const card = this.slotCard(i);
      c.setAlpha(!card || this.hasValidTile(card) ? 1 : 0.4);
    });
    this.drawGlow();
    this.updateMissionButton();
  }

  // ───────────────────────── お客さん（駅・バス停）

  /** 駅・バス停のマスで、お客さんが立つ場所（3人ぶん） */
  private waitSpots(i: number): Array<{ x: number; y: number }> {
    const t = this.tiles[i];
    const c = center(i % COLS, Math.floor(i / COLS));
    if (t.building === 'pier') {
      // 桟橋の上に並ぶ
      const d = PIER_LAYOUT[SIDE_KEY[pierSide(this.tiles, i)]].dock;
      const x0 = c.x - TILE / 2;
      const y0 = c.y - TILE / 2;
      return d.h > d.w
        ? [-28, 2, 32].map((dy) => ({ x: x0 + d.x + d.w / 2, y: c.y + dy + 14 }))
        : [-26, 0, 26].map((dx) => ({ x: c.x + dx, y: y0 + d.y + d.h - 4 }));
    }
    if (t.building === 'busstop') {
      return t.road & bit(0)
        ? [-14, 12, 38].map((dx) => ({ x: c.x + dx, y: c.y - 30 }))
        : [12, 32, 52].map((dy) => ({ x: c.x + 40, y: c.y + dy }));
    }
    return isStraight(t.rail) && t.rail & bit(0)
      ? [-26, 0, 26].map((dx) => ({ x: c.x + dx, y: c.y + 46 }))
      : (levelOf(t) > 1 ? [14, 32, 50] : [-16, 10, 36]).map((dy) => ({ x: c.x + 36, y: c.y + dy })); // 大きい駅では、屋根に顔がかくれないよう下によせる
  }

  private isStop(i: number): boolean {
    const b = this.tiles[i].building;
    return b === 'station' || b === 'busstop' || b === 'pier';
  }

  /** 駅・バス停がなくなったら待っている人も帰る。あれば立つ場所に並べ直す */
  private placeWaiting(): void {
    for (const [i, list] of this.waiting) {
      if (!this.isStop(i)) {
        this.waiting.delete(i);
        for (const r of list) {
          if (r.walker) this.walkers.vanish(r.walker);
          else r.img.destroy();
        }
        continue;
      }
      const spots = this.waitSpots(i);
      list.forEach((r, k) => {
        if (r.walker) this.walkers.stand(r.walker, spots[k]);
        else r.img.setPosition(spots[k].x, spots[k].y).setDepth(10 + spots[k].y);
      });
    }
  }

  /** ときどき、どこかの駅・バス停にお客さんが来る（1か所3人まで） */
  private tickRiders(dt: number): void {
    this.riderTimer -= dt;
    // 夕方は、もうお客さんは来ない。待っている人も、1人ずつ帰っていく
    if (this.evening) {
      this.riderTimer = Math.min(this.riderTimer, 0.8);
      if (this.riderTimer > 0) return;
      this.riderTimer = 0.8;
      for (const list of this.waiting.values()) {
        const k = list.findIndex((r) => !r.walker);
        if (k < 0) continue;
        const [r] = list.splice(k, 1);
        this.tweens.killTweensOf(r.img);
        this.tweens.add({ targets: r.img, y: r.img.y - 12, duration: 140, yoyo: true });
        this.tweens.add({ targets: r.img, x: r.img.x - 26, alpha: 0, delay: 300, duration: 800, onComplete: () => r.img.destroy() });
        this.placeWaiting();
        return;
      }
      return;
    }
    if (this.riderTimer > 0) return;
    this.riderTimer = 3 + Math.random() * 3;
    // 駅には、歩いてくる まちの人の場所を空けておく
    const room = (i: number) => (this.tiles[i].building === 'station' ? 2 : 3);
    const stops = this.tiles.map((_, i) => i).filter((i) => this.isStop(i) && (this.waiting.get(i)?.length ?? 0) < room(i));
    if (!stops.length) return;
    const i = Phaser.Utils.Array.GetRandom(stops);
    const list = this.waiting.get(i) ?? [];
    const color = Phaser.Utils.Array.GetRandom(RIDER_COLORS);
    const spot = this.waitSpots(i)[list.length];
    const img = this.add.image(spot.x, spot.y, `rider-${color.toString(16)}`).setOrigin(0.5, 1).setScale(0).setDepth(10 + spot.y);
    this.tweens.add({ targets: img, scale: 0.5, duration: 300, ease: 'Back.easeOut' });
    list.push({ color, img });
    this.waiting.set(i, list);
  }

  /**
   * バス・電車が駅・バス停 i に止まったとき。降りる人をおろしてから、待っている人を乗せる。
   * 止まっている秒数（乗り降りが見えるだけの長さ）を返す。
   * last のときは（夕方と、船が ふなつきばに とまるとき）、みんな降りて、だれも乗らない
   */
  private serveStop(v: Vehicle, i: number, last = this.evening): number {
    const seats = SEATS[v.kind]?.length ?? 0;
    const riders = (v.riders ??= []);
    for (const r of riders) r.stops += 1;
    // 行き先に着いた人が降りる。乗った駅にもどってきたときも降りる
    // （行き先が ちがう線路の駅だったときは、ひとまわりしたら降りる）
    const others = this.tiles.map((_, k) => k).filter((k) => k !== i && this.tiles[k].building === this.tiles[i].building);
    const off = riders.filter((r) => last || (r.dest === i && r.stops >= 1) || r.stops > Math.max(3, others.length + 1));
    v.riders = riders.filter((r) => !off.includes(r));
    const spots = this.waitSpots(i);
    off.forEach((r, k) => {
      if (r.walker) {
        const w = r.walker;
        const to = spots[k % spots.length];
        w.view.setPosition(v.sprite.x, v.sprite.y - 10).setDepth(1990).setAlpha(0).setVisible(true).setScale(0.1);
        this.tweens.add({ targets: w.view, x: to.x, y: to.y, scale: WALKER_SCALE, alpha: 1, duration: 450, delay: k * 250, onComplete: () => this.walkers.alight(w, i) });
        return;
      }
      const p = this.add.image(v.sprite.x, v.sprite.y - 30, `rider-${r.color.toString(16)}`).setOrigin(0.5, 1).setScale(0.2).setDepth(1990);
      const to = spots[k % spots.length];
      this.tweens.add({ targets: p, x: to.x, y: to.y, scale: 0.5, duration: 450, delay: k * 250, ease: 'Back.easeOut' });
      // ぴょんとはねて、にこにこで帰っていく
      this.tweens.add({ targets: p, y: to.y - 14, duration: 150, yoyo: true, repeat: 1, delay: k * 250 + 500 });
      this.tweens.add({ targets: p, alpha: 0, y: to.y - 30, duration: 500, delay: k * 250 + 1300, onComplete: () => p.destroy() });
      this.time.delayedCall(k * 250 + 500, () => this.sparkle(i % COLS, Math.floor(i / COLS)));
    });
    if (off.length) {
      sfx.correct();
    }

    // 待っている人が乗る。行き先は、同じ種類のほかの駅・バス停（なければ、ぐるっと回ってこの駅）
    const list = this.waiting.get(i) ?? [];
    const room = last ? 0 : Math.max(0, seats - (v.riders?.length ?? 0));
    // 歩いてきた まちの人を先に乗せる
    list.sort((a, b) => Number(!!b.walker) - Number(!!a.walker));
    const on = list.splice(0, room);
    for (const w of on) if (w.walker) this.walkers.board(w.walker);
    on.forEach((w, k) => {
      const delay = off.length * 250 + 300 + k * 250;
      const sx = w.img.x;
      const sy = w.img.y;
      const p = { t: 0 };
      const [big, small] = w.walker ? [WALKER_SCALE, 0.1] : [0.5, 0.2];
      this.tweens.add({
        targets: p,
        t: 1,
        duration: 450,
        delay,
        onUpdate: () => {
          w.img.x = sx + (v.sprite.x - sx) * p.t;
          w.img.y = sy + (v.sprite.y - 20 - sy) * p.t - Math.sin(p.t * Math.PI) * 40;
          w.img.setScale(big - (big - small) * p.t).setDepth(1990);
        },
        onComplete: () => {
          if (w.walker) w.img.setVisible(false);
          else w.img.destroy();
          // 帰りの人は、来たときに乗った駅へ
          const back = w.walker?.homeward && others.includes(w.walker.origin) ? w.walker.origin : -1;
          const dest = back >= 0 ? back : others.length ? Phaser.Utils.Array.GetRandom(others) : i;
          (v.riders ??= []).push({ color: w.color, dest, stops: 0, walker: w.walker });
          sfx.pop();
        },
      });
    });
    this.placeWaiting();
    return off.length || on.length ? 1 + (off.length + on.length) * 0.3 + 0.6 : 0;
  }

  /** 乗っている人の顔を、乗り物の窓に合わせて動かす */
  private syncHeads(): void {
    for (const [v, c] of this.heads) {
      if (!this.vehicles.includes(v)) {
        c.destroy();
        this.heads.delete(v);
      }
    }
    for (const v of this.vehicles) {
      const seats = SEATS[v.kind];
      if (!seats) continue;
      const riders = (v.riders ?? []).slice(0, seats.length);
      let c = this.heads.get(v);
      if (!riders.length) {
        c?.destroy();
        this.heads.delete(v);
        continue;
      }
      const sig = riders.map((r) => r.walker?.who.key ?? r.color).join(',');
      if (!c || c.getData('sig') !== sig) {
        c?.destroy();
        c = this.add.container(0, 0);
        c.setData('sig', sig);
        riders.forEach((r, k) => {
          const head = this.add.image(seats[k][0], seats[k][1], `head-${r.walker?.who.key ?? r.color.toString(16)}`);
          if (r.walker) head.setDisplaySize(19, 19);
          c!.add(head);
        });
        this.heads.set(v, c);
      }
      const flip = v.sprite.flipX;
      c.list.forEach((h, k) => (h as Phaser.GameObjects.Image).setX(flip ? -seats[k][0] : seats[k][0]).setFlipX(flip));
      const k = v.kind === 'bus' ? ROAD_SIZE : 1;
      c.setPosition(v.sprite.x, v.sprite.y).setDepth(v.sprite.depth + 0.1).setVisible(v.sprite.visible).setScale(v.sprite.scaleX * k, v.sprite.scaleY * k);
    }
  }

  // ───────────────────────── パワーアップ（同じ建物を重ねる）

  /** (x, y) の建物を add 段パワーアップする。3段をこえた分はカードに戻す */
  private powerUp(x: number, y: number, add: number): void {
    const t = this.tiles[idx(x, y)];
    if (!t.building) return;
    const before = levelOf(t);
    const next = Math.min(MAX_BUILDING_LEVEL, before + add);
    t.level = next;
    for (let k = before + add; k > next; k--) this.hand = returnToStock(this.hand, t.building);
    this.redrawMap();
    const sprite = this.buildingSprites.get(idx(x, y));
    if (sprite) {
      sprite.setScale(0.6);
      this.tweens.add({ targets: sprite, scale: 1, duration: 450, ease: 'Back.easeOut' });
    }
    this.sparkle(x, y);
    this.time.delayedCall(250, () => this.sparkle(x, y));
    const grown = t.building === 'station' ? STATION_NAMES[next] : undefined;
    if (grown && next >= MAX_BUILDING_LEVEL) sfx.fanfare();
    else sfx.correct();
    const name = CARD_INFO[t.building].name;
    if (grown) say(`${grown}に なったよ！`, true);
    else say(next >= MAX_BUILDING_LEVEL ? `${name}が さいこうの パワーアップ！` : `${name}が パワーアップしたよ！`, true);
    this.renderAllCards();
    this.refreshCards();
    this.save();
  }

  /** 持ち上げた建物を、同じ建物の上で離した。段を足して、中の車も引っ越す（あふれた車はカードに戻す） */
  private mergeMoved(x: number, y: number, m: Moving): void {
    const t = this.tiles[idx(x, y)];
    for (const g of m.garage ?? []) {
      if ((t.garage?.length ?? 0) >= (t.building === 'pier' ? 1 : GARAGE_MAX)) this.hand = returnToStock(this.hand, kindOfSkin(g), 0, cardSkin(g));
      else t.garage = [...(t.garage ?? []), g];
    }
    if (m.homeCar) {
      if (t.homeCar) this.hand = returnToStock(this.hand, 'car');
      else t.homeCar = true;
    }
    const split = splitCount(m.building!, t, m.look);
    if (split) this.splitInto(x, y, m.building as MergeBase, m.look!, split);
    else if (isMergeBase(m.building!)) {
      this.transform(x, y);
      this.renderAllCards();
    } else this.powerUp(x, y, m.level ?? 1);
  }

  /** もう大きい物があるところに同じ種類を重ねた。大きいほうを残して、もう1つは n こ の もとのカードに分ける */
  private splitInto(x: number, y: number, base: MergeBase, look: string, n: number): void {
    const t = this.tiles[idx(x, y)];
    if (isBig(look)) t.look = look;
    for (let k = 0; k < n; k++) this.hand = returnToStock(this.hand, base);
    this.page = 0;
    this.select(null, false);
    this.redrawMap();
    this.renderAllCards();
    this.sparkle(x, y);
    // もとの物が ぽんぽんと とび出して、カードへ飛んでいく
    const from = this.toScreen(center(x, y));
    for (let k = 0; k < n; k++) {
      const img = this.inLayer('top', () => this.add.image(from.x, from.y - 10, base).setDepth(1950).setScale(0.2));
      this.tweens.chain({
        targets: img,
        tweens: [
          { x: from.x + (k - (n - 1) / 2) * 84, y: from.y - 95, scale: 0.85, duration: 380, delay: k * 90, ease: 'Back.easeOut' },
          { x: CARD_X, y: cardY(0), scale: 0.4, alpha: 0.3, duration: 480, delay: 850, ease: 'Cubic.easeIn' },
        ],
        onComplete: () => {
          img.destroy();
          if (k === n - 1) this.renderCard(0, true);
        },
      });
    }
    sfx.correct();
    say(splitWords(base, n), true);
  }

  /** (x, y) の おみせ・おうちなどに、同じ物を重ねた。1回目は お楽しみの種類に、2回目は大きくなる */
  private transform(x: number, y: number): void {
    const t = this.tiles[idx(x, y)];
    if (!isMergeBase(t.building)) return;
    const before = t.look ?? t.building;
    if (t.look) t.look = `${buildingOf(t.look)!.key}-2`;
    else {
      t.look = this.heldMerge[t.building] ?? rollMerge(t.building, this.tiles, this.hand);
      delete this.heldMerge[t.building];
    }
    t.level = undefined;
    const fresh = this.addToBook(t.look);
    this.redrawMap();
    this.sparkle(x, y);
    this.time.delayedCall(250, () => this.sparkle(x, y));
    this.reveal(before, t.look, fresh);
    this.refreshCards();
    this.save();
  }

  /** ずかんに入れる。はじめての物なら true。大きい物には、小さいほうも必ず入れておく */
  private addToBook(look: string): boolean {
    if (this.book.includes(look)) return false;
    if (isBig(look)) this.addToBook(look.replace(/-2$/, '-1'));
    this.book.push(look);
    return true;
  }

  /** 地図のまんなかに、何になったかを大きく見せる。見せているあいだも遊べる */
  private reveal(from: string, look: string, fresh: boolean): void {
    this.revealView?.destroy();
    const x = MAP_X + VIEW_W / 2;
    const y = MAP_Y + VIEW_H / 2;
    const sfxOn = () => (fresh || isBig(look) ? sfx.fanfare() : sfx.correct());
    this.inLayer('top', () => {
      const c = this.add.container(x, y).setDepth(1900);
      this.revealView = c;
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.16).fillCircle(5, 8, 172);
      g.fillStyle(0xfffbeb).fillCircle(0, 0, 172);
      g.lineStyle(10, 0xfacc15).strokeCircle(0, 0, 168);
      const img = this.add.image(0, -14, this.textures.exists(`${from}-big`) ? `${from}-big` : from);
      img.setDisplaySize(150, 150);
      const q = this.add.text(0, -14, '？', { fontFamily: 'sans-serif', fontSize: '110px', color: '#f59e0b', fontStyle: 'bold', stroke: '#ffffff', strokeThickness: 12 }).setOrigin(0.5);
      c.add([g, img, q]);
      c.setScale(0.2);
      this.tweens.add({ targets: c, scale: 1, duration: 260, ease: 'Back.easeOut' });
      this.tweens.add({ targets: [img, q], angle: { from: -9, to: 9 }, duration: 110, yoyo: true, repeat: 3 });
      this.time.delayedCall(850, () => {
        if (!c.active) return;
        this.tweens.killTweensOf([img, q]);
        q.destroy();
        img.setTexture(`${look}-big`).setAngle(0).setY(-24).setDisplaySize(210, 210);
        const s = img.scale;
        this.tweens.add({ targets: img, scale: { from: s * 0.4, to: s }, duration: 420, ease: 'Back.easeOut' });
        this.inLayer('top', () => {
          const word = this.add.text(0, 158, lookName(look), { fontFamily: 'sans-serif', fontSize: '36px', color: '#7c2d12', fontStyle: 'bold' }).setOrigin(0.5);
          const w = word.width + 56;
          const plate = this.add.graphics();
          plate.fillStyle(0xffffff).fillRoundedRect(-w / 2, 126, w, 64, 32);
          plate.lineStyle(6, 0xfacc15).strokeRoundedRect(-w / 2, 126, w, 64, 32);
          c.add([plate, word]);
          for (let k = 0; k < 16; k++) {
            const a = (k * Math.PI) / 8;
            const bit = this.add.circle(x, y, 10, [0xfacc15, 0xf472b6, 0x38bdf8, 0x4ade80][k % 4]).setDepth(1899);
            this.tweens.add({ targets: bit, x: x + Math.cos(a) * 270, y: y + Math.sin(a) * 270, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => bit.destroy() });
          }
        });
        sfxOn();
        say(`${lookName(look)}に なったよ！${fresh ? '。ずかんに はいったよ' : ''}`, true);
      });
      // はじめての物は、ずかんのボタンへ飛んでいく
      this.time.delayedCall(3000, () => {
        if (!c.active) return;
        this.tweens.add({
          targets: c,
          ...(fresh ? { x: BOOK.x, y: BOOK.y, scale: 0.1 } : { alpha: 0, scale: 0.8 }),
          duration: 450,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            c.destroy();
            if (fresh) this.bounce(this.bookBtn);
          },
        });
      });
    });
  }

  // ───────────────────────── ずかん

  private createBookButton(): void {
    const { w, h } = BOOK;
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.12).fillRoundedRect(-w / 2 + 2, -h / 2 + 3, w, h, 20);
    g.fillStyle(0xffffff).fillRoundedRect(-w / 2, -h / 2, w, h, 20);
    g.lineStyle(4, 0xf59e0b).strokeRoundedRect(-w / 2, -h / 2, w, h, 20);
    // ひらいた本
    g.fillStyle(0xf59e0b).fillRoundedRect(-72, -12, 46, 27, 4);
    g.fillStyle(0xfffbeb).fillRoundedRect(-69, -14, 19, 25, 3).fillRoundedRect(-48, -14, 19, 25, 3);
    g.fillStyle(0xfcd34d).fillRect(-66, -8, 13, 3).fillRect(-66, -1, 13, 3).fillRect(-45, -8, 13, 3).fillRect(-45, -1, 13, 3);
    const word = this.add.text(28, 0, 'ずかん', { fontFamily: 'sans-serif', fontSize: '26px', color: '#92400e', fontStyle: 'bold' }).setOrigin(0.5);
    this.bookBtn = this.add.container(BOOK.x, BOOK.y, [g, word]).setDepth(1000);
  }

  // ───────────────────────── かわ（草と川を変える）

  private createRiverButton(): void {
    this.riverBtn = this.add.container(RIVER_BTN.x, RIVER_BTN.y).setDepth(1000);
    this.drawRiverButton();
  }

  private drawRiverButton(): void {
    const { w, h } = RIVER_BTN;
    const on = this.riverMode;
    this.riverBtn.removeAll(true);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.12).fillRoundedRect(-w / 2 + 2, -h / 2 + 3, w, h, 20);
    g.fillStyle(on ? 0x0ea5e9 : 0xffffff).fillRoundedRect(-w / 2, -h / 2, w, h, 20);
    g.lineStyle(4, on ? 0xfacc15 : 0x0ea5e9).strokeRoundedRect(-w / 2, -h / 2, w, h, 20);
    // 草と川が となりあった絵
    g.fillStyle(COLOR.grass).fillRoundedRect(-70, -14, 28, 28, 5);
    g.fillStyle(COLOR.water).fillRoundedRect(-40, -14, 28, 28, 5);
    g.fillStyle(COLOR.wave).fillRoundedRect(-36, -6, 14, 4, 2).fillRoundedRect(-30, 4, 14, 4, 2);
    if (on) g.lineStyle(2, 0xffffff).strokeRoundedRect(-70, -14, 28, 28, 5).strokeRoundedRect(-40, -14, 28, 28, 5);
    const word = this.add.text(36, 0, 'かわ', { fontFamily: 'sans-serif', fontSize: '26px', color: on ? '#ffffff' : '#075985', fontStyle: 'bold' }).setOrigin(0.5);
    this.riverBtn.add([g, word]);
  }

  private hitRiverButton(px: number, py: number): boolean {
    return Math.abs(px - RIVER_BTN.x) <= RIVER_BTN.w / 2 + 8 && Math.abs(py - RIVER_BTN.y) <= RIVER_BTN.h / 2 + 2;
  }

  private onRiverButton(): void {
    if (this.busy()) return;
    if (this.riverMode) {
      this.setRiverMode(false);
      sfx.soft();
      return;
    }
    this.select(null, false);
    this.setRiverMode(true);
    this.bounce(this.riverBtn);
    sfx.select();
    say('かわと くさを かえられるよ。ちずを さわってね');
  }

  private setRiverMode(on: boolean): void {
    this.riverOffAt = this.time.now + RIVER_IDLE_MS;
    if (this.riverMode === on) return;
    this.riverMode = on;
    this.riverStroke = null;
    this.inLayer('ui', () => this.drawRiverButton());
    this.drawGlow();
  }

  /** なぞりはじめ。はじめのマスが草なら川に、川なら草に、なぞったマスを変えていく */
  private startRiverStroke(i: number, px: number, py: number): void {
    this.riverOffAt = this.time.now + RIVER_IDLE_MS;
    const t = this.tiles[i];
    if (t.ground !== 'water' && !canFlood(t)) {
      sfx.soft();
      if (t.building) say('たてものを うごかすと、かわに できるよ');
      else say('かわには まっすぐの どうろか せんろしか おけないよ');
      return;
    }
    this.riverStroke = { to: t.ground === 'water' ? 'grass' : 'water', last: -1, x: px, y: py };
    this.pushHistory();
    this.changeGround(i, true);
  }

  private moveRiverStroke(px: number, py: number): void {
    const s = this.riverStroke!;
    // 指が速く動いても間のマスを飛ばさないよう、前の位置から細かくたどる
    const steps = Math.max(1, Math.ceil(Phaser.Math.Distance.Between(s.x, s.y, px, py) / 20));
    for (let k = 1; k <= steps; k++) {
      const tile = this.tileAt(Phaser.Math.Linear(s.x, px, k / steps), Phaser.Math.Linear(s.y, py, k / steps));
      if (tile && tile.i !== s.last) this.changeGround(tile.i, false);
    }
    s.x = px;
    s.y = py;
  }

  private changeGround(i: number, first: boolean): void {
    const s = this.riverStroke!;
    s.last = i;
    const t = this.tiles[i];
    if (t.ground === s.to || !(s.to === 'grass' ? t.ground === 'water' && !t.off : canFlood(t))) return;
    t.ground = s.to;
    this.riverOffAt = this.time.now + RIVER_IDLE_MS;
    const x = i % COLS;
    const y = Math.floor(i / COLS);
    const landed = s.to === 'grass' ? this.floatBoats(x, y) : false;
    this.redrawMap();
    this.sparkle(x, y);
    sfx.pop();
    if (landed) say('ふねは カードに もどったよ', true);
    else if (first) say(s.to === 'grass' ? 'くさに なったよ' : t.road || t.rail ? 'はしに なったよ' : 'かわに なったよ');
    this.refreshCards();
    this.save();
  }

  /** 草になったマスにいた船を、となりの川へ動かす。川がなければカードに戻す（戻したら true） */
  private floatBoats(x: number, y: number): boolean {
    let landed = false;
    for (const v of this.vehicles.filter((b) => b.kind === 'boat' && b.x === x && b.y === y)) {
      const d = dirsOf(this.waterMask(x, y))[0];
      if (d === undefined) {
        this.removeVehicle(v);
        this.hand = returnToStock(this.hand, 'boat', 0, v.skin);
        landed = true;
        continue;
      }
      v.x += DIRS[d][0];
      v.y += DIRS[d][1];
      this.pickPath(v, false);
      v.t = 0.5;
      v.wait = 0.4;
      v.stopped = false;
      this.positionVehicle(v);
    }
    // 川がなくなった ふなつきばの船も、カードに戻す
    this.tiles.forEach((t, i) => {
      if (t.building !== 'pier' || !t.garage?.length) return;
      const c = this.dockCell(i);
      if (inBounds(c.x, c.y) && this.tiles[idx(c.x, c.y)].ground === 'water') return;
      this.hand = returnToStock(this.hand, 'boat', 0, cardSkin(t.garage[0]));
      t.garage = undefined;
      landed = true;
    });
    if (landed) this.renderAllCards();
    return landed;
  }

  private hitBook(px: number, py: number): boolean {
    return Math.abs(px - BOOK.x) <= BOOK.w / 2 + 8 && Math.abs(py - BOOK.y) <= BOOK.h / 2 + 2;
  }

  /** ずかんに見せる、もらった車・動物・野菜（絵のキー）。まちやカードにある物は、どうやって手に入れた物でも入れる */
  private gotKeys(): string[] {
    const got = new Set<string>(this.owned);
    for (const f of ['fire', 'police', 'ambulance', 'bus'] as const) if (this.families[f]) got.add(f);
    if (this.families.zoo) got.add('zootruck');
    if (this.families.farm) got.add('tractor');
    for (const v of this.vehicles) got.add(v.skin ?? v.kind);
    for (const c of this.hand) got.add(c.skin ?? c.kind);
    for (const t of this.tiles) for (const k of [t.animal, t.crop, ...(t.garage ?? [])]) if (k) got.add(k);
    return [...got];
  }

  private openBook(): void {
    if (this.busy()) return;
    this.select(null, false);
    sfx.select();
    const data: BookData = {
      found: this.book,
      got: this.gotKeys(),
      families: Object.keys(this.families) as Family[],
      port: this.tiles.some((t) => t.building === 'pier'),
    };
    this.scene.launch('book', data);
    this.scene.bringToTop('book');
    this.scene.pause();
  }

  // ───────────────────────── 見る場所と、まちを広げる

  /**
   * 3つのカメラを用意する。いちばん下が UI（カード・ボタン）、その上に地図の窓、いちばん上に引っぱっている物。
   * 作った物は、そのときの layerMode のカメラだけに写るようにする（ふだんは地図）。
   */
  private setupCameras(): void {
    const ui = this.cameras.main;
    this.mapCam = this.cameras.add(MAP_X, MAP_Y, VIEW_W, VIEW_H);
    this.topCam = this.cameras.add(0, 0, 1280, 720);
    this.sys.events.on(Phaser.Scenes.Events.ADDED_TO_SCENE, (obj: Phaser.GameObjects.GameObject) => {
      if (this.layerMode === 'map') {
        ui.ignore(obj);
        this.topCam.ignore(obj);
      } else if (this.layerMode === 'ui') {
        this.mapCam.ignore(obj);
        this.topCam.ignore(obj);
      } else {
        ui.ignore(obj);
        this.mapCam.ignore(obj);
      }
    });
  }

  /** fn の中で作った物を、mode のカメラに写す */
  private inLayer<T>(mode: 'map' | 'ui' | 'top', fn: () => T): T {
    const prev = this.layerMode;
    this.layerMode = mode;
    try {
      return fn();
    } finally {
      this.layerMode = prev;
    }
  }

  /** 見る場所を、使える場所の中におさめて、地図のカメラを動かす */
  private applyView(animate: boolean): void {
    const r = regionOf(this.tiles);
    this.view.x = Phaser.Math.Clamp(this.view.x, r.x0, r.x1 + 1 - VIEW_COLS);
    this.view.y = Phaser.Math.Clamp(this.view.y, r.y0, r.y1 + 1 - VIEW_ROWS);
    const sx = MAP_X + this.view.x * TILE;
    const sy = MAP_Y + this.view.y * TILE;
    this.tweens.killTweensOf(this.mapCam);
    if (animate) this.tweens.add({ targets: this.mapCam, scrollX: sx, scrollY: sy, duration: 450, ease: 'Sine.easeInOut' });
    else this.mapCam.setScroll(sx, sy);
    this.updateArrows();
  }

  /** マス (x, y) が見えていなければ、見える所まで動く */
  private showTile(x: number, y: number): void {
    const v = this.view;
    if (x >= v.x && x < v.x + VIEW_COLS && y >= v.y && y < v.y + VIEW_ROWS) return;
    this.view = { x: x - Math.floor(VIEW_COLS / 2), y: y - Math.floor(VIEW_ROWS / 2) };
    this.applyView(true);
  }

  /** 矢印ボタンの役目。まだ先が見えるなら動かす、はしまで来ていて、スタンプがたまっていたら広げる */
  private arrowState(dir: Dir): 'move' | 'grow' | null {
    const r = regionOf(this.tiles);
    const v = this.view;
    const canMove =
      dir === 'left' ? v.x > r.x0 : dir === 'right' ? v.x + VIEW_COLS - 1 < r.x1 : dir === 'up' ? v.y > r.y0 : v.y + VIEW_ROWS - 1 < r.y1;
    if (canMove) return 'move';
    if (grownRegion(r, dir) && this.stamps >= GROW_STAMPS) return 'grow';
    return null;
  }

  /** 矢印ボタンを、いまの役目に合わせて作り直す */
  private updateArrows(): void {
    if (!this.mapCam) return;
    let anyGrow = false;
    for (const dir of DIR_LIST) {
      const state = this.arrowState(dir);
      if (state === 'grow') anyGrow = true;
      const cur = this.arrows.get(dir);
      if (cur?.state === state) continue;
      cur?.view.destroy();
      this.arrows.delete(dir);
      if (!state) continue;
      const view = this.inLayer('top', () => this.makeArrow(dir, state));
      this.arrows.set(dir, { state, view });
    }
    // 眠ったまちでは、動かす・広げるボタンを出さない
    for (const a of this.arrows.values()) a.view.setVisible(!this.sleeping);
    if (anyGrow && !this.growHintSaid && !this.sleeping) {
      this.growHintSaid = true;
      this.time.delayedCall(800, () => say('みどりの ボタンで まちを ひろげられるよ'));
    }
  }

  private makeArrow(dir: Dir, state: 'move' | 'grow'): Phaser.GameObjects.Container {
    const pos = ARROW_POS[dir];
    const angle = { right: 0, down: 90, left: 180, up: 270 }[dir];
    const g = this.add.graphics();
    const grow = state === 'grow';
    g.fillStyle(0x000000, 0.15).fillCircle(2, 4, ARROW_R);
    g.fillStyle(grow ? 0x22c55e : 0xffffff).fillCircle(0, 0, ARROW_R);
    g.lineStyle(4, grow ? 0xffffff : 0x3b82f6).strokeCircle(0, 0, ARROW_R - 2);
    const mark = this.add.graphics();
    if (grow) {
      // ＋ と、広がる向きの小さな三角
      mark.fillStyle(0xffffff).fillRoundedRect(-14, -4, 22, 8, 3).fillRoundedRect(-7, -11, 8, 22, 3);
      mark.fillTriangle(12, -8, 12, 8, 22, 0);
    } else {
      mark.fillStyle(0x3b82f6).fillTriangle(-8, -14, -8, 14, 14, 0);
    }
    mark.angle = angle;
    const c = this.add.container(pos.x, pos.y, [g, mark]).setDepth(1500);
    if (grow) {
      const label = this.add
        .text(0, ARROW_R + 14, 'ひろげる', { fontFamily: 'sans-serif', fontSize: '18px', color: '#166534', fontStyle: 'bold', stroke: '#ffffff', strokeThickness: 5 })
        .setOrigin(0.5);
      // 上下のボタンは画面のはしにあるので、言葉は横に出す
      if (dir === 'up' || dir === 'down') label.setPosition(ARROW_R + 46, 0);
      c.add(label);
      this.tweens.add({ targets: c, scale: 1.1, duration: 500, yoyo: true, repeat: -1 });
    }
    return c;
  }

  private arrowAt(px: number, py: number): Dir | null {
    for (const [dir] of this.arrows) {
      const p = ARROW_POS[dir];
      if (Phaser.Math.Distance.Between(px, py, p.x, p.y) <= ARROW_R + 10) return dir;
    }
    return null;
  }

  private onArrow(dir: Dir): void {
    const a = this.arrows.get(dir);
    if (!a) return;
    if (a.state === 'grow') {
      // 広げる問題をぜんぶ卒業していたら、問題なしで広がる
      if (!growPlan(unlockedTypes(growCount(this.tiles)), this.graduated).length) {
        this.grow(dir);
        return;
      }
      say('まちを ひろげるよ。むずかしい もんだいが 6もん あるよ', true);
      this.time.delayedCall(2200, () => this.openMission(dir));
      return;
    }
    sfx.select();
    const step = { left: [-CHUNK.x, 0], right: [CHUNK.x, 0], up: [0, -CHUNK.y], down: [0, CHUNK.y] }[dir];
    this.view = { x: this.view.x + step[0], y: this.view.y + step[1] };
    this.applyView(true);
    this.save();
  }

  /** 問題をクリアしたら、dir の向きにまちを広げて、そちらを見せる */
  private grow(dir: Dir): void {
    const before = regionOf(this.tiles);
    const typesBefore = unlockedTypes(growCount(this.tiles)).length;
    if (!growMap(this.tiles, dir)) return;
    const newTypes = unlockedTypes(growCount(this.tiles)).length > typesBefore;
    this.stamps = Math.max(0, this.stamps - GROW_STAMPS);
    this.growHintSaid = false;
    this.drawGrowMeter();
    // 広げる前には「もどす」で戻れないようにする
    this.history = [];
    this.undoBtn.setAlpha(0.4);
    this.redrawMap();
    const step = { left: [-CHUNK.x, 0], right: [CHUNK.x, 0], up: [0, -CHUNK.y], down: [0, CHUNK.y] }[dir];
    this.view = { x: this.view.x + step[0], y: this.view.y + step[1] };
    this.applyView(true);
    // 新しくできた場所を、きらきらさせる
    const after = regionOf(this.tiles);
    for (let y = after.y0; y <= after.y1; y++) {
      for (let x = after.x0; x <= after.x1; x++) {
        if (x >= before.x0 && x <= before.x1 && y >= before.y0 && y <= before.y1) continue;
        if (Math.random() < 0.5) this.time.delayedCall(500 + Math.random() * 600, () => this.sparkle(x, y));
      }
    }
    sfx.fanfare();
    this.time.delayedCall(600, () => say(newTypes ? 'まちが ひろがったよ！ あたらしい もんだいも ふえたよ' : 'まちが ひろがったよ！', true));
    this.refreshCards();
    this.save();
  }

  // ───────────────────────── おうちの車のお出かけ

  /** カードや、走っている車をおうちに止める */
  private parkHome(x: number, y: number): void {
    this.tiles[idx(x, y)].homeCar = true;
    this.redrawMap();
    const s = this.parkedSprites.get(`${idx(x, y)}:home`);
    if (s) this.tweens.add({ targets: s, scale: { from: 0.1, to: HOME_SLOT.scale }, duration: 300, ease: 'Back.easeOut' });
    sfx.honk();
    say('おうちに くるまを とめたよ');
    this.refreshCards();
    this.save();
  }

  /** お店・駐車場の空いている場所。なければ -1 */
  /** お店・駐車場・船着場の、車を止める場所（マスのまんなかからのずれ） */
  private lotSlots(i: number): Array<[number, number]> {
    const b = this.tiles[i].building;
    if (b === 'pier') {
      const p = PIER_LAYOUT[SIDE_KEY[pierSide(this.tiles, i)]].lot;
      const cx = p.x + p.w / 2 - TILE / 2;
      const cy = p.y + p.h / 2 - TILE / 2;
      return p.w > p.h
        ? [
            [cx - p.w / 4, cy + 4],
            [cx + p.w / 4, cy + 4],
          ]
        : [
            [cx, cy - p.h / 4 + 6],
            [cx, cy + p.h / 4 + 6],
          ];
    }
    // 重ねて ガソリンスタンドなどになった駐車場は、建物の手前に2台
    if (b === 'parking' && this.tiles[i].look) return LOT_SLOTS.shop;
    return isLot(b) ? LOT_SLOTS[b] : [];
  }

  private freeSlot(i: number): number {
    const b = this.tiles[i].building;
    if (!isLot(b)) return -1;
    const used = this.lotUse.get(i) ?? new Set<number>();
    return this.lotSlots(i).findIndex((_, k) => !used.has(k));
  }

  /** ときどき、どこかの おうちの車が出かける（同時に3台まで） */
  private tickTrips(dt: number): void {
    if (this.evening) return; // 夕方は、もう出かけない
    this.tripTimer -= dt;
    if (this.tripTimer > 0) return;
    this.tripTimer = 8 + Math.random() * 10;
    if (this.tripCount >= 3) return;
    const homes = this.tiles
      .map((_, i) => i)
      .filter((i) => this.tiles[i].building === 'house' && this.tiles[i].homeCar && !this.away.has(i) && !this.incidents.has(i));
    for (const h of Phaser.Utils.Array.Shuffle(homes)) if (this.startTrip(h)) return;
  }

  /** おうち home の車が、道でつながったお店・駐車場・駅・バス停のどれかへ出かける。行ける所がなければ false */
  private startTrip(home: number): boolean {
    const hx = home % COLS;
    const hy = Math.floor(home / COLS);
    const dests = this.tiles
      .map((_, i) => i)
      .filter((i) => {
        const b = this.tiles[i].building;
        if (isLot(b)) return this.freeSlot(i) >= 0;
        return this.isStop(i) || VISIT_PLACES.includes(b);
      });
    // 駐車場は、人が降りて歩くのが見えるので、少し行きやすくする
    const score = new Map(dests.map((i) => [i, Math.random() + (this.tiles[i].building === 'parking' ? 0.35 : 0)]));
    dests.sort((a, b) => score.get(b)! - score.get(a)!);
    for (const d of dests) {
      const route = this.roadRoute(hx, hy, d % COLS, Math.floor(d / COLS));
      if (!route || !route.length) continue;
      this.away.add(home);
      this.tripCount += 1;
      this.redrawMap();
      const c = center(hx, hy);
      const car = this.add
        .image(c.x + HOME_SLOT.dx, c.y + HOME_SLOT.dy + 8, this.texOf('car', true))
        .setOrigin(0.5, 0.85)
        .setScale(PARKED_SCALE)
        .setDepth(10 + c.y + 31);
      this.tripCars.add(car);
      sfx.honk();
      this.tweens.add({ targets: car, scale: 1, duration: 300 });
      const last = route[route.length - 1];
      this.time.delayedCall(300, () => this.driveAlong(car, route, () => this.arrive(home, d, car, last)));
      return true;
    }
    return false;
  }

  /** ガソリンスタンドなどに来た車に、することを見せる（車は止まってから7秒以上いる） */
  private serveCar(look: string, dc: { x: number; y: number }, car: Phaser.GameObjects.Image): void {
    const kind = buildingOf(look)?.key;
    const words: Record<string, string> = {
      'm-multistory': 'りったい ちゅうしゃじょうに とめるよ',
      'm-gas': 'ガソリンを いれるよ',
      'm-carwash': 'くるまを あらうよ',
      'm-charge': 'でんきを じゅうでんするよ',
      'm-garage': 'くるまを みてもらうよ',
    };
    if (!kind || !car.active) return;
    if (this.time.now - this.shopSaidAt > 15000) {
      this.shopSaidAt = this.time.now;
      say(words[kind]);
    }
    const { x, y, scale } = car;
    const depth = car.depth + 1;
    const cy = y - 14;
    if (kind === 'm-multistory') {
      // 入口から中へ入り、帰るときに出てくる
      this.tweens.add({ targets: car, x: dc.x, y: dc.y + 14, scale: scale * 0.4, alpha: 0, delay: 300, duration: 600 });
      this.time.delayedCall(5400, () => {
        if (car.active) this.tweens.add({ targets: car, x, y, scale, alpha: 1, duration: 600 });
      });
      return;
    }
    /** n 回、間をあけて make を呼ぶ */
    const each = (n: number, gap: number, make: (k: number) => void) => {
      for (let k = 0; k < n; k++) this.time.delayedCall(k * gap, () => car.active && make(k));
    };
    const gone = (o: Phaser.GameObjects.GameObject) => () => o.destroy();
    if (kind === 'm-gas') {
      // 給油機から、しずくが車へ入っていく
      each(9, 330, () => {
        const o = this.add.circle(x + (x < dc.x ? 10 : -10), dc.y + 8, 5, 0xf59e0b).setStrokeStyle(2, 0xffffff).setDepth(depth);
        this.tweens.add({ targets: o, x, y: cy, scale: 0.4, duration: 380, ease: 'Cubic.easeIn', onComplete: gone(o) });
      });
    } else if (kind === 'm-carwash') {
      // あわだらけになって、最後に ぴかぴか
      each(26, 110, () => {
        const o = this.add.circle(x + Phaser.Math.Between(-20, 20), cy + Phaser.Math.Between(-9, 11), Phaser.Math.Between(4, 8), 0xffffff, 0.95).setStrokeStyle(1.5, 0x67e8f9).setDepth(depth).setScale(0.2);
        this.tweens.add({ targets: o, scale: 1, duration: 250 });
        this.tweens.add({ targets: o, y: o.y - 14, alpha: 0, delay: 800, duration: 500, onComplete: gone(o) });
      });
    } else if (kind === 'm-charge') {
      // 車が みどりに光って、いなずまが うかぶ
      each(5, 620, () => {
        const ring = this.add.circle(x, cy, 14).setStrokeStyle(4, 0x22c55e).setDepth(depth);
        this.tweens.add({ targets: ring, scale: 1.9, alpha: 0, duration: 600, onComplete: gone(ring) });
        const b = this.add.graphics({ x, y: cy - 16 }).setDepth(depth + 0.1);
        b.fillStyle(0xfacc15).fillPoints([[3, -14], [-9, 2], [-1, 2], [-3, 14], [9, -3], [1, -3]].map(([a, c]) => new Phaser.Math.Vector2(a, c)), true);
        this.tweens.add({ targets: b, y: cy - 34, alpha: 0, duration: 600, onComplete: gone(b) });
      });
    } else {
      // 車が ゆれて、火花がちる
      this.tweens.add({ targets: car, angle: { from: -5, to: 5 }, duration: 110, yoyo: true, repeat: 11, onComplete: () => car.setAngle(0) });
      each(8, 330, (k) => {
        for (let q = 0; q < 4; q++) {
          const o = this.add.circle(x + (k % 2 ? 16 : -16), cy + 6, 3, q % 2 ? 0xfacc15 : 0xfb923c).setDepth(depth);
          this.tweens.add({ targets: o, x: o.x + Phaser.Math.Between(-18, 18), y: o.y - Phaser.Math.Between(8, 26), alpha: 0, duration: 380, onComplete: gone(o) });
        }
      });
    }
    // おわると、車が ぴょんと はねて きらきら
    this.time.delayedCall(3900, () => {
      if (!car.active) return;
      this.tweens.add({ targets: car, y: y - 12, duration: 160, yoyo: true });
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const o = this.add.image(x, cy, 'star').setScale(0.08).setDepth(depth);
        this.tweens.add({ targets: o, x: x + Math.cos(a) * 30, y: cy + Math.sin(a) * 24, scale: 0.2, alpha: 0, duration: 650, onComplete: gone(o) });
      }
    });
  }

  /** 行き先に着いた。お店・駐車場では止まって待ち、駅・バス停では人を降ろすか乗せる */
  private arrive(home: number, dest: number, car: Phaser.GameObjects.Image, last: { x: number; y: number }): void {
    const t = this.tiles[dest];
    const dc = center(dest % COLS, Math.floor(dest / COLS));
    if (isLot(t.building)) {
      const slot = this.freeSlot(dest);
      if (slot < 0) return this.goHome(home, car, last, null);
      const used = this.lotUse.get(dest) ?? new Set<number>();
      used.add(slot);
      this.lotUse.set(dest, used);
      const [dx, dy] = this.lotSlots(dest)[slot];
      if (Math.abs(dc.x + dx - car.x) > 1) car.setFlipX(dc.x + dx < car.x);
      this.tweens.add({
        targets: car,
        x: dc.x + dx,
        y: dc.y + dy + 8,
        scale: PARKED_SCALE,
        duration: 400,
        onComplete: () => car.setDepth(10 + dc.y + 31 + dy * 0.01),
      });
      if (t.building === 'pier') this.time.delayedCall(450, () => this.dropToPier(dest, car));
      if (t.building === 'parking' && t.look) this.time.delayedCall(450, () => this.serveCar(t.look!, dc, car));
      if (t.building === 'shop' || t.building === 'restaurant') {
        this.time.delayedCall(450, () => this.sparkle(dest % COLS, Math.floor(dest / COLS)));
        if (this.time.now - this.shopSaidAt > 15000) {
          this.shopSaidAt = this.time.now;
          const words = t.look ? `${lookName(t.look)}に ついたよ` : t.building === 'shop' ? 'おみせで おかいもの' : 'レストランで ごはん';
          this.time.delayedCall(500, () => say(words));
        }
      }
      const leave = () => {
        if (!car.active) return;
        this.lotUse.get(dest)?.delete(slot);
        const lc = center(last.x, last.y);
        if (Math.abs(lc.x - car.x) > 1) car.setFlipX(lc.x < car.x);
        this.tweens.add({
          targets: car,
          x: lc.x,
          y: lc.y + 22,
          scale: 1,
          duration: 400,
          onUpdate: () => car.setDepth(1000 + car.y),
          onComplete: () => this.goHome(home, car, last, null),
        });
      };
      // ふつうの駐車場と りったい駐車場では、人が降りて近くのお店や駅へ歩き、もどるまで車は待つ
      const walks = t.building === 'parking' && (!t.look || buildingOf(t.look)?.key === 'm-multistory');
      this.time.delayedCall(500, () => {
        const spot = { x: dc.x + dx, y: dc.y + dy + 14 };
        const out = walks && this.walkers.fromCar(dest, spot, () => this.time.delayedCall(500, leave));
        if (out) sfx.pop();
        // だれも降りなければ、しばらく止めてから帰る
        else this.time.delayedCall(6500 + Math.random() * 5000, leave);
      });
      return;
    }
    if (VISIT_PLACES.includes(t.building)) {
      // 人が降りて中に入り、しばらくすると出てきて、乗って帰る
      const color = Phaser.Utils.Array.GetRandom(RIDER_COLORS);
      const key = `rider-${color.toString(16)}`;
      const walk = (from: { x: number; y: number }, to: { x: number; y: number }, inside: boolean, done?: () => void) => {
        const p = this.add.image(from.x, from.y, key).setOrigin(0.5, 1).setScale(inside ? 0.45 : 0.2).setDepth(1990);
        this.tweens.add({
          targets: p,
          x: to.x,
          y: to.y,
          scale: inside ? 0.2 : 0.45,
          alpha: inside ? 1 : 0.2,
          duration: 600,
          onComplete: () => {
            p.destroy();
            done?.();
          },
        });
      };
      sfx.pop();
      walk({ x: car.x, y: car.y - 10 }, { x: dc.x, y: dc.y + 30 }, false);
      const words = t.building ? VISIT_WORDS[t.building] : undefined;
      if (words && this.time.now - this.shopSaidAt > 15000) {
        this.shopSaidAt = this.time.now;
        this.time.delayedCall(300, () => say(words));
      }
      this.time.delayedCall(5000 + Math.random() * 3000, () => {
        walk({ x: dc.x, y: dc.y + 30 }, { x: car.x, y: car.y - 10 }, true, () => {
          sfx.pop();
          this.goHome(home, car, last, null);
        });
      });
      return;
    }
    if (!this.isStop(dest)) return this.goHome(home, car, last, null);

    // 駅・バス停：待っている人がいれば半分くらいは迎えに来た人を乗せる。そうでなければ1人降ろす
    sfx.pop();
    const list = this.waiting.get(dest) ?? [];
    this.waiting.set(dest, list);
    let passenger: number | null = null;
    const pick = list.findIndex((r) => !r.walker);
    if (pick >= 0 && Math.random() < 0.5) {
      const w = list.splice(pick, 1)[0];
      passenger = w.color;
      this.placeWaiting();
      this.tweens.add({
        targets: w.img,
        x: car.x,
        y: car.y - 10,
        scale: 0.15,
        duration: 450,
        ease: 'Cubic.easeIn',
        onComplete: () => w.img.destroy(),
      });
    } else {
      const color = Phaser.Utils.Array.GetRandom(RIDER_COLORS);
      const img = this.add.image(car.x, car.y - 10, `rider-${color.toString(16)}`).setOrigin(0.5, 1).setScale(0.15).setDepth(1990);
      const spot = this.waitSpots(dest)[Math.min(list.length, 2)];
      this.tweens.add({
        targets: img,
        x: spot.x,
        y: spot.y,
        scale: 0.5,
        duration: 450,
        ease: 'Back.easeOut',
        onComplete: () => {
          // 並べるなら列に入る。いっぱいなら、手をふって帰っていく
          const now = this.waiting.get(dest);
          if (this.isStop(dest) && now && now.length < 3 && !this.evening && !this.sleeping) {
            now.push({ color, img });
            this.placeWaiting();
          } else {
            this.tweens.add({ targets: img, alpha: 0, y: img.y - 20, duration: 400, onComplete: () => img.destroy() });
          }
        },
      });
    }
    this.time.delayedCall(1300, () => this.goHome(home, car, last, passenger));
  }

  /** 船着場に止めた車から人が降りて、桟橋に並んで船を待つ（いっぱいなら、そのまま見て帰る） */
  private dropToPier(i: number, car: Phaser.GameObjects.Image): void {
    const list = this.waiting.get(i) ?? [];
    if (this.tiles[i].building !== 'pier' || list.length >= 3 || this.evening || this.sleeping) return;
    this.waiting.set(i, list);
    const color = Phaser.Utils.Array.GetRandom(RIDER_COLORS);
    const img = this.add.image(car.x, car.y - 6, `rider-${color.toString(16)}`).setOrigin(0.5, 1).setScale(0.15).setDepth(1990);
    const spot = this.waitSpots(i)[list.length];
    list.push({ color, img });
    this.tweens.add({
      targets: img,
      x: spot.x,
      y: spot.y,
      scale: 0.5,
      duration: 500,
      ease: 'Back.easeOut',
      onComplete: () => this.placeWaiting(),
    });
    sfx.pop();
  }

  /** おうちに帰って止まる。迎えに行った人は おうちに入る */
  private goHome(home: number, car: Phaser.GameObjects.Image, from: { x: number; y: number }, passenger: number | null): void {
    if (!car.active) return; // 夜になって、もう片づけた車
    const hx = home % COLS;
    const hy = Math.floor(home / COLS);
    const route = this.roadRoute(from.x, from.y, hx, hy) ?? this.routeTo(from.x, from.y, hx, hy);
    const finish = () => {
      if (!this.tripCars.delete(car)) return;
      car.destroy();
      this.tripCount -= 1;
      this.away.delete(home);
      this.redrawMap();
    };
    this.driveAlong(car, route, () => {
      const h = this.tiles[home];
      if (h.building !== 'house' || !h.homeCar || !this.away.has(home)) {
        // おうちが動いたり なくなったりしていたら、そのまま消える
        this.tweens.add({ targets: car, alpha: 0, scale: 0.3, duration: 300, onComplete: finish });
        return;
      }
      const c = center(hx, hy);
      if (Math.abs(c.x + HOME_SLOT.dx - car.x) > 1) car.setFlipX(c.x + HOME_SLOT.dx < car.x);
      this.tweens.add({
        targets: car,
        x: c.x + HOME_SLOT.dx,
        y: c.y + HOME_SLOT.dy + 8,
        scale: PARKED_SCALE,
        duration: 400,
        onComplete: () => {
          if (passenger !== null) {
            const p = this.add.image(car.x, car.y - 6, `rider-${passenger.toString(16)}`).setOrigin(0.5, 1).setScale(0.2).setDepth(1990);
            this.tweens.add({ targets: p, x: c.x, y: c.y + 30, scale: 0.45, duration: 400, ease: 'Back.easeOut' });
            this.tweens.add({ targets: p, alpha: 0, duration: 300, delay: 700, onComplete: () => p.destroy() });
            this.time.delayedCall(500, () => this.sparkle(hx, hy));
            sfx.pop();
          }
          finish();
        },
      });
    });
  }

  // ───────────────────────── 踏切

  /** 地図に合わせて遮断機を置き直す。しまり具合は引きつぐ */
  private rebuildGates(): void {
    const old = new Map([...this.gates].map(([i, g]) => [i, g.down]));
    for (const g of this.gates.values()) g.view.destroy();
    this.gates.clear();
    this.tiles.forEach((t, i) => {
      if (!t.gate) return;
      // 道や線路が動いて交わらなくなったら、踏切もなくなる
      if (!t.road || !t.rail) {
        t.gate = false;
        return;
      }
      const c = center(i % COLS, Math.floor(i / COLS));
      // 横の道なら、そのまま。たての道なら90度まわす
      const view = this.add.container(c.x, c.y).setDepth(10 + c.y + 20);
      view.angle = t.road & bit(0) ? 0 : 90;
      const bars: Phaser.GameObjects.Image[] = [];
      const lights: Phaser.GameObjects.Arc[] = [];
      // 線路の両側に1本ずつ。道の外の柱から、道をふさぐように棒が下りる
      for (const [px, py, base] of [[-38, 34, 0], [38, -34, 180]] as const) {
        const bar = this.add.image(px, py, 'gate-bar').setOrigin(0.5, 1);
        bar.setData('base', base);
        const post = this.add.image(px, py, 'gate-post');
        const light = this.add.circle(px, py, 5, 0x7f1d1d);
        view.add([bar, post, light]);
        bars.push(bar);
        lights.push(light);
      }
      const g = { view, bars, lights, down: old.get(i) ?? 0 };
      this.gates.set(i, g);
      this.poseGate(g);
    });
  }

  private poseGate(g: { bars: Phaser.GameObjects.Image[]; down: number }): void {
    // あいているときは道のふちにそって寝かせ、しまると道をふさぐ
    for (const bar of g.bars) bar.angle = (bar.getData('base') as number) - 90 * (1 - g.down);
  }

  /** 電車が踏切から2マス以内にいる間は、遮断機をしめて、ランプを点滅させ、カンカン鳴らす */
  private updateGates(dt: number): void {
    if (!this.gates.size) return;
    const trains = this.vehicles.filter((v) => v.kind === 'train');
    let ringing = false;
    for (const [i, g] of this.gates) {
      const gx = i % COLS;
      const gy = Math.floor(i / COLS);
      // 2マス手前から閉め始めて、車が渡り切れるだけの余裕をとる
      const near = trains.some((v) => Math.abs(v.x - gx) + Math.abs(v.y - gy) <= 2);
      const target = near ? 1 : 0;
      g.down += Math.sign(target - g.down) * Math.min(Math.abs(target - g.down), dt * 2.5);
      this.poseGate(g);
      const blink = near && Math.floor(this.time.now / 350) % 2 === 0;
      g.lights.forEach((l, k) => l.setFillStyle(near && (k === 0) === blink ? 0xef4444 : 0x7f1d1d));
      if (near) ringing = true;
    }
    this.dingTimer -= dt;
    if (ringing && this.dingTimer <= 0) {
      sfx.ding();
      this.dingTimer = 0.45;
    }
  }

  // ───────────────────────── 事件（火事・どろぼう・けが）と出動

  /** おうちがあれば、ときどき1けん事件が起きる。ミッション中や動かしている最中は進めない */
  private tickIncident(dt: number): void {
    if (this.incidents.size || this.dispatching || this.moving || this.scene.isActive('mission')) return;
    if (this.evening || this.sleeping || this.picker || this.stampCard) return;
    if (!this.tiles.some((t) => t.building === 'house')) return;
    const types = this.incidentTypes();
    if (!types.length) return;
    this.incidentTimer -= dt;
    if (this.incidentTimer > 0) return;
    this.incidentTimer = nextIncident();
    this.startIncident(this.nextIncidentType(types));
  }

  /** 事件が起きる種類。なかまを手に入れた次の日から起きる（消防車をもらった日は、まだ火事にならない） */
  private incidentTypes(): Incident[] {
    return RESPONDER_ORDER.filter((r) => {
      const since = this.families[r];
      return !!since && since !== this.dayDate;
    });
  }

  /**
   * 次の事件の種類。3種類を1回ずつ混ぜた袋から順に出すので、どれかばかりにならない。
   * 袋のつなぎめでも同じ種類が2回続かないようにし、いちばん最初は火事にする。
   */
  private nextIncidentType(types: Incident[]): Incident {
    this.incidentBag = this.incidentBag.filter((r) => types.includes(r));
    if (!this.incidentBag.length) {
      let bag: Incident[];
      do {
        bag = Phaser.Utils.Array.Shuffle([...types]);
      } while (bag.length > 1 && bag[0] === this.lastIncident);
      if (!this.lastIncident && types.includes('fire')) bag = ['fire', ...bag.filter((r) => r !== 'fire')];
      this.incidentBag = bag;
    }
    const next = this.incidentBag.shift()!;
    this.lastIncident = next;
    return next;
  }

  private startIncident(type: Incident): void {
    const houses = this.tiles.map((t, i) => (t.building === 'house' ? i : -1)).filter((i) => i >= 0);
    if (!houses.length) return;
    const i = houses[Math.floor(Math.random() * houses.length)];
    this.showTile(i % COLS, Math.floor(i / COLS));
    const c = center(i % COLS, Math.floor(i / COLS));
    const marker = this.add.container(c.x, c.y).setDepth(10 + c.y + 31);
    if (type === 'fire') {
      for (const [dx, dy, s] of [[-22, -18, 0.7], [20, -22, 0.8], [0, -38, 1]] as const) {
        const f = this.add.image(dx, dy, 'flame').setScale(s * 0.2).setOrigin(0.5, 0.9);
        marker.add(f);
        this.tweens.add({ targets: f, scale: s, duration: 400, ease: 'Back.easeOut' });
        this.tweens.add({ targets: f, scaleY: s * 1.15, scaleX: s * 0.9, duration: 260 + Math.random() * 120, yoyo: true, repeat: -1, delay: 400 });
      }
    } else {
      // どろぼう（きょろきょろ）か、けがをした人（ゆらゆら）が、おうちの横に出る。上に「！」
      const who = this.add.image(30, 8, type === 'police' ? 'thief' : 'patient').setScale(0.2).setOrigin(0.5, 1);
      const bang = this.add.container(30, -62);
      bang.add([this.add.circle(0, 0, 15, 0xfacc15).setStrokeStyle(3, 0xffffff), this.add.rectangle(0, -3, 5, 14, 0x111827), this.add.circle(0, 8, 3, 0x111827)]);
      marker.add([who, bang]);
      this.tweens.add({ targets: who, scale: 0.9, duration: 400, ease: 'Back.easeOut' });
      if (type === 'police') this.tweens.add({ targets: who, x: 38, duration: 500, yoyo: true, repeat: -1, delay: 400, ease: 'Sine.easeInOut' });
      else this.tweens.add({ targets: who, angle: 6, duration: 700, yoyo: true, repeat: -1, delay: 400, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: bang, scale: 1.2, duration: 300, yoyo: true, repeat: -1 });
      marker.setData('who', who);
    }
    sfx.alarm();
    this.incidents.set(i, { type, marker });
    say(`${INCIDENT[type].start}${this.advice(type)}`, true);
  }

  /** いま起きている、その種類の事件のマス。なければ null */
  private incidentOf(type: Responder): number | null {
    for (const [i, inc] of this.incidents) if (inc.type === type) return i;
    return null;
  }

  /** その種類の事件をすべて「片づけた」ことにして取り出す（目印は呼んだ側で消す） */
  private takeIncidents(type: Responder): Array<[number, Phaser.GameObjects.Container]> {
    const out: Array<[number, Phaser.GameObjects.Container]> = [];
    for (const [i, inc] of [...this.incidents]) {
      if (inc.type !== type) continue;
      out.push([i, inc.marker]);
      this.incidents.delete(i);
    }
    return out;
  }

  /** その乗り物が入っている建物があるか */
  private anyInGarage(r: Responder): boolean {
    return this.tiles.some((t) => t.building === STATION_OF[r] && inGarage(t, r));
  }

  /** 事件を片づけるのに足りないカード（ごほうびに必ず並べる） */
  private missingForIncident(): CardKind | null {
    const inc = [...this.incidents.values()][0];
    if (!inc) return null;
    const r = inc.type;
    const has = (kind: CardKind) => this.hand.some((c) => c.kind === kind);
    if (!hasStation(this.tiles, r)) return has(STATION_OF[r]) ? null : STATION_OF[r];
    if (r === 'ambulance' && !hasHospital(this.tiles)) return has('hospital') ? null : 'hospital';
    const ready = this.anyInGarage(r) || this.vehicles.some((v) => v.kind === r) || has(r);
    if (!ready) return r;
    if (this.anyInGarage(r) && this.routeGap(r) && !has('road') && !has('roadCurve')) return 'road';
    return null;
  }

  /** 事件を片づけるために、いま何をすればよいか */
  private advice(r: Responder): string {
    const station = nameOf(STATION_OF[r]);
    if (!hasStation(this.tiles, r)) return `${station}を おいてね`;
    if (r === 'ambulance' && !hasHospital(this.tiles)) return 'びょういんを おいてね';
    if (this.anyInGarage(r)) {
      const gap = this.routeGap(r);
      if (gap === 'house') return `${station}と おうちを どうろで つないでね`;
      if (gap === 'hospital') return 'おうちと びょういんを どうろで つないでね';
      return `${station}を さわってね`;
    }
    return `${nameOf(r)}を ${station}に いれてね`;
  }

  /** 入ったときのことば。その種類の事件が起きていれば、次にすることも言う */
  private parkedWords(r: Responder, skin: string = r): string {
    const words = `${skinName(skin)}が ${nameOf(STATION_OF[r])}に はいったよ`;
    return this.incidentOf(r) !== null ? `${words}。${this.advice(r)}` : words;
  }

  /** 乗り物を地図から取り除く */
  private removeVehicle(v: Vehicle): void {
    v.sprite.destroy();
    this.vehicles = this.vehicles.filter((w) => w !== v);
  }

  private addToGarage(x: number, y: number, skin: string): void {
    const t = this.tiles[idx(x, y)];
    if ((t.garage?.length ?? 0) < GARAGE_MAX) t.garage = [...(t.garage ?? []), skin];
    else this.hand = returnToStock(this.hand, kindOfSkin(skin), 0, cardSkin(skin));
  }

  /** 車庫から1台出す */
  private removeFromGarage(x: number, y: number, skin: string): void {
    const t = this.tiles[idx(x, y)];
    const list = [...(t.garage ?? [])];
    const k = list.lastIndexOf(skin);
    if (k >= 0) list.splice(k, 1);
    t.garage = list;
  }

  /** 乗り物を、建物 (x, y) の中に入れる */
  private park(x: number, y: number, skin: string): void {
    const r = responderOfSkin(skin)!;
    this.addToGarage(x, y, skin);
    this.redrawMap();
    const s = this.parkedSprites.get(`${idx(x, y)}:${r}`);
    if (s) this.tweens.add({ targets: s, scale: { from: 0.1, to: GARAGE_SLOT[r].scale }, duration: 300, ease: 'Back.easeOut' });
    sirenOf(r)();
    say(this.parkedWords(r, skin));
    this.refreshCards();
    this.save();
  }

  /** 走ってきた乗り物が、となりの建物 (sx, sy) に入っていく */
  private driveIntoStation(v: Vehicle, sx: number, sy: number): void {
    const r = v.kind as Responder;
    const skin = v.skin ?? v.kind;
    this.vehicles = this.vehicles.filter((w) => w !== v);
    const c = center(sx, sy);
    const slot = GARAGE_SLOT[r];
    if (Math.abs(c.x - v.sprite.x) > 1) v.sprite.setFlipX(c.x < v.sprite.x);
    this.addToGarage(sx, sy, skin); // 先に入ったことにして、同じ種類の車が重ならないようにする
    this.tweens.add({
      targets: v.sprite,
      x: c.x + slot.dx,
      y: c.y + slot.dy + 4,
      scale: slot.scale,
      duration: 600,
      onComplete: () => {
        v.sprite.destroy();
        this.redrawMap();
        sirenOf(r)();
        say(this.parkedWords(r, skin));
        this.save();
      },
    });
  }

  /** 消防署・警察署をさわったとき。事件なら出動、そうでなければ中の乗り物がとなりの道へ遊びに出る */
  private onStationTap(x: number, y: number, rs: Responder[]): void {
    const t = this.tiles[idx(x, y)];
    if (this.dispatching) return;
    const inc = [...this.incidents.values()].find((v) => rs.includes(v.type));
    if (inc) {
      const r = inc.type;
      const target = this.incidentOf(r)!;
      if (inGarage(t, r) && (r !== 'ambulance' || hasHospital(this.tiles))) {
        const plan = this.planRoute(r, x, y, target % COLS, Math.floor(target / COLS));
        if ('gap' in plan) this.showGap(r, x, y, target % COLS, Math.floor(target / COLS), plan.gap);
        else this.dispatch(x, y, r);
      } else {
        sfx.soft();
        say(this.advice(r));
      }
      return;
    }
    const inside = (t.garage ?? []).filter((g) => {
      const r = responderOfSkin(g);
      return !!r && rs.includes(r);
    });
    if (!inside.length) {
      sfx.pop();
      say(nameOf(t.building!));
      return;
    }
    const road = this.roadBeside(x, y);
    if (!road || this.vehicles.length >= MAX_VEHICLES) {
      sirenOf(responderOfSkin(inside[0])!)();
      say(road ? 'のりものが いっぱいだよ' : `${nameOf(t.building!)}の となりに どうろを つくってね`);
      return;
    }
    // 1台なら、すぐ出かける。何台もいたら、どの車で出かけるか選ぶ
    if (inside.length === 1) this.sendOut(x, y, inside[0]);
    else this.openPicker(x, y, inside);
  }

  /** 建物 (x, y) のとなりの道のマス */
  private roadBeside(x: number, y: number): { x: number; y: number } | undefined {
    return DIRS.map(([dx, dy]) => ({ x: x + dx, y: y + dy })).find((p) => inBounds(p.x, p.y) && this.tiles[idx(p.x, p.y)].road !== 0);
  }

  /** 車庫の車 skin が、となりの道へ遊びに出る */
  private sendOut(x: number, y: number, skin: string): void {
    const road = this.roadBeside(x, y);
    if (!road) return;
    const kind = kindOfSkin(skin);
    this.pushHistory();
    this.removeFromGarage(x, y, skin);
    this.redrawMap();
    this.spawnVehicle(kind, road.x, road.y, true, false, cardSkin(skin));
    const out = this.vehicles[this.vehicles.length - 1];
    out.noPark = 12;
    // まちを しばらく走ったら、自分で建物へ帰ってくる
    out.home = idx(x, y);
    // 動物園のトラックは、寄る所があれば、集め終わるまで帰らない
    const visits = this.feeding.goals(new Set()).some((i) => this.roadRoute(x, y, i % COLS, Math.floor(i / COLS)));
    out.homeAfter = kind === 'zootruck' && visits ? TRUCK_TIME : HOME_AFTER;
    if (isResponder(kind)) sirenOf(kind)();
    const bye = `${skinName(skin)} いってらっしゃい`;
    // 木の実をとれる木が道のとなりにないときは、どうすればよいか教える
    const trees = this.tiles.some((t, i) => t.building === 'tree' && this.roadRoute(x, y, i % COLS, Math.floor(i / COLS)));
    say(kind === 'zootruck' && !trees ? `${bye}。どうろの となりに きを うえると、きのみが とれるよ` : bye);
    this.refreshCards();
    this.save();
  }

  /** 消防署などに入っている車を、ずかんのように並べて見せる。さわった車が街へ出かける */
  private openPicker(x: number, y: number, skins: string[]): void {
    this.select(null, false);
    const objs: Phaser.GameObjects.GameObject[] = [];
    const hits: Array<{ x: number; y: number; w: number; h: number; skin: string }> = [];
    this.inLayer('top', () => {
      const cols = Math.min(5, skins.length);
      const rows = Math.ceil(skins.length / cols);
      const w = 200;
      const h = 170;
      const pw = cols * (w + 16) + 48;
      const ph = rows * (h + 16) + 120;
      objs.push(this.add.rectangle(640, 360, 1280, 720, 0x0f172a, 0.45).setDepth(6000));
      const g = this.add.graphics().setDepth(6001);
      g.fillStyle(0xf0f9ff).fillRoundedRect(640 - pw / 2, 360 - ph / 2, pw, ph, 28);
      g.lineStyle(6, 0xef4444).strokeRoundedRect(640 - pw / 2, 360 - ph / 2, pw, ph, 28);
      objs.push(g);
      const title = this.add
        .text(640, 360 - ph / 2 + 44, `${nameOf(this.tiles[idx(x, y)].building!)}の くるま`, {
          fontFamily: 'sans-serif',
          fontSize: '30px',
          color: '#0f172a',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(6002);
      objs.push(title);
      skins.forEach((skin, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const inRow = Math.min(cols, skins.length - row * cols);
        const cx = 640 + (col - (inRow - 1) / 2) * (w + 16);
        const cy = 360 - ph / 2 + 90 + h / 2 + row * (h + 16);
        const card = this.add.graphics().setDepth(6002);
        card.fillStyle(0xffffff).fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 18);
        card.lineStyle(4, 0xfca5a5).strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 18);
        const img = this.add.image(cx, cy - 18, skin).setDepth(6003);
        img.setScale(Math.min((w - 30) / img.width, 100 / img.height, 1.6));
        const name = this.add
          .text(cx, cy + h / 2 - 24, skinName(skin), { fontFamily: 'sans-serif', fontSize: '18px', color: '#0f172a', fontStyle: 'bold' })
          .setOrigin(0.5)
          .setDepth(6003);
        if (name.width > w - 14) name.setScale((w - 14) / name.width);
        objs.push(card, img, name);
        this.tweens.add({ targets: img, scale: { from: img.scale * 0.3, to: img.scale }, duration: 300, delay: i * 50, ease: 'Back.easeOut' });
        hits.push({ x: cx, y: cy, w, h, skin });
      });
    });
    this.picker = { objs, hits, sx: x, sy: y };
    sfx.select();
    say('どの くるまで おでかけ する？');
  }

  private closePicker(): void {
    for (const o of this.picker?.objs ?? []) o.destroy();
    this.picker = null;
  }

  private onPickerDown(p: Phaser.Input.Pointer): void {
    const pk = this.picker!;
    const hit = pk.hits.find((h) => Math.abs(p.x - h.x) <= h.w / 2 && Math.abs(p.y - h.y) <= h.h / 2);
    this.closePicker();
    if (hit) this.sendOut(pk.sx, pk.sy, hit.skin);
    else sfx.soft();
  }

  /** 人がわたろうとしている所に、車が来ているか */
  private carNear(c: Crossing): boolean {
    for (const v of this.vehicles) {
      if (layerOf(v.kind) !== 'road' || v.kind === 'boat' || !!v.up !== c.up) continue;
      if (gap(this.pathPoint(v), c) < CAR_STOP + 22) return true;
    }
    for (const [car, s] of this.driving) {
      if (!car.active) this.driving.delete(car);
      else if (gapToLine(c, s) < CAR_STOP) return true;
    }
    return false;
  }

  /** car をマスからマスへ順に走らせ、着いたら done */
  private driveAlong(car: Phaser.GameObjects.Image, path: Array<{ x: number; y: number }>, done: () => void): void {
    this.driving.delete(car);
    if (!car.active) return; // 夜になって、もう片づけた車
    if (!path.length) {
      car.setDepth(1000 + car.y);
      return done();
    }
    const [next, ...rest] = path;
    const to = center(next.x, next.y);
    // 進む先で人がわたっていたら、わたり終わるまで待つ
    const road = { ax: car.x, ay: car.y - 22, bx: to.x, by: to.y };
    if (this.walkers.crossings().some((c) => gapToLine(c, road) < CAR_STOP)) {
      this.driving.set(car, { ...road, bx: road.ax, by: road.ay });
      this.time.delayedCall(120, () => (car.active ? this.driveAlong(car, path, done) : this.driving.delete(car)));
      return;
    }
    this.driving.set(car, road);
    const onBridge = this.tiles[idx(next.x, next.y)].deck?.layer === 'road' ? OVER_DEPTH + 60 : 0;
    if (Math.abs(to.x - car.x) > 1) car.setFlipX(to.x < car.x);
    this.tweens.add({
      targets: car,
      x: to.x,
      y: to.y + 22,
      duration: 330,
      onUpdate: () => car.setDepth(10 + car.y + onBridge),
      onComplete: () => this.driveAlong(car, rest, done),
    });
  }

  /** car が (fx, fy) から建物 (sx, sy) に帰って中に入る */
  private returnHome(car: Phaser.GameObjects.Image, fx: number, fy: number, sx: number, sy: number, r: Responder, skin: string): void {
    const back = this.roadRoute(fx, fy, sx, sy) ?? this.routeTo(fx, fy, sx, sy);
    const path = fx === sx && fy === sy ? [] : [...back, { x: sx, y: sy }];
    this.driveAlong(car, path, () => {
      this.tweens.add({
        targets: car,
        scale: 0.2,
        alpha: 0,
        duration: 300,
        onComplete: () => {
          car.destroy();
          this.dispatching = false;
          // 建物が残っていれば、また車庫に入る
          if (this.tiles[idx(sx, sy)].building === STATION_OF[r]) this.addToGarage(sx, sy, skin);
          else this.hand = returnToStock(this.hand, kindOfSkin(skin), 0, cardSkin(skin));
          this.refreshCards();
          this.redrawMap();
          this.save();
        },
      });
    });
  }

  /**
   * 建物 (sx, sy) から乗り物が出て、事件のおうちのとなりまで走って片づける。
   * 消防車は火を消し、パトカーはどろぼうをつかまえる。救急車はけがをした人を乗せて病院へ運ぶ。
   * 道でつながっていれば道を通る。つながっていなければ、草の上を走ってでも必ずたどり着く。
   */
  private dispatch(sx: number, sy: number, r: Responder): void {
    const target = this.incidentOf(r);
    if (this.dispatching || target === null) return;
    this.dispatching = true;
    // 入っている車のうち、どれが出動するかは ランダム
    const choices = (this.tiles[idx(sx, sy)].garage ?? []).filter((g) => responderOfSkin(g) === r);
    const skin = choices[Math.floor(Math.random() * choices.length)] ?? r;
    this.removeFromGarage(sx, sy, skin);
    this.redrawMap();
    const hx = target % COLS;
    const hy = Math.floor(target / COLS);
    const plan = this.planRoute(r, sx, sy, hx, hy);
    const route = 'toHouse' in plan ? plan.toHouse : this.routeTo(sx, sy, hx, hy);
    const last = route.length ? route[route.length - 1] : { x: sx, y: sy };

    const start = center(sx, sy);
    const car = this.add.image(start.x, start.y + 22, this.texOf(skin, true)).setOrigin(0.5, 0.85).setScale(0.2).setDepth(1500);
    this.tweens.add({ targets: car, scale: 1, duration: 350, ease: 'Back.easeOut' });
    const siren = sirenOf(r);
    siren();
    this.time.delayedCall(1200, () => siren());
    say(`${skinName(skin)} しゅつどう！`);

    this.time.delayedCall(400, () =>
      this.driveAlong(car, route, () => {
        // おうちのほうを向いて、片づける
        const house = center(hx, hy);
        if (Math.abs(house.x - car.x) > 1) car.setFlipX(house.x < car.x);
        this.bounce(car);
        if (r === 'fire') {
          // 炎をさわると水が飛んで、1つずつ消える。ぜんぶ消えたら帰る
          this.awaitFireTap(car, () => this.returnHome(car, last.x, last.y, sx, sy, r, skin));
        } else if (r === 'police') {
          // どろぼうをさわると、パトカーに乗りこむ
          this.awaitBoard(car, 'police', () => {
            sfx.correct();
            say(INCIDENT.police.done, true);
            this.time.delayedCall(600, () => this.returnHome(car, last.x, last.y, sx, sy, r, skin));
          });
        } else {
          // けがをした人をさわると救急車に乗り、いちばん近い病院へ
          this.awaitBoard(car, 'ambulance', () => {
            say('びょういんへ いくよ');
            this.time.delayedCall(500, () => this.toHospital(car, last.x, last.y, sx, sy, skin));
          });
        }
      }),
    );
  }

  /** 救急車が (fx, fy) から病院へ行き、なおった人をおろしてから消防署に帰る */
  private toHospital(car: Phaser.GameObjects.Image, fx: number, fy: number, sx: number, sy: number, skin: string): void {
    const hospitals = this.tiles.map((t, i) => (t.building === 'hospital' ? i : -1)).filter((i) => i >= 0);
    if (!hospitals.length) {
      // 途中で病院がなくなったら、そのまま帰る
      this.returnHome(car, fx, fy, sx, sy, 'ambulance', skin);
      return;
    }
    // 道でいちばん近い病院へ。途中で道が切れたときだけ、近い病院へまっすぐ向かう
    let best: { h: number; route: Array<{ x: number; y: number }> } | null = null;
    for (const h of hospitals) {
      const r = this.roadRoute(fx, fy, h % COLS, Math.floor(h / COLS));
      if (r && (!best || r.length < best.route.length)) best = { h, route: r };
    }
    const dist = (i: number) => Math.abs((i % COLS) - fx) + Math.abs(Math.floor(i / COLS) - fy);
    const h = best ? best.h : hospitals.reduce((a, b) => (dist(b) < dist(a) ? b : a));
    const px = h % COLS;
    const py = Math.floor(h / COLS);
    const route = best ? best.route : this.routeTo(fx, fy, px, py);
    const last = route.length ? route[route.length - 1] : { x: fx, y: fy };
    sfx.ambulance();
    this.driveAlong(car, route, () =>
      this.awaitTap(
        h,
        center(px, py),
        'びょういんに ついたよ。びょういんを さわって、おろしてあげてね',
        () => {
          this.endTap();
          this.unloadAtHospital(car, px, py, last, sx, sy, skin);
        },
        () => this.tiles[h].building !== 'hospital',
        () => this.returnHome(car, last.x, last.y, sx, sy, 'ambulance', skin),
      ),
    );
  }

  /** 病院で、けがをした人をおろす。なおって にこにこで出てきたら、救急車は帰る */
  private unloadAtHospital(
    car: Phaser.GameObjects.Image,
    px: number,
    py: number,
    last: { x: number; y: number },
    sx: number,
    sy: number,
    skin: string,
  ): void {
    {
      const c = center(px, py);
      const p = this.add.image(car.x, car.y - 10, 'person').setOrigin(0.5, 1).setScale(0.3).setDepth(1990);
      this.tweens.add({ targets: p, x: c.x + 30, y: c.y + 40, scale: 0.9, duration: 600, ease: 'Back.easeOut' });
      this.time.delayedCall(700, () => {
        this.sparkle(px, py);
        for (let k = 0; k < 3; k++) {
          const heart = this.add.image(c.x + 30 + (k - 1) * 22, c.y - 10, 'star').setScale(0.18).setTint(0xf472b6).setDepth(1991);
          this.tweens.add({ targets: heart, y: heart.y - 50, alpha: 0, duration: 900, delay: k * 120, onComplete: () => heart.destroy() });
        }
        sfx.correct();
        say(INCIDENT.ambulance.done, true);
        this.tweens.add({ targets: p, y: p.y - 6, duration: 160, yoyo: true, repeat: 3 });
      });
      this.time.delayedCall(2600, () => {
        this.tweens.add({ targets: p, alpha: 0, duration: 400, onComplete: () => p.destroy() });
        this.returnHome(car, last.x, last.y, sx, sy, 'ambulance', skin);
      });
    }
  }

  /** どろぼう・けがをした人が car にぴょんと乗りこむ。終わるまでのミリ秒を返す */
  private board(car: Phaser.GameObjects.Image, type: 'police' | 'ambulance'): number {
    const targets = this.takeIncidents(type);
    if (!targets.length) return 0;
    sirenOf(type)();
    targets.forEach(([i, marker], n) => {
      const who = marker.getData('who') as Phaser.GameObjects.Image | undefined;
      this.tweens.killTweensOf(marker.list);
      // 「！」を消して、車までぴょんと乗りこむ
      marker.list.filter((o) => o !== who).forEach((o) => (o as Phaser.GameObjects.Container).destroy());
      if (!who) {
        marker.destroy();
        return;
      }
      const sx = marker.x + who.x;
      const sy = marker.y + who.y;
      marker.remove(who);
      who.setPosition(sx, sy).setAngle(0).setDepth(1990);
      marker.destroy();
      const p = { t: 0 };
      this.tweens.add({
        targets: p,
        t: 1,
        duration: 700,
        delay: n * 200 + 300,
        onUpdate: () => {
          who.x = sx + (car.x - sx) * p.t;
          who.y = sy + (car.y - 20 - sy) * p.t - Math.sin(p.t * Math.PI) * 70;
          who.setScale(0.9 - 0.6 * p.t);
        },
        onComplete: () => {
          // ここで car をはずませると、次に走るアニメーションまで止めてしまうので、きらきらだけ
          who.destroy();
          this.sparkle(i % COLS, Math.floor(i / COLS));
        },
      });
    });
    return targets.length * 200 + 1300;
  }

  /**
   * (sx, sy) から、つながった道だけを通って (tx, ty) のとなりの道まで行く道順。
   * (sx, sy) が建物なら、となりの道から走り出す。たどり着けなければ null。
   */
  private roadRoute(sx: number, sy: number, tx: number, ty: number): Array<{ x: number; y: number }> | null {
    // 場所は「マス×2 + 段（0: 下、1: 橋の上）」で表す
    const startI = idx(sx, sy);
    const s0 = this.tiles[startI];
    const starts: number[] = [];
    if (s0.road && (!s0.building || s0.building === 'busstop')) starts.push(startI * 2);
    else if (s0.deck?.layer === 'road') starts.push(startI * 2 + 1);
    else {
      for (const [dx, dy] of DIRS) {
        const p = { x: sx + dx, y: sy + dy };
        if (!inBounds(p.x, p.y)) continue;
        const t = this.tiles[idx(p.x, p.y)];
        if (t.building && t.building !== 'busstop') continue;
        if (t.road) starts.push(idx(p.x, p.y) * 2);
        if (t.deck?.layer === 'road') starts.push(idx(p.x, p.y) * 2 + 1);
      }
    }
    const isGoal = (i: number) => Math.abs((i % COLS) - tx) + Math.abs(Math.floor(i / COLS) - ty) === 1;
    const prev = new Map<number, number>();
    const queue: number[] = [];
    for (const n of starts) {
      prev.set(n, -1);
      queue.push(n);
    }
    let goal = -1;
    while (queue.length) {
      const u = queue.shift()!;
      const ui = u >> 1;
      if (isGoal(ui)) {
        goal = u;
        break;
      }
      const ux = ui % COLS;
      const uy = Math.floor(ui / COLS);
      for (let d = 0; d < 4; d++) {
        if (!linked(this.tiles, ux, uy, 'road', d, (u & 1) === 1)) continue;
        const vi = idx(ux + DIRS[d][0], uy + DIRS[d][1]);
        const v = vi * 2 + (entryLevel(this.tiles[vi], 'road', opp(d)) ? 1 : 0);
        if (prev.has(v)) continue;
        prev.set(v, u);
        queue.push(v);
      }
    }
    if (goal < 0) return null;
    const path: Array<{ x: number; y: number }> = [];
    for (let n = goal; n >= 0; n = prev.get(n)!) {
      const i = n >> 1;
      if (i === startI) break;
      path.unshift({ x: i % COLS, y: Math.floor(i / COLS) });
    }
    return path;
  }

  /**
   * 建物 (sx, sy) から事件のおうちまで（救急車は、そこから病院まで）道でつながっているか。
   * つながっていれば道順を、つながっていなければ、どこが切れているかを返す。
   */
  private planRoute(
    r: Responder,
    sx: number,
    sy: number,
    hx: number,
    hy: number,
  ): { toHouse: Array<{ x: number; y: number }> } | { gap: 'house' | 'hospital' } {
    const toHouse = this.roadRoute(sx, sy, hx, hy);
    if (!toHouse) return { gap: 'house' };
    if (r === 'ambulance') {
      const last = toHouse.length ? toHouse[toHouse.length - 1] : { x: sx, y: sy };
      const ok = this.tiles.some((t, i) => t.building === 'hospital' && this.roadRoute(last.x, last.y, i % COLS, Math.floor(i / COLS)));
      if (!ok) return { gap: 'hospital' };
    }
    return { toHouse };
  }

  /** 道がつながっていないことを、声と光で知らせる */
  private showGap(r: Responder, sx: number, sy: number, hx: number, hy: number, gap: 'house' | 'hospital'): void {
    sfx.soft();
    const station = nameOf(STATION_OF[r]);
    say(
      gap === 'house'
        ? `みちが つながって いないよ。${station}と おうちを どうろで つないでね`
        : 'びょういんまで みちが つながって いないよ。どうろで つないでね',
      true,
    );
    const spots = [{ x: sx, y: sy }, { x: hx, y: hy }];
    if (gap === 'hospital') {
      spots.shift();
      this.tiles.forEach((t, i) => {
        if (t.building === 'hospital') spots.push({ x: i % COLS, y: Math.floor(i / COLS) });
      });
    }
    // つなぐ2つの場所を、オレンジの枠でちかちかさせる
    for (const p of spots) {
      const c = center(p.x, p.y);
      const frame = this.add.rectangle(c.x, c.y, TILE - 8, TILE - 8).setStrokeStyle(7, 0xf97316).setDepth(1800);
      this.tweens.add({ targets: frame, alpha: 0.15, duration: 300, yoyo: true, repeat: 4, onComplete: () => frame.destroy() });
    }
  }

  /** いま入っている乗り物で、道を通って出動できる建物があるか。なければ、どこが切れているか */
  private routeGap(r: Responder): 'house' | 'hospital' | null {
    const target = this.incidentOf(r);
    if (target === null) return null;
    let gap: 'house' | 'hospital' | null = 'house';
    this.tiles.forEach((t, i) => {
      if (gap === null || t.building !== STATION_OF[r] || !inGarage(t, r)) return;
      const plan = this.planRoute(r, i % COLS, Math.floor(i / COLS), target % COLS, Math.floor(target / COLS));
      if ('toHouse' in plan) gap = null;
      else if (plan.gap === 'hospital') gap = 'hospital';
    });
    return gap;
  }

  /**
   * （道が切れて帰れないときだけ使う）消防署・警察署から、おうちのとなりのマスまでの道順（建物のマスは含まない）。
   * つながった道を通るのがいちばん近い。草の上や川、建物の上は遠回り扱いにして、道がなくても通れるようにする。
   */
  private routeTo(sx: number, sy: number, hx: number, hy: number): Array<{ x: number; y: number }> {
    const n = COLS * ROWS;
    const dist = new Array<number>(n).fill(Infinity);
    const prev = new Array<number>(n).fill(-1);
    const done = new Array<boolean>(n).fill(false);
    const startI = idx(sx, sy);
    const houseI = idx(hx, hy);
    dist[startI] = 0;
    const isGoal = (i: number) => Math.abs((i % COLS) - hx) + Math.abs(Math.floor(i / COLS) - hy) === 1;
    let goal = isGoal(startI) ? startI : -1;
    while (goal < 0) {
      let u = -1;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
      if (u < 0) break;
      done[u] = true;
      if (isGoal(u)) {
        goal = u;
        break;
      }
      const ux = u % COLS;
      const uy = Math.floor(u / COLS);
      for (let d = 0; d < 4; d++) {
        const vx = ux + DIRS[d][0];
        const vy = uy + DIRS[d][1];
        if (!inBounds(vx, vy)) continue;
        const v = idx(vx, vy);
        if (v === houseI) continue;
        const t = this.tiles[v];
        if (t.off) continue;
        const onRoad = t.road !== 0 && (u === startI || linked(this.tiles, ux, uy, 'road', d));
        const cost = onRoad ? 1 : t.ground === 'water' && !t.road && !t.rail ? 8 : t.building ? 6 : 4;
        if (dist[u] + cost < dist[v]) {
          dist[v] = dist[u] + cost;
          prev[v] = u;
        }
      }
    }
    const path: Array<{ x: number; y: number }> = [];
    for (let i = goal; i >= 0 && i !== startI; i = prev[i]) path.unshift({ x: i % COLS, y: Math.floor(i / COLS) });
    return path;
  }

  /**
   * 着いたあと、子どもがさわるのを待つ。i のマス（at のあたり）を光らせて、さわったら onTap。
   * おうちや病院がなくなったら（lost）、onLost で先へ進む
   */
  private awaitTap(i: number, at: { x: number; y: number }, words: string, onTap: () => void, lost: () => boolean, onLost: () => void): void {
    // さわる所が分かりやすいよう、選んでいたカードは外す（ちょうど置いているときは じゃましない）
    if (!this.press) this.select(null, false);
    this.showTile(i % COLS, Math.floor(i / COLS));
    const ring = this.add.circle(at.x, at.y, TILE * 0.42).setStrokeStyle(7, 0xfacc15).setDepth(1700);
    this.tweens.add({ targets: ring, scale: 1.12, alpha: 0.5, duration: 450, yoyo: true, repeat: -1 });
    this.tapTask = { i, at, ring, hintAt: this.time.now + 5000, onTap, lost, onLost };
    say(words, true);
  }

  private endTap(): void {
    const task = this.tapTask;
    if (!task) return;
    this.tapTask = null;
    this.tweens.killTweensOf(task.ring);
    task.ring.destroy();
  }

  /** 待っているマスか、光っている所の近くをさわったら onTap */
  private onTaskTap(px: number, py: number): boolean {
    const task = this.tapTask;
    if (!task) return false;
    const tile = this.tileAt(px, py);
    const w = this.toWorld(px, py);
    const near = Phaser.Math.Distance.Between(w.x, w.y, task.at.x, task.at.y) <= TILE * 0.7;
    if (tile?.i !== task.i && !near) return false;
    task.hintAt = this.time.now + 8000;
    task.onTap();
    return true;
  }

  /** 消防車が着いた。燃えているおうちを光らせて、炎をさわるたびに水をかける。ぜんぶ消えたら done */
  private awaitFireTap(car: Phaser.GameObjects.Image, done: () => void): void {
    const i = this.incidentOf('fire');
    const inc = i === null ? undefined : this.incidents.get(i);
    if (i === null || !inc) {
      this.time.delayedCall(600, done);
      return;
    }
    const left = inc.marker.list.filter((o): o is Phaser.GameObjects.Image => o instanceof Phaser.GameObjects.Image);
    const c = center(i % COLS, Math.floor(i / COLS));
    this.awaitTap(
      i,
      { x: c.x, y: c.y - 10 },
      'ほのおを さわって、みずを かけてね',
      () =>
        this.sprayFlame(car, left, () => {
          this.endTap();
          this.finishFire(done);
        }),
      () => !this.incidents.has(i),
      done,
    );
  }

  /** 消防車から、残っている炎の1つに水を飛ばして消す。最後の炎なら onLast */
  private sprayFlame(car: Phaser.GameObjects.Image, left: Phaser.GameObjects.Image[], onLast: () => void): void {
    const flame = left.pop();
    if (!flame) return;
    const marker = flame.parentContainer;
    const to = { x: marker.x + flame.x, y: marker.y + flame.y - 24 };
    const from = { x: car.x, y: car.y - 40 };
    if (Math.abs(to.x - car.x) > 1) car.setFlipX(to.x < car.x);
    sfx.water();
    for (let k = 0; k < 8; k++) {
      const drop = this.add.circle(from.x, from.y, 7, 0x38bdf8).setDepth(1990);
      const p = { t: 0 };
      this.tweens.add({
        targets: p,
        t: 1,
        duration: 450,
        delay: k * 45,
        onUpdate: () => {
          drop.x = from.x + (to.x - from.x) * p.t;
          drop.y = from.y + (to.y - from.y) * p.t - Math.sin(p.t * Math.PI) * 70;
        },
        onComplete: () => drop.destroy(),
      });
    }
    const last = left.length === 0;
    this.time.delayedCall(650, () => {
      this.tweens.killTweensOf(flame);
      this.tweens.add({ targets: flame, alpha: 0, scale: 0.2, duration: 300 });
      const puff = this.add.circle(to.x, to.y, 12, 0xffffff, 0.8).setDepth(1600);
      this.tweens.add({ targets: puff, y: puff.y - 50, alpha: 0, scale: 1.8, duration: 800, onComplete: () => puff.destroy() });
      sfx.pop();
      if (last) onLast();
    });
  }

  /** 炎がぜんぶ消えた */
  private finishFire(done: () => void): void {
    for (const [i, marker] of this.takeIncidents('fire')) {
      this.time.delayedCall(300, () => marker.destroy());
      this.sparkle(i % COLS, Math.floor(i / COLS));
    }
    sfx.correct();
    say(INCIDENT.fire.done, true);
    this.time.delayedCall(900, done);
  }

  /** パトカー・救急車が着いた。どろぼう・けがをした人を光らせて、さわったら車に乗りこむ。乗ったら done */
  private awaitBoard(car: Phaser.GameObjects.Image, type: 'police' | 'ambulance', done: () => void): void {
    const i = this.incidentOf(type);
    const inc = i === null ? undefined : this.incidents.get(i);
    if (i === null || !inc) {
      this.time.delayedCall(600, done);
      return;
    }
    const who = inc.marker.getData('who') as Phaser.GameObjects.Image | undefined;
    const c = center(i % COLS, Math.floor(i / COLS));
    const at = who ? { x: inc.marker.x + who.x, y: inc.marker.y + who.y - 30 } : { x: c.x, y: c.y - 10 };
    const words =
      type === 'police' ? 'どろぼうを さわって、パトカーに のせてね' : 'けがを した ひとを さわって、きゅうきゅうしゃに のせてね';
    this.awaitTap(
      i,
      at,
      words,
      () => {
        this.endTap();
        const wait = this.board(car, type);
        this.time.delayedCall(wait, done);
      },
      () => !this.incidents.has(i),
      done,
    );
  }

  // ───────────────────────── ミッション

  private createMissionButton(): void {
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.12).fillCircle(3, 5, MISSION.r);
    g.fillStyle(0xffffff).fillCircle(0, 0, MISSION.r);
    g.lineStyle(5, 0xfacc15).strokeCircle(0, 0, MISSION.r - 2);
    const star = this.add.image(0, 0, 'star').setScale(0.72);
    // 星だけでは何のボタンか分からないので、下に言葉をそえる
    const label = this.add.graphics();
    label.fillStyle(0xfacc15).fillRoundedRect(-52, MISSION.r + 6, 104, 34, 17);
    const word = this.add
      .text(0, MISSION.r + 23, 'もんだい', { fontFamily: 'sans-serif', fontSize: '22px', color: '#78350f', fontStyle: 'bold' })
      .setOrigin(0.5);
    this.missionBtn = this.add.container(MISSION.x, MISSION.y, [g, star, label, word]).setDepth(1000);

    // 夕方のあいだは、星の代わりに月。押すと「おやすみ」の画面が出る
    const m = this.add.graphics();
    m.fillStyle(0x000000, 0.12).fillCircle(3, 5, MISSION.r);
    m.fillStyle(0x312e81).fillCircle(0, 0, MISSION.r);
    m.lineStyle(5, 0xfef08a).strokeCircle(0, 0, MISSION.r - 2);
    this.drawMoon(m, 0, 0, MISSION.r * 0.56, 0x312e81);
    m.fillStyle(0x312e81).fillRoundedRect(-52, MISSION.r + 6, 104, 34, 17);
    const bye = this.add
      .text(0, MISSION.r + 23, 'おやすみ', { fontFamily: 'sans-serif', fontSize: '22px', color: '#fef08a', fontStyle: 'bold' })
      .setOrigin(0.5);
    this.moonBtn = this.add.container(MISSION.x, MISSION.y, [m, bye]).setDepth(1000).setVisible(false);
    this.tweens.add({ targets: this.moonBtn, scale: 1.06, duration: 1100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  /** 三日月。back は、欠けたところを ぬる色（後ろの色） */
  private drawMoon(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, back: number): void {
    g.fillStyle(0xfef08a).fillCircle(x, y, r);
    g.fillStyle(back).fillCircle(x + r * 0.46, y - r * 0.34, r * 0.88);
  }

  // ───────────────────────── きょうの回数と、夜（眠ったまち）

  /** 左の太陽のメーター。問題をクリアするごとに太陽が沈んでいき、空が夕焼けになる */
  private createSunMeter(): void {
    this.sunGfx = this.add.graphics().setDepth(1000);
    this.drawSunMeter();
  }

  private drawSunMeter(): void {
    const g = this.sunGfx;
    const k = Math.min(this.missionsDone, MISSIONS_PER_DAY) / MISSIONS_PER_DAY;
    const { x, y } = SUN;
    const sky = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.ValueToColor(0x7dd3fc),
      Phaser.Display.Color.ValueToColor(0xfb923c),
      100,
      k * 100,
    );
    g.clear();
    g.fillStyle(0x000000, 0.1).fillRoundedRect(x - 44 + 3, y - 56 + 4, 88, 112, 18);
    g.fillStyle(Phaser.Display.Color.GetColor(sky.r, sky.g, sky.b)).fillRoundedRect(x - 44, y - 56, 88, 112, 18);
    // 太陽：上から、地面の線までしずんでいく
    const sy = y - 32 + k * 52;
    const sx = x - 16 + k * 22;
    const sun = k < 0.5 ? 0xfde047 : k < 1 ? 0xfb923c : 0xef4444;
    g.fillStyle(0xffffff, 0.35).fillCircle(sx, sy, 18);
    g.fillStyle(sun).fillCircle(sx, sy, 13);
    // 地面（太陽より手前）
    g.fillStyle(0x86efac).fillRoundedRect(x - 44, y + 20, 88, 36, { tl: 0, tr: 0, bl: 18, br: 18 });
    g.fillStyle(0x4ade80).fillEllipse(x - 18, y + 22, 50, 16).fillEllipse(x + 22, y + 24, 44, 12);
    // いくつ終わったか（下の丸）
    for (let i = 0; i < MISSIONS_PER_DAY; i++) {
      const cx = x + (i - (MISSIONS_PER_DAY - 1) / 2) * 24;
      g.fillStyle(0xffffff).fillCircle(cx, y + 40, 8);
      if (i < this.missionsDone) g.fillStyle(0xf59e0b).fillCircle(cx, y + 40, 6);
    }
    g.lineStyle(3, 0xffffff, 0.9).strokeRoundedRect(x - 44, y - 56, 88, 112, 18);
  }

  // ───────────────────────── 広げるためのスタンプ

  private createGrowMeter(): void {
    this.growGfx = this.add.graphics().setDepth(1000);
    this.growText = this.add
      .text(GROW_METER.x, GROW_METER.y + 36, '', { fontFamily: 'sans-serif', fontSize: '17px', color: '#166534', fontStyle: 'bold' })
      .setOrigin(0.5)
      .setDepth(1001);
    this.drawGrowMeter();
  }

  /** 小さなまちと＋の絵、スタンプの丸、「あと 〇こ」。これ以上広げられないときは出さない */
  private drawGrowMeter(): void {
    const g = this.growGfx;
    const { x, y, w, h } = GROW_METER;
    const room = hasRoomToGrow(this.tiles);
    const left = Math.max(0, GROW_STAMPS - this.stamps);
    g.clear();
    this.growText.setVisible(room);
    if (!room) return;
    const ready = left === 0;
    g.fillStyle(0x000000, 0.1).fillRoundedRect(x - w / 2 + 3, y - h / 2 + 4, w, h, 18);
    g.fillStyle(ready ? 0x22c55e : 0xffffff).fillRoundedRect(x - w / 2, y - h / 2, w, h, 18);
    g.lineStyle(3, ready ? 0xffffff : 0x22c55e).strokeRoundedRect(x - w / 2, y - h / 2, w, h, 18);
    // 今のまち（四角）と、となりに広がる場所（点線のかわりに うすい四角と＋）
    const ink = ready ? 0xffffff : 0x22c55e;
    g.fillStyle(ink).fillRoundedRect(x - 32, y - 44, 30, 30, 6);
    g.fillStyle(ready ? 0x22c55e : 0xffffff).fillTriangle(x - 26, y - 29, x - 8, y - 29, x - 17, y - 39).fillRect(x - 23, y - 29, 12, 9);
    g.fillStyle(ink, 0.35).fillRoundedRect(x + 2, y - 44, 30, 30, 6);
    g.fillStyle(ink).fillRect(x + 15, y - 37, 4, 16).fillRect(x + 9, y - 31, 16, 4);
    for (let i = 0; i < GROW_STAMPS; i++) {
      const p = this.stampPos(i);
      g.fillStyle(ready ? 0xffffff : 0xd1fae5).fillCircle(p.x, p.y, 8.5);
      if (i < this.stamps) g.fillStyle(0xf59e0b).fillCircle(p.x, p.y, 7);
    }
    this.growText.setText(ready ? 'できるよ！' : `あと ${left}こ`).setColor(ready ? '#ffffff' : '#166534');
  }

  /** 札の中の、i 番目のスタンプの場所（上の段に4つ、下の段に3つ） */
  private stampPos(i: number): { x: number; y: number } {
    const top = i < 4;
    return { x: GROW_METER.x + (top ? i - 1.5 : i - 5) * 21, y: GROW_METER.y + (top ? -3 : 15) };
  }

  /**
   * その日はじめて遊ぶとき（はじめの画面の▶を押したあとか、朝になったとき）に、スタンプを1個わたす。
   * 1日の終わりに、カード・プレゼント・スタンプが いっぺんに続くと やめにくいので、はじめにわたす。
   * 保護者が もう一度朝にしたときも、もらえる
   */
  private giveTodaysStamp(): void {
    if (this.stampedToday || !document.getElementById('start')!.classList.contains('hidden')) return;
    this.stampedToday = true;
    const got = this.addStamp();
    this.save();
    // 「おはよう！」を言い終わってから
    if (got) this.time.delayedCall(1500, () => this.showTodaysStamp());
  }

  /** スタンプを1個。もらえたら true（これ以上広げられないときは もらわない） */
  private addStamp(): boolean {
    if (!hasRoomToGrow(this.tiles)) return false;
    this.stamps++;
    this.drawGrowMeter();
    // 広げられるようになったことは、スタンプカードで言う
    this.growHintSaid = true;
    this.updateArrows();
    return true;
  }

  private hitGrowMeter(px: number, py: number): boolean {
    return hasRoomToGrow(this.tiles) && Math.abs(px - GROW_METER.x) <= GROW_METER.w / 2 && Math.abs(py - GROW_METER.y) <= GROW_METER.h / 2;
  }

  private growWords(): string {
    if (!hasRoomToGrow(this.tiles)) return '';
    const left = GROW_STAMPS - this.stamps;
    if (left <= 0) return 'みどりの ボタンで まちを ひろげられるよ';
    return [
      'スタンプ あと いっこで、まちを ひろげられるよ',
      'スタンプ あと にこで、まちを ひろげられるよ',
      'スタンプ あと さんこで、まちを ひろげられるよ',
      'スタンプ あと よんこで、まちを ひろげられるよ',
      'スタンプ あと ごこで、まちを ひろげられるよ',
      'スタンプ あと ろっこで、まちを ひろげられるよ',
      'スタンプ あと ななこで、まちを ひろげられるよ',
    ][left - 1];
  }

  /** 札をさわったら、声で教える。広げられるのに緑のボタンが見えていなければ、見える所まで動く */
  private onGrowMeter(): void {
    sfx.select();
    if (this.stamps >= GROW_STAMPS && ![...this.arrows.values()].some((a) => a.state === 'grow')) {
      const r = regionOf(this.tiles);
      const dir = DIR_LIST.find((d) => grownRegion(r, d));
      if (dir === 'left') this.view.x = r.x0;
      else if (dir === 'right') this.view.x = r.x1 + 1 - VIEW_COLS;
      else if (dir === 'up') this.view.y = r.y0;
      else if (dir === 'down') this.view.y = r.y1 + 1 - VIEW_ROWS;
      this.growHintSaid = true;
      this.applyView(true);
      this.save();
    }
    // 事件の とちゅうは、声だけ（カードで地図をかくさない）
    if (this.busy() || this.incidents.size) say(this.growWords());
    else this.openStampCard(false);
  }

  /**
   * スタンプカードを大きく出す。fresh は、きょうのスタンプをもらったとき（いちばん新しいスタンプが、ぽんと押される）。
   * 押し終わったら、どこをさわっても閉じる
   */
  private openStampCard(fresh: boolean): void {
    const { x0, step, y, r, goalX, goalR, btn } = STAMP_CARD;
    this.press = null;
    this.moveCandidate = false;
    const objs: Phaser.GameObjects.GameObject[] = [];
    const card = { objs, ready: !fresh };
    this.stampCard = card;
    const have = Math.min(this.stamps, GROW_STAMPS);
    const left = Math.max(0, GROW_STAMPS - this.stamps);
    // 7つたまったあとの分は、ゴールに押す
    const over = this.stamps > GROW_STAMPS;
    const before = fresh && !over ? have - 1 : have;
    const at = over ? goalX : x0 + (have - 1) * step;
    this.inLayer('top', () => {
      const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
        objs.push(o);
        return o;
      };
      const text = (x: number, ty: number, words: string, size: number, color: string) =>
        add(this.add.text(x, ty, words, { fontFamily: 'sans-serif', fontSize: `${size}px`, color, fontStyle: 'bold' }).setOrigin(0.5).setDepth(6003));
      add(this.add.rectangle(640, 360, 1280, 720, 0x0f172a, 0.5).setDepth(6000));
      const g = add(this.add.graphics().setDepth(6001));
      g.fillStyle(0xf0fdf4).fillRoundedRect(50, 80, 1180, 560, 36);
      g.lineStyle(8, 0x22c55e).strokeRoundedRect(50, 80, 1180, 560, 36);
      text(640, 136, 'スタンプカード', 44, '#166534');

      // ゴールまでの道。スタンプをもらった所まで、色がつく
      g.lineStyle(26, 0xd1d5db).lineBetween(x0, y, goalX, y);
      if (before > 1) g.lineStyle(26, 0xfcd34d).lineBetween(x0, y, x0 + (before - 1) * step, y);
      if (before >= GROW_STAMPS) g.lineStyle(26, 0xfcd34d).lineBetween(x0, y, goalX, y);
      for (let i = 0; i < GROW_STAMPS; i++) {
        const x = x0 + i * step;
        g.fillStyle(0xffffff).fillCircle(x, y, r);
        g.lineStyle(5, i < before ? 0xf59e0b : 0x9ca3af).strokeCircle(x, y, r);
        if (i < before) add(this.makeStamp(x, y));
        else text(x, y, String(i + 1), 44, '#9ca3af');
      }

      // ゴール：いまのまちと、となりに広がる新しい場所
      const goal = add(this.add.container(goalX, y).setDepth(6002));
      const drawGoal = (open: boolean) => {
        this.tweens.killTweensOf(goal);
        goal.removeAll(true);
        const h = this.inLayer('top', () => this.add.graphics());
        const ink = open ? 0xffffff : 0x22c55e;
        const back = open ? 0x22c55e : 0xffffff;
        h.fillStyle(back).fillCircle(0, 0, goalR);
        h.lineStyle(7, open ? 0xfacc15 : 0x22c55e).strokeCircle(0, 0, goalR);
        h.fillStyle(ink).fillRoundedRect(-58, -28, 54, 54, 10);
        h.fillStyle(back).fillTriangle(-48, -1, -14, -1, -31, -20).fillRect(-43, -1, 24, 18);
        h.fillStyle(ink, 0.35).fillRoundedRect(4, -28, 54, 54, 10);
        h.fillStyle(ink).fillRect(27, -17, 8, 32).fillRect(15, -5, 32, 8);
        goal.add(h);
        if (open) this.tweens.add({ targets: goal, scale: 1.12, duration: 500, yoyo: true, repeat: -1 });
      };
      drawGoal(this.stamps - (fresh ? 1 : 0) >= GROW_STAMPS);
      text(goalX, y + goalR + 26, 'ひろがる', 28, '#166534');

      const words = left ? `あと ${left}こ` : 'まちを ひろげられるよ！';
      const count = text(640, 470, words, left ? 60 : 50, left ? '#b45309' : '#15803d');
      const b = add(this.add.graphics().setDepth(6002));
      b.fillStyle(0x22c55e).fillRoundedRect(btn.x - btn.w / 2, btn.y - btn.h / 2, btn.w, btn.h, 44);
      const ok = text(btn.x, btn.y, 'とじる', 38, '#ffffff');
      if (!fresh) return;

      // きょうのスタンプ：上から大きく落ちてきて、ぽんと押される
      [count, b, ok].forEach((o) => o.setAlpha(0));
      const stamp = add(this.makeStamp(at, y)).setAlpha(0);
      this.tweens.add({
        targets: stamp,
        scale: { from: 5, to: 1 },
        alpha: { from: 0, to: 1 },
        angle: { from: -40, to: 0 },
        delay: 700,
        duration: 450,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          if (left) sfx.pop();
          else sfx.fanfare();
          if (over) stamp.setVisible(false);
          else {
            // 道の色を、いま押した所までのばす
            if (have > 1) g.lineStyle(26, 0xfcd34d).lineBetween(at - step + r, y, at - r, y);
            g.lineStyle(5, 0xf59e0b).strokeCircle(at, y, r);
          }
          if (!left) {
            g.lineStyle(26, 0xfcd34d).lineBetween(x0 + (GROW_STAMPS - 1) * step + r, y, goalX, y);
            drawGoal(true);
          }
          for (let k = 0; k < 14; k++) {
            const a = (k * Math.PI * 2) / 14;
            const bit = this.inLayer('top', () => add(this.add.circle(at, y, 9, [0xfacc15, 0xf472b6, 0x38bdf8, 0x4ade80][k % 4]).setDepth(6005)));
            this.tweens.add({ targets: bit, x: at + Math.cos(a) * 130, y: y + Math.sin(a) * 130, alpha: 0, duration: 750, ease: 'Cubic.easeOut' });
          }
          this.tweens.add({ targets: count, alpha: 1, scale: { from: 0.4, to: 1 }, duration: 450, ease: 'Back.easeOut' });
          this.tweens.add({ targets: [b, ok], alpha: 1, delay: 900, duration: 300, onComplete: () => (card.ready = true) });
          say(['きょうの スタンプを もらったよ', this.growWords()].filter(Boolean).join('。'), true);
        },
      });
    });
    if (!fresh) say(this.growWords(), true);
  }

  /** スタンプ1個の絵（だいだい色の丸に、白い星） */
  private makeStamp(x: number, y: number): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(0xf59e0b).fillCircle(0, 0, STAMP_CARD.r - 4);
    g.lineStyle(3, 0xffffff).strokeCircle(0, 0, STAMP_CARD.r - 11);
    const pts = Array.from({ length: 10 }, (_, k) => {
      const a = (k * Math.PI) / 5 - Math.PI / 2;
      const d = k % 2 ? 13 : 29;
      return new Phaser.Math.Vector2(Math.cos(a) * d, Math.sin(a) * d);
    });
    g.fillStyle(0xffffff).fillPoints(pts, true);
    return this.add.container(x, y, [g]).setDepth(6004);
  }

  /** 閉じると、星が左の札へ飛んでいく（いつもは、ここに たまっていると分かるように） */
  private closeStampCard(): void {
    const card = this.stampCard;
    if (!card) return;
    this.stampCard = null;
    for (const o of card.objs) {
      this.tweens.killTweensOf(o);
      o.destroy();
    }
    sfx.select();
    const fly = this.inLayer('top', () => this.makeStamp(640, 345));
    this.tweens.add({
      targets: fly,
      x: GROW_METER.x,
      y: GROW_METER.y,
      scale: 0.4,
      duration: 600,
      ease: 'Cubic.easeInOut',
      onComplete: () => {
        fly.destroy();
        const ring = this.inLayer('ui', () => this.add.circle(GROW_METER.x, GROW_METER.y, 56).setStrokeStyle(8, 0xf59e0b).setDepth(1002));
        this.tweens.add({ targets: ring, scale: 1.5, alpha: 0, duration: 600, onComplete: () => ring.destroy() });
      },
    });
  }

  /** きょうのスタンプカードを出す。何かを動かしている最中なら、終わるまで待つ */
  private showTodaysStamp(): void {
    if (this.sleeping) return;
    if (this.busy() || this.tapTask) this.time.delayedCall(400, () => this.showTodaysStamp());
    else this.openStampCard(true);
  }

  /** 問題を1回クリアした。grew は、まちを広げる問題だったとき（「まちが ひろがったよ！」のあとに話す） */
  private countMission(grew = false): void {
    this.missionsDone++;
    this.drawSunMeter();
    this.save();
    const words: string[] = [];
    if (this.missionsDone === MISSIONS_PER_DAY - 1) {
      words.push(this.todaysPresent() ? 'つぎの もんだいを クリアしたら、プレゼントが もらえるよ' : 'つぎで、きょうの もんだいは おしまいだよ');
    } else if (this.missionsDone >= MISSIONS_PER_DAY && !this.evening) {
      this.startEvening(true);
      words.push(
        'ゆうがたに なったよ',
        this.presentToday ? 'プレゼントを おいて、まだ あそべるよ' : 'まだ あそべるよ',
        'おわる ときは、おつきさまを おしてね',
      );
    }
    const text = words.filter(Boolean).join('。');
    // 「まちが ひろがったよ！」を言い終わってから。とちゅうで消えないように言う
    const talk = () => {
      if (text && !this.sleeping) say(text, true);
    };
    this.time.delayedCall(grew ? 4500 : 1800, talk);
  }

  /**
   * きょうのプレゼント（3つめの問題をクリアしたときにもらう）。
   * いちばん最初は消防車と消防署。そのあとは、手に入れた なかま（消防車・パトカーなど）の まだ もらっていない車から、
   * ランダムに1日1台。保護者が絵を確認した（checked）車だけを出す（空を飛ぶ flies は、空港ができるまで出さない。船 sails は、ふなつきばを置くまで出さない）。
   * 先にふつうのカードを1つ選び、そのあとにもらう。出せる車がなければ null（カードだけ選ぶ）
   */
  private todaysPresent(): { present: Present; take: () => void } | null {
    if (!this.families.fire) {
      return {
        present: {
          items: [
            { kind: 'fire', tex: 'fire', name: nameOf('fire') },
            { kind: 'firestation', tex: 'firestation', name: nameOf('firestation') },
          ],
          words: 'しょうぼうしゃと しょうぼうしょ！ まちに おいてね',
        },
        take: () => {
          this.families.fire = this.dayDate;
        },
      };
    }
    const port = this.tiles.some((t) => t.building === 'pier');
    const fams = Object.keys(this.families) as Family[];
    const left = VARIANTS.filter((v) => fams.includes(v.family) && v.checked && !v.flies && (port || !v.sails) && v.key !== v.family && !this.owned.includes(v.key));
    // 動物園をもらっていれば、まだいない動物も候補（動物園も1つの なかまとして数える）
    const animals = this.families.zoo ? ANIMALS.filter((a) => a.checked && !this.owned.includes(a.key)) : [];
    const groups: Family[] = [...new Set(left.map((v) => v.family))];
    if (animals.length) groups.push('zoo');
    // 畑をもらっていれば、まだ もらっていない野菜も候補
    const crops = this.families.farm ? CROPS.filter((c) => c.checked && !this.owned.includes(c.key)) : [];
    if (crops.length) groups.push('farm');
    if (!groups.length) return null;
    // まず なかま（消防車・パトカー・動物園…）を同じ確率で選び、その中から1つ。
    // 残りの多い なかまばかりが出ないように（車の数で選ぶと、消防車ばかりになりやすい）
    const fam = Phaser.Utils.Array.GetRandom(groups);
    if (fam === 'zoo' || fam === 'farm') {
      const a = Phaser.Utils.Array.GetRandom<{ key: string; name: string }>(fam === 'zoo' ? animals : crops);
      return {
        present: {
          items: [{ kind: fam === 'zoo' ? 'animal' : 'crop', skin: a.key, tex: a.key, name: a.name }],
          words: `${a.name}！ ${FAMILY_NAME[fam]}だよ。${fam === 'zoo' ? 'どうぶつえんに つなげてね' : 'なやか はたけの となりに つなげてね'}`,
        },
        take: () => {
          this.owned.push(a.key);
        },
      };
    }
    const next = Phaser.Utils.Array.GetRandom(left.filter((v) => v.family === fam));
    return {
      present: {
        items: [{ kind: kindOfSkin(next.key), skin: next.key, tex: next.key, name: next.name }],
        words: `${next.name}！ ${FAMILY_NAME[next.family]}だよ。${next.sails ? 'かわに' : 'まちに'} おいてね`,
      },
      take: () => {
        this.owned.push(next.key);
      },
    };
  }

  /**
   * まちを広げたときの おくりもの：次の なかまの建物と、車1台（順番は FAMILY_STARTERS）。
   * ぜんぶ もらっていたら null
   */
  private growPresent(): { present: Present; take: () => void } | null {
    const starter = FAMILY_STARTERS.find((st) => !this.families[st.family]);
    if (!starter) return null;
    return {
      present: {
        items: [...starter.items]
          .reverse()
          .map((it) =>
            typeof it === 'string' ? { kind: it, tex: iconKey(it), name: nameOf(it) } : { kind: it.kind, skin: it.skin, tex: it.skin, name: skinName(it.skin) },
          ),
        words: starter.words,
      },
      take: () => {
        this.families[starter.family] = this.dayDate;
        if (starter.family === 'zoo') this.feeding.open();
        // いっしょにもらった動物（ぞう）や野菜（とまと）は、きょうのプレゼントには もう出さない
        for (const it of starter.items) if (typeof it !== 'string') this.owned.push(it.skin);
      },
    };
  }

  /** 2つの おくりもの（広げたときの と、きょうのプレゼント）を、1つの箱にまとめる */
  private mergePresents(
    a: { present: Present; take: () => void } | null,
    b: { present: Present; take: () => void } | null,
  ): { present: Present; take: () => void } | null {
    if (!a || !b) return a ?? b;
    return {
      present: { items: [...a.present.items, ...b.present.items], words: `${a.present.words}。${b.present.words}` },
      take: () => {
        a.take();
        b.take();
      },
    };
  }

  /** プレゼントをカード置き場に入れる。daily は、きょうのプレゼントのとき */
  private takePresent(gift: { present: Present; take: () => void }, daily = true): void {
    gift.take();
    if (daily) this.presentToday = true;
    for (const it of [...gift.present.items].reverse()) this.hand = addToStock(this.hand, it.kind, { skin: it.skin, gift: true });
    this.page = 0;
    this.renderAllCards();
    this.renderCard(0, true);
    this.history = [];
    this.undoBtn.setAlpha(0.4);
    this.refreshCards();
    this.save();
  }

  /** 夕方にする。問題は出ないが、本人が「おやすみ」を選ぶまで、好きなだけ遊べる */
  private startEvening(animate: boolean): void {
    if (this.evening || this.sleeping) return;
    this.evening = true;
    this.eveningCallAt = this.time.now + EVENING_CALL_MS;
    this.dusk = this.add
      .rectangle(MAP_X, MAP_Y, COLS * TILE, ROWS * TILE, 0xf97316, animate ? 0 : DUSK_ALPHA)
      .setOrigin(0)
      .setDepth(3000);
    this.duskSky = this.inLayer('ui', () => this.add.rectangle(0, 0, 1280, 720, 0xfdc492, animate ? 0 : 1).setOrigin(0).setDepth(-10));
    if (animate) {
      this.tweens.add({ targets: this.dusk, fillAlpha: DUSK_ALPHA, duration: 2500 });
      this.tweens.add({ targets: this.duskSky, fillAlpha: 1, duration: 2500 });
    }
    document.documentElement.classList.add('evening');
    this.missionBtn.setVisible(false);
    this.moonBtn.setVisible(true);
  }

  /** 夕方をおわりにする（夜か朝になるとき） */
  private endEvening(): void {
    this.evening = false;
    if (this.dusk) this.tweens.killTweensOf(this.dusk);
    this.dusk?.destroy();
    this.dusk = null;
    if (this.duskSky) this.tweens.killTweensOf(this.duskSky);
    this.duskSky?.destroy();
    this.duskSky = null;
    document.documentElement.classList.remove('evening');
    this.missionBtn.setVisible(true);
    this.moonBtn.setVisible(false);
  }

  /** 何かを動かしている最中や、出動中、ほかの画面が出ているとき */
  private busy(): boolean {
    return !!(this.moving || this.painting || this.dragging || this.dispatching || this.picker || this.askObjs || this.stampCard) || this.scene.isActive('mission');
  }

  /** 夕方が長くなったら、ときどき声をかける */
  private tickEvening(): void {
    if (!this.evening || this.time.now < this.eveningCallAt || this.busy() || this.incidents.size) return;
    this.eveningCallAt = this.time.now + EVENING_CALL_MS;
    say('そろそろ おやすみの じかんだよ。おわる ときは、おつきさまを おしてね');
  }

  /** 開きっぱなしで次の日（朝4時）になったら、朝にする */
  private checkNewDay(): void {
    if (this.time.now < this.dateCheckAt) return;
    this.dateCheckAt = this.time.now + 3000;
    if (!this.busy() && !this.incidents.size && today() !== this.dayDate) this.wakeUp();
  }

  /** 月のボタンを押した：おやすみに さそう。おやすみを押すのは本人（「まだ あそぶ？」とは聞かない。聞くと やめられないので） */
  private askNight(): void {
    // 事件や出動の とちゅうなら、先にそちらを終わらせる
    const inc = [...this.incidents.values()][0];
    if (this.dispatching || inc) {
      sfx.soft();
      say(this.dispatching || !inc ? 'ちょっと まってね' : this.advice(inc.type));
      return;
    }
    if (this.busy()) return;
    this.select(null, false);
    const objs: Phaser.GameObjects.GameObject[] = [];
    this.inLayer('top', () => {
      objs.push(this.add.rectangle(640, 360, 1280, 720, 0x0f172a, 0.45).setDepth(6000));
      const g = this.add.graphics().setDepth(6001);
      g.fillStyle(0xfff7ed).fillRoundedRect(280, 130, 720, 460, 32);
      g.lineStyle(6, 0xfb923c).strokeRoundedRect(280, 130, 720, 460, 32);
      const text = (x: number, y: number, words: string, size: number, color: string) =>
        this.add.text(x, y, words, { fontFamily: 'sans-serif', fontSize: `${size}px`, color, fontStyle: 'bold' }).setOrigin(0.5).setDepth(6003);
      objs.push(g, text(640, 188, 'きょうも いっぱい あそんだね', 38, '#7c2d12'));
      const { sleep, back } = ASK;
      // おやすみ：まんなかの大きな月と星。ゆっくり ふくらんで、さわりたくなるように
      const b = this.add.graphics();
      b.fillStyle(0x312e81).fillRoundedRect(-sleep.w / 2, -sleep.h / 2, sleep.w, sleep.h, 30);
      b.lineStyle(6, 0xfde047).strokeRoundedRect(-sleep.w / 2, -sleep.h / 2, sleep.w, sleep.h, 30);
      this.drawMoon(b, 0, -34, 70, 0x312e81);
      b.fillStyle(0xffffff);
      for (const [x, y, r] of [[120, -86, 6], [156, -20, 4], [-140, -78, 5], [-168, -8, 4], [-112, 26, 3], [118, 34, 3]]) b.fillCircle(x, y, r);
      const moon = this.add.container(sleep.x, sleep.y, [b, text(0, 88, 'おやすみ', 44, '#fef08a')]).setDepth(6002);
      this.tweens.add({ targets: moon, scale: 1.05, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      // まちがえて押したときのための、小さな もどるボタン（声では言わない）
      const r = this.add.graphics().setDepth(6002);
      r.fillStyle(0xe7e5e4).fillRoundedRect(back.x - back.w / 2, back.y - back.h / 2, back.w, back.h, 24);
      objs.push(moon, r, text(back.x, back.y, 'もどる', 22, '#78716c'));
    });
    this.askObjs = objs;
    sfx.select();
    say('きょうも いっぱい あそんだね。おつきさまを おして、おやすみ しよう', true);
  }

  private closeAsk(): void {
    for (const o of this.askObjs ?? []) {
      this.tweens.killTweensOf(o);
      o.destroy();
    }
    this.askObjs = null;
  }

  /** 「おやすみ」か「もどる」をさわるまで待つ（外をさわっても何も起きない） */
  private onAskDown(p: Phaser.Input.Pointer): void {
    const on = (b: { x: number; y: number; w: number; h: number }) => Math.abs(p.x - b.x) <= b.w / 2 && Math.abs(p.y - b.y) <= b.h / 2;
    if (on(ASK.sleep)) {
      this.closeAsk();
      this.startNight(true);
    } else if (on(ASK.back)) {
      this.closeAsk();
      this.eveningCallAt = this.time.now + EVENING_CALL_MS;
      sfx.pop();
      say('おわる ときは、おつきさまを おしてね', true);
    }
  }

  /** 夕方から夜になって、乗り物がおうちに帰り、まちが眠る。animate しないときは、すぐ夜の絵にする */
  private startNight(animate: boolean): void {
    if (this.sleeping) return;
    this.closePicker();
    this.feeding.clear();
    this.walkers.clear(animate);
    this.emptyStreets(animate);
    this.sleeping = true;
    showWake(() => this.wakeUp());
    // 夕焼けの空は、下で暗くなるのに合わせて消す
    const sky = animate ? this.duskSky : null;
    if (sky) this.duskSky = null;
    this.endEvening();
    this.missionBtn.setVisible(false);
    this.moonBtn.setVisible(true);
    this.select(null, false);
    townQuiet = true;
    this.updateArrows();
    this.dockForNight(animate);
    this.save();
    const world = { x: MAP_X, y: MAP_Y, w: COLS * TILE, h: ROWS * TILE };
    const keep = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
      this.nightObjs.push(o);
      return o;
    };

    // 夕焼け → 夜。地図の上と、まわり（ボタンやカード）の両方を暗くする
    const sunset = keep(this.add.rectangle(world.x, world.y, world.w, world.h, 0xf97316, animate ? DUSK_ALPHA : 0).setOrigin(0).setDepth(3000));
    const nightMap = keep(this.add.rectangle(world.x, world.y, world.w, world.h, 0x0b1640, 0).setOrigin(0).setDepth(3001));
    const nightUi = this.inLayer('ui', () => keep(this.add.rectangle(0, 0, 1280, 720, 0x0b1640, 0).setOrigin(0).setDepth(5000)));
    const fade = (target: Phaser.GameObjects.Rectangle, to: number, delay: number, duration: number) => {
      if (!animate) target.setFillStyle(target.fillColor, to);
      else this.tweens.add({ targets: target, fillAlpha: to, delay, duration });
    };
    fade(sunset, 0.28, 0, 1500);
    fade(sunset, 0, 3000, 1500);
    fade(nightMap, 0.55, 2400, 2200);
    fade(nightUi, 0.6, 2400, 2200);
    if (sky) {
      this.tweens.killTweensOf(sky);
      fade(keep(sky), 0, 2400, 2200);
    }

    // 乗り物は、おうちに帰っていく（だんだん消える）
    for (const v of this.vehicles) {
      const head = this.heads.get(v);
      const targets = head ? [v.sprite, head] : [v.sprite];
      if (!animate) targets.forEach((t) => t.setAlpha(0));
      else this.tweens.add({ targets, alpha: 0, delay: 1200, duration: 1600 });
    }

    for (const v of this.vehicles) v.riders = undefined;

    // 建物の窓に明かりがつく
    let k = 0;
    for (const [i, sprite] of this.buildingSprites) {
      const t = this.tiles[i];
      if (!t || t.building === 'tree' || t.building === 'busstop' || t.building === 'animal' || t.building === 'crop') continue;
      const glow = keep(this.add.circle(sprite.x, sprite.y, 34, 0xfde68a, 0.35).setDepth(3002).setAlpha(0));
      const lamp = keep(this.add.rectangle(sprite.x, sprite.y - 4, 14, 12, 0xfde047).setDepth(3003).setAlpha(0));
      if (!animate) [glow, lamp].forEach((o) => o.setAlpha(1));
      else this.tweens.add({ targets: [glow, lamp], alpha: 1, delay: 3600 + (k++ % 12) * 180, duration: 400 });
    }

    this.sleepAnimals(animate, keep);
    let ships = 0;
    for (const s of this.docked.values()) this.floatZs(s.x + 16, s.y - 30, (animate ? 3200 : 0) + (ships++ % 8) * 300, keep);

    // 星と、月の札
    this.inLayer('ui', () => {
      for (let n = 0; n < 40; n++) {
        const star = keep(
          this.add.circle(Phaser.Math.Between(10, 1270), Phaser.Math.Between(10, 710), Phaser.Math.Between(1, 3), 0xffffff).setDepth(5001).setAlpha(0),
        );
        if (!animate) star.setAlpha(0.9);
        else this.tweens.add({ targets: star, alpha: 0.9, delay: 3800 + n * 40, duration: 500 });
      }
    });
    this.inLayer('top', () => {
      const panel = this.add.container(640, 360).setDepth(6000).setAlpha(0);
      const g = this.add.graphics();
      g.fillStyle(0x1e293b, 0.85).fillRoundedRect(-230, -110, 460, 220, 30);
      g.fillStyle(0xfef08a).fillCircle(-120, 0, 52);
      g.fillStyle(0x1e293b).fillCircle(-96, -18, 46);
      const words = this.add
        .text(50, -24, 'おやすみなさい', { fontFamily: 'sans-serif', fontSize: '40px', color: '#ffffff', fontStyle: 'bold' })
        .setOrigin(0.5);
      const sub = this.add
        .text(50, 34, 'また あしたね', { fontFamily: 'sans-serif', fontSize: '28px', color: '#cbd5e1' })
        .setOrigin(0.5);
      const zzz = this.add.text(-70, -86, 'Z z z', { fontFamily: 'sans-serif', fontSize: '26px', color: '#fef08a', fontStyle: 'bold' });
      panel.add([g, words, sub, zzz]);
      keep(panel);
      if (!animate) panel.setAlpha(1);
      else this.tweens.add({ targets: panel, alpha: 1, delay: 4600, duration: 600 });
      this.tweens.add({ targets: zzz, y: zzz.y - 8, alpha: 0.4, duration: 1200, yoyo: true, repeat: -1 });
    });

    if (animate) {
      rawSay('みんな おうちに かえるよ', true);
      this.time.delayedCall(5200, () => {
        if (this.sleeping) rawSay('みんな おやすみ。また あしたね', true);
      });
    }
  }

  /** 動物たちが目をつぶって眠る。ゆっくり息をして、頭の上に Z z z が のぼっていく */
  private sleepAnimals(animate: boolean, keep: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    let n = 0;
    for (const [i, sprite] of this.buildingSprites) {
      const t = this.tiles[i];
      if (t?.building !== 'animal') continue;
      const c = center(i % COLS, Math.floor(i / COLS));
      // 1匹ずつ、少しずらして眠る
      const at = animate ? 3000 + (n++ % 8) * 250 : 0;
      const sleep = () => {
        if (!this.sleeping || !sprite.active) return;
        this.tweens.killTweensOf(sprite);
        sprite.setTexture(sleepKey(t.animal ?? 'a-elephant')).setPosition(c.x, c.y + 6).setScale(ANIMAL_SCALE);
        this.tweens.add({ targets: sprite, scaleY: ANIMAL_SCALE * 1.04, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      };
      if (animate) this.time.delayedCall(at, sleep);
      else sleep();
      this.floatZs(c.x + 16, c.y - 16, at, keep);
    }
  }

  /** (x, y) から、Z z z が のぼっていく */
  private floatZs(x: number, y: number, at: number, keep: <T extends Phaser.GameObjects.GameObject>(o: T) => T): void {
    for (let k = 0; k < 3; k++) {
      const z = keep(
        this.add
          .text(x, y, k === 2 ? 'Z' : 'z', { fontFamily: 'sans-serif', fontSize: '26px', color: '#fef9c3', fontStyle: 'bold', stroke: '#1e293b', strokeThickness: 5 })
          .setOrigin(0.5)
          .setDepth(3004)
          .setAlpha(0),
      );
      // 小さく出て、右上へ のぼりながら大きくなって消える
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 3000,
        delay: at + 400 + k * 1000,
        repeat: -1,
        onUpdate: (tw) => {
          if (!z.active) return void tw.remove();
          const p = tw.getValue() ?? 0;
          z.setPosition(x + p * 20 + Math.sin(p * 6) * 3, y - p * 36)
            .setScale(0.45 + p * 0.6)
            .setAlpha(Math.min(1, p * 6, (1 - p) * 3));
        },
      });
    }
  }

  /** 眠ったまちをさわったとき。何をしても朝にはならない（朝にするのは保護者用の問題だけ。parentGate.ts） */
  private onSleepingDown(): void {
    if (this.time.now - this.sleepSaidAt > 4000) {
      this.sleepSaidAt = this.time.now;
      rawSay('みんな ねてるよ。また あしたね');
    }
  }

  /** 朝になる（保護者が保護者用の問題に答えたときと、開いたまま次の日になったとき） */
  private wakeUp(): void {
    hideWake();
    for (const o of this.nightObjs) o.destroy();
    this.nightObjs = [];
    for (const v of this.vehicles) {
      v.sprite.setAlpha(1);
      this.heads.get(v)?.setAlpha(1);
    }
    this.sleeping = false;
    this.endEvening();
    this.dayDate = today();
    this.missionsDone = 0;
    this.presentToday = false;
    this.stampedToday = false; // すぐあとに giveTodaysStamp でわたす
    for (const c of this.hand) delete c.gift;
    this.renderAllCards();
    townQuiet = false;
    this.drawSunMeter();
    // 眠っていた動物の、息をする動きを止める
    this.tweens.killTweensOf([...this.buildingSprites.values()]);
    // 日付が変わっていたら、畑が育つ。動物も目をあける
    this.redrawMap();
    this.save();
    sfx.fanfare();
    say('おはよう！', true);
  }

  /** 星のボタンか、その下の「もんだい」の札をさわったか */
  private hitMission(px: number, py: number): boolean {
    if (Phaser.Math.Distance.Between(px, py, MISSION.x, MISSION.y) <= MISSION.r + 10) return true;
    return Math.abs(px - MISSION.x) <= 56 && py >= MISSION.y + MISSION.r && py <= MISSION.y + MISSION.r + 44;
  }

  /** 星のボタンはいつでも押せる。カードが1枚もないときは揺らして知らせる */
  private updateMissionButton(): void {
    if (!this.missionBtn) return;
    const empty = this.hand.length === 0;
    const active = this.missionBtn.getData('active') === true;
    if (empty === active) return;
    this.missionBtn.setData('active', empty);
    this.tweens.killTweensOf(this.missionBtn);
    this.missionBtn.setScale(1).setAngle(0);
    if (empty) {
      this.tweens.add({ targets: this.missionBtn, scale: 1.12, angle: 8, duration: 500, yoyo: true, repeat: -1 });
    }
  }

  private openMission(grow?: Dir): void {
    this.select(null, false);
    this.input.enabled = false;
    const unlocked = unlockedTypes(growCount(this.tiles));
    let plan: MissionType[];
    if (grow) {
      plan = growPlan(unlocked, this.graduated);
    } else {
      const type = nextMissionType(this.lastMission, unlocked);
      this.lastMission = type;
      plan = Array(QUESTIONS_PER_MISSION).fill(type);
    }
    // その日の最後の問題をクリアしたら、プレゼント。まちを広げる問題なら、次の なかまの建物と車も
    const daily = this.missionsDone === MISSIONS_PER_DAY - 1 ? this.todaysPresent() : null;
    const gift = this.mergePresents(grow ? this.growPresent() : null, daily);
    const start: MissionStart = {
      present: gift?.present,
      plan,
      // 広げる問題は、いまの段より1段上（いちばん上の段まで）
      levelOf: (type) => Math.min(levelCap(type, this.progress), this.progress[type].level + (grow ? 1 : 0)),
      harder: !!grow,
      onGrow: grow
        ? () => {
            townQuiet = false;
            this.input.enabled = true;
            if (gift) this.takePresent(gift, !!daily);
            this.grow(grow);
            this.countMission(true);
          }
        : undefined,
      rewards: grow ? [] : rewardChoices(this.tiles, this.missingForIncident()),
      onAnswer: (type, firstTry, level) => {
        logAnswer(this.quizLog, type, level, firstTry, this.dayDate);
        this.progress[type] = recordAnswer(this.progress[type], firstTry, levelCap(type, this.progress));
        // 広げる問題で、いちばん上の段をクリアしたら卒業（もう広げる問題には出ない）
        if (grow && level >= MAX_LEVELS[type] && !this.graduated.includes(type)) this.graduated.push(type);
        this.save();
        return this.progress[type];
      },
      onReward: (kinds) => {
        townQuiet = false;
        // ストックに足して、いちばん上に見せる（乗り物がいちばん上、おまけの道・線路がその下）
        for (const kind of [...kinds].reverse()) this.hand = addToStock(this.hand, kind);
        // きょうのプレゼントがあれば、そのさらに上に入れる
        if (gift) this.takePresent(gift);
        this.page = 0;
        this.renderAllCards();
        this.renderCard(0, true);
        // ごほうびより前の手を「もどす」とカードが消えてしまうので、ここで区切る
        this.history = [];
        this.undoBtn.setAlpha(0.4);
        this.input.enabled = true;
        this.refreshCards();
        this.countMission();
        this.save();
      },
      onClose: () => {
        townQuiet = false;
        this.input.enabled = true;
      },
    };
    sfx.select();
    townQuiet = true;
    this.scene.launch('mission', start);
    // どの終わり方でも、問題の画面がなくなったら まちの音を戻す
    this.scene.get('mission').events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      townQuiet = false;
    });
  }

  // ───────────────────────── カード置き場のページ

  /** 見えている枠（0〜3）にあるカード */
  private slotCard(slot: number): HandCard | null {
    return this.hand[this.page * SLOTS + slot] ?? null;
  }

  private pageCount(): number {
    return Math.max(1, Math.ceil(this.hand.length / SLOTS));
  }

  private renderAllCards(): void {
    for (let i = 0; i < SLOTS; i++) this.renderCard(i, false);
    this.updatePageButtons();
  }

  private createPageButtons(): void {
    const make = (pos: { x: number; y: number }, up: boolean) => {
      const g = this.add.graphics();
      g.fillStyle(0x000000, 0.1).fillRoundedRect(-PAGE_W / 2 + 3, -PAGE_H / 2 + 4, PAGE_W, PAGE_H, 22);
      g.fillStyle(0xffffff).fillRoundedRect(-PAGE_W / 2, -PAGE_H / 2, PAGE_W, PAGE_H, 22);
      g.fillStyle(0x3b82f6);
      if (up) g.fillTriangle(-20, 10, 20, 10, 0, -12);
      else g.fillTriangle(-20, -10, 20, -10, 0, 12);
      return this.add.container(pos.x, pos.y, [g]).setDepth(1000);
    };
    this.pageUpBtn = make(PAGE_UP, true);
    this.pageDownBtn = make(PAGE_DOWN, false);
  }

  /** カードが4種類より多いときだけ、上下の矢印を出す */
  private updatePageButtons(): void {
    if (!this.pageUpBtn) return;
    const many = this.pageCount() > 1;
    this.pageUpBtn.setVisible(many).setAlpha(this.page > 0 ? 1 : 0.35);
    this.pageDownBtn.setVisible(many).setAlpha(this.page < this.pageCount() - 1 ? 1 : 0.35);
  }

  private turnPage(delta: number): void {
    const next = this.page + delta;
    if (next < 0 || next >= this.pageCount()) {
      sfx.soft();
      return;
    }
    this.page = next;
    this.select(null, false);
    this.renderAllCards();
    this.refreshCards();
    sfx.select();
  }

  private hitPageButton(px: number, py: number, pos: { x: number; y: number }): boolean {
    return this.pageCount() > 1 && Math.abs(px - pos.x) <= PAGE_W / 2 + 10 && Math.abs(py - pos.y) <= PAGE_H / 2 + 8;
  }

  private hasValidTile(card: HandCard): boolean {
    return this.tiles.some((t) => canPlaceInTown(card.kind, this.tiles, t, this.vehicles.length, undefined, card.skin));
  }

  // ───────────────────────── 小物

  private createUndoButton(): void {
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.12).fillCircle(3, 5, UNDO.r);
    g.fillStyle(0xffffff).fillCircle(0, 0, UNDO.r);
    g.lineStyle(9, 0x3b82f6);
    g.beginPath();
    g.arc(0, 4, 20, Phaser.Math.DegToRad(-200), Phaser.Math.DegToRad(30), false);
    g.strokePath();
    // 矢印の先
    const ax = Math.cos(Phaser.Math.DegToRad(-200)) * 20;
    const ay = 4 + Math.sin(Phaser.Math.DegToRad(-200)) * 20;
    g.fillStyle(0x3b82f6).fillTriangle(ax - 14, ay - 2, ax + 8, ay - 2, ax - 3, ay + 16);
    this.undoBtn = this.add.container(UNDO.x, UNDO.y, [g]).setDepth(1000).setAlpha(0.4);
  }

  private cardAt(px: number, py: number): number | null {
    for (let i = 0; i < SLOTS; i++) {
      if (Math.abs(px - CARD_X) <= CARD_W / 2 + 10 && Math.abs(py - cardY(i)) <= CARD_H / 2 + 10) return i;
    }
    return null;
  }

  /** 画面の点が地図の窓の中か */
  private inView(px: number, py: number): boolean {
    return px >= MAP_X && px < MAP_X + VIEW_W && py >= MAP_Y && py < MAP_Y + VIEW_H;
  }

  /** 画面の点 → 世界の点 */
  private toWorld(px: number, py: number): { x: number; y: number } {
    return { x: px - MAP_X + this.mapCam.scrollX, y: py - MAP_Y + this.mapCam.scrollY };
  }

  /** 世界の点 → 画面の点 */
  private toScreen(p: { x: number; y: number }): { x: number; y: number } {
    return { x: p.x - this.mapCam.scrollX + MAP_X, y: p.y - this.mapCam.scrollY + MAP_Y };
  }

  /** 画面の点の下にあるマス（窓の外や、まだ広げていない所なら null） */
  private tileAt(px: number, py: number): { x: number; y: number; i: number } | null {
    if (!this.inView(px, py)) return null;
    const w = this.toWorld(px, py);
    const x = Math.floor((w.x - MAP_X) / TILE);
    const y = Math.floor((w.y - MAP_Y) / TILE);
    return inBounds(x, y) && !this.tiles[idx(x, y)].off ? { x, y, i: idx(x, y) } : null;
  }

  private spinEffect(x: number, y: number): void {
    const c = center(x, y);
    const badge = this.add.image(c.x, c.y, 'rotate').setDepth(1500).setScale(0.6).setAlpha(0.9);
    this.tweens.add({
      targets: badge,
      angle: 90,
      scale: 0.9,
      alpha: 0,
      duration: 380,
      onComplete: () => badge.destroy(),
    });
  }

  private popIn(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container): void {
    // もとの大きさ（動物は小さめに描いている）まで、ぽんと大きくなる
    const to = obj.scale;
    obj.setScale(to * 0.2);
    this.tweens.add({ targets: obj, scale: to, duration: 320, ease: 'Back.easeOut' });
  }

  /** 動物が、ぴょんと はねる */
  private hop(obj: Phaser.GameObjects.Image): void {
    this.tweens.killTweensOf(obj);
    const base = obj.getData('baseY') ?? obj.y;
    obj.setData('baseY', base).setY(base).setScale(ANIMAL_SCALE);
    this.tweens.add({ targets: obj, y: base - 22, duration: 180, ease: 'Quad.easeOut', yoyo: true, repeat: 1 });
    this.tweens.add({ targets: obj, scaleX: ANIMAL_SCALE * 1.12, scaleY: ANIMAL_SCALE * 0.92, duration: 90, yoyo: true, repeat: 3 });
  }

  // ───────────────────────── 畑

  /** 実がなった畑を、ときどき きらっと光らせて知らせる */
  private tickCrops(dt: number): void {
    this.glintTimer -= dt;
    if (this.glintTimer > 0) return;
    this.glintTimer = 5;
    const ripe = this.tiles.map((_, i) => i).filter((i) => this.isRipe(i));
    if (!ripe.length) return;
    const i = Phaser.Utils.Array.GetRandom(ripe);
    this.sparkle(i % COLS, Math.floor(i / COLS));
  }

  private isRipe(i: number): boolean {
    const t = this.tiles[i];
    return t.building === 'crop' && cropStage(t, this.dayDate) === 2;
  }

  /** 実がなった畑のマスから とる。畑は芽にもどって、また育つ。to があれば、とれた物はそこへ飛んでいく（トラクター） */
  private harvest(i: number, to?: Phaser.GameObjects.Image): void {
    const t = this.tiles[i];
    const crop = cropOf(t.crop);
    t.cropDay = this.dayDate;
    const c = center(i % COLS, Math.floor(i / COLS));
    const plant = this.buildingSprites.get(i);
    if (plant) {
      this.tweens.killTweensOf(plant);
      plant.setTexture(`${crop.key}-0`).setScale(CROP_SCALE);
      this.popIn(plant);
    }
    if (crop.pull) {
      // 土から すぽっと抜ける
      sfx.pull();
      for (let k = 0; k < 8; k++) {
        const dirt = this.add.circle(c.x + (k - 3.5) * 7, c.y + 26, 4 + (k % 3), 0x7f5232).setDepth(1499);
        this.tweens.add({ targets: dirt, x: c.x + (k - 3.5) * 16, y: c.y - 10 - (k % 3) * 12, duration: 200, delay: 160, ease: 'Quad.easeOut', yoyo: true, onComplete: () => dirt.destroy() });
      }
    } else {
      sfx.pop();
      this.sparkle(i % COLS, Math.floor(i / COLS));
    }
    const item = this.add.image(c.x, c.y + (crop.pull ? 24 : 6), crop.key).setScale(crop.pull ? 0.34 : 0.12).setDepth(1500);
    this.tweens.chain({
      targets: item,
      tweens: [
        { y: c.y - 34, scale: 0.5, duration: 380, delay: crop.pull ? 140 : 0, ease: 'Back.easeOut' },
        to
          ? { x: () => to.x, y: () => to.y - 30, scale: 0.12, duration: 350, delay: 250, ease: 'Quad.easeIn' }
          : { y: c.y - 80, alpha: 0, duration: 450, delay: 900 },
      ],
      onComplete: () => item.destroy(),
    });
    this.save();
  }

  /** まだ育っている畑に、水をあげる（育つ速さは変わらない。あげなくても枯れない） */
  private waterCrop(i: number, sprite: Phaser.GameObjects.Image): void {
    const c = center(i % COLS, Math.floor(i / COLS));
    sfx.water();
    say('おおきく なあれ');
    for (let k = 0; k < 12; k++) {
      const x = c.x + ((k * 37) % 84) - 42;
      const drop = this.add.ellipse(x, c.y - 58, 5, 10, 0x38bdf8).setDepth(1500);
      this.tweens.add({ targets: drop, y: c.y + 28, duration: 380, delay: k * 45, ease: 'Quad.easeIn', onComplete: () => drop.destroy() });
    }
    this.tweens.killTweensOf(sprite);
    sprite.setScale(CROP_SCALE);
    this.tweens.add({ targets: sprite, scaleY: CROP_SCALE * 1.1, scaleX: CROP_SCALE * 0.95, duration: 160, delay: 350, yoyo: true, repeat: 1 });
  }

  /** トラクターが通ったマスのとなりで、実がなっている畑をぜんぶ とる */
  private tractorHarvest(v: Vehicle): void {
    const ripe = DIRS.map(([dx, dy]) => [v.x + dx, v.y + dy])
      .filter(([x, y]) => inBounds(x, y))
      .map(([x, y]) => idx(x, y))
      .filter((i) => this.isRipe(i));
    if (!ripe.length) return;
    v.wait = 1;
    for (const i of ripe) this.harvest(i, v.sprite);
    // 録音は1つずつなので「。」で区切る
    say(ripe.map((i) => `${cropOf(this.tiles[i].crop).name}！`).join('。'));
  }

  private bounce(obj: Phaser.GameObjects.Image | Phaser.GameObjects.Container): void {
    this.tweens.killTweensOf(obj);
    obj.setScale(1);
    this.tweens.add({ targets: obj, scaleX: 1.18, scaleY: 0.86, duration: 110, yoyo: true, repeat: 1 });
  }

  private wiggle(obj: Phaser.GameObjects.Container): void {
    this.tweens.killTweensOf(obj);
    obj.angle = 0;
    this.tweens.add({ targets: obj, angle: 4, duration: 70, yoyo: true, repeat: 3, onComplete: () => (obj.angle = 0) });
  }

  private sparkle(x: number, y: number): void {
    const c = center(x, y);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const star = this.add.circle(c.x, c.y, 6, 0xfde047).setDepth(1500);
      this.tweens.add({
        targets: star,
        x: c.x + Math.cos(a) * 55,
        y: c.y + Math.sin(a) * 55,
        alpha: 0,
        scale: 0.3,
        duration: 450,
        onComplete: () => star.destroy(),
      });
    }
  }
}
