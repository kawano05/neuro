// =====================================================================
// art/craneWorldArt.js — 「アームで つかむ」（れんしゅうの回）の世界の絵
//
// おもちゃ屋さんのクレーンゲーム。景品3つ・アーム・箱の中の部屋・床のマット・
// 落ち着いた地を組み合わせる。
//
// 描き方（色は art/palette.js、部品は art/artKit.js）: 真っ黒の輪郭線は使わず、左上からの光で描く。
// 景品とアームは、本体のグラデーション・部品が重なる所の落ち影・光の3層。景品は一度に数個しか
// 画面に出ないので、グラデーションを使ってよい（リールの絵がらは、流れ続けるので面だけで描く）。
// 白っぽい うさぎ と、目で追うアームには、同じ色相の濃いふちを付ける（淡い部屋と床の上で形が閉じる）。
//
// 画像ファイル（src/assets/crane/*.png）は、そくていの回が今のまま使う。
// そくていの回の見え方は測定の条件なので、この絵は games/crane.js が
// `difficultyMode !== "measure"` のときだけ差し込む（守る線）。
//
// 画像ではなく SVG の文字列で持つ理由は hakkiriArt.js と同じ（オフラインで動かす
// ため、色を1か所で変えられるため）。飾りは常に aria-hidden（artSvg が付ける）。
//
// 大きさ・足元・つかむ点の合わせ方:
//   景品もアームも、PNG と同じ viewBox・同じ足元の余白にしてある。景品の置き場所
//   （craneGeometry.js の project）と、アームの下端＝つかむ点は、絵が変わっても
//   動かないようにするため。アームは開いた絵と閉じた絵で下端（中央の指の先）を
//   そろえる（tests/art-quality.test.mjs の冒頭のコメント: 昔 34px 跳ねた）。
//   前の絵は、黒い輪郭が形の外へ 3 はみ出していた。新しい絵も、その外寸まで描く
//   （景品とアームの見かけの大きさを変えない）。
// 黄色（#FFC83D）は走査の枠の色なので、ここでは使わない。
// =====================================================================

import { project } from "../games/craneGeometry.js";
import { artSvg } from "./hakkiriArt.js";
import { CREAM, INK, INK_WARM, TONE, WHITE } from "./palette.js";
import { blush, eye, limbPath, linearGradient, paint, radialGradient } from "./artKit.js";

/**
 * 見え方の版。session.config.artVersion に残し、CSV の最後の列に出す。
 *
 * 景品・アーム・箱の中の絵は、れんしゅうの回に画面へ出る刺激そのもの。絵が変わった前後の回を
 * 同じ分布に混ぜないよう、どの版で走った回かを残す（リールの SLOT_ENGINE_VERSION と
 * 同じ考え方。測定条件は禁止せず記録する）。この列を持たない古い記録は空欄。
 *   1 … 画像ファイル（PNG）の絵。そくていの回は今もこの見え方
 *   2 … れんしゅうの回だけ、このファイルの SVG の絵と世界にした（2026-09-30）。
 *       未配布のうちに飾りと背景の動きを取り除き、無地の壁と淡い市松に整理した。
 *       主役の描き込みと落ち着いた地で見やすくする。
 *       れんしゅうの回の主役の大きさは画面の大きさに合わせて変わる（画面の大きさは記録の
 *       deviceViewportWidth / Height）。判定・時刻は 1 と同じ。
 *   3 … 景品3つ・アーム・部屋・マットを、黒い輪郭線を使わない描き方へ描き直した（2026-11-28。
 *       art/artKit.js）。景品とアームの viewBox・足元の余白・つかむ点・見かけの大きさは 2 と同じ。
 *       判定・時刻は 1 と同じ。
 *   4 … 弱視配慮（東京都UDガイドライン視覚情報版: 白っぽい背景の解消と白いウサギの明度差確保）のため、
 *       床のマットと箱の中の壁を落ち着いた濃紺系へ変更（2026-12-04）。判定・時刻は 1 と同じ。
 *   記録するのは見せた絵の版: そくていの回は、いつでも 1（src/lib/artVersion.js）。
 */
export const CRANE_ART_VERSION = 4;

const n = (value) => Number(value.toFixed(2));

/**
 * path の d（絶対座標の M・L・C・Q だけ）の座標を、1点ずつ写す。
 * 左右に裏返す・回す、を transform でやると、グラデーションの光の向きまで一緒に動く。
 * 形の座標そのものを写しておけば、どの部品にも同じ左上からの光が当たる。
 */
