// =====================================================================
// art/hakkiriArt.js — ホームの札と遊びかたのカードの絵（SCENE_ART）と、絵を <svg> に組む artSvg()
//
// 始まりは、デザイン案「はっきりした色」（nuro-design-hakkiri.html）の仮の絵。2026-11-28 に、輪郭線を
// 使わず、左上からの光で描く描き方（art/artKit.js。色は art/palette.js）へ描き直した。
//
// 画像ファイルではなくSVGの文字列で持つのは、オフラインで動かすため
// （Service Worker の事前キャッシュを増やさない）と、色を1か所で変えられるため。
// 外側の <svg> は artSvg() が組む。大きさと aria-hidden を呼び出し側で
// ばらばらに書くと、どこか1枚だけ読み上げに乗る。
// =====================================================================

import { languageOfMode } from "../locales/index.js";
import { CREAM, INK, TONE, WHITE } from "./palette.js";
import { blush, eye, linearGradient, paint, radialGradient, sparkle, uniqueIds } from "./artKit.js";
import { DOLPHIN_BODY } from "./popAnimalsArt.js";

// 動物の絵（イルカ・カメ・タコ・カニ・クジラ）は art/popAnimalsArt.js。ここから同じ名前で出し直す。
export { DOLPHIN_BODY, DOLPHIN_DEFS, POP_ANIMALS } from "./popAnimalsArt.js";
// 野球の盤・ふうせん・はじけた星は art/beginnerArt.js、「どれかな？」の絵は art/learnArt.js。
export { BALL_FIELD_ART, BALLOON_ART, burstSvg } from "./beginnerArt.js";
export { LEARN_PICTURES } from "./learnArt.js";

// --- 札の絵の部品 ---------------------------------------------------------------------------
//
// 札の絵の地について:
//   札（.hk-tile-art）と遊びかたのカード（.game-ready-art）は、地に札の色（homeTheme.js の thumb。
//   CSS の --tile-thumb）を敷いている。絵は、地を塗らない。絵を枠に収めたときの余白と継ぎ目にならず、
//   札の色を変えても絵を直さずに済む。例外は2つ: 「いないいない ばあ」は札の色と同じ色を塗ってある。
//   コーナーの中の「学ぶ・伝える」の3枚は札の色が同じなので、淡い色を絵の外まで重ねて描き分ける。
//   枠は絵より横長にも縦長にもなる（ホームは横長。コーナーの中やスマホの縦では縦長）。端まで続く物
//   （フェンス・水面）は、絵の外まで広げて描く。
//   ホームの札では、左上に番号の丸と段の札が重なる（絵の左上 半分×3分の1 ほど）。見せたい物は、
//   そこを避けて置く。

/** リールの台の青紫（れんしゅうの回の台と同じ色。world-slot.css）。 */
const VIOLET = TONE.violet;

const n = (value) => Number(value.toFixed(2));
const plane = (d, fill, extra = "") => `<path d="${d}" fill="${fill}"${extra}></path>`;
const line = (d, color, width, extra = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}></path>`;
const box = (x, y, w, h, r, fill, extra = "") => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${n(r)}" fill="${fill}"${extra}></rect>`;
const oval = (cx, cy, rx, ry, fill, extra = "") => `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${extra}></ellipse>`;
const dot = (cx, cy, r, fill, extra = "") => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${fill}"${extra}></circle>`;
/** 原点で描いた部品を、(x, y) へ置く。 */
const at = (x, y, body, extra = "") => `<g transform="translate(${n(x)} ${n(y)})${extra}">${body}</g>`;
/** 絵の左右いっぱいの帯。枠は絵の5倍ほどの幅にもなるので（iPad の縦・スマホ）、そこまで届かせる。 */
const band = (y, height, fill, extra = "") => `<rect x="-1000" y="${y}" width="2360" height="${height}" fill="${fill}"${extra}></rect>`;

/** 足もとの影（濃い色を、外へ向けて消す）。 */
const shadowGradient = (name, color, strength = 0.34) =>
  radialGradient(name, [0.5, 0.5, 0.5], [[0, color, strength], [0.6, color, strength * 0.55], [1, color, 0]]);

// --- リール（絵あわせ）の台と絵がら -----------------------------------------------------------

const REEL_DEFS = [
  linearGradient("rm-body", [0, 0, 1, 1], [[0, VIOLET.light], [0.3, VIOLET.base], [1, VIOLET.shade]]),
  linearGradient("rm-foot", [0, 0, 0, 1], [[0, VIOLET.shade], [1, VIOLET.deep]]),
  linearGradient("rm-bezel", [0, 0, 1, 1], [[0, VIOLET.deep], [0.6, VIOLET.deep], [1, VIOLET.shade]]),
  // 窓の中の帯は円筒。上は枠の影と丸みで暗く、真ん中がいちばん明るい。
  linearGradient("rm-reel", [0, 0, 0, 1], [[0, CREAM.shade], [0.13, CREAM.light], [0.46, CREAM.tint], [0.82, CREAM.light], [1, CREAM.base]]),
  shadowGradient("rm-shadow", VIOLET.deep, 0.36),
  // 台の後ろの明かり。地の色の上に白を重ね、絵の端までに消す。
  radialGradient("rm-glow", [0.5, 0.5, 0.5], [[0, WHITE, 0.5], [0.55, WHITE, 0.22], [1, WHITE, 0]]),
  linearGradient("rm-pointer", [0, 0, 0, 1], [[0, TONE.red.light], [0.45, TONE.red.base], [1, TONE.red.shade]]),
  linearGradient("sym-fish", [0, 0, 0, 1], [[0, TONE.sky.light], [0.5, TONE.sky.base], [1, TONE.sky.shade]]),
  linearGradient("sym-star", [0.1, 0, 0.9, 1], [[0, TONE.gold.base], [0.55, TONE.gold.base], [1, TONE.gold.shade]]),
  radialGradient("sym-flower", [0.34, 0.28, 0.8], [[0, TONE.magenta.light], [0.5, TONE.magenta.base], [1, TONE.magenta.shade]]),
  radialGradient("sym-ball", [0.36, 0.3, 0.78], [[0, TONE.red.light], [0.5, TONE.red.base], [1, TONE.red.shade]]),
].join("");

// 絵がらは、遊びの中の絵がら（art/slotWorldArt.js）と同じ物・同じ色: 水色の さかな、金の ほし、桃紫の はな、赤い まる。
// どれも原点が中心。

