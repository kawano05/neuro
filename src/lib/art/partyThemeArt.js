// =====================================================================
// art/partyThemeArt.js — 遊びごとのお祝いの絵（src/lib/partyThemes.js の欄の名前から描く）
//
//   びんにたまるもの … 星（押すと 出てくる）・ふうせん・絵の具・ボール・リールの絵がら・アームの景品・魚・音符
//   観客            … 魚（海）・小鳥（空）・クレヨン（アトリエ）・応援団（スタジアム）。はじめの遊びだけ
//   パレード        … 動物と魚・ふうせん・クレヨン・ジェット風船・絵がら・景品・魚・音符
//   見せ場          … くす玉（ふうせん。art/kusudamaArt.js）・金の札（ぬりえの額縁）
// リールの絵がら・景品・魚は、その遊びの絵（slotWorldArt・craneWorldArt・fishingWorldArt）を
// そのまま使う。遊んでいたものが、お祝いにも出てくるように。
//
// 描き方（art/artKit.js・art/palette.js）:
//   - 黒い輪郭線は使わない。光は左上から。形は、面の明るさの差で見せる。
//   - びんの中身（viewBox 24x24）は、びんに何十個も並び、飛ぶあいだは回る。グラデーションを使わず、
//     右下の厚み・本体・光の、2〜3枚の面だけで描く（古い iPad で重くしない）。
//   - 観客（120x80）も面の重ねで描く。パレードと見せ場の大きな絵（ふうせん・ジェット風船・金の札）は、
//     グラデーションも使う。その id は、絵を組むたびに別の名前にする（uniqueIds）。
//   - 色は、遊びの型の表（partyThemes.js）から1つだけ受け取り、その色の明るい面・影の面を
//     パレットから引く（art/partyArt.js の toneOf）。
//   - 黄色（#FFC83D）は走査の枠だけに使うので、ここでは使わない。金色の光は、白ではなく橙がかった
//     生成りを重ねる（金の上に白を薄く重ねると、その途中が走査の枠の黄色とほぼ同じ色になる）。
// =====================================================================

import { BALLOON_ART, POP_ANIMALS, artSvg } from "./hakkiriArt.js";
import { cranePrizeSvg } from "./craneWorldArt.js";
import { fishingCatchSvg } from "./fishingWorldArt.js";
import { slotSymbolSvg } from "./slotWorldArt.js";
import { JAR_SLOTS, PARTY_FANS, STAR_COLORS, fishSvg, jarSvg, starSvg, toneOf } from "./partyArt.js";
import { partyThemeFor } from "../partyThemes.js";
import { BLUSH, CREAM, INK, SKIN, TONE, WHITE } from "./palette.js";
import { blush, eye, linearGradient, paint, radialGradient, uniqueIds, withRim } from "./artKit.js";

function svg(viewBox, body, extra = "") {
  return `<svg viewBox="${viewBox}"${extra} aria-hidden="true" focusable="false">${body}</svg>`;
}

// --- びんにたまるもの（viewBox 24x24） -------------------------------------

/** 小さなふうせん。 */
export function balloonItemSvg(color) {
  const tone = toneOf(color);
  return svg(
    "0 0 24 24",
    `<path d="M12 19.8 Q 10.4 21.7 12.6 23.6" fill="none" stroke="${TONE.slate.base}" stroke-width="1.2" stroke-linecap="round"/>` +
      `<ellipse cx="12.2" cy="9.9" rx="7.7" ry="8.9" fill="${tone.shade}"/>` +
      `<path d="M10.5 18 L 13.7 18 L 12.1 20.4 Z" fill="${tone.shade}"/>` +
      `<ellipse cx="11.6" cy="9.3" rx="6.9" ry="8.1" fill="${tone.base}"/>` +
      `<ellipse cx="9.1" cy="6.3" rx="1.6" ry="2.7" transform="rotate(24 9.1 6.3)" fill="${WHITE}" opacity="0.7"/>`
  );
}

