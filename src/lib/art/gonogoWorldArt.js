// =====================================================================
// art/gonogoWorldArt.js — 「高い音だけ」（れんしゅうの回）の世界の絵
//
// 夕方の丘の小さな音楽会。紫の台（ホームのタイルと同じ #990099）の中に明るい舞台を置き、
// 音の玉が舞台の太鼓へ降りてくる。描き方は、ほかの絵と同じ決まり（art/artKit.js。2026-11-28 に
// 描き直した）: 真っ黒の輪郭線を使わず、左上からの光で、面の明暗・重なる所の落ち影・光で形を見せる。
// 色は art/palette.js。画像ファイルではなく SVG の文字列で持つ（オフラインで動かすため、色を
// 1か所で変えられるため）。飾りは常に aria-hidden。黄色（#FFC83D）は走査の枠の色なので使わない。
//
// グラデーション（id が要る）を使うのは、太鼓・盾・幕・丘・木・雲だけ。音の玉と看板の印は、単色の面と
// 半透明の重ねで描く: 玉は拍の数だけ作られて動き続ける。看板の印は、いつも同じ文字列であることを
// 検査が見ている（id を持つと、呼ぶたびに文字列が変わる）。
// 左右に1つずつ置く絵（幕・木）は、左と右を別に描く。CSS で裏返すと、片方だけ光が逆から当たって見える。
//
// 守る線:
//   - この絵は games/rhythmVisuals.js が、高い音だけの れんしゅうの回にだけ差し込む。
//     そくていの回（と、ほかのリズムの遊び）は今までの見え方のまま。
//   - 合図は音。音の玉の絵に、高い音と低い音を見分ける手がかりを足さない。今までの
//     手がかり（手がかりを出す回の、丸い玉＋星／四角い箱＋立方体、寒い色／暖かい色）と
//     同じ強さの違いだけを描く。顔・上下の矢印・音の高さに見える並び（五線など）は
//     入れない——どちらかを「押す／待つ」と読める絵にすると、課題の中身が変わる。
//   - 背景に音符の飾りを置かない（流れてくる玉と取り違えうる）。背景は動かさない
//     （拍の手がかりとして読めてしまう動きを、合図の外に作らない）。
//   - 玉・太鼓・判定の位置と大きさ、出てくる時刻は styles.css と rhythm.js のまま。
//     ここで変えるのは中身の絵だけ。
// =====================================================================

import { CREAM, INK, TONE, UI_PURPLE, WHITE } from "./palette.js";
import { linearGradient, paint, radialGradient, uniqueIds } from "./artKit.js";

/**
 * 見え方の版。session.config.artVersion に残し、リズムの CSV の最後の列に出す
 * （決まりは src/lib/artVersion.js。記録するのは「その回に見せた絵の版」）。
 *   1 … Font Awesome と CSS の絵（暗い紺・六角形の網・光る玉）。そくていの回は今もこの見え方。
 *       ほかのリズムの遊び（リズム練習・続けて・そくてい）も 1 のまま
 *   2 … 高い音だけの れんしゅうの回だけ、このファイルの SVG の絵と音楽会の世界にした
 *       （2026-10-01）。玉・太鼓の位置と大きさ、出てくる時刻、判定は 1 と同じ
 *   3 … 玉・太鼓・盾・幕・背景を、黒い輪郭線を使わない描き方へ描き直した（2026-11-28。art/artKit.js）。
 *       高い音と低い音の玉は、同じ作り方・同じ強さの光と影にしてある（見分ける手がかりは 2 と同じ）。
 *       玉・太鼓の位置と大きさ、出てくる時刻、判定は 1 と同じ。なお、2026-11-25 から、ホームの
 *       音あそびは、れんしゅうの回では音楽室へ進む（views/home.js）。この世界は、いまホームからは
 *       開けない（検査は、高い音だけを直接ひらいて確かめている）。
 */
export const GONOGO_ART_VERSION = 3;

const f2 = (value) => Number(value.toFixed(2));

function svg(viewBox, body, className = "") {
  const cls = className ? ` class="${className}"` : "";
  return `<svg${cls} viewBox="${viewBox}" aria-hidden="true" focusable="false">${body}</svg>`;
}

