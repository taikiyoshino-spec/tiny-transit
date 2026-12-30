// ミッションの問題づくりと、難しさの自動調整。描画には依存しない。

import { englishQuestion, isEnglish } from './english';
import { makeRoadMaze, type RoadMaze } from './roadMaze';

export type MissionType =
  | 'color'
  | 'count'
  | 'shadow'
  | 'english' // 英語：のりもの
  | 'enAnimal' // 英語：どうぶつ
  | 'enVeg' // 英語：やさい
  | 'diff'
  | 'pair'
  | 'match'
  | 'size'
  | 'pattern'
  | 'order'
  | 'half'
  | 'sound'
  | 'maze' // せんたどり（前は「めいろ」という名前だった。記録が残っているので、キーはそのまま）
  | 'road'; // めいろ：道を指でなぞる

/**
 * 問題の種類は、まちを広げるたびに3つくらいずつふえる（はじめは4つ）。
 * 広げた回数が n 回なら、UNLOCK_TIERS の 0〜n 番目までが出る
 */
export const UNLOCK_TIERS: MissionType[][] = [
  ['color', 'count', 'shadow', 'road'],
  ['english', 'diff', 'enAnimal', 'pair'],
  ['match', 'enVeg', 'size', 'pattern'],
  ['order', 'half', 'sound'],
  ['maze'],
];
export const MISSION_TYPES: MissionType[] = UNLOCK_TIERS.flat();

/** 広げた回数 grows のときに出る種類（開放した順） */
export function unlockedTypes(grows: number): MissionType[] {
  return UNLOCK_TIERS.slice(0, grows + 1).flat();
}

export const GROW_QUESTIONS = 6;

/**
 * まちを広げるときの問題の並び。まだ「卒業」していない種類のうち、新しく開放したものから3種類を選び、
 * 2問ずつ（2種類なら3問ずつ…）で6問にする。卒業していない種類がなければ空（問題なしで広がる）
 */
export function growPlan(unlocked: MissionType[], graduated: MissionType[]): MissionType[] {
  const left = unlocked.filter((t) => !graduated.includes(t));
  // 新しく開放した段から先に。同じ段の中は開放した順
  const tierOf = (t: MissionType) => UNLOCK_TIERS.findIndex((tier) => tier.includes(t));
  const chosen = [...left].sort((a, b) => tierOf(b) - tierOf(a)).slice(0, 3);
  if (!chosen.length) return [];
  return Array.from({ length: GROW_QUESTIONS }, (_, i) => chosen[i % chosen.length]);
}
export const MAX_LEVEL = 5;
export const MAX_LEVELS: Record<MissionType, number> = {
  color: 5,
  count: 5,
  shadow: 5,
  english: 5,
  enAnimal: 5,
  enVeg: 5,
  diff: 5,
  pair: 5,
  match: 5,
  size: 5,
  pattern: 5,
  order: 5,
  half: 5,
  sound: 5,
  maze: 5,
  road: 5,
};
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
  // あとから足した種類は、いちばんやさしい段から始める
  const first = (): Progress => ({ level: 1, streak: 0, misses: 0 });
  return {
    color: p(),
    count: p(),
    shadow: p(),
    english: first(),
    enAnimal: first(),
    enVeg: first(),
    diff: first(),
    pair: first(),
    match: first(),
    size: first(),
    pattern: first(),
    order: first(),
    half: first(),
    sound: first(),
    maze: first(),
    road: first(),
  };
}

/** いま進める、いちばん上の段。英語の やさいの4段目からは動物の名前も使うので、どうぶつが3段目を終わるまで待つ */
export function levelCap(type: MissionType, progress: Progresses): number {
  return type === 'enVeg' && progress.enAnimal.level < 4 ? 3 : MAX_LEVELS[type];
}

/**
 * 1問ごとの結果で難しさを変える。
 * 1回目で続けて3問正解 → 1段上げる。続けて2回まちがえる → 1段下げる。
 */
export function recordAnswer(p: Progress, firstTry: boolean, max = MAX_LEVEL): Progress {
  if (firstTry) {
    const streak = p.streak + 1;
    if (streak >= 3 && p.level < max) return { level: p.level + 1, streak: 0, misses: 0 };
    return { ...p, streak, misses: 0 };
  }
  const misses = p.misses + 1;
  if (misses >= 2 && p.level > 1) return { level: p.level - 1, streak: 0, misses: 0 };
  return { ...p, streak: 0, misses };
}

// ───────────────────────── 問題の形

/** 選択肢に描くもの */
// scale: 絵の大きさ（おおきさくらべ）。half: 左か右の半分だけ描く（はんぶんパズル）。
// quarter: 4つに分けた1まいだけ描く（0 左上・1 右上・2 左下・3 右下）
export type Choice =
  | { kind: 'vehicle'; vehicle: 'car' | 'bus'; color: number; scale?: number; half?: 'left' | 'right' } // 色つきの車・バス
  | { kind: 'number'; n: number } // 数（点と数字）
  | { kind: 'thing'; key: string; scale?: number; half?: 'left' | 'right'; quarter?: number } // 乗り物・建物の絵
  // 2つの絵を組み合わせた場面。ride：1つめが2つめに乗る、hold：1つめが2つめを持つ、pair：ならぶ
  | { kind: 'scene'; pose: 'ride' | 'hold' | 'pair'; keys: [string, string] }
  | { kind: 'group'; key: string; n: number; size?: 'big' | 'small'; color?: number }; // 同じ絵が n こ

export type SoundName = 'honk' | 'busbell' | 'train' | 'police' | 'ambulance' | 'firebell';

