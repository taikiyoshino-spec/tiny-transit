// ミッションの問題づくりと、難しさの自動調整。描画には依存しない。

export type MissionType = 'color' | 'count' | 'shadow';
export const MISSION_TYPES: MissionType[] = ['color', 'count', 'shadow'];
export const MAX_LEVEL = 4;
export const START_LEVEL = 2; // もうすぐ4歳なので真ん中あたりから
export const QUESTIONS_PER_MISSION = 3;

export interface Progress {
  level: number;
  streak: number; // 1回目で続けて正解した数
  misses: number; // 続けてまちがえた数
}

export type Progresses = Record<MissionType, Progress>;

export function defaultProgress(): Progresses {
  const p = (): Progress => ({ level: START_LEVEL, streak: 0, misses: 0 });
  return { color: p(), count: p(), shadow: p() };
}

/**
 * 1問ごとの結果で難しさを変える。
 * 1回目で続けて3問正解 → 1段上げる。続けて2回まちがえる → 1段下げる。
 */
export function recordAnswer(p: Progress, firstTry: boolean): Progress {
  if (firstTry) {
    const streak = p.streak + 1;
    if (streak >= 3 && p.level < MAX_LEVEL) return { level: p.level + 1, streak: 0, misses: 0 };
    return { ...p, streak, misses: 0 };
  }
  const misses = p.misses + 1;
  if (misses >= 2 && p.level > 1) return { level: p.level - 1, streak: 0, misses: 0 };
  return { ...p, streak: 0, misses };
}

// ───────────────────────── 問題の形

/** 選択肢に描くもの */
export type Choice =
  | { kind: 'vehicle'; vehicle: 'car' | 'bus'; color: number } // 色つきの車・バス
  | { kind: 'number'; n: number } // 数（点と数字）
  | { kind: 'thing'; key: string }; // 乗り物・建物の絵

export type Prompt =
  | { kind: 'color'; color: number; vehicle?: 'car' | 'bus' } // vehicle があれば「あかい バス」のように2つの条件
  | { kind: 'count'; key: string; n: number; arriving: number } // arriving: あとから来る台数（0 ならたし算ではない）
  | { kind: 'shadow'; key: string; cloud: boolean }; // cloud: 一部が雲でかくれる

export interface Question {
  type: MissionType;
  prompt: Prompt;
  say: string;
  choices: Choice[];
  answer: number; // choices の何番目が正解か
}

// ───────────────────────── 道具

