// =====================================================================
// art/learnArt.js — 「どれかな？」（まなぶ。views/matching.js）の選択肢の絵
//
// 読み込む側は art/hakkiriArt.js から引く（同じ名前で出し直してある）。
// 描き方の決まりは art/artKit.js。色は art/palette.js。
//
// 選択肢の絵なので、問いが尋ねている性質を変えない（content.js の matchingTasks）:
//   - 「赤い ものは どれかな？」の4枚は、色で答える。りんごは赤、そらは青、はっぱは緑、ゆきは白のまま。
//   - 「丸い かたちは どれかな？」の4枚は、形で答える。飾りで輪郭を変えない。大きさは、黒い輪郭線が
//     あったころの見かけ（塗り＋線）に合わせる。4枚は同じ描き方（つやのある板）で、色だけが違う。
//   - 「食べものは どれかな？」の4枚は、何の絵かで答える。
// グラデーションの id は「@@」で書く。views/matching.js が、1枚ごとに uniqueIds() を通す。
// =====================================================================

import { CREAM, TONE, WHITE } from "./palette.js";
import { linearGradient, paint, radialGradient } from "./artKit.js";

const n = (value) => Number(value.toFixed(2));
const defs = (...items) => `<defs>${items.join("")}</defs>`;
const plane = (d, fill, extra = "") => `<path d="${d}" fill="${fill}"${extra}></path>`;
const line = (d, color, width, extra = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}></path>`;
const oval = (cx, cy, rx, ry, fill, extra = "") => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"${extra}></ellipse>`;
const disc = (cx, cy, r, fill, extra = "") => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"${extra}></circle>`;
const box = (x, y, width, height, rx, fill, extra = "") =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(height)}" rx="${n(rx)}" fill="${fill}"${extra}></rect>`;

/** 足もとの影（白い札の上に置いた物の、やわらかい影）。 */
const GROUND = radialGradient("ground", [0.5, 0.5, 0.5], [[0, TONE.navy.deep, 0.26], [0.6, TONE.navy.deep, 0.1], [1, TONE.navy.deep, 0]]);
// data-soft: 白いふち（art/artKit.js の withRim）は、この影を敷かない（敷くと、影が白いこぶになる）。
const ground = (cx, cy, rx, ry) => oval(cx, cy, rx, ry, paint("ground"), ' data-soft="1"');

// --- りんご（赤）----------------------------------------------------------
const APPLE = TONE.vermilion;
const APPLE_BODY =
  "M50 35 C 44 27.4, 30 24.6, 21.4 33 C 11.4 43, 13 62, 22 76 C 29 87, 40.4 91.6, 50 87.6 " +
  "C 59.6 91.6, 71 87, 78 76 C 87 62, 88.6 43, 78.6 33 C 70 24.6, 56 27.4, 50 35 Z";

