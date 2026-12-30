import Phaser from 'phaser';
import './style.css';
import { GameScene } from './GameScene';
import { MissionScene } from './MissionScene';
import { BookScene } from './BookScene';
import { ZukanScene } from './ZukanScene';
import { unlockAudio } from './sound';
import { receiveSave, setupTransfer } from './transfer';
import { setupStatus } from './status';
import { setupParentGate } from './parentGate';

// 長押しメニュー・ダブルタップ拡大・ピンチ拡大を止める
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());

// リンクで記録が届いていたら、ゲームを作る前に取りこむ
await receiveSave();
setupTransfer();
setupStatus();
setupParentGate();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#bfe6ff',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 1280,
    height: 720,
  },
  // 2本目の指は無視する（手のひらが画面に触れても誤動作しにくくする）
  input: { activePointers: 1 },
  // ?zukan で、はたらく車のなかまの絵を確かめる画面を開く（?zukan=ambulance など）
  scene: new URLSearchParams(location.search).has('zukan') ? [ZukanScene] : [GameScene, MissionScene, BookScene],
});

// 開発中だけ、動作確認のためにゲームを覗けるようにする
if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game;

const start = document.getElementById('start')!;
start.addEventListener('pointerup', async () => {
  unlockAudio();
  start.classList.add('hidden');
  try {
    // Android ではフルスクリーンと横向き固定。iPhone は非対応なので何もしない
    if (document.fullscreenEnabled && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
      await (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.('landscape');
    }
  } catch {
    // 失敗しても遊べる
  }
});
