// =====================================================================
// art/musicRoomArt.js — 音あそび（音楽室）の絵（2026-11-25）
//
// 11/25 の打ち合わせで「黒い背景に星が落ちてくる形は、子どもには何をするのか伝わりにくい」
// 「楽器の絵を出して、押すと楽器の音が鳴る形に」「押したら派手に」と言われた。音あそびの
// れんしゅうの回は、音楽室に楽器が並ぶ遊びにした（games/musicRoom.js）。
//
// 描き方は、ほかの絵と同じ（art/artKit.js。色は art/palette.js）: 輪郭線は使わず、左上からの光で、
// 本体の面とグラデーション・重なる所の落ち影・光を重ねる（2026-11-28 に描き直した。基準は たいこ）。
// 楽器は、どれも同じ向きの光と、同じ床の影を持つ。
// 画像ファイルではなく SVG の文字列で持つ（オフラインで動かすため）。
// 飾りは常に aria-hidden。黄色（#FFC83D）は走査の枠と、この遊びの枠（いま鳴らせる楽器）の色
// なので、絵には使わない。金管と鈴も、黄色い金ではなく、だいだいに寄せた金で描く。
// =====================================================================

import { CREAM, INK, INK_WARM, SKIN, TONE, WHITE } from "./palette.js";
import { blush, eye, limbPath, linearGradient, paint, radialGradient, uniqueIds, withRim } from "./artKit.js";

function svg(viewBox, body, className = "", attributes = "") {
  const cls = className ? ` class="${className}"` : "";
  // グラデーションの id は、挿し込むたびに別の名前にする（art/artKit.js の uniqueIds）。
  return uniqueIds(`<svg${cls} viewBox="${viewBox}"${attributes} aria-hidden="true" focusable="false">${body}</svg>`);
}

const fix = (value) => Number(value.toFixed(2));

/** 床に落ちる影（たいこ と同じ色・濃さ）。 */
function groundShadow(cx, rx, ry = 3.6, opacity = 0.75, cy = 90.6) {
  // data-soft: 白いふち（art/artKit.js の withRim）は、この影を敷かない（敷くと、影が白いこぶになる）。
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${TONE.slate.tint}" opacity="${opacity}" data-soft="1"/>`;
}

// 金管と鈴の色。走査の枠・いま鳴らせる枠の黄色と見分けるため、黄色い金ではなく、だいだいに寄せる
// （光の側は明るい橙、影の側は濃い金）。
const BRASS = { light: TONE.orange.light, mid: TONE.gold.shade, deep: TONE.gold.deep, glint: CREAM.tint };

/** たいこの胴の色（朱）。 */
const DRUM = TONE.vermilion;

/** 鋲（たいこの皮をとめる丸い金具）。 */
function studs(points) {
  return points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.9" fill="${DRUM.deep}"/>`).join("");
}

/** ばち1本（木の色の丸い棒。左上の側に細い光の線）。(x1,y1) が持つ側、(x2,y2) が先。 */
function stick(x1, y1, x2, y2) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  // 光の線は、棒に直角な向き（上の側）へ少しずらす。
  const nx = ((y2 - y1) / length) * (x2 > x1 ? 1 : -1) * 1.1;
  const ny = (-(x2 - x1) / length) * (x2 > x1 ? 1 : -1) * 1.1;
  const f = (value) => Number(value.toFixed(2));
  return (
    `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${TONE.brown.light}" stroke-width="5" stroke-linecap="round" fill="none"/>` +
    `<path d="M${f(x1 + nx)} ${f(y1 + ny)} L${f(x2 + nx)} ${f(y2 + ny)}" stroke="${TONE.brown.tint}" stroke-width="1.6" stroke-linecap="round" fill="none"/>`
  );
}

// --- ピアノ -------------------------------------------------------------------
const LACQUER = TONE.slate; // ピアノの黒（青みのある暗い灰。真っ黒にしない）
const SHADOW = TONE.navy.deep; // 影の重ね
const IVORY = TONE.snow;

const KEY_X = 16.5;
const KEY_W = 6.7; // 白い鍵盤10本
const BLACK_AT = [1, 2, 4, 5, 6, 8, 9]; // 黒い鍵盤（白い鍵盤の境の番号。ド〜ミの並び）

function blackKey(index) {
  const cx = fix(KEY_X + KEY_W * index);
  return (
    // 右へ落ちる影 → 上の面 → 手前の面（暗い）→ 左上の光
    `<rect x="${fix(cx + 1.5)}" y="51.4" width="1.7" height="11.8" fill="${LACQUER.tint}" opacity="0.9"/>` +
    `<rect x="${fix(cx - 2)}" y="51.4" width="4" height="11.4" rx="0.7" fill="${LACQUER.deep}"/>` +
    `<rect x="${fix(cx - 2)}" y="60.4" width="4" height="2.4" rx="0.7" fill="${SHADOW}"/>` +
    `<rect x="${fix(cx - 1.35)}" y="52.8" width="0.9" height="6.6" rx="0.45" fill="${LACQUER.light}" opacity="0.85"/>`
  );
}

const NOTE = (x, y) =>
  `<ellipse cx="${x}" cy="${y}" rx="1.25" ry="0.95" transform="rotate(-20 ${x} ${y})" fill="${INK}"/>` +
  `<path d="M${fix(x + 1.05)} ${fix(y - 0.3)} V${fix(y - 4.4)}" stroke="${INK}" stroke-width="0.6" stroke-linecap="round" fill="none"/>`;

