// =====================================================================
// games/baseball.js — 「ボールを 打つ」（野球盤のような、押すだけの遊び）
//
// ボールが投げられて、手前のバットへ転がってくる。押すとバットを振る。
// ボールが出ているあいだに振れば、いつでも必ず当たる（失敗が無い）。
// タイミングが合うほど遠くへ飛ぶ:
//   ぴったり（前後 0.12 秒）   … ホームラン（スタンドへ。はなびと歓声）
//   すこし ずれる（0.3 秒まで）… ヒット（外野へ）
//   大きく ずれる            … ころころ（「あたった！」。これも当たり）
// 振らずに見送ったボールは数えず、もう一度投げる（へこませない）。5回打てば終わり。
//
// 打ち合わせで「誰でも野球盤……クリックだけでバットを振ってボールが飛んでいく。
// これをアプリの中に入れておいてもいい」と例に出た（docs/design-renewal-2026-09-25.md
// §1.9）。はじめの遊び（どこで押してもよい）と、リールのようなタイミングの遊びの
// あいだの一段として、ホームの④に置く。展示会で大勢に試してもらう遊びにもなる。
//
// 測定の課題ではない（taskType なし）。記録は押した回数（logEvent の switch）だけ。
// 判定の時刻は、シェルが入力の入口で取った performance.now()（handleInput の t）。
// 描画のフレームには頼らない。
// =====================================================================

import { BALL_FIELD_ART } from "../art/hakkiriArt.js";
import { eye, limbPath, linearGradient, paint, radialGradient, sparklePath, uniqueIds } from "../art/artKit.js";
import { BLUSH, CREAM, INK_WARM, SKIN, TONE } from "../art/palette.js";
import { BEGINNER_TARGET_PRESSES, celebrate, playPrefsFor } from "./beginnerKit.js";
import { PARTY_FINISH_DELAY_MS, atmosphereFor } from "../atmosphere.js";
import { resolveSureHit } from "../difficultyMode.js";

const GAME_ID = "baseball";

/**
 * 投げてからバットに届くまでの時間（ミリ秒）。この遊びの設定で選ぶ。
 * 2026-11-25 に、札はそのままで一段階ずつ遅くした（2300/1750/1300 から。打ち合わせで
 * 「タイミングの遊びは全体にもう一段階遅く」。保存は札の名前なので、移し替えは要らない）。
 */
export const PITCH_MS = { verySlow: 10000, slow: 6000, normal: 2300, fast: 1750 };
/** 構えてから投げるまで。 */
export const WINDUP_MS = 900;
/** ぴったり（ホームラン）の幅と、ヒットの幅（到着時刻から前後）。 */
export const HOMERUN_WINDOW_MS = 120;
export const HIT_WINDOW_MS = 300;
/** バットを通り過ぎてから、見送りにするまで。 */
export const PASS_GRACE_MS = 320;
/** 打った球が飛んでいる時間。 */
export const FLIGHT_MS = 1300;
/** 見送ったあと、次を投げるまで。 */
export const RETRY_PAUSE_MS = 900;
/** 5本目のあと、けっかへ移るまで。 */
export const FINISH_DELAY_MS = 900;

/**
 * 打った時刻から、当たり方を決める（描画にも時刻にも依存しない純粋関数）。
 * @param {number} deltaMs 押した時刻 − ボールがバットに届く時刻（早いと負）
 * @param {number} [homerunWindowMs] ぴったりの幅。押せば必ず当たる回（difficultyMode.js の
 *   resolveSureHit）は Infinity を渡す。ボールが出ているあいだなら、いつ振ってもホームランになる。
 * @returns {"homerun"|"hit"|"bunt"}
 */
export function judgeSwing(deltaMs, homerunWindowMs = HOMERUN_WINDOW_MS) {
  const miss = Math.abs(deltaMs);
  if (miss <= homerunWindowMs) return "homerun";
  if (miss <= HIT_WINDOW_MS) return "hit";
  return "bunt";
}

// 盤の上の位置（BALL_FIELD_ART の viewBox 0 0 600 600）。
//
// 画面に出すのは、マウンドからホームの手前まで（BOARD_VIEWBOX）。盤の全体を出すと、
// 小さい iPad でボールが直径30px ほど、バットが盤の 1/6 ほどにしかならず、2026-10-21 の
// 打ち合わせで「ボールやバットが小さい」「大きく表示されると見やすい」と言われた。
// 寄せると、同じ画面で2倍ほどの大きさになる。まわりの芝と内野は viewBox の外まで
// 描いてあるので、余白にもそのまま出る（.bb-field の overflow: visible）。
// 打った球は、寄せた範囲の外（スタンドのほう）へ飛んでいって見えなくなる。
const BOARD_VIEWBOX = "130 266 340 364";
const MOUND = { x: 300, y: 405 };
const PLATE = { x: 300, y: 548 };
const PAST = { x: 300, y: 640 };

// ピッチャーとバッター（盤と同じ座標）。2026-10-21 の打ち合わせで「人が打っている、
// 人が投げているのが分かるといい」「バッター、ピッチャーなど表示があるとより良い」と
// 言われた。それまではボールとバットだけが盤の上を動いていた。
//
// 2026-11-28 に、骨格から描き直した（その前は、丸と角丸の四角を積んだ人形だった）:
//   - ピッチャーはマウンドでこちらを向く。足を開いて腰を落とし、グローブを前に出して、投げる腕を
//     振りかぶっている。投げた瞬間に、その腕を振り下ろす（.bb-pitcher.is-throwing）。
//   - バッターはホームの左で、こちらに背を向けて立つ。両手でバットを握り、肩の後ろに構える。
//   - 輪郭線は使わず、左上からの光で描く（art/artKit.js）。本体はグラデーション、重なる所
//     （あごの下・ツバの下・ヘルメットの下・腕の付け根）に落ち影、その上に光。色は art/palette.js。
//
// 動きの軸は CSS が盤の座標で持つ（theme-hakkiri.css）。ここの絵と数字をそろえる:
//   - .bb-pitcher-arm は肩（317,378）。袖の付け根の丸みを、この点に置く。
//   - .bb-bat は手元（262,560）。バットは右へ寝かせて描き、CSS が回す。
//
// バットは2本ある。.bb-bat は振るバットで、押したあいだだけ見える（下から上へ、ホームの上を通って
// ボールを打ち返す。動きは前と同じ）。.bb-bat-ready は構えのバットで、振っているあいだは隠れる
// （theme-hakkiri.css の「.bb-bat.is-swinging + .bb-bat-ready」。だから .bb-bat のすぐ後ろに置く）。
// 構えのバットを1本のまま回すと、肩の後ろからホームの上まで遠回りになり、ボールが先に飛んでしまう。
// どちらのバットにも、握った両手が付いている（腕は体の側にあり、手元まで伸びている）。
const UNIFORM = TONE.snow;
const TEAM_P = TONE.vermilion;
const TEAM_B = TONE.navy;
const SHOE = TONE.slate;
const HAIR = TONE.brown.deep;
/** 動きの軸（theme-hakkiri.css の transform-origin と同じ数字）。 */
export const BASEBALL_PIVOTS = Object.freeze({ pitcherArm: Object.freeze({ x: 317, y: 378 }), bat: Object.freeze({ x: 262, y: 560 }) });