/** 絵の具のしずく。 */
export function paintItemSvg(color) {
  const tone = toneOf(color);
  return svg(
    "0 0 24 24",
    `<path d="M12.3 2.4 C 12.3 2.4 4.5 11.2 4.5 15.6 A 7.8 7.8 0 0 0 20.1 15.6 C 20.1 11.2 12.3 2.4 12.3 2.4 Z" fill="${tone.shade}"/>` +
      `<path d="M11.8 3 C 11.8 3 4.9 11 4.9 15 A 6.9 6.9 0 0 0 18.7 15 C 18.7 11 11.8 3 11.8 3 Z" fill="${tone.base}"/>` +
      `<path d="M8 14.4 Q 8.2 17.2 10.5 18.3" fill="none" stroke="${WHITE}" stroke-width="1.5" stroke-linecap="round" opacity="0.72"/>`
  );
}

/** 野球のボール（白い玉は淡い地に溶けるので、同じ色相の濃い縁を右下に出す）。 */
export function ballItemSvg() {
  return svg(
    "0 0 24 24",
    `<circle cx="12.2" cy="12.3" r="9.8" fill="${TONE.snow.deep}"/>` +
      `<circle cx="11.8" cy="11.9" r="9" fill="${WHITE}"/>` +
      `<path d="M19.96 8.1 A 9 9 0 0 1 8 20.06 A 11.6 11.6 0 0 0 19.96 8.1 Z" fill="${TONE.snow.shade}"/>` +
      `<path d="M6.5 5.6 Q 9.8 11.9 6.5 18.2 M17.1 5.6 Q 13.8 11.9 17.1 18.2" fill="none" stroke="${TONE.vermilion.base}" stroke-width="1.4" stroke-dasharray="1.7 1.3"/>`
  );
}

/** 音符（8分音符）。 */
export function noteSvg(color) {
  const tone = toneOf(color);
  return svg(
    "0 0 24 24",
    // はた（下の面が影）
    `<path d="M13.2 2.6 Q 20.6 5 19.6 11.8 Q 17.8 8.6 13.2 8.4 Z" fill="${tone.shade}"/>` +
      `<path d="M13.2 2.6 Q 19.6 4.7 19.5 9.4 Q 17 6.9 13.2 6.7 Z" fill="${tone.base}"/>` +
      // 棒
      `<path d="M13.3 16.6 V 3.5" fill="none" stroke="${tone.base}" stroke-width="2.7" stroke-linecap="round"/>` +
      // 玉
      `<ellipse cx="9.1" cy="17.8" rx="5.3" ry="3.9" transform="rotate(-22 9.1 17.8)" fill="${tone.shade}"/>` +
      `<ellipse cx="8.6" cy="17.2" rx="4.8" ry="3.5" transform="rotate(-22 8.6 17.2)" fill="${tone.base}"/>` +
      `<ellipse cx="7.3" cy="16" rx="1.9" ry="1" transform="rotate(-22 7.3 16)" fill="${tone.light}"/>`
  );
}

const SLOT_SYMBOLS = ["circle", "star", "fish", "flower", "bird", "square"];
const CRANE_PRIZES = ["prize-bear", "prize-rabbit", "prize-star"];
const FISH_KINDS = ["small", "medium", "large"];

/** びんの中身の絵（item の名前 → index 番目の絵）。 */
const ITEM_ART = {
  star: (index) => starSvg(STAR_COLORS[index % STAR_COLORS.length]),
  balloon: (index, colors) => balloonItemSvg(colors[index % colors.length]),
  paint: (index, colors) => paintItemSvg(colors[index % colors.length]),
  ball: () => ballItemSvg(),
  symbol: (index) => slotSymbolSvg(SLOT_SYMBOLS[index % SLOT_SYMBOLS.length]),
  prize: (index) => cranePrizeSvg(CRANE_PRIZES[index % CRANE_PRIZES.length]),
  fish: (index, colors) => fishSvg(colors[index % colors.length]),
  note: (index, colors) => noteSvg(colors[index % colors.length]),
};

/** その遊びの、びんに入る index 番目のもの（型が無ければ星）。 */
export function themeItemSvg(themeId, index) {
  const look = partyThemeFor(themeId) ?? partyThemeFor("pop");
  return (ITEM_ART[look.item] ?? ITEM_ART.star)(index, look.itemColors);
}

