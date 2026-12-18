// 話す文を、録音した声（音声ファイル）にする。
//   日本語：VOICEVOX（ずんだもん）。VOICEVOX のアプリを開いておく（http://127.0.0.1:50021）
//   英語　：Piper（en_US-kristin-medium、パブリックドメインの声）。VOICE_TOOLS に piper と声のデータを置く
// 読む文：voice/phrases.json（src/voiceList.ts が作る）と voice/missing.json（遊んでいて録音がなかった文）
// できたもの：public/voice/ja/*.wav, public/voice/en/*.wav と public/voice/manifest.json
//
//   node scripts/make-voice.mjs          まだ録音のない文だけ作る
//   node scripts/make-voice.mjs --all    ぜんぶ作りなおす

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const ENGINE = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const SPEAKER = 3; // ずんだもん（ノーマル）
const TOOLS = resolve(process.env.VOICE_TOOLS ?? '../voice-tools');
const PIPER = join(TOOLS, 'piper', 'piper.exe');
const PIPER_VOICE = join(TOOLS, 'en_US-kristin-medium.onnx');
// 英語の声を明るくする：声を高くする（再生の速さを上げると高くなるので、その分ゆっくり作っておく）
const EN_PITCH = 1.18;
const OUT = 'public/voice';
const all = process.argv.includes('--all');

const readJson = (f, fallback) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : fallback);
const phrases = readJson('voice/phrases.json', { ja: [], en: [] });
const missing = readJson('voice/missing.json', { ja: [], en: [] });
const manifest = all ? { ja: {}, en: {} } : readJson(`${OUT}/manifest.json`, { ja: {}, en: {} });
manifest.ja ??= {};
manifest.en ??= {};

const fileOf = (lang, text) => `${lang}/${createHash('sha1').update(text).digest('hex').slice(0, 12)}.wav`;
for (const lang of ['ja', 'en']) mkdirSync(join(OUT, lang), { recursive: true });

// 文の区切り（「、」「！」「？」「・」や空白）を、出てくる順に並べる。true は空白だけの区切り
function separators(text) {
  const seps = [];
  for (const m of text.trim().matchAll(/[、。！？!?・]+[ 　]*|[ 　]+/g)) {
    if (m.index + m[0].length < text.trim().length) seps.push(!/[、。！？!?・]/.test(m[0]));
  }
  return seps;
}

async function japanese(text, file) {
  const q = await fetch(`${ENGINE}/audio_query?speaker=${SPEAKER}&text=${encodeURIComponent(text)}`, { method: 'POST' });
  if (!q.ok) throw new Error(`audio_query ${q.status}`);
  const query = await q.json();
  // 子ども向けに言葉のあいだを空白であけているが、VOICEVOX は空白を「、」と同じに読んで止まる。
  // 言葉の切れめ（アクセント）はそのままにして、空白のところの「間」だけ取る
  const pauses = query.accent_phrases.filter((p) => p.pause_mora);
  const seps = separators(text);
  if (pauses.length === seps.length) {
    let i = 0;
    for (const p of query.accent_phrases) if (p.pause_mora && seps[i++]) p.pause_mora = null;
  }
  query.pauseLengthScale = 0.6; // 「！」「、」の間も少し短く
  query.speedScale = 1.0;
  const s = await fetch(`${ENGINE}/synthesis?speaker=${SPEAKER}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(query),
  });
  if (!s.ok) throw new Error(`synthesis ${s.status}`);
  writeFileSync(join(OUT, file), Buffer.from(await s.arrayBuffer()));
}

function english(key, file) {
  // * のついた文（色や乗り物の名前）は、少しゆっくり読む
  const stress = key.startsWith('*');
  const text = stress ? key.slice(1) : key;
  const length = (stress ? 1.3 : 1.05) * EN_PITCH;
  const path = join(OUT, file);
  // noise_scale / noise_w を上げると、抑揚が大きく、いきいきした読み方になる
  const args = ['-m', PIPER_VOICE, '-f', path, '--length_scale', String(length), '--noise_scale', '0.8', '--noise_w', '1.0', '-q'];
  execFileSync(PIPER, args, { input: text });
  raisePitch(path, EN_PITCH);
}

// WAV の「1秒あたりの数」を書きかえて、高く（速く）鳴らす
function raisePitch(path, factor) {
  const b = readFileSync(path);
  let o = 12;
  while (o < b.length - 8 && b.toString('ascii', o, o + 4) !== 'fmt ') o += 8 + b.readUInt32LE(o + 4);
  if (o >= b.length - 8) throw new Error('WAV の形がちがう');
  const rate = Math.round(b.readUInt32LE(o + 12) * factor);
  const blockAlign = b.readUInt16LE(o + 20);
  b.writeUInt32LE(rate, o + 12);
  b.writeUInt32LE(rate * blockAlign, o + 16);
  writeFileSync(path, b);
}

let made = 0;
for (const lang of ['ja', 'en']) {
  const texts = [...new Set([...phrases[lang], ...missing[lang]])];
  for (const text of texts) {
    if (manifest[lang][text] && !all) continue;
    const file = fileOf(lang, text);
    try {
      if (lang === 'ja') await japanese(text, file);
      else english(text, file);
      manifest[lang][text] = file;
      made++;
      if (made % 25 === 0) console.log(`${made} こ できた`);
    } catch (e) {
      console.error(`できなかった (${lang}) ${text}: ${e.message}`);
    }
  }
}
writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest));
// 録音できた文は、書き留めた一覧から消す
const left = { ja: missing.ja.filter((t) => !manifest.ja[t]), en: missing.en.filter((t) => !manifest.en[t]) };
if (existsSync('voice/missing.json')) writeFileSync('voice/missing.json', JSON.stringify(left, null, 2));
console.log(`おわり：${made} こ作った（日本語 ${Object.keys(manifest.ja).length}、英語 ${Object.keys(manifest.en).length}）`);
