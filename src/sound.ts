// 効果音は WebAudio で合成する（素材ファイルなし・オフラインでも鳴る）
// 音声は試作ではブラウザの読み上げを使う。本番は録音した声に差し替える予定。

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

let lastSay = '';
let lastSayAt = 0;
let protectedUntil = 0; // この時刻までは、大事な声を、ほかの声でさえぎらない

/**
 * 声で読み上げる。important（事件が起きた・片づいたなど、子どもに聞かせたい声）は、
 * 読み終わるまで、ほかのふつうの声（さわった物の名前など）で消されないようにする。
 */
/**
 * 日本語と英語をつづけて読む（「えいごで きくよ」→「Where is the bus?」）。
 * 問題文なので、ほかの声に消されないようにする
 */
export function sayParts(
  parts: Array<{ text: string; en?: boolean; stress?: boolean; onStart?: () => void }>,
  onEnd?: () => void,
): void {
  // 読み終わったら onEnd を1回だけ呼ぶ（合図が来ない端末のために、長さの見積もりでも呼ぶ）
  let done = false;
  const finish = () => {
    if (done || !onEnd) return;
    done = true;
    onEnd();
  };
  if (!('speechSynthesis' in window)) {
    setTimeout(finish, 300);
    return;
  }
  speechSynthesis.cancel();
  const voices = speechSynthesis.getVoices();
  const ja = voices.find((v) => v.lang.startsWith('ja'));
  const en = voices.find((v) => v.lang === 'en-US') ?? voices.find((v) => v.lang.startsWith('en'));
  let length = 0;
  parts.forEach((p, i) => {
    const u = new SpeechSynthesisUtterance(p.text);
    u.lang = p.en ? 'en-US' : 'ja-JP';
    // stress：色や乗り物の名前。ゆっくり、少し高く読んで目立たせる
    u.rate = p.stress ? 0.6 : p.en ? 0.8 : 0.9;
    u.pitch = p.stress ? 1.4 : 1.2;
    if (p.onStart) u.onstart = p.onStart;
    const voice = p.en ? en : ja;
    if (voice) u.voice = voice;
    length += p.text.length * (p.stress ? 140 : p.en ? 90 : 220) + (p.stress ? 300 : 0);
    if (i === parts.length - 1) {
      u.onend = () => {
        protectedUntil = Math.min(protectedUntil, performance.now() + 300);
        finish();
      };
    }
    speechSynthesis.speak(u);
  });
  setTimeout(finish, 1200 + length);
  lastSay = parts.map((p) => p.text).join(' ');
  lastSayAt = performance.now();
  protectedUntil = performance.now() + 1500 + length;
}

export function say(text: string, important = false): void {
  if (!('speechSynthesis' in window)) return;
  const now = performance.now();
  if (!important && now < protectedUntil) return;
  // 連打で同じ言葉が何度も重ならないようにする
  if (text === lastSay && now - lastSayAt < 1200) return;
  lastSay = text;
  lastSayAt = now;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ja-JP';
  u.rate = 0.9;
  u.pitch = 1.2;
  const ja = speechSynthesis.getVoices().find((v) => v.lang.startsWith('ja'));
  if (ja) u.voice = ja;
  if (important) {
    // 読み終わりの合図が来ない端末もあるので、文字数からおおよその長さも見ておく
    protectedUntil = now + 1500 + text.length * 220;
    u.onend = () => {
      protectedUntil = Math.min(protectedUntil, performance.now() + 300);
    };
  } else {
    protectedUntil = 0;
  }
  speechSynthesis.speak(u);
}