/** さかな（左向き）。 */
const SYMBOL_FISH = [
  plane("M9 0 L21.5 -10.5 C19 -4, 19 4, 21.5 10.5 Z", TONE.sky.shade),
  plane("M-5 -9.6 C-2.5 -15.4, 4.5 -15.2, 6.5 -8.4 Z", TONE.sky.shade),
  plane("M-20.5 0 C-13.5 -11.4, 3 -12.8, 12 0 C3 12.8, -13.5 11.4, -20.5 0 Z", paint("sym-fish")),
  plane("M-17.5 3 C-9.5 10.2, 2 10.8, 9.4 3 C1.4 6.8, -9.4 6.6, -17.5 3 Z", TONE.sky.tint, ' opacity="0.9"'),
  line("M-11.5 -7 C-6.5 -9.4, 0 -9.5, 4.4 -7.2", WHITE, 1.7, ' opacity="0.6"'),
  dot(-11.6, -2, 2.7, INK),
  dot(-12.5, -3, 0.95, WHITE),
].join("");

function starPath(outer, inner) {
  let d = "";
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i === 0 ? "M" : "L"}${n(radius * Math.cos(angle))} ${n(radius * Math.sin(angle))} `;
  }
  return `${d}Z`;
}

/** ほし。角は、同じ色の線で丸める。左上の腕に沿って光を1本。 */
const SYMBOL_STAR = [
  `<path d="${starPath(18.4, 8.8)}" fill="${paint("sym-star")}" stroke="${paint("sym-star")}" stroke-width="3.4" stroke-linejoin="round"></path>`,
  line("M-1.3 -15.2 L-5.9 -6.1 L-15.4 -5", CREAM.tint, 2.2, ' opacity="0.7"'),
].join("");

/** はな。6枚の花びらを1つの面にして、ひと続きの光と影をのせる。 */
const SYMBOL_FLOWER = [
  plane(
    Array.from({ length: 6 }, (_, index) => {
      const angle = -Math.PI / 2 + (index * Math.PI) / 3;
      return `M${n(10.6 * Math.cos(angle) - 7.9)} ${n(10.6 * Math.sin(angle))} a7.9 7.9 0 1 0 15.8 0 a7.9 7.9 0 1 0 -15.8 0 Z`;
    }).join(" "),
    paint("sym-flower")
  ),
  dot(0, 0, 6.9, TONE.gold.shade),
  dot(-0.5, -0.6, 6.2, TONE.gold.base),
  dot(-2.2, -2.4, 2, CREAM.tint, ' opacity="0.75"'),
].join("");

/** まる（赤い玉）。 */
const SYMBOL_BALL = [dot(0, 0, 16.5, paint("sym-ball")), oval(-5.6, -6.6, 4.2, 6, WHITE, ' opacity="0.55" transform="rotate(32 -5.6 -6.6)"')].join("");

const REEL_SYMBOLS = { fish: SYMBOL_FISH, star: SYMBOL_STAR, flower: SYMBOL_FLOWER, ball: SYMBOL_BALL };

/**
 * リールの台。windows は [x, y, 幅, 高さ, 絵がら, 倍率] の並び。row は、真ん中の段の高さ（左右の目印）。
 * 台は左上から光が当たる箱で、窓は一段くぼんでいる（左上の内側の壁が影になる）。
 */
function reelMachine({ x, y, w, h, row, windows }) {
  const parts = [
    oval(x + w / 2, y + h + 7.5, w / 2 + 22, 8.5, paint("rm-shadow")),
    box(x - 8, y + h - 9, w + 16, 15, 7.5, paint("rm-foot")),
    box(x, y, w, h, 18, paint("rm-body")),
    // 上と左の縁の光
    line(`M${x + 17} ${y + 4.6} H${x + w - 17}`, WHITE, 2.4, ' opacity="0.42"'),
    line(`M${x + 4.6} ${y + 18} V${y + h - 22}`, WHITE, 2, ' opacity="0.16"'),
  ];
  for (const [wx, wy, ww, wh, symbol, scale = 1] of windows) {
    parts.push(box(wx - 3, wy - 3, ww + 6, wh + 6, 12, paint("rm-bezel")));
    parts.push(box(wx, wy, ww, wh, 9, paint("rm-reel")));
    parts.push(at(wx + ww / 2, wy + wh / 2, REEL_SYMBOLS[symbol], scale === 1 ? "" : ` scale(${scale})`));
  }
  // 真ん中の段を指す、左右の赤い目印。
  for (const [tip, back, inward] of [
    [x + 7, x - 9, 1],
    [x + w - 7, x + w + 9, -1],
  ]) {
    const d = `M${back} ${row - 8} L${tip} ${row} L${back} ${row + 8} Z`;
    parts.push(`<path d="${d}" fill="${paint("rm-pointer")}" stroke="${paint("rm-pointer")}" stroke-width="2.6" stroke-linejoin="round"></path>`);
    parts.push(line(`M${back + inward} ${row - 6.2} L${tip - inward * 5} ${row - 1.4}`, WHITE, 1.3, ' opacity="0.45"'));
  }
  return parts.join("");
}

/** 台の後ろの明かり（cy が中心の高さ、ry が縦の半径）。 */
const reelGlow = (cy, ry) => oval(180, cy, 172, ry, paint("rm-glow"));

const REEL_SCENE =
  `<defs>${REEL_DEFS}</defs>` +
  reelGlow(90, 88) +
  reelMachine({
    x: 80,
    y: 40,
    w: 200,
    h: 104,
    row: 92,
    windows: [
      [93, 54, 50, 76, "fish", 0.94],
      [155, 54, 50, 76, "star"],
      [217, 54, 50, 76, "flower"],
    ],
  });

// コーナーの中の2枚（viewBox 360x200）。台はホームの札と同じ。

const REEL_ONE_SCENE =
  `<defs>${REEL_DEFS}</defs>` +
  reelGlow(100, 98) +
  reelMachine({ x: 130, y: 30, w: 100, h: 140, row: 100, windows: [[146, 46, 68, 108, "star", 1.5]] });

const REEL_THREE_SCENE =
  `<defs>${REEL_DEFS}</defs>` +
  reelGlow(100, 98) +
  reelMachine({
    x: 60,
    y: 30,
    w: 240,
    h: 140,
    row: 100,
    windows: [
      [80, 46, 60, 108, "fish", 1.1],
      [150, 46, 60, 108, "star", 1.12],
      [220, 46, 60, 108, "ball", 1.12],
    ],
  });

// --- 野球 -------------------------------------------------------------------------------------

const BASEBALL_DEFS = [
  linearGradient("bs-wall", [0, 0, 0, 1], [[0, TONE.turf.shade], [0.2, TONE.turf.deep], [1, TONE.turf.deep]]),
  linearGradient("bs-wall-shadow", [0, 0, 0, 1], [[0, TONE.turf.deep, 0.34], [1, TONE.turf.deep, 0]]),
  linearGradient("bs-dirt", [0.2, 0, 0.8, 1], [[0, TONE.tan.light], [0.55, TONE.tan.base], [1, TONE.tan.base]]),
  radialGradient("bs-mound", [0.4, 0.3, 0.75], [[0, TONE.tan.light, 0.9], [0.5, TONE.tan.base], [1, TONE.tan.shade, 0.85]]),
  linearGradient("bs-wood", [0, -8.4, 0, 8.4], [[0, TONE.brown.tint], [0.22, TONE.brown.light], [0.55, TONE.brown.base], [1, TONE.brown.deep]], { user: true }),
  radialGradient("bs-ball", [0.36, 0.32, 0.75], [[0, TONE.snow.tint], [0.5, TONE.snow.tint], [0.8, TONE.snow.base], [1, TONE.snow.shade]]),
].join("");

// バットとボールは、遊びの中のもの（games/baseball.js）と同じ描き方（木のグラデーション・グリップテープ・
// 紺の帯／白い球に朱の縫い目、同じ色相の濃い縁）。

/** バットの形（原点がグリップエンド。右へ 98 伸びる）。 */
const BAT_SHAPE = "M3 -3.8 L34 -3.8 C47 -3.8, 55 -8.4, 67 -8.4 L89 -8.4 C94.4 -8.4, 98 -4.6, 98 0 C98 4.6, 94.4 8.4, 89 8.4 L67 8.4 C55 8.4, 47 3.8, 34 3.8 L3 3.8 Z";
const BAT = [
  oval(2.6, 0, 3.2, 6, TONE.brown.shade),
  plane(BAT_SHAPE, paint("bs-wood")),
  // 木目
  line("M58 -1.6 C70 -3.2, 82 -3.4, 94 -2.6", TONE.brown.shade, 0.8, ' opacity="0.5"'),
  line("M62 4 C73 5.2, 84 5.2, 94 4.4", TONE.brown.deep, 0.8, ' opacity="0.36"'),
  // 上の縁の光・先の丸みの影・帯
  line("M40 -4.9 C50 -5.8, 58 -6.9, 67 -6.9 L88 -6.9", TONE.brown.tint, 1.3, ' opacity="0.8"'),
  plane("M91 -8.2 C95.4 -7.4, 98 -4, 98 0 C98 4, 95.4 7.4, 91 8.2 C93.6 5.8, 94.8 3, 94.8 0 C94.8 -3, 93.6 -5.8, 91 -8.2 Z", TONE.brown.deep, ' opacity="0.45"'),
  plane("M50.4 -5.4 L53.4 -6.2 L53.4 6.2 L50.4 5.4 Z", TONE.navy.base),
  // グリップテープ
  plane("M5 -3.9 L31 -3.9 L31 3.9 L5 3.9 Z", TONE.slate.shade),
  line("M11 -3.4 L13 3.4 M18 -3.4 L20 3.4 M25 -3.4 L27 3.4", TONE.slate.deep, 0.9),
].join("");

/** ボール（原点が中心）。 */
const BALL = [
  dot(0, 0, 16.4, TONE.snow.deep),
  dot(0, 0, 15.2, paint("bs-ball")),
  plane("M13 -7.8 A 15.2 15.2 0 0 1 -7.8 13 C1.6 12.4, 11 3.8, 13 -7.8 Z", TONE.snow.shade, ' opacity="0.7"'),
  line("M-6.8 -11.6 Q 0.9 0 -6.8 11.6 M6.8 -11.6 Q -0.9 0 6.8 11.6", TONE.vermilion.base, 2.2),
  line(
    "M-6.4 -8.2 L -3.1 -7.3 M-4.8 -3.1 L -1.5 -2.6 M-4.8 3.1 L -1.5 2.6 M-6.4 8.2 L -3.1 7.3 " +
      "M6.4 -8.2 L 3.1 -7.3 M4.8 -3.1 L 1.5 -2.6 M4.8 3.1 L 1.5 2.6 M6.4 8.2 L 3.1 7.3",
    TONE.vermilion.base,
    0.9
  ),
].join("");

/** 塁（白いひし形。右下の面に影、土に落ち影）。 */
function baseBag(x, y) {
  const d = `M${x} ${y - 5.4} L${x + 6.6} ${y} L${x} ${y + 5.4} L${x - 6.6} ${y} Z`;
  return [
    plane(d, TONE.tan.shade, ' opacity="0.5" transform="translate(1.2 1.8)"'),
    plane(d, WHITE),
    plane(`M${x + 6.6} ${y} L${x} ${y + 5.4} L${x - 6.6} ${y} L${x} ${y + 2} Z`, TONE.snow.shade),
  ].join("");
}

const DIAMOND = "M180 158 L260 98 L180 40 L100 98 Z";
const HOME_PLATE = "M172.4 148.6 H187.6 V156 L180 162.8 L172.4 156 Z";

const BASEBALL_SCENE =
  `<defs>${BASEBALL_DEFS}</defs>` +
  // 芝の刈り目（ごく淡い帯）。札の端まで続く。
  Array.from({ length: 19 }, (_, index) => -906 + index * 108)
    .map((x) => plane(`M${x} -400 L${x + 54} -400 L${x - 66} 600 L${x - 120} 600 Z`, WHITE, ' opacity="0.22"'))
    .join("") +
  // 枠が絵より縦に長いときだけ見える空（フェンスの上）。ふだんは絵の外。
  band(-400, 400, TONE.navy.base) +
  // 外野のフェンス。上の縁に光、下の芝に影。
  band(0, 27, paint("bs-wall")) +
  band(2.6, 2, TONE.turf.light, ' opacity="0.55"') +
  band(27, 10, paint("bs-wall-shadow")) +
  band(26, 2.6, WHITE, ' opacity="0.9"') +
  // 内野（土）。芝との境に、右下へ落ちる影。
  `<path d="${DIAMOND}" fill="${TONE.turf.shade}" stroke="${TONE.turf.shade}" stroke-width="7" stroke-linejoin="round" opacity="0.3" transform="translate(1.6 3)"></path>` +
  `<path d="${DIAMOND}" fill="${paint("bs-dirt")}" stroke="${WHITE}" stroke-width="4" stroke-linejoin="round"></path>` +
  oval(180, 100, 14, 9.6, paint("bs-mound")) +
  box(175.6, 98.7, 8.8, 2.6, 1.2, WHITE) +
  baseBag(260, 98) +
  baseBag(180, 40.5) +
  baseBag(100, 98) +
  plane(HOME_PLATE, TONE.turf.deep, ' opacity="0.3" transform="translate(1 1.8)"') +
  plane(HOME_PLATE, WHITE) +
  plane("M187.6 152 V156 L180 162.8 L172.4 156 L180 159.4 Z", TONE.snow.shade) +
  // バット（下に影）
  `<g transform="translate(142 149) rotate(-27) scale(1.12)">` +
  plane(BAT_SHAPE, TONE.navy.deep, ' opacity="0.16" transform="translate(1.4 3.6)"') +
  BAT +
  `</g>` +
  // 飛んでいくボールと、その勢い
  line("M233 56 L250 43.5 M226 45 L245 31.5 M245 65.5 L258 56", TONE.turf.deep, 3.2, ' opacity="0.9"') +
  at(276, 31, BALL, " scale(1.1)") +
  sparkle(320, 50, 11, TONE.gold.base) +
  sparkle(304, 74, 5, WHITE);

// --- 音あそび・高い音だけ（だんだん高くなる棒・音符・上向きの矢印） -----------------------------

const HIGH_FLOOR = 152;
/** 棒: [左, 高さ, 色の段]。左から右へ高くなる。 */
const HIGH_BARS = [
  [88, 40, TONE.pink],
  [128, 58, TONE.gold],
  [168, 76, TONE.green],
  [208, 94, TONE.sky],
  [248, 112, TONE.violet],
];

const HIGH_DEFS = [
  // 棒は、左から光が当たる丸い柱。金だけは、明るい金から始めない（途中が走査の枠の黄色に見える）。
  ...HIGH_BARS.map(([, , tone], index) =>
    linearGradient(`hi-bar-${index}`, [0, 0, 1, 0], tone === TONE.gold ? [[0, tone.base], [0.5, tone.base], [1, tone.shade]] : [[0, tone.light], [0.45, tone.base], [1, tone.shade]])
  ),
  shadowGradient("hi-shadow", TONE.purple.deep, 0.3),
  linearGradient("hi-note", [0, 0, 1, 1], [[0, TONE.purple.light], [0.45, TONE.purple.base], [1, TONE.purple.shade]]),
].join("");

/** 音符（原点が玉の中心）。 */
const HIGH_NOTE = [
  plane("M6.4 -40.5 C6.4 -42.4, 8 -43.6, 9.9 -43 C21 -39.6, 28.4 -31.4, 28.6 -20 C24.4 -26.6, 18.6 -29.6, 11.8 -30 L11.8 -1.5 L6.4 -1.5 Z", paint("hi-note")),
  oval(0, 0, 11, 8, paint("hi-note"), ' transform="rotate(-22)"'),
  oval(-3.4, -2.6, 3.8, 2, WHITE, ' opacity="0.45" transform="rotate(-22 -3.4 -2.6)"'),
  line("M8 -38 L8 -8", WHITE, 1.3, ' opacity="0.35"'),
].join("");

const HIGH_SCENE =
  `<defs>${HIGH_DEFS}</defs>` +
  oval(183, HIGH_FLOOR + 1.5, 120, 6.5, paint("hi-shadow")) +
  HIGH_BARS.map(([x, height], index) => {
    const y = HIGH_FLOOR - height;
    return (
      box(x, y, 30, height, 8, paint(`hi-bar-${index}`)) +
      // 左の縁の光と、てっぺんの照り
      line(`M${x + 7} ${y + 10} V${HIGH_FLOOR - 9}`, WHITE, 3.2, ' opacity="0.36"') +
      oval(x + 15, y + 6.4, 8.6, 2.5, WHITE, ' opacity="0.3"')
    );
  }).join("") +
  // いちばん高い棒の上に、上向きの矢印
  line("M263 34.6 V15 M253.6 24 L263 13.6 L272.4 24", TONE.purple.light, 6.4) +
  line("M261.3 33 V18.6", WHITE, 1.4, ' opacity="0.4"') +
  at(309, 104, HIGH_NOTE);

// --- クレーンゲーム（箱の中のアームと、ほしの景品） ---------------------------------------------

const ARM_DEFS = [
  shadowGradient("ar-shadow", TONE.brown.deep, 0.3),
  // 箱は朱がかった橙。左上に光、右下に影を重ねる。
  linearGradient("ar-light", [0, 0, 1, 1], [[0, WHITE, 0.3], [0.42, WHITE, 0], [0.58, TONE.red.base, 0], [1, TONE.red.base, 0.34]]),
  linearGradient("ar-foot", [0, 0, 0, 1], [[0, TONE.red.light], [0.3, TONE.red.light], [1, TONE.red.base]]),
  linearGradient("ar-bezel", [0, 0, 1, 1], [[0, TONE.red.shade], [0.55, TONE.red.base], [1, TONE.red.light]]),
  linearGradient("ar-inside", [0, 0, 0, 1], [[0, TONE.navy.deep], [0.22, TONE.navy.shade], [1, TONE.navy.base]]),
  linearGradient("ar-blue", [0, 0, 0, 1], [[0, TONE.blue.light], [0.5, TONE.blue.base], [1, TONE.blue.shade]]),
  radialGradient("ar-hub", [0.36, 0.3, 0.8], [[0, TONE.blue.light], [0.55, TONE.blue.base], [1, TONE.blue.shade]]),
  linearGradient("ar-finger", [156, 0, 204, 0], [[0, TONE.snow.tint], [0.5, TONE.snow.base], [1, TONE.snow.shade]], { user: true }),
  linearGradient("sym-star", [0.1, 0, 0.9, 1], [[0, TONE.gold.base], [0.55, TONE.gold.base], [1, TONE.gold.shade]]),
].join("");

const ARM_FINGER_LEFT = "M175.4 92.4 C161.4 95.6, 155.4 108, 160.2 121 C161 123.4, 164.2 122.8, 163.8 120.2 C162.4 111.4, 165.6 103.6, 177 98.2 Z";
const ARM_FINGER_RIGHT = "M184.6 92.4 C198.6 95.6, 204.6 108, 199.8 121 C199 123.4, 195.8 122.8, 196.2 120.2 C197.6 111.4, 194.4 103.6, 183 98.2 Z";
const ARM_FINGER_MID = "M177.4 95 L182.6 95 L181.6 117.4 C181.4 120.6, 178.6 120.6, 178.4 117.4 Z";
const armFinger = (d) => `<path d="${d}" fill="${paint("ar-finger")}" stroke="${TONE.snow.deep}" stroke-width="0.9" stroke-linejoin="round"></path>`;

const ARM_SCENE =
  `<defs>${ARM_DEFS}</defs>` +
  oval(180, 164.5, 106, 8, paint("ar-shadow")) +
  box(88, 149, 184, 15, 7.5, paint("ar-foot")) +
  // 箱
  box(96, 18, 168, 140, 16, TONE.red.light) +
  box(96, 18, 168, 140, 16, paint("ar-light")) +
  line("M113 22.6 H247", WHITE, 2.4, ' opacity="0.45"') +
  // 窓（一段くぼんでいる）と、中の床
  box(105, 37, 150, 116, 11, paint("ar-bezel")) +
  box(108, 40, 144, 110, 8, paint("ar-inside")) +
  plane("M108 131 H252 V142 A8 8 0 0 1 244 150 H116 A8 8 0 0 1 108 142 Z", TONE.navy.shade) +
  line("M108.6 131 H251.4", TONE.sky.light, 1.2, ' opacity="0.55"') +
  // レールと、アームを吊る台
  box(108, 49.4, 144, 5.6, 2.8, TONE.slate.tint) +
  line("M110 50.6 H250", WHITE, 1.2, ' opacity="0.8"') +
  box(167.5, 45.6, 25, 13, 4.6, paint("ar-blue")) +
  line("M171 48.4 H189", WHITE, 1.3, ' opacity="0.5"') +
  // 軸・つけ根・3本の指
  box(177.4, 58, 5.2, 24, 1.6, TONE.orange.base) +
  box(180, 58, 2.6, 24, 1.3, TONE.orange.shade, ' opacity="0.6"') +
  armFinger(ARM_FINGER_MID) +
  armFinger(ARM_FINGER_LEFT) +
  armFinger(ARM_FINGER_RIGHT) +
  dot(180, 88, 9, paint("ar-hub")) +
  dot(177, 85, 2.4, WHITE, ' opacity="0.6"') +
  dot(174.6, 94.6, 2.3, TONE.gold.base) +
  dot(185.4, 94.6, 2.3, TONE.gold.base) +
  // 景品（床に影）
  oval(180, 147.4, 17, 3, TONE.brown.deep, ' opacity="0.2"') +
  at(180, 131.6, SYMBOL_STAR, " scale(0.98)") +
  // ガラスの照り
  plane("M118 150 L166 40 H188 L140 150 Z", WHITE, ' opacity="0.15"') +
  plane("M150 150 L198 40 H206 L158 150 Z", WHITE, ' opacity="0.1"');

// --- さかなつり（針に食いつく魚と、アタリの「！」） -----------------------------------------------

/** ゆるい波の線（絵の左右いっぱい）。y が水面の高さ。 */
function waveLine(y) {
  let d = `M-1000 ${y}`;
  for (let x = -1000; x < 1360; x += 60) d += " q15 -6 30 0 t30 0";
  return d;
}

const FISH_DEFS = [
  linearGradient("fs-water", [0, 118, 0, 196], [[0, TONE.sky.shade, 0.72], [1, TONE.sky.deep, 0.8]], { user: true }),
  linearGradient("fs-fish", [0, 0, 0, 1], [[0, TONE.orange.light], [0.45, TONE.orange.base], [1, TONE.orange.shade]]),
  linearGradient("fs-fin", [0, 0, 1, 1], [[0, TONE.orange.base], [1, TONE.orange.shade]]),
  radialGradient("fs-bang", [0.36, 0.3, 0.8], [[0, TONE.gold.base], [0.6, TONE.gold.base], [1, TONE.gold.shade]]),
].join("");

/** 魚（右向き。原点が体の中心）。 */
const FISH = [
  plane("M-46 0 C-57 -12, -69 -21, -81 -24 C-75 -11, -75 11, -81 24 C-69 21, -57 12, -46 0 Z", paint("fs-fin")),
  plane("M-16 -22 C-8 -39, 16 -40, 27 -25 C13 -29, -3 -28, -16 -22 Z", paint("fs-fin")),
  plane("M-50 0 C-34 -25, 22 -35, 56 -4 C57.6 -2.6, 57.6 0.6, 56 2 C28 31, -30 27, -50 0 Z", paint("fs-fish")),
  plane("M-44 4 C-24 23, 26 26, 52 4 C26 15, -22 15, -44 4 Z", TONE.orange.tint, ' opacity="0.8"'),
  plane("M4 7 C-3 16, -14 18, -21 13 C-13 9, -5 5, 4 7 Z", TONE.orange.shade),
  line("M25 -17 C19 -8, 19 6, 25 13", TONE.orange.shade, 1.6, ' opacity="0.7"'),
  line("M-12 -15.4 C3 -21.4, 24 -20.6, 39 -11.4", WHITE, 2.2, ' opacity="0.45"'),
  blush(27, 4.6, 5, 3),
  eye(37, -8, 5.6),
  line("M50 6 C52.4 8, 55 7.2, 56 4.6", INK, 1.5),
].join("");

const FISH_SCENE =
  `<defs>${FISH_DEFS}</defs>` +
  // 釣り糸と針（糸は、枠が縦に長くても上まで続く）
  line("M238 -400 V63", TONE.slate.light, 1.8) +
  line("M238 62 V73 C238 82.5, 227.5 84.5, 224 76.5", TONE.slate.base, 3.2) +
  line("M237.1 64 V72.4", WHITE, 1, ' opacity="0.7"') +
  // 魚（針に食いついて、水から上がったところ）
  `<g transform="translate(172 92) rotate(-8)">${FISH}</g>` +
  // 水面。上の縁は波。枠の下の端まで続く。
  plane(`${waveLine(123)} V600 H-1000 Z`, paint("fs-water")) +
  line(waveLine(130.5), WHITE, 2, ' opacity="0.34"') +
  // 上がったあとの水の輪と、しずく
  oval(158, 124.6, 30, 3.2, WHITE, ' opacity="0.6"') +
  dot(127, 112, 2.6, TONE.sky.base) +
  dot(196, 118, 2.2, TONE.sky.base) +
  dot(141, 105, 1.8, TONE.sky.base) +
  // アタリの「！」（遊びの中の合図と同じ形。色は、走査の枠の黄色を避けた金）
  dot(284, 42, 24.4, TONE.gold.shade) +
  dot(284, 42, 23, paint("fs-bang")) +
  line("M267.6 33.4 A19 19 0 0 1 280.6 23.2", CREAM.tint, 2.6, ' opacity="0.75"') +
  box(280.3, 27.6, 7.4, 19.4, 3.7, INK) +
  dot(284, 54.4, 4.2, INK);

// --- ふうせん わり（3つのふうせんと、はじけた星） ------------------------------------------------

/** ふうせん: [名前, 中心x, 中心y, 横の半径, 縦の半径, 色の段, 糸]。 */
const BALLOONS = [
  ["red", 128, 80, 28, 36, TONE.red, "M128 121 C122 137, 136 151, 130 170"],
  ["green", 188, 64, 30, 38, TONE.green, "M188 107 C194 129, 180 147, 188 170"],
  ["blue", 246, 80, 27, 35, TONE.blue, "M246 120 C240 138, 254 153, 248 170"],
];

const BALLOON_DEFS = [
  ...BALLOONS.map(([name, , , , , tone]) => radialGradient(`bl-${name}`, [0.36, 0.3, 0.8], [[0, tone.light], [0.45, tone.base], [1, tone.shade]])),
  linearGradient("bl-burst", [0.1, 0, 0.9, 1], [[0, TONE.gold.base], [0.5, TONE.gold.base], [1, TONE.gold.shade]]),
].join("");

function balloon([name, cx, cy, rx, ry, tone, string]) {
  const knot = `M${cx - 6} ${cy + ry - 1.6} L${cx + 6} ${cy + ry - 1.6} L${cx} ${cy + ry + 6.4} Z`;
  return [
    line(string, TONE.slate.base, 1.8, ' opacity="0.8"'),
    `<path d="${knot}" fill="${tone.shade}" stroke="${tone.shade}" stroke-width="1.6" stroke-linejoin="round"></path>`,
    oval(cx, cy, rx, ry, paint(`bl-${name}`)),
    // 左上の照りと、右下の縁のうすい写り
    oval(cx - rx * 0.37, cy - ry * 0.42, rx * 0.2, ry * 0.27, WHITE, ` opacity="0.62" transform="rotate(24 ${n(cx - rx * 0.37)} ${n(cy - ry * 0.42)})"`),
    line(`M${n(cx + rx * 0.52)} ${n(cy + ry * 0.7)} A${rx} ${ry} 0 0 0 ${n(cx + rx * 0.86)} ${n(cy + ry * 0.26)}`, WHITE, 2, ' opacity="0.22"'),
  ].join("");
}

/** 雲（下の縁に、うすい影）。 */
const cloud = (x, y, s) =>
  [
    oval(x, y + 3 * s, 54 * s, 13 * s, WHITE),
    oval(x - 22 * s, y - 4 * s, 22 * s, 11 * s, WHITE),
    oval(x + 12 * s, y - 8 * s, 28 * s, 14 * s, WHITE),
    oval(x + 2 * s, y + 10 * s, 44 * s, 4.6 * s, TONE.snow.shade, ' opacity="0.5"'),
  ].join("");

/** はじけた星（とがった先が6つ。原点が中心）。 */
function burstPath(outer, inner) {
  let d = "";
  for (let i = 0; i < 12; i += 1) {
    const radius = i % 2 === 0 ? outer : inner;
    const angle = -Math.PI / 2 + (i * Math.PI) / 6;
    d += `${i === 0 ? "M" : "L"}${n(radius * Math.cos(angle))} ${n(radius * Math.sin(angle))} `;
  }
  return `${d}Z`;
}

const BALLOON_SCENE =
  `<defs>${BALLOON_DEFS}</defs>` +
  cloud(62, 148, 1) +
  cloud(300, 152, 1.06) +
  BALLOONS.map(balloon).join("") +
  at(
    300,
    65,
    `<path d="${burstPath(25, 13.5)}" fill="${paint("bl-burst")}" stroke="${paint("bl-burst")}" stroke-width="2.6" stroke-linejoin="round"></path>` +
      plane(burstPath(11, 6), CREAM.tint, ' opacity="0.55" transform="translate(-2.4 -2.8)"'),
    " rotate(-14)"
  );

// --- ぬりえ（丸い紙の上の、半分ぬった ほし と、色えんぴつ） ----------------------------------------

const COLORING_DEFS = [
  linearGradient("cl-gold", [0.1, 0, 0.9, 1], [[0, TONE.gold.base], [0.5, TONE.gold.base], [1, TONE.gold.shade]]),
  linearGradient("cl-pencil", [0, -13, 0, 13], [[0, TONE.red.light], [0.4, TONE.red.base], [1, TONE.red.shade]], { user: true }),
  linearGradient("cl-wood", [0, -13, 0, 13], [[0, TONE.tan.tint], [0.5, TONE.tan.light], [1, TONE.tan.base]], { user: true }),
].join("");

/** 色えんぴつ（原点が芯の先。右へ伸びる）。 */
const PENCIL_SHAPE = "M0 0 L24 -13 H92 Q96 -13 96 -9 V9 Q96 13 92 13 H24 Z";
const PENCIL = [
  plane("M24 -13 H92 Q96 -13 96 -9 V9 Q96 13 92 13 H24 Z", paint("cl-pencil")),
  // 六角の軸: 上の面は明るく、下の面は暗い
  plane("M24 -13 H92 Q96 -13 96 -9 V-4.4 H24 Z", WHITE, ' opacity="0.16"'),
  plane("M24 4.4 H96 V9 Q96 13 92 13 H24 Z", TONE.red.deep, ' opacity="0.22"'),
  box(80, -13, 7, 26, 0, WHITE, ' opacity="0.5"'),
  plane("M92 -13 Q96 -13 96 -9 V9 Q96 13 92 13 Z", TONE.red.deep, ' opacity="0.35"'),
  // けずった木と芯。木と塗りの境は、けずり跡の丸み
  plane("M7.6 -4.1 L24 -13 Q28.4 -8.7 24 -4.4 Q28.4 0 24 4.4 Q28.4 8.7 24 13 L7.6 4.1 Z", paint("cl-wood")),
  `<path d="M0.6 0 L7.6 -4.1 V4.1 Z" fill="${TONE.red.shade}" stroke="${TONE.red.shade}" stroke-width="1" stroke-linejoin="round"></path>`,
].join("");

const STAR_RIGHT_HALF = "M0 -58 L14.69 -20.23 L55.16 -17.92 L23.78 7.73 L34.09 46.92 L0 25 Z";

const COLORING_SCENE =
  `<defs>${COLORING_DEFS}</defs>` +
  // 丸い紙（遊びの中の丸い枠と同じ形）
  dot(192, 95.6, 76.6, TONE.brown.deep, ' opacity="0.1"') +
  `<circle cx="192" cy="92" r="76" fill="${WHITE}" stroke="${CREAM.shade}" stroke-width="1.2" stroke-opacity="0.7"></circle>` +
  // ほし: 左はまだ白、右はぬったところ。線は、ぬりえの線画
  at(
    192,
    95,
    plane(starPath(58, 25), WHITE) +
      plane(STAR_RIGHT_HALF, paint("cl-gold")) +
      line("M17.4 -15.6 L45 -14.2", CREAM.tint, 2.2, ' opacity="0.6"') +
      `<path d="${starPath(58, 25)}" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linejoin="round"></path>`
  ) +
  // 色えんぴつ（紙に影）
  `<g transform="translate(233 91) rotate(-45)">` +
  plane(PENCIL_SHAPE, TONE.navy.deep, ' opacity="0.13" transform="translate(-1 5.4)"') +
  PENCIL +
  `</g>` +
  sparkle(96, 142, 13, TONE.sky.base);

// --- 学ぶ・伝える（ロビーの札と、コーナーの中の3枚） ----------------------------------------------

/**
 * 札いっぱいの地の色（淡い色を、札の色の上に重ねる）。コーナーの中の3枚は、札の色が同じ（homeTheme.js の
 * learn）なので、地の色で描き分ける。枠が絵より縦にも横にも長くなるので、絵の外まで広げて塗る。
 */
const ground = (color, opacity) => `<rect x="-1000" y="-400" width="2360" height="1000" fill="${color}" opacity="${opacity}"></rect>`;

/** 白い札の面（左上から右下へ、ごくわずかに暗くなる）。 */
const CARD_FACE = linearGradient("card", [0, 0, 1, 1], [[0, WHITE], [0.6, WHITE], [1, TONE.snow.base]]);

/** 白い面（札・吹き出し）。右下に落ち影。淡い地の上なので、同じ色相の細い縁を1本。 */
const whiteShape = (shape) =>
  shape(`fill="${TONE.navy.deep}" opacity="0.15" transform="translate(2 5)"`) +
  shape(`fill="${paint("card")}" stroke="${TONE.snow.deep}" stroke-width="1.1" stroke-opacity="0.8"`);
const whiteCard = (x, y, w, h, r) => whiteShape((attrs) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" ${attrs}></rect>`);
const whitePath = (d) => whiteShape((attrs) => `<path d="${d}" ${attrs}></path>`);

