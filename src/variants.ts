// はたらく車の「なかま」（種類）の絵。実在の車をまねず、形と色の目印で見分けられるオリジナルの絵にする。
// ロゴ・文字・赤十字は描かない（病院と同じハートのしるしを使う）。
// ひとつずつ保護者に見てもらい、「その車だと分かる」と確認できたものから問題や街に出す。
import Phaser from 'phaser';

type G = Phaser.GameObjects.Graphics;

export type Family = 'ambulance' | 'fire' | 'police' | 'highway';

export interface Variant {
  key: string; // 絵のキー
  name: string; // 子どもに読む名前（正しい名前のよみ）
  label: string; // 画面に出す正しい名前（漢字）
  family: Family;
  look: string; // 見分けるための目印（保護者の確認用）
  checked: boolean; // 保護者が「分かる」と確認したか
}

export const FAMILY_NAME: Record<Family, string> = {
  ambulance: 'きゅうきゅうしゃの なかま',
  fire: 'しょうぼうしゃの なかま',
  police: 'パトカーの なかま',
  highway: 'こうそくどうろの なかま',
};

export const VARIANTS: Variant[] = [
  { key: 'ambulance', name: 'きゅうきゅうしゃ', label: '救急車', family: 'ambulance', look: '白い箱型、オレンジの帯、屋根に赤いランプ', checked: true },
  {
    key: 'v-superambulance',
    name: 'スーパーアンビュランス',
    label: 'スーパーアンビュランス',
    family: 'ambulance',
    look: 'バスのように長い。横の部屋が広がる（点線と矢印）。後ろのタイヤが2つ並ぶ',
    checked: false,
  },
  { key: 'v-doctorcar', name: 'ドクターカー', label: 'ドクターカー', family: 'ambulance', look: '白いワゴン（乗用車の形）、赤い帯、屋根に赤いランプ、ハートのしるし', checked: false },
  {
    key: 'v-babyambulance',
    name: 'しんせいじ きゅうきゅうしゃ',
    label: '新生児救急車',
    family: 'ambulance',
    look: '救急車の形でピンクの帯。窓から保育器の中の赤ちゃんが見える',
    checked: false,
  },
  { key: 'v-ambbike', name: 'きゅうきゅうバイク', label: '救急バイク', family: 'ambulance', look: '白いバイク。後ろに道具の箱と赤いランプの棒、前に風よけ', checked: false },
  { key: 'v-doctorheli', name: 'ドクターヘリ', label: 'ドクターヘリ', family: 'ambulance', look: '白いヘリコプターに赤い帯、ハートのしるし、足はスキッド', checked: false },
  { key: 'v-bloodcar', name: 'けつえき うんぱんしゃ', label: '血液運搬車', family: 'ambulance', look: '白いワンボックス、赤い帯、赤いランプ、血のしずくのしるし', checked: false },
];