/** びん1つぶんの中身の印（index 番目の置き場に、その遊びの絵）。 */
export function jarItemHtml(themeId, index) {
  const slot = JAR_SLOTS[index];
  return `<span class="party-item" style="left:${slot.left.toFixed(2)}%;top:${slot.top.toFixed(2)}%">${themeItemSvg(themeId, index)}</span>`;
}

/** びんの中身（先頭から count 個）。 */
export function jarItemsHtml(count, themeId = "pop") {
  return JAR_SLOTS.slice(0, count)
    .map((_, index) => jarItemHtml(themeId, index))
    .join("");
}

/** 中身の入ったびん1つ（けっかの「きょうの びん」の並び。その日の遊びをまたぐので星）。 */
export function miniJarHtml() {
  return `<span class="party-mini-jar">${jarSvg()}<span class="party-jar-items">${jarItemsHtml(15)}</span></span>`;
}

// --- 観客（viewBox 120x80。左向き。はじめの遊びのおおさわぎ） -------------------

/** 小鳥（ふうせんの空）。丸い体に、暗い色の翼と尾、だいだいの くちばし。 */
export function birdSvg(color) {
  const tone = toneOf(color);
  const beak = TONE.orange;
  return svg(
    "0 0 120 80",
    // 尾・足
    `<path d="M84 44 C 94 36, 106 32, 116 31 C 114 40, 113 50, 115 58 C 104 58, 93 55, 86 52 Z" fill="${tone.shade}"/>` +
      `<path d="M96 45 L 109 40 M97 49 L 110 49.6" fill="none" stroke="${tone.deep}" stroke-width="1.7" stroke-linecap="round" opacity="0.5"/>` +
      `<path d="M50 70 V 77.6 M46.4 78 H 54 M66 70 V 77.6 M62.4 78 H 70" fill="none" stroke="${beak.shade}" stroke-width="2.6" stroke-linecap="round"/>` +
      // 頭の毛・体
      `<path d="M51 18 C 50.4 10, 56 6.4, 61 8.6 C 58 11, 57.4 14.6, 58.4 18 Z" fill="${tone.shade}"/>` +
      `<path d="M26 46 C 26 28, 42 16, 60 16 C 80 16, 95 30, 95 47 C 95 62, 80 74, 60 74 C 41 74, 26 63, 26 46 Z" fill="${tone.base}"/>` +
      // おなかの淡い面と、下の影
      `<ellipse cx="50" cy="58.6" rx="19.6" ry="12.6" fill="${tone.tint}" opacity="0.7"/>` +
      `<path d="M36.6 65 C 48 73.4, 70 74.6, 84 64.6 C 78 71, 69 74, 60 74 C 51 74, 43 70.6, 36.6 65 Z" fill="${tone.shade}" opacity="0.6"/>` +
      // 翼
      `<path d="M56 44 C 64 33, 80 32, 91 42 C 86 55, 72 61, 60 56 C 57 52.4, 55.6 48, 56 44 Z" fill="${tone.shade}"/>` +
      `<path d="M65 51.6 q 5.4 3.6 11.4 1.4 M69 45 q 5.4 3.2 11 1" fill="none" stroke="${tone.deep}" stroke-width="1.6" stroke-linecap="round" opacity="0.5"/>` +
      // 頭の光
      `<path d="M35.6 28.6 C 41.6 21.6, 50 19, 58 19.8" fill="none" stroke="${tone.light}" stroke-width="3.6" stroke-linecap="round"/>` +
      // くちばし（上が明るく、下が影）
      `<path d="M29.6 39.4 L 10.4 46 L 29.6 47.4 Z" fill="${beak.base}"/>` +
      `<path d="M29.6 47.4 L 10.4 46 L 28.6 52.6 Z" fill="${beak.shade}"/>` +
      // 目・ほっぺ
      `<circle cx="41" cy="36.6" r="7.2" fill="${WHITE}"/>` +
      eye(40.6, 37, 4.7) +
      `<ellipse cx="45.6" cy="50.6" rx="5" ry="3.2" fill="${tone.tint}" opacity="0.8"/>`
  );
}