function apple() {
  return (
    defs(
      GROUND,
      radialGradient("body", [36, 44, 58], [[0, APPLE.light], [0.4, APPLE.base], [1, APPLE.shade]], { user: true }),
      linearGradient("leaf", [0.1, 0, 0.9, 1], [[0, TONE.green.light], [0.55, TONE.green.base], [1, TONE.green.shade]]),
      linearGradient("stem", [0, 0, 1, 0], [[0, TONE.brown.base], [1, TONE.brown.deep]])
    ) +
    ground(51, 90.4, 30, 5.6) +
    plane(APPLE_BODY, paint("body")) +
    // 下と右の影（丸み）。右下の縁には、下からの照り返しを細く。
    plane("M22 76 C 29 87, 40.4 91.6, 50 87.6 C 59.6 91.6, 71 87, 78 76 C 84.6 65.6, 87.2 52.4, 84.4 41.6 C 83.6 58, 74 74.6, 56 80.4 C 44 84, 31 82, 22 76 Z", APPLE.deep, ' opacity="0.34"') +
    line("M80.6 66 C 77.4 74, 71.6 80.6, 63.6 84.4", APPLE.light, 2.2, ' opacity="0.42"') +
    // へたのくぼみ。
    oval(50, 36.6, 12.4, 5.2, APPLE.deep, ' opacity="0.5"') +
    // 光（左上の広い面と、小さな強い光）。
    oval(33, 50, 9.6, 15.6, WHITE, ' opacity="0.2" transform="rotate(-20 33 50)"') +
    oval(30.4, 43.4, 3.4, 6, WHITE, ' opacity="0.78" transform="rotate(-28 30.4 43.4)"') +
    // へたと葉。葉がりんごに落とす影。
    plane("M55 33.4 C 60 29.6, 68 28.6, 75.4 31.4 C 70.4 36.8, 62 37.8, 55 33.4 Z", APPLE.deep, ' opacity="0.3"') +
    plane("M47.8 36.4 C 48 28.6, 49.8 21.4, 53.6 15 C 54.6 13.6, 58.4 15.4, 57.6 17 C 54.2 22.8, 52.8 29.4, 52.6 36.4 C 52.4 38.4, 47.8 38.4, 47.8 36.4 Z", paint("stem")) +
    plane("M53 26.6 C 57 15.4, 70 10.6, 82.4 14.6 C 80.6 25.4, 67.4 31.6, 53 26.6 Z", paint("leaf")) +
    line("M55.6 25.4 C 62.6 21, 71 17.6, 79.6 15.8", TONE.green.deep, 1.3, ' opacity="0.6"') +
    plane("M53 26.6 C 57 15.4, 70 10.6, 82.4 14.6 C 72 14.4, 61 18.6, 53 26.6 Z", WHITE, ' opacity="0.2"')
  );
}

// --- そら（青）------------------------------------------------------------
const SKY = TONE.sky;
// 雲（下が平らな、丸の重なり）。
const CLOUD_BIG = "M22 72 C 14.6 72, 12.4 62.6, 19.6 60.4 C 18.4 52, 28.6 47.6, 34 53 C 37.6 44.6, 51.6 45.6, 53 55.4 C 62.4 53.6, 66.4 64.6, 60 69.6 C 58.4 71.2, 56 72, 53.6 72 Z";
const CLOUD_SMALL = "M60 37.6 C 55.6 37.6, 54.6 32, 59 30.8 C 59 25.6, 66.4 24, 68.6 28.6 C 73 25.6, 79.6 29.6, 77.4 34.4 C 76.6 36.4, 74.8 37.6, 72.6 37.6 Z";

function sky() {
  return (
    defs(
      linearGradient("air", [0, 0, 0, 1], [[0, SKY.shade], [0.5, SKY.base], [1, SKY.light]]),
      linearGradient("cloud", [0, 0, 0, 1], [[0, WHITE], [0.55, WHITE], [1, SKY.tint]])
    ) +
    box(6, 6, 88, 88, 16, SKY.deep) +
    box(7.4, 7.4, 85.2, 85.2, 14.8, paint("air")) +
    // 板の上の縁の光と、下の縁の影。
    line("M22 9.6 H78", WHITE, 1.6, ' opacity="0.45"') +
    line("M22 90.4 H78", SKY.deep, 1.6, ' opacity="0.3"') +
    // お日さま（金色。走査の枠の黄色ではない）。小さい雲の後ろから のぞく。
    disc(74, 27, 10.4, TONE.gold.base) +
    oval(70.6, 23.4, 4, 3, CREAM.tint, ' opacity="0.55" transform="rotate(-30 70.6 23.4)"') +
    plane(CLOUD_SMALL, SKY.deep, ' opacity="0.2" transform="translate(1.4 2)"') +
    plane(CLOUD_SMALL, paint("cloud")) +
    plane(CLOUD_BIG, SKY.deep, ' opacity="0.22" transform="translate(1.6 2.6)"') +
    plane(CLOUD_BIG, paint("cloud")) +
    oval(30, 58, 6, 2.6, WHITE, ' opacity="0.9"')
  );
}

// --- はっぱ（緑）-----------------------------------------------------------
const LEAF = TONE.green;
const LEAF_BODY = "M20 80 C 12.6 50, 38 17, 87.4 11.6 C 91 56.6, 63 87.6, 20 80 Z";
const LEAF_RIB = "M20 80 C 40 62.6, 62.6 37, 87.4 11.6";

