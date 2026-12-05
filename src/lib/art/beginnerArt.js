// =====================================================================
// art/beginnerArt.js — はじめの遊びの道具の絵（野球の盤・ふうせん・はじけた星・けっかのボール）
//
// 盤・ふうせん・はじけた星は、読み込む側が art/hakkiriArt.js から引く（同じ名前で出し直してある）。
// けっかのボール（ballIconSvg）は、games/results.js がここから直に引く。
// 描き方の決まりは art/artKit.js。色は art/palette.js。
// =====================================================================

import { SKIN, TONE, WHITE } from "./palette.js";
import { linearGradient, paint, radialGradient, uniqueIds } from "./artKit.js";

const n = (value) => Number(value.toFixed(2));
const rect = (x, y, width, height, fill, extra = "") => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"${extra}></rect>`;
const plane = (d, fill, extra = "") => `<path d="${d}" fill="${fill}"${extra}></path>`;
const line = (d, color, width, extra = "") => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}"${extra}></path>`;
const disc = (cx, cy, r, fill, extra = "") => `<circle cx="${n(cx)}" cy="${n(cy)}" r="${r}" fill="${fill}"${extra}></circle>`;
const oval = (cx, cy, rx, ry, fill, extra = "") => `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${rx}" ry="${ry}" fill="${fill}"${extra}></ellipse>`;

// ---------------------------------------------------------------------
// 野球の盤
// ---------------------------------------------------------------------

const TURF = TONE.turf;
const DIRT = TONE.tan;
const BAG = TONE.snow;
const STAND = TONE.navy;
const WALL = TONE.green;

// 盤の上の位置。games/baseball.js が同じ座標でボールと人を置くので、動かさない
// （マウンドは MOUND {300,405}、ホームは PLATE {300,548}）。
const HOME_CORNER = { x: 300, y: 560 };
const BASES = [{ x: 452, y: 408 }, { x: 300, y: 256 }, { x: 148, y: 408 }];
const MOUND = { x: 300, y: 405 };
// 芝・スタンドは、横に長い画面でも端が見えない幅まで描く（.bb-field は overflow: visible）。
const FAR_LEFT = -2000;
const FAR_WIDTH = 4600;
// 光は左上（少し上寄り）。土は芝より一段低いので、上と左の縁では芝の影が土に落ち、下と右の縁では
// 芝の切り口に光が当たる。その影と光を、土の形を少しずらして重ねて出す。
const LIGHT_SHIFT = "translate(1.2 2.2)";

/** 内野の土の形: ひし形の4つの角に、塁のまわりの丸い土を足した1つの輪郭。 */
function infieldPath() {
  const r = 27;
  const k = r / Math.SQRT2;
  const [first, second, third] = BASES;
  // ホームのまわりの土は、ホームベースの中心（角より 7 上）を中心にした半径 32 の丸。
  const homeR = 32;
  const lift = 7;
  const t = (lift + Math.sqrt(2 * homeR * homeR - lift * lift)) / 2;
  const { x: hx, y: hy } = HOME_CORNER;
  return (
    `M${n(hx + t)} ${n(hy - t)} L${n(first.x - k)} ${n(first.y + k)} A${r} ${r} 0 1 0 ${n(first.x - k)} ${n(first.y - k)} ` +
    `L${n(second.x + k)} ${n(second.y + k)} A${r} ${r} 0 1 0 ${n(second.x - k)} ${n(second.y + k)} ` +
    `L${n(third.x + k)} ${n(third.y - k)} A${r} ${r} 0 1 0 ${n(third.x + k)} ${n(third.y + k)} ` +
    `L${n(hx - t)} ${n(hy - t)} A${homeR} ${homeR} 0 1 0 ${n(hx + t)} ${n(hy - t)} Z`
  );
}

// 土をならした跡（三塁から二塁への縁と同じ向きの、淡い帯）。
const RAKED = [22, 58, 94, 130, 166].map((d) => `M${148 + d - 30} ${408 + d + 30} L${300 + d + 30} ${256 + d - 30}`).join(" ");

