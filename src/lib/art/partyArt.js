// =====================================================================
// art/partyArt.js — おおさわぎの絵（ラッコ・キラキラびん・星・観客の魚・旗）
//
// このアプリで描いたもの（参考にしたドリルのキャラクターは使っていない）。
// 画像ファイルではなく SVG の文字列で持つのは hakkiriArt.js と同じ理由
// （オフラインで動かすため、色を1か所で変えられるため）。
// 黒い輪郭線は使わず、左上からの光で描く（art/artKit.js。色は art/palette.js）。
// 黄色（#FFC83D）は走査の枠だけに使うので、ここでは使わない。
// 遊びごとの絵（びんの中身・観客・パレード・見せ場）は art/partyThemeArt.js、海の背景は art/seaArt.js。
// =====================================================================

import { BLUSH, CREAM, INK, INK_WARM, TONE, UI_PURPLE, WHITE } from "./palette.js";
import { eye, limbPath, linearGradient, paint, radialGradient, uniqueIds } from "./artKit.js";

/**
 * なかまのラッコ（viewBox 200x240）。動かす部品に class を付けてある:
 *   o-jump（跳ねる・回る）/ o-all（息をする）/ o-arm-l・o-arm-r（手をたたく・上げる）
 *   o-eyes（まばたき）/ o-happy（笑った目）/ o-mouth・o-open（口）
 *   o-up（腕を上げているあいだだけ見える部品。手のひらの肉球 o-pad）
 * 服（acc-hat・acc-bow・acc-crown）は、親に has-hat などを付けると出る（CSS）。
 *
 * 2026-11-28 に描き直した。経過:
 *   - 1回目の試作は、顔の生成りを目の上まで広げ、頭の左上に明るい面を置いた。「禿に見える。前の方が
 *     いい」と言われ、いったん 9/29 の形へ戻した。
 *   - そのあと「戻すのではなく、禿げて見えない形で描き直す」ことになった。いまの絵は、その版。
 * 守ること:
 *   - 頭の上には、明るい面を置かない。頭の毛は、上がベースの茶、右下へ暗くなるだけ（明るくしない）。
 *     生成りは口のまわりだけで、目は茶色の毛と生成りの境にのる。おでこは目のあいだまで茶色。
 *   - 頭のてっぺんに、はねた毛束を2房（頭より暗い茶）。ぼうし・かんむりの下では隠す（CSS の o-tuft）。
 *   - 腕は、胸の前で手をそろえた形が休み。肩（左 62,138・右 138,138）を軸に回る
 *     （theme-hakkiri.css の transform-origin と同じ数字。games/partyStage.js の otterMotion が回す）。
 *     上げた腕は頭の後ろを通る（腕は、頭より先に描く）。
 *   - 白いふちは絵の中に描く（o-rim。体の形を白い線で1枚下に敷く）。CSS の drop-shadow を重ねると、
 *     息をして常に動くラッコでは、フィルターを毎フレーム掛け直すことになり、古い iPad で重い。
 *     線の太さは画面の上で決まる（vector-effect）。腕のふちも体より後ろに敷き、腕と一緒に回す
 *     （otterArm）。休みのあいだは体に隠れ、腕を上げて体の外へ出た所だけ見える。
 *   - 足もとの影は、跳ねても地面に残る（o-jump の外）。
 *   - グラデーションの <defs> は絵のいちばん外に置く（display:none になる服の中に置くと、塗りが消える）。
 *     id は呼ぶたびに別の名前になる（art/artKit.js の uniqueIds）。
 */
const OTTER_HEAD = "M100 33 C 124 33, 145 47, 151 70 C 154.6 79, 158.6 89, 157.4 100 C 155 118, 131 134.6, 100 134.6 C 69 134.6, 45 118, 42.6 100 C 41.4 89, 45.4 79, 49 70 C 55 47, 76 33, 100 33 Z";
const OTTER_BODY = "M100 118 C 122 118, 138 128, 146 146 C 154 164, 158 184, 154 202 C 150 219, 132 228, 100 228 C 68 228, 50 219, 46 202 C 42 184, 46 164, 54 146 C 62 128, 78 118, 100 118 Z";
const OTTER_TAIL = "M136 208 C 158 210, 180 198, 188.6 174 C 191.6 165, 190.6 156, 186.4 150.6 C 184.6 148.4, 181.6 149.4, 181 152.4 C 179 162, 171 172, 158 179 C 149 184, 140 186, 134 186.6 Z";
const OTTER_TUFTS = [
  "M95.6 37 C 92 29.6, 93.6 20.6, 100.6 15 C 102.6 13.4, 104.8 15.2, 103.8 17.6 C 101.6 23, 103.4 29, 107.6 35 Z",
  "M104.6 36.6 C 105 30, 109.6 24.6, 116.6 23 C 119 22.4, 120.2 24.8, 118.4 26.4 C 114.8 29.6, 113.6 33, 114.2 37.4 Z",
];
/** 腕の付け根（肩）。theme-hakkiri.css の .o-arm-l・.o-arm-r の transform-origin と同じ数字。 */
export const OTTER_SHOULDERS = Object.freeze({ left: Object.freeze({ x: 62, y: 138 }), right: Object.freeze({ x: 138, y: 138 }) });

