// 効果音は WebAudio で合成する（素材ファイルなし・オフラインでも鳴る）
// 声は public/voice の録音（VOICEVOX:ずんだもん など）があればそれを流し、なければブラウザの読み上げを使う。

let ctx: AudioContext | null = null;
let master: GainNode | null = null;

export function unlockAudio(): void {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  // iOS で読み上げを有効にするため、最初のタップの中で空の発話をしておく
  if ('speechSynthesis' in window) {
    const u = new SpeechSynthesisUtterance('');
    u.volume = 0;
    speechSynthesis.speak(u);
  }
}

function tone(
  freq: number,
  start: number,
  dur: number,
  type: OscillatorType = 'sine',
  vol = 0.25,
  freqEnd?: number,
): void {
  if (!ctx || !master) return;
  const t0 = ctx.currentTime + start;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

export const sfx = {
  pop: () => tone(420, 0, 0.16, 'sine', 0.3, 900),
  select: () => tone(660, 0, 0.1, 'triangle', 0.2),
  honk: () => {
    tone(392, 0, 0.14, 'square', 0.08);
    tone(392, 0.18, 0.2, 'square', 0.08);
  },
  whistle: () => {
    tone(880, 0, 0.25, 'sine', 0.2);
    tone(1046, 0.25, 0.4, 'sine', 0.2);
  },
  alarm: () => {
    for (let k = 0; k < 3; k++) {
      tone(988, k * 0.36, 0.16, 'square', 0.07);
      tone(784, k * 0.36 + 0.18, 0.16, 'square', 0.07);
    }
  },
  // 土から「すぽっ」と抜く
  pull: () => {
    tone(180, 0, 0.16, 'sine', 0.25, 260);
    tone(480, 0.17, 0.12, 'sine', 0.32, 1100);
  },
  // トラクターの「トントントン」
  tractor: () => {
    for (let k = 0; k < 6; k++) tone(k % 2 ? 105 : 125, k * 0.12, 0.09, 'square', 0.1, 75);
  },
  water: () => tone(1400, 0, 0.5, 'sine', 0.12, 300),
  ding: () => tone(1180, 0, 0.12, 'square', 0.05),
  ambulance: () => {
    for (let k = 0; k < 2; k++) {
      tone(960, k * 0.6, 0.28, 'sine', 0.16);
      tone(770, k * 0.6 + 0.3, 0.28, 'sine', 0.16);
    }
  },
  police: () => {
    tone(620, 0, 0.45, 'triangle', 0.14, 980);
    tone(980, 0.45, 0.45, 'triangle', 0.14, 620);
  },
  siren: () => {
    tone(740, 0, 0.3, 'triangle', 0.15);
    tone(587, 0.3, 0.3, 'triangle', 0.15);
  },
  chime: () => {
    tone(784, 0, 0.35, 'sine', 0.2);
    tone(659, 0.3, 0.5, 'sine', 0.2);
  },
  rotate: () => {
    tone(520, 0, 0.08, 'triangle', 0.18);
    tone(780, 0.07, 0.12, 'triangle', 0.18);
  },
  correct: () => {
    tone(523, 0, 0.14, 'triangle', 0.22);
    tone(659, 0.1, 0.14, 'triangle', 0.22);
    tone(784, 0.2, 0.3, 'triangle', 0.22);
  },
  fanfare: () => {
    for (const [f, t] of [
      [523, 0],
      [659, 0.12],
      [784, 0.24],
      [1046, 0.38],
    ]) {
      tone(f, t, 0.35, 'triangle', 0.22);
    }
    tone(784, 0.6, 0.18, 'triangle', 0.2);
    tone(1046, 0.78, 0.6, 'triangle', 0.24);
  },
  undo: () => tone(700, 0, 0.18, 'sine', 0.2, 300),
  soft: () => tone(300, 0, 0.12, 'sine', 0.12),
  // 船の汽笛「ボー」
  boat: () => {
    tone(150, 0, 0.9, 'sawtooth', 0.07);
    tone(225, 0, 0.9, 'triangle', 0.08);
  },
  // ── おとあて用の乗り物の音（どれもオリジナルの合成音）
  busbell: () => {
    // 「ピンポーン」（おります の合図）
    tone(1320, 0, 0.3, 'sine', 0.2);
    tone(1046, 0.32, 0.7, 'sine', 0.2);
  },
  train: () => {
    // 「ガタン ゴトン」を2回と、「ファーン」
    for (let k = 0; k < 2; k++) {
      tone(140, k * 0.7, 0.12, 'square', 0.12, 90);
      tone(120, k * 0.7 + 0.18, 0.12, 'square', 0.12, 80);
    }
    tone(660, 1.45, 0.7, 'sawtooth', 0.06);
    tone(554, 1.45, 0.7, 'sawtooth', 0.05);
  },
  firebell: () => {
    // 「カンカンカン」と、低い「ウー」
    for (let k = 0; k < 5; k++) tone(1760, k * 0.2, 0.1, 'square', 0.05);
    tone(420, 0.1, 1.1, 'triangle', 0.13, 760);
  },
};

// ───────────────────────── 声の選び方
// 端末に入っている声から、いちばん自然に聞こえる声を選ぶ。
// Edge の「Natural」、iPhone・iPad の「拡張」「プレミアム」、Android の Google の声などを優先し、
// iPhone などに入っている「おもしろ声」（Bubbles・Whisper など）は選ばない
const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|fred|kathy|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley/i;
const GOOD_NAMES: Record<'ja' | 'en', RegExp> = {
  ja: /nanami|kyoko|o-ren|otoya|hattori|google/i,
  en: /aria|jenny|ava|samantha|allison|zoe|google us english/i,
};
const voiceCache: Partial<Record<'ja' | 'en', SpeechSynthesisVoice | null>> = {};

function scoreVoice(v: SpeechSynthesisVoice, lang: 'ja' | 'en'): number {
  const name = v.name;
  if (NOVELTY.test(name)) return -100;
  let score = 0;
  if (/natural|neural/i.test(name)) score += 10; // Edge などのとても自然な声
  if (/premium|enhanced|プレミアム|拡張/i.test(name)) score += 8; // iPhone・iPad で追加した きれいな声
  if (/online/i.test(name)) score += 4;
  if (GOOD_NAMES[lang].test(name)) score += 3;
  if (lang === 'en' && v.lang.replace('_', '-') === 'en-US') score += 2;
  if (lang === 'ja' && /compact/i.test(v.voiceURI)) score -= 2; // 小さい（音のあらい）声
  return score;
}

function bestVoice(lang: 'ja' | 'en'): SpeechSynthesisVoice | undefined {
  if (voiceCache[lang] !== undefined) return voiceCache[lang] ?? undefined;
  const list = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith(lang));
  if (list.length === 0) return undefined; // まだ読み込み中。次に読むときに もう一度さがす
  const best = list.reduce((a, b) => (scoreVoice(b, lang) > scoreVoice(a, lang) ? b : a));
  voiceCache[lang] = best;
  return best;
}

