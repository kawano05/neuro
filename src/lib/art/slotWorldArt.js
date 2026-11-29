// =====================================================================
// art/slotWorldArt.js — リール（れんしゅうの回）の絵がらと、うしろの遊園地
//
// 絵がら6つ（まる・しかく・ほし・さかな・とり・はな）と、遊園地（雲・丘・観覧車・テント・植え込み）。
// そくていの回の絵がら（games/slotArt.js）とは分けてある。こちらを直しても、そくていの見え方は変わらない。
//
// 絵がらの描き方（色は art/palette.js）:
//   - 絵がらはリールの上を流れ続け、リール1本につき5コマが DOM に並ぶ。なので、グラデーションも
//     <defs> も使わず、面の重ね（明るい面・地の面・影の面・光の形）だけで描く。光は左上から。
//   - 真っ黒の輪郭線は使わず、同じ色相の濃いふちを付ける。前の絵は fill の外へ太さ 5 の黒い線が
//     2.5 はみ出していたので、ふちの外寸は同じにしてある（見かけの大きさを変えない）。ふちは内側へも
//     少し重ねる（色のある絵がらは合わせて 3、白い とり は 3.75）。
//   - 白い窓の上を流れても形が追えるかどうかは、ふちの濃さと太さで決まる。ふちを明るくしたり
//     細くしたりするときは、流れているときの見え方を、前の絵と比べること。
//   - 絵がらごとの色・明るさ・形の種類（丸・四角・星・魚・鳥・花）は、前の絵と同じ。
// 遊園地は、主役の絵がらより前に出ないよう、彩度を落とした色のまま、動かさない。
// 黄色（#FFC83D）は走査の枠の色なので、ここでは使わない。
// =====================================================================

import { CREAM, INK, TONE, WHITE } from "./palette.js";
import { blush, eye } from "./artKit.js";

/**
 * 見え方の版。session.config.artVersion に残し、CSV の最後の列に出す。
 *
 * 絵が変わった前後の回を解析で分けられるよう、判定の版とは別に残す。
 * この列を持たない古い記録は空欄。
 *   1 … Font Awesome と CSS の輪郭の絵。そくていの回は今もこの見え方
 *   2 … れんしゅうの回だけ SVG の絵と遊園地にした（2026-09-30）。
 *       並び・周期・判定は 1 と同じ。1コマの高さは画面に合わせて変わり、記録の reelCellPx に残る。
 *   3 … とりを青から白（はと）にした（2026-10-21）。施設の試用で「魚と鳥がどちらも青で
 *       混同しそう」「見えにくい・苦手な色の子がいる」と言われた。色の名前ではなく明るさで
 *       分かれるように、さかな（水色）に対して、とりは白い体にした。ほかは 2 と同じ。
 *   4 … 絵がら6つと遊園地を、黒い輪郭線を使わない描き方へ描き直した（2026-11-28。art/artKit.js）。
 *       絵がらの種類・主な色・明るさの順（とりがいちばん明るい）・見かけの大きさは 3 と同じ（形は
 *       描き直した）。縁は、絵がらごとの同じ色相の濃い色（とりは濃い灰青）。並び・周期・判定は 1 と同じ。
 *   記録するのは見せた絵の版: そくていの回は、いつでも 1（src/lib/artVersion.js）。
 */
export const SLOT_ART_VERSION = 4;

const n = (value) => Number(value.toFixed(2));

/** ふちの下地: 形を、ふちの色で塗って太らせる（外へ 2.5。前の黒い輪郭と同じ外寸）。 */
function rimUnder(d, color) {
  return `<path d="${d}" fill="${color}" stroke="${color}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
}

/** ふちの上がけ: 面を重ねたあと、同じ形の細い線を上から引く（内側へ inner だけ ふちが太る。面の継ぎ目も隠れる）。 */
function rimOver(d, color, inner = 0.5) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${inner * 2}" stroke-linejoin="round"/>`;
}