/**
 * 腕1本（side は -1 が左、1 が右。左の腕を描いて、右は左右を裏返す）。休みは、胸の前へ伸ばした形。
 * 腕は体と同じ茶で、下の縁だけ暗くする（濃い色の棒にすると、胸にたすきを掛けたように見えた）。
 * 手は暗い茶の丸い手。肉球（o-pad o-up）は、腕を上げているあいだだけ見える。
 *
 * 返すのは2つ。どちらも同じ class（o-arm o-arm-l / o-arm-r）で、同じ軸で一緒に回る:
 *   - rim … 腕の白いふち。体より後ろ（o-rim の中）に置く。休みのあいだは体に隠れ、腕が体の外へ
 *     出た所だけ見える（体の上に白い線が出ない）。
 *   - arm … 腕そのもの。体より前、頭より後ろに置く。
 */
function otterArm(side, rim) {
  const mx = (x) => (side < 0 ? x : 200 - x);
  const turn = side < 0 ? 46 : -46;
  const name = side < 0 ? "o-arm-l" : "o-arm-r";
  const limb = limbPath(mx(62), 138, 11.5, mx(81.5), 158.5, 8.2);
  const paw = `cx="${mx(88.5)}" cy="165.5" rx="11" ry="9.6" transform="rotate(${turn} ${mx(88.5)} 165.5)"`;
  // 肉球: 手のひらの大きい1つと、指の先の3つ。
  const pads =
    `<ellipse cx="${mx(89.5)}" cy="166.6" rx="5" ry="4" transform="rotate(${turn} ${mx(89.5)} 166.6)" fill="${TONE.pink.light}"/>` +
    [[96.9, 167.9], [94.4, 171.6], [90.6, 174]].map(([x, y]) => `<circle cx="${mx(x)}" cy="${y}" r="1.7" fill="${TONE.pink.light}"/>`).join("");
  return {
    rim: `<g class="o-arm ${name}"><path d="${limb}" ${rim}/><ellipse ${paw} ${rim}/></g>`,
    arm:
      `<g class="o-arm ${name}">` +
      `<path d="${limb}" fill="${paint(name)}"/>` +
      `<ellipse ${paw} fill="${paint("o-paw")}"/>` +
      `<path d="M${mx(93.2)} 174.9 L ${mx(89.9)} 171.8 M${mx(97.8)} 170.5 L ${mx(94.8)} 167.1" stroke="${INK_WARM}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.45"/>` +
      `<g class="o-pad o-up">${pads}</g>` +
      `</g>`,
  };
}