const PIANO_ART =
  `<defs>` +
  linearGradient("pf-body", [0, 0, 1, 1], [[0, LACQUER.shade], [0.42, LACQUER.deep], [1, INK]]) +
  linearGradient("pf-lower", [0, 0, 1, 0.6], [[0, LACQUER.deep], [0.5, LACQUER.deep], [1, INK]]) +
  `</defs>` +
  groundShadow(50, 41) +
  // 下の箱（鍵盤の台の下。影の中）と、いちばん下の横木、ペダル2つ
  `<rect x="15" y="70" width="70" height="18.6" rx="1.5" fill="${paint("pf-lower")}"/>` +
  `<rect x="15" y="74.6" width="70" height="3.8" fill="${SHADOW}" opacity="0.4"/>` +
  `<path d="M15 85.4 H85 V87.1 Q85 88.6 83.5 88.6 H16.5 Q15 88.6 15 87.1 Z" fill="${LACQUER.shade}"/>` +
  `<path d="M60 85.4 H85 V87.1 Q85 88.6 83.5 88.6 H62 Z" fill="${LACQUER.deep}" opacity="0.7"/>` +
  [43.4, 52].map((x) => `<rect x="${x}" y="83.9" width="4.6" height="2.8" rx="1.3" fill="${BRASS.mid}"/><rect x="${fix(x + 0.7)}" y="84.3" width="2.2" height="0.8" rx="0.4" fill="${CREAM.tint}" opacity="0.8"/>`).join("") +
  // 手前の脚2本（左は光の側、右は影の側）
  `<path d="M11.4 73 H18.6 V87.4 Q18.6 89.6 16.4 89.6 H13.6 Q11.4 89.6 11.4 87.4 Z" fill="${LACQUER.shade}"/>` +
  `<path d="M16.2 73 H18.6 V87.4 Q18.6 89.6 16.4 89.6 H16.2 Z" fill="${LACQUER.deep}"/>` +
  `<path d="M81.4 73 H88.6 V87.4 Q88.6 89.6 86.4 89.6 H83.6 Q81.4 89.6 81.4 87.4 Z" fill="${LACQUER.deep}"/>` +
  `<rect x="81.4" y="75.4" width="1.5" height="12" rx="0.7" fill="${LACQUER.shade}"/>` +
  // 上の箱。左上から右下へ暗くなる。ふたの下に影、左につやの帯。
  `<rect x="15" y="17" width="70" height="36" fill="${paint("pf-body")}"/>` +
  `<rect x="15" y="19.4" width="70" height="2.8" fill="${SHADOW}" opacity="0.45"/>` +
  `<path d="M17.6 22.2 L27.4 22.2 L20.4 46.8 L17.6 46.8 Z" fill="${LACQUER.light}" opacity="0.24"/>` +
  `<path d="M29.8 22.2 L32.2 22.2 L25.2 46.8 L22.8 46.8 Z" fill="${LACQUER.light}" opacity="0.15"/>` +
  // ふた（上の面は明るく、手前の縁は一段暗く）
  `<path d="M14.6 12.2 H85.4 Q88 12.2 88 14.8 V15.6 H12 V14.8 Q12 12.2 14.6 12.2 Z" fill="${LACQUER.base}"/>` +
  `<path d="M12 15.6 H88 V17.4 Q88 19.7 85.7 19.7 H14.3 Q12 19.7 12 17.4 Z" fill="${LACQUER.shade}"/>` +
  `<path d="M64 15.6 H88 V17.4 Q88 19.7 85.7 19.7 H66 Z" fill="${LACQUER.deep}" opacity="0.6"/>` +
  `<path d="M16 13.8 H46" stroke="${LACQUER.tint}" stroke-width="1.1" stroke-linecap="round" fill="none" opacity="0.9"/>` +
  // 譜面台と、開いた楽譜（左のページが明るい）
  `<rect x="31" y="43.3" width="38" height="1.7" fill="${SHADOW}" opacity="0.4"/>` +
  `<path d="M34.8 24.4 Q42.4 22.6 50 24.8 V41.6 Q42 39.8 33.4 41.6 Z" fill="${CREAM.tint}"/>` +
  `<path d="M50 24.8 Q57.6 22.6 65.2 24.4 L66.6 41.6 Q58 39.8 50 41.6 Z" fill="${CREAM.base}"/>` +
  `<path d="M50 24.8 V41.6" stroke="${CREAM.deep}" stroke-width="0.7" fill="none"/>` +
  `<path d="M37.4 28.8 H47 M37.1 32.4 H47 M36.8 36 H47 M53 28.8 H62.6 M53 32.4 H62.9 M53 36 H63.2" stroke="${LACQUER.light}" stroke-width="0.55" stroke-linecap="round" fill="none"/>` +
  NOTE(40.2, 33.6) +
  NOTE(44.2, 30.4) +
  NOTE(55.6, 30.2) +
  NOTE(59.8, 33.8) +
  `<rect x="30.6" y="40.7" width="38.8" height="2.7" rx="1.2" fill="${LACQUER.base}"/>` +
  `<path d="M33 41.6 H52" stroke="${LACQUER.tint}" stroke-width="0.7" stroke-linecap="round" fill="none" opacity="0.8"/>` +
  // 鍵盤の上の板（光を受ける細い面）と、まん中の金の銘
  `<rect x="15" y="47.2" width="70" height="4.4" fill="${LACQUER.shade}"/>` +
  `<path d="M56.4 47.2 H85 V51.6 H58.6 Z" fill="${LACQUER.deep}" opacity="0.6"/>` +
  `<rect x="46.4" y="48.1" width="7.2" height="1.5" rx="0.75" fill="${BRASS.mid}"/>` +
  // 白い鍵盤（上の面・手前の面・板の影・境の線）、奥の赤いフェルト、黒い鍵盤
  `<rect x="${KEY_X}" y="51.4" width="67" height="17.4" fill="${WHITE}"/>` +
  `<rect x="${KEY_X}" y="65.3" width="67" height="3.5" fill="${IVORY.shade}"/>` +
  `<rect x="${KEY_X}" y="51.4" width="67" height="1.9" fill="${LACQUER.tint}" opacity="0.85"/>` +
  `<rect x="${KEY_X}" y="50.9" width="67" height="1.1" fill="${TONE.vermilion.base}"/>` +
  Array.from({ length: 9 }, (_, i) => `<path d="M${fix(KEY_X + KEY_W * (i + 1))} 53.3 V68.8" stroke="${IVORY.deep}" stroke-width="0.7" fill="none"/>`).join("") +
  BLACK_AT.map(blackKey).join("") +
  // 鍵盤の両わきの木口と、手前の横木
  `<path d="M9.6 52 Q9.6 48.6 13 48.6 H16.5 V70.5 H9.6 Z" fill="${LACQUER.shade}"/>` +
  `<path d="M83.5 48.6 H87 Q90.4 48.6 90.4 52 V70.5 H83.5 Z" fill="${LACQUER.deep}"/>` +
  `<path d="M83.5 48.6 H87 Q90.4 48.6 90.4 52 V52.4 H83.5 Z" fill="${LACQUER.shade}"/>` +
  `<path d="M9.6 68.7 H90.4 V72.9 Q90.4 75.1 88.2 75.1 H11.8 Q9.6 75.1 9.6 72.9 Z" fill="${LACQUER.shade}"/>` +
  `<path d="M9.6 71.9 H90.4 V72.9 Q90.4 75.1 88.2 75.1 H11.8 Q9.6 75.1 9.6 72.9 Z" fill="${LACQUER.deep}"/>` +
  `<path d="M13 70.1 H50" stroke="${LACQUER.light}" stroke-width="0.9" stroke-linecap="round" fill="none" opacity="0.85"/>`;