/**
 * 芝の草の束（短い3本の線）。内野・白線・人の足もと・ボールの通り道を避けて散らす。
 * 場所は決まった種から順に出すので、何度組んでも同じ絵になる（Math.random は使わない）。
 * 束どうしは離して置く（固まると、汚れに見える）。
 */
function tufts() {
  let seed = 20261128;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  let dark = "";
  let light = "";
  const placed = [];
  for (let i = 0; i < 420 && placed.length < 96; i += 1) {
    const x = -290 + next() * 1180;
    const y = 128 + next() * 740;
    const size = 4.4 + next() * 2.6;
    const inInfield = Math.abs(x - 300) + Math.abs(y - 408) < 196;
    const onLine = y < 560 && Math.abs(Math.abs(x - 300) - (560 - y)) < 14;
    const nearHome = Math.hypot(x - 300, y - 553) < 48;
    const underBatter = x > 186 && x < 276 && y > 596 && y < 646;
    const ballLane = Math.abs(x - 300) < 26;
    if (inInfield || onLine || nearHome || underBatter || ballLane) continue;
    if (placed.some(([px, py]) => Math.hypot(px - x, py - y) < 52)) continue;
    placed.push([x, y]);
    const blade = (dx, dy) => `M${n(x)} ${n(y)} l${n(dx * size)} ${n(dy * size)} `;
    dark += blade(-0.42, -0.8) + blade(0.5, -0.7);
    light += blade(0.06, -1.05);
  }
  return (
    line(dark.trim(), TURF.shade, 1.3, ' stroke-opacity="0.5" stroke-linecap="round"') +
    line(light.trim(), TURF.light, 1.3, ' stroke-opacity="0.75" stroke-linecap="round"')
  );
}

/** 塁（厚みのある白いクッション。角を上にした四角）。 */
function bag({ x, y }) {
  const h = 17;
  const thick = 3.6;
  const top = `M${x} ${y - h} L${x + h} ${y} L${x} ${y + h} L${x - h} ${y} Z`;
  const inner = h - 4.6;
  return [
    oval(x + 1, y + 4, 25, 21, paint("f-wear")),
    plane(`M${x + 3} ${y - h + 6} L${x + h + 3.4} ${y + 5.4} L${x + 3} ${y + h + thick + 5} L${x - h + 3} ${y + 5.4} Z`, DIRT.deep, ' opacity="0.34"'),
    plane(`M${x - h} ${y} L${x} ${y + h} L${x} ${y + h + thick} L${x - h} ${y + thick} Z`, BAG.shade),
    plane(`M${x} ${y + h} L${x + h} ${y} L${x + h} ${y + thick} L${x} ${y + h + thick} Z`, BAG.deep),
    plane(top, paint("f-bag"), ` stroke="${paint("f-bag")}" stroke-width="1.4" stroke-linejoin="round"`),
    line(`M${x} ${y - inner} L${x + inner} ${y} L${x} ${y + inner} L${x - inner} ${y} Z`, BAG.shade, 0.9, ' stroke-linejoin="round"'),
  ].join("");
}

/** スタンドの観客（頭と服。色は決まった順に回す。点滅も動きも無い）。 */
function crowd() {
  const shirts = [TONE.pink.base, TONE.sky.base, TONE.snow.base, TONE.green.light, TONE.vermilion.light, TONE.purple.light, TONE.orange.light, TONE.sky.tint];
  const caps = [TONE.vermilion.base, TONE.navy.light, null, TONE.green.base, null, TONE.brown.deep, null, TONE.slate.base];
  let out = "";
  for (let row = 0; row < 4; row += 1) {
    const y = 38 - row * 18;
    for (let i = 0; i < 20; i += 1) {
      const x = -40 + i * 34 + (row % 2) * 17;
      const pick = (i * 3 + row * 5) % shirts.length;
      out += oval(x, y + 10.5, 10.5, 7, shirts[pick]);
      out += disc(x, y, 6.4, SKIN.base);
      const cap = caps[(i + row * 3) % caps.length];
      if (cap) out += plane(`M${x - 6.6} ${y - 0.6} A6.6 6.6 0 0 1 ${x + 6.6} ${y - 0.6} Z`, cap);
    }
  }
  return out;
}