function leaf() {
  return (
    defs(GROUND, linearGradient("blade", [0.15, 0.1, 0.85, 0.95], [[0, LEAF.light], [0.45, LEAF.base], [1, LEAF.shade]])) +
    ground(50, 91, 30, 4.6) +
    // 柄（付け根から左下へ）。
    plane("M21.6 78.4 C 18 82.6, 14.4 86.6, 10.4 90.4 C 9 91.8, 11.6 94, 13.2 92.6 C 17.4 88.8, 21 84.8, 24.4 80.6 Z", LEAF.deep) +
    plane(LEAF_BODY, paint("blade")) +
    // 中の筋から右下の半分を、一段暗くする（葉は筋で折れている）。
    plane("M20 80 C 40 62.6, 62.6 37, 87.4 11.6 C 91 56.6, 63 87.6, 20 80 Z", LEAF.deep, ' opacity="0.2"') +
    // 葉脈。
    line("M33.6 68.6 C 31.6 60, 31.6 51.6, 33.6 43.6 M46.6 56.4 C 44.6 47.6, 45.6 38.6, 49.4 30.6 M60.6 41.6 C 59.6 34.6, 61 27.6, 65 21.6", LEAF.deep, 1.5, ' opacity="0.42"') +
    line("M33.6 68.6 C 42 70, 50.6 69.4, 58.6 66.4 M46.6 56.4 C 55.4 57.4, 64.4 55.4, 72 50.4 M60.6 41.6 C 67.6 42, 74.6 39.6, 80.4 35", LEAF.deep, 1.5, ' opacity="0.5"') +
    line(LEAF_RIB, LEAF.deep, 2.2, ' opacity="0.75"') +
    line("M21.6 77.4 C 40.6 60.6, 62 36, 85.6 11.8", LEAF.tint, 0.9, ' opacity="0.6"') +
    // 左上の面のつや。
    plane("M24.6 62 C 26 44, 42 26, 70 17.4 C 52 27, 36 43, 24.6 62 Z", WHITE, ' opacity="0.24"')
  );
}

// --- ゆき（白）------------------------------------------------------------
const ICE = TONE.sky;

/** 雪の結晶（6本の腕。腕ごとに V 字の枝を2つ）。中心は (50,46)。 */
function crystal() {
  let arms = "";
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    const at = (r, da = 0) => `${n(50 + r * Math.cos(a + da))} ${n(46 + r * Math.sin(a + da))}`;
    arms += `M50 46 L${at(27)} `;
    for (const r of [13, 20.5]) arms += `M${at(r + 6.4, 0.3)} L${at(r)} L${at(r + 6.4, -0.3)} `;
  }
  return arms.trim();
}

function snow() {
  const flake = crystal();
  return (
    defs(
      linearGradient("air", [0, 0, 0, 1], [[0, TONE.snow.base], [1, ICE.tint]]),
      linearGradient("drift", [0, 0, 0, 1], [[0, WHITE], [1, TONE.snow.base]])
    ) +
    box(6, 6, 88, 88, 16, ICE.light) +
    box(7.4, 7.4, 85.2, 85.2, 14.8, paint("air")) +
    line("M22 9.6 H78", WHITE, 1.6, ' opacity="0.9"') +
    // ふる雪（小さな丸）。
    [[20, 24, 2.6], [80, 30, 2.2], [17, 52, 1.9], [84, 56, 2.6], [29, 68, 1.7], [73, 68, 2]]
      .map(([x, y, r]) => disc(x, y, r, WHITE) + `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${ICE.light}" stroke-width="0.7"></circle>`)
      .join("") +
    // 結晶（下に濃い青を少しずらして敷き、氷の厚みにする。上に細い光）。
    line(flake, ICE.deep, 4.6, ' opacity="0.55" transform="translate(0.8 1.3)"') +
    line(flake, ICE.shade, 4.6) +
    line(flake, ICE.tint, 1.3, ' opacity="0.85" transform="translate(-0.6 -0.8)"') +
    disc(50, 46, 4.4, ICE.shade) +
    disc(49.2, 45.2, 2, ICE.tint, ' opacity="0.9"') +
    // つもった雪（板の下の丸い角に合わせる）。
    plane("M7.4 81 C 20 73.6, 33 74.6, 46 79 C 60 83.6, 77 78, 92.6 73.6 V77.8 C 92.6 86, 86 92.6, 77.8 92.6 H22.2 C 14 92.6, 7.4 86, 7.4 77.8 Z", ICE.light, ' opacity="0.7" transform="translate(0 -1.4)"') +
    plane("M7.4 81 C 20 73.6, 33 74.6, 46 79 C 60 83.6, 77 78, 92.6 73.6 V77.8 C 92.6 86, 86 92.6, 77.8 92.6 H22.2 C 14 92.6, 7.4 86, 7.4 77.8 Z", paint("drift"))
  );
}