function mapPath(d, fn) {
  return d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_, x, y) => {
    const [nx, ny] = fn(Number(x), Number(y));
    return `${n(nx)} ${n(ny)}`;
  });
}
const flipX = (width) => (x, y) => [width - x, y];
const turn = (cx, cy, degrees) => {
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  return (x, y) => [cx + (x - cx) * cos - (y - cy) * sin, cy + (x - cx) * sin + (y - cy) * cos];
};

/**
 * 円の三日月（円から、(dx, dy) だけ左上へずらした同じ円を引いた形）。正の値で右下の影の面、
 * 負の値で左上の内側の影（くぼんだ面のふち）になる。
 */
function crescent(cx, cy, r, dx, dy) {
  const d = Math.hypot(dx, dy);
  const half = Math.sqrt(r * r - (d / 2) * (d / 2));
  const mx = cx - dx / 2;
  const my = cy - dy / 2;
  const ux = -dy / d; // 2つの円の交点は、中点から、ずらした向きに直角な向きへ half
  const uy = dx / d;
  return `M${n(mx - ux * half)} ${n(my - uy * half)} A${r} ${r} 0 1 1 ${n(mx + ux * half)} ${n(my + uy * half)} A${r} ${r} 0 0 0 ${n(mx - ux * half)} ${n(my - uy * half)} Z`;
}

/** ふちの下地: 形を、ふちの色で塗って太らせる（外へ 3。前の黒い輪郭と同じ外寸）。 */
function rimUnder(d, color) {
  return `<path d="${d}" fill="${color}" stroke="${color}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>`;
}

/** ふちの上がけ: 面を重ねたあと、同じ形の細い線を上から引く（内側へ inner だけ ふちが太る）。 */
function rimOver(d, color, inner = 0.75) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${inner * 2}" stroke-linejoin="round"/>`;
}

// --- 景品（content.js の cranePrizes[].asset をキーにする） -------------

// くま: 明るい茶の ぬいぐるみ。viewBox 220x230（足元は下から 14）。
// 頭の毛は、左上の明るい茶から右下へ暗くなるだけ（頭の上に明るい面を置かない）。
const FUR = TONE.tan;
const PAD = CREAM; // 口のまわり・おなか・足のうら
const BEAR_HEAD = "M110 27 C 143 27, 167 49, 169 81 C 170.5 106, 151 143, 110 143 C 69 143, 49.5 106, 51 81 C 53 49, 77 27, 110 27 Z";
const BEAR_BODY = "M110 112 C 134 112, 152 124, 161 146 C 170 168, 168 190, 156 203 C 146 212, 128 214, 110 214 C 92 214, 74 212, 64 203 C 52 190, 50 168, 59 146 C 68 124, 86 112, 110 112 Z";
// 腕は、肩から外へ下がる短い丸い形。手の先は、前の絵の外寸（左右 29）まで。
const BEAR_ARM = "M58 123 C 45 130, 31 147, 29.2 162 C 27.8 174, 37 181.2, 47.5 180.2 C 57 179.2, 63.5 172, 69 162.5 C 75 152, 81.5 141, 84 130 C 78 121.5, 66 119.5, 58 123 Z";
const bearFoot = (cx) =>
  `M${cx - 28} 200.5 C ${cx - 28} 190, ${cx - 16} 183, ${cx} 183 C ${cx + 16} 183, ${cx + 28} 190, ${cx + 28} 200.5 C ${cx + 28} 210.5, ${cx + 16} 216, ${cx} 216 C ${cx - 16} 216, ${cx - 28} 210.5, ${cx - 28} 200.5 Z`;
