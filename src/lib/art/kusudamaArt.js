// =====================================================================
// art/kusudamaArt.js — くす玉（ふうせん わり の最後の見せ場。games/partyStage.js の kusudama）
//
// 金の玉に、朱の帯と花の模様。上から下りてきて、左右に割れる。動画の見せ場で大きく映るので、
// 玉の丸み（帯は緯線に沿った弧、花は端へ行くほど つぶれる）と、割れたときの中（切り口の厚みと朱の内側・
// 紙テープ）まで描いてある。読み込む側は art/partyThemeArt.js から引く（同じ名前で出し直してある）。
//
// 部品は3つ。どれも玉の座標（200x200。中心 100,100・半径 96。上の真ん中 100,0 が ちょうつがい）で描く:
//   kusudamaHalfSvg(side) … 玉の半分（.kusu-half の中。左は viewBox 0 0 100 200、右は 100 0 100 200）
//   kusudamaCordSvg()     … つり下げるひもと輪、玉の上の留め具（.kusu-cord の中。動かない）
//   kusudamaTapesSvg()    … 中から下がる紙テープ（.kusu-tapes の中。動かない）
// 置き場と動きは party-themes.css と games/partyStage.js（半分は ちょうつがい を軸に 64 度ずつ開く）。
//
// 光について:
//   - 前は、左半分の絵を CSS で裏返して右半分にしていた。裏返すと光が右上から当たって見えるので、
//     左右を別々に描く。閉じているあいだは、左上から光の当たった1つの玉になる。
//   - 半分は絵ごと回るので、絵に描いた光も一緒に回る。閉じた姿でも開いた姿でも不自然にならないよう、
//     影の向きを半分ごとに変えてある（kusuShade）。継ぎ目の上では、左右が同じ明るさになる。
//   - 金色は、走査の枠の黄色（#FFC83D）に寄らないよう、明るい金へのグラデーションを使わない。
//     地は金の base のまま、影は濃い茶を重ねる。光は、橙がかった生成り（orange の tint・light）を重ねる
//     （金の上に白や生成りを薄く重ねると、その途中が走査の枠の黄色とほぼ同じ色になる）。
//     2026-11-29 に測って、#FFC83D に近い画素（CIE76 の色差が 6 未満）は、玉の 0.1% に満たなかった。
//   - 模様（帯・花）は地の上に平たく描き、光と影をその上から掛ける（影の側では、白い花も一緒に沈む）。
// 描き方の決まりは art/artKit.js。色は art/palette.js。
// =====================================================================

import { CREAM, TONE, WHITE } from "./palette.js";
import { linearGradient, paint, radialGradient, sparklePath, uniqueIds } from "./artKit.js";

const n = (value) => Number(value.toFixed(2));
const C = 100;
const R = 96;
const GOLD = TONE.gold;
const RED = TONE.vermilion;
const SHADE = TONE.brown.deep;
// 光の色（橙がかった生成り）。金の上に白を薄く重ねると走査の枠の黄色に寄るので、白は細い照りだけに使う。
const LIGHT = TONE.orange;
// 玉を少し上から見た傾き（帯が、下へたわんだ弧になる）。
const TILT = (12 * Math.PI) / 180;

/**
 * 高さ h（上が正）の緯線。見えている側は、輪郭に接する2点（y は end、半幅は c）を結ぶ楕円の弧
 * （半径 rx・ry）で、真ん中のいちばん下が mid。
 */
function latitude(h) {
  const rho = Math.sqrt(R * R - h * h);
  const end = C - h / Math.cos(TILT);
  return { end, c: Math.sqrt(R * R - (h / Math.cos(TILT)) ** 2), rx: rho, ry: rho * Math.sin(TILT), mid: C - h * Math.cos(TILT) + rho * Math.sin(TILT) };
}

/** 2本の緯線にはさまれた帯の、片側（side）ぶんの形。 */
function bandPath(hTop, hBottom, side) {
  const a = latitude(hTop);
  const b = latitude(hBottom);
  if (side === "left") {
    return (
      `M${n(C - a.c)} ${n(a.end)} A${n(a.rx)} ${n(a.ry)} 0 0 0 ${C} ${n(a.mid)} L${C} ${n(b.mid)} ` +
      `A${n(b.rx)} ${n(b.ry)} 0 0 1 ${n(C - b.c)} ${n(b.end)} A${R} ${R} 0 0 1 ${n(C - a.c)} ${n(a.end)} Z`
    );
  }
  return (
    `M${C} ${n(a.mid)} A${n(a.rx)} ${n(a.ry)} 0 0 0 ${n(C + a.c)} ${n(a.end)} A${R} ${R} 0 0 1 ${n(C + b.c)} ${n(b.end)} ` +
    `A${n(b.rx)} ${n(b.ry)} 0 0 1 ${C} ${n(b.mid)} Z`
  );
}