/** 5つの角の星（中心・外半径・内半径）。 */
function starPoints(cx, cy, outer, inner) {
  const points = [];
  for (let index = 0; index < 10; index += 1) {
    const radius = index % 2 === 0 ? outer : inner;
    const angle = (-90 + index * 36) * (Math.PI / 180);
    points.push(`${(cx + radius * Math.cos(angle)).toFixed(1)} ${(cy + radius * Math.sin(angle)).toFixed(1)}`);
  }
  return `M${points.join(" L")} Z`;
}

// --- 看板の印（ホームのタイルの絵と同じ、並んだ木琴の板） -------------------

/**
 * 看板の丸の中の絵。拍とは関係なく、ずっと同じ。
 * 板（gi-bar）は、同じ色相の濃い色のふちを持つ単色の面。くっきり表示は、この面を白と黒に塗り替える。
 * 光（左の縦の線）・下の陰り・板を留める点・足もとの影は gi-soft（くっきり表示では出さない）。
 * グラデーションは使わない: id を持つと、呼ぶたびに文字列が変わる（検査は、れんしゅうの回の看板が
 * いつも同じ絵であることを、文字列で見ている）。
 */
export function gonogoIconSvg() {
  const bars = [
    [7, 26, TONE.pink],
    [17, 21, TONE.gold],
    [27, 16, TONE.green],
    [37, 11, TONE.sky],
  ]
    .map(
      ([x, y, tone]) =>
        `<rect class="gi-bar" x="${x}" y="${y}" width="8" height="${40 - y}" rx="3" fill="${tone.base}" stroke="${tone.deep}" stroke-width="2.5"/>` +
        `<path class="gi-soft" d="M${x + 1.25} 35.4 H${x + 6.75} V37.2 Q${x + 6.75} 38.75 ${x + 5.2} 38.75 H${x + 2.8} Q${x + 1.25} 38.75 ${x + 1.25} 37.2 Z" fill="${tone.shade}"/>` +
        `<path class="gi-soft" d="M${x + 2.5} ${y + 5.6} V34.6" fill="none" stroke="${WHITE}" stroke-width="1.7" stroke-linecap="round" opacity="0.5"/>` +
        `<circle class="gi-soft" cx="${x + 4}" cy="${y + 3.4}" r="1" fill="${WHITE}" opacity="0.9"/>`
    )
    .join("");
  return svg("0 0 52 48", `<ellipse class="gi-soft" cx="26.6" cy="42.4" rx="21.5" ry="2" fill="${INK}" opacity="0.14"/>${bars}`, "gonogo-icon");
}

// --- 音の玉（手がかりを出す回の、流れてくる玉） -----------------------------
// viewBox はどちらも 100x100。箱の大きさは styles.css の .rhythm-note のまま。
// 色は CSS（world-gonogo.css）が部品の class で塗る。当たった・外れた・くっきり表示で
// 塗り替えるため（rn-body 地 / rn-shade 影 / rn-shine 光 / rn-mark 中の印 / rn-edge ふち）。
//
// 光は左上から。2つの玉の立体は、同じ数字（NOTE_DEPTH）から同じ手順で作る:
//   - 右下の影と左上の明るい面: 面を (shift, shift) だけずらして欠いた残り。丸も四角も同じ作り方で、
//     広さは面の 20.8% と 21.5%（ほぼ同じ）
//   - 左上の光の線: 面の端から同じ距離・同じ長さ
//   - ふちの光: ふちの線の左上の側に、同じ長さ
//   - 印の下の落ち影: 同じずれ・同じ濃さ
// 太さと濃さは、CSS が2つの玉を1つの決まりで塗る。どちらかの玉だけを立体的に・目立つようにすると、
// 今までの手がかり（形・色・中の印）のほかに、見分ける手がかりが増える。
// 地の色は CSS が塗り替えるので、影と光の色はここで決め打ちしない: 影は CSS が同じ色相の濃い色で
// 塗り、明るい面・ふちの光・落ち影は、白と深い紺を半透明で重ねる（rn-soft。くっきり表示では出さない）。
// グラデーションは使わない（玉は拍の数だけ作られて動き続ける。id も要らない）。
const NOTE_DEPTH = Object.freeze({
  shift: 10, // 影と明るい面を作るときに、面をずらす量
  shineInset: 12, // 面の端から、光の線の中心まで
  shineLength: 40, // 光の線の長さ
  rimLength: 75, // ふちの光の長さ
  drop: Object.freeze([1.8, 2.6]), // 印の下の落ち影をずらす量
});