// --- かたち（しかく・さんかく・まる・ながしかく）--------------------------------

/**
 * 形の絵の、ふちと面の光（どの形も同じ描き方にする）。
 * 黒い輪郭線の代わりに、同じ色相の濃いふち。面は左上が明るく、右下が暗い。面の内側に、
 * 左上の光と右下の影を細く入れて、板の厚みを出す。輪郭は変えない。
 * @param {object} tone 色（art/palette.js の TONE）
 * @param {(inset: number, attrs: string) => string} shape 外から inset だけ内側の形（タグ1つ）
 * @param {string} gloss 左上のつやの形（path の d）
 */
function solid(tone, shape, gloss) {
  // 金は、明るい金から金へのグラデーションにしない（途中の色が、走査の枠の黄色に近い）。
  // 金から暗い金へ落とし、つやも弱くする。
  const golden = tone === TONE.gold;
  const lit = golden ? tone.base : tone.light;
  return (
    defs(
      linearGradient("face", [0.08, 0.02, 0.92, 0.98], [[0, lit], [0.5, tone.base], [1, tone.shade]]),
      linearGradient("lit", [0.1, 0.05, 0.75, 0.8], [[0, WHITE, golden ? 0.5 : 0.75], [0.6, WHITE, 0.1], [1, WHITE, 0]]),
      linearGradient("dim", [0.25, 0.2, 0.92, 0.96], [[0, tone.deep, 0], [0.5, tone.deep, 0.12], [1, tone.deep, 0.6]])
    ) +
    shape(0, ` fill="${tone.deep}"`) +
    shape(2.3, ` fill="${paint("face")}"`) +
    shape(5.4, ` fill="none" stroke="${paint("dim")}" stroke-width="2.4" stroke-linejoin="round"`) +
    shape(5.4, ` fill="none" stroke="${paint("lit")}" stroke-width="2.4" stroke-linejoin="round"`) +
    plane(gloss, WHITE, ` opacity="${golden ? 0.08 : 0.14}"`)
  );
}

// 見かけの大きさは、前の絵の「塗り＋黒い線」と同じ（しかく 68、まる 直径 72、ながしかく 88x40）。
const squareShape = (inset, attrs) =>
  `<rect x="${16 + inset}" y="${16 + inset}" width="${68 - inset * 2}" height="${68 - inset * 2}" rx="${Math.max(2, 8.4 - inset * 0.8)}"${attrs}></rect>`;
const circleShape = (inset, attrs) => `<circle cx="50" cy="50" r="${36 - inset}"${attrs}></circle>`;
const barShape = (inset, attrs) =>
  `<rect x="${6 + inset}" y="${30 + inset}" width="${88 - inset * 2}" height="${40 - inset * 2}" rx="${Math.max(2, 8.4 - inset * 0.8)}"${attrs}></rect>`;