/** 緯線1本（細い線で描く縁取り）の、片側ぶん。 */
function latitudeLine(h, side) {
  const a = latitude(h);
  return side === "left"
    ? `M${n(C - a.c)} ${n(a.end)} A${n(a.rx)} ${n(a.ry)} 0 0 0 ${C} ${n(a.mid)}`
    : `M${C} ${n(a.mid)} A${n(a.rx)} ${n(a.ry)} 0 0 0 ${n(C + a.c)} ${n(a.end)}`;
}

/** 帯の上の点（経度 deg。0 が正面）。 */
function onLatitude(h, deg) {
  const a = latitude(h);
  const phi = (deg * Math.PI) / 180;
  return { x: C + a.rx * Math.sin(phi), y: a.mid - a.ry + a.ry * Math.cos(phi), squash: Math.cos(phi) };
}

/** 花（5枚の花びら）。玉の面に沿って、端へ行くほど つぶれる。 */
function flower(x, y, r, petal, inner, heart, turn = 0) {
  const dx = x - C;
  const dy = y - C;
  const far = Math.min(0.97, Math.hypot(dx, dy) / R);
  const squash = Math.sqrt(1 - far * far);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  let petals = "";
  let inners = "";
  for (let i = 0; i < 5; i += 1) {
    const a = turn + i * 72;
    petals += `<ellipse cx="0" cy="${n(-r * 0.56)}" rx="${n(r * 0.36)}" ry="${n(r * 0.46)}" transform="rotate(${a})" fill="${petal}"></ellipse>`;
    inners += `<ellipse cx="0" cy="${n(-r * 0.42)}" rx="${n(r * 0.13)}" ry="${n(r * 0.26)}" transform="rotate(${a})" fill="${inner}"></ellipse>`;
  }
  return (
    `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(angle)}) scale(${n(squash)} 1) rotate(${n(-angle)})">` +
    `${petals}${inners}<circle r="${n(r * 0.2)}" fill="${heart}"></circle></g>`
  );
}

// 玉の模様（玉の座標。x が 100 より小さいものは左半分、大きいものは右半分に入る）。
const FLOWERS = [
  [62, 69, 15, WHITE, TONE.pink.light, RED.base, 0],
  [141, 67, 15, TONE.pink.base, TONE.pink.tint, CREAM.light, 36],
  [58, 153, 13, TONE.pink.base, TONE.pink.tint, CREAM.light, 20],
  [144, 152, 13, WHITE, TONE.pink.light, RED.base, 10],
  [27, 76, 10, TONE.pink.base, TONE.pink.tint, CREAM.light, 0],
  [173, 77, 10, WHITE, TONE.pink.light, RED.base, 30],
  [32, 141, 9.5, WHITE, TONE.pink.light, RED.base, 15],
  [168, 140, 9.5, TONE.pink.base, TONE.pink.tint, CREAM.light, 0],
];
const BAND_DOTS = [-78, -62, -44, -26, -9, 9, 26, 44, 62, 78];

/** 光の向き（左半分は左上から、右半分は上から。継ぎ目で同じ明るさになるように、線をそろえてある）。 */
function kusuShade(side) {
  const stops = [
    [0, SHADE, 0],
    [0.38, SHADE, 0],
    [0.7, SHADE, 0.26],
    [1, SHADE, 0.52],
  ];
  return side === "left"
    ? linearGradient("k-shade", [8.7, 39.5, 191.3, 160.5], stops, { user: true })
    : linearGradient("k-shade", [35.7, -76.7, 164.3, 276.7], stops, { user: true });
}

/**
 * くす玉の半分（side は "left" か "right"）。2つを並べると、左上から光の当たった1つの玉になる。
 * 上の真ん中（100,0）が ちょうつがい。
 */