// --- すず -------------------------------------------------------------------
const CORD = TONE.vermilion; // 鈴のひも

const BELL_ART =
  `<defs>` +
  radialGradient("bl-ball", [0.37, 0.31, 0.84], [[0, BRASS.light], [0.72, BRASS.mid], [1, BRASS.deep]]) +
  `</defs>` +
  groundShadow(50, 25, 2.8, 0.6, 93.2) +
  // 赤いひもの輪（てっぺんの金具を通る）。左上に光の線。
  `<path d="M44.4 22 C 36.4 4.6, 63.6 4.6, 55.6 22" fill="none" stroke="${CORD.shade}" stroke-width="4.4" stroke-linecap="round"/>` +
  `<path d="M44.4 22 C 36.4 4.6, 63.6 4.6, 55.6 22" fill="none" stroke="${CORD.base}" stroke-width="3" stroke-linecap="round" transform="translate(-0.3 -0.4)"/>` +
  `<path d="M43.5 16.6 C 42.3 10.8, 45.3 8.3, 49 8" fill="none" stroke="${CORD.light}" stroke-width="1.2" stroke-linecap="round"/>` +
  // てっぺんの金具
  `<path d="M45 27 V20.4 Q45 16.8 50 16.8 Q55 16.8 55 20.4 V27 Z" fill="${BRASS.mid}"/>` +
  `<path d="M51.8 17 Q55 17.5 55 20.4 V27 H51.8 Z" fill="${BRASS.deep}" opacity="0.7"/>` +
  `<rect x="46.3" y="18.8" width="1.1" height="6" rx="0.55" fill="${BRASS.light}"/>` +
  // 玉（左上が明るい）。合わせ目より下は少し暗い。
  `<circle cx="50" cy="56.5" r="33" fill="${paint("bl-ball")}"/>` +
  `<path d="M17.1 58.8 Q50 71.2 82.9 58.8 A33 33 0 0 1 17.1 58.8 Z" fill="${BRASS.deep}" opacity="0.2"/>` +
  // 合わせ目（盛り上がった帯）: 下に暗い線、上に光の線
  `<path d="M17.6 59.9 Q50 72.5 82.4 59.9" fill="none" stroke="${BRASS.deep}" stroke-width="2.4"/>` +
  `<path d="M18.2 57.7 Q50 70 81.8 57.7" fill="none" stroke="${BRASS.light}" stroke-width="1.2" opacity="0.95"/>` +
  // 穴と切れ目（中は暗い。中の玉が少しのぞく）
  `<path d="M48.5 76 H51.5 V88.4 Q50 89.8 48.5 88.4 Z" fill="${TONE.brown.deep}"/>` +
  `<circle cx="50" cy="76" r="4.9" fill="${TONE.brown.deep}"/>` +
  `<path d="M52.4 73.4 A3.6 3.6 0 0 1 52.9 78.6 A4.9 4.9 0 0 0 52.4 73.4 Z" fill="${BRASS.mid}"/>` +
  `<path d="M52.2 81.6 V87.2" fill="none" stroke="${BRASS.light}" stroke-width="0.8" stroke-linecap="round" opacity="0.6"/>` +
  // 光（左上の強い光・小さな点・右下の縁の返りの光）
  `<path d="M27.4 45 Q31.4 33.6 43.4 28.8" fill="none" stroke="${CREAM.tint}" stroke-width="3.6" stroke-linecap="round" opacity="0.85"/>` +
  `<circle cx="24.7" cy="52.2" r="1.7" fill="${CREAM.tint}" opacity="0.75"/>` +
  `<path d="M69.6 79.9 A30.5 30.5 0 0 0 79 65.9" fill="none" stroke="${BRASS.light}" stroke-width="1.5" stroke-linecap="round" opacity="0.55"/>`;

// --- もっきん -----------------------------------------------------------------
const XYLO_BARS = [TONE.vermilion, TONE.orange, TONE.green, TONE.blue, TONE.purple]; // 左（長い・低い）から右へ
const WOOD = TONE.brown;
// 板をのせる2本の横木（右へ行くほど近づく）
const railTop = (x) => 29.4 + ((x - 6) / 74) * 9.2;
const railBottom = (x) => 74.2 - ((x - 6) / 74) * 12.8;

/** 木の棒（暗い下の縁 → 本体 → 上の光の線）。 */
function wood(d, width = 5.4) {
  return (
    `<path d="${d}" stroke="${WOOD.shade}" stroke-width="${width}" stroke-linecap="round" fill="none"/>` +
    `<path d="${d}" stroke="${WOOD.light}" stroke-width="${fix(width - 1.4)}" stroke-linecap="round" fill="none" transform="translate(0 -0.5)"/>` +
    `<path d="${d}" stroke="${WOOD.tint}" stroke-width="0.9" stroke-linecap="round" fill="none" opacity="0.8" transform="translate(0 -1.6)"/>`
  );
}

function xyloBar(tone, index) {
  const x = fix(9.5 + index * 13.4);
  const w = 11.4;
  const top = fix(19 + index * 2.9);
  const bottom = fix(84 - index * 3.6);
  const h = fix(bottom - top);
  const cx = fix(x + w / 2);
  const right = fix(x + w);
  return (
    // 枠に落ちる影 → 手前の厚み → 上の面 → 右の影の面 → 左の光 → とめ具2つ
    // （影は data-soft。白いふちにしない。敷くと、板の右と下だけ ふちが太くなる）
    `<rect x="${fix(x + 1.2)}" y="${fix(top + 1.8)}" width="${w}" height="${fix(h + 3.4)}" rx="2.8" fill="${WOOD.deep}" opacity="0.28" data-soft="1"/>` +
    `<rect x="${x}" y="${top}" width="${w}" height="${fix(h + 3.4)}" rx="2.8" fill="${tone.deep}"/>` +
    `<rect x="${x}" y="${top}" width="${w}" height="${h}" rx="2.8" fill="${tone.base}"/>` +
    `<path d="M${fix(right - 3.2)} ${top} H${fix(right - 2.8)} Q${right} ${top} ${right} ${fix(top + 2.8)} V${fix(bottom - 2.8)} Q${right} ${bottom} ${fix(right - 2.8)} ${bottom} H${fix(right - 3.2)} Z" fill="${tone.shade}"/>` +
    `<rect x="${fix(x + 1.6)}" y="${fix(top + 2.8)}" width="2" height="${fix(h - 9.6)}" rx="1" fill="${tone.light}"/>` +
    [railTop(cx), railBottom(cx)].map((y) => `<circle cx="${cx}" cy="${fix(y)}" r="1.25" fill="${tone.deep}"/>`).join("")
  );
}