/** 声の高さ。自然な声は、高くしすぎると音がゆがむので控えめにする */
function pitchOf(voice: SpeechSynthesisVoice | undefined, stress = false): number {
  const natural = !!voice && /natural|neural|premium|enhanced|プレミアム|拡張|online/i.test(voice.name);
  if (natural) return stress ? 1.1 : 1.0;
  return stress ? 1.4 : 1.2;
}

if ('speechSynthesis' in window) {
  // 声のリストは あとから届く端末が多い。届いたら選びなおす
  speechSynthesis.addEventListener?.('voiceschanged', () => {
    delete voiceCache.ja;
    delete voiceCache.en;
  });
}

/** 保護者の確認用：いま使っている声の名前 */
export function voiceNames(): { ja?: string; en?: string } {
  if (!('speechSynthesis' in window)) return {};
  return { ja: bestVoice('ja')?.name, en: bestVoice('en')?.name };
}

// ───────────────────────── 録音した声
// public/voice/manifest.json に { ja: { 文: ファイル }, en: { 文: ファイル } } があれば、その声を流す。
// ない文だけ、ブラウザの読み上げを使う。英語の強く読む部分（stress）は、文の前に * をつけたキーで引く。
// 開発中は、録音がなかった文を開発サーバーに知らせて voice/missing.json に書き留める（あとで まとめて録音する）