function fieldBody() {
  const infield = infieldPath();
  const defs = [
    linearGradient("f-band", [0, 0, 0, 1], [[0, TURF.light, 0.5], [1, TURF.light, 0.2]]),
    radialGradient("f-sun", [120, 250, 620], [[0, TURF.light, 0.3], [0.5, TURF.light, 0.12], [1, TURF.light, 0]], { user: true }),
    radialGradient("f-dusk", [560, 760, 560], [[0, TURF.shade, 0.26], [0.55, TURF.shade, 0.1], [1, TURF.shade, 0]], { user: true }),
    linearGradient("f-dirt", [0, 110, 600, 710], [[0, DIRT.light], [0.5, DIRT.base], [1, DIRT.shade]], { user: true }),
    radialGradient("f-mound", [0.34, 0.28, 0.8], [[0, DIRT.light], [0.5, DIRT.base], [1, DIRT.shade]]),
    radialGradient("f-mound-top", [0.42, 0.38, 0.62], [[0, DIRT.tint, 0.6], [0.6, DIRT.light, 0.5], [1, DIRT.light, 0]]),
    radialGradient("f-wear", [0.5, 0.5, 0.5], [[0, DIRT.shade, 0.5], [0.6, DIRT.shade, 0.26], [1, DIRT.shade, 0]]),
    linearGradient("f-bag", [0.2, 0, 0.8, 1], [[0, WHITE], [1, BAG.base]]),
    linearGradient("f-plate", [0.1, 0, 0.9, 1], [[0, BAG.base], [1, BAG.shade]]),
    linearGradient("f-wall", [0, 0, 0, 1], [[0, WALL.shade], [1, WALL.deep]]),
    linearGradient("f-track", [0, 0, 0, 1], [[0, DIRT.shade], [0.4, DIRT.base], [1, DIRT.base]]),
    linearGradient("f-stand", [0, 0, 0, 1], [[0, STAND.deep], [1, STAND.shade]]),
    `<clipPath id="@@-f-infield"><path d="${infield}"></path></clipPath>`,
  ].join("");

  // 芝。base は盤のまわりの余白（CSS の地）と同じ色。刈り跡の帯は、上の縁を少し明るくする。
  // 帯の位置は前の絵と同じ（バッターの足もとの影が、前と同じ暗い帯の上に来る）。
  // 左上に広い淡い光、右下に淡い影。どちらも端では 0 になるので、まわりの余白の色とつながる。
  let turf = rect(FAR_LEFT, -300, FAR_WIDTH, 2000, TURF.base);
  for (let y = 100; y < 1700; y += 60) turf += rect(FAR_LEFT, y, FAR_WIDTH, 30, paint("f-band"));
  turf += disc(120, 250, 620, paint("f-sun")) + disc(560, 760, 560, paint("f-dusk"));
  turf += tufts();

  // スタンド・フェンス・フェンスの前の土（縦に長い画面で、上のほうに見える）。
  let far = rect(FAR_LEFT, -300, FAR_WIDTH, 356, paint("f-stand"));
  for (let y = 46; y > -300; y -= 18) far += rect(FAR_LEFT, y, FAR_WIDTH, 2.6, STAND.light, ' opacity="0.3"');
  far += crowd();
  far += rect(FAR_LEFT, 86, FAR_WIDTH, 26, paint("f-track"));
  far += rect(FAR_LEFT, 110.2, FAR_WIDTH, 2.4, TURF.light, ' opacity="0.7"');
  far += rect(FAR_LEFT, 56, FAR_WIDTH, 30, paint("f-wall"));
  let seams = "";
  for (let x = -360; x <= 960; x += 80) seams += `M${x} 60 V86 `;
  far += line(seams.trim(), WALL.deep, 1.6, ' opacity="0.55"');
  far += rect(FAR_LEFT, 52, FAR_WIDTH, 6, BAG.base);
  far += rect(FAR_LEFT, 57.4, FAR_WIDTH, 1.8, WALL.deep, ' opacity="0.5"');

  // 内野の土。下に芝の切り口の光、上に芝の影。
  const dirt = [
    line(infield, TURF.light, 2.6, ` stroke-opacity="0.62" transform="${LIGHT_SHIFT}"`),
    plane(infield, paint("f-dirt")),
    `<g clip-path="${paint("f-infield")}">` +
      line(infield, DIRT.deep, 7.5, ` stroke-opacity="0.2" transform="${LIGHT_SHIFT}"`) +
      line(infield, DIRT.deep, 3.6, ` stroke-opacity="0.2" transform="${LIGHT_SHIFT}"`) +
      line(RAKED, DIRT.light, 15, ' stroke-opacity="0.13"') +
      `</g>`,
  ].join("");

  // マウンド（土を盛った丸。斜面は左上が明るく、右下に落ち影。上の平らな面は一段明るい）と、投手板。
  const mound = [
    oval(MOUND.x + 3.2, MOUND.y + 5, 36.6, 35.4, DIRT.deep, ' opacity="0.3"'),
    disc(MOUND.x, MOUND.y, 35, paint("f-mound")),
    oval(MOUND.x - 1.5, MOUND.y - 2.5, 24, 22, paint("f-mound-top")),
    rect(291, 400.4, 21, 6, DIRT.deep, ' rx="1.5" opacity="0.34"'),
    rect(289.5, 399.4, 21, 6, BAG.deep, ' rx="1.4"'),
    rect(289.5, 397, 21, 6, WHITE, ' rx="1.4"'),
  ].join("");

  // ファウルライン（石灰の白線。ホームから塁を通って、フェンスまで）。
  const chalk = line("M306 554 L774 86 M294 554 L-174 86", WHITE, 5.5, ' opacity="0.96"');

  // ホームベース（厚みのある白い五角形。とがった角が手前）。上の面は、白いボールより一段落とした
  // 明るい灰色にする: ボールがこの上に来た瞬間が押す合図なので、白い面に白いボールを重ねない。
  const plateTop = "M283 539.5 L317 539.5 L317 552.5 L300 567 L283 552.5 Z";
  const plate = [
    oval(301, 557, 30, 24, paint("f-wear")),
    plane("M285.6 543.6 L319.6 543.6 L319.6 559.4 L302.6 573.9 L285.6 559.4 Z", DIRT.deep, ' opacity="0.34"'),
    plane("M283 552.5 L300 567 L300 570 L283 555.5 Z", BAG.shade),
    plane("M300 567 L317 552.5 L317 555.5 L300 570 Z", BAG.deep),
    plane(plateTop, paint("f-plate"), ` stroke="${BAG.deep}" stroke-width="1" stroke-linejoin="round"`),
    line("M284.4 551.6 V540.9 H315.6", WHITE, 1.3, ' stroke-linecap="round" stroke-linejoin="round" opacity="0.95"'),
  ].join("");

  return `<defs>${defs}</defs>${turf}${far}${dirt}${mound}${chalk}${BASES.map(bag).join("")}${plate}`;
}