/**
 * クレヨン（ぬりえのアトリエ。顔つき）。丸い軸に、紙の札。先は右。
 * 札は、軸の上下の縁より内側に収める（ぬりえの明るい地は札と同じ生成りなので、縁まで札にすると
 * クレヨンの形が地に溶ける）。
 */
export function crayonSvg(color) {
  const tone = toneOf(color);
  return svg(
    "0 0 120 80",
    // 軸（上の光の帯・下の影の帯）
    `<path d="M17 24 H 86 V 56 H 17 Q 8 56 8 40 Q 8 24 17 24 Z" fill="${tone.base}"/>` +
      `<rect x="13.6" y="27" width="72.4" height="4.6" rx="2.3" fill="${tone.light}"/>` +
      `<path d="M9.4 46.6 H 86 V 56 H 17 Q 10.8 56 9.4 46.6 Z" fill="${tone.shade}" opacity="0.6"/>` +
      // 肩と先
      `<path d="M86 24 L 92 26.6 V 53.4 L 86 56 Z" fill="${tone.shade}"/>` +
      `<path d="M92 26.6 L 114 40 L 92 53.4 Z" fill="${tone.base}"/>` +
      `<path d="M92 26.6 L 114 40 L 92 35.6 Z" fill="${tone.light}"/>` +
      `<path d="M92 44.6 L 114 40 L 92 53.4 Z" fill="${tone.shade}" opacity="0.7"/>` +
      `<path d="M106.4 35.4 L 114 40 L 106.4 44.6 Q 104.4 40 106.4 35.4 Z" fill="${tone.deep}"/>` +
      // 紙の帯
      `<rect x="27" y="26.6" width="48" height="26.8" rx="3" fill="${tone.shade}"/>` +
      `<rect x="28.4" y="27.8" width="45.2" height="24.4" rx="2.2" fill="${CREAM.light}"/>` +
      `<path d="M28.4 45.6 H 73.6 V 50 Q 73.6 52.2 71.4 52.2 H 30.6 Q 28.4 52.2 28.4 50 Z" fill="${CREAM.shade}" opacity="0.6"/>` +
      // 顔
      eye(44.6, 36.6, 3.6) +
      eye(58.6, 36.6, 3.6) +
      `<path d="M45.8 43.4 q 5.8 5 11.6 0" fill="none" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/>` +
      blush(38.2, 44, 3.3, 2.2, { opacity: 0.7 }) +
      blush(65, 44, 3.3, 2.2, { opacity: 0.7 })
  );
}