type SpeechPart = { text: string; en?: boolean; stress?: boolean; onStart?: () => void };

const VOICE_BASE = `${import.meta.env.BASE_URL}voice/`;
let clips: { ja?: Record<string, string>; en?: Record<string, string> } | null = null;
fetch(`${VOICE_BASE}manifest.json`)
  .then((r) => (r.ok ? r.json() : null))
  .then((m) => {
    clips = m;
  })
  .catch(() => {});

/** 録音を引くキー。前後の空白と、最後の「。」は除く。英語の強く読む部分は前に * */
const clipKey = (p: SpeechPart) => (p.stress ? '*' : '') + p.text.trim().replace(/。+$/, '');

/** 日本語は「。」で文に分けて録音する。長い文は、まるごとの録音がなければ文ごとに分けて流す */
export const splitSentences = (text: string) =>
  text
    .split(/(?<=。)/)
    .map((t) => t.trim())
    .filter((t) => t.replace(/。/g, '').length > 0);

/** 録音で流せるように分ける。まるごと録音があれば そのまま、なければ文ごと（日本語だけ） */
function expandParts(parts: SpeechPart[]): SpeechPart[] {
  return parts.flatMap((p) => {
    if (p.en || hasClip(p)) return [p];
    const pieces = splitSentences(p.text);
    if (pieces.length < 2) return [p];
    return pieces.map((text, i) => ({ text, onStart: i === 0 ? p.onStart : undefined }));
  });
}

const hasClip = (p: SpeechPart) => !!clips?.[p.en ? 'en' : 'ja']?.[clipKey(p)];

function clipOf(p: SpeechPart): string | undefined {
  const file = clips?.[p.en ? 'en' : 'ja']?.[clipKey(p)];
  if (file) return VOICE_BASE + file;
  reportMissing(p);
  return undefined;
}

const reported = new Set<string>();
function reportMissing(p: SpeechPart): void {
  if (!import.meta.env.DEV || !p.text.trim()) return;
  const lang = p.en ? 'en' : 'ja';
  const key = `${lang}:${clipKey(p)}`;
  if (reported.has(key)) return;
  reported.add(key);
  void fetch('/__voice-missing', { method: 'POST', body: JSON.stringify({ lang, text: clipKey(p) }) }).catch(() => {});
}

let current: HTMLAudioElement | null = null;
let playToken = 0; // 新しく話しはじめたら増やす。古い声の続きは流さない