const XYLOPHONE_ART =
  `<defs>` +
  radialGradient("xy-head", [0.36, 0.3, 0.8], [[0, TONE.vermilion.light], [0.5, TONE.vermilion.base], [1, TONE.vermilion.shade]]) +
  `</defs>` +
  groundShadow(45, 40, 3.4, 0.75, 91.6) +
  // 木の枠（左右の木と、板をのせる2本の横木）
  wood("M6 27.6 V76") +
  wood("M80 36.8 V63.2") +
  wood(`M6 ${railTop(6)} L80 ${fix(railTop(80))}`) +
  wood(`M6 ${railBottom(6)} L80 ${fix(railBottom(80))}`) +
  // 色の板（左から右へ短くなる）
  XYLO_BARS.map(xyloBar).join("") +
  // ばち（右に立てかけた1本。丸い頭は朱）
  `<path d="M79.8 88.2 L90.2 45.6" stroke="${WOOD.shade}" stroke-width="4" stroke-linecap="round" fill="none"/>` +
  `<path d="M79.8 88.2 L90.2 45.6" stroke="${WOOD.light}" stroke-width="2.8" stroke-linecap="round" fill="none" transform="translate(-0.4 -0.1)"/>` +
  `<path d="M79.3 86.6 L88.9 47.4" stroke="${WOOD.tint}" stroke-width="0.9" stroke-linecap="round" fill="none" opacity="0.85"/>` +
  `<circle cx="91.3" cy="39.2" r="8.2" fill="${paint("xy-head")}"/>` +
  `<ellipse cx="88.3" cy="35.8" rx="2.6" ry="1.7" transform="rotate(-35 88.3 35.8)" fill="${WHITE}" opacity="0.75"/>`;

// --- カスタネット -------------------------------------------------------------
const CAST_TOP = TONE.vermilion; // 上の1枚
const CAST_BOTTOM = TONE.blue; // 下の1枚
const ELASTIC = TONE.slate; // ゴムひも

const CASTANETS_ART =
  `<defs>` +
  linearGradient("cs-red-edge", [0.15, 0.1, 0.85, 0.9], [[0, CAST_TOP.light], [0.5, CAST_TOP.base], [1, CAST_TOP.shade]]) +
  linearGradient("cs-red", [0.2, 0.1, 0.8, 0.95], [[0, CAST_TOP.base], [0.6, CAST_TOP.base], [1, CAST_TOP.shade]]) +
  linearGradient("cs-blue", [0, 0, 1, 1], [[0, CAST_BOTTOM.light], [0.5, CAST_BOTTOM.base], [1, CAST_BOTTOM.shade]]) +
  `</defs>` +
  groundShadow(53, 35, 3.2, 0.75, 91.8) +
  // 指を通すゴムの輪（左。円盤の後ろへ回る）。太さ 3.6 の輪を、線ではなく面（外のだ円から内のだ円を
  // 抜いた形）で描く。線だと、白いふち（画面の上で決まった太さ）が、大きい札では線より細くなって下に
  // 隠れ、濃い灰色の輪が紺の札に沈む。面なら、どの大きさでも輪の外と内に ふちが出る。
  `<path fill-rule="evenodd" d="M3.4 47.5 a11.2 15 0 1 0 22.4 0 a11.2 15 0 1 0 -22.4 0 Z M7 47.5 a7.6 11.4 0 1 0 15.2 0 a7.6 11.4 0 1 0 -15.2 0 Z" fill="${ELASTIC.deep}"/>` +
  `<path d="M6.6 42.6 Q8.2 36.4 13.2 34.7" fill="none" stroke="${ELASTIC.light}" stroke-width="1" stroke-linecap="round"/>` +
  // 下の1枚（青）: 厚み → 上の面
  `<ellipse cx="53" cy="60.4" rx="33" ry="28" fill="${CAST_BOTTOM.deep}"/>` +
  `<ellipse cx="53" cy="55.4" rx="33" ry="28" fill="${paint("cs-blue")}"/>` +
  // 上の1枚が落とす影
  `<ellipse cx="48.8" cy="53.6" rx="33" ry="28" fill="${TONE.navy.deep}" opacity="0.35"/>` +
  // 上の1枚（朱）: 厚み → 上の面 → 木を丸く削ったあと → 光
  `<ellipse cx="47" cy="51" rx="33" ry="28" fill="${CAST_TOP.deep}"/>` +
  `<ellipse cx="47" cy="46" rx="33" ry="28" fill="${paint("cs-red-edge")}"/>` +
  `<ellipse cx="47.3" cy="46.3" rx="29.2" ry="24.4" fill="${paint("cs-red")}"/>` +
  `<path d="M19.4 34.6 Q26 23.4 41.4 19.6" fill="none" stroke="${CREAM.tint}" stroke-width="1.8" stroke-linecap="round" opacity="0.9"/>` +
  `<path d="M27.6 38.6 Q32.6 30.4 43.6 27.2" fill="none" stroke="${CREAM.tint}" stroke-width="2.8" stroke-linecap="round" opacity="0.5"/>` +
  // ゴムひも: 輪から上の1枚にかかり、2つの穴のあいだを通る（点2つにすると目に見えるので、ひと続きの線にする）
  `<path d="M17.4 37.6 L26.4 40.1 Q28.6 46.8 25.6 53.3 L16.2 55.6" fill="none" stroke="${ELASTIC.deep}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
  `<path d="M18.6 37.2 L24.6 38.9 M26.6 43 Q27.1 46.8 26.2 50.4" fill="none" stroke="${ELASTIC.light}" stroke-width="0.8" stroke-linecap="round" opacity="0.8"/>`;

// --- ラッパ -------------------------------------------------------------------

/** 管（暗い下の縁 → 本体。光の線は場所ごとに別に置く）。d は中心線。 */
function tube(d, width) {
  return (
    `<path d="${d}" stroke="${BRASS.deep}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` +
    `<path d="${d}" stroke="${BRASS.mid}" stroke-width="${fix(width - 1.5)}" stroke-linecap="round" stroke-linejoin="round" fill="none" transform="translate(0 -0.5)"/>`
  );
}
const glint = (d, width = 1.1, opacity = 0.85) =>
  `<path d="${d}" stroke="${BRASS.glint}" stroke-width="${width}" stroke-linecap="round" fill="none" opacity="${opacity}"/>`;