/**
 * 円（中心 cx,cy・半径 r）の右下の三日月。同じ円を左上へ (shift, shift) ずらして欠いた残りで、
 * 両端は細く消える。
 */
function lowerRightLune(cx, cy, r, shift) {
  const toChord = shift / Math.SQRT2; // 2つの円が交わる弦までの、中心からの距離
  const mx = cx - shift / 2;
  const my = cy - shift / 2;
  const step = Math.sqrt(r * r - toChord * toChord) / Math.SQRT2;
  const upperRight = `${f2(mx + step)} ${f2(my - step)}`;
  const lowerLeft = `${f2(mx - step)} ${f2(my + step)}`;
  return `M${upperRight} A${r} ${r} 0 1 1 ${lowerLeft} A${r} ${r} 0 0 0 ${upperRight} Z`;
}

/** 丸い玉（中心 50,50・半径 43）の右下の影。 */
function ballShade() {
  return lowerRightLune(50, 50, 43, NOTE_DEPTH.shift);
}

/**
 * 四角い箱（8〜92・角の丸み 17）の右下の影。同じ四角を左上へ (shift, shift) ずらして欠いた残りで、
 * 右と下の辺に沿う帯になる。両端は、角の丸みどうしが交わる所で細く消える。
 */
function boxShade() {
  const d = NOTE_DEPTH.shift;
  const reach = Math.sqrt(17 * 17 - (d * d) / 2) / Math.SQRT2;
  const tipX = f2(75 - d / 2 + reach); // 右上の先（左下の先は、これを斜めに折り返した点）
  const tipY = f2(25 - d / 2 - reach);
  return (
    `M${tipX} ${tipY} A17 17 0 0 1 92 25 V75 A17 17 0 0 1 75 92 H25 A17 17 0 0 1 ${tipY} ${tipX} ` +
    `A17 17 0 0 0 ${25 - d} ${92 - d} H${75 - d} A17 17 0 0 0 ${92 - d} ${75 - d} V${25 - d} A17 17 0 0 0 ${tipX} ${tipY} Z`
  );
}

/** 円に沿う弧（角度は度で、0 が右・時計回り。左上は 225）。 */
function arcAt(cx, cy, r, from, to) {
  const at = (deg) => `${f2(cx + r * Math.cos((deg * Math.PI) / 180))} ${f2(cy + r * Math.sin((deg * Math.PI) / 180))}`;
  return `M${at(from)} A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to)}`;
}

/** 玉と太鼓（中心 50,50）の円に沿う弧。 */
function ringArc(r, from, to) {
  return arcAt(50, 50, r, from, to);
}

/** 左上を真ん中にした、長さ length の弧。 */
function upperLeftArc(r, length) {
  const half = ((length / r) * 90) / Math.PI;
  return ringArc(r, 225 - half, 225 + half);
}

/** 四角の左上の角に沿う線（辺から inset だけ内側。角の丸みは外の角と同じ中心）。長さ length。 */
function upperLeftCorner(inset, length) {
  const edge = 8 + inset;
  const corner = 17 - inset;
  const arm = f2(25 + (length - (Math.PI / 2) * corner) / 2);
  return `M${edge} ${arm} V25 A${corner} ${corner} 0 0 1 25 ${edge} H${arm}`;
}

/** 明るい面（影と同じ形を、真ん中で半回転させて左上へ）。 */
function litPlane(shade) {
  return `<path class="rn-soft rn-lit" d="${shade}" transform="rotate(180 50 50)" fill="${WHITE}" opacity="0.18"/>`;
}

/** ふちの光（ふちの線の上に重ねる）。 */
function rimLight(d) {
  return `<path class="rn-soft rn-rim" d="${d}" fill="none" stroke="${WHITE}" stroke-width="2.4" stroke-linecap="round" opacity="0.38"/>`;
}

/** 印の下の落ち影（印と同じ形を右下へずらす）。 */
function markDrop(d) {
  const [dx, dy] = NOTE_DEPTH.drop;
  return `<path class="rn-soft rn-drop" d="${d}" transform="translate(${dx} ${dy})" fill="${INK}" stroke="${INK}" stroke-width="4" stroke-linejoin="round" opacity="0.22"/>`;
}

