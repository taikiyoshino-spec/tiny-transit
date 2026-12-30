// 保護者だけが、眠ったまちを朝にできるようにする。
// 眠ったまちの右下に小さく「保護者用」と出し、押すと漢数字のかけ算が出る。正しい答えを入れると朝になる。
// 長押しは子どもに見つかったので使わない。声や音は出さず、子どもの気をひかないようにする。

const KANJI = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
// 何回まちがえたら閉じるか、閉じてから次に開けるまで（でたらめに押して当たらないように）
const MAX_MISS = 3;
const LOCK_MS = 30000;
// 何もさわらないまま、これだけたったら閉じる
const IDLE_MS = 30000;

let onWake: (() => void) | null = null;
let answer = 0;
let typed = '';
let miss = 0;
let lockedUntil = 0;
let idle = 0;

const btn = () => document.getElementById('wake')!;
const box = () => document.getElementById('wake-box')!;

function draw(note = ''): void {
  box().querySelector('.wk-answer')!.textContent = typed || '？';
  box().querySelector('.wk-note')!.textContent = note;
}

function ask(note = ''): void {
  let a = 0;
  let b = 0;
  // 答えがかならず2けたになる組み合わせだけ出す
  while (a * b < 10) {
    a = 3 + Math.floor(Math.random() * 7);
    b = 3 + Math.floor(Math.random() * 7);
  }
  answer = a * b;
  typed = '';
  box().querySelector('.wk-question')!.textContent = `${KANJI[a]} × ${KANJI[b]} ＝`;
  draw(note);
}

function close(): void {
  clearTimeout(idle);
  box().classList.remove('open');
}

function touch(): void {
  clearTimeout(idle);
  idle = window.setTimeout(close, IDLE_MS);
}

function press(n: string): void {
  touch();
  typed += n;
  if (typed.length < 2) return draw();
  if (Number(typed) === answer) {
    const wake = onWake;
    hideWake();
    wake?.();
    return;
  }
  if (++miss >= MAX_MISS) {
    lockedUntil = Date.now() + LOCK_MS;
    close();
  } else ask('ちがいます。もう一度どうぞ');
}

/** 眠ったまちの右下に「保護者用」を出す。正しく答えたら wake を呼ぶ */
export function showWake(wake: () => void): void {
  onWake = wake;
  btn().classList.add('on');
}

/** 朝になったら消す（問題を開いたまま次の日になったときも） */
export function hideWake(): void {
  onWake = null;
  close();
  btn().classList.remove('on');
}

export function setupParentGate(): void {
  btn().addEventListener('click', () => {
    if (!onWake || Date.now() < lockedUntil) return;
    miss = 0;
    ask();
    box().classList.add('open');
    touch();
  });
  const pad = box().querySelector('.wk-pad')!;
  for (const n of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '消す', '0']) {
    const key = document.createElement('button');
    key.textContent = n;
    key.addEventListener('click', () => {
      if (n !== '消す') return press(n);
      touch();
      typed = '';
      draw();
    });
    pad.append(key);
  }
  box().querySelector('.close')!.addEventListener('click', close);
}