const LEARN_DEFS = [
  CARD_FACE,
  linearGradient("ln-green", [0, 0, 1, 1], [[0, TONE.mint.light], [1, TONE.green.light]]),
  linearGradient("ln-sky", [0, 0, 1, 1], [[0, TONE.sky.light], [0.5, TONE.sky.base], [1, TONE.sky.shade]]),
  radialGradient("ln-orange", [0.36, 0.3, 0.8], [[0, TONE.orange.light], [0.5, TONE.orange.base], [1, TONE.orange.shade]]),
  linearGradient("ln-tri", [0, 0, 1, 1], [[0, TONE.green.light], [0.4, TONE.green.base], [1, TONE.green.shade]]),
  linearGradient("ln-bubble", [0, 0, 0, 1], [[0, TONE.orange.light], [0.6, TONE.orange.light], [1, TONE.orange.base]]),
].join("");

const LEARN_BUBBLE = "M236 14 H290 A14 14 0 0 1 304 28 V46 A14 14 0 0 1 290 60 H252 L231 73 L237 60 H236 A14 14 0 0 1 222 46 V28 A14 14 0 0 1 236 14 Z";

const LEARN_SCENE =
  `<defs>${LEARN_DEFS}</defs>` +
  // 左の札（緑の地に、橙の まる）
  `<g transform="rotate(-10 144 100)">` +
  box(98, 45, 96, 120, 12, TONE.navy.deep, ' opacity="0.12"') +
  box(96, 40, 96, 120, 12, paint("ln-green")) +
  line("M109 45.6 H179", WHITE, 2, ' opacity="0.45"') +
  dot(144, 100, 23, paint("ln-orange")) +
  oval(136.4, 90.6, 5, 7.6, WHITE, ' opacity="0.5" transform="rotate(26 136.4 90.6)"') +
  `</g>` +
  // 右の札（空色の縁の白い札に、緑の さんかく）
  `<g transform="rotate(8 208 104)">` +
  box(162, 49, 96, 120, 12, TONE.navy.deep, ' opacity="0.13"') +
  box(160, 44, 96, 120, 12, paint("ln-sky")) +
  line("M173 48.4 H243", WHITE, 1.8, ' opacity="0.5"') +
  box(168, 52, 80, 104, 8, paint("card")) +
  `<path d="M208 79 L230.4 121.6 H185.6 Z" fill="${paint("ln-tri")}" stroke="${paint("ln-tri")}" stroke-width="3.4" stroke-linejoin="round"></path>` +
  line("M206.4 86.4 L192.4 113", WHITE, 2, ' opacity="0.4"') +
  `</g>` +
  // 吹き出し（伝える）
  plane(LEARN_BUBBLE, TONE.navy.deep, ' opacity="0.1" transform="translate(1.6 4)"') +
  plane(LEARN_BUBBLE, paint("ln-bubble")) +
  line("M238 18.6 H288", WHITE, 1.8, ' opacity="0.45"') +
  dot(246, 37, 5, WHITE) +
  dot(263, 37, 5, WHITE) +
  dot(280, 37, 5, WHITE);