function bake(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

function wheels(g: G, xs: number[], y: number, r = 9): void {
  for (const x of xs) {
    g.fillStyle(0x1f2937).fillCircle(x, y, r);
    g.fillStyle(0xd1d5db).fillCircle(x, y, r * 0.42);
  }
}

/** 病院と同じハートのしるし（白い丸の中にピンクのハート） */
function heart(g: G, x: number, y: number, s = 1): void {
  g.fillStyle(0xffffff).fillCircle(x, y, 9 * s);
  g.fillStyle(0xf472b6)
    .fillCircle(x - 3.2 * s, y - 1.5 * s, 3.6 * s)
    .fillCircle(x + 3.2 * s, y - 1.5 * s, 3.6 * s)
    .fillTriangle(x - 6.8 * s, y - 0.5 * s, x + 6.8 * s, y - 0.5 * s, x, y + 6.5 * s);
}

/** 屋根の赤いランプ */
function siren(g: G, x: number, y: number, w = 16): void {
  g.fillStyle(0xef4444).fillRoundedRect(x, y, w, 7, 3);
  g.fillStyle(0xfecaca).fillRoundedRect(x + 3, y + 1, 4, 3, 1);
}

const outline = (g: G) => g.lineStyle(2, 0x94a3b8);

export function makeVariantTextures(scene: Phaser.Scene): void {
  // スーパーアンビュランス：バスくらい長い車体。横の部屋が広がる（点線の枠と上下の矢印）
  bake(scene, 'v-superambulance', 150, 72, (g) => {
    g.fillStyle(0xffffff).fillRoundedRect(4, 12, 142, 46, { tl: 8, tr: 18, bl: 6, br: 6 });
    outline(g);
    g.strokeRoundedRect(4, 12, 142, 46, { tl: 8, tr: 18, bl: 6, br: 6 });
    g.fillStyle(0xf97316).fillRect(5, 44, 140, 5);
    // 運転席の大きな窓
    g.fillStyle(0xbfe9ff).fillRoundedRect(120, 18, 22, 18, { tl: 3, tr: 12, bl: 3, br: 3 });
    // 広がる横の部屋
    g.fillStyle(0xfff7ed).fillRect(22, 18, 82, 24);
    g.lineStyle(2, 0xf97316);
    for (let x = 22; x < 104; x += 8) g.lineBetween(x, 18, x + 4, 18).lineBetween(x, 42, x + 4, 42);
    for (let y = 18; y < 42; y += 8) g.lineBetween(22, y, 22, y + 4).lineBetween(104, y, 104, y + 4);
    g.fillStyle(0xf97316).fillTriangle(56, 26, 70, 26, 63, 20).fillTriangle(56, 34, 70, 34, 63, 40);
    g.fillStyle(0xbfe9ff).fillRoundedRect(108, 20, 9, 14, 2);
    heart(g, 88, 30, 0.8);
    siren(g, 10, 6, 14);
    siren(g, 122, 6, 18);
    wheels(g, [26, 46, 122], 60, 9);
  });

  // ドクターカー：白いワゴン（乗用車の形）。赤い帯、屋根の赤いランプ、ハート
  bake(scene, 'v-doctorcar', 96, 64, (g) => {
    g.fillStyle(0xffffff).fillRoundedRect(6, 26, 86, 24, 8);
    g.fillStyle(0xffffff).fillRoundedRect(12, 12, 62, 22, { tl: 6, tr: 12, bl: 0, br: 0 });
    outline(g);
    g.strokeRoundedRect(6, 26, 86, 24, 8);
    g.strokeRoundedRect(12, 12, 62, 22, { tl: 6, tr: 12, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(16, 16, 16, 12, 3).fillRoundedRect(36, 16, 16, 12, 3).fillRoundedRect(56, 16, 14, 12, { tl: 3, tr: 8, bl: 3, br: 3 });
    g.fillStyle(0xef4444).fillRect(7, 36, 84, 5);
    heart(g, 22, 40, 0.7);
    siren(g, 34, 6, 20);
    g.fillStyle(0xfde047).fillCircle(89, 33, 3);
    wheels(g, [26, 72], 51);
  });

  // 赤ちゃん救急車：救急車の形でピンクの帯。窓に保育器（透明のふた）と赤ちゃん
  bake(scene, 'v-babyambulance', 96, 64, (g) => {
    g.fillStyle(0xffffff).fillRoundedRect(4, 14, 88, 36, { tl: 8, tr: 16, bl: 6, br: 6 });
    outline(g);
    g.strokeRoundedRect(4, 14, 88, 36, { tl: 8, tr: 16, bl: 6, br: 6 });
    g.fillStyle(0xf9a8d4).fillRect(5, 40, 86, 5);
    g.fillStyle(0xbfe9ff).fillRoundedRect(70, 19, 16, 12, { tl: 3, tr: 8, bl: 3, br: 3 });
    // 大きな窓と保育器
    g.fillStyle(0xe0f2fe).fillRoundedRect(12, 18, 46, 20, 4);
    g.fillStyle(0xfde68a).fillRect(18, 31, 34, 4);
    g.lineStyle(2, 0x60a5fa).strokeRoundedRect(18, 22, 34, 10, { tl: 8, tr: 8, bl: 0, br: 0 });
    g.fillStyle(0xfcd9b6).fillCircle(30, 29, 4);
    g.fillStyle(0xf9a8d4).fillRoundedRect(34, 27, 12, 5, 2);
    g.fillStyle(0xef4444).fillRoundedRect(40, 6, 16, 8, 3);
    wheels(g, [24, 72], 51);
  });

  // 救急バイク：白いバイク。後ろに道具の箱と赤いランプの棒、前に風よけ
  bake(scene, 'v-ambbike', 84, 64, (g) => {
    // 前のフォーク（タイヤとハンドルをつなぐ棒）
    g.lineStyle(4, 0x6b7280).lineBetween(66, 50, 58, 22);
    // エンジンと車体
    g.fillStyle(0x9ca3af).fillRoundedRect(34, 38, 18, 9, 3);
    g.fillStyle(0xffffff).fillPoints(
      [
        { x: 26, y: 32 },
        { x: 44, y: 28 },
        { x: 60, y: 30 },
        { x: 56, y: 42 },
        { x: 30, y: 42 },
      ],
      true,
    );
    outline(g);
    g.strokePoints(
      [
        { x: 26, y: 32 },
        { x: 44, y: 28 },
        { x: 60, y: 30 },
        { x: 56, y: 42 },
        { x: 30, y: 42 },
      ],
      true,
    );
    g.fillStyle(0xef4444).fillRect(32, 35, 22, 3);
    // 座席
    g.fillStyle(0x1f2937).fillRoundedRect(24, 25, 20, 5, 2);
    // ハンドルと風よけ
    g.fillStyle(0x374151).fillRect(53, 20, 10, 3);
    g.fillStyle(0xbfe9ff).fillTriangle(58, 22, 64, 6, 68, 22);
    g.fillStyle(0xfde047).fillCircle(66, 27, 3);
    // 後ろの道具の箱と、赤いランプの棒
    g.fillStyle(0xffffff).fillRoundedRect(4, 18, 20, 18, 3);
    outline(g);
    g.strokeRoundedRect(4, 18, 20, 18, 3);
    g.fillStyle(0xf97316).fillRect(4, 30, 20, 3);
    heart(g, 14, 24, 0.5);
    g.fillStyle(0x6b7280).fillRect(8, 6, 3, 12);
    g.fillStyle(0xef4444).fillRoundedRect(4, 2, 11, 6, 3);
    wheels(g, [16, 66], 50, 10);
  });

  // ドクターヘリ：白い機体に赤い帯、ハート。上の回転翼、しっぽ、スキッド
  bake(scene, 'v-doctorheli', 130, 72, (g) => {
    // しっぽ
    g.fillStyle(0xffffff).fillRect(10, 30, 50, 8);
    outline(g);
    g.strokeRect(10, 30, 50, 8);
    g.fillStyle(0xef4444).fillRect(10, 32, 50, 3);
    g.fillStyle(0xffffff).fillTriangle(4, 18, 16, 30, 16, 38);
    g.lineStyle(3, 0x6b7280).strokeCircle(10, 28, 7);
    // 機体
    g.fillStyle(0xffffff).fillEllipse(84, 36, 70, 34);
    outline(g);
    g.strokeEllipse(84, 36, 70, 34);
    g.fillStyle(0xef4444).fillRect(52, 40, 64, 5);
    g.fillStyle(0xbfe9ff).fillEllipse(104, 30, 22, 16);
    g.fillRoundedRect(70, 24, 14, 10, 3);
    heart(g, 66, 34, 0.7);
    // 回転翼
    g.fillStyle(0x6b7280).fillRect(80, 12, 6, 8);
    g.fillStyle(0x374151).fillRoundedRect(34, 7, 100, 5, 2);
    // スキッド
    g.lineStyle(3, 0x6b7280);
    g.lineBetween(70, 52, 66, 62).lineBetween(98, 52, 102, 62);
    g.lineBetween(58, 62, 112, 62);
  });

  // 血液運搬車：白いワンボックス、赤い帯、赤いランプ、血のしずくのしるし
  bake(scene, 'v-bloodcar', 96, 64, (g) => {
    g.fillStyle(0xffffff).fillRoundedRect(6, 14, 86, 36, { tl: 6, tr: 20, bl: 6, br: 6 });
    outline(g);
    g.strokeRoundedRect(6, 14, 86, 36, { tl: 6, tr: 20, bl: 6, br: 6 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(68, 19, 18, 12, { tl: 3, tr: 10, bl: 3, br: 3 });
    g.fillRoundedRect(50, 19, 14, 12, 3);
    g.fillStyle(0xdc2626).fillRect(7, 38, 84, 5);
    // 血のしずく
    g.fillStyle(0xffffff).fillCircle(28, 27, 10);
    g.fillStyle(0xdc2626).fillCircle(28, 30, 5).fillTriangle(23.5, 28, 32.5, 28, 28, 19);
    g.fillStyle(0xfca5a5).fillCircle(26.5, 30, 1.5);
    siren(g, 54, 8, 18);
    g.fillStyle(0xfde047).fillCircle(89, 44, 3);
    wheels(g, [24, 72], 51);
  });
}