/** 角を丸めた多角形（頂点ごとに丸みの割合を渡す）。 */
function roundedPolygon(points, rounding) {
  const count = points.length;
  let d = "";
  for (let index = 0; index < count; index += 1) {
    const [px, py] = points[(index + count - 1) % count];
    const [x, y] = points[index];
    const [nx, ny] = points[(index + 1) % count];
    const t = rounding[index % rounding.length];
    d += `${index === 0 ? "M" : "L"}${n(x + (px - x) * t)} ${n(y + (py - y) * t)} Q${n(x)} ${n(y)} ${n(x + (nx - x) * t)} ${n(y + (ny - y) * t)} `;
  }
  return `${d}Z`;
}

/** 5つの角の星の頂点（外・内の順に10点。上の角から時計回り）。 */
function starPoints(cx, cy, outer, inner) {
  const points = [];
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = (-90 + index * 36) * (Math.PI / 180);
    points.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
  }
  return points;
}

/**
 * 厚みのある板の「表の面」: 多角形の辺を、影の側を向いた辺ほど内側へ寄せる。
 * 光の側の辺は動かないので、表の面は左上の縁にぴったり付き、右と下の縁にだけ厚みが見える。
 * @param {number[][]} points 時計回り（画面の上で）の頂点
 * @param {number[]} shade 影の側の向き（単位ベクトル）
 * @param {number} width いちばん厚い所の幅
 */
function liftedFace(points, shade, width) {
  const count = points.length;
  const lines = points.map(([x, y], index) => {
    const [qx, qy] = points[(index + 1) % count];
    const dx = qx - x;
    const dy = qy - y;
    const length = Math.hypot(dx, dy);
    const nx = dy / length; // 外向きの法線（時計回りの多角形）
    const ny = -dx / length;
    const inset = width * Math.max(0, nx * shade[0] + ny * shade[1]);
    return { x: x - nx * inset, y: y - ny * inset, dx, dy };
  });
  return lines.map((line, index) => {
    const prev = lines[(index + count - 1) % count];
    const cross = prev.dx * line.dy - prev.dy * line.dx;
    const t = ((line.x - prev.x) * line.dy - (line.y - prev.y) * line.dx) / cross;
    return [prev.x + prev.dx * t, prev.y + prev.dy * t];
  });
}

/** 円の、右下の三日月（円から、左上へ (dx, dy) ずらした同じ円を引いた形）。丸い物の影の面に使う。 */
function crescent(cx, cy, r, dx, dy) {
  const d = Math.hypot(dx, dy);
  const half = Math.sqrt(r * r - (d / 2) * (d / 2));
  const mx = cx - dx / 2;
  const my = cy - dy / 2;
  const ux = -dy / d; // 2つの円の交点は、中点から、ずらした向きに直角な向きへ half
  const uy = dx / d;
  return `M${n(mx - ux * half)} ${n(my - uy * half)} A${r} ${r} 0 1 1 ${n(mx + ux * half)} ${n(my + uy * half)} A${r} ${r} 0 0 0 ${n(mx - ux * half)} ${n(my - uy * half)} Z`;
}

const SHADE_SIDE = [0.62, 0.78]; // 光は左上から。影の側は右下
const RED = TONE.red;
const GREEN = TONE.green;
const GOLD = TONE.gold;
const SKY = TONE.sky;
const SNOW = TONE.snow;
const SLATE = TONE.slate;
const MAGENTA = TONE.magenta;

// --- まる（赤い玉） ---------------------------------------------------------
const BALL = "M95 50 A45 45 0 1 1 5 50 A45 45 0 1 1 95 50 Z";
const CIRCLE =
  rimUnder(BALL, RED.deep) +
  `<circle cx="50" cy="50" r="45" fill="${RED.base}"/>` +
  `<path d="${crescent(50, 50, 45, 9, 11)}" fill="${RED.shade}"/>` +
  `<path d="${crescent(50, 50, 45, 3.6, 4.4)}" fill="${RED.deep}" opacity="0.55"/>` +
  `<circle cx="39.5" cy="38.5" r="22" fill="${RED.light}" opacity="0.42"/>` +
  `<ellipse cx="32.5" cy="29.5" rx="8.4" ry="13" transform="rotate(38 32.5 29.5)" fill="${WHITE}" opacity="0.95"/>` +
  `<circle cx="20.5" cy="46.5" r="3" fill="${WHITE}" opacity="0.75"/>` +
  rimOver(BALL, RED.deep);