const BEAR =
  `<defs>` +
  // 毛: 絵の座標でひと続きの光（頭・耳・体が同じ向きに暗くなる）。
  linearGradient("be-fur", [20, -10, 260, 300], [[0, FUR.base], [0.3, FUR.shade], [1, FUR.deep]], { user: true }) +
  // 腕と足は、1本ずつ左上が明るい（うしろの体から浮いて見える）。
  linearGradient("be-limb", [0.1, 0, 1.3, 1.35], [[0, FUR.base], [0.36, FUR.shade], [1, FUR.deep]]) +
  radialGradient("be-ear", [0.38, 0.36, 0.8], [[0, PAD.base], [1, PAD.shade]]) +
  radialGradient("be-belly", [0.4, 0.32, 0.85], [[0, PAD.light], [0.65, PAD.base], [1, PAD.shade]]) +
  radialGradient("be-muzzle", [0.4, 0.3, 0.85], [[0, PAD.light], [0.6, PAD.base], [1, PAD.shade]]) +
  radialGradient("be-chin", [0.5, 0.5, 0.5], [[0, FUR.deep, 0.5], [0.72, FUR.deep, 0.42], [1, FUR.deep, 0]]) +
  radialGradient("be-ao", [0.5, 0.5, 0.5], [[0, FUR.deep, 0.45], [0.6, FUR.deep, 0.3], [1, FUR.deep, 0]]) +
  radialGradient("be-pad", [0.4, 0.34, 0.85], [[0, PAD.light], [1, PAD.shade]]) +
  `</defs>` +
  // 耳（うしろ）。内側は生成り、上の縁に影。
  `<circle cx="58" cy="46" r="29" fill="${paint("be-fur")}"/><circle cx="162" cy="46" r="29" fill="${paint("be-fur")}"/>` +
  `<circle cx="59" cy="48" r="14.5" fill="${paint("be-ear")}"/><circle cx="161" cy="48" r="14.5" fill="${paint("be-ear")}"/>` +
  `<path d="M45 45 A 14.5 14.5 0 0 1 73 45.5 A 17 13 0 0 0 45 45 Z" fill="${FUR.deep}" opacity="0.3"/>` +
  `<path d="M147 45 A 14.5 14.5 0 0 1 175 45.5 A 17 13 0 0 0 147 45 Z" fill="${FUR.deep}" opacity="0.3"/>` +
  // 体・おなか
  `<path d="${BEAR_BODY}" fill="${paint("be-fur")}"/>` +
  `<ellipse cx="110" cy="170" rx="33" ry="34.5" fill="${paint("be-belly")}"/>` +
  // あごの下の影（頭の下に落ちる）
  `<ellipse cx="112" cy="128" rx="37" ry="22" fill="${paint("be-chin")}"/>` +
  // 腕（左の腕は、右下の体へ影を落とす。影は体の内側に収まる短い形）
  `<path d="${limbPath(73.5, 137, 14, 56.5, 159.5, 15)}" fill="${FUR.deep}" opacity="0.3"/>` +
  `<path d="${BEAR_ARM}" fill="${paint("be-limb")}"/><path d="${mapPath(BEAR_ARM, flipX(220))}" fill="${paint("be-limb")}"/>` +
  `<ellipse cx="112" cy="128" rx="37" ry="22" fill="${paint("be-chin")}" opacity="0.5"/>` +
  // 足（足のうらが手前を向く）。付け根に影。
  `<ellipse cx="78" cy="189.5" rx="23" ry="8" fill="${paint("be-ao")}"/><ellipse cx="142" cy="189.5" rx="23" ry="8" fill="${paint("be-ao")}"/>` +
  `<path d="${bearFoot(74)}" fill="${paint("be-limb")}"/><path d="${bearFoot(146)}" fill="${paint("be-limb")}"/>` +
  `<ellipse cx="74" cy="200.5" rx="15" ry="8.8" fill="${paint("be-pad")}"/><ellipse cx="146" cy="200.5" rx="15" ry="8.8" fill="${paint("be-pad")}"/>` +
  // 頭
  `<path d="${BEAR_HEAD}" fill="${paint("be-fur")}"/>` +
  // 口のまわり
  `<ellipse cx="110" cy="106" rx="27.5" ry="21.5" fill="${paint("be-muzzle")}"/>` +
  blush(70.5, 104, 10, 6.5, { opacity: 0.6 }) +
  blush(149.5, 104, 10, 6.5, { opacity: 0.6 }) +
  eye(86, 80.5, 8.8) +
  eye(134, 80.5, 8.8) +
  // 鼻と口
  `<path d="M100.5 96 C 100.5 91.5, 105 89.5, 110 89.5 C 115 89.5, 119.5 91.5, 119.5 96 C 119.5 101, 114.5 104.5, 110 104.5 C 105.5 104.5, 100.5 101, 100.5 96 Z" fill="${INK_WARM}"/>` +
  `<ellipse cx="107" cy="93.6" rx="3.6" ry="1.9" fill="${WHITE}" opacity="0.55"/>` +
  `<path d="M110 104.5 V110 M110 110 Q102.5 118.5 95 112 M110 110 Q117.5 118.5 125 112" fill="none" stroke="${INK_WARM}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/>`;