/** 応援団（スタジアム。帽子とメガホン）。 */
export function fanSvg(color) {
  const tone = toneOf(color);
  const hair = TONE.brown;
  return svg(
    "0 0 120 80",
    // メガホン（口は右。上の面が明るく、下の面が影。先に白い縁と、中の暗い面）
    `<path d="M70 44.6 L 108 27 V 73 L 70 55.4 Z" fill="${tone.base}"/>` +
      `<path d="M70 44.6 L 108 27 V 38 L 70 48.4 Z" fill="${tone.light}"/>` +
      `<path d="M70 52 L 108 61 V 73 L 70 55.4 Z" fill="${tone.shade}" opacity="0.75"/>` +
      `<path d="M96 32.6 L 101 30.2 V 69.8 L 96 67.4 Z" fill="${WHITE}" opacity="0.85"/>` +
      `<ellipse cx="108.6" cy="50" rx="6" ry="23.4" fill="${TONE.snow.base}"/>` +
      `<ellipse cx="109.4" cy="50" rx="3.6" ry="19.6" fill="${tone.deep}"/>` +
      `<rect x="64.6" y="44" width="7" height="12" rx="2.4" fill="${TONE.snow.shade}"/>` +
      // 顔（右下に影）と耳・髪
      `<circle cx="66" cy="51" r="4.8" fill="${SKIN.base}"/>` +
      `<path d="M18.6 50 Q 15.6 42 19 38 H 65 Q 68.4 42 65.4 50 Z" fill="${hair.shade}"/>` +
      `<circle cx="42" cy="48.6" r="24.6" fill="${SKIN.base}"/>` +
      `<path d="M65.6 41.6 A 24.6 24.6 0 0 1 26 67.4 A 29 29 0 0 0 65.6 41.6 Z" fill="${SKIN.shade}" opacity="0.6"/>` +
      // 帽子（山・右の影・左上の光・てっぺんのボタン）と、つば、つばの落ち影
      `<path d="M17.4 42.6 Q 18 18 42 18 Q 66 18 66.6 42.6 Z" fill="${tone.base}"/>` +
      `<path d="M42 18 Q 66 18 66.6 42.6 H 53 Q 53.4 27 42 18 Z" fill="${tone.shade}" opacity="0.75"/>` +
      `<path d="M23.6 34.6 Q 26.6 24.6 37 21" fill="none" stroke="${tone.light}" stroke-width="3" stroke-linecap="round"/>` +
      `<circle cx="42" cy="18.4" r="3" fill="${tone.shade}"/>` +
      `<path d="M20 43.4 Q 33 41.4 47 45.6 L 47 48.6 Q 33 45 20.6 46.6 Z" fill="${SKIN.deep}" opacity="0.4"/>` +
      `<path d="M4 46 Q 6 39.6 19 39.2 L 47 41.4 Q 48.4 43.4 47 45.6 Q 26 43 7 48.4 Q 4.4 48.4 4 46 Z" fill="${tone.shade}"/>` +
      `<path d="M8 43.4 Q 12 41.2 20 41" fill="none" stroke="${tone.light}" stroke-width="1.6" stroke-linecap="round" opacity="0.8"/>` +
      // 顔（笑った目・開けた口・ほっぺ）
      `<path d="M29.6 53.4 q 4 -5 8 0 M44 53.4 q 4 -5 8 0" fill="none" stroke="${INK}" stroke-width="2.8" stroke-linecap="round"/>` +
      `<path d="M36 59.6 q 5 9 10 0 Z" fill="${TONE.pink.deep}"/>` +
      `<path d="M38.4 63.4 q 2.6 2.4 5.2 0 q -2.6 -1.6 -5.2 0 Z" fill="${TONE.pink.light}"/>` +
      blush(28.6, 59, 4.2, 2.7, { color: BLUSH, opacity: 0.6 }) +
      blush(54, 59, 4.2, 2.7, { color: BLUSH, opacity: 0.6 })
  );
}

const CROWD_ART = { fish: fishSvg, bird: birdSvg, crayon: crayonSvg, fan: fanSvg };

/** 観客1人ぶんの絵（型の crowd。無ければ空）。 */
export function crowdSvg(kind, color) {
  return CROWD_ART[kind]?.(color) ?? "";
}

// --- パレード ------------------------------------------------------------

/**
 * 空へ上がるふうせん（viewBox 120x190）。ふうせん わり の絵（art/beginnerArt.js の BALLOON_ART）を、
 * そのまま色を付けて使う。遊びでは CSS が色を塗るので、ここでは色の面（class が balloon-body）に
 * 色を直に書く。
 */
export function paradeBalloonSvg(color) {
  return svg(BALLOON_ART.viewBox, uniqueIds(BALLOON_ART.body.replaceAll('class="balloon-body"', `fill="${color}"`)));
}

/** ジェット風船（スタジアムの応援で空へ飛ばす細長いふうせん。viewBox 40x160）。 */
export function jetBalloonSvg(color) {
  const tone = toneOf(color);
  return svg(
    "0 0 40 160",
    uniqueIds(
      `<defs>${linearGradient("jet", [0, 0, 1, 0], [[0, tone.base], [0.5, tone.base], [1, tone.shade]])}</defs>` +
        `<path d="M20 4 C 31.6 4 33.6 30 32.6 70 C 31.6 110 27.6 134 22.4 146 L 17.6 146 C 12.4 134 8.4 110 7.4 70 C 6.4 30 8.4 4 20 4 Z" fill="${paint("jet")}"/>` +
        // 下の口（吹き口）
        `<path d="M17.4 145.4 H 22.6 L 24 153.6 Q 20 155.8 16 153.6 Z" fill="${tone.shade}"/>` +
        `<ellipse cx="20" cy="145.8" rx="3.3" ry="1.2" fill="${tone.deep}" opacity="0.6"/>` +
        // 光
        `<path d="M13.6 18 Q 11.6 58 13.4 104" fill="none" stroke="${WHITE}" stroke-width="3.4" stroke-linecap="round" opacity="0.6"/>` +
        `<path d="M27.6 32 Q 28.6 64 27 98" fill="none" stroke="${WHITE}" stroke-width="1.2" stroke-linecap="round" opacity="0.3"/>`
    )
  );
}