// --- しかく（緑の積み木） ---------------------------------------------------
// 角を丸めた板。上と左の縁は明るい面、下と右の縁は影の面、まん中に表の面。
const BLOCK = "M13 5 H87 A8 8 0 0 1 95 13 V87 A8 8 0 0 1 87 95 H13 A8 8 0 0 1 5 87 V13 A8 8 0 0 1 13 5 Z";
// 明るい縁: 右上の角のまん中から、上の辺・左の辺をたどって、左下の角のまん中まで。
const BLOCK_LIGHT = "M92.66 7.34 A8 8 0 0 0 87 5 H13 A8 8 0 0 0 5 13 V87 A8 8 0 0 0 7.34 92.66 Z";
const SQUARE =
  rimUnder(BLOCK, GREEN.deep) +
  `<path d="${BLOCK}" fill="${GREEN.shade}"/>` +
  `<path d="${BLOCK_LIGHT}" fill="${GREEN.light}"/>` +
  `<rect x="13.5" y="13.5" width="70.5" height="69" rx="5.5" fill="${GREEN.base}"/>` +
  `<path d="M22 52 V26.5 Q22 22 26.5 22 H54" fill="none" stroke="${GREEN.tint}" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round" opacity="0.92"/>` +
  rimOver(BLOCK, GREEN.deep);

// --- ほし（金色の星） -------------------------------------------------------
// 厚みのある板の星。右と下の縁に、厚みを2段（暗い金 → 影の金）で見せる。
// 金色は base から shade・deep へ暗くするだけ（明るい黄へ寄せない。走査の枠の黄色と紛れるため）。
// ふちは、金より濃いこげ茶（金の deep では、白い窓の上を流れるときに縁が弱い）。
const STAR_POINTS = starPoints(50, 52.4, 51.6, 25.2);
const STAR_ROUND = [0.3, 0.2];
const STAR_D = roundedPolygon(STAR_POINTS, STAR_ROUND);
const STAR_STEP = roundedPolygon(liftedFace(STAR_POINTS, SHADE_SIDE, 2.6), STAR_ROUND);
const STAR_FACE = roundedPolygon(liftedFace(STAR_POINTS, SHADE_SIDE, 7.2), STAR_ROUND);
const STAR_RIM = TONE.brown.deep;
const STAR =
  rimUnder(STAR_D, STAR_RIM) +
  `<path d="${STAR_D}" fill="${GOLD.deep}"/>` +
  `<path d="${STAR_STEP}" fill="${GOLD.shade}"/>` +
  `<path d="${STAR_FACE}" fill="${GOLD.base}"/>` +
  `<path d="M45.2 20.5 C 43.8 27.5, 41 33, 36.8 36.8" fill="none" stroke="${CREAM.tint}" stroke-width="5" stroke-linecap="round" opacity="0.92"/>` +
  `<path d="M26.6 40.4 L 20.8 41.3" fill="none" stroke="${CREAM.tint}" stroke-width="4.4" stroke-linecap="round" opacity="0.8"/>` +
  rimOver(STAR_D, STAR_RIM);

