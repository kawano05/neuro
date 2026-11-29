// =====================================================================
// art/seaArt.js — 海の背景（「押すと 出てくる」の背景「海」と、さかなつりの れんしゅうの回の海）
//
// 水面の波・差し込む光・泡・海藻・砂。動きはどれもゆっくりで、明るさは変えない（点滅にならない）。
// 位置・幅・ゆれは CSS（.sea-rays・.sea-surface・.sea-bubbles・.sea-weed・.sea-floor）。
// さかなつりの世界（art/fishingWorldArt.js）が同じ部品を使うので、ここを変えると
// さかなつりの れんしゅうの回の見え方も変わる（FISHING_ART_VERSION を上げる対象）。
// 描き方の決まりは art/artKit.js。色は art/palette.js。背景なので、主役（動物・魚）より前に
// 出ない: 影と光はごく弱くし、動くものも色の強い物も足さない。
// =====================================================================

import { TONE, WHITE } from "./palette.js";
import { linearGradient, paint, radialGradient, uniqueIds } from "./artKit.js";

const GREEN = TONE.green;
const SAND = TONE.sand;
const SLATE = TONE.slate;
const PINK = TONE.pink;

// 海の背景の泡と海藻（左 %・秒・大きさ px・遅れ秒 / 左 %・高さ px・色・遅れ秒）。
const BUBBLES = [
  [8, 11, 14, -2], [17, 9, 10, -7], [26, 13, 18, -4], [38, 10, 12, -9], [47, 12, 8, -1],
  [58, 9, 16, -6], [66, 14, 12, -3], [74, 11, 10, -8], [83, 10, 14, -5], [92, 12, 11, -10],
];
const WEEDS = [
  [3, 150, GREEN.shade, -1], [7.5, 120, GREEN.base, -3], [88, 130, GREEN.base, -2], [93, 160, GREEN.shade, -4.5],
];

/** 差し込む光の筋。位置・幅・ゆれは CSS（.sea-rays i）。 */
export const SEA_RAYS_HTML = `<span class="sea-rays"><i></i><i></i><i></i><i></i></span>`;

/**
 * 水面の波（白い帯。波の下の縁がゆっくり寄せる）。さかなつり（れんしゅう）の水面も
 * これを使うので、海がつながって見える。
 */
export function seaSurfaceSvg() {
  return `<svg class="sea-surface" viewBox="0 0 1340 60" preserveAspectRatio="none" aria-hidden="true" focusable="false"><path d="M0 34 Q 67 16 134 34 T 268 34 T 402 34 T 536 34 T 670 34 T 804 34 T 938 34 T 1072 34 T 1206 34 T 1340 34 V0 H0 Z" fill="${WHITE}" fill-opacity="0.2"/></svg>`;
}

/** 泡（[左 %, 秒, 大きさ px, 遅れ秒] の並びから。動きは CSS の var(--d)・var(--s)）。 */
export function seaBubblesHtml(list = BUBBLES) {
  return list
    .map(([left, seconds, size, delay]) => `<i style="left:${left}%;--d:${seconds}s;--s:${size}px;animation-delay:${delay}s"></i>`)
    .join("");
}

/**
 * 海藻（[左 %, 高さ, 色, 遅れ秒] の並びから。高さの単位は既定で px、画面に合わせたいときは "%"）。
 * 太い線1本に、左の縁の細い光を重ねる（ゆれは CSS。絵は動かさない）。
 */
export function seaWeedsHtml(list = WEEDS, unit = "px") {
  return list
    .map(
      ([left, height, color, delay]) =>
        `<svg class="sea-weed" style="left:${left}%;height:${height}${unit};animation-delay:${delay}s" viewBox="0 0 60 160" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
        `<path d="M30 160 C 8 128, 52 104, 30 76 S 48 28, 30 4" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round"/>` +
        `<path d="M27 152 C 7 124, 49 102, 27 76 S 44 32, 28 12" fill="none" stroke="${GREEN.light}" stroke-width="3.5" stroke-linecap="round" opacity="0.38"/></svg>`
    )
    .join("");
}

// --- 海の底（砂・岩・サンゴ）。さかなつりの世界の底（art/fishingWorldArt.js）も、同じ部品で組む ---

