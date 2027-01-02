// 絵はすべてコードで描くオリジナル。実在の車両・会社の色やロゴはまねない。
import Phaser from 'phaser';
import { remember } from './sharp';

export const TILE = 105;

export const COLOR = {
  grass: 0x9bd770,
  grassAlt: 0x93d066,
  water: 0x5bb4e5,
  wave: 0x8fd0f2,
  road: 0x8a8f98,
  roadLine: 0xffffff,
  sidewalk: 0xeadfca,
  curb: 0xb9ad97,
  tie: 0x9a6b3f,
  rail: 0x5b6470,
  bridge: 0xd6b07a,
  bridgeEdge: 0xa27a4a,
};

type G = Phaser.GameObjects.Graphics;

function bake(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, w, h);
  remember(key, w, h, draw);
  g.destroy();
}

function wheels(g: G, xs: number[], y: number, r = 9): void {
  for (const x of xs) {
    g.fillStyle(0x1f2937).fillCircle(x, y, r);
    g.fillStyle(0xd1d5db).fillCircle(x, y, r * 0.42);
  }
}

// 車とバスは色を変えられる（いろのミッションで使う）
function drawCar(g: G, body: number): void {
  g.fillStyle(body).fillRoundedRect(6, 28, 84, 22, 8);
  g.fillStyle(body).fillRoundedRect(24, 12, 46, 22, { tl: 10, tr: 10, bl: 0, br: 0 });
  // 白い車でも形がわかるよう、うすい縁取り
  g.lineStyle(2, 0x1f2937, 0.25).strokeRoundedRect(6, 28, 84, 22, 8);
  g.strokeRoundedRect(24, 12, 46, 22, { tl: 10, tr: 10, bl: 0, br: 0 });
  g.fillStyle(0xbfe9ff).fillRoundedRect(29, 16, 17, 13, 4).fillRoundedRect(50, 16, 16, 13, 4);
  g.fillStyle(0xfde047).fillCircle(87, 36, 4);
  wheels(g, [26, 70], 51);
}

function drawBus(g: G, body: number): void {
  g.fillStyle(body).fillRoundedRect(4, 8, 88, 42, 9);
  g.lineStyle(2, 0x1f2937, 0.25).strokeRoundedRect(4, 8, 88, 42, 9);
  g.fillStyle(0xffffff, 0.85).fillRect(4, 36, 88, 5);
  g.fillStyle(0xbfe9ff);
  for (const x of [10, 28, 46, 64]) g.fillRoundedRect(x, 14, 14, 15, 3);
  g.fillRoundedRect(80, 14, 9, 18, 3);
  g.fillStyle(0xfde047).fillCircle(89, 44, 3);
  wheels(g, [24, 72], 51);
}

/** 色ちがいの車・バスの絵を用意して、そのキーを返す */
export function coloredVehicle(scene: Phaser.Scene, kind: 'car' | 'bus', color: number): string {
  const key = `${kind}-${color.toString(16)}`;
  if (!scene.textures.exists(key)) bake(scene, key, 96, 64, (g) => (kind === 'car' ? drawCar : drawBus)(g, color));
  return key;
}