export function otterSvg() {
  const fur = TONE.brown;
  const rim = `fill="${WHITE}" stroke="${WHITE}" stroke-width="4.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"`;
  const armL = otterArm(-1, rim);
  const armR = otterArm(1, rim);
  const neckShadow = "M54 146 C 62 128, 78 118, 100 118 C 122 118, 138 128, 146 146 C 136 153, 120 157, 100 157 C 80 157, 64 153, 54 146 Z";
  const defs = [
    radialGradient("o-ground", [0.5, 0.5, 0.5], [[0, TONE.navy.deep, 0.28], [0.6, TONE.navy.deep, 0.14], [1, TONE.navy.deep, 0]]),
    // 毛（頭・体）: 上はベースの茶、右下へ暗くなるだけ。明るい色を入れない。
    linearGradient("o-head", [66, 40, 150, 132], [[0, fur.base], [0.5, fur.base], [1, fur.shade]], { user: true }),
    linearGradient("o-body", [60, 124, 152, 228], [[0, fur.base], [0.45, fur.base], [1, fur.shade]], { user: true }),
    linearGradient("o-tail", [150, 156, 186, 206], [[0, fur.base], [0.45, fur.shade], [1, fur.deep]], { user: true }),
    // 腕は、上の縁が体と同じ茶、下の縁が暗い茶（腕に直角な向き。絵の座標で書くので、腕と一緒に回る）。
    linearGradient("o-arm-l", [79.2, 141.5, 64.8, 155.5], [[0, fur.base], [0.45, fur.base], [1, fur.shade]], { user: true }),
    linearGradient("o-arm-r", [120.8, 141.5, 135.2, 155.5], [[0, fur.base], [0.45, fur.base], [1, fur.shade]], { user: true }),
    linearGradient("o-paw", [0.2, 0, 0.8, 1], [[0, fur.shade], [0.6, fur.deep], [1, fur.deep]]),
    linearGradient("o-ear", [0.2, 0, 0.8, 1], [[0, fur.shade], [1, fur.deep]]),
    linearGradient("o-foot", [0, 0, 0, 1], [[0, fur.shade], [1, fur.deep]]),
    // 生成りの毛（口のまわり・おなか）。
    radialGradient("o-muzzle", [0.4, 0.34, 0.8], [[0, CREAM.base], [0.55, fur.tint], [1, CREAM.shade]]),
    radialGradient("o-belly", [0.4, 0.28, 0.85], [[0, CREAM.base], [0.6, CREAM.shade], [1, CREAM.shade]]),
    // 落ち影（上が濃く、下へ消える）と、ほっぺ。
    linearGradient("o-ao", [0, 0, 0, 1], [[0, fur.deep, 0.75], [0.5, fur.deep, 0.4], [1, fur.deep, 0]]),
    radialGradient("o-blush", [0.5, 0.5, 0.5], [[0, BLUSH, 0.62], [0.55, BLUSH, 0.5], [1, BLUSH, 0]]),
  ].join("");
  return uniqueIds(`<svg class="party-otter-svg" viewBox="0 0 200 240" aria-hidden="true" focusable="false">
    <defs>${defs}</defs>
    <ellipse class="o-ground" cx="102" cy="233" rx="66" ry="7.5" fill="${paint("o-ground")}"/>
    <g class="o-jump"><g class="o-all">
    <g class="o-rim">
      <path d="${OTTER_TAIL}" ${rim}/>
      ${armL.rim}${armR.rim}
      <path d="${OTTER_BODY}" ${rim}/>
      <ellipse cx="78" cy="227" rx="20" ry="9.5" ${rim}/><ellipse cx="122" cy="227" rx="20" ry="9.5" ${rim}/>
      <circle cx="59" cy="55" r="12.5" ${rim}/><circle cx="141" cy="55" r="12.5" ${rim}/>
      <path d="${OTTER_HEAD}" ${rim}/>
      <g class="o-tuft"><path d="${OTTER_TUFTS[0]}" ${rim}/><path d="${OTTER_TUFTS[1]}" ${rim}/></g>
      <g class="acc acc-hat"><path d="M100 5 L 127 46 Q 100 53 73 46 Z" ${rim}/><circle cx="100" cy="5" r="7.5" ${rim}/></g>
      <g class="acc acc-crown"><path d="M70 44 L 73 18 L 88 31 L 100 10 L 112 31 L 127 18 L 130 44 Q 100 50 70 44 Z" ${rim}/><circle cx="73" cy="17" r="3.4" ${rim}/><circle cx="100" cy="9" r="3.8" ${rim}/><circle cx="127" cy="17" r="3.4" ${rim}/></g>
    </g>
    <path d="${OTTER_TAIL}" fill="${paint("o-tail")}"/>
    <path d="M178.6 163.4 C 174.6 171.4, 167.6 178.4, 158.6 183" stroke="${fur.base}" stroke-width="2.4" stroke-linecap="round" fill="none" opacity="0.7"/>
    <path d="${OTTER_BODY}" fill="${paint("o-body")}"/>
    <path d="M100 146 C 120 146, 134 164, 134 186 C 134 208, 120 222, 100 222 C 80 222, 66 208, 66 186 C 66 164, 80 146, 100 146 Z" fill="${paint("o-belly")}"/>
    <ellipse cx="78" cy="227" rx="20" ry="9.5" fill="${paint("o-foot")}"/><ellipse cx="122" cy="227" rx="20" ry="9.5" fill="${paint("o-foot")}"/>
    <path d="M70.6 222.4 v5 M78 221.4 v5.6 M85.4 222.4 v5 M114.6 222.4 v5 M122 221.4 v5.6 M129.4 222.4 v5" stroke="${INK_WARM}" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.4"/>
    <path d="${neckShadow}" fill="${paint("o-ao")}"/>
    ${armL.arm}${armR.arm}
    <path d="${neckShadow}" fill="${paint("o-ao")}" opacity="0.4"/>
    <circle cx="59" cy="55" r="12.5" fill="${paint("o-ear")}"/><circle cx="141" cy="55" r="12.5" fill="${paint("o-ear")}"/>
    <circle cx="60.6" cy="56.6" r="6.4" fill="${fur.deep}"/><circle cx="139.4" cy="56.6" r="6.4" fill="${fur.deep}"/>
    <g class="o-tuft"><path d="${OTTER_TUFTS[0]}" fill="${fur.shade}"/><path d="${OTTER_TUFTS[1]}" fill="${fur.shade}"/></g>
    <path d="${OTTER_HEAD}" fill="${paint("o-head")}"/>
    <path d="M100 81 C 104 76, 116 73.6, 126 77.6 C 137 82, 142.6 93, 140.4 104 C 137.4 118.6, 121 129, 100 129 C 79 129, 62.6 118.6, 59.6 104 C 57.4 93, 63 82, 74 77.6 C 84 73.6, 96 76, 100 81 Z" fill="${paint("o-muzzle")}"/>
    <circle cx="69" cy="104" r="9" fill="${paint("o-blush")}"/><circle cx="131" cy="104" r="9" fill="${paint("o-blush")}"/>
    <g class="o-eyes"><circle cx="80" cy="79.5" r="7.2" fill="${INK}"/><circle cx="120" cy="79.5" r="7.2" fill="${INK}"/><circle cx="77.6" cy="77" r="2.5" fill="${WHITE}"/><circle cx="117.6" cy="77" r="2.5" fill="${WHITE}"/><circle cx="82.8" cy="82.6" r="1.1" fill="${WHITE}" opacity="0.7"/><circle cx="122.8" cy="82.6" r="1.1" fill="${WHITE}" opacity="0.7"/></g>
    <g class="o-happy"><path d="M72 82.5 q 8 -11 16 0 M112 82.5 q 8 -11 16 0" stroke="${INK}" stroke-width="4.5" fill="none" stroke-linecap="round"/></g>
    <path d="M91 91.6 C 91 88.2, 95 86.8, 100 86.8 C 105 86.8, 109 88.2, 109 91.6 C 109 95.6, 104.6 98.8, 100 98.8 C 95.4 98.8, 91 95.6, 91 91.6 Z" fill="${INK_WARM}"/>
    <ellipse cx="96.6" cy="90.2" rx="2.7" ry="1.3" fill="${WHITE}" opacity="0.32"/>
    <path class="o-mouth" d="M100 98.6 v5 M100 103.6 q -6.6 7 -13 1.2 M100 103.6 q 6.6 7 13 1.2" stroke="${INK_WARM}" stroke-width="3" fill="none" stroke-linecap="round"/>
    <g class="o-open"><path d="M88.6 102.6 q 11.4 20 22.8 0 z" fill="${TONE.pink.deep}" stroke="${INK_WARM}" stroke-width="2.5" stroke-linejoin="round"/><path d="M94.4 110.4 q 5.6 -3.4 11.2 0 q -1.8 4.4 -5.6 4.4 q -3.8 0 -5.6 -4.4 z" fill="${TONE.pink.base}"/></g>
    <path d="M56 97.4 l -17.4 -4.2 M56 103.6 l -17.4 2.2 M144 97.4 l 17.4 -4.2 M144 103.6 l 17.4 2.2" stroke="${INK_WARM}" stroke-width="2" stroke-linecap="round" fill="none"/>
    <g class="acc acc-bow"><path d="M100 141 C 92 133, 80 127, 75 129 C 71 131, 71 151, 75 153 C 80 155, 92 149, 100 141 Z M100 141 C 108 133, 120 127, 125 129 C 129 131, 129 151, 125 153 C 120 155, 108 149, 100 141 Z" fill="${TONE.pink.base}"/><path d="M100 141 C 95 137, 89 134, 85 134 C 87 139, 87 143, 85 148 C 89 148, 95 145, 100 141 Z M100 141 C 105 137, 111 134, 115 134 C 113 139, 113 143, 115 148 C 111 148, 105 145, 100 141 Z" fill="${TONE.pink.shade}"/><circle cx="100" cy="141" r="6.5" fill="${TONE.magenta.base}"/><circle cx="98" cy="139" r="2.2" fill="${TONE.magenta.light}"/></g>
    <g class="acc acc-hat"><path d="M100 5 L 127 46 Q 100 53 73 46 Z" fill="${TONE.blue.base}"/><path d="M100 5 L 127 46 Q 116 49 106 50 Z" fill="${TONE.blue.shade}"/><path d="M89.5 21 Q 100 24 110.5 21 L 114.5 27 Q 100 31 85.5 27 Z M80.5 35 Q 100 40 119.5 35 L 123.5 41 Q 100 47 76.5 41 Z" fill="${TONE.blue.tint}"/><circle cx="100" cy="5" r="7.5" fill="${TONE.pink.base}"/><circle cx="97.6" cy="2.6" r="2.6" fill="${TONE.pink.tint}"/></g>
    <g class="acc acc-crown"><path d="M70 44 L 73 18 L 88 31 L 100 10 L 112 31 L 127 18 L 130 44 Q 100 50 70 44 Z" fill="${TONE.gold.base}"/><path d="M70 44 L 70.9 36 Q 100 42 129.1 36 L 130 44 Q 100 50 70 44 Z" fill="${TONE.gold.shade}"/><path d="M73 18 L 88 31 L 86 36 Q 78 35 72 33 Z" fill="${TONE.gold.light}"/><circle cx="73" cy="17" r="3.4" fill="${TONE.gold.light}"/><circle cx="100" cy="9" r="3.8" fill="${TONE.gold.light}"/><circle cx="127" cy="17" r="3.4" fill="${TONE.gold.light}"/><circle cx="100" cy="30" r="4.6" fill="${TONE.red.base}"/><circle cx="84" cy="36.5" r="3.2" fill="${TONE.green.base}"/><circle cx="116" cy="36.5" r="3.2" fill="${TONE.green.base}"/></g>
  </g></g></svg>`);
}