/** 面の角を丸める（同じ塗りの細い線を足す）。 */
const ROUND_EDGE = (name) => ` stroke="${paint(name)}" stroke-width="1.6" stroke-linejoin="round"`;
const plane = (d, fill, extra = "") => `<path d="${d}" fill="${fill}"${extra}></path>`;
const line = (d, color, width, extra = "") =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}></path>`;

/**
 * 半そで（肩 (sx,sy) から腕の向き (ex,ey) へ伸びる白い袖）。肩の側は丸く、先はまっすぐ切る。
 * 返すのは、袖の面（shape）と、先の縁の線（hem。チームの色の縁取りにする）。
 */
function sleeve(sx, sy, ex, ey, { r = 5.2, length = 6.6, hem = 4.7 } = {}) {
  const reach = Math.hypot(ex - sx, ey - sy);
  const ux = (ex - sx) / reach;
  const uy = (ey - sy) / reach;
  const f = (value) => Number(value.toFixed(2));
  const hx = sx + ux * length;
  const hy = sy + uy * length;
  const a = `${f(sx - uy * r)} ${f(sy + ux * r)}`;
  const b = `${f(hx - uy * hem)} ${f(hy + ux * hem)}`;
  const c = `${f(hx + uy * hem)} ${f(hy - ux * hem)}`;
  const e = `${f(sx + uy * r)} ${f(sy - ux * r)}`;
  return { shape: `M${a} L${b} L${c} L${e} A${r} ${r} 0 0 0 ${a} Z`, hem: `M${b} L${c}` };
}

const BASEBALL_DEFS = `<defs>${[
  // 足もとの影（土の上・芝の上）。真ん中が濃く、外へ消える。
  radialGradient("bb-shadow-dirt", [0.5, 0.5, 0.5], [[0, TONE.brown.deep, 0.5], [0.55, TONE.brown.deep, 0.3], [1, TONE.brown.deep, 0]]),
  radialGradient("bb-shadow-grass", [0.5, 0.5, 0.5], [[0, TONE.green.deep, 0.6], [0.55, TONE.green.deep, 0.36], [1, TONE.green.deep, 0]]),
  // 白いユニフォーム（左上が白、右下が青みの影）。胴と袖は、人ごとに絵の座標で塗る（ひと続きに見える）。
  linearGradient("bb-white", [0.1, 0, 0.9, 1], [[0, UNIFORM.tint], [0.45, UNIFORM.base], [1, UNIFORM.shade]]),
  linearGradient("bb-jersey-p", [282, 368, 320, 402], [[0, UNIFORM.tint], [0.45, UNIFORM.base], [1, UNIFORM.shade]], { user: true }),
  linearGradient("bb-jersey-b", [209, 562, 250, 602], [[0, UNIFORM.tint], [0.45, UNIFORM.base], [1, UNIFORM.shade]], { user: true }),
  // 肌（顔・手・腕）。
  radialGradient("bb-skin", [0.36, 0.32, 0.8], [[0, SKIN.tint], [0.45, SKIN.light], [0.8, SKIN.base], [1, SKIN.shade]]),
  linearGradient("bb-skin-arm", [0, 0, 1, 1], [[0, SKIN.light], [0.6, SKIN.base], [1, SKIN.shade]]),
  // チームの色（朱・紺）の布と、帽子・ヘルメット。
  linearGradient("bb-red", [0, 0, 1, 1], [[0, TEAM_P.light], [0.4, TEAM_P.base], [1, TEAM_P.shade]]),
  radialGradient("bb-cap", [0.34, 0.26, 0.85], [[0, TEAM_P.light], [0.45, TEAM_P.base], [1, TEAM_P.shade]]),
  linearGradient("bb-brim", [0, 0, 0, 1], [[0, TEAM_P.base], [0.5, TEAM_P.shade], [1, TEAM_P.deep]]),
  linearGradient("bb-navy", [0, 0, 1, 1], [[0, TEAM_B.light], [0.45, TEAM_B.base], [1, TEAM_B.shade]]),
  radialGradient("bb-helmet", [0.32, 0.26, 0.9], [[0, TEAM_B.light], [0.5, TEAM_B.base], [1, TEAM_B.deep]]),
  // グローブ・バット（木）・くつ。
  radialGradient("bb-glove", [0.34, 0.3, 0.85], [[0, TONE.brown.light], [0.5, TONE.brown.base], [1, TONE.brown.shade]]),
  radialGradient("bb-pocket", [0.62, 0.66, 0.7], [[0, TONE.brown.base], [0.6, TONE.brown.shade], [1, TONE.brown.deep]]),
  linearGradient("bb-wood", [0, 553, 0, 567], [[0, TONE.brown.tint], [0.22, TONE.brown.light], [0.55, TONE.brown.base], [1, TONE.brown.deep]], { user: true }),
  linearGradient("bb-shoe", [0, 0, 0.6, 1], [[0, SHOE.base], [0.5, SHOE.shade], [1, SHOE.deep]]),
  // 落ち影（上が濃く、下へ消える）。白い布の上・肌の上。
  linearGradient("bb-ao-white", [0, 0, 0, 1], [[0, UNIFORM.deep, 0.75], [1, UNIFORM.deep, 0]]),
  linearGradient("bb-ao-skin", [0, 0, 0, 1], [[0, SKIN.deep, 0.8], [1, SKIN.deep, 0]]),
  // ボール。
  radialGradient("bb-ball", [0.36, 0.32, 0.75], [[0, UNIFORM.tint], [0.5, UNIFORM.tint], [0.8, UNIFORM.base], [1, UNIFORM.shade]]),
].join("")}</defs>`;

// グローブ（こちらに向けた受け口。指は上、親指は体の側）。原点が真ん中。
const GLOVE_PARTS = [
  plane("M-8.6 1.5 C -9.6 -4.5, -6.5 -9.6, -1.5 -10.2 C 2.2 -10.6, 5 -8.6, 5.8 -5.4 C 7.6 -6.6, 9.9 -5.6, 10 -3 C 10.1 -0.4, 8.6 1.4, 7.4 3 C 6.6 6.6, 3.4 9.6, -0.8 9.6 C -5 9.6, -8 6.4, -8.6 1.5 Z", paint("bb-glove")),
  // 親指と人さし指のあいだの網
  plane("M3.4 -8.4 C 4.8 -7.8, 5.6 -6.6, 5.8 -5.4 C 6.6 -5.9, 7.5 -6.1, 8.3 -5.9 L 6.4 -1.6 C 5.4 -2.8, 4.2 -3.6, 2.9 -4 Z", TONE.brown.shade),
  line("M4.3 -6.6 L 6.9 -5 M3.7 -5 L 6.3 -3.3", CREAM.base, 0.7),
  // 受け口のくぼみ（左上の内側は影、右下の内側に光が当たる）
  `<ellipse cx="-0.8" cy="1.8" rx="4.9" ry="4.5" fill="${paint("bb-pocket")}"></ellipse>`,
  plane("M-5.7 1.8 C -5.7 -0.7, -3.5 -2.7, -0.8 -2.7 C 0.9 -2.7, 2.4 -1.9, 3.3 -0.7 C 2.1 -1.3, 0.5 -1.3, -1.1 -0.6 C -3.1 0.3, -4.4 2, -4.6 4.2 C -5.3 3.6, -5.7 2.8, -5.7 1.8 Z", TONE.brown.deep, ' opacity="0.6"'),
  // 指の分かれ目
  line("M-5.5 -7.3 L -4.7 -3.9 M-1.9 -9.7 L -1.7 -5.2 M2 -9.5 L 1.6 -5.2", TONE.brown.shade, 0.9),
  // ふちの光と、手首のふち
  line("M-7.5 -3.2 C -6.7 -6.5, -4.5 -8.6, -1.7 -9.1", TONE.brown.tint, 1.1, ' opacity="0.75"'),
  line("M-4.4 8.6 C -2 9.9, 1.2 9.9, 3.6 8.4", TONE.brown.deep, 1.1, ' opacity="0.7"'),
].join("");

const SLEEVE_GLOVE = sleeve(283, 378, 273.6, 386.4);
const SLEEVE_THROW = sleeve(BASEBALL_PIVOTS.pitcherArm.x, BASEBALL_PIVOTS.pitcherArm.y, 327, 368.6);

// 絵は、足もと（300,425.6）を軸に 0.9 倍して置く。等倍だと帽子の先が前の絵より 8 高くなり、背の低い画面で
// 上の言葉の札（.bb-word）に重なる。中の座標（肩 317,378 など）は、縮める前のまま書く。CSS の軸も
// この中の座標で効く（transform-origin は、その部品の座標で決まる）。
const PITCHER_SVG = `<g class="bb-pitcher"><g transform="translate(30 42.56) scale(0.9)">${[
  `<ellipse cx="300" cy="425" rx="29" ry="6.6" fill="${paint("bb-shadow-dirt")}"></ellipse>`,
  // 脚（足を開いて、ひざを外へ曲げる）。白いズボン・朱のソックス・くつ。
  plane("M300 398.6 L 284.6 398.6 C 281.6 400.4, 280 403.2, 280.2 406.4 C 280.3 409.2, 280.8 412, 281.6 414.6 L 293.2 414.9 C 293.1 412.9, 293.5 411.2, 294.4 409.9 C 295.8 408, 297.8 407.2, 300 407 Z", paint("bb-white")),
  plane("M300 398.6 L 315.4 398.6 C 318.4 400.4, 320 403.2, 319.8 406.4 C 319.7 409.2, 319.2 412, 318.4 414.6 L 306.8 414.9 C 306.9 412.9, 306.5 411.2, 305.6 409.9 C 304.2 408, 302.2 407.2, 300 407 Z", paint("bb-white")),
  plane("M315.4 398.6 C 318.4 400.4, 320 403.2, 319.8 406.4 C 319.7 409.2, 319.2 412, 318.4 414.6 L 314.4 414.7 C 315.6 409.6, 316.2 404, 315.4 398.6 Z", UNIFORM.shade, ' opacity="0.7"'),
  plane("M284.9 400 L 315.1 400 L 315.4 403.6 C 310 402, 290 402, 284.6 403.6 Z", paint("bb-ao-white")),
  line("M283 409.4 C 285.4 410.5, 288.8 410.5, 291.4 409.6 M308.6 409.6 C 311.2 410.5, 314.6 410.5, 317 409.4", UNIFORM.shade, 0.8),
  plane("M282.2 414.3 L 293 414.6 L 291.8 420.6 L 283.6 420.6 Z", paint("bb-red")),
  plane("M307 414.6 L 317.8 414.3 L 316.4 420.6 L 308.2 420.6 Z", paint("bb-red")),
  plane("M285.6 420.6 C 285.6 417.4, 289.8 417.4, 289.8 420.6 Z", UNIFORM.base),
  plane("M310.2 420.6 C 310.2 417.4, 314.4 417.4, 314.4 420.6 Z", UNIFORM.base),
  plane("M279.4 422.6 C 279.2 419.8, 282.2 419, 286.8 419.2 C 290.6 419.4, 293.2 420.6, 293.2 422.8 C 293.2 425, 290.4 425.8, 286.2 425.8 C 282 425.8, 279.6 425, 279.4 422.6 Z", paint("bb-shoe")),
  plane("M320.6 422.6 C 320.8 419.8, 317.8 419, 313.2 419.2 C 309.4 419.4, 306.8 420.6, 306.8 422.8 C 306.8 425, 309.6 425.8, 313.8 425.8 C 318 425.8, 320.4 425, 320.6 422.6 Z", paint("bb-shoe")),
  line("M281.6 421.4 C 282.8 420.4, 284.8 420.1, 286.6 420.2 M309 421 C 310.4 420.3, 312.2 420.1, 313.8 420.2", SHOE.tint, 0.9, ' opacity="0.8"'),
  line("M280.8 424.7 C 283.6 425.7, 289 425.7, 292 424.7 M308 424.7 C 311 425.7, 316.4 425.7, 319.2 424.7", SHOE.tint, 0.7, ' opacity="0.4"'),
  // 首（あごの影が落ちる）
  plane("M295.6 358 L 304.4 358 L 305 370 L 300 376.8 L 295 370 Z", SKIN.base),
  plane("M295.6 360 L 304.4 360 L 304.9 368.4 C 302 367, 298 367, 295.1 368.4 Z", paint("bb-ao-skin")),
  // 胴（肩は丸く、腰へ少し細くなる。えりは V）
  plane("M295.2 369.6 C 290.6 370, 285.6 371.4, 282.6 373.8 C 280 375.9, 279.4 379.2, 280 382.6 L 283.4 398.4 C 283.6 399.4, 284.2 399.9, 285.2 399.9 L 314.8 399.9 C 315.8 399.9, 316.4 399.4, 316.6 398.4 L 320 382.6 C 320.6 379.2, 320 375.9, 317.4 373.8 C 314.4 371.4, 309.4 370, 304.8 369.6 L 300 375.8 Z", paint("bb-jersey-p")),
  // 頭の落ち影（肩と胸の上）
  plane("M286 371.3 C 290.4 369.9, 293 369.7, 295.2 369.6 L 300 375.8 L 304.8 369.6 C 307 369.7, 309.6 369.9, 314 371.3 C 311.4 376.4, 306.4 379.2, 300 379.2 C 293.6 379.2, 288.6 376.4, 286 371.3 Z", paint("bb-ao-white")),
  // えりの朱・前立て・ボタン・胸のしるし
  plane("M294.2 369.5 L 300 377.2 L 305.8 369.5 L 303.9 369.2 L 300 374.3 L 296.1 369.2 Z", TEAM_P.base),
  line("M300 377.4 L 300 394.6", UNIFORM.shade, 0.8),
  `<circle cx="300" cy="382.4" r="0.8" fill="${UNIFORM.deep}"></circle><circle cx="300" cy="389" r="0.8" fill="${UNIFORM.deep}"></circle>`,
  plane(sparklePath(308.4, 384.6, 3.3, 0.24), TEAM_P.base),
  // ベルト
  plane("M283.3 395.2 L 316.7 395.2 L 316.3 399.3 C 316.2 399.9, 315.6 400.2, 314.8 400.2 L 285.2 400.2 C 284.4 400.2, 283.8 399.9, 283.7 399.3 Z", paint("bb-red")),
  `<rect x="297.6" y="395.7" width="4.8" height="4" rx="1" fill="${TONE.gold.light}"></rect><rect x="298.9" y="396.9" width="2.2" height="1.6" rx="0.5" fill="${TONE.gold.shade}"></rect>`,
  // グローブの腕（外へ張ったひじ → グローブ）
  plane(limbPath(273.6, 386.4, 3.9, 276.6, 392.2, 3.4), paint("bb-skin-arm")),
  plane(limbPath(283, 378, 4.5, 273.6, 386.4, 4.1), paint("bb-red")),
  plane(SLEEVE_GLOVE.shape, paint("bb-jersey-p"), ROUND_EDGE("bb-jersey-p")),
  line(SLEEVE_GLOVE.hem, TEAM_P.base, 1.3),
  `<g transform="translate(277.2 395.2) rotate(-14)">${GLOVE_PARTS}</g>`,
  // 投げる腕（肩 317,378 を軸に回る。振りかぶった形）
  `<g class="bb-pitcher-arm">${[
    plane(limbPath(327, 368.6, 3.9, 329.4, 356.4, 3.3), paint("bb-skin-arm")),
    plane(limbPath(317, 378, 4.5, 327, 368.6, 4.1), paint("bb-red")),
    plane(SLEEVE_THROW.shape, paint("bb-jersey-p"), ROUND_EDGE("bb-jersey-p")),
    line(SLEEVE_THROW.hem, TEAM_P.base, 1.3),
    plane("M325.5 352.8 C 324.7 349.4, 326.7 346.6, 329.8 346.5 C 333 346.4, 334.9 349, 334.4 352.2 C 334 355, 332.1 356.8, 329.5 356.8 C 327.3 356.8, 325.9 355.2, 325.5 352.8 Z", paint("bb-skin")),
    `<ellipse cx="326.3" cy="353.7" rx="2.3" ry="1.6" transform="rotate(-50 326.3 353.7)" fill="${SKIN.light}"></ellipse>`,
    line("M327.6 348.4 L 328 350.3 M330 347.9 L 330.1 349.9 M332.3 348.6 L 332 350.4", SKIN.shade, 0.6),
  ].join("")}</g>`,
  // 頭: 耳 → 顔 → 髪 → 帽子 → 顔の部品
  `<g transform="translate(0 -3)">${[
    `<circle cx="285.2" cy="354.2" r="3.2" fill="${SKIN.base}"></circle><circle cx="314.8" cy="354.2" r="3.2" fill="${SKIN.shade}"></circle>`,
    plane("M285 351.4 C 285 343, 291.6 337.4, 300 337.4 C 308.4 337.4, 315 343, 315 351.4 C 315 355.4, 314 359, 311.6 361.8 C 308.8 365, 304.8 366.6, 300 366.6 C 295.2 366.6, 291.2 365, 288.4 361.8 C 286 359, 285 355.4, 285 351.4 Z", paint("bb-skin")),
    // 前髪（ツバの下からのぞく）と、もみあげ
    plane("M287.4 347.4 C 291.4 346.2, 308.6 346.2, 312.6 347.4 C 312.5 350, 311.6 352.2, 310.1 353.5 C 309.5 351.8, 308.4 350.8, 306.8 350.5 C 306.3 352, 305.2 353.1, 303.6 353.6 C 303.2 352.1, 302 351.1, 300.3 350.8 C 299.5 352.3, 298 353.3, 296.1 353.7 C 296 352.2, 295.1 351.1, 293.5 350.6 C 292.7 351.9, 291.5 352.9, 290 353.3 C 288.5 351.9, 287.5 349.8, 287.4 347.4 Z", HAIR),
    plane("M285.3 346.6 C 284.9 349.4, 285.1 352.4, 286.1 354.8 C 287.1 352.8, 287.7 350, 287.8 346.6 Z", HAIR),
    plane("M314.7 346.6 C 315.1 349.4, 314.9 352.4, 313.9 354.8 C 312.9 352.8, 312.3 350, 312.2 346.6 Z", HAIR),
    // 帽子（山・ツバ・てっぺんのボタン・しるし）
    plane("M284.4 347.2 C 283.2 338.2, 290.4 331.6, 300 331.6 C 309.6 331.6, 316.8 338.2, 315.6 347.2 C 310.8 345.6, 289.2 345.6, 284.4 347.2 Z", paint("bb-cap")),
    `<ellipse cx="300" cy="331.9" rx="2.1" ry="1.1" fill="${TEAM_P.shade}"></ellipse>`,
    plane(sparklePath(300, 339.4, 3.5, 0.24), UNIFORM.tint),
    plane("M285.6 346.6 C 290.6 345, 309.4 345, 314.4 346.6 C 315.4 349.4, 309.6 352.2, 300 352.2 C 290.4 352.2, 284.6 349.4, 285.6 346.6 Z", paint("bb-brim")),
    line("M287 347 C 291.6 345.9, 300 345.7, 306 346", TEAM_P.light, 0.8, ' opacity="0.9"'),
    // ツバの落ち影（前髪と顔の上）
    plane("M286.6 350.2 C 290.2 352.6, 295 353.4, 300 353.4 C 305 353.4, 309.8 352.6, 313.4 350.2 C 313.4 353, 312.6 355.4, 311.2 356.8 C 307 355.6, 293 355.6, 288.8 356.8 C 287.4 355.4, 286.6 353, 286.6 350.2 Z", paint("bb-ao-skin")),
    // 目・ほっぺ・口
    eye(294.2, 357.8, 2.3),
    eye(305.8, 357.8, 2.3),
    `<ellipse cx="290.6" cy="361.2" rx="2.9" ry="1.8" fill="${BLUSH}" opacity="0.55"></ellipse><ellipse cx="309.4" cy="361.2" rx="2.9" ry="1.8" fill="${BLUSH}" opacity="0.55"></ellipse>`,
    plane("M296.6 361.2 Q 300 362.4 303.4 361.2 Q 302.6 364.8 300 364.8 Q 297.4 364.8 296.6 361.2 Z", INK_WARM),
    plane("M298.2 363.6 Q 300 362.8 301.8 363.6 Q 301.2 364.8 300 364.8 Q 298.8 364.8 298.2 363.6 Z", TONE.pink.base),
  ].join("")}</g>`,
].join("")}</g></g>`;

const SLEEVE_BAT = sleeve(250.2, 572.4, 258.8, 583.6, { r: 5.4, length: 7.2, hem: 4.9 });

const BATTER_SVG = `<g class="bb-batter">${[
  `<ellipse cx="231" cy="626" rx="30" ry="6.4" fill="${paint("bb-shadow-grass")}"></ellipse>`,
  // 脚（足を開いて、ひざを軽く曲げる）
  plane("M229 599.6 L 213.4 599.6 C 210.4 601.6, 208.8 604.4, 209 607.6 C 209.1 610.4, 209.6 613.4, 210.4 616 L 222 616.4 C 221.9 614.4, 222.3 612.6, 223.2 611.2 C 224.6 609.2, 226.8 608.4, 229 608.2 Z", paint("bb-white")),
  plane("M229 599.6 L 244.6 599.6 C 247.6 601.6, 249.2 604.4, 249 607.6 C 248.9 610.4, 248.4 613.4, 247.6 616 L 236 616.4 C 236.1 614.4, 235.7 612.6, 234.8 611.2 C 233.4 609.2, 231.2 608.4, 229 608.2 Z", paint("bb-white")),
  plane("M244.6 599.6 C 247.6 601.6, 249.2 604.4, 249 607.6 C 248.9 610.4, 248.4 613.4, 247.6 616 L 243.6 616.1 C 244.8 611, 245.4 605.4, 244.6 599.6 Z", UNIFORM.shade, ' opacity="0.7"'),
  plane("M213.7 600.4 L 244.3 600.4 L 244.6 604 C 239 602.4, 219 602.4, 213.4 604 Z", paint("bb-ao-white")),
  line("M212.2 610.6 C 214.6 611.6, 218 611.6, 220.4 610.8 M237.6 610.8 C 240 611.6, 243.4 611.6, 245.8 610.6", UNIFORM.shade, 0.8),
  plane("M211 615.7 L 221.8 616.1 L 220.6 622 L 212.4 622 Z", paint("bb-navy")),
  plane("M236.2 616.1 L 247 615.7 L 245.6 622 L 237.4 622 Z", paint("bb-navy")),
  plane("M208.2 624 C 208 621.2, 211 620.4, 215.6 620.6 C 219.4 620.8, 222 622, 222 624.2 C 222 626.4, 219.2 627.2, 215 627.2 C 210.8 627.2, 208.4 626.4, 208.2 624 Z", paint("bb-shoe")),
  plane("M249.8 624 C 250 621.2, 247 620.4, 242.4 620.6 C 238.6 620.8, 236 622, 236 624.2 C 236 626.4, 238.8 627.2, 243 627.2 C 247.2 627.2, 249.6 626.4, 249.8 624 Z", paint("bb-shoe")),
  line("M210.4 622.8 C 211.6 621.8, 213.6 621.5, 215.4 621.6 M238.2 622.4 C 239.6 621.7, 241.4 621.5, 243 621.6", SHOE.tint, 0.9, ' opacity="0.8"'),
  // 向こうの腕（体のかげから手元へ）
  plane(limbPath(251.7, 575.9, 4, 260.4, 563.6, 3.4), TEAM_B.shade),
  // 上半身（腰のまわりに少し、ホームの側へ傾ける）: 胴（背中。肩から腰へ細くなる）
  `<g transform="rotate(4 229 600)">${[
  plane("M224.2 563 C 219.2 563.4, 213.8 564.8, 210.8 567.4 C 208.2 569.8, 207.6 573.2, 208.2 576.6 L 211.4 598 C 211.6 599.2, 212.4 600, 213.6 600 L 244.4 600 C 245.6 600, 246.4 599.2, 246.6 598 L 251 577.8 C 251.8 574.4, 251 571, 248.2 568.6 C 245.2 566.1, 239.8 564.2, 234.6 563.6 C 231.8 565.6, 227 565.4, 224.2 563 Z", paint("bb-jersey-b")),
  // ヘルメットの落ち影（肩と背中の上）
  plane("M214 565.6 C 218.4 564, 221.6 563.4, 224.2 563 C 227 565.4, 231.8 565.6, 234.6 563.6 C 237.6 564, 241.4 564.8, 245.2 566.6 C 241.8 572.2, 235.6 575.2, 229.2 575.2 C 222.8 575.2, 217 571.6, 214 565.6 Z", paint("bb-ao-white")),
  // 背中の切り替え・背番号・ベルト
  line("M210.6 576.6 C 220 579.4, 238.6 579.4, 249.6 576.2", UNIFORM.shade, 0.9),
  plane("M225 584.8 L 229.8 580.8 L 232.8 580.8 L 232.8 590.6 L 235.8 590.6 L 235.8 593.8 L 224.8 593.8 L 224.8 590.6 L 228.4 590.6 L 228.4 585.8 L 226.8 587.2 Z", TEAM_B.base),
  plane("M211.3 596.2 L 246.7 596.2 L 246.4 599.6 C 246.3 600.2, 245.6 600.6, 244.6 600.6 L 213.4 600.6 C 212.4 600.6, 211.7 600.2, 211.6 599.6 Z", paint("bb-navy")),
  // 首・えり・えり足
  plane("M223.4 556 L 234.8 556 L 235.2 564.2 C 232 566.6, 226.6 566.4, 223.4 564 Z", SKIN.shade),
  plane("M224.2 563 C 227 565.4, 231.8 565.6, 234.6 563.6 L 235.4 565 C 232 567.6, 226.8 567.4, 223.4 564.6 Z", TEAM_B.base),
  plane("M217.8 553 C 221.4 556.6, 235.6 556.6, 239.2 553 L 238.4 558.4 C 235.8 559.6, 233.2 560.2, 231 559.4 C 230 560.6, 227 560.6, 226 559.4 C 223.8 560.2, 221.2 559.6, 218.6 558.4 Z", HAIR),
  // ヘルメット（ツバ → ほお → 耳当て → 山）
  plane("M235.6 531.4 C 240.4 529.4, 247 531.4, 250 536 C 251 537.6, 250 539, 248.4 538.6 C 244.6 537.6, 241.4 537.4, 238.6 538.2 Z", TEAM_B.shade),
  line("M238.4 531.3 C 242.6 530.6, 246.8 532.4, 249 535.6", TEAM_B.light, 0.9, ' opacity="0.85"'),
  plane("M243.6 538.4 C 247 538.2, 249.6 540.6, 249.4 543.6 C 249.3 545.4, 247.6 546.6, 245.2 546.4 L 240 546.6 Z", SKIN.base),
  plane("M216.2 547.6 C 213.2 548.2, 211.4 551.2, 212.2 554.6 C 212.8 557, 214.8 558.6, 217 558 Z", TEAM_B.shade),
  plane("M240.4 546.4 C 244.4 545.2, 248 547.4, 248.4 551.4 C 248.8 555.2, 246.6 558.8, 243.2 559.4 C 241 559.8, 239.4 558.6, 239.2 556.6 Z", paint("bb-navy")),
  `<ellipse cx="243.9" cy="552.6" rx="1.8" ry="2.2" fill="${TEAM_B.deep}"></ellipse>`,
  plane("M211.8 546.8 C 211 536.4, 218.4 528, 228.4 528 C 238.4 528, 245.8 536.4, 245 546.8 C 244.6 551.6, 242.6 555.2, 239.6 557.4 C 236.4 558.6, 220.4 558.6, 217.2 557.4 C 214.2 555.2, 212.2 551.6, 211.8 546.8 Z", paint("bb-helmet")),
  line("M216.4 556.4 C 220.6 558, 236.2 558, 240.4 556.4", TEAM_B.light, 1, ' opacity="0.7"'),
  plane("M216.6 541.6 C 217.4 536.6, 220.8 532.6, 225.4 531.2 C 226.8 530.8, 227.4 532.2, 226.2 533 C 222.6 535.2, 220.2 538.4, 219.4 542.2 C 219 543.8, 216.4 543.4, 216.6 541.6 Z", TEAM_B.tint, ' opacity="0.5"'),
  ].join("")}</g>`,
  // 手前の腕（ひじを下げ、手元へ）と袖
  plane(limbPath(250.2, 572.4, 4.8, 258.8, 583.6, 4.4), paint("bb-navy")),
  plane(limbPath(258.8, 583.6, 4.2, 261.8, 565.8, 3.5), paint("bb-navy")),
  plane(SLEEVE_BAT.shape, paint("bb-jersey-b"), ROUND_EDGE("bb-jersey-b")),
  line(SLEEVE_BAT.hem, TEAM_B.base, 1.3),
].join("")}</g>`;

// 握った手1つ（バットに沿った x の位置に置く。指の分かれ目と親指）。
const fist = (x) =>
  `<rect x="${x - 4.6}" y="553.6" width="9.2" height="12.8" rx="4.4" fill="${paint("bb-skin")}"></rect>` +
  line(`M${x - 2.2} 562.4 L ${x - 2.2} 565.4 M${x} 562.8 L ${x} 565.8 M${x + 2.2} 562.4 L ${x + 2.2} 565.4`, SKIN.deep, 0.6, ' opacity="0.7"') +
  `<ellipse cx="${x + 0.3}" cy="555.2" rx="3.3" ry="1.6" fill="${SKIN.tint}" opacity="0.85"></ellipse>`;

// バット1本（手元 262,560 が軸。右へ寝かせて描く）。握った両手つき。
// 木の部分は、軸（y=560）のまわりに 1.18 倍に太らせて置く。輪郭線をやめたぶん細く見えるので、前の絵
//（太さ 14 に黒い輪郭 3）と同じくらいの見かけにする（2026-10-21 に「ボールやバットが小さい」と言われている）。
const BAT_PARTS = [
  `<g transform="matrix(1 0 0 1.18 0 -100.8)">${[
  `<ellipse cx="256.4" cy="560" rx="2.3" ry="4.4" fill="${TONE.brown.shade}"></ellipse>`,
  plane("M257 557.5 L 287 557.5 C 297 557.5, 304 553.7, 316 553.4 L 345 553.1 C 349.4 553.1, 352.2 556.2, 352.2 560 C 352.2 563.8, 349.4 566.9, 345 566.9 L 316 566.6 C 304 566.3, 297 562.5, 287 562.5 L 257 562.5 Z", paint("bb-wood")),
  // 木目
  line("M305 558.8 C 317 557.4, 332 557.2, 347 557.8", TONE.brown.shade, 0.7, ' opacity="0.55"'),
  line("M311 562.6 C 323 563.6, 336 563.8, 348 563.2", TONE.brown.deep, 0.7, ' opacity="0.4"'),
  line("M326 560.4 C 333 559.8, 340 559.9, 346 560.5", TONE.brown.shade, 0.6, ' opacity="0.45"'),
  // 上の縁の光・先の丸みの影・帯
  line("M293 556.3 C 301 554.9, 309 554.5, 317 554.5 L 344 554.4", TONE.brown.tint, 1, ' opacity="0.8"'),
  plane("M346.6 553.3 C 350 554, 352.2 556.8, 352.2 560 C 352.2 563.2, 350 566, 346.6 566.7 C 348.6 564.8, 349.6 562.6, 349.6 560 C 349.6 557.4, 348.6 555.2, 346.6 553.3 Z", TONE.brown.deep, ' opacity="0.45"'),
  plane("M299.6 555.4 L 302 554.9 L 302 565.1 L 299.6 564.6 Z", TEAM_B.base),
  // グリップテープ
  plane("M258.2 557.3 L 283 557.3 L 283 562.7 L 258.2 562.7 Z", SHOE.shade),
  line("M279.4 557.6 L 281.2 562.4", SHOE.deep, 0.7),
  ].join("")}</g>`,
  fist(264.4),
  fist(273),
].join("");
const BAT_SVG = `<g class="bb-bat">${BAT_PARTS}</g>`;
const BAT_READY_SVG = `<g class="bb-bat-ready"><g transform="rotate(-106 262 560)">${BAT_PARTS}</g></g>`;

// ボール（原点が中心。JS が位置と大きさを書く）。
// 外側に、同じ色相の濃い縁を1本だけ残す（土の上でも芝の上でも、白い球の形が閉じる）。直径は 29:
// 輪郭線をやめる前（直径 26 に黒い輪郭 3）と同じ見かけの大きさ。ボールは、この遊びでいちばん見てほしい物。
const BALL_SVG = `<g class="bb-ball">${[
  `<ellipse cx="2" cy="4.4" rx="14.2" ry="13" fill="${TONE.navy.deep}" opacity="0.24"></ellipse>`,
  `<circle r="14.5" fill="${UNIFORM.deep}"></circle>`,
  `<circle r="13.4" fill="${paint("bb-ball")}"></circle>`,
  plane("M11.5 -6.9 A 13.4 13.4 0 0 1 -6.9 11.5 C 1.4 10.9, 9.7 3.3, 11.5 -6.9 Z", UNIFORM.shade, ' opacity="0.7"'),
  line("M-6 -10.2 Q 0.8 0 -6 10.2 M6 -10.2 Q -0.8 0 6 10.2", TEAM_P.base, 2),
  line(
    "M-5.6 -7.2 L -2.7 -6.4 M-4.2 -2.7 L -1.3 -2.3 M-4.2 2.7 L -1.3 2.3 M-5.6 7.2 L -2.7 6.4 " +
      "M5.6 -7.2 L 2.7 -6.4 M4.2 -2.7 L 1.3 -2.3 M4.2 2.7 L 1.3 2.3 M5.6 7.2 L 2.7 6.4",
    TEAM_P.base,
    0.8
  ),
].join("")}</g>`;

/**
 * 盤の上の絵（検査が、輪郭線を使っていないこと・動きの軸の座標を見る）。
 * グラデーションの id は「@@」のまま。画面へ出すときは baseballFiguresSvg() を使う。
 */
export const BASEBALL_ART = Object.freeze({
  defs: BASEBALL_DEFS,
  pitcher: PITCHER_SVG,
  batter: BATTER_SVG,
  bat: BAT_SVG,
  batReady: BAT_READY_SVG,
  ball: BALL_SVG,
});

/**
 * 盤の上に重ねる絵（下から: ピッチャー → バッター → 振るバット → 構えのバット → ボール）。
 * 挿し込むたびに、グラデーションの id を別の名前にする（art/artKit.js の uniqueIds）。
 */
export function baseballFiguresSvg() {
  return uniqueIds(BASEBALL_DEFS + PITCHER_SVG + BATTER_SVG + BAT_SVG + BAT_READY_SVG + BALL_SVG);
}

const lerp = (a, b, k) => a + (b - a) * k;
const easeOut = (k) => 1 - (1 - k) * (1 - k);

export function createBaseballGame(ctx) {
  const { settings, audio, voiceFeedback, logEvent, finish, t, tHtml, fx } = ctx;

  let stageEl = null;
  let boardEl = null;
  let trailFrame = 0;
  let ballEl = null;
  let batEl = null;
  let pitcherEl = null;
  let throwTimer = null;
  let wordEl = null;
  let slotsEl = null;
  let phase = "idle"; // windup | pitching | flying | missed | done
  let releaseAt = 0;
  let arrivalAt = 0;
  let pitchMs = PITCH_MS.normal;
  const pitchScale = () => Math.max(1, pitchMs / PITCH_MS.normal);
  const passGraceMs = () => PASS_GRACE_MS * pitchScale();
  let flight = null;
  let rafId = null;
  let timer = null;
  let batTimer = null;
  let finishDelivered = false;
  const results = [];

  const prefs = () => playPrefsFor(settings, GAME_ID);

  function setWord(key) {
    if (wordEl) wordEl.innerHTML = key ? tHtml(key) : "";
    if (wordEl) wordEl.dataset.word = key || "";
  }

  function placeBall(x, y, scale = 1, opacity = 1) {
    if (!ballEl) return;
    ballEl.setAttribute("transform", `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${scale.toFixed(3)})`);
    ballEl.style.opacity = String(opacity);
  }

  function renderSlots() {
    if (!slotsEl) return;
    slotsEl.innerHTML = Array.from({ length: BEGINNER_TARGET_PRESSES }, (_, index) => {
      const result = results[index];
      return `<span class="bb-slot${result ? ` is-${result}` : ""}"></span>`;
    }).join("");
  }

  function schedule(fn, ms) {
    window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      fn();
    }, ms);
  }

  /** 次の1球。構えて、少し待ってから投げる。 */
  function windup() {
    if (!stageEl) return;
    phase = "windup";
    pitchMs = PITCH_MS[prefs().speed] || PITCH_MS.normal;
    stageEl.classList.remove("is-homerun");
    placeBall(MOUND.x, MOUND.y, 0.9, 1);
    setWord("baseball.word.ready");
    schedule(release, WINDUP_MS);
  }

  function release() {
    if (!stageEl) return;
    phase = "pitching";
    releaseAt = performance.now();
    arrivalAt = releaseAt + pitchMs;
    audio.playThrow?.();
    throwPitch();
    // 投げる音が到着の手がかりなので、その1球のあいだは音楽を下げる。
    if (ctx.party?.isBig()) audio.music?.duck?.(pitchMs / 1000 + 0.25);
    setWord(null);
    startLoop();
  }

  function startLoop() {
    if (rafId !== null) return;
    const tick = () => {
      rafId = null;
      if (!stageEl) return;
      const now = performance.now();
      if (phase === "pitching") {
        const k = (now - releaseAt) / pitchMs;
        if (k <= 1) {
          placeBall(lerp(MOUND.x, PLATE.x, k), lerp(MOUND.y, PLATE.y, k), 0.9 + 0.2 * k);
        } else {
          const past = Math.min(1, (k - 1) * 3);
          placeBall(lerp(PLATE.x, PAST.x, past), lerp(PLATE.y, PAST.y, past), 1.1);
        }
        if (now > arrivalAt + passGraceMs()) {
          letItGo();
          return;
        }
      } else if (phase === "flying" && flight) {
        // ヒットストップ（当たった瞬間に少し止める）のあいだは、k が 0 のまま。
        const k = Math.max(0, Math.min(1, (now - flight.start) / flight.duration));
        const e = easeOut(k);
        const x = lerp(flight.from.x, flight.to.x, e);
        // 放物線（高く上がって落ちる）を、上から見た盤では大きさで見せる。
        const lift = Math.sin(Math.PI * Math.min(1, k * flight.arc)) * flight.height;
        const scale = flight.scale0 + lift - (flight.shrink * e);
        placeBall(x, lerp(flight.from.y, flight.to.y, e), Math.max(0.2, scale), k > 0.85 ? (1 - k) / 0.15 : 1);
        // 光の尾（ホームランは金色）。1コマおきに少しだけ出す。
        trailFrame += 1;
        if (k > 0 && k < 0.9 && trailFrame % 2 === 0 && flight.quality !== "bunt") {
          fx?.trail(fx.engine.pointOf(ballEl), { gold: flight.quality === "homerun" });
        }
        if (k >= 1) {
          const landed = flight;
          flight = null;
          // ホームランは、球が消えた空で星と花火。
          if (landed.quality === "homerun") fx?.homerunSky({ point: fx.engine.pointOf(ballEl), stageEl: boardEl });
          afterFlight();
          return;
        }
      } else {
        return;
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
  }

  /** 振らずに通り過ぎた。数えずに、もう一度。 */
  function letItGo() {
    phase = "missed";
    placeBall(PAST.x, PAST.y, 1, 0);
    setWord("baseball.word.again");
    schedule(windup, RETRY_PAUSE_MS);
  }

  /** ピッチャーが腕を振る（投げた瞬間だけ）。「人が投げている」が分かるように。 */
  function throwPitch() {
    if (!pitcherEl) return;
    window.clearTimeout(throwTimer);
    pitcherEl.classList.remove("is-throwing");
    void pitcherEl.getBoundingClientRect();
    pitcherEl.classList.add("is-throwing");
    throwTimer = window.setTimeout(() => pitcherEl?.classList.remove("is-throwing"), 320);
  }

  function swingBat() {
    if (!batEl) return;
    window.clearTimeout(batTimer);
    batEl.classList.remove("is-swinging");
    // 同じ振りを続けて出すため、いったん外してから付け直す。
    void batEl.getBoundingClientRect();
    batEl.classList.add("is-swinging");
    batTimer = window.setTimeout(() => batEl?.classList.remove("is-swinging"), 360);
  }

  const FLIGHTS = {
    homerun: { to: { x: 250, y: -40 }, height: 0.9, shrink: 0.9, arc: 1, duration: FLIGHT_MS },
    hit: { to: { x: 420, y: 170 }, height: 0.6, shrink: 0.2, arc: 1, duration: FLIGHT_MS * 0.85 },
    bunt: { to: { x: 245, y: 470 }, height: 0.05, shrink: 0, arc: 1, duration: FLIGHT_MS * 0.7 },
  };

  function hit(inputMs) {
    const now = performance.now();
    const k = Math.max(0, Math.min(1.15, (inputMs - releaseAt) / pitchMs));
    const from = k <= 1
      ? { x: lerp(MOUND.x, PLATE.x, k), y: lerp(MOUND.y, PLATE.y, k) }
      : { x: PLATE.x, y: PLATE.y + 20 };
    // 押せば必ず当たる回は、ぴったりの幅に限りが無い（遊びの中で切り替えられるので、1球ごとに引く）。
    const result = judgeSwing(
      (inputMs - arrivalAt) / pitchScale(),
      resolveSureHit(GAME_ID, settings) ? Number.POSITIVE_INFINITY : HOMERUN_WINDOW_MS
    );
    results.push(result);
    renderSlots();
    // ③ 進みぐあい: 埋まった枠が弾む。
    fx?.motion.bump(slotsEl?.children[results.length - 1], { amount: 0.5 });
    phase = "flying";
    const shape = FLIGHTS[result];
    // ヒットストップ（docs/overall-design-2026-09-28.md §3.2）: ホームランは当たった
    // 瞬間に少しだけ止めてから飛ばす。判定は押した時刻で済んでいる（見た目だけ）。
    const stop = result === "homerun" ? fx?.hitStopMs() || 0 : 0;
    flight = { ...shape, from, start: now + stop, scale0: 1, quality: result };
    trailFrame = 0;
    audio.playBatHit?.(result, prefs().sound);
    setWord(`baseball.word.${result}`);
    // ② 起きたこと: 当たった場所の火花。ホームランは揺れて、寄る。
    fx?.batHit(fx.engine.pointOf(ballEl), { quality: result, stageEl: boardEl });
    ctx.party?.react({ index: results.length - 1, source: ballEl });
    fx?.motion.stamp(wordEl, { delayMs: stop });
    if (result === "homerun") {
      stageEl.classList.add("is-homerun");
      audio.playApplause?.({ durationS: 1.4, sample: "homerun-cheer" });
    }
    voiceFeedback(t(`baseball.word.${result}`));
    startLoop();
  }

  function afterFlight() {
    if (!stageEl) return;
    if (results.length >= BEGINNER_TARGET_PRESSES) {
      phase = "done";
      setWord("baseball.word.done");
      // ⑤ フィナーレ（5本打てた）。
      if (ctx.party?.isBig()) ctx.party.finale();
      else fx?.finale(boardEl, { theme: "baseball" });
      if (atmosphereFor(fx?.level?.()).quietFinish) audio.playChime(784, { durationS: 0.24 });
      fx?.motion.stamp(wordEl, {});
      schedule(() => {
        finishDelivered = true;
        const homeruns = results.filter((result) => result === "homerun").length;
        const hits = results.filter((result) => result === "hit").length;
        celebrate(
          ctx,
          prefs(),
          // ホームランが0回のときに「ホームランは 0かい」と言わない。
          ctx.party?.isBig() ? ctx.party.rewardSpeech() : t(homeruns > 0 ? "baseball.voice.finish" : "baseball.voice.finishNoHomerun", { h: homeruns, k: hits })
        );
        finish({ presses: results.length, baseball: { results: [...results], homeruns, hits } });
      }, ctx.party?.isBig() ? PARTY_FINISH_DELAY_MS : FINISH_DELAY_MS);
      return;
    }
    schedule(windup, 500);
  }

  /** スイッチ入力1回ぶん。t はシェルが入口で取った時刻。 */
  function handleInput(inputMs) {
    if (!stageEl || phase === "done") return;
    const at = Number.isFinite(inputMs) ? inputMs : performance.now();
    swingBat();
    logEvent({ type: "switch", label: "ボールを 打つ" });
    if (phase === "pitching" && at >= releaseAt && at <= arrivalAt + passGraceMs()) {
      hit(at);
      return;
    }
    // 構えているあいだ・飛んでいるあいだの振りは、素振り（数えない）。押せば
    // バットは必ず動くので、「押したのに何も起きない」にはならない。
    audio.playSwing?.();
    // ① 手応え: バットのところに小さな輪。
    if (batEl && fx) {
      const at = fx.engine.pointOf(batEl);
      fx.engine.ring({ x: at.x, y: at.y, color: "#FFFFFF", r0: 8, r1: 46, width: 4, life: 0.32 });
    }
  }

  return {
    mount(el) {
      stageEl = el;
      results.length = 0;
      finishDelivered = false;
      stageEl.classList.add("module-baseball");
      stageEl.innerHTML = `
        <span class="bb-stage" aria-hidden="true">
          <span class="bb-word"></span>
          <svg class="bb-field" viewBox="${BOARD_VIEWBOX}" preserveAspectRatio="xMidYMid meet" focusable="false">
            ${uniqueIds(BALL_FIELD_ART.body)}
            ${baseballFiguresSvg()}
          </svg>
          <span class="bb-slots"></span>
        </span>
      `;
      boardEl = stageEl.querySelector(".bb-stage");
      ballEl = stageEl.querySelector(".bb-ball");
      batEl = stageEl.querySelector(".bb-bat");
      pitcherEl = stageEl.querySelector(".bb-pitcher");
      wordEl = stageEl.querySelector(".bb-word");
      slotsEl = stageEl.querySelector(".bb-slots");
      renderSlots();
      windup();
    },
    handleInput,
    /** この遊びの設定を変えたあと。速さは次の1球から効く。 */
    applySettings() {},
    destroy() {
      window.clearTimeout(timer);
      window.clearTimeout(batTimer);
      window.clearTimeout(throwTimer);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = null;
      timer = null;
      if (!finishDelivered) audio.stopSpeech();
      if (stageEl) {
        stageEl.classList.remove("module-baseball", "is-homerun");
        stageEl.innerHTML = "";
      }
      stageEl = null;
      boardEl = null;
      ballEl = null;
      batEl = null;
      wordEl = null;
      slotsEl = null;
    },
  };
}