function valve(cx) {
  return (
    // 押す所（軸・皿・白い貝のボタン）
    `<rect x="${fix(cx - 1)}" y="33.4" width="2" height="7.6" fill="${BRASS.deep}"/>` +
    `<ellipse cx="${cx}" cy="33.3" rx="4.3" ry="2.3" fill="${BRASS.deep}"/>` +
    `<ellipse cx="${cx}" cy="32.3" rx="3.8" ry="1.85" fill="${CREAM.tint}"/>` +
    `<ellipse cx="${fix(cx + 1.1)}" cy="32.8" rx="2.1" ry="0.95" fill="${CREAM.shade}"/>` +
    // 筒（左から右へ暗くなる）と上下のふた
    `<rect x="${fix(cx - 3.8)}" y="42.8" width="7.6" height="31.6" fill="${paint("tp-valve")}"/>` +
    `<rect x="${fix(cx - 2.4)}" y="45.8" width="1" height="25" rx="0.5" fill="${BRASS.glint}" opacity="0.8"/>` +
    `<rect x="${fix(cx - 4.6)}" y="40.6" width="9.2" height="3.5" rx="1.4" fill="${BRASS.mid}"/>` +
    `<rect x="${fix(cx - 4.6)}" y="40.6" width="9.2" height="1.5" rx="0.75" fill="${BRASS.light}"/>` +
    `<path d="M${fix(cx - 4.4)} 73.2 H${fix(cx + 4.4)} V75 Q${fix(cx + 4.4)} 77.2 ${fix(cx + 2.2)} 77.2 H${fix(cx - 2.2)} Q${fix(cx - 4.4)} 77.2 ${fix(cx - 4.4)} 75 Z" fill="${BRASS.deep}"/>` +
    `<rect x="${fix(cx - 4.4)}" y="73.2" width="8.8" height="1.4" fill="${BRASS.mid}"/>`
  );
}

const VALVES = [38.5, 47.5, 56.5];
const LOOP = "M31 56.4 H63 A7.1 7.1 0 0 1 63 70.6 H31 A7.1 7.1 0 0 1 31 56.4 Z";

const TRUMPET_ART =
  `<defs>` +
  linearGradient("tp-tube", [0, 0, 0, 1], [[0, BRASS.light], [0.6, BRASS.mid], [1, BRASS.deep]]) +
  linearGradient("tp-valve", [0, 0, 1, 0], [[0, BRASS.light], [0.45, BRASS.mid], [1, BRASS.deep]]) +
  linearGradient("tp-bell", [0, 0, 0.25, 1], [[0, BRASS.light], [0.6, BRASS.mid], [1, BRASS.deep]]) +
  linearGradient("tp-mouth", [0, 0, 1, 0.3], [[0, BRASS.light], [1, BRASS.mid]]) +
  `</defs>` +
  groundShadow(50, 34, 3.2, 0.6) +
  `<g transform="translate(49 54.5) rotate(-16) scale(1.06) translate(-50 -52)">` +
  // 下の管（輪）。主管のすぐ下に付く。光は、左の曲がりの外側と、下の管の上の縁。
  tube(LOOP, 5.8) +
  glint("M22.6 63.5 A8.4 8.4 0 0 1 29.6 55.2", 1.1) +
  glint("M32 68.9 H34 M61 68.9 H64.5", 0.9, 0.7) +
  // 主管（吹き口から朝顔へ）
  `<rect x="17.6" y="46.7" width="35" height="6.6" fill="${paint("tp-tube")}"/>` +
  glint("M20.4 48.1 H33.4", 1) +
  // 指をかける輪
  `<path d="M23.6 46.9 a3.3 3.3 0 1 1 6.6 0" stroke="${BRASS.mid}" stroke-width="1.7" fill="none" stroke-linecap="round"/>` +
  // 吹き口（左の端が広い）
  `<path d="M10 44.4 Q8.9 50 10 55.6 L13.6 54.5 Q16.6 53.5 18.6 53.3 V46.7 Q16.6 46.5 13.6 45.5 Z" fill="${paint("tp-tube")}"/>` +
  `<path d="M10 44.4 Q8.9 50 10 55.6 L11.7 55.1 Q10.8 50 11.7 44.9 Z" fill="${BRASS.deep}"/>` +
  // 筒が管に落とす影
  VALVES.map(
    (cx) =>
      `<rect x="${fix(cx + 3.8)}" y="46.7" width="2" height="6.6" fill="${BRASS.deep}" opacity="0.45"/>` +
      `<rect x="${fix(cx + 3.8)}" y="53.5" width="2" height="5.8" fill="${BRASS.deep}" opacity="0.45"/>` +
      `<rect x="${fix(cx + 3.8)}" y="67.7" width="2" height="5.8" fill="${BRASS.deep}" opacity="0.45"/>`
  ).join("") +
  // 朝顔（上は明るく、下は影）。内側は明るい面に、奥の暗い穴。
  `<path d="M49 46.7 C 63 46.5, 77 42.4, 87 23.3 V76.7 C 77 57.6, 63 53.5, 49 53.3 Z" fill="${paint("tp-bell")}"/>` +
  `<path d="M49 51.6 C 63 52, 76 56, 87 69.6 V76.7 C 77 57.6, 63 53.5, 49 53.3 Z" fill="${BRASS.deep}" opacity="0.45"/>` +
  glint("M61.5 47.6 C 69 46.6, 76.4 43.2, 82.4 34.4", 1.3, 0.8) +
  `<ellipse cx="87" cy="50" rx="6.3" ry="27" fill="${BRASS.deep}"/>` +
  `<ellipse cx="87.5" cy="50" rx="4.9" ry="25.1" fill="${paint("tp-mouth")}"/>` +
  `<ellipse cx="86.6" cy="50" rx="2.1" ry="10.2" fill="${BRASS.deep}" opacity="0.75"/>` +
  glint("M85.2 30.6 Q83.7 39.6 83.9 48.6", 1.3, 0.8) +
  // ピストン3本
  VALVES.map(valve).join("") +
  `</g>`;

/**
 * 並べる楽器（左上から右下の順）。id は音の名前（src/assets/sounds/instrument-<id>.wav）と同じ。
 * 幼稚園や学校の音楽室で見かける楽器にした。
 */
export const MUSIC_INSTRUMENTS = Object.freeze(["piano", "taiko", "bell", "xylophone", "castanets", "trumpet"]);

