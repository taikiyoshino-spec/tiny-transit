// 開発用：アプリが話す文を、できるだけぜんぶ書き出す（録音を まとめて作るため）。
// 開発中のブラウザで `await (await import('/src/voiceList.ts')).sendVoiceList()` を呼ぶと、voice/phrases.json に書く。
// ここに書き出しもれがあっても、遊んだときに録音がなかった文は voice/missing.json に書き留められる。
//
// GameScene の、名前の入ることば（〇〇 しゅつどう！ など）は、ここに同じ形で書いてある。
// ことばを変えたら、ここも合わせて直す。

import { CARD_INFO, skinName, splitWords, type CardKind } from './model';
import { MAX_LEVELS, PRAISE, makeQuestion, type MissionType } from './missions';
import { splitSentences } from './sound';
import { FAMILY_NAME, VARIANTS } from './variants';
import { ANIMALS } from './animals';
import { CROPS } from './farm';
import { BUILDINGS } from './buildings';
import { CARRY } from './people';
import { STATION_NAMES } from './stations';
import { FEEDS } from './keeper';
import { englishPhrases, isEnglish } from './english';

// トラクターは事件に出動しないので、ここには入れない（下の「畑」で足す）
const RESPONDERS = ['fire', 'police', 'ambulance'] as const;
const STATION = { fire: 'firestation', police: 'policestation', ambulance: 'hospital' } as const;

/** 録音のキーと同じ形にする（前後の空白と、最後の「。」を除く） */
const norm = (t: string) => t.trim().replace(/。+$/, '');