/**
 * ボールを打つ遊び（games/baseball.js）の盤。野球盤を上から見た形で、上がスタンド、
 * 下（手前）にバッター。viewBox 600x600。ボールとバットは games/baseball.js が重ねる。
 */
export const BALL_FIELD_ART = {
  viewBox: "0 0 600 600",
  body: fieldBody(),
};

// ---------------------------------------------------------------------
// ふうせん・はじけた星・けっかのボール
// ---------------------------------------------------------------------

const NAVY = TONE.navy;

// ふうせんの形（上がふくらみ、口へ向かってすぼまる）と、口の結び目。
const BALLOON_BODY =
  "M60 4 C 87 4, 108 27, 108 58 C 108 86, 88 106, 67.5 117.5 C 65 118.8, 55 118.8, 52.5 117.5 C 32 106, 12 86, 12 58 C 12 27, 33 4, 60 4 Z";
const BALLOON_KNOT = "M54 117 C 57 119, 63 119, 66 117 L 69.4 127.2 C 66 130.2, 54 130.2, 50.6 127.2 Z";

/**
 * ふうせん1つ（viewBox 120x190）。色は CSS の --balloon で塗る（.balloon-body の面）。
 * ふうせん わり（games/balloon.js）で使う。
 *
 * 色は遊びの側が決める（記録にも残る色）ので、絵の中では色を持たない。丸みは、色の面の上に重ねた
 * 紺（右下の影）と、はっきりした白い つや で出す。どの色のふうせんでも、同じ光になる。
 * 広くやわらかい白は、ごく薄く（12% まで）しか重ねない: 金色のふうせん（#F6AA00）に白を 15〜35% 重ねると、
 * 走査の枠の黄色（#FFC83D）とほぼ同じ色になる。つや は 55% 以上の濃さで置いて、その帯を通らないようにする。
 */