const INSTRUMENT_ART = {
  // ピアノ（たて型）: 黒い箱に、開いた楽譜・白と黒の鍵盤・手前の脚・金のペダル。
  piano: PIANO_ART,
  // たいこ（長胴太鼓）: 輪郭線は無く、面の重ねで描く（2026-11-28）。朱の胴は、左に光の面・右に影の面。
  // 上と下に皮の折り返しの帯と鋲。上の皮は生成りで、白い札の上でも形が閉じるよう同じ色相の濃い縁を
  // 付ける。上に ばち を2本（たたく楽器だと分かるように）。
  taiko:
    `<ellipse cx="50" cy="90.6" rx="31" ry="3.8" fill="${TONE.slate.tint}" opacity="0.75" data-soft="1"/>` +
    `<path d="M17 33 C 11 48, 11 66, 19 80 A 31 9 0 0 0 81 80 C 89 66, 89 48, 83 33 Z" fill="${DRUM.shade}"/>` +
    `<path d="M17 33 C 11 48, 11 66, 19 80 A 31 9 0 0 0 66 87.71 C 74 74, 76.5 52, 70.5 35 L 70.5 33 Z" fill="${DRUM.base}"/>` +
    `<path d="M23 46 C 19.6 55, 19.8 68, 23.4 81 L 31.6 83 C 27 70, 27 58, 30.6 48 Z" fill="${DRUM.light}"/>` +
    `<path d="M15.9 73.5 A 34.1 10 0 0 0 84.1 73.5 L 81 80 A 31 9 0 0 1 19 80 Z" fill="${CREAM.shade}"/>` +
    `<path d="M70 82.2 A 34.1 10 0 0 0 84.1 73.5 L 81 80 A 31 9 0 0 1 66 87.71 Z" fill="${CREAM.deep}"/>` +
    studs([[50, 86.2], [38.25, 85.56], [61.75, 85.56], [28.1, 83.7], [71.9, 83.7], [21, 81.1], [79, 81.1]]) +
    `<path d="M17 33 A 33 10.5 0 0 0 83 33 L 85.4 40.5 A 35.4 11 0 0 1 14.6 40.5 Z" fill="${CREAM.shade}"/>` +
    `<path d="M72 49.1 A 35.4 11 0 0 0 85.4 40.5 L 83 33 A 33 10.5 0 0 1 70.5 41.2 Z" fill="${CREAM.deep}"/>` +
    studs([[50, 47.6], [37.9, 46.9], [62.1, 46.9], [27.4, 44.8], [72.6, 44.8], [20.2, 41.9], [79.8, 41.9]]) +
    `<ellipse cx="50" cy="33" rx="33" ry="10.5" fill="${CREAM.deep}"/>` +
    `<ellipse cx="50" cy="32.8" rx="31.4" ry="9.3" fill="${CREAM.light}"/>` +
    `<path d="M81.4 32.8 A 31.4 9.3 0 0 1 50 42.1 A 31.4 9.3 0 0 1 28 39.4 C 40 41.4, 66 41, 81.4 32.8 Z" fill="${CREAM.base}"/>` +
    `<ellipse cx="38" cy="29.4" rx="12.5" ry="2.9" transform="rotate(-7 38 29.4)" fill="${WHITE}"/>` +
    stick(10.5, 9.5, 58.5, 30.5) +
    stick(89.5, 9.5, 41.5, 30.5),
  // すず: 丸い鈴ひとつと赤いひも。合わせ目の帯と、下の穴と切れ目。
  bell: BELL_ART,
  // もっきん: 色の板が左から右へ短くなる。木の枠にのせ、右にばちを1本。
  xylophone: XYLOPHONE_ART,
  // カスタネット: 朱の1枚の下に青の1枚がのぞき、左に指を通すゴムの輪。
  castanets: CASTANETS_ART,
  // ラッパ（トランペット）: 右上へ向けた朝顔、ピストン3本と白いボタン、下に巻いた管、左に吹き口。
  trumpet: TRUMPET_ART,
};

/**
 * 楽器の絵（viewBox 100×100）。知らない id は ピアノ。
 * rim: 白いふちを下に敷く（暗い地に置く絵。ピアノの黒い本体が地に沈まない。出す場面は CSS の .art-rim）。
 */
export function musicInstrumentSvg(id, className = "", { rim = false } = {}) {
  const known = Object.hasOwn(INSTRUMENT_ART, id) ? id : "piano";
  const art = svg("0 0 100 100", INSTRUMENT_ART[known], `music-instrument-art is-${known}${className ? ` ${className}` : ""}`);
  return rim ? withRim(art) : art;
}

// --- 先生 ---------------------------------------------------------------------
const HAIR = TONE.brown; // 髪（こげ茶。明るい帯は入れない）
const KNIT = TONE.green; // みどりの上着
const BLOUSE = TONE.snow;

const plane = (d, fill, extra = "") => `<path d="${d}" fill="${fill}"${extra}/>`;
const line = (d, stroke, width, extra = "") => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;

