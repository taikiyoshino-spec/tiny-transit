// おうちの人が見る「もんだいの ようす」。はじめの画面の左下を長押しすると開く。
// 種類ごとの いまの段・さいきんの正解のようす・英語の言葉を、保存した記録から作る（ゲームは動かさない）
import { isEnglish, WORDS } from './english';
import { defaultProgress, levelCap, MAX_LEVELS, UNLOCK_TIERS, type MissionType, type Progresses } from './missions';
import { growCount, loadSave, type SaveData } from './model';
import { emptyLog, entryFirst, entryLevel, type QuizLog } from './quizLog';

const LONG_PRESS = 1500;
const SHOWN = 10; // さいきんの答えを見せる数
const LEARNED = 2; // 1回目で これだけ正解した言葉は「おぼえた」（english.ts の activeWords と同じ）

const ENGLISH_STEPS = ['日本語とかげのヒントつき、2択', '英語とかげのヒント、3択', '英語だけで4択', '短い文（The lion is on the bus. など）', '大きさ・数・色のかけあわせ、4択'];
const INFO: Record<MissionType, { name: string; steps: string[] }> = {
  color: { name: 'いろ', steps: ['4色から2択', '4色から3択', '似た色をまぜた4択', '「あかい バス」のように色と乗り物', '英語で「red car」などを聞く'] },
  count: { name: 'かず', steps: ['1〜3を数える', '1〜5を数える', '3〜8を数える', 'あとから来た分もあわせて数える', '帰った分をひいて、のこりを数える'] },
  shadow: { name: 'かげ', steps: ['雲で一部がかくれた影', '形の似たものだけの4択', '動く丸い窓から一部だけ見える', '重なった2つの影を両方選ぶ', '逆さや横向きの影'] },
  english: { name: 'えいご：のりもの', steps: ENGLISH_STEPS },
  enAnimal: { name: 'えいご：どうぶつ', steps: ENGLISH_STEPS },
  enVeg: { name: 'えいご：やさい', steps: ENGLISH_STEPS },
  diff: { name: 'まちがいさがし', steps: ['3つのうち1つが別の物', '4つのうち1つが別の物', '4台で1台だけ色がちがう', '5台で、似た色や車とバスの入れかわり', '5台で、ちがう所が2つ'] },
  pair: { name: 'ペアさがし', steps: ['4枚から2枚', '6枚から2枚', '6台の色ちがいの車', '8台。似た色もまざる', '6枚の絵を覚えて、裏返しから2枚'] },
  match: { name: 'なかまさがし', steps: ['乗り物の帰る建物を2択', '3択', '4択', '4択。建物から乗り物を選ぶことも', 'なかまはずれの1つを当てる'] },
  size: { name: 'おおきさくらべ', steps: ['2つで大きさがかなりちがう', '3つから', '4つから', '4つで大きさが近い', '4つを大きさの順にさわる'] },
  pattern: { name: 'じゅんばん', steps: ['ABAB の続きを2択', '色ちがいの車で ABAB', 'ABCAB の続き', 'AAB・ABB を色と形の両方で', '並びの途中に入るものを4択'] },
  order: { name: 'なんばんめ', steps: ['3台で「いちばん まえ」', 'まえから1〜2ばんめ', 'まえから2〜3ばんめ、いちばん うしろ', '5台で、うしろから数えることも', '「バスの ひとつ うしろ」'] },
  half: { name: 'はんぶんパズル', steps: ['右半分を2択', '3択', '車のなかまだけで4択', '色と形の両方を見る4択', '4つに分けた動物の、ぬけた1枚'] },
  sound: { name: 'おとあて', steps: ['乗り物の音を2択', '3択', '4択', '3種類のサイレンを聞き分ける', '続けて鳴る2つの音を、鳴った順に'] },
  maze: { name: 'せんたどり', steps: ['色ちがいの線2本', '色ちがいの線3本', '同じ色の線3本', '同じ色のくねくねした線4本', '同じ色のくねくねした線5本'] },
  road: { name: 'めいろ', steps: ['一本道を指でなぞる', '行き止まりが1つ', '行き止まりが2つ', '広い迷路', '広い迷路で、おともだちを乗せてから'] },
};

