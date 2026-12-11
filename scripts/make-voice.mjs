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

async function japanese(text, file) {
  const q = await fetch(`${ENGINE}/audio_query?speaker=${SPEAKER}&text=${encodeURIComponent(text)}`, { method: 'POST' });
  if (!q.ok) throw new Error(`audio_query ${q.status}`);
  const query = await q.json();
  query.speedScale = 0.95; // 小さい子に聞きとりやすいよう、少しゆっくり
  const s = await fetch(`${ENGINE}/synthesis?speaker=${SPEAKER}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(query),
  });
  if (!s.ok) throw new Error(`synthesis ${s.status}`);
  writeFileSync(join(OUT, file), Buffer.from(await s.arrayBuffer()));
}

function english(key, file) {
  // * のついた文（色や乗り物の名前）は、ゆっくり読む
  const stress = key.startsWith('*');
  const text = stress ? key.slice(1) : key;
  execFileSync(PIPER, ['-m', PIPER_VOICE, '-f', join(OUT, file), '--length_scale', stress ? '1.5' : '1.15', '-q'], {
    input: text,
  });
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