// --- さかな（水色） ---------------------------------------------------------
// 水色の体に、淡いおなかと、尾の側の影。ひれは一段濃い青。ふちは深い紺（水色の deep では縁が弱い）。
const FISH_BODY = "M5 50 C 10 33, 28 22.5, 50 24.5 C 64 25.5, 74 35, 78 50 C 74 66, 62 77, 46 77 C 26 77.5, 11 67, 5 50 Z";
const FISH_TAIL = "M66 50 C 76 40, 86 26, 94 14 C 95.5 26, 93 39, 88.5 49 C 93 59, 95.5 71, 95 83 C 86 76, 76 62, 66 50 Z";
const FISH_FIN_TOP = "M33 30 C 39 14.5, 51 9.5, 62 14.5 C 60 21, 60.5 28, 63 35 Z";
const FISH_FIN_SIDE = "M46 48.5 C 56 46.5, 64 50.5, 61 60.5 C 54 62.5, 48 57.5, 46 48.5 Z";
const FISH_RIM = TONE.navy.base;
const FISH =
  rimUnder(FISH_TAIL, FISH_RIM) +
  rimUnder(FISH_FIN_TOP, FISH_RIM) +
  rimUnder(FISH_BODY, FISH_RIM) +
  // 尾びれ（上の葉は明るく、下の葉は影）
  `<path d="${FISH_TAIL}" fill="${SKY.shade}"/>` +
  `<path d="M66 50 L 88.5 49 C 93 59, 95.5 71, 95 83 C 86 76, 76 62, 66 50 Z" fill="${SKY.deep}"/>` +
  `<path d="M76 43 L 89.5 24.5" fill="none" stroke="${SKY.deep}" stroke-width="2.4" stroke-linecap="round"/>` +
  `<path d="M77 57 L 90.5 73" fill="none" stroke="${FISH_RIM}" stroke-width="2.4" stroke-linecap="round" opacity="0.6"/>` +
  rimOver(FISH_TAIL, FISH_RIM) +
  // 背びれ
  `<path d="${FISH_FIN_TOP}" fill="${SKY.deep}"/>` +
  `<path d="M44.5 17.5 L 47.5 27 M53.5 14.5 L 55 27" fill="none" stroke="${FISH_RIM}" stroke-width="2.2" stroke-linecap="round" opacity="0.6"/>` +
  rimOver(FISH_FIN_TOP, FISH_RIM) +
  // 体（地 → おなかの淡い面 → 尾の側の影 → 背中の光）。面の外側の縁は、体の輪郭の曲線をそのまま使う。
  `<path d="${FISH_BODY}" fill="${SKY.base}"/>` +
  `<path d="M5 50 C 11 67, 26 77.5, 46 77 C 62 77, 74 66, 78 50 C 70 64.5, 58 71.5, 45 71.5 C 29 71.5, 14 63.5, 5 50 Z" fill="${SKY.tint}"/>` +
  `<path d="M78 50 C 74 35, 64 25.5, 50 24.5 C 59 30, 64.5 39, 66 50 C 64.5 61, 59 70.5, 46 77 C 62 77, 74 66, 78 50 Z" fill="${SKY.shade}"/>` +
  `<path d="M18.5 36 C 25 31.5, 33 29.5, 41 29.5" fill="none" stroke="${WHITE}" stroke-width="3.6" stroke-linecap="round" opacity="0.8"/>` +
  // えら・胸びれ（体に落ちる影 → ひれ）
  `<path d="M36.5 37 C 40.5 44.5, 40.5 55, 35.5 63" fill="none" stroke="${SKY.deep}" stroke-width="2.6" stroke-linecap="round"/>` +
  `<path d="${FISH_FIN_SIDE}" fill="${SKY.deep}" opacity="0.4" transform="translate(1.2 2.4)"/>` +
  `<path d="${FISH_FIN_SIDE}" fill="${SKY.deep}"/>` +
  rimOver(FISH_BODY, FISH_RIM) +
  // 顔
  `<path d="M11.5 56.5 Q17 61.5 23 57.5" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>` +
  eye(24.5, 42.5, 6.3);

// --- とり（白いはと） -------------------------------------------------------
// 白い体。さかな（水色）とは、色ではなく明るさで分かれる。白い窓の上で形を伝えるのは ふち なので、
// ほかの絵がらより太い、青みの濃い灰色のふちにする。つばさと尾は、体より暗い青みの灰色。
const BIRD_BODY =
  "M16.5 50 C 14.5 28, 27 8.5, 46 8.5 C 60 8.5, 71 17.5, 73.5 30.5 C 74.2 34.5, 76 37.5, 78.5 41.5 C 85 52.5, 86 69, 76.5 79.5 C 67 88.5, 44 90, 32 84 C 20 78, 17 64, 16.5 50 Z";