// うさぎ: 白い ぬいぐるみ。viewBox 210x250（足元は下から 9）。
// 白い体は、淡い床の上では形が溶ける。青みの灰色のふちを付け、影は青みの灰色で落とす。
const WOOL = TONE.snow;
const RABBIT_RIM = TONE.slate.base;
const RABBIT_SHADOW = TONE.slate.light;
const RABBIT_EAR = "M63 86 C 52 60, 54 26, 66 12 C 71.5 5, 82.5 6, 88 15 C 98 32, 101 62, 98 88 Z";
const RABBIT_EAR_INNER = "M72 84 C 64.5 62, 65.5 36, 72.5 24.5 C 75.5 20, 80.5 20.5, 83.5 25.5 C 89.5 38, 91.5 62, 89.5 84 Z";
const RABBIT_HEAD = "M105 66 C 137 66, 161 86, 161 113 C 161 141, 137 162, 105 162 C 73 162, 49 141, 49 113 C 49 86, 73 66, 105 66 Z";
const RABBIT_BODY = "M105 128 C 128 128, 147 140, 155 160 C 163 181, 161 208, 150 222 C 141 232, 123 236, 105 236 C 87 236, 69 232, 60 222 C 49 208, 47 181, 55 160 C 63 140, 82 128, 105 128 Z";
const RABBIT_ARM = "M58 146 C 46 153, 36 168, 35.5 183 C 35 195, 43 202, 52 201 C 60 200, 66 193, 70 184 C 74.5 174, 78 163, 79 152 C 73 144.5, 64 143, 58 146 Z";
const rabbitFoot = (cx) =>
  `M${cx - 26} 226 C ${cx - 26} 218, ${cx - 15} 213, ${cx} 213 C ${cx + 15} 213, ${cx + 26} 218, ${cx + 26} 226 C ${cx + 26} 234, ${cx + 15} 238, ${cx} 238 C ${cx - 15} 238, ${cx - 26} 234, ${cx - 26} 226 Z`;
const RABBIT_PARTS = [
  RABBIT_EAR,
  mapPath(RABBIT_EAR, flipX(210)),
  RABBIT_BODY,
  RABBIT_ARM,
  mapPath(RABBIT_ARM, flipX(210)),
  rabbitFoot(70),
  rabbitFoot(140),
  RABBIT_HEAD,
];
const RABBIT =
  `<defs>` +
  linearGradient("ra-fur", [10, -10, 260, 340], [[0, WHITE], [0.38, WOOL.base], [1, WOOL.deep]], { user: true }) +
  linearGradient("ra-limb", [0.1, 0, 1.3, 1.35], [[0, WHITE], [0.4, WOOL.base], [1, WOOL.deep]]) +
  linearGradient("ra-ear-inner", [0.2, 0, 0.9, 1], [[0, TONE.pink.light], [1, TONE.pink.base]]) +
  radialGradient("ra-belly", [0.45, 0.42, 0.6], [[0, WHITE], [0.55, WHITE, 0.9], [1, WHITE, 0]]) +
  radialGradient("ra-chin", [0.5, 0.5, 0.5], [[0, RABBIT_SHADOW, 0.5], [0.72, RABBIT_SHADOW, 0.4], [1, RABBIT_SHADOW, 0]]) +
  radialGradient("ra-ao", [0.5, 0.5, 0.5], [[0, RABBIT_SHADOW, 0.5], [0.6, RABBIT_SHADOW, 0.32], [1, RABBIT_SHADOW, 0]]) +
  radialGradient("ra-pad", [0.4, 0.34, 0.85], [[0, TONE.pink.light], [1, TONE.pink.base]]) +
  `</defs>` +
  RABBIT_PARTS.map((d) => rimUnder(d, RABBIT_RIM)).join("") +
  // 耳（うしろ）。内側は桃色。頭の影が、付け根に落ちる。
  `<path d="${RABBIT_EAR}" fill="${paint("ra-fur")}"/><path d="${mapPath(RABBIT_EAR, flipX(210))}" fill="${paint("ra-fur")}"/>` +
  `<path d="${RABBIT_EAR_INNER}" fill="${paint("ra-ear-inner")}"/><path d="${mapPath(RABBIT_EAR_INNER, flipX(210))}" fill="${paint("ra-ear-inner")}"/>` +
  `<ellipse cx="80" cy="76" rx="18" ry="11" fill="${paint("ra-ao")}"/><ellipse cx="130" cy="76" rx="18" ry="11" fill="${paint("ra-ao")}"/>` +
  // 体・おなか
  `<path d="${RABBIT_BODY}" fill="${paint("ra-fur")}"/>` +
  `<ellipse cx="105" cy="196" rx="30" ry="29" fill="${paint("ra-belly")}"/>` +
  // あごの下の影
  `<ellipse cx="107" cy="150" rx="36" ry="20" fill="${paint("ra-chin")}"/>` +
  // 腕（左の腕は、右下の体へ影を落とす）
  `<path d="${limbPath(73, 158, 12.5, 59.5, 181, 13.5)}" fill="${RABBIT_SHADOW}" opacity="0.38"/>` +
  `<path d="${RABBIT_ARM}" fill="${paint("ra-limb")}"/><path d="${mapPath(RABBIT_ARM, flipX(210))}" fill="${paint("ra-limb")}"/>` +
  `<ellipse cx="107" cy="150" rx="36" ry="20" fill="${paint("ra-chin")}" opacity="0.5"/>` +
  // 足（足のうらが手前を向く）。付け根に影。
  `<ellipse cx="74" cy="217" rx="22" ry="7.5" fill="${paint("ra-ao")}"/><ellipse cx="136" cy="217" rx="22" ry="7.5" fill="${paint("ra-ao")}"/>` +
  `<path d="${rabbitFoot(70)}" fill="${paint("ra-limb")}"/><path d="${rabbitFoot(140)}" fill="${paint("ra-limb")}"/>` +
  `<ellipse cx="70" cy="226.5" rx="13.5" ry="6.8" fill="${paint("ra-pad")}"/><ellipse cx="140" cy="226.5" rx="13.5" ry="6.8" fill="${paint("ra-pad")}"/>` +
  // 頭
  `<path d="${RABBIT_HEAD}" fill="${paint("ra-fur")}"/>` +
  blush(66.5, 128.5, 10, 6.5, { opacity: 0.55 }) +
  blush(143.5, 128.5, 10, 6.5, { opacity: 0.55 }) +
  eye(82, 108.5, 8.8) +
  eye(128, 108.5, 8.8) +
  // 鼻と口
  `<path d="M98.2 120 C 98.2 117, 101.8 115.8, 105 115.8 C 108.2 115.8, 111.8 117, 111.8 120 C 111.8 123.6, 107.6 126.6, 105 126.6 C 102.4 126.6, 98.2 123.6, 98.2 120 Z" fill="${TONE.pink.shade}"/>` +
  `<ellipse cx="102.8" cy="118.6" rx="2.6" ry="1.4" fill="${WHITE}" opacity="0.6"/>` +
  `<path d="M105 126.6 V131.5 M105 131.5 Q98 140 91 133.5 M105 131.5 Q112 140 119 133.5" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`;