/** 持っている服の class（親の要素に付ける）。 */
export function outfitClasses(outfits) {
  const have = new Set(Array.isArray(outfits) ? outfits : []);
  return ["hat", "bow", "crown"].filter((id) => have.has(id)).map((id) => `has-${id}`).join(" ");
}

// --- キラキラびん（押すたびに中身がたまる。数ではなく目で見て分かるように） ---

/** びんの中身の置き場（下の段から。びんの絵の中の %）。15個でいっぱい。 */
const JAR_ROWS = [
  [126, [30, 50, 70, 90]],
  [106, [40, 60, 80]],
  [86, [30, 50, 70, 90]],
  [66, [40, 60, 80]],
  [48, [60]],
];
export const JAR_SLOTS = Object.freeze(
  JAR_ROWS.flatMap(([y, xs]) => xs.map((x) => Object.freeze({ left: (x / 120) * 100, top: (y / 150) * 100 })))
);
/** 星の色（黄色＝走査の枠の色は使わない）。 */
export const STAR_COLORS = Object.freeze([TONE.gold.base, TONE.pink.base, TONE.green.base, TONE.sky.base, TONE.magenta.base, TONE.red.base, WHITE]);

const TONE_OF_BASE = new Map(Object.values(TONE).map((tone) => [tone.base, tone]));
const WHITE_TONE = Object.freeze({ tint: WHITE, light: WHITE, base: WHITE, shade: TONE.snow.shade, deep: TONE.snow.deep });
const UI_PURPLE_TONE = Object.freeze({ ...TONE.purple, base: UI_PURPLE, shade: TONE.purple.deep, deep: TONE.purple.deep });