const BIRD_TAIL_BACK = "M64 60 C 74 53, 86 49, 95 48.5 C 96 55, 95 62, 92 68 C 84 71, 74 71, 66 69 Z";
const BIRD_TAIL_FRONT = "M64 68 C 74 63, 84 60.5, 92.5 61 C 93 68, 91 74.5, 87.5 79.5 C 80 82, 72 81.5, 65 79.5 Z";
const BIRD_WING = "M46.5 47 C 55 38.5, 70 40.5, 76.5 52 C 79.5 58, 79 64.5, 75.5 69.5 C 66 73.5, 54.5 70, 49 61 C 46 56.5, 45.2 51.5, 46.5 47 Z";
const BIRD_BEAK = "M19.5 42.5 L 4.5 50.5 L 19.5 57 Z";
const BIRD_RIM = SLATE.deep;
const BIRD_RIM_INNER = 1.25;
const BIRD =
  // あし
  `<path d="M40 82 L36.5 94.5 M56 83 L59.5 94.5" fill="none" stroke="${TONE.orange.shade}" stroke-width="5" stroke-linecap="round"/>` +
  rimUnder(BIRD_TAIL_BACK, BIRD_RIM) +
  rimUnder(BIRD_TAIL_FRONT, BIRD_RIM) +
  rimUnder(BIRD_BODY, BIRD_RIM) +
  // 尾（うしろの羽 → 手前の羽 → 手前の羽の上の縁の光）
  `<path d="${BIRD_TAIL_BACK}" fill="${SLATE.base}"/>` +
  `<path d="${BIRD_TAIL_FRONT}" fill="${SLATE.light}"/>` +
  `<path d="M64 68 C 74 63, 84 60.5, 92.5 61 C 93 68, 91 74.5, 87.5 79.5 C 88.5 73, 86 68.5, 80 67.5 C 74 66.5, 68 67, 64 68 Z" fill="${WHITE}" opacity="0.35"/>` +
  rimOver(BIRD_TAIL_FRONT, BIRD_RIM, BIRD_RIM_INNER) +
  // 体（白 → 右下の影の面を2段）。影の面の外側の縁は、体の輪郭の曲線をそのまま使う
  // （途中で切る所は、その曲線を半分に割った点）。
  `<path d="${BIRD_BODY}" fill="${WHITE}"/>` +
  `<path d="M78.5 41.5 C 85 52.5, 86 69, 76.5 79.5 C 67 88.5, 44 90, 32 84 C 26 81, 22.25 76, 19.94 70 C 28 77.5, 42 81, 55 78.5 C 69 76, 78 62, 78.5 41.5 Z" fill="${SNOW.shade}"/>` +
  `<path d="M83.5 60.69 C 83.38 67.5, 81.25 74.25, 76.5 79.5 C 67 88.5, 44 90, 32 84 C 44 86.5, 60 85.5, 69 79 C 76 73.5, 81 67, 83.5 60.69 Z" fill="${SNOW.deep}" opacity="0.7"/>` +
  // つばさ（体に落ちる影 → つばさ → 下の影の面 → 羽の線 → 上の縁の光）
  `<path d="${BIRD_WING}" fill="${SLATE.light}" opacity="0.45" transform="translate(1.6 3)"/>` +
  `<path d="${BIRD_WING}" fill="${SLATE.light}"/>` +
  `<path d="M76.5 52 C 79.5 58, 79 64.5, 75.5 69.5 C 66 73.5, 54.5 70, 49 61 C 55 65.5, 63.5 66.5, 69.5 63 C 73.5 60.5, 75.8 56.5, 76.5 52 Z" fill="${SLATE.base}"/>` +
  `<path d="M54.5 58 C 60.5 61.5, 67 60.5, 72 56" fill="none" stroke="${SLATE.shade}" stroke-width="2" stroke-linecap="round" opacity="0.8"/>` +
  `<path d="M50 48.5 C 56.5 43.5, 65.5 44, 71 49.5" fill="none" stroke="${WHITE}" stroke-width="2.4" stroke-linecap="round" opacity="0.9"/>` +
  rimOver(BIRD_BODY, BIRD_RIM, BIRD_RIM_INNER) +
  // くちばし（上は明るい橙、下は影）
  `<path d="${BIRD_BEAK}" fill="${TONE.orange.base}" stroke="${TONE.orange.base}" stroke-width="2.4" stroke-linejoin="round"/>` +
  `<path d="M19.5 50.2 L 4.5 50.5 L 19.5 57 Z" fill="${TONE.orange.shade}" stroke="${TONE.orange.shade}" stroke-width="2.4" stroke-linejoin="round"/>` +
  // 顔
  blush(27.5, 46.5, 5.4, 3.6) +
  eye(33.5, 34.5, 6.6);

