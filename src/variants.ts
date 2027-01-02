// はたらく車の「なかま」（種類）の絵。実在の車をまねず、形と色の目印で見分けられるオリジナルの絵にする。
// ロゴ・文字・赤十字は描かない（病院と同じハートのしるしを使う）。
// ひとつずつ保護者に見てもらい、「その車だと分かる」と確認できたものから問題や街に出す。
import Phaser from 'phaser';
import { remember } from './sharp';

type G = Phaser.GameObjects.Graphics;

export type Family = 'ambulance' | 'fire' | 'police' | 'bus' | 'highway' | 'zoo' | 'farm' | 'port'; // zoo は動物園（動物は animals.ts）、farm は畑（野菜は farm.ts）、port は ふなつきば（消防艇・警備艇は、それぞれ fire・police の なかま）

export interface Variant {
  key: string; // 絵のキー
  name: string; // 子どもに読む名前（正しい名前のよみ）
  label: string; // 画面に出す正しい名前（漢字）
  family: Family;
  look: string; // 見分けるための目印（保護者の確認用）
  checked: boolean; // 保護者が「分かる」と確認したか
  flies?: boolean; // 空を飛ぶ乗り物。空港ができるまでは、プレゼントに出さない
  sails?: boolean; // 川を走る船。ふなつきばを置くまでは、プレゼントに出さない
}

export const FAMILY_NAME: Record<Family, string> = {
  ambulance: 'きゅうきゅうしゃの なかま',
  fire: 'しょうぼうしゃの なかま',
  police: 'パトカーの なかま',
  bus: 'バスの なかま',
  highway: 'こうそくどうろの なかま',
  zoo: 'どうぶつえんの なかま',
  farm: 'はたけの なかま',
  port: 'ふねの なかま',
};

export const VARIANTS: Variant[] = [
  { key: 'ambulance', name: 'きゅうきゅうしゃ', label: '救急車', family: 'ambulance', look: '白い箱型、オレンジの帯、屋根に赤いランプ', checked: true },
  {
    key: 'v-superambulance',
    name: 'スーパーアンビュランス',
    label: 'スーパーアンビュランス',
    family: 'ambulance',
    look: 'バスのように長い。横の部屋が広がる（点線と矢印）。後ろのタイヤが2つ並ぶ',
    checked: true,
  },
  { key: 'v-doctorcar', name: 'ドクターカー', label: 'ドクターカー', family: 'ambulance', look: '白いワゴン（乗用車の形）、赤い帯、屋根に赤いランプ、ハートのしるし', checked: true },
  {
    key: 'v-babyambulance',
    name: 'しんせいじ きゅうきゅうしゃ',
    label: '新生児救急車',
    family: 'ambulance',
    look: '救急車の形でピンクの帯。窓から保育器の中の赤ちゃんが見える',
    checked: true,
  },
  { key: 'v-ambbike', name: 'きゅうきゅうバイク', label: '救急バイク', family: 'ambulance', look: '白いバイク。後ろに道具の箱と赤いランプの棒、前に風よけ', checked: true },
  { key: 'v-doctorheli', name: 'ドクターヘリ', label: 'ドクターヘリ', family: 'ambulance', look: '白いヘリコプターに赤い帯、ハートのしるし、足はスキッド', checked: true, flies: true },
  { key: 'v-bloodcar', name: 'けつえき うんぱんしゃ', label: '血液運搬車', family: 'ambulance', look: '白いワンボックス、赤い帯、赤いランプ、血のしずくのしるし', checked: true },

  // ── 消防車のなかま
  { key: 'fire', name: 'ポンプしゃ', label: 'ポンプ車', family: 'fire', look: 'いまの消防車。赤い車体、屋根にはしご、白い帯', checked: true },
  { key: 'v-ladder', name: 'はしごしゃ', label: 'はしご車', family: 'fire', look: '長い車体の上に、まっすぐの長いはしご。先に白いかご', checked: true },
  {
    key: 'v-articladder',
    name: 'くっせつはしごしゃ',
    label: '屈折はしご車',
    family: 'fire',
    look: 'はしごが途中で「く」の字に曲がって、少し持ち上がっている',
    checked: true,
  },
  { key: 'v-chemical', name: 'かがくしょうぼうしゃ', label: '化学消防車', family: 'fire', look: '空港の大きな化学消防車の形。前に大きく傾いた黒い窓、屋根の長い放水銃、銀色のシャッター、大きなタイヤ3列', checked: true },
  {
    key: 'v-rescue',
    name: 'きゅうじょこうさくしゃ',
    label: '救助工作車',
    family: 'fire',
    look: '背の高い箱型。横にシャッター、前にウインチ、後ろにクレーン',
    checked: true,
  },
  { key: 'v-tanker', name: 'すいそうしゃ', label: '水槽車', family: 'fire', look: '運転席の後ろに、大きな丸い水のタンク', checked: true },
  { key: 'v-command', name: 'しきしゃ', label: '指揮車', family: 'fire', look: '赤い大きな四駆（背が高く角ばった形）。屋根に横長の赤いランプと白い表示板、後ろにスペアタイヤ', checked: true },
  { key: 'v-firebike', name: 'しょうぼうバイク', label: '消防バイク', family: 'fire', look: '赤いバイク。横に赤い道具の箱、後ろに赤いランプの棒', checked: true },
  {
    key: 'v-salamander',
    name: 'レッドサラマンダー',
    label: 'レッドサラマンダー',
    family: 'fire',
    look: '赤い車体が2つ つながっている。タイヤではなくキャタピラで走る',
    checked: true,
  },
  { key: 'v-fireboat', name: 'しょうぼうてい', label: '消防艇', family: 'fire', look: '赤い船体の船。上の放水銃から水を出している', checked: true, sails: true },

  // ── パトカーのなかま
  { key: 'police', name: 'パトカー', label: 'パトカー', family: 'police', look: 'いまのパトカー。上が白、下が黒、屋根に赤いランプ', checked: true },
  { key: 'v-unmarked', name: 'ふくめんパトカー', label: '覆面パトカー', family: 'police', look: 'ふつうの色の車。屋根から赤いランプが飛び出す', checked: true },
  { key: 'v-shirobai', name: 'しろバイ', label: '白バイ', family: 'police', look: '白い大きなバイク。前に風よけと赤いランプ、横に白い箱', checked: true },
  { key: 'v-minipato', name: 'ミニパトカー', label: 'ミニパトカー', family: 'police', look: '小さくて背の高い白黒の車、屋根に赤いランプ', checked: true },
  { key: 'v-keirabike', name: 'けいらよう じてんしゃ', label: '警ら用自転車', family: 'police', look: '白い自転車に、おまわりさん（紺の制服と帽子）。前にかご、後ろに白い箱', checked: true },
  { key: 'v-k9', name: 'けいさつけん ゆそうしゃ', label: '警察犬輸送車', family: 'police', look: '白黒のワゴン。後ろの窓から警察犬の顔、横に足あとのしるし、屋根に赤いランプ', checked: true },
  { key: 'v-riotbus', name: 'おおがた ゆそうしゃ', label: '大型輸送車', family: 'police', look: '警察官をたくさん運ぶ紺色の大きなバス、白い帯、窓に金あみ', checked: true },
  { key: 'v-policetow', name: 'けいさつの レッカーしゃ', label: '警察のレッカー車', family: 'police', look: '白黒のトラック。後ろのクレーンのフックで車をつって運ぶ。屋根に赤いランプ', checked: true },
  { key: 'v-keibitei', name: 'けいびてい', label: '警備艇', family: 'police', look: '白い船に紺の帯。操舵室の上に赤いランプ。川を走る警察の船', checked: true, sails: true },
  { key: 'v-policeheli', name: 'けいさつヘリコプター', label: '警察ヘリコプター', family: 'police', look: '白いヘリコプターに青い帯、おなかにサーチライト', checked: true, flies: true },

  // ── バスのなかま（会社の色やマークはまねず、オリジナルの色にする）
  { key: 'bus', name: 'ろせんバス', label: '路線バス', family: 'bus', look: 'いまのバス。前と中に扉、窓が4つ並ぶ', checked: true },
  { key: 'v-community', name: 'コミュニティバス', label: 'コミュニティバス', family: 'bus', look: '小さくて丸っこいバス。窓は2つ、前が大きな窓', checked: true },
  { key: 'v-articulated', name: 'れんせつバス', label: '連節バス', family: 'bus', look: '2つの車体が、まんなかのじゃばらでつながった長いバス。タイヤ3つ', checked: true },
  { key: 'v-doubledecker', name: 'にかいだてバス', label: '二階建てバス', family: 'bus', look: '背が高く、窓が上と下の2段', checked: true },
  {
    key: 'v-highwaybus',
    name: 'こうそくバス',
    label: '高速バス',
    family: 'bus',
    look: '背の高い大きなバス。前と横にオレンジの行き先表示、窓の列にトイレの窓のない所、下に荷物入れの扉',
    checked: true,
  },
  { key: 'v-opentop', name: 'かんこうバス', label: '観光バス', family: 'bus', look: '2階に屋根がない（オープントップ）。手すりの中にお客さんが座っている', checked: true },
  { key: 'v-kindergarten', name: 'ようちえんバス', label: '幼稚園バス', family: 'bus', look: '黄色い小さなバス。丸い窓から子どもの顔', checked: true },
  { key: 'v-bonnet', name: 'ボンネットバス', label: 'ボンネットバス', family: 'bus', look: '昔のバス。前にエンジンの鼻（ボンネット）がつき出て、丸いライト。クリームと赤の2色', checked: true },
  { key: 'v-amphibus', name: 'すいりくりょうようバス', label: '水陸両用バス', family: 'bus', look: '下が船の形（前がとがる）のバス。タイヤもあって、川にも道にも行ける', checked: true },
  { key: 'v-rampbus', name: 'ランプバス', label: 'ランプバス', family: 'bus', look: '空港で飛行機まで運ぶ、低くて横に長いバス。横に扉が4つ', checked: true },

  // ── 高速道路のなかま（黄色い車体、黄色い回転灯）
  { key: 'v-roadpatrol', name: 'どうろパトロールカー', label: '道路パトロールカー', family: 'highway', look: '黄色いワゴン。屋根に黒い表示板と、両はしに黄色いランプ', checked: false },
  { key: 'v-signcar', name: 'ひょうしきしゃ', label: '標識車', family: 'highway', look: '小さなトラックの荷台に、黄色い矢印の大きな板', checked: false },
  { key: 'v-tunnel', name: 'トンネルてんけんしゃ', label: 'トンネル点検車', family: 'highway', look: '荷台の上の作業床が、はさみのような脚で上がる。床に手すり', checked: false },
  { key: 'v-aerial', name: 'こうしょさぎょうしゃ', label: '高所作業車', family: 'highway', look: 'ななめの長い腕の先に、人が乗るかご', checked: false },
  { key: 'v-sweeper', name: 'ろめんせいそうしゃ', label: '路面清掃車', family: 'highway', look: '丸っこい箱の車体。下に回るブラシ', checked: false },
  { key: 'v-sprinkler', name: 'さんすいしゃ', label: '散水車', family: 'highway', look: '丸いタンクを積み、後ろから水をまく', checked: false },
  { key: 'v-roadtiger', name: 'ロードタイガー', label: 'ロードタイガー', family: 'highway', look: '大きな箱形の車。後ろに張り出したカメラから、道路へ赤い光の線（路面を測る）', checked: false },
  {
    key: 'v-transformer',
    name: 'ハイウェイ・トランスフォーマー',
    label: 'ハイウェイ・トランスフォーマー',
    family: 'highway',
    look: 'トラクターが、とても長くて低い黄色い防護ビームを引く。いちばん後ろに赤白しまの箱',
    checked: false,
  },
  { key: 'v-snowplow', name: 'じょせつしゃ', label: '除雪車', family: 'highway', look: '前に大きなオレンジの雪かき板。雪をはね上げる', checked: false },
  {
    key: 'v-antifreeze',
    name: 'とうけつぼうしざい さんぷしゃ',
    label: '凍結防止剤散布車',
    family: 'highway',
    look: 'V字の箱に雪のしるし。後ろの回る円盤から白いつぶをまく',
    checked: false,
  },
];