const TEACHER_ART =
  `<defs>` +
  radialGradient("tc-skin", [0.36, 0.32, 0.8], [[0, SKIN.tint], [0.45, SKIN.light], [0.8, SKIN.base], [1, SKIN.shade]]) +
  linearGradient("tc-hair", [0.1, 0, 0.9, 1], [[0, HAIR.shade], [0.55, HAIR.deep], [1, HAIR.deep]]) +
  linearGradient("tc-knit", [28, 86, 90, 140], [[0, KNIT.base], [0.5, KNIT.base], [1, KNIT.shade]], { user: true }) +
  linearGradient("tc-sleeve", [0, 0, 1, 1], [[0, KNIT.base], [1, KNIT.shade]]) +
  linearGradient("tc-blouse", [0.1, 0, 0.9, 1], [[0, BLOUSE.tint], [0.5, BLOUSE.base], [1, BLOUSE.shade]]) +
  linearGradient("tc-ao-skin", [0, 0, 0, 1], [[0, SKIN.deep, 0.8], [1, SKIN.deep, 0]]) +
  linearGradient("tc-ao-knit", [0, 0, 0, 1], [[0, KNIT.deep, 0.7], [1, KNIT.deep, 0]]) +
  `</defs>` +
  // 後ろの髪（あごの高さでそろえたボブ）。右は影の側。
  `<g transform="translate(0 3)">` +
  plane("M57 19.4 C 76 19.4, 88 32.6, 87.4 51 C 87.1 59.4, 85.6 66.4, 82.4 72 C 80.2 75.6, 76.4 77, 72.6 75.4 C 74.2 71.4, 75 66.8, 74.8 62 L 39.2 62 C 39 66.8, 39.8 71.4, 41.4 75.4 C 37.6 77, 33.8 75.6, 31.6 72 C 28.4 66.4, 26.9 59.4, 26.6 51 C 26 32.6, 38 19.4, 57 19.4 Z", paint("tc-hair")) +
  plane("M70 22.4 C 81 27.4, 88 38.4, 87.4 51 C 87.1 59.4, 85.6 66.4, 82.4 72 C 80.2 75.6, 76.4 77, 72.6 75.4 C 77.6 66, 80.2 54, 79 44 C 77.6 35, 74.6 27.4, 70 22.4 Z", INK_WARM, ' opacity="0.28"') +
  `</g>` +
  // 首（あごの影が落ちる）
  plane("M51 73 H63 L63.6 86 L57 94 L50.4 86 Z", SKIN.base) +
  plane("M51 75 H63 L63.5 84.4 C 60 82.8, 54 82.8, 50.5 84.4 Z", paint("tc-ao-skin")) +
  // 上着（肩は丸く。前は V に開いて、白いブラウスが見える）
  plane("M50.6 84.6 C 42 85.6, 32.6 88.6, 27.6 94.4 C 24.4 98.6, 23.6 104, 23.4 110 L 23 140 H 91 L 90.6 110 C 90.4 104, 89.6 98.6, 86.4 94.4 C 81.4 88.6, 72 85.6, 63.4 84.6 L 57 93.4 Z", paint("tc-knit")) +
  plane("M27.6 94.4 C 24.4 98.6, 23.6 104, 23.4 110 L 23.2 122 C 24.8 110, 28 100.6, 33.6 94.2 C 37 91, 41.4 89, 46 87.6 C 38.6 88.6, 31.6 90.6, 27.6 94.4 Z", KNIT.light, ' opacity="0.55"') +
  plane("M50.4 85 L 57 106 L 63.6 85 L 57 93.4 Z", paint("tc-blouse")) +
  // 頭の落ち影（肩と胸の上）
  plane("M36 88.2 C 41 86.2, 46 85.2, 50.6 84.6 L 57 93.4 L 63.4 84.6 C 68 85.2, 73 86.2, 78 88.2 C 74 95.4, 66.4 99.4, 57 99.4 C 47.6 99.4, 40 95.4, 36 88.2 Z", paint("tc-ao-knit")) +
  // えり（白。右の1枚は影の側）
  plane("M50.6 84.2 L 43.4 89.8 L 52 98 L 57 92 Z", BLOUSE.tint) +
  plane("M63.4 84.2 L 70.6 89.8 L 62 98 L 57 92 Z", BLOUSE.base) +
  plane("M43.4 89.8 L 52 98 L 53.2 96.6 L 45 88.6 Z", BLOUSE.shade) +
  plane("M70.6 89.8 L 62 98 L 60.8 96.6 L 69 88.6 Z", BLOUSE.deep, ' opacity="0.7"') +
  // 前の合わせ目とボタン、体のわきの線
  line("M57 106 V140", KNIT.shade, 1.1) +
  `<circle cx="60.2" cy="114" r="1.7" fill="${CREAM.tint}"/><circle cx="60.2" cy="128" r="1.7" fill="${CREAM.tint}"/>` +
  `<circle cx="60.5" cy="114.3" r="0.6" fill="${KNIT.deep}"/><circle cx="60.5" cy="128.3" r="0.6" fill="${KNIT.deep}"/>` +
  line("M32.6 105 C 31.6 116, 31.4 128, 31.8 140", KNIT.shade, 1.1, ' opacity="0.8"') +
  // 上げた腕（ひじを曲げて、指揮棒を持つ）: 棒 → 上の腕 → 前の腕 → そで口 → 手
  plane(limbPath(104.2, 93, 1.5, 116.2, 59.4, 0.6), TONE.brown.light) +
  line("M104.4 90.6 L 115.6 59.8", TONE.brown.tint, 0.6, ' opacity="0.9"') +
  plane(limbPath(85.4, 101.6, 8.6, 101.2, 111.4, 7.2), paint("tc-sleeve")) +
  plane(limbPath(101.2, 111.4, 7, 105.8, 92.4, 5.6), paint("tc-sleeve")) +
  plane("M94.6 105.4 C 97.4 108.6, 99.2 112.6, 99.4 117 C 101.8 115.6, 103.6 113.4, 104.6 110.6 C 101.6 108, 98.2 106.2, 94.6 105.4 Z", KNIT.deep, ' opacity="0.35"') +
  plane("M100.2 92.6 C 101.6 90.4, 109.2 89.8, 111.2 91.8 L 111.6 95.2 C 108.6 93.6, 103 94, 100.4 96 Z", BLOUSE.base) +
  plane("M101.2 84.6 C 100 79.6, 103 75.6, 107.4 75.4 C 112 75.2, 114.8 79, 114 83.6 C 113.4 87.6, 110.6 91, 106.9 91 C 103.7 91, 101.8 88, 101.2 84.6 Z", paint("tc-skin")) +
  `<ellipse cx="103.4" cy="86" rx="3.4" ry="2.3" transform="rotate(-52 103.4 86)" fill="${SKIN.light}"/>` +
  line("M104.4 78.2 L 104.9 80.8 M107.6 77.4 L 107.7 80.2 M110.8 78.4 L 110.4 80.9", SKIN.shade, 0.8) +
  // 顔
  `<g transform="translate(0 3)">` +
  plane("M35 50 C 35 36.4, 44.6 27.6, 57 27.6 C 69.4 27.6, 79 36.4, 79 50 C 79 56.8, 77.4 62.8, 73.6 67.4 C 69.4 72.6, 63.8 75.2, 57 75.2 C 50.2 75.2, 44.6 72.6, 40.4 67.4 C 36.6 62.8, 35 56.8, 35 50 Z", paint("tc-skin")) +
  // 前髪（右から左へ流す）と、前髪の落ち影、ほおの横の髪
  plane("M38.6 43.4 C 49.8 45, 63.4 41.6, 69.6 34.6 C 72.2 37.2, 74.4 40, 76 43 C 66 48, 50 50.2, 37.2 47.2 C 37.4 45.8, 38 44.6, 38.6 43.4 Z", paint("tc-ao-skin")) +
  plane("M34.8 51 C 33.4 36, 43.6 24.8, 57 24.8 C 70.4 24.8, 80.6 36, 79.2 51 C 78.2 45.6, 75.4 40.2, 69.6 34.6 C 63.4 41.6, 49.8 45, 38.6 43.4 C 36.6 45.6, 35.4 48.2, 34.8 51 Z", paint("tc-hair")) +
  plane("M35 46.6 C 32.8 54.6, 33 64, 36.6 71.4 C 38.4 71.9, 40 71.2, 40.9 69.8 C 38.6 63, 38 54.6, 38.6 46 Z", HAIR.deep) +
  plane("M79 46.6 C 81.2 54.6, 81 64, 77.4 71.4 C 75.6 71.9, 74 71.2, 73.1 69.8 C 75.4 63, 76 54.6, 75.4 46 Z", HAIR.deep) +
  line("M69.6 34.6 C 66.6 31.6, 62.6 29.4, 58.4 28.4", HAIR.deep, 0.9, ' opacity="0.7"') +
  // まゆ・目・ほっぺ・口
  line("M44.6 47.8 Q 48.2 45.8 51.8 47.2 M62.2 47.2 Q 65.8 45.8 69.4 47.8", HAIR.deep, 1.3) +
  eye(48.4, 54.8, 3.3) +
  eye(65.6, 54.8, 3.3) +
  blush(42.6, 61.8, 4.2) +
  blush(71.4, 61.8, 4.2) +
  plane("M51.8 61.8 Q 57 63.8 62.2 61.8 Q 61 68 57 68 Q 53 68 51.8 61.8 Z", INK_WARM) +
  plane("M54.2 66 Q 57 64.6 59.8 66 Q 58.8 68 57 68 Q 55.2 68 54.2 66 Z", TONE.pink.base) +
  `</g>`;