const STAR = starPoints(50, 52, 23, 10.5);
/** 立方体の外まわり（落ち影に使う）。 */
const CUBE_OUTLINE = "M50 27 L71 38 L71 62 L50 73 L29 62 L29 38 Z";

const GO_NOTE =
  `<circle class="rn-body" cx="50" cy="50" r="43"/>` +
  litPlane(ballShade()) +
  `<path class="rn-shade" d="${ballShade()}"/>` +
  `<path class="rn-shine" d="${upperLeftArc(43 - NOTE_DEPTH.shineInset, NOTE_DEPTH.shineLength)}" fill="none" stroke-linecap="round"/>` +
  markDrop(STAR) +
  `<path class="rn-mark" d="${STAR}" stroke-linejoin="round"/>` +
  `<circle class="rn-edge" cx="50" cy="50" r="43"/>` +
  rimLight(upperLeftArc(43, NOTE_DEPTH.rimLength));

const NOGO_NOTE =
  `<rect class="rn-body" x="8" y="8" width="84" height="84" rx="17"/>` +
  litPlane(boxShade()) +
  `<path class="rn-shade" d="${boxShade()}"/>` +
  `<path class="rn-shine" d="${upperLeftCorner(NOTE_DEPTH.shineInset, NOTE_DEPTH.shineLength)}" fill="none" stroke-linecap="round"/>` +
  markDrop(CUBE_OUTLINE) +
  // 立方体（上・左・右の面）。今までの手がかりの印と同じ意味のまま、平たい絵にする。
  `<path class="rn-mark rn-mark-top" d="M50 27 L71 38 L50 49 L29 38 Z" stroke-linejoin="round"/>` +
  `<path class="rn-mark rn-mark-left" d="M29 38 L50 49 L50 73 L29 62 Z" stroke-linejoin="round"/>` +
  `<path class="rn-mark rn-mark-right" d="M71 38 L71 62 L50 73 L50 49 Z" stroke-linejoin="round"/>` +
  `<rect class="rn-edge" x="8" y="8" width="84" height="84" rx="17"/>` +
  rimLight(upperLeftCorner(0, NOTE_DEPTH.rimLength));

/**
 * 流れてくる玉の中身。kind は "go"（高い音）か "nogo"（低い音）。
 * 形と色の違いは、今までの手がかり（丸＋星 / 四角＋立方体）と同じだけ。
 */
export function gonogoNoteSvg(kind) {
  return svg("0 0 100 100", kind === "nogo" ? NOGO_NOTE : GO_NOTE, "rhythm-note-art");
}

// --- 舞台の太鼓（押すところ。styles.css の .rhythm-pulse の中に描く） ----------

/**
 * 上から見た太鼓。拍で大きさが変わるのは外側の .rhythm-pulse（rhythm.js）。
 * 胴は台と同じ紫、皮は生成り、びょうは白。光は左上から: 胴は左上が明るく右下が深い。皮は
 * 少しふくらんだ面で、縁へ向かって陰る。びょうと皮の縁には、右下へ小さな落ち影。
 * 見かけの大きさは前の絵（半径 46 に輪郭 5）と同じ、半径 48.5。足もとの影だけが外へ出る。
 */