/** 海の底の部品のグラデーション（<defs> の中身）。seaSandSvg・seaRockSvg が引く。 */
export const SEA_FLOOR_DEFS = [
  // 砂: 上の縁が明るく、深いほうへ少し暗くなる。
  linearGradient("sea-sand", [0, 0, 0, 1], [[0, SAND.light], [0.3, SAND.base], [1, SAND.shade]]),
  // 岩: 左上が明るい。足もとは砂に落ちる影。
  linearGradient("sea-rock", [0.15, 0, 0.85, 1], [[0, SLATE.light], [0.42, SLATE.base], [1, SLATE.shade]]),
  radialGradient("sea-rock-ground", [0.5, 0.5, 0.5], [[0, SAND.deep, 0.55], [0.6, SAND.deep, 0.3], [1, SAND.deep, 0]]),
].join("");

/** 砂（d は、砂の上の縁から下までの形）と、砂の上の波の跡（ripples は線の d）。 */
export function seaSandSvg(d, ripples) {
  return (
    `<path d="${d}" fill="${paint("sea-sand")}"/>` +
    `<path d="${ripples}" stroke="${SAND.deep}" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.4"/>`
  );
}

/** 砂に座った丸い岩。 */
export function seaRockSvg(cx, cy, rx, ry) {
  const n = (value) => Number(value.toFixed(1));
  return (
    `<ellipse cx="${n(cx + rx * 0.08)}" cy="${n(cy + ry * 0.78)}" rx="${n(rx * 1.08)}" ry="${n(ry * 0.42)}" fill="${paint("sea-rock-ground")}"/>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${paint("sea-rock")}"/>` +
    `<ellipse cx="${n(cx - rx * 0.3)}" cy="${n(cy - ry * 0.42)}" rx="${n(rx * 0.42)}" ry="${n(ry * 0.24)}" fill="${WHITE}" opacity="0.1"/>`
  );
}

/** 枝サンゴ（桃色。根もとが x,y）。太い枝に、左の縁の細い光を重ねる。 */
export function seaCoralSvg(x, y) {
  return (
    `<g transform="translate(${x} ${y})" fill="none" stroke-linecap="round">` +
    `<path d="M0 0 v-34 M0 -20 l-14 -14 M0 -26 l12 -16 M12 0 v-22 M12 -14 l10 -10" stroke="${PINK.base}" stroke-width="7"/>` +
    `<path d="M-1.6 -2 v-30 M-2 -21.4 l-11 -11 M10.4 -2 v-18" stroke="${PINK.tint}" stroke-width="2.2" opacity="0.55"/></g>`
  );
}

// 「押すと 出てくる」の海の底（viewBox 1180x110。横は画面の幅に合わせて伸びる）。
const POP_FLOOR_SVG =
  `<svg class="sea-floor" viewBox="0 0 1180 110" preserveAspectRatio="none" aria-hidden="true" focusable="false"><defs>${SEA_FLOOR_DEFS}</defs>` +
  seaSandSvg(
    "M0 52 C 160 34, 300 62, 460 48 S 760 34, 900 50 S 1100 58, 1180 44 V110 H0 Z",
    "M90 86 q 30 -9 60 0 M 400 92 q 30 -9 60 0 M 700 88 q 30 -9 60 0 M 1000 94 q 30 -9 60 0"
  ) +
  seaRockSvg(190, 54, 48, 22) +
  seaRockSvg(236, 62, 26, 14) +
  seaRockSvg(1000, 50, 40, 18) +
  seaCoralSvg(860, 52) +
  `</svg>`;

/**
 * 海の背景（「押すと 出てくる」の背景「海」）。水面の波・差し込む光・泡・海藻・砂。
 * 動きはどれもゆっくりで、明るさは変えない（点滅にならない）。
 *
 * return の形（光の筋・sea-spot で始まる1つのテンプレート）は変えない: tests/web-smoke.mjs が、
 * ビルドした JS のこの形を目印に、世界の絵の失敗を差し込む。先に組むものは、return の前で組む。
 */
export function seaSceneHtml() {
  const surface = seaSurfaceSvg();
  const floor = uniqueIds(POP_FLOOR_SVG);
  return `
    ${SEA_RAYS_HTML}
    <span class="sea-spot"></span>
    ${surface}
    <span class="sea-bubbles">${seaBubblesHtml()}</span>
    ${seaWeedsHtml()}
    ${floor}`;
}