/**
 * 色1つ（16進）から、その色の明るい面・影の面・濃い縁を引く（パレットの同じ色相の段）。
 * びんの中身と観客は、遊びの型の表（partyThemes.js）から色を1つだけ受け取る。その色のまま光と影を
 * 付けられるように、ここで段へ直す。パレットに無い色は、どの段もその色のまま（平たく描く）。
 */
export function toneOf(color) {
  const hex = String(color).toUpperCase();
  if (hex === WHITE) return WHITE_TONE;
  if (hex === UI_PURPLE) return UI_PURPLE_TONE;
  return TONE_OF_BASE.get(hex) ?? { tint: hex, light: hex, base: hex, shade: hex, deep: hex };
}

const round2 = (value) => Number(value.toFixed(2));

/** 星の形（5つの先）。角は、同じ色の太い線で丸める。 */
function starPath(cx, cy, outer, inner) {
  let d = "";
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 ? inner : outer;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    d += `${i ? "L" : "M"}${round2(cx + r * Math.cos(angle))} ${round2(cy + r * Math.sin(angle))}`;
  }
  return `${d}Z`;
}
const STAR_SHADE_D = starPath(12.55, 13.25, 8.5, 4.3);
const STAR_BASE_D = starPath(12, 12.5, 8.5, 4.3);

