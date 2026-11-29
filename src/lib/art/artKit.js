// =====================================================================
// art/artKit.js — 絵の共通の部品（2026-11-28）
//
// どの遊びの絵も、同じ描き方で組む（色は art/palette.js）:
//   - 形は輪郭線ではなく、面の重ねで見せる。
//   - 光は左上から。1つの物を「本体のやわらかなグラデーション → 重なる所の落ち影 → 光」の
//     3層で描く（2026-11-28 の見直し。単色の面に細い光を1本置くだけだと、平たく見えた）。
//     落ち影は、首の下・ツバの下・ひれや腕の付け根のように、部品が重なる所に置く。
//   - 目・ほっぺ・きらきらは、ここの部品を使う（遊びごとに目の描き方が違う、を無くす）。
//   - ぼかしや影のフィルター（feGaussianBlur・feDropShadow）は使わない（古い iPad で重い）。
//     やわらかさは、グラデーション（linearGradient・radialGradient）と半透明の面の重ねで出す。
//
// <defs>（グラデーション）の id について:
//   画面（.view）は display:none で切り替わる。同じ id の <defs> を持つ絵が、文書の中で先にある
//   隠れた画面にもあると、見えている絵は隠れたほうを引く。Chromium（展示会の PC・Edge）では、
//   その塗りが透明になる（2026-11-28 に Edge 158 で確かめた。WebKit は描けた）。
//   そこで、絵の中の id は必ず「@@」で書き（paint()・linearGradient()・radialGradient() がそう書く）、
//   挿し込むときに uniqueIds() で1枚ごとに別の名前にする。<defs> は絵のいちばん外に置く
//   （CSS で display:none にする部品の中に置くと、同じ理由で塗りが消える）。
// =====================================================================

import { BLUSH, INK, WHITE } from "./palette.js";

const ID_TOKEN = "@@";
let serial = 0;

/**
 * 絵の中の id（「@@-sky」のように書く）を、挿し込むたびに別の名前にする。
 * <defs> を持たない絵は、そのまま返る。
 */
export function uniqueIds(body) {
  if (!body.includes(ID_TOKEN)) return body;
  serial += 1;
  return body.replaceAll(ID_TOKEN, `a${serial.toString(36)}`);
}

const n = (value) => Number(value.toFixed(2));

/** グラデーションで塗る（fill や stroke の値）。name は、その絵の中での名前。 */
export function paint(name) {
  return `url(#${ID_TOKEN}-${name})`;
}

function stopsMarkup(stops) {
  return stops
    .map(([offset, color, opacity = 1]) => `<stop offset="${offset}" stop-color="${color}"${opacity < 1 ? ` stop-opacity="${opacity}"` : ""}></stop>`)
    .join("");
}

/**
 * 直線のグラデーション（<defs> の中に置く）。
 * @param {string} name paint(name) で引く名前
 * @param {number[]} line [x1, y1, x2, y2]。既定は、塗る面の外接矩形に対する割合（0〜1）
 * @param {Array} stops [位置, 色, 不透明度（省くと 1）] の並び
 * @param {{user?: boolean}} [options] user を真にすると、line を絵の座標で書く
 *   （いくつかの部品に、同じ向きの光をひと続きで当てたいとき）
 */
export function linearGradient(name, [x1, y1, x2, y2], stops, { user = false } = {}) {
  const units = user ? ' gradientUnits="userSpaceOnUse"' : "";
  return `<linearGradient id="${ID_TOKEN}-${name}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"${units}>${stopsMarkup(stops)}</linearGradient>`;
}

/**
 * 円のグラデーション（<defs> の中に置く）。丸い物の光と、足もとの影に使う。
 * @param {number[]} circle [cx, cy, r]。既定は、塗る面の外接矩形に対する割合
 */
export function radialGradient(name, [cx, cy, r], stops, { user = false } = {}) {
  const units = user ? ' gradientUnits="userSpaceOnUse"' : "";
  return `<radialGradient id="${ID_TOKEN}-${name}" cx="${cx}" cy="${cy}" r="${r}"${units}>${stopsMarkup(stops)}</radialGradient>`;
}

/**
 * 太さが変わる丸い棒（腕・脚・しっぽ）の path の d。(x1,y1) で半径 r1、(x2,y2) で半径 r2。
 * 両端は丸く、あいだは2本の接線でつなぐ。太い線（stroke）と違い、付け根から先へ細くできる。
 */