function el(tag: string, cls = '', text = ''): HTMLElement {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

/** 記録から、種類ごとの段を出す（GameScene の読みこみと同じきまり） */
function progressOf(save: SaveData): Progresses {
  const base = defaultProgress();
  const p = { ...base, ...save.progress };
  if ((save.quiz ?? 1) < 2) {
    p.shadow = base.shadow;
    p.english = base.english;
  }
  return p;
}

/** 遊んだ日ごとの数（log.days は古い順に入っている） */
function summary(log: QuizLog): HTMLElement {
  const box = el('div', 'st-sum');
  const days = Object.keys(log.days).reverse();
  const add = (label: string, list: string[]) => {
    const n = list.reduce((a, d) => a + log.days[d][0], 0);
    const first = list.reduce((a, d) => a + log.days[d][1], 0);
    const card = el('div', 'st-card');
    card.append(el('small', '', label), el('b', '', `${n}問`), el('span', '', `1回で正解 ${first}問`));
    box.append(card);
  };
  if (!days.length) {
    box.append(el('p', 'st-note', '答えの記録は、この画面ができてからの分がたまっていきます。段と英語の言葉は、これまでの分も入っています。'));
    return box;
  }
  add(`さいごに遊んだ日（${days[0].split('-').slice(1).join('月')}日）`, days.slice(0, 1));
  add(`さいきん遊んだ${Math.min(7, days.length)}日`, days.slice(0, 7));
  return box;
}

function typeRow(type: MissionType, progress: Progresses, log: QuizLog, graduated: boolean): HTMLElement {
  const { level, streak } = progress[type];
  const max = MAX_LEVELS[type];
  const row = el('div', 'st-row');

  const head = el('div', 'st-head');
  head.append(el('b', '', INFO[type].name));
  const dots = el('span', 'st-dots');
  for (let k = 1; k <= max; k++) dots.append(el('i', k <= level ? 'on' : ''));
  head.append(dots, el('span', 'st-level', `${level}／${max}段`));

  const recent = log.types[type]?.recent ?? [];
  // いまの段で答えた分だけで、簡単か難しいかを見る
  const here = recent.filter((e) => entryLevel(e) === level).slice(-SHOWN);
  const right = here.filter(entryFirst).length;
  if (here.length >= 5 && right / here.length < 0.5) head.append(el('em', 'hard', 'むずかしそう'));
  else if (level === max && here.length >= SHOWN && right >= SHOWN - 1) head.append(el('em', 'easy', 'もう かんたんそう'));
  if (graduated) head.append(el('em', 'done', 'そつぎょう'));

  const cap = levelCap(type, progress);
  const next =
    level >= max ? 'いちばん上の段です' : level >= cap ? '「えいご：どうぶつ」が4段になると先へ進みます' : `あと${3 - streak}問つづけて1回で正解すると、次の段へ`;
  row.append(head, el('div', 'st-step', `いま：${INFO[type].steps[level - 1]}`), el('div', 'st-next', next));

  if (recent.length) {
    const marks = el('div', 'st-marks');
    for (const e of recent.slice(-SHOWN)) marks.append(el('i', entryFirst(e) ? 'ok' : 'retry', entryFirst(e) ? '○' : '△'));
    marks.append(el('span', '', `ぜんぶで${log.types[type]!.total}問`));
    row.append(marks);
  } else row.append(el('div', 'st-next', 'まだ答えの記録がありません'));

  return row;
}

function wordList(type: keyof typeof WORDS, scores: Record<string, number>): HTMLElement {
  const box = el('div', 'st-words');
  const known = WORDS[type].filter((w) => (scores[w.key] ?? 0) >= LEARNED).length;
  box.append(el('div', 'st-wordhead', `${INFO[type].name.replace('えいご：', '')}　${known}／${WORDS[type].length}語`));
  for (const w of WORDS[type]) {
    const n = scores[w.key] ?? 0;
    box.append(el('span', n >= LEARNED ? 'known' : n > 0 ? 'some' : '', `${w.en}（${w.ja}）`));
  }
  return box;
}

function render(body: HTMLElement): void {
  body.replaceChildren();
  const save = loadSave();
  if (!save) {
    body.append(el('p', 'st-note', 'まだ記録がありません。'));
    return;
  }
  const progress = progressOf(save);
  const log = { ...emptyLog(), ...save.quizLog };
  const grows = growCount(save.tiles);
  body.append(summary(log));

  body.append(el('h3', '', '問題の種類'), el('p', 'st-note', '○＝1回で正解　△＝やりなおして正解（右がいちばん新しい答え）　そつぎょう＝まちを広げる問題には もう出ない'));
  const grid = el('div', 'st-grid');
  for (const t of UNLOCK_TIERS.slice(0, grows + 1).flat()) grid.append(typeRow(t, progress, log, !!save.graduated?.includes(t)));
  body.append(grid);

  const later = UNLOCK_TIERS.slice(grows + 1);
  if (later.length) {
    body.append(el('h3', '', 'これから出る問題'));
    later.forEach((tier, k) => body.append(el('p', 'st-note', `まちをあと${k + 1}回広げると：${tier.map((t) => INFO[t].name).join('、')}`)));
  }

  const open = UNLOCK_TIERS.slice(0, grows + 1).flat().filter(isEnglish);
  if (open.length) {
    body.append(el('h3', '', '英語の言葉'), el('p', 'st-note', '緑＝おぼえた（1回で2度正解）　黄＝れんしゅう中　白＝まだ'));
    for (const t of open) body.append(wordList(t, save.english ?? {}));
  }
}

/** はじめの画面の「もんだいの ようす」を用意する（子どもが さわっても開かないよう、長押しで開く） */
export function setupStatus(): void {
  const btn = document.getElementById('status')!;
  const box = document.getElementById('status-box')!;
  let timer = 0;
  const cancel = () => {
    clearTimeout(timer);
    btn.classList.remove('pressing');
  };
  btn.addEventListener('pointerdown', () => {
    btn.classList.add('pressing');
    timer = window.setTimeout(() => {
      btn.classList.remove('pressing');
      render(box.querySelector('.st-body')!);
      box.classList.add('open');
      box.querySelector('.st-body')!.scrollTop = 0;
    }, LONG_PRESS);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, cancel);
  box.querySelector('.close')!.addEventListener('click', () => box.classList.remove('open'));
}