function bake(scene: Phaser.Scene, key: string, w: number, h: number, draw: (g: G) => void): void {
  remember(key, w, h, draw);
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

/** 消防車の車体（赤）と、その下の白い帯 */
function fireBody(g: G, x: number, y: number, w: number, h: number): void {
  g.fillStyle(0xdc2626).fillRoundedRect(x, y, w, h, 6);
  g.fillStyle(0xffffff).fillRect(x, y + h - 12, w, 3);
}

/** 消防車の運転席（右向き）。x, y は左上 */
function fireCab(g: G, x: number, y: number): void {
  g.fillStyle(0xdc2626).fillRoundedRect(x, y, 32, 30, { tl: 4, tr: 12, bl: 0, br: 0 });
  g.fillStyle(0xbfe9ff).fillRoundedRect(x + 8, y + 5, 20, 12, { tl: 3, tr: 8, bl: 3, br: 3 });
  g.fillStyle(0xfde047).fillCircle(x + 30, y + 24, 3);
  siren(g, x + 6, y - 6, 16);
}

/** 横に寝かせたはしご */
function ladder(g: G, x: number, y: number, w: number, h: number): void {
  g.fillStyle(0xd1d5db).fillRect(x, y, w, 3).fillRect(x, y + h - 3, w, 3);
  for (let k = x + 4; k < x + w; k += 9) g.fillRect(k, y, 3, h);
}

/** (x1, y1) から (x2, y2) へ、ななめのはしご */
function slantLadder(g: G, x1: number, y1: number, x2: number, y2: number, h: number): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const ux = (x2 - x1) / len;
  const uy = (y2 - y1) / len;
  const nx = -uy * h;
  const ny = ux * h;
  g.lineStyle(3, 0xd1d5db);
  g.lineBetween(x1, y1, x2, y2).lineBetween(x1 + nx, y1 + ny, x2 + nx, y2 + ny);
  for (let t = 4; t < len; t += 9) {
    const px = x1 + ux * t;
    const py = y1 + uy * t;
    g.lineBetween(px, py, px + nx, py + ny);
  }
}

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

  // ───── 消防車のなかま（赤い車体。白い帯）

  // はしご車：長い車体の上に、まっすぐのはしご。先に白いかご（バスケット）
  bake(scene, 'v-ladder', 150, 72, (g) => {
    fireBody(g, 6, 24, 138, 30);
    fireCab(g, 112, 12);
    // 回る台と、横に寝かせたはしご
    g.fillStyle(0x9ca3af).fillRect(18, 16, 24, 8);
    ladder(g, 14, 8, 112, 9);
    g.fillStyle(0xffffff).fillRoundedRect(126, 4, 18, 13, 3);
    outline(g);
    g.strokeRoundedRect(126, 4, 18, 13, 3);
    g.fillStyle(0xf3f4f6).fillRect(6, 44, 138, 3);
    wheels(g, [26, 46, 124], 60, 9);
  });

  // 屈折はしご車：はしごが途中で「く」の字に曲がって、少し持ち上がっている
  bake(scene, 'v-articladder', 150, 80, (g) => {
    fireBody(g, 6, 32, 138, 30);
    fireCab(g, 112, 20);
    g.fillStyle(0x9ca3af).fillRect(18, 24, 24, 8);
    // 1本目：後ろから斜め上へ。2本目：曲がり目から前へ
    g.save();
    slantLadder(g, 30, 24, 70, 4, 9);
    slantLadder(g, 70, 4, 120, 14, 9);
    g.fillStyle(0x374151).fillCircle(70, 5, 5);
    g.fillStyle(0xffffff).fillRoundedRect(116, 6, 18, 13, 3);
    outline(g);
    g.strokeRoundedRect(116, 6, 18, 13, 3);
    g.restore();
    g.fillStyle(0xf3f4f6).fillRect(6, 52, 138, 3);
    wheels(g, [26, 46, 124], 68, 9);
  });

  // 化学消防車（空港の大きな化学消防車のイメージ）：いちばん前に大きく傾いた窓の運転席、
  // 屋根の長い放水銃、前のバンパーにも放水銃、横に銀色のシャッター、大きなタイヤが3列。ロゴは描かない
  bake(scene, 'v-chemical', 136, 84, (g) => {
    const red = 0xef3b2c;
    // 車体の下（黒いシャーシ）
    g.fillStyle(0x1f2937).fillRect(10, 56, 104, 8);
    // 後ろの大きな箱（上の後ろの角だけ少し落とす）
    g.fillStyle(red).fillPoints(
      [
        { x: 8, y: 22 },
        { x: 14, y: 16 },
        { x: 98, y: 16 },
        { x: 98, y: 60 },
        { x: 8, y: 60 },
      ],
      true,
    );
    // 銀色のシャッター
    g.fillStyle(0xd1d5db).fillRect(16, 22, 30, 32).fillRect(52, 22, 22, 14).fillRect(52, 40, 22, 14).fillRect(80, 22, 12, 22);
    g.lineStyle(1, 0x9ca3af);
    for (let y = 25; y < 54; y += 3) g.lineBetween(16, y, 46, y);
    for (let y = 25; y < 36; y += 3) g.lineBetween(52, y, 74, y);
    for (let y = 43; y < 54; y += 3) g.lineBetween(52, y, 74, y);
    for (let y = 25; y < 44; y += 3) g.lineBetween(80, y, 92, y);
    // 運転席：前に大きく傾いた窓
    g.fillStyle(red).fillPoints(
      [
        { x: 96, y: 20 },
        { x: 112, y: 20 },
        { x: 130, y: 46 },
        { x: 130, y: 62 },
        { x: 96, y: 62 },
      ],
      true,
    );
    g.fillStyle(0x111827).fillPoints(
      [
        { x: 100, y: 24 },
        { x: 111, y: 24 },
        { x: 126, y: 45 },
        { x: 100, y: 45 },
      ],
      true,
    );
    g.fillStyle(0x334155).fillPoints(
      [
        { x: 102, y: 26 },
        { x: 110, y: 26 },
        { x: 123, y: 43 },
        { x: 102, y: 43 },
      ],
      true,
    );
    g.fillStyle(0xffffff, 0.35).fillTriangle(104, 28, 110, 28, 104, 36);
    g.lineStyle(2, 0x111827).lineBetween(108, 26, 108, 43); // 窓のわく
    // ミラー
    g.fillStyle(0x111827).fillRect(126, 30, 3, 12).fillRect(124, 30, 6, 2);
    // 前のバンパーと、バンパーの放水銃
    g.fillStyle(0x111827).fillRect(110, 58, 22, 6);
    g.fillStyle(0x9ca3af).fillRect(128, 54, 7, 3);
    g.fillStyle(0xfde047).fillRect(126, 49, 4, 3);
    // 屋根の長い放水銃（運転席の上から、前に向かってななめ上へ）
    g.fillStyle(red).fillRect(98, 12, 14, 8);
    g.lineStyle(5, red).lineBetween(106, 13, 128, 2);
    g.lineStyle(2, 0x111827).lineBetween(106, 13, 128, 2);
    g.fillStyle(0x374151).fillRect(126, 0, 6, 5);
    // 赤いランプ
    g.fillStyle(0xef4444).fillRect(84, 11, 10, 5);
    g.fillStyle(0xfecaca).fillRect(86, 12, 3, 2);
    // 輪郭
    g.lineStyle(2, 0x7f1d1d, 0.8);
    g.strokePoints(
      [
        { x: 8, y: 22 },
        { x: 14, y: 16 },
        { x: 98, y: 16 },
        { x: 98, y: 60 },
        { x: 8, y: 60 },
      ],
      true,
    );
    // 大きなタイヤ3列（後ろの2本は並ぶ）
    for (const x of [30, 60, 112]) {
      g.fillStyle(0x111827).fillCircle(x, 68, 14);
      g.fillStyle(0x4b5563).fillCircle(x, 68, 6);
      g.fillStyle(0x111827).fillCircle(x, 68, 2.5);
    }
  });

  // 救助工作車：背の高い箱型。横にシャッター、前にウインチ、後ろにクレーン
  bake(scene, 'v-rescue', 116, 64, (g) => {
    g.fillStyle(0xdc2626).fillRoundedRect(4, 8, 92, 42, 5);
    fireCab(g, 74, 8);
    g.fillStyle(0xdc2626).fillRect(74, 30, 24, 20);
    // シャッターの箱
    g.fillStyle(0xb91c1c).fillRect(8, 14, 60, 22);
    g.lineStyle(1.5, 0xfca5a5);
    for (let y = 17; y < 36; y += 4) g.lineBetween(8, y, 68, y);
    g.fillStyle(0xffffff).fillRect(4, 40, 100, 4);
    // 前のウインチ
    g.fillStyle(0x374151).fillRoundedRect(98, 36, 12, 12, 3);
    g.fillStyle(0x9ca3af).fillCircle(104, 42, 3);
    // 後ろのクレーン（たたんである）
    g.fillStyle(0xfacc15).fillRect(6, 2, 40, 6);
    g.fillStyle(0x374151).fillRect(8, 4, 6, 6);
    siren(g, 80, 2, 14);
    wheels(g, [22, 84], 51);
  });

  // 水槽車：運転席の後ろに、大きな丸い水のタンク
  bake(scene, 'v-tanker', 116, 64, (g) => {
    g.fillStyle(0xdc2626).fillRect(4, 38, 100, 12);
    fireCab(g, 78, 12);
    g.fillStyle(0xdc2626).fillRect(78, 34, 26, 16);
    // タンク
    g.fillStyle(0xef4444).fillRoundedRect(6, 12, 70, 28, 14);
    g.lineStyle(2, 0xb91c1c);
    for (const x of [24, 42, 60]) g.lineBetween(x, 13, x, 39);
    g.fillStyle(0xffffff, 0.5).fillRoundedRect(12, 16, 58, 4, 2);
    g.fillStyle(0xffffff).fillRect(4, 44, 100, 3);
    wheels(g, [22, 42, 88], 52);
  });

  // 指揮車：赤い大きな四駆（背が高く角ばった形）。屋根に横長の赤いランプと白い表示板、後ろにスペアタイヤ
  bake(scene, 'v-command', 100, 64, (g) => {
    // 後ろのスペアタイヤ
    g.fillStyle(0x1f2937).fillCircle(8, 34, 7);
    g.fillStyle(0x6b7280).fillCircle(8, 34, 3);
    // 車体（下）と、角ばった上の部分（前の窓だけ少しななめ）
    g.fillStyle(0xdc2626).fillRoundedRect(10, 28, 82, 20, 4);
    g.fillStyle(0xdc2626).fillPoints(
      [
        { x: 12, y: 13 },
        { x: 74, y: 13 },
        { x: 84, y: 29 },
        { x: 12, y: 29 },
      ],
      true,
    );
    g.fillStyle(0xbfe9ff)
      .fillRoundedRect(16, 16, 17, 10, 2)
      .fillRoundedRect(37, 16, 17, 10, 2)
      .fillPoints(
        [
          { x: 58, y: 16 },
          { x: 72, y: 16 },
          { x: 79, y: 26 },
          { x: 58, y: 26 },
        ],
        true,
      );
    g.fillStyle(0xffffff).fillRect(10, 35, 82, 4);
    // 前のバンパーとライト
    g.fillStyle(0x374151).fillRoundedRect(88, 40, 9, 8, 2);
    g.fillStyle(0xfde047).fillCircle(89, 32, 3);
    // 屋根：荷台の棒、白い表示板（赤いふち）、横長の赤いランプ、アンテナ
    g.fillStyle(0x6b7280).fillRect(14, 11, 60, 2);
    g.fillStyle(0xdc2626).fillRect(18, 0, 26, 11);
    g.fillStyle(0xffffff).fillRect(20, 2, 22, 7);
    g.fillStyle(0x6b7280).fillRect(29, 9, 4, 3);
    g.fillStyle(0xef4444).fillRoundedRect(48, 5, 26, 7, 3);
    g.fillStyle(0xfecaca).fillRoundedRect(51, 6, 5, 3, 1).fillRoundedRect(66, 6, 5, 3, 1);
    g.lineStyle(1.5, 0x374151).lineBetween(14, 13, 12, 1);
    wheels(g, [28, 74], 50, 11);
  });

  // 消防バイク：赤いバイク。横に赤い道具の箱、後ろに赤いランプの棒
  bake(scene, 'v-firebike', 84, 64, (g) => {
    g.lineStyle(4, 0x6b7280).lineBetween(66, 50, 58, 22);
    g.fillStyle(0x9ca3af).fillRoundedRect(34, 38, 18, 9, 3);
    const body = [
      { x: 26, y: 32 },
      { x: 44, y: 28 },
      { x: 60, y: 30 },
      { x: 56, y: 42 },
      { x: 30, y: 42 },
    ];
    g.fillStyle(0xdc2626).fillPoints(body, true);
    g.fillStyle(0xffffff).fillRect(32, 35, 22, 3);
    g.fillStyle(0x1f2937).fillRoundedRect(24, 25, 20, 5, 2);
    g.fillStyle(0x374151).fillRect(53, 20, 10, 3);
    g.fillStyle(0xbfe9ff).fillTriangle(58, 22, 64, 6, 68, 22);
    g.fillStyle(0xfde047).fillCircle(66, 27, 3);
    g.fillStyle(0xdc2626).fillRoundedRect(4, 18, 20, 18, 3);
    g.fillStyle(0xffffff).fillRect(4, 30, 20, 3);
    g.fillStyle(0x6b7280).fillRect(8, 6, 3, 12);
    g.fillStyle(0xef4444).fillRoundedRect(4, 2, 11, 6, 3);
    g.lineStyle(1.5, 0x7f1d1d).strokeRoundedRect(4, 2, 11, 6, 3);
    wheels(g, [16, 66], 50, 10);
  });

  // レッドサラマンダー：赤い車体が2つ つながっている。タイヤではなくキャタピラ
  bake(scene, 'v-salamander', 170, 72, (g) => {
    const track = (x: number, w: number) => {
      g.fillStyle(0x1f2937).fillRoundedRect(x, 46, w, 20, 10);
      g.fillStyle(0x6b7280);
      for (let k = x + 10; k < x + w - 4; k += 14) g.fillCircle(k, 56, 5);
    };
    // うしろの車体
    g.fillStyle(0xdc2626).fillRoundedRect(4, 18, 70, 30, 6);
    g.fillStyle(0xbfe9ff).fillRoundedRect(12, 24, 14, 10, 3).fillRoundedRect(30, 24, 14, 10, 3).fillRoundedRect(48, 24, 14, 10, 3);
    g.fillStyle(0xffffff).fillRect(4, 38, 70, 3);
    track(6, 66);
    // つなぎ目
    g.fillStyle(0x374151).fillRect(72, 30, 16, 10);
    g.fillStyle(0x9ca3af).fillCircle(80, 35, 4);
    // まえの車体（運転席）
    g.fillStyle(0xdc2626).fillRoundedRect(86, 14, 78, 34, { tl: 6, tr: 18, bl: 6, br: 6 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(140, 20, 20, 14, { tl: 3, tr: 10, bl: 3, br: 3 }).fillRoundedRect(118, 20, 18, 14, 3);
    g.fillStyle(0xffffff).fillRect(86, 38, 78, 3);
    siren(g, 120, 8, 22);
    track(88, 74);
  });

  // 消防艇：赤い船体、白い船室、上の放水銃から水
  bake(scene, 'v-fireboat', 116, 72, (g) => {
    const hull = [
      { x: 4, y: 42 },
      { x: 112, y: 42 },
      { x: 100, y: 66 },
      { x: 14, y: 66 },
    ];
    g.fillStyle(0xdc2626).fillPoints(hull, true);
    g.fillStyle(0xffffff).fillRect(8, 50, 98, 4);
    g.fillStyle(0xffffff).fillRoundedRect(36, 24, 46, 20, { tl: 6, tr: 6, bl: 0, br: 0 });
    g.lineStyle(2, 0x94a3b8).strokeRoundedRect(36, 24, 46, 20, { tl: 6, tr: 6, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(42, 28, 12, 9, 2).fillRoundedRect(60, 28, 16, 9, 2);
    // 放水銃と水
    g.fillStyle(0x6b7280).fillRect(90, 30, 5, 12);
    g.fillStyle(0xd1d5db).fillRoundedRect(90, 26, 16, 5, 2);
    g.fillStyle(0x7dd3fc).fillCircle(108, 20, 4).fillCircle(112, 12, 3).fillCircle(106, 6, 2.5);
    siren(g, 52, 18, 14);
    g.fillStyle(0xffffff, 0.8).fillCircle(8, 66, 4).fillCircle(16, 68, 3);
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

  // ───── パトカーのなかま（上が白、下が黒。警察の紺色）
  const navy = 0x1e3a6e;

  // 覆面パトカー：ふつうの色（グレー）の車。屋根から赤いランプが飛び出す
  bake(scene, 'v-unmarked', 96, 64, (g) => {
    g.fillStyle(0x4b5563).fillRoundedRect(4, 28, 88, 22, 7);
    g.fillStyle(0x4b5563).fillRoundedRect(24, 14, 48, 18, { tl: 10, tr: 10, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(29, 17, 17, 12, 3).fillRoundedRect(50, 17, 17, 12, 3);
    g.fillStyle(0x6b7280).fillRect(5, 38, 86, 2);
    // 飛び出すランプ（支えの棒と、上向きの線）
    g.fillStyle(0x111827).fillRect(37, 12, 8, 2);
    g.fillStyle(0xef4444).fillRoundedRect(38, 8, 6, 5, { tl: 3, tr: 3, bl: 0, br: 0 });
    g.fillStyle(0xfecaca).fillRect(39, 9, 2, 1.5);
    g.lineStyle(1.5, 0xf87171).lineBetween(35, 8, 33, 6).lineBetween(47, 8, 49, 6);
    g.fillStyle(0xfde047).fillCircle(90, 35, 3);
    wheels(g, [24, 72], 51);
  });

  // 白バイ：白い大きなバイク。前に風よけと赤いランプ、横に白い箱
  bake(scene, 'v-shirobai', 84, 64, (g) => {
    g.lineStyle(4, 0x6b7280).lineBetween(66, 50, 58, 24);
    g.fillStyle(0x9ca3af).fillRoundedRect(32, 38, 20, 9, 3);
    // エンジンガード
    g.lineStyle(2, 0xd1d5db).strokeCircle(48, 44, 6);
    const body = [
      { x: 24, y: 32 },
      { x: 44, y: 28 },
      { x: 58, y: 26 },
      { x: 70, y: 28 },
      { x: 66, y: 42 },
      { x: 30, y: 42 },
    ];
    g.fillStyle(0xffffff).fillPoints(body, true);
    outline(g);
    g.strokePoints(body, true);
    g.fillStyle(0x1e3a8a).fillRect(32, 35, 24, 2);
    g.fillStyle(0x1f2937).fillRoundedRect(24, 25, 20, 5, 2);
    // 大きな風よけと、その前の赤いランプ
    g.fillStyle(0xbfe9ff).fillPoints(
      [
        { x: 56, y: 26 },
        { x: 62, y: 6 },
        { x: 68, y: 8 },
        { x: 66, y: 26 },
      ],
      true,
    );
    g.fillStyle(0xef4444).fillRoundedRect(66, 14, 8, 6, 2);
    g.fillStyle(0xfde047).fillCircle(70, 32, 3);
    // 横の白い箱
    g.fillStyle(0xffffff).fillRoundedRect(4, 22, 22, 16, 3);
    outline(g);
    g.strokeRoundedRect(4, 22, 22, 16, 3);
    g.fillStyle(0xef4444).fillRoundedRect(4, 18, 6, 5, 2);
    wheels(g, [16, 66], 50, 10);
  });

  // ミニパトカー：小さくて背の高い白黒の車。パトカーと同じ大きさの絵の中に小さく描き、並べたときに小さく見せる
  bake(scene, 'v-minipato', 96, 64, (g) => {
    g.fillStyle(0x1f2937).fillRoundedRect(20, 32, 60, 18, 7);
    g.fillStyle(0xffffff).fillRoundedRect(20, 28, 60, 10, { tl: 6, tr: 6, bl: 0, br: 0 });
    g.fillStyle(0xffffff).fillRoundedRect(26, 12, 46, 20, { tl: 8, tr: 14, bl: 0, br: 0 });
    g.lineStyle(2, 0x9ca3af).strokeRoundedRect(26, 12, 46, 20, { tl: 8, tr: 14, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(30, 15, 16, 13, 3).fillRoundedRect(50, 15, 18, 13, { tl: 3, tr: 9, bl: 3, br: 3 });
    g.fillStyle(0xef4444).fillRoundedRect(41, 4, 16, 9, 3);
    g.fillStyle(0xfde047).fillCircle(78, 36, 3);
    wheels(g, [34, 68], 51, 8);
  });

  // 大型輸送車：警察官をたくさん運ぶ紺色の大きなバス、白い帯、窓に金あみ
  bake(scene, 'v-riotbus', 150, 76, (g) => {
    g.fillStyle(navy).fillRoundedRect(4, 12, 142, 46, { tl: 8, tr: 14, bl: 6, br: 6 });
    g.fillStyle(0xffffff).fillRect(4, 44, 142, 4);
    for (let x = 12; x < 116; x += 22) {
      g.fillStyle(0xbfe9ff).fillRect(x, 18, 18, 16);
      g.lineStyle(1, 0x475569);
      for (let k = 3; k < 18; k += 4) g.lineBetween(x + k, 18, x + k, 34);
      for (let k = 4; k < 16; k += 4) g.lineBetween(x, 18 + k, x + 18, 18 + k);
    }
    g.fillStyle(0xbfe9ff).fillRoundedRect(122, 18, 20, 18, { tl: 3, tr: 10, bl: 3, br: 3 });
    g.lineStyle(1, 0x475569);
    for (let k = 4; k < 20; k += 4) g.lineBetween(122 + k, 18, 122 + k, 36);
    siren(g, 118, 6, 20);
    g.fillStyle(0xfde047).fillCircle(143, 50, 3);
    wheels(g, [30, 120], 60, 11);
  });

  // 警ら用自転車：白い自転車に乗った、おまわりさん。前にかご、後ろに白い箱
  bake(scene, 'v-keirabike', 84, 72, (g) => {
    // 車輪（細いタイヤとスポーク）
    for (const x of [18, 64]) {
      g.lineStyle(4, 0x1f2937).strokeCircle(x, 58, 11);
      g.lineStyle(1, 0x9ca3af);
      for (let k = 0; k < 4; k++) {
        const t = (k / 4) * Math.PI;
        g.lineBetween(x - Math.cos(t) * 10, 58 - Math.sin(t) * 10, x + Math.cos(t) * 10, 58 + Math.sin(t) * 10);
      }
    }
    // 白いフレーム
    g.lineStyle(4, 0xf8fafc);
    g.lineBetween(18, 58, 36, 58).lineBetween(36, 58, 30, 40).lineBetween(30, 40, 56, 40).lineBetween(56, 40, 64, 58).lineBetween(36, 58, 56, 40);
    g.lineStyle(1.5, 0x94a3b8);
    g.lineBetween(18, 58, 36, 58).lineBetween(36, 58, 30, 40).lineBetween(30, 40, 56, 40).lineBetween(56, 40, 64, 58);
    g.lineStyle(3, 0x6b7280).lineBetween(56, 40, 54, 30);
    // 前のかご
    g.fillStyle(0xe5e7eb).fillRect(60, 30, 14, 10);
    g.lineStyle(1, 0x6b7280).strokeRect(60, 30, 14, 10);
    g.lineBetween(65, 30, 65, 40).lineBetween(70, 30, 70, 40);
    // 後ろの白い箱
    g.fillStyle(0xffffff).fillRoundedRect(4, 28, 20, 14, 3);
    g.lineStyle(1.5, 0x94a3b8).strokeRoundedRect(4, 28, 20, 14, 3);
    g.fillStyle(0xef4444).fillCircle(8, 26, 3);
    // おまわりさん（紺の制服と帽子）
    g.fillStyle(0x1e3a6e).fillRoundedRect(28, 18, 16, 22, 5);
    g.lineStyle(5, 0x1e3a6e).lineBetween(38, 24, 54, 31).lineBetween(34, 38, 42, 52);
    g.fillStyle(0x111827).fillCircle(42, 53, 3);
    g.fillStyle(0xfcd9b8).fillCircle(37, 11, 7);
    g.fillStyle(0x1e3a6e).fillRoundedRect(29, 2, 16, 6, 2);
    g.fillStyle(0x111827).fillRect(36, 7, 12, 2);
    g.fillStyle(0xfacc15).fillCircle(37, 5, 1.6);
  });

  // 警察犬輸送車：白黒のワゴン。後ろの窓から警察犬の顔、横に足あとのしるし
  bake(scene, 'v-k9', 100, 64, (g) => {
    g.fillStyle(0x1f2937).fillRoundedRect(4, 32, 92, 18, 7);
    g.fillStyle(0xffffff).fillRoundedRect(4, 12, 90, 24, { tl: 6, tr: 18, bl: 0, br: 0 });
    g.lineStyle(2, 0x9ca3af).strokeRoundedRect(4, 12, 90, 24, { tl: 6, tr: 18, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(70, 16, 18, 13, { tl: 3, tr: 10, bl: 3, br: 3 });
    g.fillRoundedRect(50, 16, 16, 13, 3);
    // 後ろの窓と、犬の顔（茶色、立った耳）
    g.fillStyle(0xbfe9ff).fillRoundedRect(8, 15, 26, 16, 3);
    g.fillStyle(0x92400e).fillTriangle(13, 22, 16, 13, 19, 21).fillTriangle(23, 21, 26, 13, 29, 22);
    g.fillStyle(0xb45309).fillCircle(21, 24, 7);
    g.fillStyle(0xfde68a).fillEllipse(21, 27, 7, 5);
    g.fillStyle(0x111827).fillCircle(18, 22, 1.4).fillCircle(24, 22, 1.4).fillCircle(21, 26, 1.6);
    // 足あとのしるし
    g.fillStyle(0xffffff).fillCircle(42, 42, 6);
    g.fillStyle(0x1e3a6e).fillCircle(42, 44, 2.4);
    for (const [dx, dy] of [[-3, -2], [-1, -4], [1.5, -4], [3.5, -2]]) g.fillCircle(42 + dx, 42 + dy, 1.1);
    siren(g, 58, 6, 18);
    g.fillStyle(0xfde047).fillCircle(93, 42, 3);
    wheels(g, [26, 76], 51);
  });

  // 警察のレッカー車：白黒のトラック。後ろのクレーンのフックで車をつる
  bake(scene, 'v-policetow', 124, 72, (g) => {
    // 運転席（右）
    g.fillStyle(0x1f2937).fillRoundedRect(82, 40, 34, 16, { tl: 0, tr: 0, bl: 0, br: 6 });
    g.fillStyle(0xffffff).fillRoundedRect(82, 18, 34, 24, { tl: 4, tr: 12, bl: 0, br: 0 });
    g.lineStyle(2, 0x9ca3af).strokeRoundedRect(82, 18, 34, 24, { tl: 4, tr: 12, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(92, 22, 20, 12, { tl: 3, tr: 8, bl: 3, br: 3 });
    siren(g, 88, 12, 18);
    g.fillStyle(0xfde047).fillCircle(114, 50, 3);
    // 荷台
    g.fillStyle(0x374151).fillRect(26, 44, 58, 10);
    // クレーンの腕とフック
    g.lineStyle(7, 0xffffff).lineBetween(72, 44, 30, 16);
    g.lineStyle(1.5, 0x9ca3af).lineBetween(72, 44, 30, 16);
    g.fillStyle(0x1f2937).fillCircle(72, 44, 4);
    g.lineStyle(2, 0x374151).lineBetween(30, 16, 22, 34);
    g.lineStyle(3, 0x374151);
    g.beginPath();
    g.arc(22, 38, 4, -Math.PI / 2, Math.PI, false);
    g.strokePath();
    g.fillStyle(0xf59e0b).fillRect(20, 30, 6, 3);
    wheels(g, [40, 98], 57, 10);
  });

  // 警備艇：白い船に紺の帯。操舵室の上に赤いランプ
  bake(scene, 'v-keibitei', 116, 72, (g) => {
    g.fillStyle(0xffffff).fillPoints(
      [
        { x: 6, y: 34 },
        { x: 100, y: 34 },
        { x: 114, y: 26 },
        { x: 104, y: 54 },
        { x: 14, y: 54 },
      ],
      true,
    );
    g.lineStyle(2, 0x94a3b8).strokePoints(
      [
        { x: 6, y: 34 },
        { x: 100, y: 34 },
        { x: 114, y: 26 },
        { x: 104, y: 54 },
        { x: 14, y: 54 },
      ],
      true,
    );
    g.fillStyle(0x1e3a6e).fillRect(10, 42, 96, 5);
    // 操舵室
    g.fillStyle(0xffffff).fillRoundedRect(42, 14, 42, 22, { tl: 4, tr: 12, bl: 0, br: 0 });
    g.lineStyle(2, 0x94a3b8).strokeRoundedRect(42, 14, 42, 22, { tl: 4, tr: 12, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(48, 18, 12, 10, 2).fillRoundedRect(64, 18, 16, 10, { tl: 2, tr: 8, bl: 2, br: 2 });
    g.lineStyle(2, 0x6b7280).lineBetween(54, 14, 54, 6);
    siren(g, 46, 2, 16);
    // 波
    g.fillStyle(0x7dd3fc);
    g.fillEllipse(30, 60, 40, 8).fillEllipse(80, 61, 46, 8);
    g.fillStyle(0xffffff).fillCircle(110, 50, 3).fillCircle(113, 44, 2);
  });

  // 警察ヘリコプター：白い機体に青い帯、おなかにサーチライト
  bake(scene, 'v-policeheli', 130, 72, (g) => {
    g.fillStyle(0xffffff).fillRect(10, 30, 50, 8);
    outline(g);
    g.strokeRect(10, 30, 50, 8);
    g.fillStyle(0x1d4ed8).fillRect(10, 32, 50, 3);
    g.fillStyle(0xffffff).fillTriangle(4, 18, 16, 30, 16, 38);
    g.lineStyle(3, 0x6b7280).strokeCircle(10, 28, 7);
    g.fillStyle(0xffffff).fillEllipse(84, 36, 70, 34);
    outline(g);
    g.strokeEllipse(84, 36, 70, 34);
    g.fillStyle(0x1d4ed8).fillRect(52, 40, 64, 5);
    g.fillStyle(0x93c5fd).fillRect(54, 46, 58, 2);
    g.fillStyle(0xbfe9ff).fillEllipse(104, 30, 22, 16);
    g.fillRoundedRect(70, 24, 14, 10, 3);
    // サーチライト
    g.fillStyle(0x374151).fillRoundedRect(100, 50, 12, 8, 3);
    g.fillStyle(0xfef08a).fillCircle(111, 54, 3);
    g.fillStyle(0xef4444).fillCircle(84, 19, 2.5);
    g.fillStyle(0x6b7280).fillRect(80, 12, 6, 8);
    g.fillStyle(0x374151).fillRoundedRect(34, 7, 100, 5, 2);
    g.lineStyle(3, 0x6b7280);
    g.lineBetween(70, 52, 66, 62).lineBetween(94, 52, 98, 62);
    g.lineBetween(58, 62, 112, 62);
  });

  // ───── バスのなかま
  /** バスの窓を横に並べる */
  const busWindows = (gg: G, xs: number[], y: number, w: number, h: number) => {
    gg.fillStyle(0xbfe9ff);
    for (const x of xs) gg.fillRoundedRect(x, y, w, h, 3);
  };
  /** 窓から見えるお客さんの顔 */
  const faces = (gg: G, pts: Array<[number, number]>, r = 4) => {
    const skins = [0xfcd9b8, 0xf5c79e, 0xe8b48a];
    pts.forEach(([x, y], k) => {
      gg.fillStyle(skins[k % 3]).fillCircle(x, y, r);
      gg.fillStyle(0x3f2a1d).fillRect(x - r, y - r, r * 2, r * 0.8);
    });
  };
  /** 扉（ガラスつき）。x, y は左上 */
  const door = (gg: G, x: number, y: number, w: number, h: number) => {
    gg.fillStyle(0x94a3b8).fillRect(x, y, w, h);
    gg.fillStyle(0xbfe9ff).fillRect(x + 2, y + 2, w - 4, h * 0.55);
    gg.lineStyle(1, 0x475569).lineBetween(x + w / 2, y, x + w / 2, y + h);
  };

  // コミュニティバス：小さくて丸っこい
  bake(scene, 'v-community', 84, 64, (g) => {
    g.fillStyle(0xfb923c).fillRoundedRect(4, 12, 76, 38, { tl: 14, tr: 18, bl: 8, br: 8 });
    g.lineStyle(2, 0x1f2937, 0.25).strokeRoundedRect(4, 12, 76, 38, { tl: 14, tr: 18, bl: 8, br: 8 });
    g.fillStyle(0xffffff, 0.9).fillRect(4, 38, 76, 4);
    busWindows(g, [12, 32], 18, 16, 14);
    door(g, 50, 18, 12, 26);
    g.fillStyle(0xbfe9ff).fillRoundedRect(66, 17, 11, 18, { tl: 3, tr: 10, bl: 3, br: 3 });
    g.fillStyle(0xfde047).fillCircle(77, 44, 3);
    wheels(g, [20, 64], 51, 8);
  });

  // 連節バス：2つの車体を じゃばらでつなぐ
  bake(scene, 'v-articulated', 170, 64, (g) => {
    const body = 0x0ea5e9;
    g.fillStyle(body).fillRoundedRect(4, 8, 74, 42, { tl: 9, tr: 0, bl: 9, br: 0 });
    g.fillStyle(body).fillRoundedRect(90, 8, 76, 42, { tl: 0, tr: 9, bl: 0, br: 9 });
    // じゃばら
    g.fillStyle(0x374151).fillRect(78, 11, 12, 38);
    g.lineStyle(1.5, 0x9ca3af);
    for (let x = 80; x < 90; x += 3) g.lineBetween(x, 11, x, 49);
    g.fillStyle(0xffffff, 0.85).fillRect(4, 36, 74, 5).fillRect(90, 36, 76, 5);
    busWindows(g, [10, 28, 46], 14, 14, 15);
    busWindows(g, [96, 114, 132], 14, 14, 15);
    door(g, 62, 14, 12, 34);
    g.fillStyle(0xbfe9ff).fillRoundedRect(154, 14, 9, 18, 3);
    g.fillStyle(0xfde047).fillCircle(163, 44, 3);
    wheels(g, [22, 104, 148], 51);
  });

  // 二階建てバス：背が高く、窓が2段
  bake(scene, 'v-doubledecker', 110, 84, (g) => {
    g.fillStyle(0x2563eb).fillRoundedRect(4, 6, 102, 64, { tl: 14, tr: 16, bl: 8, br: 8 });
    g.lineStyle(2, 0x1f2937, 0.25).strokeRoundedRect(4, 6, 102, 64, { tl: 14, tr: 16, bl: 8, br: 8 });
    g.fillStyle(0xffffff, 0.9).fillRect(4, 33, 102, 4).fillRect(4, 58, 102, 4);
    busWindows(g, [10, 30, 50, 70], 12, 16, 16);
    g.fillStyle(0xbfe9ff).fillRoundedRect(90, 12, 12, 16, { tl: 3, tr: 9, bl: 3, br: 3 });
    busWindows(g, [10, 30, 50], 40, 16, 14);
    door(g, 70, 40, 14, 28);
    g.fillStyle(0xbfe9ff).fillRoundedRect(90, 40, 12, 16, 3);
    g.fillStyle(0xfde047).fillCircle(102, 64, 3);
    wheels(g, [24, 86], 71, 10);
  });

  // 高速バス：背が高い。行き先表示（オレンジの光）、トイレの窓のない所、荷物入れの扉
  bake(scene, 'v-highwaybus', 130, 76, (g) => {
    g.fillStyle(0xf8fafc).fillRoundedRect(4, 6, 122, 56, { tl: 10, tr: 16, bl: 6, br: 6 });
    g.lineStyle(2, 0x94a3b8).strokeRoundedRect(4, 6, 122, 56, { tl: 10, tr: 16, bl: 6, br: 6 });
    g.fillStyle(0x1e3a8a).fillRect(4, 34, 122, 5);
    // 窓の列（まんなかより後ろの窓のない所がトイレ）
    busWindows(g, [10, 50, 68, 86], 14, 16, 17);
    g.fillStyle(0xe2e8f0).fillRect(30, 14, 16, 17);
    g.fillStyle(0xbfe9ff).fillCircle(38, 20, 2.5);
    g.fillStyle(0xbfe9ff).fillRoundedRect(106, 12, 16, 22, { tl: 3, tr: 12, bl: 3, br: 3 });
    // 行き先表示（前と横）。文字は入れない
    g.fillStyle(0x1f2937).fillRect(104, 7, 18, 4).fillRect(54, 7, 40, 5);
    g.fillStyle(0xfb923c);
    for (let x = 106; x < 121; x += 3) g.fillRect(x, 8, 2, 2);
    for (let x = 56; x < 93; x += 3) g.fillRect(x, 8.5, 2, 2);
    door(g, 92, 40, 12, 20);
    // 下の荷物入れ
    g.lineStyle(1.5, 0x94a3b8);
    g.strokeRect(36, 44, 22, 14).strokeRect(62, 44, 22, 14);
    g.fillStyle(0xfde047).fillCircle(122, 56, 3);
    wheels(g, [22, 106], 63, 10);
  });

  // 観光バス（オープントップ）：2階に屋根がない。手すりの中にお客さん
  bake(scene, 'v-opentop', 130, 84, (g) => {
    const body = 0x16a34a;
    // 2階のお客さん（手すりより奥）
    faces(g, [[18, 18], [36, 16], [54, 18], [72, 16], [90, 18]], 5);
    // 2階の手すり
    g.lineStyle(3, 0xfacc15);
    g.lineBetween(6, 12, 104, 12);
    for (let x = 8; x <= 104; x += 12) g.lineBetween(x, 12, x, 28);
    g.fillStyle(body).fillRoundedRect(4, 26, 122, 46, { tl: 4, tr: 12, bl: 8, br: 8 });
    g.lineStyle(2, 0x1f2937, 0.25).strokeRoundedRect(4, 26, 122, 46, { tl: 4, tr: 12, bl: 8, br: 8 });
    // 前の風よけガラス（2階）
    g.fillStyle(0xbfe9ff, 0.8).fillRoundedRect(106, 8, 16, 20, { tl: 6, tr: 6, bl: 0, br: 0 });
    g.fillStyle(0xfacc15).fillRect(4, 30, 122, 5);
    busWindows(g, [10, 30, 50, 70], 40, 16, 15);
    door(g, 90, 40, 14, 30);
    g.fillStyle(0xbfe9ff).fillRoundedRect(108, 40, 14, 16, 3);
    g.fillStyle(0xfde047).fillCircle(122, 66, 3);
    wheels(g, [26, 104], 73, 10);
  });

  // 幼稚園バス：黄色い小さなバス。丸い窓から子どもの顔
  bake(scene, 'v-kindergarten', 96, 64, (g) => {
    g.fillStyle(0xfacc15).fillRoundedRect(4, 10, 88, 40, { tl: 16, tr: 16, bl: 8, br: 8 });
    g.lineStyle(2, 0xca8a04).strokeRoundedRect(4, 10, 88, 40, { tl: 16, tr: 16, bl: 8, br: 8 });
    for (const x of [18, 38, 58]) {
      g.fillStyle(0xbfe9ff).fillCircle(x, 26, 8);
      g.lineStyle(2, 0xffffff).strokeCircle(x, 26, 8);
    }
    faces(g, [[18, 28], [38, 28], [58, 28]], 4);
    g.fillStyle(0xbfe9ff).fillRoundedRect(74, 16, 14, 18, { tl: 3, tr: 12, bl: 3, br: 3 });
    // 花のもよう
    g.fillStyle(0xf472b6);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2;
      g.fillCircle(30 + Math.cos(a) * 4, 42 + Math.sin(a) * 4, 3);
    }
    g.fillStyle(0xffffff).fillCircle(30, 42, 2.5);
    g.fillStyle(0xfde047).fillCircle(89, 44, 3);
    wheels(g, [24, 72], 51, 8);
  });

  // ボンネットバス：前にエンジンの鼻。丸いライト、クリームと赤の2色
  bake(scene, 'v-bonnet', 110, 64, (g) => {
    const cream = 0xfef3c7;
    const red = 0xb91c1c;
    g.fillStyle(cream).fillRoundedRect(4, 8, 84, 26, { tl: 12, tr: 10, bl: 0, br: 0 });
    g.fillStyle(red).fillRoundedRect(4, 34, 84, 16, { tl: 0, tr: 0, bl: 8, br: 0 });
    // ボンネット（鼻）
    g.fillStyle(red).fillRoundedRect(84, 28, 22, 22, { tl: 4, tr: 12, bl: 0, br: 6 });
    g.fillStyle(0x9ca3af);
    for (let y = 33; y < 48; y += 4) g.fillRect(100, y, 5, 2);
    g.fillStyle(0xfef9c3).fillCircle(97, 30, 4.5);
    g.lineStyle(1.5, 0x6b7280).strokeCircle(97, 30, 4.5);
    g.lineStyle(2, 0x92400e, 0.4).strokeRoundedRect(4, 8, 84, 42, { tl: 12, tr: 10, bl: 8, br: 0 });
    busWindows(g, [10, 26, 42, 58], 13, 13, 14);
    g.fillStyle(0xbfe9ff).fillRoundedRect(74, 13, 11, 16, { tl: 3, tr: 8, bl: 3, br: 3 });
    g.fillStyle(0x94a3b8).fillRect(4, 47, 106, 3);
    wheels(g, [24, 90], 51, 9);
  });

  // 水陸両用バス：下が船の形（前がとがる）。タイヤもある
  bake(scene, 'v-amphibus', 120, 76, (g) => {
    // 船の形の下半分
    g.fillStyle(0x0369a1).fillPoints(
      [
        { x: 4, y: 38 },
        { x: 104, y: 38 },
        { x: 118, y: 30 },
        { x: 106, y: 60 },
        { x: 10, y: 60 },
      ],
      true,
    );
    g.fillStyle(0xffffff).fillRect(8, 44, 96, 3);
    // 上のバス
    g.fillStyle(0xfacc15).fillRoundedRect(8, 10, 92, 30, { tl: 10, tr: 14, bl: 0, br: 0 });
    g.lineStyle(2, 0xca8a04).strokeRoundedRect(8, 10, 92, 30, { tl: 10, tr: 14, bl: 0, br: 0 });
    busWindows(g, [14, 32, 50, 68], 15, 14, 14);
    g.fillStyle(0xbfe9ff).fillRoundedRect(84, 15, 12, 16, { tl: 3, tr: 10, bl: 3, br: 3 });
    // 浮き輪
    g.lineStyle(4, 0xf97316).strokeCircle(70, 50, 6);
    wheels(g, [30, 88], 62, 9);
    // 水しぶき
    g.fillStyle(0x7dd3fc);
    for (const [x, y] of [[112, 52], [117, 46], [108, 62]]) g.fillCircle(x, y, 2.5);
  });

  // ランプバス：空港の、低くて横に長いバス。横に扉が4つ
  bake(scene, 'v-rampbus', 150, 64, (g) => {
    g.fillStyle(0xe2e8f0).fillRoundedRect(4, 12, 142, 40, 10);
    g.lineStyle(2, 0x64748b).strokeRoundedRect(4, 12, 142, 40, 10);
    g.fillStyle(0x0d9488).fillRect(4, 44, 142, 5);
    for (const x of [10, 44, 78, 112]) door(g, x, 16, 20, 30);
    busWindows(g, [32, 66, 100], 18, 10, 18);
    g.fillStyle(0xbfe9ff).fillRoundedRect(134, 18, 9, 18, 3);
    g.fillStyle(0xfde047).fillCircle(143, 46, 3);
    wheels(g, [24, 126], 53, 7);
  });

  // ───── 高速道路のなかま（黄色い車体、黄色い回転灯）
  const hy = 0xfacc15;
  const hyLine = (gg: G) => gg.lineStyle(2, 0xca8a04);
  const amber = (gg: G, x: number, y: number, w = 12) => {
    gg.fillStyle(0xf59e0b).fillRoundedRect(x, y, w, 6, 3);
    gg.fillStyle(0xfef3c7).fillRoundedRect(x + 2, y + 1, 3, 2, 1);
  };
  /** トラックの運転席（右向き）。x, y は左上 */
  const cab = (gg: G, x: number, y: number, w = 32, h = 28) => {
    gg.fillStyle(hy).fillRoundedRect(x, y, w, h, { tl: 4, tr: 12, bl: 0, br: 0 });
    hyLine(gg);
    gg.strokeRoundedRect(x, y, w, h, { tl: 4, tr: 12, bl: 0, br: 0 });
    gg.fillStyle(0xbfe9ff).fillRoundedRect(x + 8, y + 4, w - 12, 12, { tl: 3, tr: 8, bl: 3, br: 3 });
    gg.fillStyle(0xfef9c3).fillCircle(x + w - 3, y + h - 5, 3);
    amber(gg, x + 8, y - 6, 14);
  };
  /** 赤白のしま（たて） */
  const hazard = (gg: G, x: number, y: number, w: number, h: number) => {
    for (let k = 0; k * 4 < w; k++) gg.fillStyle(k % 2 ? 0xffffff : 0xef4444).fillRect(x + k * 4, y, Math.min(4, w - k * 4), h);
  };

  // 道路パトロールカー：黄色いワゴン。屋根に黒い表示板と黄色いランプ
  bake(scene, 'v-roadpatrol', 100, 64, (g) => {
    // 乗用車（ワゴン）の形：前の窓をななめにして、バスに見えないようにする
    const cabin = [
      { x: 10, y: 30 },
      { x: 12, y: 14 },
      { x: 62, y: 14 },
      { x: 78, y: 30 },
    ];
    g.fillStyle(hy).fillPoints(cabin, true);
    g.fillStyle(hy).fillRoundedRect(4, 28, 92, 22, 7);
    hyLine(g);
    g.strokePoints(cabin, true);
    g.strokeRoundedRect(4, 28, 92, 22, 7);
    g.fillStyle(0xbfe9ff).fillRoundedRect(16, 17, 18, 11, 3).fillRoundedRect(38, 17, 18, 11, 3);
    g.fillPoints(
      [
        { x: 60, y: 17 },
        { x: 63, y: 17 },
        { x: 74, y: 28 },
        { x: 60, y: 28 },
      ],
      true,
    );
    g.fillStyle(0x6b7280).fillRect(5, 38, 90, 3);
    g.fillStyle(0x111827).fillRoundedRect(24, 3, 28, 11, 2);
    g.fillStyle(0xfacc15);
    for (let x = 28; x <= 48; x += 5) g.fillCircle(x, 8.5, 1.6);
    amber(g, 13, 8, 9);
    amber(g, 54, 8, 9);
    g.fillStyle(0xfef9c3).fillCircle(93, 34, 3);
    wheels(g, [24, 74], 51);
  });

  // 標識車：小さなトラックの荷台に、黄色い矢印の大きな板
  bake(scene, 'v-signcar', 110, 80, (g) => {
    g.fillStyle(0x6b7280).fillRect(24, 38, 4, 10).fillRect(46, 38, 4, 10);
    g.fillStyle(0x111827).fillRoundedRect(8, 2, 60, 38, 4);
    g.lineStyle(2, hy).strokeRoundedRect(8, 2, 60, 38, 4);
    g.fillStyle(hy).fillTriangle(16, 21, 32, 8, 32, 34).fillRect(32, 16, 26, 10);
    g.fillStyle(0xf59e0b).fillCircle(14, 35, 3).fillCircle(62, 35, 3).fillCircle(62, 7, 3);
    g.fillStyle(hy).fillRect(6, 46, 66, 6);
    hazard(g, 6, 46, 12, 6);
    cab(g, 72, 26, 34, 26);
    g.fillStyle(0x1f2937).fillRect(6, 52, 100, 5);
    wheels(g, [28, 88], 62, 10);
  });

  // トンネル点検車：荷台の作業床が、はさみのような脚で上がる
  bake(scene, 'v-tunnel', 130, 84, (g) => {
    // 作業床と手すり
    g.lineStyle(2, 0xca8a04).strokeRect(8, 6, 76, 14);
    g.lineBetween(27, 6, 27, 20).lineBetween(46, 6, 46, 20).lineBetween(65, 6, 65, 20);
    g.fillStyle(hy).fillRect(6, 20, 80, 6);
    hyLine(g);
    g.strokeRect(6, 20, 80, 6);
    g.fillStyle(0xfef9c3).fillCircle(12, 4, 3).fillCircle(80, 4, 3);
    // はさみの脚
    g.lineStyle(4, 0x6b7280);
    g.lineBetween(14, 48, 46, 26).lineBetween(14, 26, 46, 48).lineBetween(46, 48, 78, 26).lineBetween(46, 26, 78, 48);
    // 荷台と運転席
    g.fillStyle(hy).fillRect(6, 46, 84, 10);
    hyLine(g);
    g.strokeRect(6, 46, 84, 10);
    hazard(g, 6, 46, 12, 10);
    cab(g, 92, 30, 34, 28);
    g.fillStyle(0x1f2937).fillRect(6, 56, 120, 5);
    wheels(g, [26, 106], 66, 10);
  });

  // 高所作業車：ななめの長い腕の先に、人が乗るかご
  bake(scene, 'v-aerial', 130, 84, (g) => {
    g.fillStyle(0x6b7280).fillRect(18, 38, 18, 9);
    g.lineStyle(9, 0xca8a04).lineBetween(28, 42, 72, 14);
    g.lineStyle(6, hy).lineBetween(28, 42, 72, 14);
    g.fillStyle(0x6b7280).fillCircle(28, 42, 4);
    // かご
    g.fillStyle(0xffffff).fillRoundedRect(64, 2, 26, 14, 3);
    g.lineStyle(2, 0x94a3b8).strokeRoundedRect(64, 2, 26, 14, 3);
    g.fillStyle(0xf97316).fillRect(64, 2, 26, 3);
    g.fillStyle(hy).fillRect(6, 46, 84, 10);
    hyLine(g);
    g.strokeRect(6, 46, 84, 10);
    hazard(g, 6, 46, 12, 10);
    // 張り出した足
    g.fillStyle(0x374151).fillRect(12, 56, 4, 12).fillRect(7, 67, 14, 3);
    cab(g, 92, 30, 34, 28);
    g.fillStyle(0x1f2937).fillRect(6, 56, 120, 5);
    wheels(g, [34, 106], 66, 10);
  });

  // 路面清掃車：丸っこい箱の車体。下に回るブラシ
  bake(scene, 'v-sweeper', 110, 72, (g) => {
    g.fillStyle(hy).fillRoundedRect(6, 16, 66, 34, { tl: 16, tr: 4, bl: 4, br: 4 });
    hyLine(g);
    g.strokeRoundedRect(6, 16, 66, 34, { tl: 16, tr: 4, bl: 4, br: 4 });
    g.fillStyle(0x6b7280).fillRect(6, 40, 66, 3);
    hazard(g, 6, 44, 10, 6);
    cab(g, 74, 22, 32, 28);
    g.fillStyle(0x1f2937).fillRect(6, 48, 100, 5);
    // ブラシ
    g.fillStyle(0x92400e).fillCircle(56, 60, 9);
    g.lineStyle(2, 0x78350f);
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      g.lineBetween(56, 60, 56 + Math.cos(a) * 9, 60 + Math.sin(a) * 9);
    }
    g.fillStyle(0x9ca3af).fillCircle(56, 60, 3);
    wheels(g, [22, 92], 58, 9);
  });

  // 散水車：丸いタンクを積み、後ろから水をまく
  bake(scene, 'v-sprinkler', 120, 76, (g) => {
    g.fillStyle(hy).fillRoundedRect(10, 16, 74, 32, 16);
    hyLine(g);
    g.strokeRoundedRect(10, 16, 74, 32, 16);
    g.lineBetween(34, 17, 34, 47).lineBetween(60, 17, 60, 47);
    cab(g, 84, 20, 32, 28);
    g.fillStyle(0x1f2937).fillRect(8, 48, 108, 5);
    g.fillStyle(0x6b7280).fillRect(4, 52, 10, 3);
    g.fillStyle(0x38bdf8).fillCircle(4, 60, 2.5).fillCircle(11, 62, 2.5).fillCircle(2, 67, 2).fillCircle(9, 69, 2).fillCircle(16, 68, 2).fillCircle(5, 74, 1.8);
    wheels(g, [32, 100], 58, 9);
  });

  // ロードタイガー：大きな箱形の車。後ろのカメラから道路へ赤い光の線
  bake(scene, 'v-roadtiger', 140, 80, (g) => {
    g.fillStyle(hy).fillRoundedRect(20, 14, 114, 40, { tl: 6, tr: 16, bl: 4, br: 4 });
    hyLine(g);
    g.strokeRoundedRect(20, 14, 114, 40, { tl: 6, tr: 16, bl: 4, br: 4 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(112, 20, 18, 14, { tl: 3, tr: 10, bl: 3, br: 3 }).fillRoundedRect(92, 20, 16, 10, 3);
    g.fillStyle(0x6b7280).fillRect(21, 40, 112, 3);
    g.fillStyle(0xfef9c3).fillCircle(131, 48, 3);
    // 後ろへ張り出したカメラ
    g.fillStyle(0x374151).fillRect(4, 8, 30, 5).fillRect(4, 8, 9, 16);
    g.fillStyle(0x60a5fa).fillCircle(8.5, 25, 3.5);
    g.lineStyle(1.5, 0xef4444, 0.9).lineBetween(8, 28, 1, 68).lineBetween(9, 28, 18, 68);
    g.fillStyle(0x9ca3af).fillRect(0, 68, 140, 2);
    amber(g, 98, 8, 14);
    amber(g, 44, 8, 10);
    g.fillStyle(0x1f2937).fillRect(20, 52, 114, 4);
    wheels(g, [46, 114], 58, 10);
  });

  // ハイウェイ・トランスフォーマー：トラクターが、長くて低い防護ビームを引く
  bake(scene, 'v-transformer', 170, 64, (g) => {
    g.fillStyle(hy).fillRect(10, 26, 128, 14);
    hyLine(g);
    g.strokeRect(10, 26, 128, 14);
    for (let x = 22; x < 136; x += 12) g.lineBetween(x, 27, x, 39);
    // 後ろの衝撃をやわらげる箱
    g.fillStyle(0xffffff).fillRect(0, 22, 12, 22);
    g.fillStyle(0xef4444);
    for (let y = 22; y < 44; y += 8) g.fillRect(0, y, 12, 4);
    g.lineStyle(1, 0x94a3b8).strokeRect(0, 22, 12, 22);
    amber(g, 14, 18, 10);
    // トラクター
    g.fillStyle(hy).fillRoundedRect(136, 14, 30, 30, { tl: 4, tr: 12, bl: 0, br: 0 });
    hyLine(g);
    g.strokeRoundedRect(136, 14, 30, 30, { tl: 4, tr: 12, bl: 0, br: 0 });
    g.fillStyle(0xbfe9ff).fillRoundedRect(144, 18, 18, 12, { tl: 3, tr: 8, bl: 3, br: 3 });
    amber(g, 142, 8, 14);
    g.fillStyle(0x1f2937).fillRect(128, 42, 38, 6);
    g.fillStyle(0xfef9c3).fillCircle(163, 38, 3);
    wheels(g, [22, 40], 50, 8);
    wheels(g, [140, 158], 50, 8);
  });

  // 除雪車：前に大きなオレンジの雪かき板
  bake(scene, 'v-snowplow', 124, 76, (g) => {
    g.fillStyle(0xf8fafc).fillRect(0, 66, 124, 8);
    g.lineStyle(1, 0xcbd5e1).lineBetween(0, 66, 124, 66);
    g.fillStyle(hy).fillRoundedRect(6, 22, 64, 26, 4);
    hyLine(g);
    g.strokeRoundedRect(6, 22, 64, 26, 4);
    hazard(g, 6, 42, 10, 6);
    cab(g, 72, 20, 30, 28);
    g.fillStyle(0x1f2937).fillRect(6, 48, 98, 5);
    // 雪かき板と、はね上がる雪
    g.fillStyle(0x6b7280).fillRect(100, 46, 8, 4);
    const blade = [
      { x: 104, y: 34 },
      { x: 120, y: 26 },
      { x: 120, y: 66 },
      { x: 106, y: 64 },
    ];
    g.fillStyle(0xf97316).fillPoints(blade, true);
    g.lineStyle(2, 0xc2410c).strokePoints(blade, true);
    g.fillStyle(0xffffff).fillCircle(112, 20, 4).fillCircle(119, 14, 3).fillCircle(106, 12, 2.5);
    g.lineStyle(1, 0xcbd5e1).strokeCircle(112, 20, 4).strokeCircle(119, 14, 3).strokeCircle(106, 12, 2.5);
    wheels(g, [24, 86], 58, 9);
  });

  // 凍結防止剤散布車：V字の箱に雪のしるし。後ろの円盤から白いつぶをまく
  bake(scene, 'v-antifreeze', 110, 72, (g) => {
    const hopper = [
      { x: 8, y: 16 },
      { x: 70, y: 16 },
      { x: 62, y: 48 },
      { x: 16, y: 48 },
    ];
    g.fillStyle(hy).fillPoints(hopper, true);
    hyLine(g);
    g.strokePoints(hopper, true);
    // 雪のしるし
    g.lineStyle(2.5, 0x0284c7);
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3;
      g.lineBetween(39 - Math.cos(a) * 9, 31 - Math.sin(a) * 9, 39 + Math.cos(a) * 9, 31 + Math.sin(a) * 9);
    }
    cab(g, 72, 20, 32, 28);
    g.fillStyle(0x1f2937).fillRect(8, 48, 96, 5);
    // 回る円盤と白いつぶ
    g.fillStyle(0x6b7280).fillRect(12, 52, 4, 6);
    g.fillStyle(0x374151).fillEllipse(14, 59, 16, 4);
    g.fillStyle(0xf1f5f9);
    g.lineStyle(1, 0x64748b);
    for (const [x, y] of [
      [3, 55],
      [2, 64],
      [8, 68],
      [20, 66],
      [25, 61],
      [5, 60],
    ]) {
      g.fillCircle(x, y, 2).strokeCircle(x, y, 2);
    }
    wheels(g, [36, 90], 58, 9);
  });
}