/**
 * 先生（せんせいと の遊び）。顔を上げて、指揮棒で吹き出しのほうを指す。言うことは吹き出しに出す
 * （絵の外、HTML）。みどりの上着に白いえり、こげ茶のボブ。黄色は使わない。
 */
export function musicTeacherSvg() {
  return svg("0 0 120 140", TEACHER_ART, "music-teacher-art");
}

// --- 背景（音楽室の壁・黒板・床） -----------------------------------------------
const BOARD_SHADE = TONE.slate.shade; // 黒板の緑を落ち着かせる重ね
const CHALK = CREAM.tint;

/** 黒板に白墨で書いた音符1つ（玉と棒。flag が真なら旗つき）。 */
function chalkNote(x, y, flag = false) {
  return (
    `<ellipse cx="${x}" cy="${y}" rx="1.25" ry="0.92" transform="rotate(-20 ${x} ${y})" fill="${CHALK}" opacity="0.62"/>` +
    `<path d="M${x + 1.08} ${y - 0.3} V${y - 4.6}${flag ? ` q 0.5 1.5 2 2.1` : ""}" fill="none" stroke="${CHALK}" stroke-width="0.42" stroke-linecap="round" opacity="0.62"/>`
  );
}

const BACKDROP_ART =
  `<defs>` +
  linearGradient("bd-board", [0, 0, 1, 1], [[0, TONE.turf.shade], [1, TONE.turf.deep]]) +
  linearGradient("bd-frame", [0, 0, 0, 1], [[0, TONE.brown.base], [1, TONE.brown.shade]]) +
  linearGradient("bd-floor", [0, 45.6, 0, 64], [[0, CREAM.deep, 0.55], [0.12, CREAM.shade], [1, CREAM.shade]], { user: true }) +
  `</defs>` +
  // 壁と床（絵の外へも広げておく。画面の縦横比が違っても、端まで壁と床が続く）
  `<rect x="-100" y="-60" width="300" height="106" fill="${CREAM.light}"/>` +
  `<rect x="-100" y="45.6" width="300" height="120" fill="${paint("bd-floor")}"/>` +
  `<rect x="-100" y="44.2" width="300" height="1.5" fill="${CREAM.deep}"/>` +
  `<rect x="-100" y="44.2" width="300" height="0.45" fill="${CREAM.shade}"/>` +
  `<path d="M-100 50.6 H200 M-100 56.4 H200 M-100 63 H200" fill="none" stroke="${CREAM.deep}" stroke-width="0.3" opacity="0.6"/>` +
  `<path d="M8 45.7 V50.6 M38 50.6 V56.4 M71 45.7 V50.6 M93 50.6 V56.4 M20 56.4 V63 M58 56.4 V63" fill="none" stroke="${CREAM.deep}" stroke-width="0.3" opacity="0.45"/>` +
  // 黒板: 壁に落ちる影 → 木の枠 → 板 → 枠が板に落とす影 → 五線と音符 → 白墨の受け
  `<rect x="9.8" y="3.6" width="82" height="37" rx="1.7" fill="${TONE.brown.deep}" opacity="0.2"/>` +
  `<rect x="9" y="2.6" width="82" height="36.8" rx="1.7" fill="${paint("bd-frame")}"/>` +
  `<path d="M10.7 2.6 H89.3 Q91 2.6 91 4.3 V4.6 H9 V4.3 Q9 2.6 10.7 2.6 Z" fill="${TONE.brown.light}" opacity="0.8"/>` +
  `<rect x="11.6" y="5.2" width="76.8" height="31.6" rx="0.5" fill="${paint("bd-board")}"/>` +
  `<rect x="11.6" y="5.2" width="76.8" height="31.6" rx="0.5" fill="${BOARD_SHADE}" opacity="0.32"/>` +
  `<path d="M11.6 5.2 H88.4 V6.5 H12.9 V36.8 H11.6 Z" fill="${TONE.navy.deep}" opacity="0.22"/>` +
  [9.2, 11, 12.8, 14.6, 16.4].map((y) => `<path d="M15 ${y} H85" fill="none" stroke="${CHALK}" stroke-width="0.32" opacity="0.3"/>`).join("") +
  chalkNote(16.5, 14.6) +
  chalkNote(21, 12.8, true) +
  chalkNote(25.5, 15.5) +
  chalkNote(74.5, 13.7, true) +
  chalkNote(79, 15.5) +
  chalkNote(83.5, 12.8) +
  `<rect x="14" y="39.4" width="72" height="1.7" rx="0.6" fill="${TONE.brown.light}"/>` +
  `<rect x="14" y="40.5" width="72" height="0.6" rx="0.3" fill="${TONE.brown.shade}"/>` +
  `<rect x="22" y="38.9" width="3.2" height="0.8" rx="0.4" fill="${WHITE}"/><rect x="27" y="38.9" width="2.6" height="0.8" rx="0.4" fill="${TONE.pink.light}"/><rect x="72" y="38.6" width="5.4" height="1.1" rx="0.4" fill="${TONE.sky.shade}"/>`;

/**
 * 音楽室の背景（壁・五線のある黒板・床）。動かさない（見る先を楽器に集めるため）。主役より控えめに
 * するのは CSS（music-room.css の .music-room-backdrop の opacity）。
 * 絵は上に寄せて置く（黒板が、ことば・先生の後ろに来る）。壁と床は絵の外へも塗ってあるので、
 * 画面の縦横比が違っても、端まで続く。class は、入れ物（.music-room-backdrop）と別の名前にする
 * （同じ名前だと、入れ物の位置と透明度の決まりが、中の svg にも重ねてかかる）。
 */
export function musicRoomBackdropSvg() {
  return svg("0 0 100 60", BACKDROP_ART, "music-room-backdrop-art", ' preserveAspectRatio="xMidYMin meet"');
}