// さんかくは、前の絵の三角（50,14）（88,84）（12,84）を、内心（50, 61.39）から同じ形のまま広げ縮めする。
const TRIANGLE = [[50, 14], [88, 84], [12, 84]];
const TRIANGLE_CENTER = [50, 61.39];
const TRIANGLE_INRADIUS = 22.61;
function triangleShape(inset, attrs) {
  const k = (TRIANGLE_INRADIUS + 2 - inset) / TRIANGLE_INRADIUS;
  const points = TRIANGLE.map(([x, y]) => [TRIANGLE_CENTER[0] + (x - TRIANGLE_CENTER[0]) * k, TRIANGLE_CENTER[1] + (y - TRIANGLE_CENTER[1]) * k]);
  const cut = Math.max(1.4, 5 - inset * 0.55);
  let d = "";
  points.forEach(([x, y], index) => {
    const [px, py] = points[(index + 2) % 3];
    const [nx, ny] = points[(index + 1) % 3];
    const toPrev = Math.hypot(px - x, py - y);
    const toNext = Math.hypot(nx - x, ny - y);
    d += `${index === 0 ? "M" : "L"}${n(x + ((px - x) / toPrev) * cut)} ${n(y + ((py - y) / toPrev) * cut)} Q${n(x)} ${n(y)} ${n(x + ((nx - x) / toNext) * cut)} ${n(y + ((ny - y) / toNext) * cut)} `;
  });
  return `<path d="${d}Z"${attrs}></path>`;
}

const square = () => solid(TONE.green, squareShape, "M18.3 47 V26 C 18.3 21.6, 21.6 18.3, 26 18.3 H55 C 40 23.6, 26.6 33, 18.3 47 Z");
// さんかくは桃色（前は黄色。走査の枠の黄色と同じ色だったので変えた。問いは形を尋ねる）。
const triangle = () => solid(TONE.pink, triangleShape, "M49.4 19.6 L 27.6 60 C 33.6 46.6, 42.6 32, 53 22.6 Z");
const circle = () => solid(TONE.blue, circleShape, "M16.8 44.1 A33.7 33.7 0 0 1 55.9 16.8 C 40 21, 25.4 31, 16.8 44.1 Z");
const bar = () => solid(TONE.gold, barShape, "M8.3 50 V40 C 8.3 35.6, 11.6 32.3, 16 32.3 H64 C 42 35.4, 21 41, 8.3 50 Z");

// --- くつ -----------------------------------------------------------------
const SHOE = TONE.teal;