// --- はな（桃色の花） -------------------------------------------------------
// 丸い花びら5枚と、まん中の金色の顔。ふちは深い紫（桃の deep より一段濃い）。
const FLOWER_AT = [50, 51];
const PETAL_R = 19.5;
const PETALS = Array.from({ length: 5 }, (_, index) => {
  const angle = (-90 + index * 72) * (Math.PI / 180);
  return [n(FLOWER_AT[0] + 26 * Math.cos(angle)), n(FLOWER_AT[1] + 26 * Math.sin(angle))];
});
const FLOWER_RIM = TONE.purple.deep;
const FLOWER =
  // ふち（花びらごとに、外へ 2.5・内へ 0.5）
  PETALS.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${PETAL_R + 2.5}" fill="${FLOWER_RIM}"/>`).join("") +
  // 花びら（地 → 右下の影 → 左上の明るい面）
  PETALS.map(
    ([x, y]) =>
      `<circle cx="${x}" cy="${y}" r="${PETAL_R - 0.5}" fill="${MAGENTA.base}"/>` +
      `<path d="${crescent(x, y, PETAL_R - 0.5, 6, 7.6)}" fill="${MAGENTA.shade}"/>` +
      `<circle cx="${n(x - 3.6)}" cy="${n(y - 4.2)}" r="8.5" fill="${MAGENTA.light}" opacity="0.45"/>`
  ).join("") +
  // 光（上と左の花びらに小さな弧）
  `<path d="M40.5 13.5 Q44 9.5 49.5 9.6" fill="none" stroke="${WHITE}" stroke-width="3.6" stroke-linecap="round" opacity="0.85"/>` +
  `<path d="M13 37 Q14.5 31.5 19.5 29.5" fill="none" stroke="${WHITE}" stroke-width="3.6" stroke-linecap="round" opacity="0.85"/>` +
  // まん中（花びらに落ちる影 → こげ茶の縁 → 金色の丸 → 右下の影 → 光）
  `<circle cx="${FLOWER_AT[0] + 1.2}" cy="${FLOWER_AT[1] + 1.6}" r="21" fill="${MAGENTA.deep}" opacity="0.7"/>` +
  `<circle cx="${FLOWER_AT[0]}" cy="${FLOWER_AT[1]}" r="18.6" fill="${TONE.brown.shade}"/>` +
  `<circle cx="${FLOWER_AT[0]}" cy="${FLOWER_AT[1]}" r="16.8" fill="${GOLD.base}"/>` +
  `<path d="${crescent(FLOWER_AT[0], FLOWER_AT[1], 16.8, 3.6, 4.6)}" fill="${GOLD.shade}"/>` +
  `<path d="M38.5 44 Q41 38.5 46.5 37" fill="none" stroke="${CREAM.tint}" stroke-width="2.6" stroke-linecap="round" opacity="0.9"/>` +
  // 顔
  `<circle cx="44.2" cy="49.5" r="3.1" fill="${INK}"/><circle cx="56.8" cy="49.5" r="3.1" fill="${INK}"/>` +
  `<circle cx="43.2" cy="48.4" r="1.1" fill="${WHITE}"/><circle cx="55.8" cy="48.4" r="1.1" fill="${WHITE}"/>` +
  `<path d="M44.3 56.6 Q50.5 62.4 56.7 56.6" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`;