export function gonogoPadSvg() {
  const rim = TONE.purple;
  const defs =
    `<defs>` +
    radialGradient("pad-ground", [0.5, 0.5, 0.5], [[0.7, INK, 0.3], [1, INK, 0]]) +
    linearGradient("pad-rim", [0.14, 0.1, 0.88, 0.92], [[0, TONE.magenta.base], [0.38, UI_PURPLE], [1, rim.deep]]) +
    radialGradient("pad-head", [0.37, 0.33, 0.78], [[0, CREAM.tint], [0.42, CREAM.light], [0.74, CREAM.base], [1, CREAM.shade]]) +
    // 皮の縁（胴に巻きこまれる所）の陰り。
    radialGradient("pad-roll", [0.5, 0.5, 0.5], [[0.8, CREAM.deep, 0], [1, CREAM.deep, 0.5]]) +
    `</defs>`;
  let studs = "";
  for (let index = 0; index < 8; index += 1) {
    const angle = (index * 45 + 22.5) * (Math.PI / 180);
    const x = 50 + 41.6 * Math.cos(angle);
    const y = 50 + 41.6 * Math.sin(angle);
    studs +=
      `<circle cx="${f2(x + 0.7)}" cy="${f2(y + 1)}" r="3.2" fill="${INK}" opacity="0.32"/>` +
      `<circle cx="${f2(x)}" cy="${f2(y)}" r="3" fill="${TONE.snow.shade}"/>` +
      `<circle cx="${f2(x - 0.45)}" cy="${f2(y - 0.55)}" r="2.3" fill="${WHITE}"/>`;
  }
  return uniqueIds(
    svg(
      "0 0 100 100",
      defs +
        `<circle cx="54" cy="56" r="50" fill="${paint("pad-ground")}"/>` +
        `<circle cx="50" cy="50" r="48.5" fill="${paint("pad-rim")}"/>` +
        `<circle cx="50" cy="50" r="47.8" fill="none" stroke="${rim.deep}" stroke-width="1.4" opacity="0.5"/>` +
        // 胴のつや（左上の外の縁に細く、その内側に広く淡く）。
        `<path d="${ringArc(46.4, 170, 284)}" fill="none" stroke="${TONE.magenta.light}" stroke-width="1.8" stroke-linecap="round" opacity="0.75"/>` +
        `<path d="${ringArc(41.6, 196, 258)}" fill="none" stroke="${TONE.magenta.light}" stroke-width="5.4" stroke-linecap="round" opacity="0.22"/>` +
        studs +
        `<circle cx="50.6" cy="50.9" r="36.2" fill="${rim.deep}" opacity="0.8"/>` +
        `<circle cx="50" cy="50" r="34.4" fill="${paint("pad-head")}"/>` +
        `<circle cx="50" cy="50" r="34.4" fill="${paint("pad-roll")}"/>` +
        `<circle cx="50" cy="50" r="22" fill="none" stroke="${TONE.magenta.light}" stroke-width="4" opacity="0.5"/>` +
        `<path d="M29.5 35 Q35 25.5 46.5 22.5" fill="none" stroke="${WHITE}" stroke-width="4.4" stroke-linecap="round" opacity="0.85"/>`,
      "gonogo-pad"
    )
  );
}

// --- 待てたときの盾（押さずに待てた直後だけ出る。styles.css の .rhythm-shield） ------

/**
 * 緑の盾と白い印。くっきり表示は gs-body・gs-side を白と黒に塗り替え、gs-shine と gs-soft を出さない。
 * 見かけの大きさは前の絵（輪郭 6）と同じ。ふちは、黒ではなく緑の濃い色。
 */
export function gonogoShieldSvg() {
  const green = TONE.green;
  const body = "M50 6 L88 19 V47 Q88 79 50 95 Q12 79 12 47 V19 Z";
  const check = "M30 50 L44 64 L70 36";
  const defs =
    `<defs>` +
    linearGradient("shield-body", [0.12, 0.04, 0.9, 0.96], [[0, green.light], [0.42, green.base], [1, green.shade]]) +
    linearGradient("shield-side", [0.2, 0, 0.8, 1], [[0, green.shade], [1, green.deep]]) +
    `</defs>`;
  return uniqueIds(
    svg(
      "0 0 100 100",
      defs +
        // 舞台の上に浮いて見えるよう、右下へ落ち影。
        `<path class="gs-soft" d="${body}" transform="translate(2.4 3.6)" fill="${INK}" stroke="${INK}" stroke-width="6" stroke-linejoin="round" opacity="0.2"/>` +
        `<path class="gs-body" d="${body}" fill="${paint("shield-body")}" stroke="${green.deep}" stroke-width="6" stroke-linejoin="round"/>` +
        // 右半分は陰の面、左半分は光の面（真ん中の稜線で折れた盾）。
        `<path class="gs-side" d="M50 17 L78 27 V47 Q78 71 50 84 Z" fill="${paint("shield-side")}"/>` +
        `<path class="gs-soft" d="M50 17 L22 27 V47 Q22 71 50 84 Z" fill="${WHITE}" opacity="0.13"/>` +
        `<path class="gs-soft" d="M50 17 L78 27 V47 Q78 71 50 84 Q22 71 22 47 V27 Z" fill="none" stroke="${WHITE}" stroke-width="1.6" stroke-linejoin="round" opacity="0.28"/>` +
        // ふちの左上に光。
        `<path class="gs-soft" d="M12.4 46 V19.3 L49 6.8" fill="none" stroke="${WHITE}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity="0.4"/>` +
        `<path class="gs-soft" d="${check}" transform="translate(1.6 2.8)" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" opacity="0.26"/>` +
        `<path class="gs-check" d="${check}" fill="none" stroke="${WHITE}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path class="gs-shine" d="M24 29 V42.5" fill="none" stroke="${WHITE}" stroke-width="4.6" stroke-linecap="round" opacity="0.7"/>`,
      "gonogo-shield"
    )
  );
}