export type Prompt =
  | { kind: 'color'; color: number; vehicle?: 'car' | 'bus' } // vehicle があれば「あかい バス」のように2つの条件
  // n: 答えの数。arriving: あとから来る台数、leaving: とちゅうで帰る台数（n には入らない）。どちらも 0 なら数えるだけ
  | { kind: 'count'; key: string; n: number; arriving: number; leaving: number }
  // cloud: 一部が雲でかくれる。turn: まわす角度。also: 重なっている もうひとつの かげ
  | { kind: 'shadow'; key: string; cloud?: boolean; turn?: number; also?: string }
  | { kind: 'peep'; key: string } // のぞきあな：動く まるい窓から、絵の一部だけが見える
  | { kind: 'listen' } // 英語を聞いて選ぶ（絵のヒントは出さない）
  | { kind: 'diff'; items: Choice[] } // まちがいさがし：上がお手本。下の選択肢は1つだけちがう
  | { kind: 'pair' } // ペアさがし：選択肢の中から、同じ絵を2つ選ぶ
  | { kind: 'match'; key: string } // なかまさがし：この絵のなかま（乗り物と建物）を選ぶ
  | { kind: 'odd' } // なかまはずれ：選択肢だけを見る
  | { kind: 'pattern'; items: Choice[]; gap: number } // じゅんばん：並びの gap 番目（0から）の「？」に入るものを選ぶ。items は「？」を除いた並び
  | { kind: 'size' } // おおきさくらべ：選択肢だけを見る
  | { kind: 'order'; keys: string[]; back: boolean } // なんばんめ：左がうしろ、右がまえ。back なら「うしろ」の札も出す
  | { kind: 'half'; item: Choice } // はんぶんパズル：左半分が見えている
  | { kind: 'quarter'; key: string; gap: number } // 4つに分けた絵の、gap 番目がぬけている
  | { kind: 'sound'; sounds: SoundName[] } // おとあて：音を聞いて乗り物を選ぶ。2つあれば続けて鳴らす
  | { kind: 'maze'; keys: string[]; to: number[]; colored: boolean; wiggle: number } // せんたどり：上の乗り物 i から下の選択肢 to[i] へ線がつながる
  | { kind: 'road'; maze: RoadMaze; vehicle: string; friend: string }; // めいろ：選択肢はなく、車を指でおうちまで連れていく