// 測定の刺激と分けておくことで、遊びの絵を直してもそくていの見え方を保つ。
const SYMBOL_BODIES = Object.freeze({ circle: CIRCLE, square: SQUARE, star: STAR, fish: FISH, bird: BIRD, flower: FLOWER });

/** 絵がら1つの <svg>（おおさわぎのびん・パレードの飾り。art/partyThemeArt.js）。 */
export function slotSymbolSvg(symbolId) {
  const id = Object.hasOwn(SYMBOL_BODIES, symbolId) ? symbolId : "circle";
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${SYMBOL_BODIES[id]}</svg>`;
}

/** 目標の名前は既存の札で伝え、SVG自体は読み上げと走査に加えない。 */
export function slotPracticeSymbolHtml(symbolId, { label = "", decorative = true } = {}) {
  const id = Object.hasOwn(SYMBOL_BODIES, symbolId) ? symbolId : "circle";
  const accessibility = decorative
    ? 'aria-hidden="true"'
    : `role="img" aria-label="${String(label).replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"`;
  return `<span class="slot-symbol is-${id} slot-world-symbol" data-symbol="${id}" ${accessibility}><svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">${SYMBOL_BODIES[id]}</svg></span>`;
}

// --- 遊園地（うしろの景色） -------------------------------------------------
// 彩度を落とした色の面だけ。主役の絵がらより前に出ないよう、影と光はごく淡く足す。
const MINT = TONE.mint;
const SAGE = TONE.sage;
const MEADOW = TONE.turf.tint;

// 雲: 白い面と、下の縁の淡い影。
const cloud =
  `<path d="M8 48 Q0 22 25 23 Q26 0 51 5 Q73 0 81 24 Q105 19 109 43 Q116 58 94 59 H23 Q7 60 8 48Z" fill="${WHITE}"/>` +
  `<path d="M8 48 Q7 60 23 59 H94 Q116 58 109 43 Q107.5 52.5 92 53.5 H27 Q13 54 8 48Z" fill="${SNOW.shade}" opacity="0.5"/>`;