function shoe() {
  // 横から見たスニーカー（つま先が右）。かかとの当て・はき口・べろ・ひも・つま先のゴム・厚い底。
  const upper =
    "M12 73.4 C 10.6 61, 12.6 48, 17.6 40.6 C 19.6 37.6, 23.8 37.4, 25.8 40.4 C 28.8 44.6, 34.6 45.4, 39 41.8 " +
    "C 41.2 39, 45.2 38.8, 47.2 41.8 C 50.2 46.6, 55.2 50.6, 62 53.6 C 72 57.8, 84 59.8, 90 66.6 C 91.6 68.6, 92.4 71, 92.4 73.4 Z";
  const sole = "M9.4 72.6 H92 C 94 72.6, 95.4 74.2, 95.4 76.4 C 95.4 80.6, 92 84, 87.8 84 H15.4 C 11.2 84, 7.8 80.6, 7.8 76.4 V74.2 C 7.8 73.3, 8.5 72.6, 9.4 72.6 Z";
  const laces = "M49.4 45.4 L 45.6 52.2 M55.2 49.8 L 51.6 56.6 M61.2 53 L 57.8 59.8 M67.4 55.4 L 64.2 62";
  return (
    defs(
      GROUND,
      linearGradient("upper", [0.1, 0, 0.8, 1], [[0, SHOE.light], [0.42, SHOE.base], [1, SHOE.shade]]),
      linearGradient("sole", [0, 0, 0, 1], [[0, WHITE], [0.5, TONE.snow.base], [1, TONE.snow.shade]]),
      linearGradient("cap", [0.1, 0, 0.9, 1], [[0, WHITE], [0.6, TONE.snow.base], [1, TONE.snow.shade]])
    ) +
    ground(52, 86.4, 43, 4.8) +
    plane(upper, paint("upper")) +
    // かかとの当て（一段暗い面）と、はき口の内側の縁。
    plane("M12 73.4 C 10.6 61, 12.6 48, 17.6 40.6 C 19 38.6, 21.4 37.8, 23.4 38.6 C 21.6 50, 23.6 62.6, 29.6 73.4 Z", SHOE.deep, ' opacity="0.34"') +
    line("M25.8 40.4 C 28.8 44.6, 34.6 45.4, 39 41.8", SHOE.tint, 1.6, ' opacity="0.8"') +
    plane("M25.8 40.4 C 28.8 44.6, 34.6 45.4, 39 41.8 C 37 47.6, 29.6 48, 25.8 40.4 Z", SHOE.deep, ' opacity="0.45"') +
    // ひもを通す帯（甲の上の縁に沿う、暗い面）。
    plane("M46.6 41 C 49.8 46.4, 55 50.6, 62 53.6 C 65 54.9, 68.2 55.9, 71.6 56.8 L 67.6 64.6 C 58.4 62.2, 49.4 57.4, 42.6 49.8 Z", SHOE.deep, ' opacity="0.3"') +
    // 横の白い線（かかとから土ふまずへ）。
    plane("M21.4 68 C 30 60.4, 42 58.6, 53.6 62 C 43.6 62.6, 34.6 66, 28.4 72.6 H21.8 Z", WHITE, ' opacity="0.92"') +
    // つま先のゴム（白い札の上でも消えないよう、濃い縁を1本）。
    plane("M77.4 59.2 C 84 61.4, 88.6 64.4, 90.6 67.4 C 91.8 69.2, 92.4 71.2, 92.4 73.4 H73.6 C 73.6 68, 75 63, 77.4 59.2 Z", paint("cap")) +
    line("M77.4 59.2 C 84 61.4, 88.6 64.4, 90.6 67.4 C 91.8 69.2, 92.4 71.2, 92.4 73.4", TONE.snow.deep, 1.1) +
    line("M77.4 59.2 C 75 63, 73.6 68, 73.6 73.4", SHOE.deep, 1.3, ' opacity="0.5"') +
    // ひも（下に影を敷いて、白を浮かせる）。
    line(laces, SHOE.deep, 4.6, ' opacity="0.45" transform="translate(0.5 0.9)"') +
    line(laces, WHITE, 3.2) +
    // 甲のつや。
    plane("M49 57.6 C 56 61.4, 63.4 63.2, 71 64 C 63 65, 55 63.4, 48.4 60 Z", WHITE, ' opacity="0.26"') +
    // 靴底（上の縁に甲の影、下に濃い ゴムの帯）。
    plane(sole, TONE.snow.deep) +
    plane("M9.4 72.6 H92 C 94 72.6, 95.4 74.2, 95.4 76.4 C 95.4 78.4, 94.6 80.2, 93.4 81.4 H9.8 C 8.6 80.2, 7.8 78.4, 7.8 76.4 V74.2 C 7.8 73.3, 8.5 72.6, 9.4 72.6 Z", paint("sole")) +
    line("M10 73.6 H92", SHOE.deep, 1.5, ' opacity="0.32"') +
    line("M16 82.8 H19 M24 82.8 H27 M32 82.8 H35 M40 82.8 H43 M48 82.8 H51 M56 82.8 H59 M64 82.8 H67 M72 82.8 H75 M80 82.8 H83", TONE.slate.light, 1.1, ' opacity="0.8"')
  );
}

// --- パン -----------------------------------------------------------------
const CRUST = TONE.tan;