function stopSpeech(): void {
  playToken++;
  if (current) {
    current.pause();
    current = null;
  }
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

/** 1つ分を話す。録音があれば録音、なければ読み上げ。終わったら next（途中で止められたら呼ばない） */
function speakPart(p: SpeechPart, token: number, next: () => void): void {
  const url = clipOf(p);
  if (url) {
    const audio = new Audio(url);
    current = audio;
    let started = false;
    audio.onplaying = () => {
      if (!started) {
        started = true;
        p.onStart?.();
      }
    };
    // 終わりの合図が来ないときのために、長さ＋少しで先へ進む
    let moved = false;
    const go = () => {
      if (moved || token !== playToken) return;
      moved = true;
      next();
    };
    audio.onended = go;
    audio.onloadedmetadata = () => {
      if (Number.isFinite(audio.duration)) setTimeout(go, audio.duration * 1000 + 1500);
    };
    // 読めなかったら、読み上げで代わりに話す
    audio.onerror = () => {
      if (token === playToken) speakTts(p, token, next);
    };
    audio.play().catch(() => {
      if (token === playToken) speakTts(p, token, next);
    });
    return;
  }
  speakTts(p, token, next);
}

function speakTts(p: SpeechPart, token: number, next: () => void): void {
  if (!('speechSynthesis' in window)) {
    setTimeout(() => token === playToken && next(), 300);
    return;
  }
  const u = new SpeechSynthesisUtterance(p.text);
  u.lang = p.en ? 'en-US' : 'ja-JP';
  // stress：色や乗り物の名前。ゆっくり、少し高く読んで目立たせる
  const voice = bestVoice(p.en ? 'en' : 'ja');
  u.rate = p.stress ? 0.6 : p.en ? 0.8 : 0.9;
  u.pitch = pitchOf(voice, p.stress);
  if (voice) u.voice = voice;
  if (p.onStart) u.onstart = p.onStart;
  // 読み終わりの合図が来ない端末もあるので、文字数からの見積もりでも先へ進む
  let moved = false;
  const go = () => {
    if (moved || token !== playToken) return;
    moved = true;
    next();
  };
  u.onend = go;
  setTimeout(go, 1200 + p.text.length * (p.stress ? 140 : p.en ? 90 : 220) + (p.stress ? 300 : 0));
  speechSynthesis.speak(u);
}

/** parts を順に話す。ぜんぶ終わったら onEnd */
function speakAll(input: SpeechPart[], onEnd: () => void): void {
  stopSpeech();
  const parts = expandParts(input);
  const token = playToken;
  const step = (i: number) => {
    if (i >= parts.length) {
      onEnd();
      return;
    }
    speakPart(parts[i], token, () => step(i + 1));
  };
  step(0);
}

/** 読み終わりの合図が来なくても、この時刻には守りを外す（文字数からの見積もり） */
const guardTime = (text: string) => performance.now() + 2500 + text.length * 250;

let lastSay = '';
let lastSayAt = 0;
let protectedUntil = 0; // この時刻までは、大事な声を、ほかの声でさえぎらない

/**
 * 日本語と英語をつづけて読む（「えいごで きくよ」→「Where is the bus?」）。
 * 問題文なので、ほかの声に消されないようにする
 */
export function sayParts(parts: SpeechPart[], onEnd?: () => void): void {
  lastSay = parts.map((p) => p.text).join(' ');
  lastSayAt = performance.now();
  protectedUntil = guardTime(parts.map((p) => p.text).join(''));
  speakAll(parts, () => {
    protectedUntil = performance.now() + 300;
    onEnd?.();
  });
}

/** 名前を、日本語のあとに英語でも読む（まちの動物や野菜をさわったとき）。英語がなければ日本語だけ */
export function sayBoth(text: string, en?: string): void {
  if (!en) return say(text);
  const now = performance.now();
  if (now < protectedUntil || (text === lastSay && now - lastSayAt < 1200)) return;
  lastSay = text;
  lastSayAt = now;
  protectedUntil = 0;
  speakAll([{ text }, { text: `${en}!`, en: true, stress: true }], () => {});
}

/**
 * 声で読み上げる。important（事件が起きた・片づいたなど、子どもに聞かせたい声）は、
 * 読み終わるまで、ほかのふつうの声（さわった物の名前など）で消されないようにする。
 */
export function say(text: string, important = false): void {
  const now = performance.now();
  if (!important && now < protectedUntil) return;
  // 連打で同じ言葉が何度も重ならないようにする
  if (text === lastSay && now - lastSayAt < 1200) return;
  lastSay = text;
  lastSayAt = now;
  protectedUntil = important ? guardTime(text) : 0;
  speakAll([{ text }], () => {
    if (important) protectedUntil = performance.now() + 300;
  });
}