export interface Question {
  type: MissionType;
  prompt: Prompt;
  say: string;
  en?: string; // 日本語のあとに英語で読む問題文
  // en のうち、強く・ゆっくり読んで、画面に大きく出すことば（色と乗り物の名前）
  enKey?: Array<{ text: string }>;
  enAnswer?: string; // 正解したときに英語で読む名前（「Fire engine!」など）
  // ── 英語の問題（english.ts）だけで使う
  intro?: boolean; // say のすぐあとに、英語の名前を読んで教える
  hint?: string; // はじめから出す かげの絵
  lateHint?: string; // 1回まちがえたら出す かげの絵
  retry?: string[]; // まちがえたときに、ゆっくり読みなおす言葉
  enPlain?: boolean; // enAnswer を、ふつうの速さで読む（文のとき）
  words?: string[]; // 覚えた数をかぞえる言葉
  choices: Choice[];
  answer: number; // choices の何番目が正解か
  pair?: [number, number]; // ペアさがしの正解（この2つをどちらも選ぶ）
  seq?: number[]; // この順番に、ぜんぶさわる
  flip?: boolean; // はじめに絵を見せてから、うらがえす（おぼえてめくる）
  rows?: number; // 選択肢を何段に並べるか（ふだんは1段）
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
// 英語で聞く色（まぎらわしい みずいろ・しろ・くろ は使わない）
const EN_COLORS: Record<string, string> = {
  red: 'red',
  blue: 'blue',
  yellow: 'yellow',
  green: 'green',
  orange: 'orange',
  pink: 'pink',
  purple: 'purple',
};
const EN_VEHICLE = { car: 'car', bus: 'bus' } as const;

/** 5段目：英語で「Where is the red car?」のように聞く。半分は「Where is the blue bus?」と車・バスも聞き分ける */
function englishColorQuestion(): Question {
  const vehicle = pick(['car', 'bus'] as const);
  const both = Math.random() < 0.5;
  if (!both) {
    const [target, ...others] = pickDistinct(Object.keys(EN_COLORS), 4);
    const { list, answer } = arrange(target, others);
    return {
      type: 'color',
      prompt: { kind: 'listen' },
      say: 'えいごで きくよ',
      en: `Where is the ${EN_COLORS[target]} ${EN_VEHICLE[vehicle]}?`,
      enKey: [{ text: EN_COLORS[target] }, { text: EN_VEHICLE[vehicle] }],
      enAnswer: `${EN_COLORS[target]} ${EN_VEHICLE[vehicle]}!`,
      choices: list.map((c) => ({ kind: 'vehicle', vehicle, color: COLORS[c].value })),
      answer,
    };
  }
  const [target, other] = pickDistinct(Object.keys(EN_COLORS), 2);
  const otherVehicle = vehicle === 'car' ? 'bus' : 'car';
  const right = { kind: 'vehicle', vehicle, color: COLORS[target].value } as const;
  const { list, answer } = arrange<Choice>(right, [
    { kind: 'vehicle', vehicle: otherVehicle, color: COLORS[target].value },
    { kind: 'vehicle', vehicle, color: COLORS[other].value },
    { kind: 'vehicle', vehicle: otherVehicle, color: COLORS[other].value },
  ]);
  return {
    type: 'color',
    prompt: { kind: 'listen' },
    say: 'えいごで きくよ',
    en: `Where is the ${EN_COLORS[target]} ${EN_VEHICLE[vehicle]}?`,
    enKey: [{ text: EN_COLORS[target] }, { text: EN_VEHICLE[vehicle] }],
    enAnswer: `${EN_COLORS[target]} ${EN_VEHICLE[vehicle]}!`,
    choices: list,
    answer,
  };
}
const BASIC = ['red', 'blue', 'yellow', 'green'];
const ALL = Object.keys(COLORS);
const VEHICLE_NAME = { car: 'くるま', bus: 'バス' } as const;

function colorQuestion(level: number): Question {
  if (level >= 5) return englishColorQuestion();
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

/** 5段目：ひき算。3〜7台いて、1〜3台が帰る。のこりは1台から */
function leavingQuestion(): Question {
  const thing = pick(COUNT_THINGS);
  const before = 3 + rand(5);
  const leaving = 1 + rand(Math.min(3, before - 1));
  const n = before - leaving;
  const { list, answer } = arrange(n, [n - 1, n + 1, n + 2].filter((m) => m >= 1).slice(0, 2));
  return {
    type: 'count',
    prompt: { kind: 'count', key: thing.key, n, arriving: 0, leaving },
    say: `${thing.name}が ${before}だい います。${leaving}だい かえったよ。のこりは なんだい？`,
    choices: list.map((m) => ({ kind: 'number', n: m })),
    answer,
  };
}

function countQuestion(level: number): Question {
  if (level === 5) return leavingQuestion();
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
    prompt: { kind: 'count', key: thing.key, n, arriving, leaving: 0 },
    say: arriving
      ? `${thing.name}が ${before}だい います。もう ${arriving}だい きたよ。ぜんぶで なんだい？`
      : `${thing.name}は なんだい いるかな？`,
    choices: list.map((m) => ({ kind: 'number', n: m })),
    answer,
  };
}

// ───────────────────────── かげ

// かげの形が にている なかま。この中からだけ選択肢を出すと、よく見ないと分からない
// （かげにすると ほとんど同じになる絵どうしは、同じ組に入れない）
const SHADOW_GROUPS = [
  ['fire', 'v-ladder', 'v-articladder', 'v-chemical', 'v-tanker', 'v-command'],
  ['v-doubledecker', 'v-opentop', 'v-bonnet', 'v-amphibus', 'v-articulated'],
  ['car', 'v-minipato', 'v-policetow', 'v-command', 'v-tanker'],
  ['a-lion', 'a-zebra', 'a-hippo', 'a-elephant', 'a-giraffe', 'a-polarbear'],
  ['a-gorilla', 'a-monkey', 'a-panda', 'a-penguin', 'a-koala'],
];

/**
 * 1段目：雲で一部がかくれた かげ。2段目：にた形だけの4択。3段目：動く まるい窓から一部だけ見える。
 * 4段目：2つ重なった かげを、2つとも選ぶ。5段目：さかさまや横向きの かげ。
 */
function shadowQuestion(level: number): Question {
  const [group, second] = pickDistinct(SHADOW_GROUPS, 2);
  // 2・5段目は にた形だけ。ほかは、にた形とちがう形を半分ずつ
  const same = level === 2 || level === 5;
  const things = same ? pickDistinct(group, 4) : pickDistinct(group, 2);
  while (things.length < 4) {
    const key = pick(second);
    if (!things.includes(key)) things.push(key);
  }
  const target = things[0];
  if (level === 4) {
    const also = things[2];
    const keys = shuffle(things);
    const a = keys.indexOf(target);
    return {
      type: 'shadow',
      prompt: { kind: 'shadow', key: target, also },
      say: 'かげが かさなって いるよ。かくれて いるのは どれと どれかな？',
      choices: keys.map((key) => ({ kind: 'thing', key })),
      answer: a,
      pair: [a, keys.indexOf(also)],
    };
  }
  const { list, answer } = arrange(target, things.slice(1));
  return {
    type: 'shadow',
    prompt:
      level === 3
        ? { kind: 'peep', key: target }
        : { kind: 'shadow', key: target, cloud: level === 1, turn: level === 5 ? pick([90, 180, 180, 270]) : 0 },
    say:
      level === 1
        ? 'くもに かくれた かげは どれかな？'
        : level === 3
          ? 'まるい まどから みえて いるのは どれかな？'
          : level === 5
            ? 'くるりん！ ひっくりかえった かげは どれかな？'
            : 'よく みてね。この かげは どれかな？',
    choices: list.map((key) => ({ kind: 'thing', key })),
    answer,
  };
}

// ───────────────────────── まちがいさがし

const DIFF_THINGS = ['car', 'bus', 'train', 'fire', 'ambulance', 'police', 'house', 'tree'];
const sameChoice = (a: Choice, b: Choice) => JSON.stringify(a) === JSON.stringify(b);

/**
 * 上のお手本と下の絵で、1つだけちがうところをさがす。
 * 1段目：3つのうち1つが別の物。2段目：4つで同じ。3段目：4台の車・バスで1台だけ色がちがう。
 * 4段目：5台で、似た色になっているか、同じ色のまま車とバスが入れかわっている。
 * 5段目：4段目と同じ5台で、ちがうところが2つ。両方さわる
 */
function diffQuestion(level: number): Question {
  const n = level === 1 ? 3 : level >= 4 ? 5 : 4;
  let items: Choice[];
  const spots = pickDistinct(Array.from({ length: n }, (_, i) => i), level === 5 ? 2 : 1);
  let change: (c: Choice) => Choice;
  if (level <= 2) {
    const keys = pickDistinct(DIFF_THINGS, n);
    items = keys.map((key) => ({ kind: 'thing', key }));
    change = () => ({ kind: 'thing', key: pick(DIFF_THINGS.filter((k) => !keys.includes(k))) });
  } else {
    const colors = level === 3 ? BASIC : ALL;
    items = Array.from({ length: n }, () => ({ kind: 'vehicle', vehicle: pick(['car', 'bus'] as const), color: COLORS[pick(colors)].value }) as Choice);
    change = (c) => {
      const it = c as Extract<Choice, { kind: 'vehicle' }>;
      const name = Object.keys(COLORS).find((k) => COLORS[k].value === it.color)!;
      // 色はそのままで、車とバスが入れかわる
      if (level >= 4 && Math.random() < 0.4) return { ...it, vehicle: it.vehicle === 'car' ? 'bus' : 'car' };
      const near = level >= 4 ? (COLORS[name].similar ?? []) : [];
      const pool = near.length ? near : colors.filter((k) => k !== name);
      return { ...it, color: COLORS[pick(pool)].value };
    };
  }
  const choices = items.map((c, i) => (spots.includes(i) ? change(c) : c));
  // 念のため、ちがう所が ちゃんとちがっているか確かめる
  if (spots.some((i) => sameChoice(choices[i], items[i]))) return diffQuestion(level);
  return {
    type: 'diff',
    prompt: { kind: 'diff', items },
    say: level === 5 ? 'ちがう ところが ふたつ あるよ。どこと どこかな？' : 'うえと したで ちがう ところは どこかな？',
    choices,
    answer: spots[0],
    pair: level === 5 ? [spots[0], spots[1]] : undefined,
  };
}

// ───────────────────────── ペアさがし

/**
 * 並んだ絵の中から、同じものを2つさがす。
 * 1段目：4まい（乗り物や建物）。2段目：6まい。3段目：6台の色ちがいの車。
 * 4段目：8台。車とバス、似た色がまざっている。
 * 5段目：6まいを見せてから うらがえす。覚えておいて、同じ2まいを めくる
 */
function pairQuestion(level: number): Question {
  const n = level === 1 ? 4 : level === 4 ? 8 : 6;
  let distinct: Choice[];
  if (level <= 2 || level === 5) {
    distinct = pickDistinct(DIFF_THINGS, n - 1).map((key) => ({ kind: 'thing', key }));
  } else if (level === 3) {
    const vehicle = pick(['car', 'bus'] as const);
    distinct = pickDistinct(ALL, n - 1).map((c) => ({ kind: 'vehicle', vehicle, color: COLORS[c].value }));
  } else {
    // ペアと同じ色のバス、似た色の車などを まぜて、よく見ないと分からないようにする
    const target = pick(ALL.filter((c) => COLORS[c].similar));
    const v = pick(['car', 'bus'] as const);
    const other = v === 'car' ? 'bus' : 'car';
    const list: Choice[] = [
      { kind: 'vehicle', vehicle: v, color: COLORS[target].value },
      { kind: 'vehicle', vehicle: other, color: COLORS[target].value },
      ...(COLORS[target].similar ?? []).map((c): Choice => ({ kind: 'vehicle', vehicle: v, color: COLORS[c].value })),
    ];
    while (list.length < n - 1) {
      const c: Choice = { kind: 'vehicle', vehicle: pick(['car', 'bus'] as const), color: COLORS[pick(ALL)].value };
      if (!list.some((x) => sameChoice(x, c))) list.push(c);
    }
    distinct = list.slice(0, n - 1);
  }
  const twin = distinct[0];
  const choices = shuffle([...distinct, { ...twin }]);
  const a = choices.findIndex((c) => sameChoice(c, twin));
  const b = choices.findIndex((c, i) => i !== a && sameChoice(c, twin));
  return {
    type: 'pair',
    prompt: { kind: 'pair' },
    say: level === 5 ? 'えを よく おぼえてね。くるっと かくれるよ' : level >= 3 ? 'おなじ いろの おなじ のりものを ふたつ さがしてね' : 'おなじ えを ふたつ さがしてね',
    choices,
    answer: a,
    pair: [a, b],
    rows: n > 4 ? 2 : 1,
    flip: level === 5,
  };
}

// ───────────────────────── なかまさがし

// 乗り物と、その乗り物の建物
const MATCH: Array<{ v: string; b: string; vName: string; bName: string; ask: string }> = [
  { v: 'police', b: 'policestation', vName: 'パトカー', bName: 'けいさつしょ', ask: 'パトカーは どこに かえるかな？' },
  { v: 'fire', b: 'firestation', vName: 'しょうぼうしゃ', bName: 'しょうぼうしょ', ask: 'しょうぼうしゃは どこに かえるかな？' },
  { v: 'ambulance', b: 'hospital', vName: 'きゅうきゅうしゃ', bName: 'びょういん', ask: 'きゅうきゅうしゃは どこへ いくかな？' },
  { v: 'train', b: 'station-h', vName: 'でんしゃ', bName: 'えき', ask: 'でんしゃが とまる ところは どれかな？' },
  { v: 'bus', b: 'busstop', vName: 'バス', bName: 'バスてい', ask: 'バスが とまる ところは どれかな？' },
  { v: 'car', b: 'parking', vName: 'くるま', bName: 'ちゅうしゃじょう', ask: 'くるまを とめる ところは どれかな？' },
];
// まぎらわしい組み合わせ（救急車は消防署にもいる）は、まちがいの選択肢に出さない
const ALSO: Record<string, string[]> = { ambulance: ['firestation'], firestation: ['ambulance'] };

/**
 * 乗り物と、その乗り物の建物を組み合わせる。
 * 1〜3段目：乗り物を見て、建物を2・3・4つから選ぶ。4段目：半分は逆に、建物を見て乗り物を4つから選ぶ。
 * 5段目：なかまはずれ（oddQuestion）
 */
function matchQuestion(level: number): Question {
  if (level === 5) return oddQuestion();
  const n = level === 1 ? 2 : level === 2 ? 3 : 4;
  const m = pick(MATCH);
  const reverse = level >= 4 && Math.random() < 0.5;
  const key = reverse ? m.b : m.v;
  const answerKey = reverse ? m.v : m.b;
  const pool = MATCH.map((x) => (reverse ? x.v : x.b)).filter((k) => k !== answerKey && !(ALSO[key] ?? []).includes(k));
  const others = pickDistinct(pool, n - 1);
  const { list, answer } = arrange(answerKey, others);
  return {
    type: 'match',
    prompt: { kind: 'match', key },
    say: reverse ? `${m.bName}に くる のりものは どれかな？` : m.ask,
    choices: list.map((k) => ({ kind: 'thing', key: k })),
    answer,
  };
}

// なかまの組。同じ列の組どうしを混ぜて、3つと1つにする
const ODD_GROUPS: string[][][] = [
  // ちがう種類のもの
  [
    ['a-lion', 'a-elephant', 'a-panda', 'a-giraffe', 'a-zebra', 'a-penguin'],
    ['c-carrot', 'c-tomato', 'c-eggplant', 'c-corn', 'c-pumpkin', 'c-cabbage'],
    ['car', 'bus', 'train', 'fire', 'ambulance', 'police'],
  ],
  // はたらく車のなかま（よく見ないと分からない）
  [
    ['fire', 'v-ladder', 'v-chemical', 'v-tanker', 'v-rescue'],
    ['police', 'v-minipato', 'v-policetow'],
    ['ambulance', 'v-superambulance', 'v-babyambulance'],
    ['v-doubledecker', 'v-highwaybus', 'v-opentop', 'v-bonnet'],
  ],
];

/** なかまさがしの5段目：同じなかまの3つと、ちがうなかまの1つ。ちがう1つを選ぶ */
function oddQuestion(): Question {
  const [same, other] = pickDistinct(pick(ODD_GROUPS), 2);
  const { list, answer } = arrange(pick(other), pickDistinct(same, 3));
  return {
    type: 'match',
    prompt: { kind: 'odd' },
    say: 'なかまじゃ ないのは どれかな？',
    choices: list.map((key) => ({ kind: 'thing', key })),
    answer,
  };
}

// ───────────────────────── おおきさくらべ

const SIZE_THINGS = [
  { key: 'car', name: 'くるま' },
  { key: 'bus', name: 'バス' },
  { key: 'fire', name: 'しょうぼうしゃ' },
  { key: 'ambulance', name: 'きゅうきゅうしゃ' },
  { key: 'police', name: 'パトカー' },
  { key: 'house', name: 'おうち' },
  { key: 'tree', name: 'き' },
];

/**
 * 同じ絵を大きさを変えて並べ、いちばん大きい（小さい）ものを選ぶ。
 * 1段目：2つで大きさがかなりちがう。2段目：3つ。3段目：4つ。4段目：4つで大きさが近い。
 * 5段目：4つを、小さい（大きい）順に ぜんぶさわる
 */
function sizeQuestion(level: number): Question {
  const scales = {
    1: [1, 0.5],
    2: [1, 0.72, 0.46],
    3: [1, 0.8, 0.62, 0.46],
    4: [1, 0.88, 0.77, 0.66],
    5: [1, 0.8, 0.62, 0.46],
  }[level]!;
  const thing = pick(SIZE_THINGS);
  // 1段目は「おおきい」だけ。2段目からは「ちいさい」も聞く
  const big = level === 1 || Math.random() < 0.5;
  if (level === 5) {
    const mixed = shuffle(scales);
    const seq = (big ? scales : [...scales].reverse()).map((s) => mixed.indexOf(s));
    return {
      type: 'size',
      prompt: { kind: 'size' },
      say: big ? 'おおきい じゅんに さわってね' : 'ちいさい じゅんに さわってね',
      choices: mixed.map((scale) => ({ kind: 'thing', key: thing.key, scale })),
      answer: seq[0],
      seq,
    };
  }
  const target = big ? scales[0] : scales[scales.length - 1];
  const { list, answer } = arrange(
    target,
    scales.filter((s) => s !== target),
  );
  return {
    type: 'size',
    prompt: { kind: 'size' },
    say: `いちばん ${big ? 'おおきい' : 'ちいさい'} ${thing.name}は どれかな？`,
    choices: list.map((scale) => ({ kind: 'thing', key: thing.key, scale })),
    answer,
  };
}

// ───────────────────────── じゅんばん（くりかえしの きまり）

const PATTERN_THINGS = ['car', 'bus', 'train', 'fire', 'ambulance', 'police', 'tree', 'house'];

/**
 * 「あか・あお・あか・あお・？」のような並びの続きを選ぶ。
 * 1段目：AB のくりかえしを2択。2段目：色ちがいの車で AB、3択。3段目：ABC のくりかえし、3択。
 * 4段目：AAB や ABB のくりかえしを、色と形（車・バス）の両方で見る4択。
 * 5段目：並びの途中の「？」を当てる4択。ABC か、4段目と同じ AAB・ABB
 */
function patternQuestion(level: number): Question {
  const middle = level === 5;
  let units: Choice[];
  let rule: number[];
  let others: Choice[];
  if (level === 1) {
    units = pickDistinct(PATTERN_THINGS, 2).map((key): Choice => ({ kind: 'thing', key }));
    rule = [0, 1];
    others = [];
  } else if (level === 2) {
    const vehicle = pick(['car', 'bus'] as const);
    const [a, b, c] = pickDistinct(BASIC, 3);
    units = [a, b].map((col): Choice => ({ kind: 'vehicle', vehicle, color: COLORS[col].value }));
    rule = [0, 1];
    others = [{ kind: 'vehicle', vehicle, color: COLORS[c].value }];
  } else if (level === 3 || (middle && Math.random() < 0.5)) {
    const things = pickDistinct(PATTERN_THINGS, 4).map((key): Choice => ({ kind: 'thing', key }));
    units = things.slice(0, 3);
    rule = [0, 1, 2];
    others = middle ? [things[3]] : [];
  } else {
    const [a, b] = pickDistinct(BASIC, 2);
    const va = pick(['car', 'bus'] as const);
    const vb = va === 'car' ? 'bus' : 'car';
    units = [
      { kind: 'vehicle', vehicle: va, color: COLORS[a].value },
      { kind: 'vehicle', vehicle: vb, color: COLORS[b].value },
    ];
    rule = pick([
      [0, 0, 1],
      [0, 1, 1],
    ]);
    // 色だけ、形だけ合っているもの
    others = [
      { kind: 'vehicle', vehicle: vb, color: COLORS[a].value },
      { kind: 'vehicle', vehicle: va, color: COLORS[b].value },
    ];
  }
  // 見せる長さ：くりかえしが2回より少し多いくらい
  const shown = level === 1 ? 4 : level >= 4 ? 6 : 5;
  const seq = Array.from({ length: shown + 1 }, (_, i) => units[rule[i % rule.length]]);
  // 途中を当てるときは、前にもうしろにも2つ以上の絵が見える所を「？」にする
  const gap = middle ? pick([2, 3, 4]) : shown;
  const right = seq[gap];
  const wrong = [...units.filter((u) => !sameChoice(u, right)), ...others];
  const { list, answer } = arrange(right, wrong);
  return {
    type: 'pattern',
    prompt: { kind: 'pattern', items: seq.filter((_, i) => i !== gap), gap },
    say: middle ? 'あいだに はいるのは どれかな？' : 'つぎに くるのは どれかな？',
    choices: list,
    answer,
  };
}

// ───────────────────────── なんばんめ

const ORDER_THINGS = [
  { key: 'car', name: 'くるま' },
  { key: 'bus', name: 'バス' },
  { key: 'fire', name: 'しょうぼうしゃ' },
  { key: 'ambulance', name: 'きゅうきゅうしゃ' },
  { key: 'police', name: 'パトカー' },
  { key: 'train', name: 'でんしゃ' },
];
/** なんばんめの5段目：目じるしの車の、ひとつ まえ か ひとつ うしろ を選ぶ */
function besideQuestion(): Question {
  const things = pickDistinct(ORDER_THINGS, 5); // things[0] がいちばん うしろ（左）
  const front = Math.random() < 0.5;
  const at = front ? rand(4) : 1 + rand(4);
  const target = things[at + (front ? 1 : -1)].key;
  const { list, answer } = arrange(
    target,
    things.filter((t, i) => i !== at && t.key !== target).map((t) => t.key),
  );
  return {
    type: 'order',
    prompt: { kind: 'order', keys: things.map((t) => t.key), back: true },
    say: `${things[at].name}の ひとつ ${front ? 'まえ' : 'うしろ'}は どれかな？`,
    choices: list.map((key) => ({ kind: 'thing', key })),
    answer,
  };
}

const ORDINAL = ['', 'いちばん まえ', 'まえから 2ばんめ', 'まえから 3ばんめ', 'まえから 4ばんめ'];

/**
 * 右を向いて1列に並んだ乗り物の、何番目かを選ぶ（右がまえ）。
 * 1段目：3台で「いちばん まえ」、2択。2段目：4台で まえから1〜2ばんめ、3択。
 * 3段目：4台で まえから2〜3ばんめ か いちばん うしろ、4択。4段目：5台で うしろから2〜3ばんめ か まえから3〜4ばんめ、4択。
 * 5段目：5台で「バスの ひとつ うしろ」のように、ほかの車を目じるしにする。4択
 */
function orderQuestion(level: number): Question {
  if (level === 5) return besideQuestion();
  const n = level === 1 ? 3 : level === 4 ? 5 : 4;
  const keys = pickDistinct(ORDER_THINGS.map((t) => t.key), n); // keys[0] がいちばん うしろ（左）
  let fromFront: number; // まえから なんばんめ（1 がいちばん まえ）
  let words: string;
  if (level === 1) {
    fromFront = 1;
    words = ORDINAL[1];
  } else if (level === 2) {
    fromFront = 1 + rand(2);
    words = ORDINAL[fromFront];
  } else if (level === 3) {
    const r = rand(3);
    fromFront = r === 2 ? n : 2 + r;
    words = r === 2 ? 'いちばん うしろ' : ORDINAL[fromFront];
  } else if (Math.random() < 0.5) {
    const fromBack = 2 + rand(2);
    fromFront = n + 1 - fromBack;
    words = `うしろから ${fromBack}ばんめ`;
  } else {
    fromFront = 3 + rand(2);
    words = ORDINAL[fromFront];
  }
  const target = keys[n - fromFront];
  const nChoices = level === 1 ? 2 : level === 2 ? 3 : 4;
  // まちがいの選択肢は、となりにいる乗り物から先に
  const pos = n - fromFront;
  const near = [pos - 1, pos + 1, pos - 2, pos + 2, pos - 3, pos + 3, pos - 4, pos + 4].filter((p) => p >= 0 && p < n).map((p) => keys[p]);
  const { list, answer } = arrange(target, near.slice(0, nChoices - 1));
  return {
    type: 'order',
    prompt: { kind: 'order', keys, back: level >= 3 },
    say: `${words}の のりものは どれかな？`,
    choices: list.map((key) => ({ kind: 'thing', key })),
    answer,
  };
}

// ───────────────────────── はんぶんパズル

const HALF_THINGS = ['car', 'bus', 'train', 'fire', 'ambulance', 'police', 'house', 'tree'];
// 4つに分けても、どこにも絵が ちゃんとある動物（左上は、しっぽや空だけになりやすいので ぬかない）
const QUARTER_ANIMALS = ['a-elephant', 'a-lion', 'a-panda', 'a-zebra', 'a-hippo', 'a-gorilla', 'a-penguin', 'a-koala', 'a-monkey', 'a-polarbear'];

/** はんぶんパズルの5段目。まちがいは、ほかの動物の同じ場所が2まいと、同じ動物のちがう場所が1まい */
function quarterQuestion(): Question {
  const [key, ...others] = pickDistinct(QUARTER_ANIMALS, 3);
  const [gap, elsewhere] = pickDistinct([1, 2, 3], 2);
  const { list, answer } = arrange<Choice>({ kind: 'thing', key, quarter: gap }, [
    ...others.map((k): Choice => ({ kind: 'thing', key: k, quarter: gap })),
    { kind: 'thing', key, quarter: elsewhere },
  ]);
  return {
    type: 'half',
    prompt: { kind: 'quarter', key, gap },
    say: 'ぬけて いるのは どれかな？',
    choices: list,
    answer,
  };
}

const HALF_CARS = ['car', 'bus', 'fire', 'ambulance', 'police'];

/**
 * 左半分だけ見えている絵の、右半分を選ぶ。
 * 1段目：2択（形がかなりちがう）。2段目：3択。3段目：車のなかまだけで4択。
 * 4段目：色つきの車・バスで、色と形の両方を見る4択。
 * 5段目：動物の絵を4つに分けて、ぬけた1まいを選ぶ4択
 */
function halfQuestion(level: number): Question {
  if (level === 5) return quarterQuestion();
  if (level === 4) {
    const target = pick(BASIC);
    const vehicle = pick(['car', 'bus'] as const);
    const otherV = vehicle === 'car' ? 'bus' : 'car';
    const near = pick(COLORS[target].similar ?? BASIC.filter((c) => c !== target));
    const right: Choice = { kind: 'vehicle', vehicle, color: COLORS[target].value, half: 'right' };
    const { list, answer } = arrange<Choice>(right, [
      { kind: 'vehicle', vehicle, color: COLORS[near].value, half: 'right' },
      { kind: 'vehicle', vehicle: otherV, color: COLORS[target].value, half: 'right' },
      { kind: 'vehicle', vehicle: otherV, color: COLORS[near].value, half: 'right' },
    ]);
    return {
      type: 'half',
      prompt: { kind: 'half', item: { ...right, half: 'left' } },
      say: 'のこりの はんぶんは どれかな？',
      choices: list,
      answer,
    };
  }
  const pool = level === 3 ? HALF_CARS : HALF_THINGS;
  const n = level === 1 ? 2 : level === 2 ? 3 : 4;
  const target = pick(pool);
  // 1段目は、乗り物なら建物を、建物なら乗り物をまちがいにして、ちがいを大きくする
  const building = (k: string) => k === 'house' || k === 'tree';
  const rest = pool.filter((k) => k !== target && (level > 1 || building(k) !== building(target)));
  const { list, answer } = arrange(target, pickDistinct(rest, n - 1));
  return {
    type: 'half',
    prompt: { kind: 'half', item: { kind: 'thing', key: target, half: 'left' } },
    say: 'のこりの はんぶんは どれかな？',
    choices: list.map((key) => ({ kind: 'thing', key, half: 'right' })),
    answer,
  };
}

// ───────────────────────── おとあて

const SOUND_THINGS: Array<{ key: string; sound: SoundName; siren: boolean }> = [
  { key: 'car', sound: 'honk', siren: false },
  { key: 'bus', sound: 'busbell', siren: false },
  { key: 'train', sound: 'train', siren: false },
  { key: 'police', sound: 'police', siren: true },
  { key: 'ambulance', sound: 'ambulance', siren: true },
  { key: 'fire', sound: 'firebell', siren: true },
];

/**
 * 音を聞いて、どの乗り物かを選ぶ。
 * 1段目：2択。2段目：3択。3段目：4択。4段目：サイレンの3台（パトカー・きゅうきゅうしゃ・しょうぼうしゃ）を聞き分ける4択。
 * 5段目：音が2つ続けて鳴る。鳴った順に2台をさわる
 */
function soundQuestion(level: number): Question {
  if (level === 5) {
    const four = pickDistinct(SOUND_THINGS, 4);
    const mixed = shuffle(four);
    const seq = [mixed.indexOf(four[0]), mixed.indexOf(four[1])];
    return {
      type: 'sound',
      prompt: { kind: 'sound', sounds: [four[0].sound, four[1].sound] },
      say: 'おとが ふたつ なるよ。なった じゅんに さわってね',
      choices: mixed.map((t) => ({ kind: 'thing', key: t.key })),
      answer: seq[0],
      seq,
    };
  }
  const n = level === 1 ? 2 : level === 2 ? 3 : 4;
  const target = level === 4 ? pick(SOUND_THINGS.filter((t) => t.siren)) : pick(SOUND_THINGS);
  const rest = SOUND_THINGS.filter((t) => t !== target);
  const others =
    level === 4 ? [...rest.filter((t) => t.siren), ...pickDistinct(rest.filter((t) => !t.siren), 1)] : pickDistinct(rest, n - 1);
  const { list, answer } = arrange(target, others);
  return {
    type: 'sound',
    prompt: { kind: 'sound', sounds: [target.sound] },
    say: 'この おとは どの のりもの かな？',
    choices: list.map((t) => ({ kind: 'thing', key: t.key })),
    answer,
  };
}

// ───────────────────────── せんたどり

const MAZE_VEHICLES = [
  { key: 'car', name: 'くるま' },
  { key: 'bus', name: 'バス' },
  { key: 'fire', name: 'しょうぼうしゃ' },
  { key: 'ambulance', name: 'きゅうきゅうしゃ' },
  { key: 'police', name: 'パトカー' },
];
const MAZE_PLACES = ['house', 'shop', 'hospital', 'policestation', 'firestation', 'parking', 'tree'];

/**
 * 上に並んだ乗り物から下の建物へ、線がつながっている。たずねた乗り物が着く建物を選ぶ。
 * 1段目：2本で色ちがいの線。2段目：3本で色ちがい。3段目：3本で同じ色。4段目：4本で同じ色、くねくね。
 * 5段目：5本で同じ色、くねくね
 */
function mazeQuestion(level: number): Question {
  const n = level === 1 ? 2 : level >= 4 ? level : 3;
  const vehicles = pickDistinct(MAZE_VEHICLES, n);
  const places = pickDistinct(MAZE_PLACES, n);
  const t = rand(n);
  // 線のつながり先。たずねる乗り物は、まっすぐ下にはつながらないようにする
  let to = shuffle(Array.from({ length: n }, (_, i) => i));
  while (to[t] === t) to = shuffle(to);
  return {
    type: 'maze',
    prompt: { kind: 'maze', keys: vehicles.map((v) => v.key), to, colored: level <= 2, wiggle: level >= 4 ? 2 : level === 3 ? 1 : 0 },
    say: `${vehicles[t].name}は どこに つくかな？ せんを ゆびで たどってね`,
    choices: places.map((key) => ({ kind: 'thing', key })),
    answer: to[t],
  };
}

// ───────────────────────── めいろ（道を指でなぞる）

const ROAD_FRIENDS = ['p-boy-0', 'p-girl-0', 'p-dog-0'];

/**
 * 車を指でなぞって、おうちまで連れていく。道の形は roadMaze.ts。
 * 1段目：一本道。2段目：行き止まりが1つ。3段目：2つ。4段目：広い迷路。
 * 5段目：広い迷路で、とちゅうの おともだちを乗せてから おうちへ
 */
function roadQuestion(level: number): Question {
  const v = pick(MAZE_VEHICLES);
  return {
    type: 'road',
    prompt: { kind: 'road', maze: makeRoadMaze(level), vehicle: v.key, friend: pick(ROAD_FRIENDS) },
    say: level === 5 ? 'おともだちを のせてから、おうちへ いこう。みちを ゆびで なぞってね' : `${v.name}を おうちまで つれていってね。みちを ゆびで なぞってね`,
    choices: [],
    answer: 0,
  };
}

// 前の問題の答え。同じ場所・同じ答えが続かないように覚えておく
let lastPos = -1; // 前の問題で、正解が何番目だったか（問題の種類に関係なく）
const lastAnswer: Partial<Record<MissionType, string>> = {}; // 種類ごとの、前の正解の中身

/** 正解の中身を、くらべられる文字にする（数の問題なら数、色の問題なら色と乗り物） */
function answerKey(q: Question): string {
  if (q.prompt.kind === 'road') return q.prompt.vehicle;
  return JSON.stringify(q.pair ? q.choices[q.pair[0]] : q.choices[q.answer]);
}

/**
 * 問題を作る。正解の場所が前の問題と同じになったり、同じ種類で前と同じ答えになったりしたら、作りなおす。
 * （ランダムだけだと、同じ場所が何回も続くことがあるため）
 */
export function makeQuestion(type: MissionType, level: number): Question {
  let q = makeQuestionOnce(type, level);
  for (let tries = 0; tries < 40; tries++) {
    const samePos = q.choices.length > 1 && q.answer === lastPos;
    const sameAnswer = answerKey(q) === lastAnswer[type];
    if (!samePos && !sameAnswer) break;
    q = makeQuestionOnce(type, level);
  }
  if (q.choices.length) lastPos = q.answer;
  lastAnswer[type] = answerKey(q);
  return q;
}

function makeQuestionOnce(type: MissionType, level: number): Question {
  const lv = Math.max(1, Math.min(MAX_LEVELS[type], level));
  if (type === 'size') return sizeQuestion(lv);
  if (type === 'pattern') return patternQuestion(lv);
  if (type === 'order') return orderQuestion(lv);
  if (type === 'half') return halfQuestion(lv);
  if (type === 'sound') return soundQuestion(lv);
  if (type === 'maze') return mazeQuestion(lv);
  if (type === 'road') return roadQuestion(lv);
  if (type === 'diff') return diffQuestion(lv);
  if (type === 'pair') return pairQuestion(lv);
  if (type === 'match') return matchQuestion(lv);
  if (isEnglish(type)) return englishQuestion(type, lv);
  if (type === 'color') return colorQuestion(lv);
  if (type === 'count') return countQuestion(lv);
  return shadowQuestion(lv);
}

/** 次のミッションの種類（開放した種類の中を、前回と同じにならないように順番に回す） */
export function nextMissionType(last: MissionType | null, unlocked: MissionType[] = MISSION_TYPES): MissionType {
  const i = last ? unlocked.indexOf(last) : -1;
  if (i < 0) return pick(unlocked);
  return unlocked[(i + 1) % unlocked.length];
}

export const PRAISE = ['やったね！', 'せいかい！', 'すごいね！', 'よく できたね！'];