// どれかな？（りんご と「？」の札）

const MATCH_DEFS = [
  CARD_FACE,
  radialGradient("lm-apple", [0.36, 0.3, 0.8], [[0, TONE.vermilion.light], [0.5, TONE.vermilion.base], [1, TONE.vermilion.shade]]),
  linearGradient("lm-leaf", [0, 0, 1, 1], [[0, TONE.green.light], [1, TONE.green.base]]),
  linearGradient("lm-q", [0, 0, 1, 1], [[0, TONE.blue.light], [0.4, TONE.blue.base], [1, TONE.blue.shade]]),
].join("");

const APPLE = "M116 77.4 C106 69, 87 73, 87 97 C87 116, 100 128, 109.6 128 C112.8 128, 114.4 126.6, 116 126.6 C117.6 126.6, 119.2 128, 122.4 128 C132 128, 145 116, 145 97 C145 73, 126 69, 116 77.4 Z";

const MATCH_SCENE =
  `<defs>${MATCH_DEFS}</defs>` +
  ground(TONE.brown.deep, 0.34) +
  `<g transform="rotate(-8 116 92)">${whiteCard(70, 36, 92, 112, 14)}</g>` +
  // りんご（へたのくぼみ・へた・葉・左上の照り）
  plane(APPLE, paint("lm-apple")) +
  oval(116, 79.4, 7, 2.4, TONE.vermilion.shade, ' opacity="0.55"') +
  line("M116 79 C116 72, 118 66.6, 121.4 62.6", TONE.brown.shade, 3.4) +
  plane("M121.4 65.4 C127 55.4, 138.6 54.6, 143 58.6 C139 66.6, 129 69.4, 121.4 65.4 Z", paint("lm-leaf")) +
  oval(102.4, 91, 5.2, 9, WHITE, ' opacity="0.45" transform="rotate(18 102.4 91)"') +
  `<g transform="rotate(7 242 92)">${whiteCard(196, 36, 92, 112, 14)}</g>` +
  // 「？」
  line("M226 78 C226 60, 258 60, 258 78 C258 92, 242 94, 242 108", paint("lm-q"), 9.4) +
  line("M229.6 71.4 C231.6 64.8, 238 61.8, 244.6 62.8", WHITE, 2, ' opacity="0.4"') +
  dot(242, 126, 6.2, TONE.blue.base) +
  dot(240.2, 124.2, 1.8, WHITE, ' opacity="0.45"');

