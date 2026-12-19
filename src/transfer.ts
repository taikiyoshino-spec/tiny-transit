// 遊んだ記録（町・持っている車など）を、リンクにして ほかの端末へうつす。
// 送る：はじめの画面の左下「きろくを おくる」を長押し → 記録を縮めてリンクの # のあとに入れ、共有する
// 受けとる：そのリンクを開くと「このきろくを つかいますか？」と聞き、はいなら上書きして始める
// 記録はリンクの中にあるだけで、どこにも保存しない（# のあとはサーバーにも送られない）
import { SAVE_KEY } from './model';

const TAG = '#kiroku=';
// 家の中のアドレス（開発用サーバー）から送るときは、外でも開ける公開のページのリンクにする
const PUBLIC_URL = 'https://taikiyoshino-spec.github.io/tiny-transit/';
const LONG_PRESS = 1500;

async function pack(text: string): Promise<string> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function unpack(code: string): Promise<string> {
  const bin = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

/** 自分の家の中のアドレスか（そこで作ったリンクは、外では開けない） */
function isLocal(): boolean {
  return /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
}

/** リンクで届いた記録があれば、確かめてから取りこむ。ゲームを作る前に呼ぶ */
export async function receiveSave(): Promise<void> {
  if (!location.hash.startsWith(TAG)) return;
  const code = location.hash.slice(TAG.length);
  // 何度も聞かないよう、先に # を外しておく
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const text = await unpack(code);
    const data = JSON.parse(text) as { version?: number; tiles?: unknown[] };
    if (data.version !== 2 || !Array.isArray(data.tiles)) throw new Error('形がちがう');
    const here = localStorage.getItem(SAVE_KEY);
    const ask = here
      ? 'おくられてきた きろくを つかいますか？\n（この端末の いまの まちは きえて、おくられてきた まちに なります）'
      : 'おくられてきた きろくを つかいますか？';
    if (confirm(ask)) localStorage.setItem(SAVE_KEY, text);
  } catch {
    alert('きろくを よみこめませんでした。リンクが とちゅうで きれていないか、たしかめてください');
  }
}

/** 記録をリンクにして共有する。共有できない（http のページなど）ときは、リンクを画面に出してコピーしてもらう */
async function sendSave(): Promise<void> {
  const text = localStorage.getItem(SAVE_KEY);
  if (!text) {
    alert('まだ きろくが ありません');
    return;
  }
  const base = isLocal() ? PUBLIC_URL : location.origin + location.pathname;
  const url = base + TAG + (await pack(text));
  if ('share' in navigator && window.isSecureContext) {
    try {
      await navigator.share({ title: 'Tiny Transit の きろく', url });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // 共有をやめた
    }
  }
  showLink(url);
}

function showLink(url: string): void {
  const box = document.getElementById('transfer-box')!;
  const area = box.querySelector('textarea')!;
  area.value = url;
  box.classList.add('open');
  area.focus();
  area.select();
}

/** はじめの画面の「きろくを おくる」を用意する（子どもが さわっても動かないよう、長押しで動く） */
export function setupTransfer(): void {
  const btn = document.getElementById('transfer')!;
  const box = document.getElementById('transfer-box')!;
  let timer = 0;
  const cancel = () => {
    clearTimeout(timer);
    btn.classList.remove('pressing');
  };
  btn.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    btn.classList.add('pressing');
    timer = window.setTimeout(() => {
      btn.classList.remove('pressing');
      void sendSave();
    }, LONG_PRESS);
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, cancel);
  box.querySelector('.copy')!.addEventListener('click', async () => {
    const area = box.querySelector('textarea')!;
    area.select();
    try {
      await navigator.clipboard.writeText(area.value);
    } catch {
      document.execCommand('copy');
    }
    (box.querySelector('.copy') as HTMLButtonElement).textContent = 'コピーしました';
  });
  box.querySelector('.close')!.addEventListener('click', () => {
    box.classList.remove('open');
    (box.querySelector('.copy') as HTMLButtonElement).textContent = 'コピー';
  });
}