// おほしさま: ぷくっとした金色の星に顔。viewBox 230x230（下の2つの先は下から約 20）。
// 角の丸みは、星の形を太い線でふちどって作る（線の丸い角が、そのまま星の丸い先になる）。
// 金色は base から shade・deep へ暗くするだけ（明るい黄へ寄せない。走査の枠の黄色と紛れるため）。
const GOLD = TONE.gold;
function starPolygon(cx, cy, outer, inner) {
  const points = [];
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = (-90 + index * 36) * (Math.PI / 180);
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`);
  }
  return `M${points.join(" L")} Z`;
}
const STAR_SHAPE = starPolygon(115, 122, 90, 46);
/** 星の形を、太い線で丸くふちどって塗る（width は線の太さ。32 で前の絵の外寸）。 */
const puffyStar = (fill, width) => `<path d="${STAR_SHAPE}" fill="${fill}" stroke="${fill}" stroke-width="${width}" stroke-linejoin="round"/>`;
const STAR_PRIZE =
  `<defs>` +
  // 左上を中心にした円のグラデーション1枚で、右下の先へ向かって暗くする（線と面に同じ塗りを使うので、
  // 半透明の影を重ねない。重ねると、線と面が重なる所だけ濃くなる）。
  radialGradient("sp-body", [92, 90, 138], [[0, GOLD.base], [0.56, GOLD.base], [0.86, GOLD.shade], [1, GOLD.deep]], { user: true }) +
  `</defs>` +
  puffyStar(TONE.brown.shade, 32) +
  puffyStar(paint("sp-body"), 26) +
  // 光（左上の腕に帯と点）
  `<path d="M74 88 Q83 69 104 62" fill="none" stroke="${CREAM.tint}" stroke-width="9" stroke-linecap="round" opacity="0.9"/>` +
  `<path d="M52.5 106.5 L 44 108" fill="none" stroke="${CREAM.tint}" stroke-width="8" stroke-linecap="round" opacity="0.75"/>` +
  blush(85, 135, 10.5, 6.8, { opacity: 0.7 }) +
  blush(145, 135, 10.5, 6.8, { opacity: 0.7 }) +
  eye(97, 116, 9) +
  eye(133, 116, 9) +
  `<path d="M104 130.5 Q115 142.5 126 130.5" fill="none" stroke="${INK_WARM}" stroke-width="4.6" stroke-linecap="round"/>`;

/** 景品の絵。viewBox は PNG（prize-*.png）と同じ縦横比・足元の余白にしてある。 */
export const CRANE_PRIZE_ART = {
  "prize-bear": { viewBox: "0 0 220 230", body: BEAR },
  "prize-rabbit": { viewBox: "0 0 210 250", body: RABBIT },
  "prize-star": { viewBox: "0 0 230 230", body: STAR_PRIZE },
};

/** 景品1つの <svg>（足元を下端にそろえてあるので、置き方は PNG と同じ）。 */
export function cranePrizeSvg(asset) {
  return artSvg(CRANE_PRIZE_ART[asset]);
}

// --- アーム --------------------------------------------------------------
// viewBox 240x280（PNG と同じ）。つかむ点＝下の端は、中央の指の先（y=264 + ふちの 3）。
// 開いた絵と閉じた絵で違うのは、左右の指の向きだけ。指の付け根の関節を軸に、
// 開いた形から回して閉じた形を作るので、下端は自然にそろう。
// 右の指は、左の指の形を左右に裏返したもの。裏返すのも回すのも、形の座標そのものを写す
// （transform でやると、金属の光の向きまで裏返る・回る）。

const METAL = TONE.snow;
const CLAW_RIM = TONE.slate.shade;
const CLAW_CENTRE = "M101 150 C99 190 103 230 107 250 Q120 278 133 250 C137 230 141 190 139 150 Z";
// 左の指（開いた形）。付け根の関節は (62,146)。
const CLAW_FINGER = "M50 133 C 23 146, 8.5 188, 19 237 C 20.5 244, 27.5 248, 31.5 242.5 C 35 207, 49 178, 79 163 C 79 150, 65 131, 50 133 Z";
const CLAW_FINGER_SHINE = "M41 152 C 26 172, 21.5 198, 23.5 224";

function clawFinger(place) {
  return (
    rimUnder(mapPath(CLAW_FINGER, place), CLAW_RIM) +
    `<path d="${mapPath(CLAW_FINGER, place)}" fill="${paint("cl-metal")}"/>` +
    `<path d="${mapPath(CLAW_FINGER_SHINE, place)}" fill="none" stroke="${WHITE}" stroke-width="4.4" stroke-linecap="round" opacity="0.85"/>` +
    rimOver(mapPath(CLAW_FINGER, place), CLAW_RIM)
  );
}

/** 関節の金色の丸（こげ茶のふち・右下の影・小さな光）。 */
function clawJoint(cx, cy, r) {
  return (
    `<circle cx="${cx}" cy="${cy}" r="${r + 2.5}" fill="${TONE.brown.shade}"/>` +
    `<circle cx="${cx}" cy="${cy}" r="${r - 0.5}" fill="${paint("cl-gold")}"/>` +
    `<path d="${crescent(cx, cy, r - 0.5, 2.6, 3.2)}" fill="${GOLD.shade}"/>` +
    `<circle cx="${n(cx - r * 0.3)}" cy="${n(cy - r * 0.32)}" r="${n(r * 0.24)}" fill="${CREAM.tint}" opacity="0.9"/>`
  );
}

function clawBody(closed) {
  // 閉じるときは、指を付け根の関節のまわりで内側へ回す。
  const close = closed ? turn(62, 146, -40) : (x, y) => [x, y];
  const mirror = flipX(240);
  return (
    `<defs>` +
    // 金属: 左が明るく、右へ青みの灰色に落ちる。
    linearGradient("cl-metal", [0, 0, 1, 0.2], [[0, WHITE], [0.42, METAL.shade], [1, TONE.slate.light]]) +
    radialGradient("cl-gold", [0.36, 0.32, 0.85], [[0, GOLD.base], [0.55, GOLD.base], [1, GOLD.shade]]) +
    linearGradient("cl-cap", [0, 0, 0.3, 1], [[0, TONE.red.base], [1, TONE.red.shade]]) +
    linearGradient("cl-shaft", [0, 0, 1, 0], [[0, TONE.red.light], [0.38, TONE.red.base], [1, TONE.red.shade]]) +
    radialGradient("cl-hub", [0.36, 0.3, 0.85], [[0, TONE.blue.light], [0.5, TONE.blue.base], [1, TONE.blue.shade]]) +
    radialGradient("cl-face", [0.42, 0.36, 0.8], [[0, WHITE], [1, TONE.sky.tint]]) +
    `</defs>` +
    // 上の腕（ハブから関節へ）。濃いふちの棒に、金属の棒を重ねる。
    `<path d="M92 126 L62 146 M148 126 L178 146" fill="none" stroke="${CLAW_RIM}" stroke-width="20" stroke-linecap="round"/>` +
    `<path d="M92 126 L62 146 M148 126 L178 146" fill="none" stroke="${METAL.shade}" stroke-width="14" stroke-linecap="round"/>` +
    `<path d="M90.5 123.5 L60.5 143.5 M146.5 123.5 L176.5 143.5" fill="none" stroke="${WHITE}" stroke-width="4" stroke-linecap="round" opacity="0.7"/>` +
    // 中央の指。太めの丸い先にしてあるのは、索（crane.js の .crane-cable）が
    // 下端でのぞかないようにするため。
    rimUnder(CLAW_CENTRE, CLAW_RIM) +
    `<path d="${CLAW_CENTRE}" fill="${paint("cl-metal")}"/>` +
    `<path d="M109.5 172 C 108 200, 110 226, 114 244" fill="none" stroke="${WHITE}" stroke-width="4.4" stroke-linecap="round" opacity="0.85"/>` +
    rimOver(CLAW_CENTRE, CLAW_RIM) +
    // 左右の指
    clawFinger(close) +
    clawFinger((x, y) => mirror(...close(x, y))) +
    clawJoint(62, 146, 12) +
    clawJoint(178, 146, 12) +
    // 軸（赤）。上のふたと、円い棒。
    `<rect x="98" y="12" width="44" height="26" rx="9" fill="${TONE.red.deep}" stroke="${TONE.red.deep}" stroke-width="6"/>` +
    `<rect x="107" y="34" width="26" height="56" rx="5" fill="${TONE.red.deep}" stroke="${TONE.red.deep}" stroke-width="6"/>` +
    `<rect x="107" y="34" width="26" height="56" rx="5" fill="${paint("cl-shaft")}"/>` +
    `<rect x="107" y="38" width="26" height="7" fill="${TONE.red.deep}" opacity="0.4"/>` +
    `<path d="M114.5 50 V82" fill="none" stroke="${WHITE}" stroke-width="4.4" stroke-linecap="round" opacity="0.6"/>` +
    `<rect x="98" y="12" width="44" height="26" rx="9" fill="${paint("cl-cap")}"/>` +
    `<path d="M106 19.5 H127" fill="none" stroke="${WHITE}" stroke-width="4.4" stroke-linecap="round" opacity="0.55"/>` +
    // ハブ（青）に顔。つかんでも、はずしても、かわらない表情にする。
    `<circle cx="120" cy="116" r="39" fill="${TONE.navy.base}"/>` +
    `<circle cx="120" cy="116" r="35.5" fill="${paint("cl-hub")}"/>` +
    `<path d="M96 100 Q101 90 112 87" fill="none" stroke="${WHITE}" stroke-width="5" stroke-linecap="round" opacity="0.65"/>` +
    // 顔の面は、ハブに少し沈んで見えるよう、まわりに濃い青の縁と、左上の内側に影を置く。
    `<circle cx="120" cy="118" r="26.5" fill="${TONE.blue.deep}" opacity="0.55"/>` +
    `<circle cx="120" cy="118" r="24.5" fill="${paint("cl-face")}"/>` +
    `<path d="${crescent(120, 118, 24.5, -3, -3.6)}" fill="${TONE.sky.base}" opacity="0.3"/>` +
    eye(110, 114.5, 5.2) +
    eye(130, 114.5, 5.2) +
    `<path d="M112 124.5 Q120 132.5 128 124.5" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/>` +
    clawJoint(120, 156, 11)
  );
}

/** アーム（開いた絵と閉じた絵を重ねて持つ。切り替えは CSS の .is-closed）。 */
export function clawHtml() {
  return (
    artSvg({ viewBox: "0 0 240 280", body: clawBody(false) }, { className: "claw-open" }) +
    artSvg({ viewBox: "0 0 240 280", body: clawBody(true) }, { className: "claw-closed" })
  );
}

// --- 箱の中の部屋（ガラスの中） -----------------------------------------
// 床の台形と同じ投影（craneGeometry.js）で、天井・奥の壁・左右の壁・手前の縁を描く。
// 面は clip-path の多角形（％はステージに対する比で、床と同じ）。
// 無地の面の明暗だけで奥行きを示し、目で追うアームと景品を際立たせる。

/** 箱の内側の面の座標（ステージに対する％）。 */
function roomShape() {
  const far = project(50, 0); // 床の奥端
  const ceilingFar = 14; // 奥の壁の上端（レールより奥）
  const left = project(0, 0).left; // 奥端の左
  const right = project(100, 0).left; // 奥端の右
  const nearLeft = project(0, 100);
  const nearRight = project(100, 100);
  // 壁と床の境目の線を、ステージの左右の端まで延ばした高さ。
  const slope = (nearLeft.top - far.top) / (nearLeft.left - left);
  const edgeY = far.top + slope * (0 - left);
  return { farTop: far.top, ceilingFar, left, right, nearLeft, nearRight, edgeY };
}

const polygon = (points) => `polygon(${points.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(",")})`;

/**
 * 箱の中の部屋。.crane-stage の最初の子として入れる（床の台形より奥）。
 * 結果の色（.is-grip などの薄い膜）は、面の上に .crane-tint が重なって出す。
 */
export function craneRoomHtml() {
  const s = roomShape();
  const ceiling = polygon([[0, 0], [100, 0], [s.right, s.ceilingFar], [s.left, s.ceilingFar]]);
  const back = polygon([[s.left, s.ceilingFar], [s.right, s.ceilingFar], [s.right, s.farTop], [s.left, s.farTop]]);
  const leftWall = polygon([[0, 0], [s.left, s.ceilingFar], [s.left, s.farTop], [0, s.edgeY]]);
  const rightWall = polygon([[100, 0], [s.right, s.ceilingFar], [s.right, s.farTop], [100, s.edgeY]]);
  const front = polygon([
    [s.nearLeft.left, s.nearLeft.top],
    [s.nearRight.left, s.nearRight.top],
    [100, s.edgeY],
    [100, 100],
    [0, 100],
    [0, s.edgeY],
  ]);
  return `
    <div class="crane-room" aria-hidden="true">
      <div class="cr-face cr-ceiling" style="clip-path:${ceiling}"></div>
      <div class="cr-face cr-back" style="clip-path:${back}"></div>
      <div class="cr-face cr-wall cr-wall-left" style="clip-path:${leftWall}"></div>
      <div class="cr-face cr-wall cr-wall-right" style="clip-path:${rightWall}"></div>
      <div class="cr-face cr-front" style="clip-path:${front}"></div>
    </div>`;
}

/**
 * 床のマット。近い色の淡い市松（8列×6段）を、床と同じ投影で描く。
 * 頂点は project() から出すので、床の台形とずれない。角の形だけの図なので、
 * preserveAspectRatio="none"（ステージの縦横比に合わせて伸びる）でよい。
 * 色は、青みの淡い灰色に淡い緑をうすく重ねた地と、その上の白い市松（前のマットと同じ明るさ・色み）。
 * 外周は、黒い線ではなく青みの灰色の線（壁と床の境目が分かる濃さ）。
 */
export function craneMatHtml() {
  const cols = 8;
  const rows = 6;
  const at = (x, y) => {
    const p = project(x, y);
    return `${p.left.toFixed(2)} ${p.top.toFixed(2)}`;
  };
  let light = "";
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      if ((row + col) % 2 !== 0) continue;
      const x0 = (col / cols) * 100;
      const x1 = ((col + 1) / cols) * 100;
      const y0 = (row / rows) * 100;
      const y1 = ((row + 1) / rows) * 100;
      light += `M${at(x0, y0)} L${at(x1, y0)} L${at(x1, y1)} L${at(x0, y1)} Z `;
    }
  }
  const outline = `M${at(0, 0)} L${at(100, 0)} L${at(100, 100)} L${at(0, 100)} Z`;
  return `<svg class="crane-mat" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="${outline}" fill="${TONE.navy.shade}"/><path d="${light}" fill="${TONE.navy.base}" opacity="0.68"/><path d="${outline}" fill="none" stroke="${TONE.sky.light}" stroke-width="3" stroke-linejoin="round" stroke-opacity="0.55" vector-effect="non-scaling-stroke"/></svg>`;
}

// --- 台の外の落ち着いた地 -----------------------------------------------

/**
 * 台より奥に、無地の壁と床の境目だけを置く。背景の模様や動きが、
 * アームと走査の線を追う邪魔にならないようにする。
 */
export function craneWorldHtml() {
  return `<div class="crane-world" aria-hidden="true"></div>`;
}