export function kusudamaHalfSvg(side = "left") {
  const left = side === "left";
  const shell = left ? `M${C} 4 A${R} ${R} 0 0 0 ${C} 196 Z` : `M${C} 4 A${R} ${R} 0 0 1 ${C} 196 Z`;
  const mine = (x) => (left ? x < C : x > C);
  const defs =
    `<defs>` +
    kusuShade(side) +
    radialGradient("k-limb", [C, C, R], [[0, GOLD.deep, 0], [0.78, GOLD.deep, 0], [1, GOLD.deep, 0.5]], { user: true }) +
    radialGradient("k-glow", [0.5, 0.5, 0.5], [[0, LIGHT.tint, 0.78], [0.4, LIGHT.light, 0.5], [1, LIGHT.light, 0]]) +
    linearGradient("k-inside", left ? [0.1, 0, 0.95, 0] : [0.9, 0, 0.05, 0], [[0, RED.deep], [0.6, RED.shade], [1, RED.base]]) +
    `</defs>`;
  const dots = BAND_DOTS.map((deg) => onLatitude(0, deg))
    .filter((p) => mine(p.x))
    .map((p) => `<ellipse cx="${n(p.x)}" cy="${n(p.y)}" rx="${n(4.4 * p.squash)}" ry="4.4" fill="${CREAM.light}"></ellipse>`)
    .join("");
  const flowers = FLOWERS.filter(([x]) => mine(x))
    .map((f) => flower(...f))
    .join("");
  const pattern =
    // 上下の細い輪
    `<path d="${bandPath(73, 66, side)}" fill="${RED.base}"></path>` +
    `<path d="${bandPath(-66, -73, side)}" fill="${RED.base}"></path>` +
    // 真ん中の帯（朱）。縁に生成りの線、真ん中に生成りの丸。
    `<path d="${bandPath(16, -16, side)}" fill="${RED.base}"></path>` +
    `<path d="${latitudeLine(12, side)}" fill="none" stroke="${CREAM.light}" stroke-width="1.8"></path>` +
    `<path d="${latitudeLine(-12, side)}" fill="none" stroke="${CREAM.light}" stroke-width="1.8"></path>` +
    dots +
    flowers;
  // 光と影（模様の上から掛ける。影の側では、白い花も帯も一緒に沈む）。
  const light =
    `<path d="${shell}" fill="${paint("k-shade")}"></path>` +
    `<path d="${shell}" fill="${paint("k-limb")}"></path>` +
    (left
      ? `<ellipse cx="58" cy="50" rx="34" ry="22" transform="rotate(-40 58 50)" fill="${paint("k-glow")}"></ellipse>` +
        `<path d="M27.5 70 A78 78 0 0 1 62 31.5" fill="none" stroke="${LIGHT.tint}" stroke-width="4.6" stroke-linecap="round" opacity="0.85"></path>`
      : `<ellipse cx="127" cy="30" rx="17" ry="9" transform="rotate(20 127 30)" fill="${paint("k-glow")}" opacity="0.45"></ellipse>`) +
    // 継ぎ目（割れる所の細い溝）
    (left
      ? `<path d="M99.2 5 V195" stroke="${GOLD.deep}" stroke-width="1.6" opacity="0.6"></path>`
      : `<path d="M100.5 5 V195" stroke="${GOLD.deep}" stroke-width="1" opacity="0.6"></path><path d="M101.7 9 V191" stroke="${CREAM.light}" stroke-width="1" opacity="0.4"></path>`) +
    // きらきら
    (left
      ? `<path d="${sparklePath(84, 27, 5.2)}" fill="${WHITE}" opacity="0.9"></path><path d="${sparklePath(20, 104, 3.4)}" fill="${WHITE}" opacity="0.7"></path>`
      : `<path d="${sparklePath(158, 44, 4)}" fill="${WHITE}" opacity="0.75"></path>`);
  // 内側（割れると見える。玉の切り口の厚みと、朱の中）。閉じているあいだは CSS が幅 0 につぶしておく。
  const inside =
    `<g class="kusu-inside">` +
    `<ellipse cx="${C}" cy="${C}" rx="23" ry="95.5" fill="${CREAM.base}"></ellipse>` +
    `<ellipse cx="${C}" cy="${C}" rx="19.4" ry="92.4" fill="${paint("k-inside")}"></ellipse>` +
    `</g>`;
  const viewBox = left ? "0 0 100 200" : "100 0 100 200";
  return `<svg viewBox="${viewBox}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${uniqueIds(
    `${defs}<path d="${shell}" fill="${GOLD.base}"></path>${pattern}${light}${inside}`
  )}</svg>`;
}