// パレードの色。紫は、台の紫（#990099）ではなくパレットの紫。
const PARADE_COLORS = [TONE.red.base, TONE.green.base, TONE.blue.base, TONE.gold.base, TONE.magenta.base, TONE.sky.base, TONE.purple.base, TONE.pink.base];

/**
 * パレードに出るもの（{html, fish}）。押すと 出てくる は元のまま（動物と観客の魚）。ほかは、その遊びの
 * 絵が出てくる。魚（fish）のほかは、絵の下に白いふちの組を敷く（art/artKit.js の withRim。出すのは
 * theme-hakkiri.css の .party-parade-item .art-rim）。魚は、絵そのものがふちを持つか、海の上で
 * そのまま見えるので、敷かない。
 */
export function paradeItems(themeId) {
  const look = partyThemeFor(themeId) ?? partyThemeFor("pop");
  const plain = (html) => ({ html: withRim(html), fish: false });
  switch (look.id) {
    case "balloon":
      return PARADE_COLORS.map((color) => plain(paradeBalloonSvg(color)));
    case "coloring":
      return PARADE_COLORS.slice(0, 7).map((color) => plain(crayonSvg(color)));
    case "baseball":
      return [...PARADE_COLORS, ...PARADE_COLORS].map((color) => plain(jetBalloonSvg(color)));
    case "slot":
      return [...SLOT_SYMBOLS, ...SLOT_SYMBOLS].map((id) => plain(slotSymbolSvg(id)));
    case "crane":
      return [...CRANE_PRIZES, ...CRANE_PRIZES].map((id) => plain(cranePrizeSvg(id)));
    case "fishing":
      return [...FISH_KINDS, ...FISH_KINDS].map((kind) => ({ html: fishingCatchSvg(kind), fish: true }));
    case "gonogo":
      return PARADE_COLORS.map((color) => plain(noteSvg(color)));
    default:
      return [
        ...POP_ANIMALS.map((animal) => plain(artSvg(animal))),
        ...PARTY_FANS.map((fan) => ({ html: fishSvg(fan.color), fish: true })),
      ];
  }
}

// --- 見せ場 ---------------------------------------------------------------

// くす玉（ふうせん わり）は art/kusudamaArt.js。ここから同じ名前で出し直す。
export { kusudamaCordSvg, kusudamaHalfSvg, kusudamaTapesSvg } from "./kusudamaArt.js";

const round2 = (value) => Number(value.toFixed(2));

/** ロゼットの ひだ（中心 50,48）: 外の波形の縁と、ひだごとの影・光の線。 */
function rosettePleats(count, outer, inner) {
  const at = (r, turn) => `${round2(50 + r * Math.cos(turn))} ${round2(48 + r * Math.sin(turn))}`;
  const step = (Math.PI * 2) / count;
  let edge = `M${at(outer, 0)}`;
  let shades = "";
  let lights = "";
  for (let i = 0; i < count; i += 1) {
    const a = i * step;
    edge += ` A${round2(outer * 0.2)} ${round2(outer * 0.2)} 0 0 1 ${at(outer, a + step)}`;
    // ひだの谷（影）は、時計回りの側。山（光）は、その手前。
    shades += `<path d="M${at(inner, a + step * 0.5)} L${at(outer + 1.6, a + step * 0.62)} L${at(outer, a + step)} L${at(inner, a + step)} Z"></path>`;
    lights += `M${at(inner + 1, a + step * 0.2)} L${at(outer - 0.6, a + step * 0.26)} `;
  }
  return { edge: `${edge} Z`, shades, lights: lights.trim() };
}