function bread() {
  const loaf = "M11 61 C 11 40, 29.6 27, 50 27 C 70.4 27, 89 40, 89 61 C 89 72.6, 84 81, 75.6 81 H24.4 C 16 81, 11 72.6, 11 61 Z";
  const cut = (x) =>
    plane(`M${x - 5.6} 58.6 C ${x - 5.4} 49.6, ${x - 1.4} 43, ${x + 4.6} 41 C ${x + 5.8} 47.6, ${x + 2.6} 55.6, ${x - 5.6} 58.6 Z`, CRUST.deep, ' opacity="0.5"') +
    plane(`M${x - 4.6} 57 C ${x - 4.2} 50, ${x - 1} 44.6, ${x + 3.6} 42.6 C ${x + 4.2} 47.6, ${x + 1.8} 53.6, ${x - 4.6} 57 Z`, CREAM.base);
  return (
    defs(
      GROUND,
      radialGradient("crust", [36, 38, 62], [[0, CRUST.light], [0.45, CRUST.base], [1, CRUST.shade]], { user: true })
    ) +
    ground(50, 83.6, 42, 5.4) +
    plane(loaf, paint("crust")) +
    // 焼き色（右と下が濃い）と、底の白っぽい面。
    plane("M89 61 C 89 72.6, 84 81, 75.6 81 H24.4 C 19.6 81, 15.8 78.2, 13.4 73.8 C 34 78.6, 66 77.6, 84.6 66.6 C 87 61.6, 88 54.6, 85.6 48 C 87.8 52, 89 56.4, 89 61 Z", TONE.brown.base, ' opacity="0.3"') +
    plane("M15.6 76 C 36 80.4, 64 80.4, 84.4 76 C 82.4 79.2, 79.4 81, 75.6 81 H24.4 C 20.6 81, 17.6 79.2, 15.6 76 Z", CREAM.shade, ' opacity="0.9"') +
    // 切れ目（中の白い生地がのぞく）。
    cut(31.6) +
    cut(50) +
    cut(68.4) +
    // 上のつや。
    plane("M19 52 C 22 39.6, 34.6 31.6, 49 31 C 37 34, 26 41.6, 22 54 C 21.4 55.8, 18.6 54.2, 19 52 Z", WHITE, ' opacity="0.36"')
  );
}

// --- ほん -----------------------------------------------------------------
const COVER = TONE.blue;

function book() {
  return (
    defs(
      GROUND,
      linearGradient("cover", [0.05, 0, 0.95, 1], [[0, COVER.light], [0.45, COVER.base], [1, COVER.shade]]),
      linearGradient("spine", [0, 0, 1, 0], [[0, COVER.deep], [0.55, COVER.shade], [1, COVER.deep]]),
      linearGradient("pages", [0, 0, 1, 0], [[0, TONE.snow.shade], [0.4, WHITE], [1, TONE.snow.base]])
    ) +
    ground(52, 91.6, 36, 4.6) +
    // 裏表紙（右と下に、少し出る）。
    box(22, 13.6, 61.4, 76.4, 4.4, COVER.deep) +
    // ページ（右と下に見える紙の束）。
    box(25, 16, 55.6, 71.6, 2.4, paint("pages")) +
    line("M78 19 V85 M76 19 V85", TONE.snow.deep, 0.7, ' opacity="0.7"') +
    line("M30 85.6 H78", TONE.snow.deep, 0.7, ' opacity="0.7"') +
    // 表紙。
    box(19, 11, 58, 73.6, 4.4, paint("cover")) +
    // 背（左の帯）と、背の横の溝。
    plane("M23.4 11 H30.6 V84.6 H23.4 C 21 84.6, 19 82.6, 19 80.2 V15.4 C 19 13, 21 11, 23.4 11 Z", paint("spine")) +
    line("M31.6 12.4 V83.2", COVER.deep, 1.4, ' opacity="0.4"') +
    line("M21.4 16 V80", COVER.light, 1.1, ' opacity="0.7"') +
    // 表紙の札（題の線を2本）と、表紙のつや。
    box(39.6, 24.6, 30, 18.4, 3.4, WHITE) +
    line("M44.6 31 H64.6 M44.6 36.6 H58", COVER.tint, 2.2) +
    box(39.6, 41.6, 30, 1.6, 0.8, COVER.deep, ' opacity="0.25"') +
    plane("M33 12.6 H72.6 C 74 12.6, 75.2 13.2, 76 14.2 C 60 17, 45 24, 33 36 Z", WHITE, ' opacity="0.16"') +
    // しおり（下から出る、朱のひも）。
    plane("M60.6 84.6 H66.6 V95.6 L63.6 92.6 L60.6 95.6 Z", TONE.vermilion.base) +
    plane("M60.6 84.6 H66.6 V87 H60.6 Z", TONE.vermilion.deep, ' opacity="0.5"')
  );
}