export const BALLOON_ART = {
  viewBox: "0 0 120 190",
  body:
    "<defs>" +
    radialGradient("b-shade", [0.34, 0.3, 0.8], [[0.3, NAVY.deep, 0], [0.7, NAVY.deep, 0.15], [1, NAVY.deep, 0.44]]) +
    radialGradient("b-light", [0.34, 0.28, 0.5], [[0, WHITE, 0.12], [0.6, WHITE, 0.06], [1, WHITE, 0]]) +
    "</defs>" +
    // ひも（結び目の下から、ゆるく曲がって下がる）。暗い芯に明るい線を添えて、暗い地でも明るい地でも見えるようにする。
    line("M60 128 C 52 143, 68 157, 60.6 171 C 58 177.4, 58.6 183.6, 60 188", TONE.slate.base, 2.6, ' stroke-linecap="round"') +
    line("M59.4 128 C 51.4 143, 67.4 157, 60 171 C 57.4 177.4, 58 183.6, 59.4 188", TONE.slate.tint, 1, ' stroke-linecap="round" opacity="0.85"') +
    // 色の面（CSS が --balloon で塗る）。
    `<path class="balloon-body" d="${BALLOON_KNOT}"></path>` +
    `<ellipse class="balloon-body" cx="60" cy="127.4" rx="9.6" ry="2.7"></ellipse>` +
    plane(BALLOON_KNOT, NAVY.deep, ' opacity="0.28"') +
    oval(60, 127.4, 9.6, 2.7, NAVY.deep, ' opacity="0.12"') +
    line("M57 119.6 L 55.4 126.6 M63 119.6 L 64.6 126.6", NAVY.deep, 1, ' opacity="0.3" stroke-linecap="round"') +
    `<path class="balloon-body" d="${BALLOON_BODY}"></path>` +
    // 右下の影と、左上の光。
    plane(BALLOON_BODY, paint("b-shade")) +
    plane(BALLOON_BODY, paint("b-light")) +
    // 結び目のすぐ上の影、右下の縁の照り返し、左上の縁の光（暗い地の上でも、輪郭が読める）。
    oval(60, 114.4, 13, 4.4, NAVY.deep, ' opacity="0.2"') +
    line("M101 74 C 96.4 90, 84.6 102.6, 72 110.4", WHITE, 3, ' opacity="0.2" stroke-linecap="round"') +
    line("M14.8 51 C 17 30, 34 9, 57.6 6.6", WHITE, 1.7, ' opacity="0.5" stroke-linecap="round"') +
    // つや（大きい光と、その下の小さい光）。
    oval(40, 33, 8, 14, WHITE, ' opacity="0.74" transform="rotate(26 40 33)"') +
    disc(30.2, 56, 3, WHITE, ' opacity="0.6"'),
};

// はじけた形（ぎざぎざの星）。
const BURST = "M30 4 L 36 20 L 54 16 L 42 30 L 56 42 L 38 42 L 34 58 L 28 44 L 12 52 L 18 36 L 4 26 L 22 24 Z";

/**
 * はじけたあと（ふうせんの跡と、けっかに並べる星形）。色だけ変える。
 * 色は呼ぶ側が渡す（ふうせんの色。記録に残っている色がそのまま来る）ので、ふちと丸みは、その色の上に
 * 重ねた紺と白の半透明の面で出す: 外側の一回り大きい面を紺で沈めて、同じ色相の濃いふちにする。
 */