export function limbPath(x1, y1, r1, x2, y2, r2) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const theta = Math.atan2(y2 - y1, x2 - x1);
  const phi = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / length)));
  const at = (cx, cy, r, angle) => `${n(cx + r * Math.cos(angle))} ${n(cy + r * Math.sin(angle))}`;
  return (
    `M${at(x1, y1, r1, theta + phi)} L${at(x2, y2, r2, theta + phi)} ` +
    `A${n(r2)} ${n(r2)} 0 ${phi > Math.PI / 2 ? 1 : 0} 0 ${at(x2, y2, r2, theta - phi)} ` +
    `L${at(x1, y1, r1, theta - phi)} A${n(r1)} ${n(r1)} 0 ${phi < Math.PI / 2 ? 1 : 0} 0 ${at(x1, y1, r1, theta + phi)} Z`
  );
}

/**
 * 目（深い紺の瞳に、左上からの光を2つ）。どの生きものも同じ描き方にする。
 * 返すのは <circle> だけ（ぬりえは絵の部品を1つずつ数えるので、<g> で包まない）。
 * 小さいほうの光には data-soft を付ける（ぬりえの線画のあいだは出さない）。
 */
export function eye(cx, cy, r) {
  return (
    `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(r)}" fill="${INK}"></circle>` +
    `<circle cx="${n(cx - r * 0.32)}" cy="${n(cy - r * 0.36)}" r="${n(r * 0.34)}" fill="${WHITE}"></circle>` +
    `<circle cx="${n(cx + r * 0.38)}" cy="${n(cy + r * 0.42)}" r="${n(r * 0.15)}" fill="${WHITE}" opacity="0.7" data-soft="1"></circle>`
  );
}

/** ほっぺ（淡い桃色の楕円）。color を渡すと、その地に合う色にできる。 */
export function blush(cx, cy, rx, ry = rx * 0.6, { color = BLUSH, opacity = 0.55 } = {}) {
  return `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(rx)}" ry="${n(ry)}" fill="${color}" opacity="${opacity}" data-soft="1"></ellipse>`;
}

/**
 * きらきら（4つの先がとがった星。辺は内側へ曲げる）の path の d。
 * @param {number} pinch 辺のくびれ（0 に近いほど細い）
 */
export function sparklePath(cx, cy, r, pinch = 0.16) {
  const k = r * pinch;
  return (
    `M${n(cx)} ${n(cy - r)} Q ${n(cx + k)} ${n(cy - k)} ${n(cx + r)} ${n(cy)} ` +
    `Q ${n(cx + k)} ${n(cy + k)} ${n(cx)} ${n(cy + r)} Q ${n(cx - k)} ${n(cy + k)} ${n(cx - r)} ${n(cy)} ` +
    `Q ${n(cx - k)} ${n(cy - k)} ${n(cx)} ${n(cy - r)} Z`
  );
}

/** きらきら1つ。 */
export function sparkle(cx, cy, r, fill = WHITE, extra = "") {
  return `<path d="${sparklePath(cx, cy, r)}" fill="${fill}"${extra}></path>`;
}

/**
 * 白いふち（シールのような縁）を付ける。絵（<svg>…</svg>）の中身をもう1組、白い太い線で下に敷く。
 * 以前は CSS の drop-shadow を4枚重ねていた。動いている絵にフィルターを掛けると、毎フレーム掛け直す
 * ことになり、古い iPad で重い。ふちの色・太さと、出す場面は CSS（.art-rim。theme-hakkiri.css）。
 * 下に敷く組は、<defs> と id を持たない（同じ id が1枚の中に2つできないように）。光と影の面
 * （data-soft。形の外へ少しはみ出して、透明へ消えていくものがある）も敷かない。敷くと、はみ出した分が
 * 白いこぶになる。
 */
export function withRim(svg) {
  const open = svg.indexOf(">") + 1;
  const close = svg.lastIndexOf("</svg>");
  if (!svg.startsWith("<svg") || close < open) return svg;
  const inner = svg.slice(open, close);
  const copy = inner
    .replace(/<defs>[\s\S]*?<\/defs>/g, "")
    .replace(/<(\w+)\b[^>]*\bdata-soft\b[^>]*>(?:<\/\1>)?/g, "")
    .replace(/\sid="[^"]*"/g, "");
  return `${svg.slice(0, open)}<g class="art-rim">${copy}</g>${inner}${svg.slice(close)}`;
}