// 伝える（吹き出しに ○ と ×）

const VOCA_DEFS = [
  CARD_FACE,
  linearGradient("lv-yes", [0, 0, 1, 1], [[0, TONE.green.light], [0.4, TONE.green.base], [1, TONE.green.shade]]),
  linearGradient("lv-no", [0, 0, 1, 1], [[0, TONE.vermilion.light], [0.4, TONE.vermilion.base], [1, TONE.vermilion.shade]]),
].join("");

const VOCA_SCENE =
  `<defs>${VOCA_DEFS}</defs>` +
  ground(TONE.navy.base, 0.48) +
  whitePath("M60 40 H170 A16 16 0 0 1 186 56 V104 A16 16 0 0 1 170 120 H96 L74 142 L78 120 H60 A16 16 0 0 1 44 104 V56 A16 16 0 0 1 60 40 Z") +
  `<circle cx="115" cy="80" r="24" fill="none" stroke="${paint("lv-yes")}" stroke-width="9.4"></circle>` +
  line("M96.2 71.4 A20.6 20.6 0 0 1 109.6 60.2", WHITE, 2, ' opacity="0.45"') +
  whitePath("M190 52 H300 A16 16 0 0 1 316 68 V116 A16 16 0 0 1 300 132 H282 L286 154 L264 132 H190 A16 16 0 0 1 174 116 V68 A16 16 0 0 1 190 52 Z") +
  line("M227 74 L263 110 M263 74 L227 110", paint("lv-no"), 9.4) +
  line("M228.4 72.8 L239.6 84", WHITE, 2, ' opacity="0.4"');

