// 英語の問題：のりもの（english）・どうぶつ（enAnimal）・やさい（enVeg）の3種類。
// 1段目：日本語とかげの両方がヒント。2段目：かげだけ。3段目：耳だけ（まちがえると かげが出る）。
// 4段目：知っている言葉だけの短い文。5段目：大きさ・数・色のかけあわせ。
//
// 言葉は少しずつ増やす。覚えた言葉（1回目で2回正解）が1つ増えるたびに、新しい言葉が1つ加わる。
// 段が進んでいても、はじめての言葉は かならず1段目の形（日本語つき）で出す。

import { ANIMALS } from './animals';
import { CROPS } from './farm';
import type { Choice, Question } from './missions';

export type EnglishType = 'english' | 'enAnimal' | 'enVeg';
export const ENGLISH_TYPES: EnglishType[] = ['english', 'enAnimal', 'enVeg'];
export const isEnglish = (t: string): t is EnglishType => (ENGLISH_TYPES as string[]).includes(t);

interface Word {
  key: string; // 絵のキー
  ja: string;
  en: string;
  many: string; // 2つ以上のとき。数えにくい言葉（とうもろこし、絵が2本ある さつまいも）は空で、5段目には出さない
}

const animalJa = (key: string) => ANIMALS.find((a) => a.key === key)?.name ?? '';
const cropJa = (key: string) => CROPS.find((c) => c.key === key)?.name ?? '';
const word = (key: string, ja: string, en: string, many = `${en}s`): Word => ({ key, ja, en, many });

/** 出てくる順 */
export const WORDS: Record<EnglishType, Word[]> = {
  english: [
    word('bus', 'バス', 'bus', 'buses'),
    word('car', 'くるま', 'car'),
    word('train', 'でんしゃ', 'train'),
    word('fire', 'しょうぼうしゃ', 'fire engine'),
    word('police', 'パトカー', 'police car'),
    word('ambulance', 'きゅうきゅうしゃ', 'ambulance'),
  ],
  enAnimal: (
    [
      ['a-lion', 'lion'],
      ['a-panda', 'panda'],
      ['a-elephant', 'elephant'],
      ['a-penguin', 'penguin'],
      ['a-monkey', 'monkey'],
      ['a-giraffe', 'giraffe'],
      ['a-zebra', 'zebra'],
      ['a-koala', 'koala'],
      ['a-gorilla', 'gorilla'],
      ['a-hippo', 'hippo'],
      ['a-crocodile', 'crocodile'],
      ['a-flamingo', 'flamingo'],
      ['a-polarbear', 'polar bear'],
    ] as const
  ).map(([key, en]) => word(key, animalJa(key), en)),
  enVeg: (
    [
      ['c-carrot', 'carrot', 'carrots'],
      ['c-tomato', 'tomato', 'tomatoes'],
      ['c-pumpkin', 'pumpkin', 'pumpkins'],
      ['c-corn', 'corn', ''],
      ['c-strawberry', 'strawberry', 'strawberries'],
      ['c-watermelon', 'watermelon', 'watermelons'],
      ['c-eggplant', 'eggplant', 'eggplants'],
      ['c-cabbage', 'cabbage', 'cabbages'],
      ['c-sweetpotato', 'sweet potato', ''],
      ['c-daikon', 'white radish', 'white radishes'],
    ] as const
  ).map(([key, en, many]) => word(key, cropJa(key), en, many)),
};

const ALL_WORDS = Object.values(WORDS).flat();
/** 絵のキーから英語の名前。なければ undefined */
export const englishName = (key: string): string | undefined => ALL_WORDS.find((w) => w.key === key)?.en;

// ───────────────────────── 覚えた言葉

/** 言葉ごとの、1回目で正解した数。`step:種類` には、5段目で正解した数が入る */
export type EnglishScores = Record<string, number>;
let scores: EnglishScores = {};
export const englishScores = (): EnglishScores => scores;
export const setEnglishScores = (s: EnglishScores): void => {
  scores = { ...s };
};
const scoreOf = (key: string) => scores[key] ?? 0;

/** 問題に正解したとき。1回目で正解なら1つ増やし、まちがえていたら1つ減らす（ヒントが また出るようになる） */
export function learnWords(q: Question, firstTry: boolean): void {
  for (const key of q.words ?? []) scores[key] = Math.max(0, Math.min(99, scoreOf(key) + (firstTry ? 1 : -1)));
}

const FIRST_WORDS = 4;
/** いま出してよい言葉 */
function activeWords(type: EnglishType): Word[] {
  const all = WORDS[type];
  return all.slice(0, FIRST_WORDS + all.filter((w) => scoreOf(w.key) >= 2).length);
}

// ───────────────────────── 道具