export function collectPhrases(): { ja: string[]; en: string[] } {
  const ja = new Set<string>();
  const en = new Set<string>();
  const addJa = (t: string) => {
    for (const s of splitSentences(t)) if (norm(s)) ja.add(norm(s));
  };
  const name = (k: CardKind) => CARD_INFO[k].name;

  // 1. ソースに書いてある、かなの ことば（漢字の入った説明文や絵の名前は除く）
  const sources = import.meta.glob('./**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
  for (const [path, src] of Object.entries(sources)) {
    if (path.includes('voiceList')) continue;
    // コメントは除く
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of code.matchAll(/'([^'\n]*)'|`([^`$\n]*)`/g)) {
      const t = m[1] ?? m[2];
      if (!/[ぁ-んァ-ヶ]/.test(t) || /[一-龯]/.test(t)) continue;
      addJa(t);
    }
  }

  // 2. 名前（カード・なかまの車・ずかん）
  for (const k of Object.keys(CARD_INFO) as CardKind[]) addJa(name(k));
  for (const v of VARIANTS) addJa(v.name);
  const skins = [...new Set([...RESPONDERS, ...VARIANTS.map((v) => v.key)])];
  for (const s of skins) {
    addJa(`${skinName(s)} いってらっしゃい`);
    addJa(`${skinName(s)} しゅつどう！`);
  }

  // 3. 建物
  for (const k of Object.keys(CARD_INFO) as CardKind[]) {
    if (CARD_INFO[k].category !== 'building') continue;
    addJa(`${name(k)}が さいこうの パワーアップ！`);
    addJa(`${name(k)}が パワーアップしたよ！`);
    addJa(`${name(k)}の となりに どうろを つくってね`);
  }

  // 4. 事件（GameScene の advice・parkedWords・showGap と同じ形）
  for (const r of RESPONDERS) {
    const station = name(STATION[r]);
    addJa(`${station}を おいてね`);
    addJa(`${station}と おうちを どうろで つないでね`);
    addJa(`${station}を さわってね`);
    addJa(`${name(r)}を ${station}に いれてね`);
    addJa(`みちが つながって いないよ。${station}と おうちを どうろで つないでね`);
    for (const s of skins.filter((s) => s === r || VARIANTS.some((v) => v.key === s && v.family === r))) {
      addJa(`${skinName(s)}が ${station}に はいったよ`);
    }
  }

  // ふなつきばに とまる船
  for (const s of ['boat', ...VARIANTS.filter((v) => v.sails).map((v) => v.key)]) {
    addJa(`${skinName(s)} いってらっしゃい`);
    addJa(`${skinName(s)}が ふなつきばに とまったよ。さわると しゅっぱつするよ`);
  }

  // 5. プレゼント
  for (const v of VARIANTS) {
    if (v.key === v.family) continue;
    addJa(`${v.name}！ ${FAMILY_NAME[v.family]}だよ。まちに おいてね`);
  }
  for (const a of ANIMALS) {
    addJa(a.name);
    addJa(`${a.name}！ ${FAMILY_NAME.zoo}だよ。どうぶつえんに つなげてね`);
  }
  // 畑
  for (const c of CROPS) {
    addJa(c.name);
    addJa(`${c.name}！`);
    addJa(`${c.name}！ ${FAMILY_NAME.farm}だよ。なやか はたけの となりに つなげてね`);
  }
  addJa(`${name('tractor')} いってらっしゃい`);
  addJa(`${name('tractor')}が ${name('barn')}に はいったよ`);
  addJa(`さきに ${name('barn')}を おいてね`);

  // 動物園の えさやり
  for (const f of FEEDS) addJa(`${f.name}！`);
  addJa('どうろの となりに きを うえると、きのみが とれるよ');
  addJa(`${name('zootruck')} いってらっしゃい`);
  addJa(`${name('zootruck')}が ${name('feedstore')}に はいったよ`);
  addJa(`さきに ${name('feedstore')}を おいてね`);

  // 重ねてできる物（がったい）と、ずかん
  for (const b of BUILDINGS) {
    for (const n of [b.name, `おおきな ${b.name}`]) {
      addJa(n);
      addJa(`${n}に なったよ！`);
      if (b.base !== 'house' && b.base !== 'tree') addJa(`${n}に ついたよ`);
    }
    addJa(`${b.name}を ふたつ かさねると、おおきくなるよ`);
    addJa(`${name(b.base)}を ふたつ かさねて みてね`);
  }

  for (const n of Object.values(STATION_NAMES)) {
    addJa(n);
    addJa(`${n}に なったよ！`);
  }
  for (const base of new Set(BUILDINGS.map((b) => b.base))) for (const n of [2, 4]) addJa(splitWords(base, n));

  // 歩いている人
  for (const c of CARRY) if (c.key !== 'k-bag') addJa(`${c.name}を かったよ`);

  // 6. 問題：それぞれの段で たくさん作って、出てくる文を集める
  const english = englishPhrases();
  english.ja.forEach(addJa);
  for (const t of english.en) en.add(t.startsWith('*') ? t : norm(t));
  for (const type of Object.keys(MAX_LEVELS) as MissionType[]) {
    if (isEnglish(type)) continue; // 上で、ぜんぶ書き出してある
    for (let lv = 1; lv <= MAX_LEVELS[type]; lv++) {
      for (let i = 0; i < 600; i++) {
        const q = makeQuestion(type, lv);
        addJa(q.say);
        if (q.en && q.enKey) {
          const key = q.enKey.map((k) => k.text).join(' ');
          en.add(norm(q.en.slice(0, q.en.indexOf(key))));
          en.add(`*${key}?`);
        } else if (q.en) en.add(norm(q.en));
        if (q.enAnswer) en.add(q.enKey ? `*${q.enAnswer}` : q.enAnswer);
      }
    }
  }
  for (let n = 1; n <= 20; n++) addJa(String(n));
  for (const p of PRAISE) addJa(p);

  return { ja: [...ja].sort(), en: [...en].sort() };
}

/** 書き出して、開発サーバーに voice/phrases.json として保存してもらう */
export async function sendVoiceList(): Promise<{ ja: number; en: number }> {
  const list = collectPhrases();
  await fetch('/__voice-list', { method: 'POST', body: JSON.stringify(list) });
  return { ja: list.ja.length, en: list.en.length };
}