/**
 * 星1つ（viewBox 24x24）。びんに何十個も並び、飛ぶあいだは回るので、グラデーションを使わず
 * 3枚の面（右下の厚み・本体・左上の光）だけで描く。
 */
export function starSvg(color) {
  const tone = toneOf(color);
  const round = (fill, width) => `fill="${fill}" stroke="${fill}" stroke-width="${width}" stroke-linejoin="round"`;
  return (
    `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">` +
    `<path d="${STAR_SHADE_D}" ${round(tone.shade, 2.7)}/>` +
    `<path d="${STAR_BASE_D}" ${round(tone.base, 2.3)}/>` +
    `<path d="M11.2 5.6 L9.6 9.7 L5.4 10.5" fill="none" stroke="${tone.light}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>` +
    `</svg>`
  );
}

// びんの外の形と、ガラスの厚みの内側の形（中身の置き場 JAR_SLOTS は、この内側に収まる）。
const JAR_OUTER =
  "M34 30 H86 Q89 30 89 33 V36 Q89 40 93 42 Q106 46 106 60 V128 Q106 146 88 146 H32 Q14 146 14 128 V60 Q14 46 27 42 Q31 40 31 36 V33 Q31 30 34 30 Z";
const JAR_INNER =
  "M36.5 33.5 H83.5 Q85.5 33.5 85.5 35.5 V37 Q85.5 42.8 91.5 45.2 Q102.4 49 102.4 60 V127 Q102.4 140.6 88 140.6 H32 Q17.6 140.6 17.6 127 V60 Q17.6 49 28.5 45.2 Q34.5 42.8 34.5 37 V35.5 Q34.5 33.5 36.5 33.5 Z";

/**
 * びん（viewBox 120x150）。ふた（jar-lid）は、あふれるときに飛ぶ。
 * ガラスは、厚みのある縁（左上が明るく、右下が青い）と、中の淡い面、左の縦の光で描く。黒い輪郭が無くても
 * 明るい地でも暗い地でも見えるよう、縁に明るい所と青い所の両方を持たせ、外の形に同じ色相の細い縁を1本
 * 引いてある（白いけっかの画面でも、びんの形が残る）。中身（びんの上に重ねる）は、縁より内側に並ぶ。
 */