// 文字を えらぶ（「あ」「い」の札。字は sceneArtFor が、表記に合わせて A・B に替える）

const LETTERS_SCENE =
  `<defs>${CARD_FACE}</defs>` +
  ground(TONE.purple.deep, 0.36) +
  `<g transform="rotate(-6 126 88)">${whiteCard(78, 34, 96, 108, 14)}</g>` +
  `<text x="126" y="112" text-anchor="middle" font-size="68" font-weight="800" fill="${TONE.purple.shade}" transform="rotate(-6 126 88)">あ</text>` +
  `<g transform="rotate(6 234 88)">${whiteCard(186, 34, 96, 108, 14)}</g>` +
  `<text x="234" y="112" text-anchor="middle" font-size="68" font-weight="800" fill="${TONE.blue.base}" transform="rotate(6 234 88)">い</text>`;

/** ホームのサムネイルと遊びかたカードの背景（viewBox 360x176 / 360x200）。 */
export const SCENE_ART = {
  pop: {
    viewBox: "0 0 360 176",
    // 地は札の色（homeTheme.js の thumb）と同じ1色のまま。絵を枠に収めたときの余白と継ぎ目にならない。
    body:
      `<rect x="0" y="0" width="360" height="176" fill="${TONE.navy.shade}"></rect>` +
      `<svg x="112" y="20" width="150" height="120" viewBox="0 0 300 240">${DOLPHIN_BODY}</svg>` +
      sparkle(88, 50, 13, TONE.gold.light) +
      sparkle(276, 38, 9, WHITE) +
      sparkle(268, 126, 7, TONE.pink.light),
  },
  reel: { viewBox: "0 0 360 176", body: REEL_SCENE },
  high: { viewBox: "0 0 360 176", body: HIGH_SCENE },
  arm: { viewBox: "0 0 360 176", body: ARM_SCENE },
  fish: { viewBox: "0 0 360 176", body: FISH_SCENE },
  learn: { viewBox: "0 0 360 176", body: LEARN_SCENE },
  balloon: { viewBox: "0 0 360 176", body: BALLOON_SCENE },
  coloring: { viewBox: "0 0 360 176", body: COLORING_SCENE },
  baseball: { viewBox: "0 0 360 176", body: BASEBALL_SCENE },
  learnMatch: { viewBox: "0 0 360 176", body: MATCH_SCENE },
  learnVoca: { viewBox: "0 0 360 176", body: VOCA_SCENE },
  learnLetters: { viewBox: "0 0 360 176", body: LETTERS_SCENE },
  reelOne: { viewBox: "0 0 360 200", body: REEL_ONE_SCENE },
  reelThree: { viewBox: "0 0 360 200", body: REEL_THREE_SCENE },
};