const rand = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(a: readonly T[]): T => a[rand(a.length)];
function shuffle<T>(a: readonly T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}
/** 正解と、まちがいの候補から n 択にする。同じ絵は入れない */
function choicesOf(answer: Choice, others: Choice[], n: number): { choices: Choice[]; answer: number } {
  const list = [answer];
  for (const c of others) if (list.length < n && !list.some((x) => JSON.stringify(x) === JSON.stringify(c))) list.push(c);
  const choices = shuffle(list);
  return { choices, answer: choices.indexOf(answer) };
}
const a = (en: string) => (en === 'corn' ? 'some corn' : en === 'sweet potato' ? 'some sweet potatoes' : `${/^[aeiou]/.test(en) ? 'an' : 'a'} ${en}`);

// ───────────────────────── 1〜3段目：名前

function nameQuestion(type: EnglishType, target: Word, step: number): Question {
  const rest = shuffle(activeWords(type).filter((w) => w !== target));
  const thing = (w: Word): Choice => ({ kind: 'thing', key: w.key });
  return {
    type,
    prompt: { kind: 'listen' },
    say: step === 1 ? introWords(target) : 'えいごで きくよ',
    intro: step === 1,
    en: `Where is the ${target.en}?`,
    enKey: [{ text: target.en }],
    enAnswer: `${target.en}!`,
    hint: step <= 2 ? target.key : undefined,
    lateHint: step === 3 ? target.key : undefined,
    retry: [`${target.en}!`],
    words: [target.key],
    ...choicesOf(thing(target), rest.map(thing), step + 1),
  };
}
const introWords = (w: Word) => `${w.ja}は えいごで`;

// ───────────────────────── 4段目：短い文

const RIDES = WORDS.english.filter((w) => ['bus', 'car', 'train'].includes(w.key));
// やさいの文に出てくる動物（はじめに覚える5匹）
const EATERS = WORDS.enAnimal.slice(0, 5);

const sentence = {
  english: (x: Word, y: Word) => `The ${x.en} and the ${y.en}.`,
  enAnimal: (x: Word, y: Word) => `The ${x.en} is on the ${y.en}.`,
  enVeg: (x: Word, y: Word) => `The ${x.en} has ${a(y.en)}.`,
};
const POSE = { english: 'pair', enAnimal: 'ride', enVeg: 'hold' } as const;

function sentenceQuestion(type: EnglishType, known: Word[]): Question {
  const main = pick(known);
  const eaters = EATERS.filter((w) => scoreOf(w.key) >= 1);
  const firsts = type === 'enVeg' ? (eaters.length >= 2 ? eaters : EATERS) : known;
  const seconds = type === 'enAnimal' ? RIDES : known;
  const x = type === 'enVeg' ? pick(firsts) : main;
  const y = type === 'enVeg' ? main : pick(seconds.filter((w) => w !== x));
  const scene = (p: Word, q: Word): Choice => ({ kind: 'scene', pose: POSE[type], keys: [p.key, q.key] });
  // ちがうところは1か所だけ
  const otherX = pick(firsts.filter((w) => w !== x && w !== y));
  const otherY = pick(seconds.filter((w) => w !== x && w !== y));
  const en = sentence[type](x, y);
  return {
    type,
    prompt: { kind: 'listen' },
    say: 'えいごの ぶんを きいてね',
    en,
    enAnswer: en,
    enPlain: true,
    retry: [`${x.en}!`, `${y.en}!`],
    words: [main.key],
    // 慣れるまでは2択
    ...choicesOf(scene(x, y), shuffle([scene(otherX, y), scene(x, otherY)]), scoreOf(main.key) >= 4 ? 3 : 2),
  };
}

// ───────────────────────── 5段目：大きさ・数・色のかけあわせ

const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five'];
const PAINTS = [
  { en: 'red', value: 0xef4444 },
  { en: 'blue', value: 0x3b82f6 },
  { en: 'yellow', value: 0xfacc15 },
  { en: 'green', value: 0x22c55e },
];
const PAINTED = WORDS.english.filter((w) => w.key === 'car' || w.key === 'bus');

interface Group {
  w: Word;
  n: number;
  size?: 'big' | 'small';
  paint?: (typeof PAINTS)[number];
}
const cap = (t: string) => t[0].toUpperCase() + t.slice(1);

function groupWords({ w, n, size, paint }: Group): string {
  if (n === 1) return `Where is the ${size} ${w.en}?`;
  if (!size && !paint) return `Where are the ${NUMBERS[n]} ${w.many}?`;
  return `${cap([NUMBERS[n], size, paint?.en, w.many].filter(Boolean).join(' '))}!`;
}
const groupChoice = ({ w, n, size, paint }: Group): Choice => ({ kind: 'group', key: w.key, n, size, color: paint?.value });

type Mix = 'size' | 'count' | 'sizeCount' | 'colorCount' | 'all';
/** 正解した数に合わせて、かけあわせを少しずつ増やす */
function mixOf(type: EnglishType): Mix {
  const done = scoreOf(`step:${type}`);
  if (done < 3) return 'size';
  if (done < 6) return 'count';
  if (done < 9) return 'sizeCount';
  if (type !== 'english') return pick(['size', 'count', 'sizeCount', 'sizeCount']);
  if (done < 12) return 'colorCount';
  return pick(['count', 'sizeCount', 'colorCount', 'all', 'all']);
}