export function burstSvg(color, { className = "" } = {}) {
  const cls = className ? ` class="${className}"` : "";
  const edge = (paintColor, extra = "") =>
    `<path d="${BURST}" fill="${paintColor}" stroke="${paintColor}" stroke-width="2.4" stroke-linejoin="round"${extra}></path>`;
  const face = (fill, extra = "") => `<path d="${BURST}" fill="${fill}" stroke="${fill}" stroke-width="0.8" stroke-linejoin="round"${extra}></path>`;
  // 金色（ホームランの星・金のふうせんの跡）は、面の白を弱くする。金に白を 15〜35% 重ねると、
  // 走査の枠の黄色（#FFC83D）とほぼ同じ色になる。
  const golden = String(color).toUpperCase() === TONE.gold.base;
  const body =
    "<defs>" +
    linearGradient("p-lit", [0.12, 0.06, 0.7, 0.8], golden ? [[0, WHITE, 0.13], [0.6, WHITE, 0.05], [1, WHITE, 0]] : [[0, WHITE, 0.55], [0.6, WHITE, 0.1], [1, WHITE, 0]]) +
    linearGradient("p-dim", [0.3, 0.25, 0.9, 0.96], [[0, NAVY.deep, 0], [0.55, NAVY.deep, 0.06], [1, NAVY.deep, 0.3]]) +
    "</defs>" +
    edge(color) +
    edge(NAVY.deep, ' opacity="0.3"') +
    `<g transform="translate(30 30.4) scale(0.88) translate(-30 -30.4)">` +
    face(color) +
    face(paint("p-dim")) +
    face(paint("p-lit")) +
    "</g>" +
    // つや（左上の先の近く）。data-soft: 白いふち（artKit.js の withRim）は、つやを敷かない（星形のへこみの
    // すぐ内側にあるので、敷くと、太らせた分がへこみから白いこぶになって はみ出す）。
    oval(24.4, 21.6, 2.4, 4.6, WHITE, ' opacity="0.7" transform="rotate(32 24.4 21.6)" data-soft="1"');
  return `<svg${cls} viewBox="0 0 60 60" aria-hidden="true" focusable="false">${uniqueIds(body)}</svg>`;
}

/**
 * けっかに並べる野球のボール（ボールを打つ遊び。games/results.js）。viewBox 40x40。
 * 盤の上のボール（games/baseball.js）と同じ描き方: 白い丸に左上からの光、右下に影、朱の縫い目。
 * 黒い輪郭線の代わりに、同じ色相の濃いふち。見かけの大きさは、輪郭線があったころ（半径 17 に線 3）と同じ。
 */
export function ballIconSvg() {
  const seam = TONE.vermilion.base;
  const body =
    "<defs>" +
    radialGradient("ball", [0.36, 0.32, 0.75], [[0, WHITE], [0.5, WHITE], [0.8, BAG.base], [1, BAG.shade]]) +
    "</defs>" +
    disc(20, 20, 18.5, BAG.deep) +
    disc(20, 20, 17.1, paint("ball")) +
    plane("M34.7 11.2 A 17.1 17.1 0 0 1 11.2 34.7 C 21.8 33.9, 32.4 24.2, 34.7 11.2 Z", BAG.shade, ' opacity="0.7"') +
    line("M12.3 7 Q 21 20 12.3 33 M27.7 7 Q 19 20 27.7 33", seam, 2.5, ' stroke-linecap="round"') +
    line(
      "M12.9 10.8 L 16.6 11.8 M14.6 16.6 L 18.3 17.1 M14.6 23.4 L 18.3 22.9 M12.9 29.2 L 16.6 28.2 " +
        "M27.1 10.8 L 23.4 11.8 M25.4 16.6 L 21.7 17.1 M25.4 23.4 L 21.7 22.9 M27.1 29.2 L 23.4 28.2",
      seam,
      1,
      ' stroke-linecap="round"'
    );
  return `<svg class="hk-ball" viewBox="0 0 40 40" aria-hidden="true" focusable="false">${uniqueIds(body)}</svg>`;
}