/**
 * 札の絵を、表記に合わせて引く。字の入った絵は「文字を えらぶ」の2枚の札（あ・い）だけで、
 * 表記が日本語でないときは、その課題と同じアルファベット（A・B）にする。ほかの絵は言語で変わらない。
 * @param {string} name SCENE_ART の名前
 * @param {string} [mode] 表記（"ruby" / "en" / 足した言語）
 */
export function sceneArtFor(name, mode) {
  const art = SCENE_ART[name];
  if (!art || !mode || languageOfMode(mode) === "ja" || name !== "learnLetters") return art;
  return { ...art, body: art.body.replace(">あ</text>", ">A</text>").replace(">い</text>", ">B</text>") };
}

/**
 * 絵1枚を <svg> に組む。
 *
 * 絵は飾りなので常に aria-hidden。同じ意味は、タイルの名前や
 * 読み上げの文で別に伝えている。
 *
 * @param {{viewBox: string, body: string}} art
 * @param {{className?: string, slice?: boolean}} [options]
 *   slice=true は枠いっぱいに敷く（はみ出しを切る）。既定は絵を全部見せる
 *   （meet）。場面の絵は地を塗らず、タイル側が --tile-thumb で地の色を
 *   敷くので、余白が出ても継ぎ目にならない。背の低いタイルで
 *   slice にすると、イルカが背びれしか見えなくなった。
 */
export function artSvg(art, { className = "", slice = false } = {}) {
  if (!art) return "";
  const ratio = slice ? "xMidYMid slice" : "xMidYMid meet";
  const cls = className ? ` class="${className}"` : "";
  return `<svg${cls} viewBox="${art.viewBox}" preserveAspectRatio="${ratio}" aria-hidden="true" focusable="false">${uniqueIds(art.body)}</svg>`;
}