export function jarSvg() {
  const glass = TONE.sky;
  const lid = TONE.pink;
  const knob = TONE.magenta;
  const ridges = [35, 41.5, 48, 54.5, 61, 67.5, 74, 80.5]
    .map((x) => `<path d="M${x} 19.5 V30.5" stroke="${lid.shade}" stroke-width="1.5" stroke-linecap="round" opacity="0.5"/>`)
    .join("");
  const body =
    `<defs>` +
    linearGradient("jar-air", [0, 0, 0, 1], [[0, WHITE, 0.22], [0.6, WHITE, 0.28], [1, glass.tint, 0.55]]) +
    linearGradient("jar-wall", [14, 30, 106, 146], [[0, WHITE, 0.98], [0.22, glass.tint, 0.95], [0.6, glass.light, 0.92], [1, glass.shade, 0.95]], { user: true }) +
    linearGradient("jar-lid", [0, 0, 1, 1], [[0, lid.light], [0.5, lid.base], [1, lid.shade]]) +
    linearGradient("jar-knob", [0, 0, 1, 1], [[0, knob.light], [0.55, knob.base], [1, knob.shade]]) +
    `</defs>` +
    // 中の淡い面と、底の厚いガラス
    `<path d="${JAR_INNER}" fill="${paint("jar-air")}"/>` +
    `<path d="M21 131 Q30 140.6 44 140.6 H76 Q90 140.6 99 131 Q92 136.4 76 136.4 H44 Q28 136.4 21 131 Z" fill="${glass.shade}" opacity="0.42"/>` +
    // ガラスの縁（外の形から内の形を抜く）
    `<path d="${JAR_OUTER} ${JAR_INNER}" fill-rule="evenodd" fill="${paint("jar-wall")}"/>` +
    `<path d="${JAR_OUTER}" fill="none" stroke="${glass.shade}" stroke-width="1.2" opacity="0.6"/>` +
    // 光（左の縦の光・その下の短い光・右の細い照り返し）
    `<path d="M24.6 61 Q22.4 92 25.4 119" fill="none" stroke="${WHITE}" stroke-width="4.6" stroke-linecap="round" opacity="0.85"/>` +
    `<path d="M27.2 127.5 Q28.4 131 31 133.4" fill="none" stroke="${WHITE}" stroke-width="3.4" stroke-linecap="round" opacity="0.7"/>` +
    `<path d="M96.6 64 Q98 92 96 118" fill="none" stroke="${WHITE}" stroke-width="1.8" stroke-linecap="round" opacity="0.5"/>` +
    // ふた（下の落ち影も、ふたと一緒に飛ぶ。ふたが無くなったあと、口に影だけ残らない）
    `<g class="jar-lid">` +
    `<path d="M34.6 35.6 H85.4 V38.2 Q60 41.6 34.6 38.2 Z" fill="${glass.deep}" opacity="0.3"/>` +
    `<rect x="37" y="6" width="46" height="11" rx="4.6" fill="${paint("jar-knob")}"/>` +
    `<path d="M42 9.4 H66" stroke="${WHITE}" stroke-width="2" stroke-linecap="round" opacity="0.5"/>` +
    `<rect x="26" y="14" width="68" height="21" rx="6" fill="${paint("jar-lid")}"/>` +
    ridges +
    `<path d="M32 18 H74" stroke="${WHITE}" stroke-width="2.2" stroke-linecap="round" opacity="0.6"/>` +
    `<path d="M28 30.6 Q28.4 35 34 35 H86 Q91.6 35 92 30.6 Q89 32.6 84 32.6 H36 Q31 32.6 28 30.6 Z" fill="${lid.deep}" opacity="0.5"/>` +
    `</g>`;
  return `<svg class="party-jar-svg" viewBox="0 0 120 150" aria-hidden="true" focusable="false">${uniqueIds(body)}</svg>`;
}

// びんの中身（遊びごとに星・ふうせん・魚…）は art/partyThemeArt.js の jarItemsHtml。

/**
 * 観客の魚（左向き。viewBox 120x80）。押すと 出てくる の観客と行進、さかなつり のびんの中身。
 * びんの中では小さく何匹も並ぶので、グラデーションを使わず、面の重ねで描く（背の光・おなかの淡い面・
 * 下の影・暗いひれ）。光は左上から。裏返して使う所は無い。
 */