// --- いす -----------------------------------------------------------------
const WOOD = TONE.green;

function chair() {
  // 手前から少し見下ろした、木の いす。背もたれの板は、2本の柱で座面から浮いている（すき間から向こうが見える）。
  return (
    defs(
      GROUND,
      linearGradient("back", [0.05, 0, 0.95, 1], [[0, WOOD.light], [0.45, WOOD.base], [1, WOOD.shade]]),
      linearGradient("seat", [0, 0, 1, 1], [[0, WOOD.light], [0.6, WOOD.base], [1, WOOD.base]]),
      linearGradient("leg", [0, 0, 1, 0], [[0, WOOD.base], [0.55, WOOD.base], [1, WOOD.shade]])
    ) +
    ground(50, 91.6, 40, 4.8) +
    // 奥の脚（暗い。座面の下に見える）。
    box(29, 60, 6, 25.4, 2.4, WOOD.deep) +
    box(65, 60, 6, 25.4, 2.4, WOOD.deep) +
    // 背もたれの柱（板の下から座面まで）。
    box(29, 30, 6.4, 23, 2, paint("leg")) +
    box(64.6, 30, 6.4, 23, 2, paint("leg")) +
    // 背もたれの板（上の角が丸い）と、内側の一段へこんだ面。
    box(24.6, 7.6, 50.8, 33, 8, WOOD.deep) +
    box(26.4, 9.2, 47.2, 29.8, 6.6, paint("back")) +
    box(32.6, 14.6, 34.8, 19, 4.4, WOOD.shade, ' opacity="0.55"') +
    box(33.6, 16, 32.8, 16.8, 3.6, paint("back")) +
    line("M30 13.6 C 30 12, 31.2 11, 32.8 11 H58", WHITE, 1.6, ' opacity="0.5"') +
    // 板が柱に落とす影。
    plane("M29 40.6 H35.4 V44 H29 Z M64.6 40.6 H71 V44 H64.6 Z", WOOD.deep, ' opacity="0.4"') +
    // 座面（上の面が見える）と、手前の厚み。
    plane("M24.6 51 H75.4 L84.6 61.4 C 85.6 62.8, 84.8 64.4, 83 64.4 H17 C 15.2 64.4, 14.4 62.8, 15.4 61.4 Z", paint("seat")) +
    plane("M29 51 H35.4 L36.4 54.4 H28 Z M64.6 51 H71 L72 54.4 H63.6 Z", WOOD.deep, ' opacity="0.3"') +
    plane("M15 63 H85 V67.4 C 85 69.2, 83.6 70.6, 81.8 70.6 H18.2 C 16.4 70.6, 15 69.2, 15 67.4 Z", WOOD.shade) +
    line("M17 63.2 H83", WOOD.tint, 1.2, ' opacity="0.6"') +
    // 手前の脚。座面の下の影。
    box(17.6, 70, 7.4, 22, 2.8, paint("leg")) +
    box(75, 70, 7.4, 22, 2.8, paint("leg")) +
    plane("M17.6 70.4 H25 V75.4 H17.6 Z M75 70.4 H82.4 V75.4 H75 Z", WOOD.deep, ' opacity="0.4"')
  );
}

/**
 * 「どれかな？」（views/matching.js）の選択肢の絵。viewBox 100x100。キーは
 * content.js の matchingTasks の label（記録にもそのまま残る名前）。
 * 以前は色のついた四角や丸に「りんご」と書いてあるだけで、絵と名前が合っていなかった。
 */
export const LEARN_PICTURES = {
  りんご: apple(),
  そら: sky(),
  はっぱ: leaf(),
  ゆき: snow(),
  しかく: square(),
  さんかく: triangle(),
  まる: circle(),
  ながしかく: bar(),
  くつ: shoe(),
  パン: bread(),
  ほん: book(),
  いす: chair(),
};
