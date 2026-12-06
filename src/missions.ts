// ミッションの問題づくりと、難しさの自動調整。描画には依存しない。

export type MissionType = 'color' | 'count' | 'shadow' | 'english' | 'diff' | 'pair' | 'match';
export const MISSION_TYPES: MissionType[] = ['color', 'count', 'shadow', 'english', 'diff', 'pair', 'match'];
export const MAX_LEVEL = 4;
// 色だけは5段目がある（英語で色と乗り物を聞く）
export const MAX_LEVELS: Record<MissionType, number> = { color: 5, count: 4, shadow: 4, english: 4, diff: 4, pair: 4, match: 4 };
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
  // 英語は聞き取りなので、いちばんやさしい段から始める
  // 新しい種類（英語・まちがいさがし・ペア・なかま）は、いちばんやさしい段から始める
  const first = (): Progress => ({ level: 1, streak: 0, misses: 0 });
  return { color: p(), count: p(), shadow: p(), english: first(), diff: first(), pair: first(), match: first() };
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
export type Choice =
  | { kind: 'vehicle'; vehicle: 'car' | 'bus'; color: number } // 色つきの車・バス
  | { kind: 'number'; n: number } // 数（点と数字）
  | { kind: 'thing'; key: string }; // 乗り物・建物の絵

export type Prompt =
  | { kind: 'color'; color: number; vehicle?: 'car' | 'bus' } // vehicle があれば「あかい バス」のように2つの条件
  | { kind: 'count'; key: string; n: number; arriving: number } // arriving: あとから来る台数（0 ならたし算ではない）
  | { kind: 'shadow'; key: string; cloud: boolean } // cloud: 一部が雲でかくれる
  | { kind: 'listen' } // 英語を聞いて選ぶ（絵のヒントは出さない）
  | { kind: 'diff'; items: Choice[] } // まちがいさがし：上がお手本。下の選択肢は1つだけちがう
  | { kind: 'pair' } // ペアさがし：選択肢の中から、同じ絵を2つ選ぶ
  | { kind: 'match'; key: string }; // なかまさがし：この絵のなかま（乗り物と建物）を選ぶ

export interface Question {
  type: MissionType;
  prompt: Prompt;
  say: string;
  en?: string; // 日本語のあとに英語で読む問題文
  enAnswer?: string; // 正解したときに英語で読む名前（「Fire engine!」など）
  choices: Choice[];
  answer: number; // choices の何番目が正解か
  pair?: [number, number]; // ペアさがしの正解（この2つをどちらも選ぶ）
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

// ───────────────────────── えいご（乗り物・はたらく車の名前）

const EN_THINGS: Array<{ key: string; en: string; work: boolean }> = [
  { key: 'car', en: 'car', work: false },
  { key: 'bus', en: 'bus', work: false },
  { key: 'train', en: 'train', work: false },
  { key: 'fire', en: 'fire engine', work: true },
  { key: 'ambulance', en: 'ambulance', work: true },
  { key: 'police', en: 'police car', work: true },
];

/**
 * 英語で名前を聞いて、絵から選ぶ。
 * 1段目は2つ、2段目は3つ、3段目は4つから。4段目は、はたらく車（Fire engine など）だけを聞き、選択肢もはたらく車を多くする。
 */
function englishQuestion(level: number): Question {
  const n = level === 1 ? 2 : level === 2 ? 3 : 4;
  const pool = level >= 4 ? EN_THINGS.filter((t) => t.work) : EN_THINGS;
  const target = pick(pool);
  const rest = EN_THINGS.filter((t) => t !== target);
  // 4段目は、ほかの はたらく車2つと、ふつうの乗り物1つ
  const others = level >= 4 ? [...rest.filter((t) => t.work), ...pickDistinct(rest.filter((t) => !t.work), 1)] : pickDistinct(rest, n - 1);
  const { list, answer } = arrange(target, others);
  return {
    type: 'english',
    prompt: { kind: 'listen' },
    say: target.work ? 'はたらく くるまを えいごで きくよ' : 'えいごで きくよ',
    en: `Where is the ${target.en}?`,
    enAnswer: `${target.en}!`,
    choices: list.map((t) => ({ kind: 'thing', key: t.key })),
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
 */
function diffQuestion(level: number): Question {
  const n = level === 1 ? 3 : level === 4 ? 5 : 4;
  let items: Choice[];
  const j = rand(n);
  let changed: Choice;
  if (level <= 2) {
    const keys = pickDistinct(DIFF_THINGS, n);
    items = keys.map((key) => ({ kind: 'thing', key }));
    changed = { kind: 'thing', key: pick(DIFF_THINGS.filter((k) => !keys.includes(k))) };
  } else {
    const colors = level === 3 ? BASIC : ALL;
    items = Array.from({ length: n }, () => ({ kind: 'vehicle', vehicle: pick(['car', 'bus'] as const), color: COLORS[pick(colors)].value }) as Choice);
    const it = items[j] as Extract<Choice, { kind: 'vehicle' }>;
    const name = Object.keys(COLORS).find((c) => COLORS[c].value === it.color)!;
    if (level === 4 && Math.random() < 0.4) {
      // 色はそのままで、車とバスが入れかわる
      changed = { ...it, vehicle: it.vehicle === 'car' ? 'bus' : 'car' };
    } else {
      const near = level === 4 ? (COLORS[name].similar ?? []) : [];
      const pool = (near.length ? near : colors.filter((c) => c !== name)).filter((c) => c !== name);
      changed = { ...it, color: COLORS[pick(pool)].value };
    }
  }
  const choices = items.map((c, i) => (i === j ? changed : c));
  // 念のため、ちがいがちゃんと1つになっているか確かめる
  if (sameChoice(choices[j], items[j])) return diffQuestion(level);
  return {
    type: 'diff',
    prompt: { kind: 'diff', items },
    say: 'うえと したで ちがう ところは どこかな？',
    choices,
    answer: j,
  };
}

// ───────────────────────── ペアさがし

/**
 * 並んだ絵の中から、同じものを2つさがす。
 * 1段目：4まい（乗り物や建物）。2段目：6まい。3段目：6台の色ちがいの車。
 * 4段目：8台。車とバス、似た色がまざっている。
 */
function pairQuestion(level: number): Question {
  const n = level === 1 ? 4 : level === 4 ? 8 : 6;
  let distinct: Choice[];
  if (level <= 2) {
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
    say: level >= 3 ? 'おなじ いろの おなじ のりものを ふたつ さがしてね' : 'おなじ えを ふたつ さがしてね',
    choices,
    answer: a,
    pair: [a, b],
    rows: n > 4 ? 2 : 1,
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
 */
function matchQuestion(level: number): Question {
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

export function makeQuestion(type: MissionType, level: number): Question {
  const lv = Math.max(1, Math.min(MAX_LEVELS[type], level));
  if (type === 'diff') return diffQuestion(lv);
  if (type === 'pair') return pairQuestion(lv);
  if (type === 'match') return matchQuestion(lv);
  if (type === 'english') return englishQuestion(lv);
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