function mixQuestion(type: EnglishType, known: Word[]): Question {
  const mix = mixOf(type);
  const colored = mix === 'colorCount' || mix === 'all';
  const sized = mix === 'size' || mix === 'sizeCount' || mix === 'all';
  const countable = known.filter((w) => w.many);
  const pool = colored ? PAINTED : countable.length >= 3 ? countable : WORDS[type].filter((w) => w.many).slice(0, 3);
  // 数だけの問題は、慣れたら5まで。大きさもあるときは、大きい絵が入るように3まで
  const counts = mix === 'size' ? [1] : sized ? [2, 3] : scoreOf(`step:${type}`) >= 5 ? [2, 3, 4, 5] : [2, 3];
  const g: Group = {
    w: pick(pool),
    n: pick(counts),
    size: sized ? pick(['big', 'small'] as const) : undefined,
    paint: colored ? pick(PAINTS) : undefined,
  };
  // どれも正解と1か所だけちがう絵。大きさの問題では、かならず反対の大きさを入れる
  const near: Group[] = [];
  if (g.size) near.push({ ...g, size: g.size === 'big' ? 'small' : 'big' });
  const more: Group[] = [];
  for (const n of counts) if (n !== g.n) more.push({ ...g, n });
  for (const w of shuffle(pool)) if (w !== g.w) more.push({ ...g, w });
  if (g.paint) for (const paint of shuffle(PAINTS)) if (paint !== g.paint) more.push({ ...g, paint });
  // 数・物・色を1つずつは入れる
  const one = (f: (x: Group) => boolean) => near.push(...shuffle(more.filter(f)).slice(0, 1));
  one((x) => x.n !== g.n);
  one((x) => x.w !== g.w);
  one((x) => x.paint !== g.paint);
  // 3つより多ければ、どこを聞き分けるかが毎回変わるように選ぶ（大きさだけの問題は、反対の大きさを残す）
  const wrong = mix === 'size' ? near : shuffle(near);
  // 足りない分は、2か所ちがう絵
  const far = near.flatMap((x) => more.map((y) => ({ ...x, w: y.w !== g.w ? y.w : x.w, n: y.n !== g.n ? y.n : x.n })));
  const en = groupWords(g);
  return {
    type,
    prompt: { kind: 'listen' },
    say: 'よく きいてね',
    en,
    enAnswer: en,
    enPlain: true,
    words: [g.w.key, `step:${type}`],
    ...choicesOf(groupChoice(g), [...wrong, ...shuffle(far)].map(groupChoice), 4),
  };
}

// ───────────────────────── 問題を作る

export function englishQuestion(type: EnglishType, level: number): Question {
  const active = activeWords(type);
  const step = (w: Word) => Math.min(level, 3, scoreOf(w.key) + 1);
  if (level >= 4) {
    // まだ覚えていない言葉があれば、ときどき はさんで教える
    const fresh = active.filter((w) => scoreOf(w.key) < 2);
    const known = active.filter((w) => scoreOf(w.key) >= 1);
    if (known.length >= 3 && !(fresh.length && Math.random() < 0.3)) return level === 4 ? sentenceQuestion(type, known) : mixQuestion(type, known);
    const w = pick(fresh.length ? fresh : active);
    return nameQuestion(type, w, step(w));
  }
  const w = pick(active);
  return nameQuestion(type, w, step(w));
}

/** 録音する文をぜんぶ（voiceList 用） */
export function englishPhrases(): { ja: string[]; en: string[] } {
  const ja: string[] = [];
  const en = new Set<string>(['Where is the']);
  for (const type of ENGLISH_TYPES) {
    for (const w of WORDS[type]) {
      ja.push(introWords(w));
      en.add(`*${w.en}?`).add(`*${w.en}!`);
      const xs = type === 'enVeg' ? EATERS : [w];
      const ys = type === 'enVeg' ? [w] : type === 'enAnimal' ? RIDES : WORDS.english;
      for (const x of xs) for (const y of ys) if (x !== y) en.add(sentence[type](x, y));
      if (w.many) for (const size of ['big', 'small'] as const) {
        en.add(groupWords({ w, n: 1, size }));
        for (const n of [2, 3]) en.add(groupWords({ w, n, size }));
      }
      if (w.many) for (const n of [2, 3, 4, 5]) en.add(groupWords({ w, n }));
    }
  }
  for (const w of PAINTED)
    for (const paint of PAINTS) {
      for (const n of [2, 3, 4, 5]) en.add(groupWords({ w, n, paint }));
      for (const n of [2, 3]) for (const size of ['big', 'small'] as const) en.add(groupWords({ w, n, paint, size }));
    }
  // 文の終わりの「.」は、読むときのキーと同じ形のまま
  return { ja, en: [...en] };
}