export function fishSvg(color) {
  const tone = toneOf(color);
  return (
    `<svg viewBox="0 0 120 80" aria-hidden="true" focusable="false">` +
    // 尾びれ・背びれ（体より暗い）
    `<path d="M91 40 C 100 30, 108 23, 116 17 C 119.4 26, 117 34, 111.6 40 C 117 46, 119.4 54, 116 63 C 108 57, 100 50, 91 40 Z" fill="${tone.shade}"/>` +
    `<path d="M99.6 40 L 111.4 28.6 M100.6 40 H 110.6 M99.6 40 L 111.4 51.4" fill="none" stroke="${tone.deep}" stroke-width="1.8" stroke-linecap="round" opacity="0.5"/>` +
    `<path d="M40 14.6 C 46 4, 62 0.6, 76 8.6 C 71 10.6, 68 14, 67.6 18.4 Z" fill="${tone.shade}"/>` +
    // 体
    `<path d="M9 41 C 9 22.6, 30 10, 54 10 C 76 10, 92 24, 98 38 Q 99.6 40.6 98 43 C 92 57, 76 70, 54 70 C 30 70, 9 59.6, 9 41 Z" fill="${tone.base}"/>` +
    // おなかの淡い面と、いちばん下の影
    `<path d="M10.4 48 C 20 58.6, 42 63, 64 59 C 79 56, 90 50, 96.6 45.4 C 90 58, 75 70, 54 70 C 32 70, 14 62, 10.4 48 Z" fill="${tone.tint}" opacity="0.62"/>` +
    `<path d="M24 62.6 C 40 69.6, 64 70.4, 84 59.6 C 78 66.4, 66 70, 54 70 C 42 70, 32 67.4, 24 62.6 Z" fill="${tone.shade}" opacity="0.6"/>` +
    // 背の光
    `<path d="M24.6 24 C 34 15.6, 49 13.4, 62 16.4" fill="none" stroke="${tone.light}" stroke-width="4.2" stroke-linecap="round"/>` +
    // えら・胸びれ
    `<path d="M45 29.6 C 49.4 37.6, 49.4 48, 45 55.6" fill="none" stroke="${tone.shade}" stroke-width="2.2" stroke-linecap="round" opacity="0.7"/>` +
    `<path d="M57 45 C 65 40.6, 76 44, 79 54.6 C 71 57, 62 53, 57 45 Z" fill="${tone.shade}"/>` +
    // 目・ほっぺ・口
    `<circle cx="27.4" cy="35" r="8.8" fill="${WHITE}"/>` +
    eye(27, 35.4, 5.7) +
    `<ellipse cx="34.6" cy="50.4" rx="5.2" ry="3.3" fill="${tone.tint}" opacity="0.8"/>` +
    `<path d="M12.6 49.4 q 6.4 5.6 12.8 1" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>` +
    `</svg>`
  );
}

/** 観客の並び（右下から。right・bottom は画面の割合 %）。 */
export const PARTY_FANS = Object.freeze([
  { right: 3, bottom: 7, color: TONE.pink.base },
  { right: 14, bottom: 6, color: TONE.green.base },
  { right: 7.5, bottom: 19, color: TONE.magenta.base },
  { right: 19, bottom: 17, color: TONE.red.base },
  { right: 2.5, bottom: 31, color: TONE.gold.base },
  { right: 13.5, bottom: 30, color: TONE.sky.base },
]);

const BUNTING_TONES = [TONE.pink, TONE.green, TONE.blue, TONE.gold, TONE.magenta, TONE.sky, TONE.red];

/**
 * 旗（ガーランド）。横幅いっぱいに2つのたるみ。旗は布の三角で、右半分に折り目の影、上の縁に明るい
 * 折り返し。ひもは明るい茶（暗い海の上でも、明るい空の上でも見える明るさ）。
 */
export function buntingSvg() {
  const width = 1180;
  const yAt = (x) => 8 + 30 * Math.sin(Math.PI * ((x % (width / 2)) / (width / 2)));
  const at = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  let rope = "M0 8";
  for (let x = 10; x <= width; x += 10) rope += ` L${x} ${yAt(x).toFixed(1)}`;
  let flags = "";
  for (let i = 0; i < 16; i += 1) {
    const x = 37 + i * 73.75;
    const tone = BUNTING_TONES[i % BUNTING_TONES.length];
    // ひもは たるんでいるので、旗の上の辺も、その傾きに合わせる。
    const left = yAt(x - 24);
    const right = yAt(x + 24);
    const tip = (left + right) / 2 + 45;
    flags +=
      `<path d="M${at(x - 24, left)} L${at(x + 24, right)} L${at(x, tip)} Z" fill="${tone.base}"/>` +
      `<path d="M${at(x + 4, (left * 20 + right * 28) / 48)} L${at(x + 24, right)} L${at(x, tip)} Z" fill="${tone.shade}" opacity="0.75"/>` +
      `<path d="M${at(x - 24, left)} L${at(x + 24, right)} L${at(x + 20.6, right + 5.6)} L${at(x - 20.6, left + 5.6)} Z" fill="${tone.light}"/>`;
  }
  return (
    `<svg class="party-bunting" viewBox="0 0 ${width} 96" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
    `${flags}<path d="${rope}" fill="none" stroke="${TONE.tan.shade}" stroke-width="3.4"/>` +
    `<path d="${rope}" fill="none" stroke="${TONE.tan.light}" stroke-width="1.1" transform="translate(0 -0.9)"/></svg>`
  );
}

// 海の背景（泡・海藻・光の筋・水面・砂）は art/seaArt.js。ここから同じ名前で出し直す。
export { SEA_RAYS_HTML, seaBubblesHtml, seaSceneHtml, seaSurfaceSvg, seaWeedsHtml } from "./seaArt.js";