/** つり下げるひも（紅白のより紐）と輪、玉の上の留め具。viewBox は玉の座標（70 -52 60 66）。 */
export function kusudamaCordSvg() {
  let twists = "";
  for (let y = -36; y < -4; y += 7) twists += `<path d="M97.4 ${y + 3} L102.6 ${y} V${y + 3.2} L97.4 ${y + 6.2} Z" fill="${WHITE}"></path>`;
  return `<svg viewBox="70 -52 60 66" aria-hidden="true" focusable="false">${uniqueIds(
    `<defs>` +
      linearGradient("kc-cap", [0, 0, 1, 1], [[0, RED.light], [0.45, RED.base], [1, RED.shade]]) +
      `</defs>` +
      // 輪
      `<circle cx="100" cy="-43.5" r="5.6" fill="none" stroke="${GOLD.shade}" stroke-width="3.4"></circle>` +
      `<path d="M95.6 -46.9 A5.6 5.6 0 0 1 102 -48.9" fill="none" stroke="${CREAM.light}" stroke-width="1.3" stroke-linecap="round"></path>` +
      // ひも
      `<rect x="97.4" y="-38.4" width="5.2" height="36" rx="1.2" fill="${RED.base}"></rect>` +
      twists +
      `<rect x="101" y="-38.4" width="1.6" height="36" fill="${RED.deep}" opacity="0.35"></rect>` +
      // 留め具（玉の上に かぶさる）
      `<path d="M86 6 C 86 -5, 114 -5, 114 6 C 114 10.5, 86 10.5, 86 6 Z" fill="${paint("kc-cap")}"></path>` +
      `<path d="M86.4 7.2 C 90 11.4, 110 11.4, 113.6 7.2 C 112 13, 88 13, 86.4 7.2 Z" fill="${RED.deep}" opacity="0.55"></path>` +
      `<ellipse cx="94" cy="1.2" rx="4.6" ry="1.8" transform="rotate(-18 94 1.2)" fill="${WHITE}" opacity="0.55"></ellipse>` +
      `<circle cx="100" cy="-4.4" r="4.2" fill="${GOLD.base}"></circle>` +
      `<circle cx="98.7" cy="-5.7" r="1.5" fill="${CREAM.light}"></circle>`
  )}</svg>`;
}

const TAPES = [
  // [x, 上, 下, 色, ゆれの幅, ゆれの向き]
  [21, 57, 118, TONE.sky, 3.2, 1],
  [38, 36, 126, TONE.vermilion, 4, -1],
  [55, 23, 112, TONE.green, 3.4, 1],
  [72, 16, 130, TONE.pink, 4.2, -1],
  [88, 12, 122, TONE.blue, 3, 1],
  [112, 12, 128, TONE.magenta, 3.6, -1],
  [128, 16, 114, TONE.sky, 4, 1],
  [145, 23, 130, TONE.green, 3.2, -1],
  [162, 36, 120, TONE.vermilion, 4.2, 1],
  [179, 57, 116, TONE.purple, 3, -1],
];

/** 中から下がる紙テープ（玉の座標。閉じた玉の後ろに隠れていて、割れると見える）。 */
export function kusudamaTapesSvg() {
  const tapes = TAPES.map(([x, top, bottom, tone, sway, dir], index) => {
    const step = (bottom - top) / 4;
    let d = `M${x} ${top}`;
    for (let i = 0; i < 4; i += 1) {
      const s = (i % 2 ? -1 : 1) * dir * sway;
      d += ` C ${n(x + s)} ${n(top + step * (i + 0.33))}, ${n(x + s)} ${n(top + step * (i + 0.67))}, ${x} ${n(top + step * (i + 1))}`;
    }
    return (
      `<path d="${d}" fill="none" stroke="${tone.base}" stroke-width="6.4" stroke-linecap="round"></path>` +
      `<path d="${d}" fill="none" stroke="${tone.shade}" stroke-width="6.4" stroke-dasharray="${n(step * 0.9)} ${n(step * 1.1)}" stroke-dashoffset="${n(-step * (0.55 + (index % 2) * 1))}"></path>` +
      `<path d="${d}" fill="none" stroke="${WHITE}" stroke-width="1.3" opacity="0.45" transform="translate(-1.7 0)"></path>`
    );
  }).join("");
  return `<svg viewBox="0 0 200 200" aria-hidden="true" focusable="false">${tapes}</svg>`;
}