/** 見て止める課題の追視対象を増やさないため、背景は一度作って静止させる。 */
export function slotWorldHtml() {
  const cabins = Array.from({ length: 8 }, (_, index) => {
    const angle = index * Math.PI / 4;
    const x = 150 + Math.cos(angle) * 103;
    const y = 140 + Math.sin(angle) * 103;
    return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})"><rect x="-13" y="-9" width="26" height="24" rx="8" fill="${SAGE.base}" stroke="${SAGE.deep}" stroke-width="3"/><path d="M-8 -2 H8" stroke="${WHITE}" stroke-width="5" stroke-linecap="round"/></g>`;
  }).join("");
  // 丘の左の斜面（光の側）に、淡い光の面を置く。上の縁は、丘の稜線の曲線を半分に割ったもの（谷から頂まで）。
  // 下の縁は、頂から谷へ戻る曲線。両端で厚みが無くなる葉の形なので、面の切れ目が立たない。
  const slope = (d, opacity) => `<path d="${d}" fill="${WHITE}" opacity="${opacity}"/>`;
  return `<div class="slot-world" aria-hidden="true">
    <svg class="slot-world-cloud slot-world-cloud-one" viewBox="0 0 120 65" aria-hidden="true">${cloud}</svg>
    <svg class="slot-world-cloud slot-world-cloud-two" viewBox="0 0 120 65" aria-hidden="true">${cloud}</svg>
    <svg class="slot-world-cloud slot-world-cloud-three" viewBox="0 0 120 65" aria-hidden="true">${cloud}</svg>
    <svg class="slot-world-landscape" viewBox="0 0 1200 800" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 539 Q156 365 330 515 Q540 351 764 514 Q982 373 1200 480 V800 H0Z" fill="${MINT.light}"/>
      ${slope("M0 539 Q78 452 160.5 445.5 Q120 520 0 539Z", 0.2)}
      ${slope("M330 515 Q435 433 543.5 432.75 Q500 505 330 515Z", 0.2)}
      ${slope("M764 514 Q873 443.5 982 435 Q940 505 764 514Z", 0.2)}
      <path d="M0 623 Q198 481 421 586 Q644 461 824 578 Q1050 458 1200 600 V800 H0Z" fill="${MINT.base}"/>
      ${slope("M0 623 Q99 552 204.25 542.75 Q160 612 0 623Z", 0.15)}
      ${slope("M421 586 Q532.5 523.5 633.25 521.5 Q590 588 421 586Z", 0.15)}
      ${slope("M824 578 Q937 518 1031 523.5 Q985 585 824 578Z", 0.15)}
      <path d="M0 717 Q282 650 600 703 Q947 652 1200 701 V800 H0Z" fill="${MEADOW}"/>
      <path d="M0 776 Q324 723 632 756 Q941 727 1200 758 V800 H0Z" fill="${TONE.sand.light}"/>
    </svg>
    <svg class="slot-world-wheel" viewBox="0 0 300 310" aria-hidden="true">
      <path d="M150 140 L99 295 H201Z" fill="${MEADOW}" stroke="${SAGE.shade}" stroke-width="7" stroke-linejoin="round"/>
      <path d="M150 140 L201 295 H150Z" fill="${SAGE.base}" opacity="0.4"/>
      <g>
        <circle cx="150" cy="140" r="103" fill="none" stroke="${SAGE.shade}" stroke-width="6"/>
        <circle cx="150" cy="140" r="80" fill="none" stroke="${WHITE}" stroke-width="3"/>
        <path d="M47 140 H253 M150 37 V243 M77 67 L223 213 M77 213 L223 67" stroke="${SAGE.shade}" stroke-width="4"/>
        ${cabins}
      </g><circle cx="150" cy="140" r="13" fill="${SAGE.deep}" stroke="${WHITE}" stroke-width="4"/>
    </svg>
    <svg class="slot-world-tent" viewBox="0 0 240 190" aria-hidden="true">
      <path d="M120 8 V37 M120 9 L156 19 L120 29" fill="${SAGE.shade}" stroke="${SAGE.deep}" stroke-width="3"/>
      <path d="M27 83 H213 L198 179 H42Z" fill="${CREAM.light}"/>
      <path d="M139 83 H213 L198 179 H139Z" fill="${CREAM.shade}" opacity="0.4"/>
      <path d="M27.8 88 H212.2 L210.9 96.5 H29.1Z" fill="${SAGE.deep}" opacity="0.28"/>
      <path d="M120 35 L15 88 H225Z" fill="${SAGE.base}"/>
      <path d="M120 35 L225 88 H155Z" fill="${SAGE.shade}"/>
      <path d="M120 35 L85 88 H155Z" fill="${CREAM.light}"/>
      <path d="M120 35 L155 88 H120Z" fill="${CREAM.shade}" opacity="0.4"/>
      <path d="M101 179 V131 Q120 104 139 131 V179" fill="${SAGE.shade}"/>
      <path d="M120 117.5 Q129.5 117.5 139 131 V179 H120Z" fill="${SAGE.deep}" opacity="0.45"/>
      <path d="M15 88 H225 M42 179 H198" stroke="${SAGE.shade}" stroke-width="6" stroke-linecap="round"/>
    </svg>
    <svg class="slot-world-shrubs" viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 100 V52 Q24 17 47 48 Q79 0 113 48 Q140 32 159 70 V100 M1045 100 V64 Q1070 21 1095 49 Q1128 0 1155 48 Q1185 15 1200 54 V100" fill="${GREEN.base}"/>
      <path d="M0 100 V80 Q70 66 159 84 V100Z M1045 100 V86 Q1120 68 1200 82 V100Z" fill="${GREEN.shade}" opacity="0.55"/>
      <path d="M180 87 Q221 76 265 89 M915 86 Q960 76 1005 89" fill="none" stroke="${TONE.sand.shade}" stroke-width="5" stroke-linecap="round"/>
    </svg>
  </div>`;
}