const rand = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(a: readonly T[]): T => a[rand(a.length)];
function shuffle<T>(a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
function pickDistinct<T>(a: readonly T[], n: number, must?: T): T[] {
  const rest = shuffle(a.filter((x) => x !== must));
  return must === undefined ? rest.slice(0, n) : [must, ...rest.slice(0, n - 1)];
}

/** 正解を入れて並べ替え、正解の位置を返す */
function arrange<T>(answer: T, others: T[]): { list: T[]; answer: number } {
  const list = shuffle([answer, ...others]);
  return { list, answer: list.indexOf(answer) };
}

// ───────────────────────── いろ

interface Color {
  name: string; // 「あかい」など、名詞の前につける形
  value: number;
  similar?: string[]; // まちがえやすい色（4歳向けの段で混ぜる）
}

const COLORS: Record<string, Color> = {
  red: { name: 'あかい', value: 0xef4444, similar: ['orange', 'pink'] },
  blue: { name: 'あおい', value: 0x3b82f6, similar: ['lightblue', 'purple'] },
  yellow: { name: 'きいろい', value: 0xfacc15, similar: ['orange'] },
  green: { name: 'みどりの', value: 0x22c55e, similar: ['lightblue'] },
  orange: { name: 'オレンジの', value: 0xf97316, similar: ['red', 'yellow'] },
  pink: { name: 'ピンクの', value: 0xf472b6, similar: ['red', 'purple'] },
  lightblue: { name: 'みずいろの', value: 0x7dd3fc, similar: ['blue'] },
  purple: { name: 'むらさきの', value: 0xa855f7, similar: ['blue', 'pink'] },
  white: { name: 'しろい', value: 0xffffff },
  black: { name: 'くろい', value: 0x334155 },
};
const BASIC = ['red', 'blue', 'yellow', 'green'];
const ALL = Object.keys(COLORS);
const VEHICLE_NAME = { car: 'くるま', bus: 'バス' } as const;

function colorQuestion(level: number): Question {
  const vehicle = pick(['car', 'bus'] as const);
  if (level <= 2) {
    // 2つ（3つ）の基本の色から選ぶ
    const n = level === 1 ? 2 : 3;
    const [target, ...others] = pickDistinct(BASIC, n);
    const { list, answer } = arrange(target, others);
    return {
      type: 'color',
      prompt: { kind: 'color', color: COLORS[target].value },
      say: `${COLORS[target].name} ${VEHICLE_NAME[vehicle]}は どれかな？`,
      choices: list.map((c) => ({ kind: 'vehicle', vehicle, color: COLORS[c].value })),
      answer,
    };
  }
  if (level === 3) {
    // 似た色をまぜた4つから選ぶ
    const target = pick(ALL.filter((c) => COLORS[c].similar));
    const similar = COLORS[target].similar ?? [];
    const others = [...similar.slice(0, 2), ...pickDistinct(ALL.filter((c) => c !== target && !similar.includes(c)), 3)].slice(0, 3);
    const { list, answer } = arrange(target, others);
    return {
      type: 'color',
      prompt: { kind: 'color', color: COLORS[target].value },
      say: `${COLORS[target].name} ${VEHICLE_NAME[vehicle]}は どれかな？`,
      choices: list.map((c) => ({ kind: 'vehicle', vehicle, color: COLORS[c].value })),
      answer,
    };
  }
  // 4段目：「あかい バス」のように、色と乗り物の2つを見る
  const [target, other] = pickDistinct(BASIC, 2);
  const otherVehicle = vehicle === 'car' ? 'bus' : 'car';
  const right = { kind: 'vehicle', vehicle, color: COLORS[target].value } as const;
  const { list, answer } = arrange<Choice>(right, [
    { kind: 'vehicle', vehicle: otherVehicle, color: COLORS[target].value },
    { kind: 'vehicle', vehicle, color: COLORS[other].value },
    { kind: 'vehicle', vehicle: otherVehicle, color: COLORS[other].value },
  ]);
  return {
    type: 'color',
    prompt: { kind: 'color', color: COLORS[target].value, vehicle },
    say: `${COLORS[target].name} ${VEHICLE_NAME[vehicle]}は どれかな？`,
    choices: list,
    answer,
  };
}

// ───────────────────────── かず

const COUNT_THINGS = [
  { key: 'car', name: 'くるま' },
  { key: 'bus', name: 'バス' },
  { key: 'fire', name: 'しょうぼうしゃ' },
  { key: 'ambulance', name: 'きゅうきゅうしゃ' },
];

function countQuestion(level: number): Question {
  const thing = pick(COUNT_THINGS);
  const ranges: Record<number, [number, number, number]> = {
    1: [1, 3, 2], // 最小, 最大, 選択肢の数
    2: [1, 5, 3],
    3: [3, 8, 3],
    4: [3, 7, 3],
  };
  const [lo, hi, nChoices] = ranges[level];
  // たし算（レベル4）は、はじめに 1〜4 台いて、あとから 1〜3 台来る。ぜんぶで 7 台まで
  const arriving = level === 4 ? 1 + rand(3) : 0;
  const before = level === 4 ? 1 + rand(Math.min(4, 7 - arriving)) : 0;
  const n = level === 4 ? before + arriving : lo + rand(hi - lo + 1);
  // まちがいの選択肢は、正解に近い数から選ぶ
  const near = [n - 1, n + 1, n - 2, n + 2].filter((m) => m >= 1 && m <= Math.max(hi, 3));
  const others = (level === 1 ? shuffle(near) : near).slice(0, nChoices - 1);
  const { list, answer } = arrange(n, others);
  return {
    type: 'count',
    prompt: { kind: 'count', key: thing.key, n, arriving },
    say: arriving
      ? `${thing.name}が ${before}だい います。もう ${arriving}だい きたよ。ぜんぶで なんだい？`
      : `${thing.name}は なんだい いるかな？`,
    choices: list.map((m) => ({ kind: 'number', n: m })),
    answer,
  };
}

// ───────────────────────── かげ

const SHADOW_THINGS = ['car', 'bus', 'train', 'fire', 'ambulance', 'house', 'tree'];

function shadowQuestion(level: number): Question {
  const n = level === 1 ? 2 : level === 2 ? 3 : 4;
  const [target, ...others] = pickDistinct(SHADOW_THINGS, n);
  const { list, answer } = arrange(target, others);
  return {
    type: 'shadow',
    prompt: { kind: 'shadow', key: target, cloud: level === 4 },
    say: level === 4 ? 'くもに かくれた かげは どれかな？' : 'この かげは どれかな？',
    choices: list.map((key) => ({ kind: 'thing', key })),
    answer,
  };
}

export function makeQuestion(type: MissionType, level: number): Question {
  const lv = Math.max(1, Math.min(MAX_LEVEL, level));
  if (type === 'color') return colorQuestion(lv);
  if (type === 'count') return countQuestion(lv);
  return shadowQuestion(lv);
}

/** 次のミッションの種類（前回と同じにならないように順番に回す） */
export function nextMissionType(last: MissionType | null): MissionType {
  if (!last) return pick(MISSION_TYPES);
  return MISSION_TYPES[(MISSION_TYPES.indexOf(last) + 1) % MISSION_TYPES.length];
}

export const PRAISE = ['やったね！', 'せいかい！', 'すごいね！', 'よく できたね！'];