export function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('car')) return; // 2つめの画面からは作り直さない

  // ── 乗り物（横から見た絵。右向きに描き、左へ進むときは反転する）
  bake(scene, 'car', 96, 64, (g) => drawCar(g, 0xef4444));
  bake(scene, 'bus', 96, 64, (g) => drawBus(g, 0x14b8a6));

  bake(scene, 'train', 96, 64, (g) => {
    g.fillStyle(0x6b7280).fillRect(8, 46, 80, 5);
    g.fillStyle(0xfff7e6).fillRoundedRect(4, 10, 88, 38, { tl: 8, tr: 24, bl: 6, br: 6 });
    g.fillStyle(0x8b5cf6).fillRect(4, 36, 88, 6);
    g.fillStyle(0xbfe9ff);
    for (const x of [12, 32, 52]) g.fillRoundedRect(x, 17, 14, 13, 3);
    g.fillRoundedRect(72, 17, 13, 13, { tl: 3, tr: 9, bl: 3, br: 3 });
    g.fillStyle(0xfde047).fillCircle(89, 42, 3);
    wheels(g, [18, 36, 60, 78], 53, 6);
  });

  bake(scene, 'fire', 96, 64, (g) => {
    g.fillStyle(0xdc2626).fillRoundedRect(4, 22, 88, 28, 6);
    g.fillStyle(0xdc2626).fillRoundedRect(62, 10, 30, 20, { tl: 4, tr: 10, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(68, 14, 18, 11, 3);
    g.fillStyle(0xd1d5db).fillRect(8, 14, 50, 4).fillRect(8, 22, 50, 3);
    for (const x of [12, 22, 32, 42, 52]) g.fillRect(x, 14, 3, 10);
    g.fillStyle(0xfde047).fillRoundedRect(66, 5, 10, 6, 2);
    g.fillStyle(0xffffff).fillRect(4, 38, 88, 3);
    wheels(g, [22, 74], 51);
  });

  bake(scene, 'ambulance', 96, 64, (g) => {
    g.fillStyle(0xffffff).fillRoundedRect(4, 14, 88, 36, { tl: 8, tr: 16, bl: 6, br: 6 });
    g.lineStyle(2, 0x9ca3af).strokeRoundedRect(4, 14, 88, 36, { tl: 8, tr: 16, bl: 6, br: 6 });
    g.fillStyle(0xf97316).fillRect(5, 34, 86, 5);
    g.fillStyle(0xbfe9ff).fillRoundedRect(70, 19, 16, 12, { tl: 3, tr: 8, bl: 3, br: 3 });
    g.fillRoundedRect(14, 19, 14, 10, 3);
    g.fillStyle(0xef4444).fillRoundedRect(40, 6, 16, 8, 3);
    wheels(g, [24, 72], 51);
  });

  // ふね：白い船体に青い帯、窓が3つの船室（オリジナルの絵）
  bake(scene, 'boat', 96, 64, (g) => {
    g.fillStyle(0xffffff).fillPoints(
      [
        { x: 2, y: 34 },
        { x: 94, y: 34 },
        { x: 84, y: 56 },
        { x: 12, y: 56 },
      ],
      true,
    );
    g.lineStyle(2, 0x1f2937, 0.25).strokePoints(
      [
        { x: 2, y: 34 },
        { x: 94, y: 34 },
        { x: 84, y: 56 },
        { x: 12, y: 56 },
      ],
      true,
    );
    g.fillStyle(0x2563eb).fillRect(6, 42, 84, 6);
    g.fillStyle(0xfef3c7).fillRoundedRect(18, 14, 60, 22, { tl: 8, tr: 8, bl: 0, br: 0 });
    g.lineStyle(2, 0x1f2937, 0.2).strokeRoundedRect(18, 14, 60, 22, { tl: 8, tr: 8, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff);
    for (const x of [23, 41, 59]) g.fillRoundedRect(x, 19, 14, 12, 3);
    g.fillStyle(0xef4444).fillRect(64, 4, 8, 12);
    g.fillStyle(0x1f2937).fillRect(64, 4, 8, 3);
    // 水しぶき
    g.fillStyle(0xffffff, 0.8).fillCircle(8, 58, 4).fillCircle(16, 60, 3);
  });

  // ── 建物
  bake(scene, 'house', 100, 100, (g) => {
    g.fillStyle(0xfde68a).fillRect(20, 46, 60, 44);
    g.fillStyle(0xf87171).fillTriangle(10, 50, 50, 12, 90, 50);
    g.fillStyle(0x92400e).fillRoundedRect(43, 64, 15, 26, { tl: 6, tr: 6, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRect(26, 56, 13, 12).fillRect(62, 56, 13, 12);
  });

  // お店（オリジナルの絵）。しましまの屋根、窓に品物。下に車を2台止められる
  bake(scene, 'shop', 100, 100, (g) => {
    g.fillStyle(0x9ca3af).fillRect(4, 66, 92, 30);
    g.fillStyle(0xffffff).fillRect(48, 70, 4, 22);
    g.fillStyle(0xfef3c7).fillRect(12, 24, 76, 42);
    for (let k = 0; k < 6; k++) {
      g.fillStyle(k % 2 ? 0xffffff : 0x22c55e).fillRect(8 + k * 14, 14, 14, 14);
      g.fillCircle(15 + k * 14, 28, 7);
    }
    g.fillStyle(0xbfe9ff).fillRect(18, 40, 28, 18);
    g.fillStyle(0xef4444).fillCircle(25, 52, 4);
    g.fillStyle(0xf59e0b).fillCircle(35, 52, 4);
    g.fillStyle(0x22c55e).fillCircle(42, 51, 3);
    g.fillStyle(0x92400e).fillRoundedRect(58, 40, 20, 26, { tl: 5, tr: 5, bl: 0, br: 0 });
  });

  // ───── パワーアップした建物（2段目・3段目）

  // おうち2：2かいだて。えんとつと花のプランター
  bake(scene, 'house-2', 100, 100, (g) => {
    g.fillStyle(0x9ca3af).fillRect(64, 8, 9, 20);
    g.fillStyle(0xfde68a).fillRect(20, 34, 60, 58);
    g.fillStyle(0xf87171).fillTriangle(10, 38, 50, 4, 90, 38);
    g.fillStyle(0xbfe9ff).fillRect(27, 43, 13, 12).fillRect(60, 43, 13, 12).fillRect(27, 64, 13, 12).fillRect(60, 64, 13, 12);
    g.fillStyle(0x92400e).fillRoundedRect(43, 66, 15, 26, { tl: 6, tr: 6, bl: 0, br: 0 });
    g.fillStyle(0x16a34a).fillRect(26, 77, 15, 4).fillRect(59, 77, 15, 4);
    g.fillStyle(0xf472b6).fillCircle(29, 76, 2.5).fillCircle(35, 75, 2.5).fillCircle(62, 76, 2.5).fillCircle(69, 75, 2.5);
  });
  // おうち3：大きなおやしき。まんなかの塔、金のドアノブ、生け垣
  bake(scene, 'house-3', 100, 100, (g) => {
    g.fillStyle(0xfef3c7).fillRect(4, 46, 92, 46);
    g.fillStyle(0xef4444).fillRect(2, 40, 30, 9).fillRect(68, 40, 30, 9);
    g.fillStyle(0xfde68a).fillRect(28, 24, 44, 68);
    g.fillStyle(0xdc2626).fillTriangle(22, 28, 50, 2, 78, 28);
    g.fillStyle(0xfacc15).fillCircle(50, 4, 4);
    g.fillStyle(0xbfe9ff);
    g.fillRect(9, 55, 12, 12).fillRect(9, 73, 12, 11).fillRect(79, 55, 12, 12).fillRect(79, 73, 12, 11);
    g.fillRect(34, 34, 11, 11).fillRect(55, 34, 11, 11);
    g.fillStyle(0x7c2d12).fillRoundedRect(42, 62, 16, 30, { tl: 8, tr: 8, bl: 0, br: 0 });
    g.fillStyle(0xfacc15).fillCircle(54, 78, 2);
    g.fillStyle(0x15803d);
    for (const x of [8, 18, 28, 72, 82, 92]) g.fillCircle(x, 93, 6);
  });
  // き2：りんごの木
  bake(scene, 'tree-2', 100, 100, (g) => {
    g.fillStyle(0x92400e).fillRect(44, 56, 12, 36);
    g.fillStyle(0x16a34a).fillCircle(30, 52, 21).fillCircle(70, 52, 21);
    g.fillStyle(0x22c55e).fillCircle(50, 34, 29);
    g.fillStyle(0x4ade80).fillCircle(40, 24, 9);
    g.fillStyle(0xef4444);
    for (const [x, y] of [[38, 42], [60, 28], [68, 52], [30, 58], [52, 54], [46, 20]]) g.fillCircle(x, y, 4.5);
  });
  // き3：さくらの大きな木。花びらが舞う
  bake(scene, 'tree-3', 100, 100, (g) => {
    g.fillStyle(0x7c2d12).fillRect(44, 58, 13, 34);
    g.fillStyle(0xf9a8d4).fillCircle(26, 52, 22).fillCircle(74, 52, 22).fillCircle(50, 30, 32);
    g.fillStyle(0xfbcfe8).fillCircle(36, 28, 14).fillCircle(66, 36, 14);
    g.fillStyle(0xffffff);
    for (const [x, y] of [[30, 44], [44, 18], [62, 22], [72, 48], [52, 46], [20, 58], [80, 60]]) g.fillCircle(x, y, 3);
    g.fillStyle(0xf9a8d4).fillCircle(24, 94, 2.5).fillCircle(70, 95, 2.5).fillCircle(86, 90, 2);
  });
  // おみせ2：大きなお店。風船つき
  bake(scene, 'shop-2', 100, 100, (g) => {
    g.fillStyle(0x9ca3af).fillRect(4, 66, 92, 30);
    g.fillStyle(0xffffff).fillRect(48, 70, 4, 22);
    g.fillStyle(0xfef3c7).fillRect(6, 22, 88, 44);
    for (let k = 0; k < 7; k++) {
      g.fillStyle(k % 2 ? 0xffffff : 0xef4444).fillRect(4 + k * 13.2, 12, 13.2, 14);
      g.fillCircle(10.6 + k * 13.2, 26, 6.6);
    }
    g.fillStyle(0xbfe9ff).fillRect(12, 38, 44, 20);
    g.fillStyle(0xef4444).fillCircle(20, 51, 4);
    g.fillStyle(0xf59e0b).fillCircle(30, 51, 4);
    g.fillStyle(0x22c55e).fillCircle(40, 51, 4);
    g.fillStyle(0xa855f7).fillCircle(49, 51, 4);
    g.fillStyle(0x92400e).fillRoundedRect(64, 38, 22, 28, { tl: 5, tr: 5, bl: 0, br: 0 });
    g.lineStyle(1.5, 0x6b7280).lineBetween(6, 10, 9, 30).lineBetween(94, 10, 91, 30);
    g.fillStyle(0xf472b6).fillCircle(6, 7, 6);
    g.fillStyle(0x3b82f6).fillCircle(94, 7, 6);
  });
  // おみせ3：デパート。たくさんの窓と、上の看板
  bake(scene, 'shop-3', 100, 100, (g) => {
    g.fillStyle(0x9ca3af).fillRect(4, 66, 92, 30);
    g.fillStyle(0xffffff).fillRect(48, 70, 4, 22);
    g.fillStyle(0xe0e7ff).fillRect(8, 6, 84, 60);
    g.fillStyle(0xfacc15).fillRect(8, 0, 84, 10);
    g.fillStyle(0xef4444).fillRect(8, 8, 84, 3);
    g.fillStyle(0xbfe9ff);
    for (const y of [16, 30]) for (const x of [14, 30, 46, 62, 78]) g.fillRect(x, y, 10, 9);
    g.fillStyle(0x22c55e).fillRect(6, 44, 88, 7);
    g.fillStyle(0xbfe9ff).fillRect(12, 52, 28, 13).fillRect(62, 52, 26, 13);
    g.fillStyle(0x92400e).fillRect(44, 52, 14, 14);
  });
  // ほかの建物のパワーアップのしるし（2段目：旗、3段目：金の星）
  bake(scene, 'decor-flag', 30, 36, (g) => {
    g.fillStyle(0x6b7280).fillRect(3, 2, 3, 34);
    g.fillStyle(0xef4444).fillTriangle(6, 3, 28, 10, 6, 18);
  });
  bake(scene, 'decor-star', 34, 34, (g) => {
    const pts: Phaser.Math.Vector2[] = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      const r = k % 2 ? 7 : 16;
      pts.push(new Phaser.Math.Vector2(17 + Math.cos(a) * r, 17 + Math.sin(a) * r));
    }
    g.fillStyle(0xfacc15).fillPoints(pts, true);
    g.lineStyle(2, 0xd97706).strokePoints(pts, true);
  });

  // 駐車場。白い線で4台分に分け、左上に青い看板
  bake(scene, 'parking', 100, 100, (g) => {
    g.fillStyle(0x9ca3af).fillRoundedRect(4, 10, 92, 86, 8);
    g.fillStyle(0xffffff).fillRect(48, 16, 4, 74).fillRect(10, 52, 80, 3);
    g.fillStyle(0x2563eb).fillRoundedRect(2, 0, 24, 24, 6);
    g.fillStyle(0xffffff).fillRect(9, 5, 4, 15).fillRoundedRect(9, 5, 12, 9, 4);
    g.fillStyle(0x2563eb).fillRect(13, 8, 4, 3);
  });

  bake(scene, 'tree', 100, 100, (g) => {
    g.fillStyle(0x92400e).fillRect(45, 58, 10, 32);
    g.fillStyle(0x16a34a).fillCircle(36, 54, 17).fillCircle(64, 54, 17);
    g.fillStyle(0x22c55e).fillCircle(50, 40, 25);
    g.fillStyle(0x4ade80).fillCircle(42, 32, 8);
  });

  // 消防署（オリジナルの絵。赤い車庫の扉と見張り台）
  // 消防署。車庫の扉が2つ（左に消防車、右に救急車が入る）。開いた扉と中の車は地図の上に重ねて描く
  bake(scene, 'firestation', 100, 100, (g) => {
    g.fillStyle(0xf3e8d2).fillRect(6, 40, 88, 52);
    g.fillStyle(0xdc2626).fillRect(2, 30, 96, 13);
    g.fillStyle(0xfacc15).fillCircle(50, 22, 8);
    g.fillStyle(0xdc2626).fillCircle(50, 22, 4);
    g.fillStyle(0xb91c1c);
    g.fillRoundedRect(10, 52, 38, 40, { tl: 6, tr: 6, bl: 0, br: 0 }).fillRoundedRect(52, 52, 38, 40, { tl: 6, tr: 6, bl: 0, br: 0 });
    g.fillStyle(0xffffff, 0.8);
    for (const y of [60, 68, 76, 84]) g.fillRect(14, y, 30, 3).fillRect(56, y, 30, 3);
  });

  // パトカー（オリジナルの絵。白と黒のボディに赤いランプ）
  bake(scene, 'police', 96, 64, (g) => {
    g.fillStyle(0x1f2937).fillRoundedRect(4, 30, 88, 20, 7);
    g.fillStyle(0xffffff).fillRoundedRect(4, 26, 88, 12, { tl: 7, tr: 7, bl: 0, br: 0 });
    g.fillStyle(0xffffff).fillRoundedRect(24, 12, 48, 18, { tl: 10, tr: 10, bl: 0, br: 0 });
    g.lineStyle(2, 0x9ca3af).strokeRoundedRect(24, 12, 48, 18, { tl: 10, tr: 10, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(29, 15, 17, 12, 3).fillRoundedRect(50, 15, 17, 12, 3);
    g.fillStyle(0xef4444).fillRoundedRect(40, 4, 16, 9, 3);
    g.fillStyle(0xfde047).fillCircle(90, 35, 3);
    g.fillStyle(0xfacc15).fillRect(40, 40, 16, 4);
    wheels(g, [24, 72], 51);
  });

  // 警察署（オリジナルの絵。青い屋根と車庫、赤いランプ）
  const policeStation = (open: boolean) => (g: G) => {
    g.fillStyle(0xe5e7eb).fillRect(8, 34, 84, 56);
    g.fillStyle(0x2563eb).fillTriangle(2, 36, 50, 8, 98, 36);
    g.fillStyle(0xef4444).fillCircle(50, 24, 6);
    g.fillStyle(0xbfe9ff).fillRect(14, 46, 16, 14).fillRect(14, 68, 16, 14);
    if (open) {
      g.fillStyle(0x374151).fillRoundedRect(38, 50, 46, 40, { tl: 6, tr: 6, bl: 0, br: 0 });
      g.fillStyle(0x1d4ed8).fillRect(38, 50, 46, 7);
    } else {
      g.fillStyle(0x1d4ed8).fillRoundedRect(40, 52, 42, 38, { tl: 6, tr: 6, bl: 0, br: 0 });
      g.fillStyle(0xffffff, 0.8);
      for (const y of [60, 68, 76, 84]) g.fillRect(44, y, 34, 3);
    }
  };
  bake(scene, 'policestation', 100, 100, policeStation(false));

  // どろぼう（こわくないよう、まるい顔に目かくしをした、しましまの服の人）
  bake(scene, 'thief', 64, 80, (g) => {
    g.fillStyle(0x6b7280).fillCircle(50, 52, 13); // ふくろ
    g.fillStyle(0x4b5563).fillRect(46, 37, 8, 6);
    g.fillStyle(0x111827).fillRoundedRect(14, 42, 30, 30, 8); // しましまの服
    g.fillStyle(0xffffff);
    for (const y of [48, 57, 66]) g.fillRect(14, y, 30, 4);
    g.fillStyle(0xfcd9b6).fillCircle(29, 26, 15); // 顔
    g.fillStyle(0x111827).fillRoundedRect(13, 20, 32, 9, 4); // 目かくし
    g.fillStyle(0xffffff).fillCircle(23, 24, 3).fillCircle(35, 24, 3);
    g.fillStyle(0x111827).fillRoundedRect(15, 8, 28, 10, { tl: 8, tr: 8, bl: 0, br: 0 }); // ぼうし
  });

  // 踏切（オリジナルの絵）。カードの絵と、地図で使う遮断機の棒
  bake(scene, 'crossing', 100, 100, (g) => {
    g.fillStyle(0x374151).fillRect(46, 30, 8, 64);
    g.fillStyle(0x111827).fillCircle(36, 44, 9).fillCircle(64, 44, 9);
    g.fillStyle(0xef4444).fillCircle(36, 44, 6).fillCircle(64, 44, 6);
    // ばってんの看板（黄色と黒）
    g.lineStyle(9, 0xfacc15);
    g.lineBetween(30, 8, 70, 30).lineBetween(70, 8, 30, 30);
    g.lineStyle(3, 0x111827);
    g.lineBetween(30, 8, 70, 30).lineBetween(70, 8, 30, 30);
    // 遮断機の棒
    g.fillStyle(0xfacc15).fillRect(54, 66, 44, 8);
    g.fillStyle(0x111827);
    for (const x of [60, 72, 84]) g.fillRect(x, 66, 6, 8);
    g.fillStyle(0x9ca3af).fillRect(40, 90, 20, 6);
  });
  bake(scene, 'gate-bar', 10, 64, (g) => {
    g.fillStyle(0xfacc15).fillRoundedRect(1, 0, 8, 64, 3);
    g.fillStyle(0x111827);
    for (const y of [6, 22, 38, 54]) g.fillRect(1, y, 8, 7);
  });
  bake(scene, 'gate-post', 22, 22, (g) => {
    g.fillStyle(0x111827).fillCircle(11, 11, 10);
    g.fillStyle(0x9ca3af).fillCircle(11, 11, 6);
  });

  // 病院（オリジナルの絵。赤十字は使わず、ハートの看板）
  bake(scene, 'hospital', 100, 100, (g) => {
    g.fillStyle(0xffffff).fillRect(10, 26, 80, 66);
    g.lineStyle(2, 0xcbd5e1).strokeRect(10, 26, 80, 66);
    g.fillStyle(0x7dd3fc).fillRect(6, 20, 88, 10);
    g.fillStyle(0xbfe9ff);
    for (const x of [18, 38, 62]) g.fillRect(x, 40, 14, 12);
    for (const x of [18, 66]) g.fillRect(x, 62, 14, 12);
    g.fillStyle(0x7dd3fc).fillRoundedRect(40, 64, 20, 28, { tl: 8, tr: 8, bl: 0, br: 0 });
    // ハートの看板
    g.fillStyle(0xffffff).fillCircle(50, 12, 12);
    g.fillStyle(0xf472b6).fillCircle(45, 10, 5).fillCircle(55, 10, 5).fillTriangle(40, 12, 60, 12, 50, 22);
  });

  // けがをした人（ばんそうこうと包帯）と、なおった人（にこにこ）
  const person = (hurt: boolean) => (g: G) => {
    g.fillStyle(0x60a5fa).fillRoundedRect(16, 42, 32, 30, 8);
    g.fillStyle(0x1e3a8a).fillRect(20, 70, 9, 8).fillRect(35, 70, 9, 8);
    g.fillStyle(0xfcd9b6).fillCircle(32, 26, 16);
    g.fillStyle(0x7c2d12).fillRoundedRect(16, 8, 32, 12, { tl: 10, tr: 10, bl: 2, br: 2 });
    g.fillStyle(0x111827).fillCircle(26, 27, 2.5).fillCircle(38, 27, 2.5);
    if (hurt) {
      g.fillStyle(0xffffff).fillRect(16, 14, 32, 6); // 頭の包帯
      g.fillStyle(0xfda4af).fillRoundedRect(36, 32, 9, 5, 2); // ほっぺのばんそうこう
      g.lineStyle(2, 0x111827).lineBetween(28, 36, 36, 36);
    } else {
      g.lineStyle(2, 0x111827);
      g.beginPath();
      g.arc(32, 32, 6, 0.2, Math.PI - 0.2);
      g.strokePath();
      g.fillStyle(0xf9a8d4).fillCircle(22, 32, 3).fillCircle(42, 32, 3);
    }
  };
  bake(scene, 'patient', 64, 80, person(true));
  bake(scene, 'person', 64, 80, person(false));

  // 火事の炎と、消火の水
  bake(scene, 'flame', 60, 70, (g) => {
    g.fillStyle(0xf97316).fillCircle(30, 46, 22).fillTriangle(10, 40, 30, 0, 50, 40);
    g.fillStyle(0xfb923c).fillTriangle(6, 52, 14, 22, 26, 44).fillTriangle(54, 52, 46, 22, 34, 44);
    g.fillStyle(0xfde047).fillCircle(30, 52, 12).fillTriangle(20, 50, 30, 24, 40, 50);
  });

  // バス停（オリジナルの絵）。道の向きに合わせて2種類。道のふちに看板とベンチ
  const busSign = (g: G, x: number, y: number) => {
    g.fillStyle(0x6b7280).fillRect(x - 2, y, 5, 30);
    g.fillStyle(0xffffff).fillCircle(x, y, 14);
    g.fillStyle(0x16a34a).fillCircle(x, y, 11);
    // 白いバスの形
    g.fillStyle(0xffffff).fillRoundedRect(x - 7, y - 5, 14, 9, 2);
    g.fillStyle(0x16a34a).fillRect(x - 5, y - 3, 4, 3).fillRect(x + 1, y - 3, 4, 3);
    g.fillStyle(0xffffff).fillCircle(x - 4, y + 5, 2).fillCircle(x + 4, y + 5, 2);
  };
  bake(scene, 'busstop-h', TILE, TILE, (g) => {
    g.fillStyle(0x92400e).fillRoundedRect(34, 16, 56, 7, 3);
    busSign(g, 16, 15);
  });
  bake(scene, 'busstop-v', TILE, TILE, (g) => {
    g.fillStyle(0x92400e).fillRoundedRect(84, 34, 7, 56, 3);
    busSign(g, 90, 15);
  });
  // カード用の絵（看板とベンチと道）
  bake(scene, 'busstop', 100, 100, (g) => {
    g.fillStyle(COLOR.road).fillRect(0, 60, 100, 34);
    g.fillStyle(0x92400e).fillRoundedRect(36, 44, 52, 8, 3);
    g.fillStyle(0x6b7280).fillRect(16, 30, 6, 32);
    g.fillStyle(0xffffff).fillCircle(19, 24, 16);
    g.fillStyle(0x16a34a).fillCircle(19, 24, 12);
    g.fillStyle(0xffffff).fillRect(13, 20, 12, 8);
  });

  // お客さん（服の色ちがい）と、乗り物の窓から見える顔
  for (const color of RIDER_COLORS) {
    bake(scene, `rider-${color.toString(16)}`, 64, 80, (g) => {
      g.fillStyle(color).fillRoundedRect(16, 42, 32, 30, 8);
      g.fillStyle(0x374151).fillRect(20, 70, 9, 8).fillRect(35, 70, 9, 8);
      g.fillStyle(0xfcd9b6).fillCircle(32, 26, 16);
      g.fillStyle(0x7c2d12).fillRoundedRect(16, 8, 32, 12, { tl: 10, tr: 10, bl: 2, br: 2 });
      g.fillStyle(0x111827).fillCircle(26, 27, 2.5).fillCircle(38, 27, 2.5);
      g.lineStyle(2, 0x111827);
      g.beginPath();
      g.arc(32, 31, 5, 0.3, Math.PI - 0.3);
      g.strokePath();
    });
    bake(scene, `head-${color.toString(16)}`, 16, 16, (g) => {
      g.fillStyle(0xfcd9b6).fillCircle(8, 9, 6);
      g.fillStyle(color).fillRoundedRect(2, 1, 12, 5, { tl: 4, tr: 4, bl: 0, br: 0 });
    });
  }

  // 駅は線路の向きに合わせて2種類
  bake(scene, 'station-h', TILE, TILE, (g) => {
    g.fillStyle(0xd1d5db).fillRect(2, 72, TILE - 4, 22);
    g.fillStyle(0xfacc15).fillRect(2, 72, TILE - 4, 4);
    g.fillStyle(0x6b7280).fillRect(14, 20, 6, 52).fillRect(TILE - 20, 20, 6, 52);
    g.fillStyle(0xf59e0b).fillRoundedRect(4, 10, TILE - 8, 14, 6);
    g.fillStyle(0xffffff).fillCircle(TILE / 2, 17, 4);
  });

  bake(scene, 'station-v', TILE, TILE, (g) => {
    g.fillStyle(0xd1d5db).fillRect(74, 2, 24, TILE - 4);
    g.fillStyle(0xfacc15).fillRect(74, 2, 4, TILE - 4);
    g.fillStyle(0x6b7280).fillRect(84, 14, 6, 60);
    g.fillStyle(0xf59e0b).fillRoundedRect(66, 6, 38, 14, 6);
    g.fillStyle(0xffffff).fillCircle(85, 13, 4);
  });

  // 船着場：川の側に木の桟橋、反対側に小屋と2台分の駐車場。川の向きごとに描く
  for (const side of ['e', 'w', 's', 'n'] as const) bake(scene, `pier-${side}`, TILE, TILE, (g) => drawPier(g, side));
  // カード用：桟橋の向こうに川も描いて、川のとなりに置く物だと分かるようにする
  bake(scene, 'icon-pier', TILE + 50, TILE, (g) => {
    drawPier(g, 'e');
    g.fillStyle(COLOR.water).fillRect(TILE, 0, 50, TILE);
    g.fillStyle(COLOR.wave);
    for (const [x, y] of [[8, 16], [20, 40], [6, 64], [22, 88]]) g.fillRoundedRect(TILE + x, y, 22, 5, 2.5);
  });

  // ── カード用の道・線路の絵（地図と同じ描き方）
  const icon = (key: string, draw: (g: G) => void) =>
    bake(scene, key, 100, 100, (g) => {
      g.fillStyle(COLOR.grass).fillRoundedRect(0, 0, 100, 100, 14);
      draw(g);
    });
  icon('icon-road', (g) => drawRoadPiece(g, 50, 50, 100, STRAIGHT_H));
  icon('icon-roadCurve', (g) => drawRoadPiece(g, 50, 50, 100, CURVE_ES));
  icon('icon-rail', (g) => drawRailPiece(g, 50, 50, 100, STRAIGHT_H));
  icon('icon-railCurve', (g) => drawRailPiece(g, 50, 50, 100, CURVE_ES));
  icon('icon-roadTee', (g) => drawRoadPiece(g, 50, 50, 100, TEE_EWS));
  icon('icon-roadCross', (g) => drawRoadPiece(g, 50, 50, 100, CROSS));
  icon('icon-railTee', (g) => drawRailPiece(g, 50, 50, 100, TEE_EWS));
  // 橋のカードは川の色の上に描いて、ふつうの道・線路と見分けられるようにする
  const bridgeIcon = (key: string, piece: (g: G) => void) =>
    bake(scene, key, 100, 100, (g) => {
      g.fillStyle(COLOR.water).fillRoundedRect(0, 0, 100, 100, 14);
      g.fillStyle(COLOR.wave).fillRoundedRect(10, 8, 26, 6, 3).fillRoundedRect(62, 86, 26, 6, 3);
      drawBridgePiece(g, 50, 50, 100, STRAIGHT_H);
      piece(g);
    });
  bridgeIcon('icon-roadBridge', (g) => drawRoadPiece(g, 50, 50, 100, STRAIGHT_H));
  bridgeIcon('icon-railBridge', (g) => drawRailPiece(g, 50, 50, 100, STRAIGHT_H));
  // 川のカード：上下が草の岸で、まんなかを川が流れる
  bake(scene, 'icon-river', 100, 100, (g) => {
    g.fillStyle(COLOR.grass).fillRoundedRect(0, 0, 100, 100, 14);
    g.fillStyle(COLOR.water).fillRect(0, 22, 100, 56);
    g.fillStyle(COLOR.wave).fillRoundedRect(12, 36, 26, 6, 3).fillRoundedRect(60, 58, 26, 6, 3);
  });

  // ミッションの星
  bake(scene, 'star', 100, 100, (g) => {
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 20 : 46;
      pts.push({ x: 50 + Math.cos(a) * r, y: 52 + Math.sin(a) * r });
    }
    g.fillStyle(0xfacc15).fillPoints(pts, true);
    g.lineStyle(4, 0xf59e0b).strokePoints(pts, true);
  });

  // もういちど聞くボタンのスピーカー
  bake(scene, 'speaker', 100, 100, (g) => {
    g.fillStyle(0xffffff).fillCircle(50, 50, 48);
    g.fillStyle(0x3b82f6).fillRect(22, 38, 14, 24).fillTriangle(30, 50, 52, 24, 52, 76);
    g.lineStyle(6, 0x3b82f6);
    for (const r of [14, 26]) {
      g.beginPath();
      g.arc(54, 50, r, -0.8, 0.8, false);
      g.strokePath();
    }
  });

  // 「まわるよ」の印
  bake(scene, 'rotate', 64, 64, (g) => {
    g.fillStyle(0xffffff).fillCircle(32, 32, 30);
    g.lineStyle(7, 0xf59e0b);
    g.beginPath();
    g.arc(32, 32, 16, Phaser.Math.DegToRad(-60), Phaser.Math.DegToRad(200), false);
    g.strokePath();
    const a = Phaser.Math.DegToRad(-60);
    const ax = 32 + Math.cos(a) * 16;
    const ay = 32 + Math.sin(a) * 16;
    g.fillStyle(0xf59e0b).fillTriangle(ax - 9, ay - 8, ax + 10, ay - 4, ax - 2, ay + 12);
  });
}

// 方向のビット：東=1 西=2 南=4 北=8（model.ts と同じ）
const STRAIGHT_H = 0b0011; // 東西
const CURVE_ES = 0b0101; // 東と南
const isStraightMask = (m: number) => m === 0b0011 || m === 0b1100;
const TEE_EWS = 0b0111; // 東・西・南（南に分かれる T字）
const CROSS = 0b1111;
const bitCount = (m: number) => [1, 2, 4, 8].filter((b) => m & b).length;
// 向き（東=1 西=2 南=4 北=8）ごとの、マスのまんなかから辺へのずれ
const DIR_VEC: Array<[number, number, number]> = [
  [1, 1, 0],
  [2, -1, 0],
  [4, 0, 1],
  [8, 0, -1],
];

/** カーブの中心（マスの角）と、弧の始まりと広がり */
function curveGeom(cx: number, cy: number, s: number, mask: number) {
  const half = s / 2;
  const h = mask & 1 ? 1 : -1; // 東なら +1
  const v = mask & 4 ? 1 : -1; // 南なら +1
  const a1 = Math.atan2(-v, 0);
  const a2 = Math.atan2(0, -h);
  return { ox: cx + h * half, oy: cy + v * half, a1, sweep: Phaser.Math.Angle.Wrap(a2 - a1), r: half };
}

function arc(g: G, ox: number, oy: number, r: number, from: number, sweep: number): void {
  g.beginPath();
  g.arc(ox, oy, r, from, from + sweep, sweep < 0);
  g.strokePath();
}

/** 歩道の外はばは、マスの何倍か（車道は 0.5） */
const WALK_W = 0.95;

export function drawRoadPiece(g: G, cx: number, cy: number, s: number, mask: number): void {
  const half = s / 2;
  const w = s * 0.5;
  // 両がわの歩道と、車道とのさかいの ふち石
  for (const [ww, color] of [[s * WALK_W, COLOR.sidewalk], [w + s * 0.05, COLOR.curb]] as const) {
    if (bitCount(mask) === 2 && !isStraightMask(mask)) {
      const { ox, oy, a1, sweep, r } = curveGeom(cx, cy, s, mask);
      g.lineStyle(ww, color);
      arc(g, ox, oy, r, a1, sweep);
      continue;
    }
    g.fillStyle(color);
    if (bitCount(mask) >= 3) g.fillRect(cx - ww / 2, cy - ww / 2, ww, ww);
    for (const [b, dx, dy] of DIR_VEC) {
      if (!(mask & b)) continue;
      if (dx) g.fillRect(dx > 0 ? cx : cx - half, cy - ww / 2, half, ww);
      else g.fillRect(cx - ww / 2, dy > 0 ? cy : cy - half, ww, half);
    }
  }
  if (bitCount(mask) >= 3) {
    // 分かれ道（T字路・十字路）：まんなかの四角から、出口の辺へ道をのばす
    g.fillStyle(COLOR.road).fillRect(cx - w / 2, cy - w / 2, w, w);
    for (const [b, dx, dy] of DIR_VEC) {
      if (!(mask & b)) continue;
      if (dx) g.fillRect(dx > 0 ? cx : cx - half, cy - w / 2, half, w);
      else g.fillRect(cx - w / 2, dy > 0 ? cy : cy - half, w, half);
    }
    // 白い線は、まんなかの四角の外（辺に近いほう）だけ
    g.fillStyle(COLOR.roadLine);
    for (const [b, dx, dy] of DIR_VEC) {
      if (!(mask & b)) continue;
      const o = w / 2 + (half - w / 2 - s * 0.16) / 2;
      if (dx) g.fillRect(cx + dx * o - (dx > 0 ? 0 : s * 0.16), cy - 3, s * 0.16, 6);
      else g.fillRect(cx - 3, cy + dy * o - (dy > 0 ? 0 : s * 0.16), 6, s * 0.16);
    }
    return;
  }
  if (isStraightMask(mask)) {
    const horiz = mask === STRAIGHT_H;
    g.fillStyle(COLOR.road);
    if (horiz) g.fillRect(cx - half, cy - w / 2, s, w);
    else g.fillRect(cx - w / 2, cy - half, w, s);
    g.fillStyle(COLOR.roadLine);
    for (const o of [-0.36, 0.14]) {
      if (horiz) g.fillRect(cx + o * s, cy - 3, s * 0.22, 6);
      else g.fillRect(cx - 3, cy + o * s, 6, s * 0.22);
    }
    return;
  }
  const { ox, oy, a1, sweep, r } = curveGeom(cx, cy, s, mask);
  g.lineStyle(w, COLOR.road);
  arc(g, ox, oy, r, a1, sweep);
  g.lineStyle(6, COLOR.roadLine);
  arc(g, ox, oy, r, a1 + sweep * 0.1, sweep * 0.28);
  arc(g, ox, oy, r, a1 + sweep * 0.6, sweep * 0.28);
}

export function drawRailPiece(g: G, cx: number, cy: number, s: number, mask: number): void {
  const half = s / 2;
  const gauge = s * 0.13;
  if (bitCount(mask) >= 3) {
    // 分岐：まっすぐの線路と、そこから分かれるカーブを重ねる
    const straight = (mask & 0b0011) === 0b0011 ? 0b0011 : 0b1100;
    const branch = mask & ~straight;
    // 枕木は、まっすぐの線路と、分かれる側の半分だけに並べる（カーブの枕木まで描くと、ごちゃごちゃになる）
    for (const [b, dx, dy] of DIR_VEC) {
      if (!(branch & b)) continue;
      g.fillStyle(COLOR.tie);
      for (const k of [3, 5]) {
        const o = (k * s) / 12;
        if (dx) g.fillRect(cx + dx * o - 4, cy - gauge - 9, 8, gauge * 2 + 18);
        else g.fillRect(cx - gauge - 9, cy + dy * o - 4, gauge * 2 + 18, 8);
      }
    }
    drawRailPiece(g, cx, cy, s, straight);
    // 分かれるレール（カーブ）
    g.lineStyle(6, COLOR.rail);
    for (const b of [1, 2, 4, 8]) {
      if (!(branch & b)) continue;
      for (const a of [1, 2, 4, 8]) {
        if (!(straight & a)) continue;
        const { ox, oy, a1, sweep, r } = curveGeom(cx, cy, s, b | a);
        arc(g, ox, oy, r - gauge, a1, sweep);
        arc(g, ox, oy, r + gauge, a1, sweep);
      }
    }
    return;
  }
  if (isStraightMask(mask)) {
    const horiz = mask === STRAIGHT_H;
    g.fillStyle(COLOR.tie);
    for (let k = 0; k < 6; k++) {
      // マスの境目をまたいでも枕木が等間隔に並ぶ位置
      const o = ((k + 0.5) * s) / 6 - half;
      if (horiz) g.fillRect(cx + o - 4, cy - gauge - 9, 8, gauge * 2 + 18);
      else g.fillRect(cx - gauge - 9, cy + o - 4, gauge * 2 + 18, 8);
    }
    g.fillStyle(COLOR.rail);
    if (horiz) g.fillRect(cx - half, cy - gauge - 3, s, 6).fillRect(cx - half, cy + gauge - 3, s, 6);
    else g.fillRect(cx - gauge - 3, cy - half, 6, s).fillRect(cx + gauge - 3, cy - half, 6, s);
    return;
  }
  const { ox, oy, a1, sweep, r } = curveGeom(cx, cy, s, mask);
  g.lineStyle(8, COLOR.tie);
  for (let k = 0; k < 4; k++) {
    const a = a1 + (sweep * (k + 0.5)) / 4;
    const r0 = r - gauge - 9;
    const r1 = r + gauge + 9;
    g.lineBetween(ox + Math.cos(a) * r0, oy + Math.sin(a) * r0, ox + Math.cos(a) * r1, oy + Math.sin(a) * r1);
  }
  g.lineStyle(6, COLOR.rail);
  arc(g, ox, oy, r - gauge, a1, sweep);
  arc(g, ox, oy, r + gauge, a1, sweep);
}

/** 横断歩道。(cx, cy) は車道のまんなか、horiz は車が横に走る道か */
export function drawZebra(g: G, cx: number, cy: number, s: number, horiz: boolean): void {
  const long = s * 0.2; // 車の進む向きの長さ
  const w = s * 0.5;
  g.fillStyle(COLOR.road);
  if (horiz) g.fillRect(cx - long / 2 - 2, cy - w / 2, long + 4, w);
  else g.fillRect(cx - w / 2, cy - long / 2 - 2, w, long + 4);
  g.fillStyle(COLOR.roadLine);
  const n = 5;
  const bar = w / (n * 2 - 0.4);
  for (let k = 0; k < n; k++) {
    const o = -w / 2 + bar * (k * 2 + 0.3);
    if (horiz) g.fillRect(cx - long / 2, cy + o, long, bar);
    else g.fillRect(cx + o, cy - long / 2, bar, long);
  }
}

/** 川の上の橋（まっすぐだけ）。道の橋は、歩道のぶん広い */
export function drawBridgePiece(g: G, cx: number, cy: number, s: number, mask: number, road = true): void {
  const half = s / 2;
  const e = road ? s * 0.02 : 4;
  const w = s * (road ? 0.96 : 0.72);
  const horiz = mask === STRAIGHT_H;
  g.fillStyle(COLOR.bridgeEdge);
  if (horiz) g.fillRect(cx - half, cy - w / 2 - e, s, w + e * 2);
  else g.fillRect(cx - w / 2 - e, cy - half, w + e * 2, s);
  g.fillStyle(COLOR.bridge);
  if (horiz) g.fillRect(cx - half, cy - w / 2, s, w);
  else g.fillRect(cx - w / 2, cy - half, w, s);
}

/**
 * 船着場の絵。side は川がある向き。桟橋（木の板）を川の側に、小屋と駐車場を岸の側に描く。
 * 駐車場の場所と、人が待つ場所は PIER_LAYOUT と同じにする
 */
function drawPier(g: G, side: 'e' | 'w' | 's' | 'n'): void {
  const S = TILE;
  const L = PIER_LAYOUT[side];
  // 地面（草）
  g.fillStyle(COLOR.grass).fillRect(0, 0, S, S);
  // 桟橋
  const d = L.dock;
  g.fillStyle(0xc08a4e).fillRect(d.x, d.y, d.w, d.h);
  g.lineStyle(2, 0x8a5a2b, 0.7);
  const vertical = d.h > d.w;
  for (let k = 6; k < (vertical ? d.h : d.w); k += 10) {
    if (vertical) g.lineBetween(d.x, d.y + k, d.x + d.w, d.y + k);
    else g.lineBetween(d.x + k, d.y, d.x + k, d.y + d.h);
  }
  // 浮き輪
  g.lineStyle(5, 0xef4444).strokeCircle(L.ring.x, L.ring.y, 7);
  g.lineStyle(2, 0xffffff).strokeCircle(L.ring.x, L.ring.y, 7);
  // 駐車場
  const p = L.lot;
  g.fillStyle(0x9ca3af).fillRect(p.x, p.y, p.w, p.h);
  g.lineStyle(3, 0xffffff);
  if (p.w > p.h) g.lineBetween(p.x + p.w / 2, p.y + 4, p.x + p.w / 2, p.y + p.h - 4);
  else g.lineBetween(p.x + 4, p.y + p.h / 2, p.x + p.w - 4, p.y + p.h / 2);
  // 小屋（きっぷ売り場）：青い屋根の小さな小屋
  const h = L.hut;
  g.fillStyle(0xfef3c7).fillRect(h.x, h.y + 12, 36, 26);
  g.fillStyle(0x0ea5e9).fillTriangle(h.x - 5, h.y + 14, h.x + 18, h.y - 4, h.x + 41, h.y + 14);
  g.fillStyle(0xbfe9ff).fillRect(h.x + 6, h.y + 18, 24, 10);
  g.fillStyle(0x92400e).fillRect(h.x + 14, h.y + 30, 8, 8);
}

/** 船着場のマスの中の配置（マスの左上から）。駐車場の車の場所と、桟橋で待つ人の場所 */
export const PIER_LAYOUT = {
  e: { dock: { x: 72, y: 0, w: 33, h: 105 }, lot: { x: 6, y: 50, w: 62, h: 50 }, hut: { x: 10, y: 8 }, ring: { x: 60, y: 22 } },
  w: { dock: { x: 0, y: 0, w: 33, h: 105 }, lot: { x: 37, y: 50, w: 62, h: 50 }, hut: { x: 62, y: 8 }, ring: { x: 45, y: 22 } },
  s: { dock: { x: 0, y: 72, w: 105, h: 33 }, lot: { x: 46, y: 6, w: 54, h: 62 }, hut: { x: 8, y: 14 }, ring: { x: 22, y: 60 } },
  n: { dock: { x: 0, y: 0, w: 105, h: 33 }, lot: { x: 46, y: 37, w: 54, h: 62 }, hut: { x: 8, y: 52 }, ring: { x: 22, y: 45 } },
} as const;

/** お客さんの服の色 */
export const RIDER_COLORS = [0xef4444, 0x3b82f6, 0x22c55e, 0xf59e0b, 0xa855f7];

/** 指で運んでいるときの絵。船着場は、置くマスの分だけ（川は入れない） */
export const carryKey = (kind: string) => (kind === 'pier' ? 'pier-e' : iconKey(kind));

export function iconKey(kind: string): string {
  if (kind === 'station') return 'station-h'; // 駅のカードは横向きの絵
  if (kind === 'pier') return 'icon-pier';
  if (kind === 'river') return 'icon-river';
  return ['road', 'roadCurve', 'roadTee', 'roadCross', 'rail', 'railCurve', 'railTee', 'roadBridge', 'railBridge'].includes(kind)
    ? `icon-${kind}`
    : kind;
}