/** 星の形（5つの先）。 */
function starPoints(cx, cy, outer, inner) {
  let d = "";
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 ? inner : outer;
    const turn = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i ? "L" : "M"}${round2(cx + r * Math.cos(turn))} ${round2(cy + r * Math.sin(turn))}`;
  }
  return `${d}Z`;
}

/**
 * 金の札（ぬりえの額縁に付けるロゼット。viewBox 100x130）。ひだのある桃色の輪に、金のメダルと白い星。
 * 下に、赤と青のリボン。金は橙がかった金（走査の枠の黄色に寄せない。光は橙がかった生成りを重ねる）。
 */
export function rosetteSvg() {
  const pink = TONE.pink;
  const gold = TONE.gold;
  const glow = TONE.orange;
  const pleats = rosettePleats(18, 44, 29);
  return svg(
    "0 0 100 130",
    uniqueIds(
      `<defs>` +
        linearGradient("ro-red", [0, 0, 1, 1], [[0, TONE.red.light], [0.4, TONE.red.base], [1, TONE.red.shade]]) +
        linearGradient("ro-blue", [0, 0, 1, 1], [[0, TONE.blue.light], [0.4, TONE.blue.base], [1, TONE.blue.shade]]) +
        radialGradient("ro-ruffle", [0.36, 0.3, 0.8], [[0, pink.light], [0.5, pink.base], [1, pink.shade]]) +
        radialGradient("ro-gold", [0.38, 0.32, 0.78], [[0, gold.base], [0.55, gold.base], [1, gold.shade]]) +
        radialGradient("ro-glow", [0.5, 0.5, 0.5], [[0, glow.tint, 0.8], [0.45, glow.light, 0.5], [1, glow.light, 0]]) +
        `</defs>` +
        // リボン（輪の下から出る。付け根に輪の影）
        `<path d="M32 62 L 14 122 L 30.6 112.6 L 41.6 128 L 54 70 Z" fill="${paint("ro-red")}"/>` +
        `<path d="M68 62 L 86 122 L 69.4 112.6 L 58.4 128 L 46 70 Z" fill="${paint("ro-blue")}"/>` +
        `<path d="M27.6 76 L 22 96 M71.6 76 L 78.4 100" fill="none" stroke="${WHITE}" stroke-width="2" stroke-linecap="round" opacity="0.4"/>` +
        `<path d="M26 82 Q 50 100 74 82 L 68 62 H 32 Z" fill="${TONE.navy.deep}" opacity="0.28"/>` +
        // ひだのある輪
        `<path d="${pleats.edge}" fill="${paint("ro-ruffle")}"/>` +
        `<g fill="${pink.deep}" opacity="0.3">${pleats.shades}</g>` +
        `<path d="${pleats.lights}" fill="none" stroke="${WHITE}" stroke-width="1.3" stroke-linecap="round" opacity="0.55"/>` +
        // メダル（落ち影・生成りの縁・金の面・光・白い星）
        `<circle cx="51.2" cy="49.8" r="32" fill="${pink.deep}" opacity="0.42"/>` +
        `<circle cx="50" cy="48" r="31" fill="${CREAM.light}"/>` +
        `<circle cx="50" cy="48" r="27.6" fill="${paint("ro-gold")}"/>` +
        `<circle cx="50" cy="48" r="27.6" fill="none" stroke="${gold.deep}" stroke-width="1.4" opacity="0.5"/>` +
        `<ellipse cx="40" cy="36.6" rx="15" ry="9.6" transform="rotate(-36 40 36.6)" fill="${paint("ro-glow")}"/>` +
        `<path d="M27.6 45 A 23 23 0 0 1 42 26.6" fill="none" stroke="${glow.tint}" stroke-width="2.6" stroke-linecap="round" opacity="0.85"/>` +
        `<path d="${starPoints(50.9, 49.9, 15.4, 7)}" fill="${gold.deep}" stroke="${gold.deep}" stroke-width="2.4" stroke-linejoin="round" opacity="0.5"/>` +
        `<path d="${starPoints(50, 48.6, 15.4, 7)}" fill="${WHITE}" stroke="${WHITE}" stroke-width="2.2" stroke-linejoin="round"/>`
    )
  );
}