// --- 舞台の中（玉の道より奥。幕と、玉の通り道） -------------------------------

/**
 * 幕（viewBox 100x600。舞台の高さに合わせて縦横に伸びる）。左と右は別の絵: 形は左右対称で、光は
 * どちらも左上から（ひだの左の側が明るく、右の谷が陰る）。前は右の幕を CSS で裏返していたので、
 * 右だけ光が右上から当たって見えた。
 * 色は幕の地（淡い桃）の明暗だけ。主役（玉・太鼓）より控えめにする。
 */
function curtainSvg(side) {
  const pink = TONE.magenta;
  // 右の幕は、形だけを左右に折り返す。
  const x = (value) => (side === "right" ? 100 - value : value);
  const body = `M${x(0)} 0 H${x(96)} Q${x(84)} 120 ${x(90)} 250 Q${x(64)} 262 ${x(60)} 300 Q${x(58)} 420 ${x(70)} 600 H${x(0)} Z`;
  const band = `M${x(50)} 252 Q${x(76)} 250 ${x(92)} 244 L${x(96)} 262 Q${x(78)} 272 ${x(54)} 274 Z`;
  // ひだ（左から右へ: 明るい稜線 → 陰る谷）を3つ。右の幕でも、向きは同じ。
  const pleats = [];
  for (let index = 0; index < 3; index += 1) {
    const from = index / 3;
    pleats.push([f2(from), pink.light, 0.36], [f2(from + 0.09), pink.light, 0.26], [f2(from + 0.25), pink.light, 0.5], [f2(from + 0.32), pink.light, 0.38]);
  }
  pleats.push([1, pink.light, 0.36]);
  const defs = `<defs>${linearGradient("curtain-pleats", [0, 0, 100, 0], pleats, { user: true })}</defs>`;
  const folds = [
    `M${x(26)} 0 Q${x(20)} 130 ${x(30)} 248`,
    `M${x(54)} 0 Q${x(46)} 130 ${x(60)} 258`,
    `M${x(34)} 314 Q${x(30)} 460 ${x(38)} 600`,
  ].join(" ");
  // 留め帯の光は、帯の上の縁（どちらの幕でも上が明るい）。
  const bandLight = `M${x(55)} 256.5 Q${x(76)} 254.5 ${x(91)} 249.5`;
  return uniqueIds(
    `<svg class="gonogo-curtain is-${side}" viewBox="0 0 100 600" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
      defs +
      `<path d="${body}" fill="${pink.tint}"/>` +
      `<path d="${body}" fill="${paint("curtain-pleats")}"/>` +
      `<path d="${folds}" fill="none" stroke="${pink.light}" stroke-width="3.4" stroke-linecap="round" opacity="0.45"/>` +
      // 留め帯と、その下に落ちる影。
      `<path d="${band}" transform="translate(0 7)" fill="${pink.shade}" opacity="0.26"/>` +
      `<path d="${band}" fill="${pink.base}"/>` +
      `<path d="${bandLight}" fill="none" stroke="${pink.light}" stroke-width="3" stroke-linecap="round" opacity="0.8"/>` +
      `</svg>`
  );
}

/**
 * .rhythm-main-display の最初の子（玉の道・玉・太鼓より奥）。
 * 幕は画面の左右の端だけ。玉が出てくる上の辺には何も置かない（出てくるところを隠すと、
 * 手がかりの見える長さが変わる）。
 */
export function gonogoStageHtml() {
  return `<span class="gonogo-stage" aria-hidden="true">${curtainSvg("left")}${curtainSvg("right")}</span>`;
}

// --- 台の外の世界（夕方の丘） ---------------------------------------------------
// 丘・木・雲は、主役より前に出ない淡い色（palette の mint・purple の淡い段）のまま、やわらかい明暗だけを足す。
// 動かさない。丸い玉や四角い箱に見える形、光る点は置かない（流れてくる玉と取り違えうる）。

/**
 * 雲（viewBox 120x65）。丸いふくらみを重ねたひとかたまりで、右下へ向かって夕方の空の淡い紫に陰る。
 * 外まわりの大きさは前の絵と同じ。
 */
function cloudSvg(className) {
  return uniqueIds(
    `<svg class="gonogo-cloud ${className}" viewBox="0 0 120 65" aria-hidden="true" focusable="false">` +
      `<defs>${linearGradient("cloud", [34, 6, 82, 62], [[0.42, WHITE], [1, TONE.purple.tint]], { user: true })}</defs>` +
      `<g fill="${paint("cloud")}">` +
      `<rect x="8" y="37" width="104" height="22" rx="11"/>` +
      `<circle cx="30" cy="38" r="17"/><circle cx="55" cy="26" r="23"/><circle cx="82" cy="34" r="18"/><circle cx="99" cy="45" r="12"/>` +
      `</g>` +
      `</svg>`
  );
}

/**
 * 木を2本（viewBox 200x180。大きい木が画面の外側）。左と右は別の絵: 並びは左右対称で、光はどちらも左上から。
 * 前は右の木を CSS で裏返していたので、右だけ光が右上から当たって見えた。
 * 葉は、重ねた丸のひとかたまり（外まわりの大きさは前の絵と同じ）。色は木の全体に1つのグラデーションを
 * 掛ける（丸ごとに掛けると、重なりに継ぎ目が出る）。
 */
function treeSvg(side) {
  const x = (value) => (side === "right" ? 200 - value : value);
  const leaf = TONE.mint;
  const trunk = TONE.brown;
  /**
   * @param {string} name グラデーションの名前
   * @param {number} cx 幹の位置
   * @param {number[][]} lobes 葉の丸 [中心からの横のずれ, 中心の高さ, 半径]。最初が真ん中の大きい丸
   * @param {number[]} box 葉の外まわり [上, 下, 半分の幅]
   * @param {Array} stops 葉の色（左上から右下へ）
   */
  const tree = (name, cx, lobes, [top, bottom, half], stops) => {
    const sign = side === "right" ? -1 : 1;
    const placed = lobes.map(([dx, cy, r]) => [f2(cx + sign * dx), cy, r]);
    const circles = placed.map(([px, cy, r]) => `<circle cx="${px}" cy="${cy}" r="${r}"/>`).join("");
    // 上の2つ・下の2つを、それぞれ左から並べる（右の木では、並びが逆になる）。
    const [upperLeft] = placed.slice(1, 3).sort((a, b) => a[0] - b[0]);
    const [lowerLeft, lowerRight] = placed.slice(3).sort((a, b) => a[0] - b[0]);
    const [, mainY, mainR] = lobes[0];
    // 幹は、根もとが少し広い。上の端は葉の中に隠れる。
    const trunkTop = mainY + mainR * 0.2;
    const under = bottom - 3;
    return {
      defs: linearGradient(`leaf-${name}`, [cx - half, top, cx + half, bottom], stops, { user: true }),
      trunk:
        `<path d="M${cx - 7.5} 180 Q${cx - 4.8} 164 ${cx - 4.4} ${f2(trunkTop)} H${cx + 4.4} Q${cx + 4.8} 164 ${cx + 7.5} 180 Z" fill="${trunk.light}"/>` +
        // 幹の右の側は陰り、葉のすぐ下には葉の影が落ちる。
        `<path d="M${cx + 0.8} 180 L${cx + 1.2} ${f2(trunkTop)} H${cx + 4.4} Q${cx + 4.8} 164 ${cx + 7.5} 180 Z" fill="${trunk.base}" opacity="0.38"/>` +
        `<path d="M${cx - 4.7} ${under + 13} L${cx - 4.4} ${f2(trunkTop)} H${cx + 4.4} L${cx + 4.7} ${under + 8} Z" fill="${trunk.shade}" opacity="0.4"/>`,
      crown:
        `<g fill="${paint(`leaf-${name}`)}">${circles}</g>` +
        // 右下のふくらみの下の側に陰り、左上のふくらみに光。
        `<path d="${lowerRightLune(lowerRight[0], lowerRight[1], lowerRight[2], f2(lowerRight[2] * 0.44))}" fill="${leaf.deep}" opacity="0.17"/>` +
        `<path d="${lowerRightLune(lowerLeft[0], lowerLeft[1], lowerLeft[2], f2(lowerLeft[2] * 0.26))}" fill="${leaf.deep}" opacity="0.1"/>` +
        `<ellipse cx="${f2(cx - mainR * 0.3)}" cy="${f2(mainY - mainR * 0.3)}" rx="${f2(mainR * 0.46)}" ry="${f2(mainR * 0.28)}" transform="rotate(-32 ${f2(cx - mainR * 0.3)} ${f2(mainY - mainR * 0.3)})" fill="${WHITE}" opacity="0.1"/>` +
        `<path d="${arcAt(upperLeft[0], upperLeft[1], f2(upperLeft[2] * 0.62), 192, 288)}" fill="none" stroke="${leaf.tint}" stroke-width="${f2(upperLeft[2] * 0.22)}" stroke-linecap="round" opacity="0.62"/>`,
    };
  };
  // 外まわりは前の絵と同じ: 大きい木は横 4〜102・縦 50〜140、小さい木は横 108〜186・縦 78〜150。
  const big = tree(
    "big",
    x(52),
    [[0, 96, 38], [-19, 75, 25], [19, 77, 23], [-27, 113, 21], [26, 115, 24]],
    [50, 140, 49],
    [[0, leaf.light], [0.45, leaf.base], [1, leaf.shade]]
  );
  const small = tree(
    "small",
    x(146),
    [[0, 114, 29], [-14, 97, 19], [14, 99, 18], [-21, 128, 17], [20, 130, 19]],
    [78, 150, 39],
    [[0, leaf.light], [1, leaf.base]]
  );
  return uniqueIds(
    `<svg class="gonogo-trees is-${side}" viewBox="0 0 200 180" aria-hidden="true" focusable="false">` +
      `<defs>${big.defs}${small.defs}</defs>` +
      small.trunk +
      small.crown +
      big.trunk +
      big.crown +
      `</svg>`
  );
}

const FAR_HILL = "M0 560 Q170 420 360 520 Q560 400 780 510 Q990 420 1200 500 V800 H0Z";
const MID_HILL = "M0 640 Q220 540 450 610 Q690 520 900 600 Q1060 560 1200 620 V800 H0Z";
const NEAR_HILL = "M0 722 Q300 670 610 712 Q930 668 1200 712 V800 H0Z";

/** 丘（遠い順に、淡い紫・淡い緑・緑）。稜線が少し明るく、ふもとへ向かって静かに深くなる。 */
function hillsSvg() {
  const far = TONE.purple;
  const leaf = TONE.mint;
  return uniqueIds(
    `<svg class="gonogo-hills" viewBox="0 0 1200 800" preserveAspectRatio="none" aria-hidden="true" focusable="false">` +
      `<defs>` +
      linearGradient("hill-far", [0, 0, 0, 1], [[0, far.light, 0.03], [0.5, far.light, 0.12]]) +
      linearGradient("hill-mid", [0, 0, 0, 1], [[0, leaf.light, 0.28], [0.6, leaf.light, 0.58]]) +
      linearGradient("hill-near", [0, 0, 0, 1], [[0, TONE.sage.base, 0.22], [1, TONE.sage.base, 0.5]]) +
      `</defs>` +
      `<path d="${FAR_HILL}" fill="${far.tint}"/><path d="${FAR_HILL}" fill="${paint("hill-far")}"/>` +
      `<path d="${MID_HILL}" fill="${TONE.turf.tint}"/><path d="${MID_HILL}" fill="${paint("hill-mid")}"/>` +
      `<path d="${NEAR_HILL}" fill="${leaf.light}"/><path d="${NEAR_HILL}" fill="${paint("hill-near")}"/>` +
      `</svg>`
  );
}

/**
 * .rhythm-world の最初の子（紫の台より奥）。空は CSS の地、丘・木・雲は静止した絵。
 * 台が画面のほとんどを使うので、見えるのは台の左右と上下の縁だけ。
 */
export function gonogoSceneryHtml() {
  return `<span class="gonogo-scenery" aria-hidden="true">
    ${cloudSvg("is-one")}
    ${cloudSvg("is-two")}
    ${hillsSvg()}
    ${treeSvg("left")}
    ${treeSvg("right")}
  </span>`;
}
