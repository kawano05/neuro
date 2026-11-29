// =====================================================================
// art/fishingWorldArt.js — さかなつり（れんしゅうの回）の世界の絵
//
// 「押すと 出てくる」の海（art/seaArt.js の seaSceneHtml）とつながる海に、ラッコの舟を
// 浮かべる。空・雲・島、水の中の光・泡・海藻・砂・サンゴ、釣り人（ラッコ）、
// 魚3種と長靴。画像ファイルではなく SVG の文字列で持つのは hakkiriArt.js と同じ理由
// （オフラインで動かすため、色を1か所で変えられるため）。
// 黄色（#FFC83D）は走査の枠だけに使うので、ここでは使わない。
//
// 描き方は art/artKit.js の決まり（2026-11-28）: 輪郭線を使わず、左上からの光で、本体の
// グラデーション・重なる所の落ち影・光の3層。色は art/palette.js。
//
// 変えているのは絵だけ。位置・大きさ・時刻は games/fishing.js と styles.css のまま:
//   - 舟の箱は元の boat.png と同じ 720x444。竿の先（糸が出る点）は、箱の幅の 94%
//     （= .fishing-line の left: 50% と揃う x）に置く。
//   - 魚と長靴の箱は元の PNG と同じ縦横比（small 400x306 / medium 520x358 /
//     large 640x480 / boot 400x466）。表示の幅は styles.css の .fishing-swimmer が決める。
//     魚は左向きで、口が箱の幅の 18%・高さの半分あたりに来る（そこが糸の先に重なる）。
//
// そくていの回は、この絵を一切使わない（games/fishing.js の decoratePractice を通らない）。
// =====================================================================

import { BLUSH, CREAM, INK, INK_WARM, TONE, WHITE } from "./palette.js";
import { blush, eye, limbPath, linearGradient, paint, radialGradient, uniqueIds } from "./artKit.js";
import { SEA_FLOOR_DEFS, SEA_RAYS_HTML, seaBubblesHtml, seaCoralSvg, seaRockSvg, seaSandSvg, seaSurfaceSvg, seaWeedsHtml } from "./seaArt.js";

/**
 * 見え方の版。session.config.artVersion に残し、CSV の最後の列に出す。
 *
 * 釣り人・魚・長靴・海の絵は、れんしゅうの回に画面へ出る刺激そのもの。絵が変わった前後の回を
 * 同じ分布に混ぜないよう、どの版で走った回かを残す（リールの SLOT_ENGINE_VERSION と
 * 同じ考え方。測定条件は禁止せず記録する）。この列を持たない古い記録は空欄。
 *   1 … 画像ファイル（PNG）の絵。そくていの回は今もこの見え方
 *   2 … れんしゅうの回だけ、このファイルの SVG の絵と世界にした（2026-09-30）。
 *       れんしゅうの回の主役の大きさは画面の大きさに合わせて変わる（画面の大きさは記録の
 *       deviceViewportWidth / Height）。判定・時刻は 1 と同じ。
 *   3 … 魚3種・長靴・舟とラッコ・空・島・海の底を、黒い輪郭線を使わない描き方へ描き直した
 *       （2026-11-28。art/artKit.js。海の部品は art/seaArt.js）。釣り人は、おおさわぎのラッコと同じ顔。
 *       魚と長靴の種類・主な色・箱の縦横比・口の位置・舟の箱・竿の先は 2 と同じ（形は描き直した。
 *       魚の白いふちは少し細くした）。判定・時刻は 1 と同じ。
 *   記録するのは見せた絵の版: そくていの回は、いつでも 1（src/lib/artVersion.js）。
 */
export const FISHING_ART_VERSION = 3;

/**
 * 場面に沈まないための白いふち。押すと 出てくる の動物は CSS の drop-shadow を4方向に
 * 重ねているが、魚は毎フレーム動く（left を書き換える）ので、絵の中に描き込む。
 * 外形を、白い太い線で1枚下に敷くだけ（フィルターを使わない）。
 */
function rim(shapes, width) {
  return `<g fill="${WHITE}" stroke="${WHITE}" stroke-width="${width}" stroke-linejoin="round">${shapes.map((d) => `<path d="${d}"/>`).join("")}</g>`;
}

/** 線（ひれのすじ・うろこ・口）。 */
function stroke(d, color, width, opacity = 1) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"${opacity < 1 ? ` opacity="${opacity}"` : ""}/>`;
}

/** 魚・長靴の外側の <svg>。はみ出す白いふちは切らない。 */
function catchSvg(viewBox, inner) {
  return `<svg viewBox="${viewBox}" style="overflow:visible" aria-hidden="true" focusable="false">${inner}</svg>`;
}

// --- 魚（左向き）。色で大きさが分かる: 小=桃 / 中=橙 / 大=紫 ------------------
//
// 形（path の d）は、点をなめらかな曲線でつないで計算して出した数字。おなか・しま・光は、体の
// 輪郭の一部をそのまま縁に使っている（体からはみ出さない）。魚は毎フレーム動くので、切り抜き
// （clipPath）を使わずに済む形にしてある。

const FISH_D = Object.freeze({
  small: Object.freeze({
    body: "M16 164 C 15.7 147.3, 18.3 130, 28 114 C 37.7 98, 52.7 78.7, 74 68 C 95.3 57.3, 129.7 50.3, 156 50 C 182.3 49.7, 212 56, 232 66 C 252 76, 265.7 94.3, 276 110 C 286.3 125.7, 294 143.7, 294 160 C 294 176.3, 286 192.7, 276 208 C 266 223.3, 254 241.7, 234 252 C 214 262.3, 181.7 269.7, 156 270 C 130.3 270.3, 101 263.3, 80 254 C 59 244.7, 40.7 229, 30 214 C 19.3 199, 16.3 180.7, 16 164 Z",
    tail: "M272 136 C 278.3 123, 297 117.7, 310 108 C 323 98.3, 339 85.7, 350 78 C 361 70.3, 369.7 63.3, 376 62 C 382.3 60.7, 384 67.3, 388 70 C 384.7 84.7, 383.3 99, 378 114 C 372.7 129, 356 144.7, 356 160 C 356 175.3, 372.7 191, 378 206 C 383.3 221, 384.7 235.3, 388 250 C 384 252.7, 382.3 259.3, 376 258 C 369.7 256.7, 361 249.7, 350 242 C 339 234.3, 323 221.3, 310 212 C 297 202.7, 278.3 198.7, 272 186 C 265.7 173.3, 265.7 149, 272 136 Z",
    dorsal: "M98 84 C 89.7 76.3, 105.3 55, 114 44 C 122.7 33, 137 22, 150 18 C 163 14, 180.3 15.3, 192 20 C 203.7 24.7, 213.7 36, 220 46 C 226.3 56, 239.3 72.7, 230 80 C 220.7 87.3, 186 89.3, 164 90 C 142 90.7, 106.3 91.7, 98 84 Z",
    pectoral: "M168 174 C 170.7 168.3, 186 164, 196 164 C 206 164, 219.3 168.3, 228 174 C 236.7 179.7, 246.7 191.7, 248 198 C 249.3 204.3, 243 210, 236 212 C 229 214, 215.3 212.3, 206 210 C 196.7 207.7, 186.3 204, 180 198 C 173.7 192, 165.3 179.7, 168 174 Z",
    belly: "M268 219.9 C 259.5 232, 249 244.3, 234 252 C 214 262.3, 181.7 269.7, 156 270 C 130.3 270.3, 101 263.3, 80 254 C 59 244.7, 40.7 229, 30 214 C 26.8 209.5, 24.3 204.7, 22.3 199.7 C 28.3 203.8, 44.4 217, 58 224 C 71.6 231, 87.3 238.3, 104 242 C 120.7 245.7, 140 247, 158 246 C 176 245, 196.7 241.7, 212 236 C 227.3 230.3, 240.7 214.7, 250 212 C 259.3 209.3, 265 218.6, 268 219.9 Z",
    gloss: "M44.3 107.5 C 48.4 102.7, 51.9 97.6, 56.4 93.2 C 60.9 88.8, 65.7 84.6, 71.2 81.1 C 76.8 77.6, 82.6 74.8, 89.7 72.1 C 96.8 69.5, 105.5 67.1, 113.8 65.2 C 122.2 63.3, 131.4 61.8, 139.7 61 C 148 60.1, 155.7 60.4, 163.6 60.1 C 155.9 62.7, 148.3 65.3, 140.4 67.9 C 132.5 70.4, 123.9 73.1, 116.1 75.6 C 108.4 78.2, 100.4 81, 93.9 83.4 C 87.4 85.8, 82.5 87.6, 77.1 90.1 C 71.6 92.5, 66.8 95.2, 61.3 98.1 C 55.9 101, 50 104.3, 44.3 107.5 Z",
  }),
  medium: Object.freeze({
    body: "M22 188 C 21.7 170.3, 26 151, 38 134 C 50 117, 67.7 98.3, 94 86 C 120.3 73.7, 162.3 62.3, 196 60 C 229.7 57.7, 268 62.3, 296 72 C 324 81.7, 346.7 103.7, 364 118 C 381.3 132.3, 392.7 147, 400 158 C 407.3 169, 408 175.3, 408 184 C 408 192.7, 407.3 199, 400 210 C 392.7 221, 381.3 236.3, 364 250 C 346.7 263.7, 324 282.7, 296 292 C 268 301.3, 228.7 307, 196 306 C 163.3 305, 126 297, 100 286 C 74 275, 53 256.3, 40 240 C 27 223.7, 22.3 205.7, 22 188 Z",
    tail: "M384 152 C 391.7 135.3, 414.7 128, 430 116 C 445.3 104, 464.3 88.3, 476 80 C 487.7 71.7, 494.8 66.7, 500 66 C 505.2 65.3, 504.7 72.7, 507 76 C 502.7 93.3, 500.8 110, 494 128 C 487.2 146, 466 165.3, 466 184 C 466 202.7, 487.2 222.3, 494 240 C 500.8 257.7, 502.7 273.3, 507 290 C 504.7 293.3, 505.2 300.3, 500 300 C 494.8 299.7, 487.7 296.3, 476 288 C 464.3 279.7, 445.3 262, 430 250 C 414.7 238, 391.7 232.3, 384 216 C 376.3 199.7, 376.3 168.7, 384 152 Z",
    dorsal: "M120 96 C 106 86.7, 129.3 61.3, 140 48 C 150.7 34.7, 169.3 20.7, 184 16 C 198.7 11.3, 216.3 16, 228 20 C 239.7 24, 244.7 38.3, 254 40 C 263.3 41.7, 274.3 27.7, 284 30 C 293.7 32.3, 305.3 42.7, 312 54 C 318.7 65.3, 338.7 89.7, 324 98 C 309.3 106.3, 258 104.3, 224 104 C 190 103.7, 134 105.3, 120 96 Z",
    anal: "M232 288 C 226.3 294.7, 238.3 313, 246 322 C 253.7 331, 267.7 340, 278 342 C 288.3 344, 300.7 341, 308 334 C 315.3 327, 326.7 308.7, 322 300 C 317.3 291.3, 295 284, 280 282 C 265 280, 237.7 281.3, 232 288 Z",
    pectoral: "M190 200 C 193 192.7, 210 189.3, 222 190 C 234 190.7, 251 196, 262 204 C 273 212, 286 229.7, 288 238 C 290 246.3, 282.7 252, 274 254 C 265.3 256, 247.7 253.3, 236 250 C 224.3 246.7, 211.7 242.3, 204 234 C 196.3 225.7, 187 207.3, 190 200 Z",
    belly: "M387.5 226.9 C 381.3 234.5, 373.5 242.5, 364 250 C 346.7 263.7, 324 282.7, 296 292 C 268 301.3, 228.7 307, 196 306 C 163.3 305, 126 297, 100 286 C 74 275, 53 256.3, 40 240 C 36.1 235.1, 32.9 230, 30.4 224.9 C 37 229.1, 53.4 242.8, 70 250 C 86.6 257.2, 107.3 264, 130 268 C 152.7 272, 181 274.3, 206 274 C 231 273.7, 257.7 271, 280 266 C 302.3 261, 322.1 250.5, 340 244 C 357.9 237.5, 379.6 229.8, 387.5 226.9 Z",
    stripeA: "M242 60.8 C 255.2 62.1, 268.2 64.3, 280 67.3 C 292 145.1, 292 221.5, 280 296.6 C 268.2 299.6, 255.2 302, 242 303.6 C 254 223.9, 254 142.9, 242 60.8 Z",
    stripeB: "M322 84.9 C 332.3 91.5, 341.6 99, 350 106.1 C 359.3 158, 359.3 209.7, 350 261 C 341.6 267.5, 332.3 274.2, 322 280.1 C 331.3 216, 331.3 151, 322 84.9 Z",
    stripeAEdge: "M272 65.4 C 274.7 66, 277.4 66.6, 280 67.3 C 292 145.1, 292 221.5, 280 296.6 C 277.4 297.3, 274.7 297.9, 272 298.5 C 288.8 222.2, 288.8 144.5, 272 65.4 Z",
    stripeBEdge: "M343 100.3 C 345.4 102.3, 347.7 104.2, 350 106.1 C 359.3 158, 359.3 209.7, 350 261 C 347.7 262.8, 345.4 264.5, 343 266.3 C 356.5 211.4, 356.5 156.1, 343 100.3 Z",
    gloss: "M58.6 125.9 C 63.9 120.8, 68.6 115.5, 74.7 110.8 C 80.8 106.1, 87.2 101.7, 95.1 97.7 C 103 93.7, 112.2 90, 122.3 86.6 C 132.4 83.2, 144.4 79.8, 155.6 77.3 C 166.8 74.8, 178.4 72.7, 189.4 71.6 C 200.4 70.5, 210.9 70.9, 221.6 70.5 C 211.1 73.4, 200.8 76, 190.2 79 C 179.6 82.1, 168.7 85.3, 158.1 88.6 C 147.5 92, 136.1 95.7, 126.5 99 C 116.8 102.2, 108.2 105.1, 100.3 108 C 92.5 111, 86.3 113.7, 79.3 116.6 C 72.3 119.6, 65.5 122.8, 58.6 125.9 Z",
  }),
  large: Object.freeze({
    body: "M20 264 C 20 241, 22.7 216.3, 34 194 C 45.3 171.7, 64 146.7, 88 130 C 112 113.3, 145.7 101.7, 178 94 C 210.3 86.3, 248 82.3, 282 84 C 316 85.7, 353.7 92, 382 104 C 410.3 116, 433.3 136, 452 156 C 470.7 176, 485 206, 494 224 C 503 242, 506 250.7, 506 264 C 506 277.3, 503 287.3, 494 304 C 485 320.7, 470.7 345.7, 452 364 C 433.3 382.3, 410.3 402, 382 414 C 353.7 426, 316 433.3, 282 436 C 248 438.7, 210.3 437, 178 430 C 145.7 423, 112 410.3, 88 394 C 64 377.7, 45.3 353.7, 34 332 C 22.7 310.3, 20 287, 20 264 Z",
    tail: "M484 218 C 491.7 196.3, 513.3 191, 530 176 C 546.7 161, 569.7 140.7, 584 128 C 598.3 115.3, 608.7 103, 616 100 C 623.3 97, 624 106.7, 628 110 C 622.7 134.7, 618.7 158.7, 612 184 C 605.3 209.3, 588 236, 588 262 C 588 288, 605.3 314.7, 612 340 C 618.7 365.3, 622.7 389.3, 628 414 C 624 417.3, 623.3 427, 616 424 C 608.7 421, 598.3 408.7, 584 396 C 569.7 383.3, 546.7 363, 530 348 C 513.3 333, 491.7 327.7, 484 306 C 476.3 284.3, 476.3 239.7, 484 218 Z",
    dorsal: "M146 118 C 126 106.3, 154.7 70.3, 166 52 C 177.3 33.7, 194 16.3, 214 8 C 234 -0.3, 263 -1, 286 2 C 309 5, 333.7 14.7, 352 26 C 370.3 37.3, 385.7 55, 396 70 C 406.3 85, 432.3 107.3, 414 116 C 395.7 124.7, 330.7 121.7, 286 122 C 241.3 122.3, 166 129.7, 146 118 Z",
    anal: "M278 420 C 270.7 428.3, 285.3 448.3, 296 458 C 306.7 467.7, 326.7 476.3, 342 478 C 357.3 479.7, 378 477, 388 468 C 398 459, 410 434, 402 424 C 394 414, 360.7 408.7, 340 408 C 319.3 407.3, 285.3 411.7, 278 420 Z",
    pectoral: "M236 294 C 241.3 284.7, 266.7 279, 284 280 C 301.3 281, 326.3 288.7, 340 300 C 353.7 311.3, 365 336.7, 366 348 C 367 359.3, 358.3 365.7, 346 368 C 333.7 370.3, 307.7 367.3, 292 362 C 276.3 356.7, 261.3 347.3, 252 336 C 242.7 324.7, 230.7 303.3, 236 294 Z",
    belly: "M480.7 327 C 472.8 339.6, 463.2 353, 452 364 C 433.3 382.3, 410.3 402, 382 414 C 353.7 426, 316 433.3, 282 436 C 248 438.7, 210.3 437, 178 430 C 145.7 423, 112 410.3, 88 394 C 64 377.7, 45.3 353.7, 34 332 C 30.6 325.5, 28 318.8, 26 312.1 C 34.6 319.4, 57.3 343.4, 78 356 C 98.7 368.6, 119.3 381, 150 388 C 180.7 395, 226 399.3, 262 398 C 298 396.7, 335.7 390.3, 366 380 C 396.3 369.7, 424.9 344.8, 444 336 C 463.1 327.2, 474.6 328.5, 480.7 327 Z",
    gloss: "M57.7 181.3 C 63.8 173.8, 69.2 165.6, 75.9 158.7 C 82.7 151.9, 89.8 145.6, 98.2 140 C 106.6 134.4, 116.1 129.6, 126.2 125.2 C 136.4 120.8, 148 116.8, 159.3 113.5 C 170.5 110.1, 182 107.2, 193.9 104.9 C 205.8 102.5, 218.5 101.2, 230.8 99.4 C 219.1 104.4, 207 109.7, 195.8 114.4 C 184.6 119.2, 174.1 123.6, 163.6 128 C 153.1 132.4, 142.4 136.7, 132.9 140.8 C 123.4 144.9, 114.9 148.5, 106.5 152.6 C 98.2 156.8, 91.1 160.7, 83 165.5 C 74.8 170.3, 66.1 176.1, 57.7 181.3 Z",
  }),
});

// 小: 丸くてちいさい桃色の魚（400x306）
function smallFish() {
  const d = FISH_D.small;
  const pink = TONE.pink;
  const defs = [
    linearGradient("s-body", [70, 58, 250, 272], [[0, pink.base], [0.42, pink.base], [1, pink.shade]], { user: true }),
    linearGradient("s-belly", [0, 0, 0, 1], [[0, pink.tint], [0.5, pink.tint], [1, pink.light]]),
    linearGradient("s-fin", [0, 0, 1, 1], [[0, pink.shade], [1, pink.deep]]),
    linearGradient("s-tail", [280, 90, 384, 240], [[0, pink.shade], [0.5, pink.shade], [1, pink.deep]], { user: true }),
    radialGradient("s-tail-ao", [286, 160, 66], [[0, pink.deep, 0.85], [0.45, pink.deep, 0.36], [1, pink.deep, 0]], { user: true }),
    linearGradient("s-dorsal-ao", [166, 80, 160, 14], [[0, pink.deep, 0.7], [0.5, pink.deep, 0.12], [1, pink.deep, 0]], { user: true }),
    linearGradient("s-gloss", [48, 114, 196, 54], [[0, WHITE, 0.5], [0.55, WHITE, 0.34], [1, WHITE, 0]], { user: true }),
    radialGradient("s-pec-shadow", [0.5, 0.5, 0.5], [[0, pink.deep, 0.5], [0.6, pink.deep, 0.2], [1, pink.deep, 0]]),
    linearGradient("s-pec", [174, 184, 250, 226], [[0, pink.deep], [0.4, pink.shade], [1, pink.shade]], { user: true }),
  ].join("");
  const rays =
    stroke("M298 150 Q 328 128 350 104 M304 160 L 334 160 M298 170 Q 328 192 350 216", pink.deep, 4, 0.34) +
    stroke("M140 42 Q 148 56 150 74 M184 34 Q 190 52 190 72", pink.deep, 4, 0.34);
  const scales = stroke("M152 100 q 11 10 5 26 M180 88 q 11 10 5 26 M176 130 q 11 10 5 26", pink.shade, 4.5, 0.55);
  return catchSvg(
    "0 0 400 306",
    `<defs>${defs}</defs>` +
      rim([d.tail, d.dorsal, d.body], 14) +
      `<path d="${d.tail}" fill="${paint("s-tail")}"/><path d="${d.tail}" fill="${paint("s-tail-ao")}"/>` +
      `<path d="${d.dorsal}" fill="${paint("s-fin")}"/><path d="${d.dorsal}" fill="${paint("s-dorsal-ao")}"/>` +
      rays +
      `<path d="${d.body}" fill="${paint("s-body")}"/>` +
      `<path d="${d.belly}" fill="${paint("s-belly")}"/>` +
      `<path d="${d.gloss}" fill="${paint("s-gloss")}"/>` +
      // えら・うろこ
      `<path d="M126 104 C 142 132 142 184 124 212 C 132 182 132 134 126 104 Z" fill="${pink.shade}" opacity="0.6"/>` +
      scales +
      // 胸びれ（体に落ちる影 → ひれ → すじ）
      `<ellipse cx="214" cy="198" rx="38" ry="18" transform="rotate(28 214 198)" fill="${paint("s-pec-shadow")}"/>` +
      `<path d="${d.pectoral}" fill="${paint("s-pec")}"/>` +
      stroke("M184 182 Q 208 184 228 196 M182 190 Q 200 196 214 206", pink.deep, 3.5, 0.34) +
      // 顔
      blush(112, 184, 19, 12, { color: TONE.red.base, opacity: 0.3 }) +
      eye(84, 130, 24) +
      stroke("M32 186 C 44 204 70 208 88 194", INK, 7)
  );
}

// 中: ふつうの橙色の魚。白いしまが2本（520x358）
function mediumFish() {
  const d = FISH_D.medium;
  const gold = TONE.gold;
  const orange = TONE.orange;
  const defs = [
    // 体: 左上はベースの金色、右下へ橙の影（明るい黄へは振らない。走査の枠の色に寄るため）。
    linearGradient("m-body", [96, 70, 318, 306], [[0, gold.base], [0.42, gold.base], [1, orange.shade]], { user: true }),
    linearGradient("m-belly", [0, 0, 0, 1], [[0, gold.tint], [0.55, gold.light], [1, TONE.tan.light]]),
    linearGradient("m-stripe", [0, 0, 0, 1], [[0, WHITE], [0.55, CREAM.light], [1, gold.tint]]),
    linearGradient("m-fin", [0, 0, 1, 1], [[0, gold.shade], [1, orange.shade]]),
    linearGradient("m-tail", [392, 100, 500, 270], [[0, gold.shade], [0.5, gold.shade], [1, orange.shade]], { user: true }),
    // ひれの付け根の落ち影（体に近い側が暗い）。
    radialGradient("m-tail-ao", [398, 184, 84], [[0, gold.deep, 0.8], [0.45, gold.deep, 0.34], [1, gold.deep, 0]], { user: true }),
    linearGradient("m-dorsal-ao", [224, 92, 216, 22], [[0, gold.deep, 0.7], [0.5, gold.deep, 0.12], [1, gold.deep, 0]], { user: true }),
    linearGradient("m-anal-ao", [276, 288, 284, 340], [[0, gold.deep, 0.7], [0.6, gold.deep, 0.1], [1, gold.deep, 0]], { user: true }),
    // 背中の光（頭の側が強く、尾の側へ消える）。
    linearGradient("m-gloss", [66, 132, 250, 62], [[0, CREAM.light, 0.72], [0.55, CREAM.light, 0.5], [1, CREAM.light, 0]], { user: true }),
    radialGradient("m-pec-shadow", [0.5, 0.5, 0.5], [[0, gold.deep, 0.5], [0.6, gold.deep, 0.2], [1, gold.deep, 0]]),
    linearGradient("m-pec", [196, 200, 284, 250], [[0, orange.shade], [0.35, gold.shade], [1, gold.shade]], { user: true }),
  ].join("");
  const rays =
    stroke("M414 170 Q 452 138 478 108 M420 184 L 456 184 M414 198 Q 452 230 478 260", gold.deep, 4.5, 0.3) +
    stroke("M178 46 Q 186 60 190 78 M222 32 Q 226 50 228 70 M282 46 Q 280 62 276 78", gold.deep, 4.5, 0.3);
  const scales = stroke("M176 112 q 13 12 6 30 M206 96 q 13 12 6 30 M196 142 q 13 12 6 30 M226 126 q 12 11 6 28", orange.shade, 5, 0.5);
  return catchSvg(
    "0 0 520 358",
    `<defs>${defs}</defs>` +
      rim([d.tail, d.dorsal, d.anal, d.body], 14) +
      // 尾びれ・背びれ・しりびれ（体の後ろ）
      `<path d="${d.tail}" fill="${paint("m-tail")}"/><path d="${d.tail}" fill="${paint("m-tail-ao")}"/>` +
      `<path d="${d.dorsal}" fill="${paint("m-fin")}"/><path d="${d.dorsal}" fill="${paint("m-dorsal-ao")}"/>` +
      `<path d="${d.anal}" fill="${paint("m-fin")}"/><path d="${d.anal}" fill="${paint("m-anal-ao")}"/>` +
      rays +
      // 体・おなか・しま（しま の尾の側の縁に、細い影）
      `<path d="${d.body}" fill="${paint("m-body")}"/>` +
      `<path d="${d.belly}" fill="${paint("m-belly")}"/>` +
      `<path d="${d.stripeA}" fill="${paint("m-stripe")}"/><path d="${d.stripeAEdge}" fill="${gold.shade}" opacity="0.28"/>` +
      `<path d="${d.stripeB}" fill="${paint("m-stripe")}"/><path d="${d.stripeBEdge}" fill="${gold.shade}" opacity="0.28"/>` +
      `<path d="${d.gloss}" fill="${paint("m-gloss")}"/>` +
      // えら・うろこ
      `<path d="M152 122 C 170 156 170 212 150 246 C 160 210 160 158 152 122 Z" fill="${orange.shade}" opacity="0.5"/>` +
      scales +
      // 胸びれ（体に落ちる影 → ひれ → すじ）
      `<ellipse cx="250" cy="236" rx="48" ry="23" transform="rotate(28 250 236)" fill="${paint("m-pec-shadow")}"/>` +
      `<path d="${d.pectoral}" fill="${paint("m-pec")}"/>` +
      stroke("M208 208 Q 238 214 262 230 M206 218 Q 226 228 242 242", gold.deep, 4, 0.32) +
      // 顔
      blush(134, 208, 21, 13, { color: TONE.red.base, opacity: 0.3 }) +
      eye(96, 148, 26) +
      stroke("M38 208 C 52 228 84 232 106 216", INK, 8)
  );
}

// 大: どっしりした紫色の魚。背びれが高く、水玉（640x480）
function largeFish() {
  const d = FISH_D.large;
  const mag = TONE.magenta;
  const defs = [
    linearGradient("l-body", [110, 96, 420, 440], [[0, mag.base], [0.42, mag.base], [1, mag.shade]], { user: true }),
    linearGradient("l-belly", [0, 0, 0, 1], [[0, mag.tint], [0.5, mag.tint], [1, mag.light]]),
    linearGradient("l-fin", [0, 0, 1, 1], [[0, mag.shade], [1, mag.deep]]),
    linearGradient("l-tail", [494, 150, 624, 390], [[0, mag.shade], [0.5, mag.shade], [1, mag.deep]], { user: true }),
    radialGradient("l-tail-ao", [498, 262, 104], [[0, mag.deep, 0.85], [0.45, mag.deep, 0.36], [1, mag.deep, 0]], { user: true }),
    linearGradient("l-dorsal-ao", [286, 118, 276, 16], [[0, mag.deep, 0.72], [0.5, mag.deep, 0.12], [1, mag.deep, 0]], { user: true }),
    linearGradient("l-anal-ao", [338, 414, 346, 476], [[0, mag.deep, 0.7], [0.6, mag.deep, 0.1], [1, mag.deep, 0]], { user: true }),
    linearGradient("l-gloss", [70, 196, 330, 96], [[0, WHITE, 0.58], [0.55, WHITE, 0.38], [1, WHITE, 0]], { user: true }),
    // 水玉は、左上が明るい。
    radialGradient("l-spot", [0.36, 0.32, 0.8], [[0, mag.tint], [0.4, mag.light], [1, mag.light]]),
    radialGradient("l-pec-shadow", [0.5, 0.5, 0.5], [[0, mag.deep, 0.5], [0.6, mag.deep, 0.2], [1, mag.deep, 0]]),
    linearGradient("l-pec", [240, 294, 360, 364], [[0, mag.deep], [0.4, mag.shade], [1, mag.shade]], { user: true }),
  ].join("");
  const rays =
    stroke("M514 244 Q 560 196 596 152 M522 262 L 572 262 M514 280 Q 560 328 596 372", mag.deep, 5.5, 0.32) +
    stroke("M212 44 Q 226 74 230 108 M284 28 Q 292 66 292 108 M350 48 Q 350 78 344 110", mag.deep, 5.5, 0.32);
  const spot = (cx, cy, rx, ry) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${paint("l-spot")}"/>`;
  return catchSvg(
    "0 0 640 480",
    `<defs>${defs}</defs>` +
      rim([d.tail, d.dorsal, d.anal, d.body], 16) +
      `<path d="${d.tail}" fill="${paint("l-tail")}"/><path d="${d.tail}" fill="${paint("l-tail-ao")}"/>` +
      `<path d="${d.dorsal}" fill="${paint("l-fin")}"/><path d="${d.dorsal}" fill="${paint("l-dorsal-ao")}"/>` +
      `<path d="${d.anal}" fill="${paint("l-fin")}"/><path d="${d.anal}" fill="${paint("l-anal-ao")}"/>` +
      rays +
      `<path d="${d.body}" fill="${paint("l-body")}"/>` +
      `<path d="${d.belly}" fill="${paint("l-belly")}"/>` +
      `<path d="${d.gloss}" fill="${paint("l-gloss")}"/>` +
      // えら・水玉
      `<path d="M202 152 C 228 206 228 320 198 374 C 212 316 212 210 202 152 Z" fill="${mag.shade}" opacity="0.55"/>` +
      spot(254, 176, 18, 16.5) +
      spot(336, 158, 13, 12) +
      spot(408, 206, 15.5, 14.5) +
      spot(320, 232, 10.5, 10) +
      spot(396, 284, 8.5, 8) +
      // 胸びれ（体に落ちる影 → ひれ → すじ）
      `<ellipse cx="312" cy="340" rx="66" ry="30" transform="rotate(28 312 340)" fill="${paint("l-pec-shadow")}"/>` +
      `<path d="${d.pectoral}" fill="${paint("l-pec")}"/>` +
      stroke("M258 306 Q 300 312 334 334 M256 318 Q 284 332 306 350", mag.deep, 5, 0.32) +
      // 顔
      blush(170, 288, 28, 16, { color: TONE.pink.base, opacity: 0.55 }) +
      eye(134, 210, 34) +
      stroke("M40 300 C 58 328 102 334 136 312", INK, 9)
  );
}

// --- 長靴（400x466）。色をくすませて、魚ではなく「拾いもの」に見せる -----------

const BOOT_D = Object.freeze({
  // 革（つま先は左）と、底（かかと・土ふまず・前）。
  upper: "M150 44 L 150 250 C 150 300, 122 322, 74 334 C 32 344, 12 372, 16 410 L 386 410 L 386 392 C 386 340, 380 300, 380 250 L 380 44 Z",
  sole: "M14 404 H 386 V 438 Q 386 452 372 452 H 300 Q 289 452 287 441 L 285 433 H 252 Q 241 433 237 443 Q 233 452 222 452 H 42 Q 14 452 14 424 Z",
  cuff: "M144 30 C 144 21, 151 16, 160 16 L 370 16 C 380 16, 388 21, 388 30 L 388 76 C 388 85, 381 90, 372 90 L 160 90 C 151 90, 144 85, 144 76 Z",
  toe: "M20 404 C 16 372, 36 350, 76 340 C 98 335, 114 346, 120 364 C 124 378, 122 394, 118 404 Z",
  shine: "M168 108 C 164 152, 164 228, 174 284 C 176 292, 190 290, 188 280 C 180 228, 180 152, 186 108 C 186 100, 169 100, 168 108 Z",
});

function boot() {
  const d = BOOT_D;
  const brown = TONE.brown;
  const defs = [
    linearGradient("k-upper", [150, 60, 400, 430], [[0, brown.base], [0.4, brown.base], [1, brown.shade]], { user: true }),
    linearGradient("k-cuff", [0, 0, 1, 1], [[0, brown.shade], [0.6, brown.shade], [1, brown.deep]]),
    linearGradient("k-sole", [0, 0, 0, 1], [[0, brown.deep], [0.55, brown.deep], [1, INK_WARM]]),
    linearGradient("k-toe", [0.1, 0, 0.8, 1], [[0, brown.light, 0.75], [0.6, brown.light, 0.28], [1, brown.light, 0]]),
    linearGradient("k-shine", [0, 0, 0, 1], [[0, brown.light, 0.7], [0.5, brown.light, 0.5], [1, brown.light, 0.1]]),
    // はき口のふちの下の落ち影。
    linearGradient("k-cuff-ao", [0, 90, 0, 122], [[0, brown.deep, 0.6], [1, brown.deep, 0]], { user: true }),
    linearGradient("k-patch", [0, 0, 1, 1], [[0, TONE.gold.base], [1, TONE.gold.shade]]),
  ].join("");
  return catchSvg(
    "0 0 400 466",
    `<defs>${defs}</defs>` +
      // ふちは、前の絵と同じ幅（茶色は水の色に沈みやすい）。
      rim([d.upper, d.sole, d.cuff], 18) +
      `<path d="${d.upper}" fill="${paint("k-upper")}"/>` +
      `<path d="M150 90 H 380 V 122 H 150 Z" fill="${paint("k-cuff-ao")}"/>` +
      `<path d="${d.shine}" fill="${paint("k-shine")}"/>` +
      // つま先の丸み・足首のしわ
      `<path d="${d.toe}" fill="${paint("k-toe")}"/>` +
      stroke("M120 404 C 126 382 118 354 98 340", brown.shade, 5, 0.8) +
      stroke("M152 296 q 26 12 54 2 M146 320 q 26 12 54 2", brown.shade, 6, 0.75) +
      // 底（上の縁に細い影、側面に溝）
      `<path d="${d.sole}" fill="${paint("k-sole")}"/>` +
      stroke("M16 407 H 386", brown.shade, 5, 0.9) +
      stroke("M70 426 V 446 M120 426 V 446 M170 426 V 446 M318 426 V 446 M352 426 V 446", brown.shade, 5, 0.5) +
      // はき口（折り返し。上の縁の内側が暗い）
      `<path d="${d.cuff}" fill="${paint("k-cuff")}"/>` +
      `<ellipse cx="266" cy="27" rx="106" ry="7" fill="${INK_WARM}" opacity="0.5"/>` +
      stroke("M160 22 H 300", brown.light, 4, 0.5) +
      // つぎあて（縫い目つき）
      `<g transform="rotate(8 270 234)"><rect x="232" y="196" width="76" height="76" rx="10" fill="${paint("k-patch")}"/>` +
      `<rect x="240" y="204" width="60" height="60" rx="6" fill="none" stroke="${brown.deep}" stroke-width="4" stroke-dasharray="8 7"/></g>` +
      // からまった海藻
      stroke("M338 14 C 372 60 330 104 358 156", TONE.green.shade, 13) +
      stroke("M335 20 C 364 60 326 102 352 148", TONE.green.light, 4, 0.55)
  );
}

const CATCH_ART = { small: smallFish, medium: mediumFish, large: largeFish, boot };

/**
 * 泳いでくるもの1つ。kind は content.js の fishingSpecies の id（small / medium / large）か
 * "boot"（長靴）。グラデーションの id は、呼ぶたびに別の名前になる（art/artKit.js の uniqueIds）。
 */
export function fishingCatchSvg(kind) {
  const draw = CATCH_ART[kind] ?? CATCH_ART.medium;
  return uniqueIds(draw());
}

// --- 舟とラッコ（720x444） -----------------------------------------------------
//
// 竿の先 T=(677,40)。.fishing-line は舟の箱の幅の 94% = 676.8 に垂れるので、ここから
// 水面 (y=346 = 箱の高さの 78%) まで細い糸を描いておくと、竿の先から水の中まで
// 1本の糸に見える。舟は箱の中で左に寄せてあり、糸は船首から十分離れている。
//
// 舟は元の絵と同じく、水面（箱の高さの 78%）をまたいで手前に浮かぶ。船底に白い波を
// 敷いて、水に浮かんでいることを見せる。舟の外形（HULL）と置き場は、前の絵のまま。
//
// 釣り人は、おおさわぎのラッコ（art/partyArt.js の otterSvg）と同じラッコ。頭・体・顔は同じ形を
// 同じ座標（200x240）のまま使い、OTTER_XF で舟に乗せる。守ることも同じ: 頭の上に明るい面を
// 置かない（毛は、ベースの茶から右下へ暗くなるだけ）。生成りは口のまわりだけで、目は茶色の毛と
// 生成りの境にのる。ぼうしの下では、頭の毛束を描かない。

const FUR = TONE.brown;
const OTTER_HEAD = "M100 33 C 124 33, 145 47, 151 70 C 154.6 79, 158.6 89, 157.4 100 C 155 118, 131 134.6, 100 134.6 C 69 134.6, 45 118, 42.6 100 C 41.4 89, 45.4 79, 49 70 C 55 47, 76 33, 100 33 Z";
const OTTER_BODY = "M100 118 C 122 118, 138 128, 146 146 C 154 164, 158 184, 154 202 C 150 219, 132 228, 100 228 C 68 228, 50 219, 46 202 C 42 184, 46 164, 54 146 C 62 128, 78 118, 100 118 Z";
const OTTER_BELLY = "M100 146 C 120 146, 134 164, 134 186 C 134 208, 120 222, 100 222 C 80 222, 66 208, 66 186 C 66 164, 80 146, 100 146 Z";
const OTTER_MUZZLE = "M100 81 C 104 76, 116 73.6, 126 77.6 C 137 82, 142.6 93, 140.4 104 C 137.4 118.6, 121 129, 100 129 C 79 129, 62.6 118.6, 59.6 104 C 57.4 93, 63 82, 74 77.6 C 84 73.6, 96 76, 100 81 Z";
const OTTER_NECK_SHADOW = "M54 146 C 62 128, 78 118, 100 118 C 122 118, 138 128, 146 146 C 136 153, 120 157, 100 157 C 80 157, 64 153, 54 146 Z";
const OTTER_NOSE = "M91 91.6 C 91 88.2, 95 86.8, 100 86.8 C 105 86.8, 109 88.2, 109 91.6 C 109 95.6, 104.6 98.8, 100 98.8 C 95.4 98.8, 91 95.6, 91 91.6 Z";
const OTTER_MOUTH = "M100 98.6 v5 M100 103.6 q -6.6 7 -13 1.2 M100 103.6 q 6.6 7 13 1.2";
const OTTER_WHISKERS = "M56 97.4 l -17.4 -4.2 M56 103.6 l -17.4 2.2 M144 97.4 l 17.4 -4.2 M144 103.6 l 17.4 2.2";
const OTTER_EYES =
  `<circle cx="80" cy="79.5" r="7.2" fill="${INK}"/><circle cx="120" cy="79.5" r="7.2" fill="${INK}"/>` +
  `<circle cx="77.6" cy="77" r="2.5" fill="${WHITE}"/><circle cx="117.6" cy="77" r="2.5" fill="${WHITE}"/>` +
  `<circle cx="82.8" cy="82.6" r="1.1" fill="${WHITE}" opacity="0.7"/><circle cx="122.8" cy="82.6" r="1.1" fill="${WHITE}" opacity="0.7"/>`;
// 毛・生成り・落ち影・ほっぺのグラデーション（色の並びは、おおさわぎのラッコと同じ）。
const OTTER_GRADIENTS = Object.freeze({
  // 毛（頭・体）: 上はベースの茶、右下へ暗くなるだけ。明るい色を入れない。
  head: linearGradient("b-head", [66, 40, 150, 132], [[0, FUR.base], [0.5, FUR.base], [1, FUR.shade]], { user: true }),
  body: linearGradient("b-body", [60, 124, 152, 228], [[0, FUR.base], [0.45, FUR.base], [1, FUR.shade]], { user: true }),
  paw: linearGradient("b-paw", [0.2, 0, 0.8, 1], [[0, FUR.shade], [0.6, FUR.deep], [1, FUR.deep]]),
  ear: linearGradient("b-ear", [0.2, 0, 0.8, 1], [[0, FUR.shade], [1, FUR.deep]]),
  muzzle: radialGradient("b-muzzle", [0.4, 0.34, 0.8], [[0, CREAM.base], [0.55, FUR.tint], [1, CREAM.shade]]),
  belly: radialGradient("b-belly", [0.4, 0.28, 0.85], [[0, CREAM.base], [0.6, CREAM.shade], [1, CREAM.shade]]),
  ao: linearGradient("b-ao", [0, 0, 0, 1], [[0, FUR.deep, 0.75], [0.5, FUR.deep, 0.4], [1, FUR.deep, 0]]),
  blush: radialGradient("b-blush", [0.5, 0.5, 0.5], [[0, BLUSH, 0.62], [0.55, BLUSH, 0.5], [1, BLUSH, 0]]),
});
const stopsOf = (gradient) => gradient.slice(gradient.indexOf("<stop"), gradient.lastIndexOf("</stop>") + "</stop>".length);

/**
 * おおさわぎのラッコ（art/partyArt.js の otterSvg）から写した形と、色の並び。舟のラッコが同じ
 * ラッコのままかを、検査が見比べられるように出してある: どれも、otterSvg() が返す文字列の中に
 * そのまま出てくる（向こうを描き直したら、ここも合わせる）。
 */
export const BOAT_OTTER_SHARED = Object.freeze([
  OTTER_HEAD,
  OTTER_BODY,
  OTTER_BELLY,
  OTTER_MUZZLE,
  OTTER_NECK_SHADOW,
  OTTER_NOSE,
  OTTER_MOUTH,
  OTTER_WHISKERS,
  OTTER_EYES,
  ...Object.values(OTTER_GRADIENTS).map(stopsOf),
]);

// ラッコを舟に乗せる（舟のふちの高さで、体の中心が箱の 300,308 に来る）。
const OTTER_XF = "translate(118 -5) scale(1.82)";

const HULL = "M28 288 Q 316 336 606 268 C 596 366 520 418 414 420 L 232 420 C 118 418 44 372 28 290 Z";
// 舟の内側（向こうの板）。下の縁は、手前の板の後ろに隠れる。
const FAR_WALL = "M28 290 Q 316 338 606 270 L 596 250 Q 316 296 40 268 Z";
// つばのある青いぼうし（元の男の子の青い帽子と同じ青）。ラッコの座標（200x240）で書く。
const HAT_CROWN = "M61 47 C 59 31, 71 16, 100 16 C 129 16, 141 31, 139 47 A 39 6 0 0 1 61 47 Z";
const HAT_BRIM = 'cx="100" cy="47" rx="60" ry="10"';

// しっぽ・竿・船底の泡の形（計算して出した数字。竿は、握る手 418,280 と竿の先 677,40 を結ぶ線の上）。
const BOAT_D = Object.freeze({
  tail: "M143.5 328.9 C 141 335.8, 131.2 328.9, 125.3 328.4 C 119.4 327.9, 113.8 327.1, 108.3 326 C 102.9 324.9, 97.6 323.4, 92.6 321.6 C 87.6 319.8, 82.8 317.7, 78.3 315.2 C 73.8 312.8, 69.6 309.9, 65.7 306.8 C 61.8 303.7, 58.1 300.2, 54.9 296.5 C 51.6 292.8, 48.6 288.7, 46 284.5 C 43.4 280.3, 41.1 275.8, 39.1 271.1 C 37.1 266.4, 35.5 261.5, 34.1 256.3 C 32.7 251.2, 29.8 245.3, 30.7 240.4 C 31.7 235.4, 35.9 227.5, 39.6 226.7 C 43.4 226, 50.2 232, 53.3 235.6 C 56.3 239.2, 56 244.5, 57.7 248.4 C 59.3 252.3, 61.2 255.9, 63.1 259.2 C 65.1 262.4, 67.2 265.3, 69.4 267.9 C 71.7 270.5, 74 272.8, 76.5 274.9 C 79 276.9, 81.6 278.6, 84.3 280.2 C 87.1 281.7, 89.9 283, 93 284.1 C 96.1 285.2, 99.3 286.1, 102.8 286.8 C 106.3 287.5, 110 288, 113.9 288.2 C 117.9 288.5, 122 288.5, 126.5 288.3 C 130.9 288.1, 137.7 280.3, 140.5 287.1 C 143.4 293.8, 146 322.1, 143.5 328.9 Z",
  tailLine: "M83.4 298.6 Q 60.7 280.2 45.9 252.4",
  rod: "M387.8 315.1 L 678 41.1 L 676 38.9 L 380.7 307.5 Z",
  grip: "M388.5 315.8 L 453.9 254.1 L 446.6 246.1 L 380 306.7 Z",
  gripEnd: "M454.6 254.8 L 459 250.7 L 450.3 241.3 L 445.9 245.4 Z",
  rodLight: "M458.1 240.8 L 654.7 60.1",
  fingers: "M403.5 280.5 L 416.8 292.7 M411.5 273 L 424.9 285.2 M419.6 265.6 L 432.9 277.7",
  foam: Object.freeze([[92, 417, 12], [110, 422, 10], [125, 419, 14], [146, 420, 11], [162.5, 419, 13], [182, 422, 9], [195.5, 417, 14], [216.5, 422, 11], [233, 419, 12], [251, 420, 10], [266, 419, 12], [284, 422, 10], [299, 417, 14], [320, 422, 11], [336.5, 419, 13], [356, 420, 9], [369.5, 419, 14], [390.5, 422, 11], [407, 417, 12], [425, 422, 10], [440, 419, 12], [458, 420, 10], [473, 419, 14], [494, 422, 11], [510.5, 417, 13], [530, 422, 9], [543.5, 419, 14], [564.5, 420, 11], [58, 430, 5.5], [44, 437, 3], [604, 428, 6], [622, 436, 3.4]]),
  foamBack: Object.freeze([[72, 427, 13], [92.2, 432, 10], [107.7, 429, 14], [129.3, 430, 11], [146.4, 429, 12], [165, 432, 10], [180.5, 427, 15], [203.8, 432, 11], [220.8, 429, 13], [241, 430, 10], [256.5, 429, 14], [278.2, 432, 11], [295.2, 427, 12], [313.8, 432, 10], [329.3, 429, 15], [352.6, 430, 11], [369.6, 429, 13], [389.8, 432, 10], [405.3, 427, 14], [427, 432, 11], [444, 429, 12], [462.6, 430, 10], [478.1, 429, 15], [501.4, 432, 11], [518.4, 427, 13], [538.6, 432, 10], [554.1, 429, 14], [575.8, 430, 11], [592.8, 429, 12]]),
});

const circles = (list) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");

/**
 * 舟にすわるラッコ。.fishing-boat の箱（min(280px, 30%)、720x444）にそのまま入る。
 * グラデーションと切り抜きの id は、呼ぶたびに別の名前になる（art/artKit.js の uniqueIds）。
 * @returns {string}
 */
export function fishingBoatSvg() {
  const d = BOAT_D;
  const red = TONE.red;
  const blue = TONE.blue;
  const tan = TONE.tan;
  // 白いふち（外形を白い太い線で下に敷く）。竿と糸には付けない（細いので、太って見える）。
  const rimBox = `fill="${WHITE}" stroke="${WHITE}" stroke-width="12" stroke-linejoin="round"`;
  const rimOtter = `fill="${WHITE}" stroke="${WHITE}" stroke-width="6.6" stroke-linejoin="round"`;
  // 右の腕は竿を握り、左の腕は舟のふちに手を置く（肩は、おおさわぎのラッコと同じ 62,138・138,138）。
  const armR = limbPath(138, 138, 11.5, 158.1, 151.9, 8.2);
  const armL = limbPath(62, 138, 11.5, 55.4, 158.8, 8.6);
  const pawR = `cx="164.8" cy="156.6" rx="11" ry="9.6" transform="rotate(-42.8 164.8 156.6)"`;
  const pawL = `cx="52.8" cy="167" rx="10.6" ry="9.4"`;
  const defs = [
    ...Object.values(OTTER_GRADIENTS),
    // 腕は、上の縁が体と同じ茶、下の縁が暗い茶（腕に直角な向き）。
    linearGradient("b-arm-r", [154, 136.3, 142.1, 153.6], [[0, FUR.base], [0.45, FUR.base], [1, FUR.shade]], { user: true }),
    linearGradient("b-arm-l", [49.2, 145.4, 68.2, 151.4], [[0, FUR.base], [0.45, FUR.base], [1, FUR.shade]], { user: true }),
    linearGradient("b-tail", [40, 250, 110, 320], [[0, FUR.base], [0.45, FUR.shade], [1, FUR.deep]], { user: true }),
    // ぼうし。つばの影は、つばの前の縁に沿った弧で、おでこへ落ちる（頭の形に、弧のグラデーションを塗る）。
    linearGradient("b-crown", [0.12, 0.05, 0.88, 0.95], [[0, blue.light], [0.3, blue.base], [1, blue.shade]]),
    linearGradient("b-brim", [0.05, 0.2, 0.95, 0.8], [[0, blue.base], [0.5, blue.base], [1, blue.shade]]),
    linearGradient("b-band", [0, 0, 1, 0], [[0, WHITE], [0.6, TONE.snow.base], [1, TONE.snow.shade]]),
    radialGradient("b-brim-shadow", [100, -231, 304], [[0, FUR.deep, 0.6], [0.947, FUR.deep, 0.6], [1, FUR.deep, 0]], { user: true }),
    // 舟: 外板は上が明るい朱、下と船首（右）へ暗くなる。内側は影の中。
    linearGradient("b-hull", [200, 280, 420, 430], [[0, red.base], [0.5, red.base], [1, red.shade]], { user: true }),
    linearGradient("b-hull-low", [0, 352, 0, 428], [[0, red.shade], [0.55, red.shade], [1, red.deep]], { user: true }),
    linearGradient("b-hull-bow", [380, 0, 610, 0], [[0, red.deep, 0], [1, red.deep, 0.36]], { user: true }),
    linearGradient("b-hull-sheen", [60, 290, 330, 400], [[0, WHITE, 0.2], [1, WHITE, 0]], { user: true }),
    linearGradient("b-inside", [0, 250, 0, 334], [[0, red.shade], [0.4, red.deep], [1, red.deep]], { user: true }),
    linearGradient("b-rail", [0, 0, 1, 0], [[0, tan.light], [0.55, tan.base], [1, tan.shade]]),
    linearGradient("b-stripe", [0, 0, 1, 0], [[0, WHITE], [0.72, WHITE], [1, TONE.snow.shade]]),
    linearGradient("b-rod", [0, 1, 1, 0], [[0, FUR.shade], [0.3, FUR.deep], [1, FUR.deep]]),
    linearGradient("b-grip", [0, 0, 1, 1], [[0, tan.light], [1, tan.shade]]),
  ].join("");
  const hat =
    // つば（上から少し見下ろした楕円）→ ぼうしの山 → 白い帯。山は、つばの上に乗る。
    `<ellipse ${HAT_BRIM} fill="${paint("b-brim")}"/>` +
    `<path d="M40 47 A 60 10 0 0 0 160 47" fill="none" stroke="${blue.deep}" stroke-width="2.4" opacity="0.5"/>` +
    `<path d="M61 47 A 39 6 0 0 0 139 47 A 39 10 0 0 1 61 47 Z" fill="${blue.deep}" opacity="0.42"/>` +
    `<path d="${HAT_CROWN}" fill="${paint("b-crown")}"/>` +
    `<path d="M60.3 38.4 A 39.7 6 0 0 0 139.7 38.4 L 139 47 A 39 6 0 0 1 61 47 Z" fill="${paint("b-band")}"/>` +
    `<path d="M60.3 38.4 A 39.7 6 0 0 0 139.7 38.4 A 39.7 8.4 0 0 1 60.3 38.4 Z" fill="${blue.deep}" opacity="0.3"/>`;
  const face =
    `<path d="${OTTER_MUZZLE}" fill="${paint("b-muzzle")}"/>` +
    `<circle cx="69" cy="104" r="9" fill="${paint("b-blush")}"/><circle cx="131" cy="104" r="9" fill="${paint("b-blush")}"/>` +
    // 目（まばたきは CSS の .fishing-otter-eyes）
    `<g class="fishing-otter-eyes">${OTTER_EYES}</g>` +
    `<path d="${OTTER_NOSE}" fill="${INK_WARM}"/>` +
    `<ellipse cx="96.6" cy="90.2" rx="2.7" ry="1.3" fill="${WHITE}" opacity="0.32"/>` +
    `<path d="${OTTER_MOUTH}" stroke="${INK_WARM}" stroke-width="3" fill="none" stroke-linecap="round"/>` +
    `<path d="${OTTER_WHISKERS}" stroke="${INK_WARM}" stroke-width="2" stroke-linecap="round" fill="none"/>`;
  // 糸は空の上でも見えるように灰青にする（水の中は CSS の白い糸）。
  const line = `<path d="M677 40 V 346" stroke="${TONE.slate.base}" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/>`;
  return uniqueIds(`<svg class="fishing-boat" viewBox="0 0 720 444" aria-hidden="true" focusable="false">
    <defs>${defs}<clipPath id="@@-b-hull-clip"><path d="${HULL}"/></clipPath></defs>
    <g ${rimBox}><path d="${d.tail}"/><path d="${FAR_WALL}"/><path d="${HULL}"/></g>
    <g transform="${OTTER_XF}" ${rimOtter}>
      <path d="${OTTER_BODY}"/><path d="${armL}"/><ellipse ${pawL}/><path d="${armR}"/><ellipse ${pawR}/>
      <circle cx="59" cy="55" r="12.5"/><circle cx="141" cy="55" r="12.5"/><path d="${OTTER_HEAD}"/>
      <path d="${HAT_CROWN}"/><ellipse ${HAT_BRIM}/>
    </g>
    <path d="${d.tail}" fill="${paint("b-tail")}"/>
    <path d="${d.tailLine}" fill="none" stroke="${FUR.base}" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
    <path d="${FAR_WALL}" fill="${paint("b-inside")}"/>
    <path d="M40 268 Q 316 296 596 250" fill="none" stroke="${tan.shade}" stroke-width="5" stroke-linecap="round"/>
    <g transform="${OTTER_XF}">
      <path d="${OTTER_BODY}" fill="${paint("b-body")}"/>
      <path d="${OTTER_BELLY}" fill="${paint("b-belly")}"/>
      <path d="${OTTER_NECK_SHADOW}" fill="${paint("b-ao")}"/>
      <path d="${armL}" fill="${paint("b-arm-l")}"/><ellipse ${pawL} fill="${paint("b-paw")}"/>
      <path d="${armR}" fill="${paint("b-arm-r")}"/><ellipse ${pawR} fill="${paint("b-paw")}"/>
      <path d="${OTTER_NECK_SHADOW}" fill="${paint("b-ao")}" opacity="0.4"/>
      <circle cx="59" cy="55" r="12.5" fill="${paint("b-ear")}"/><circle cx="141" cy="55" r="12.5" fill="${paint("b-ear")}"/>
      <circle cx="60.6" cy="56.6" r="6.4" fill="${FUR.deep}"/><circle cx="139.4" cy="56.6" r="6.4" fill="${FUR.deep}"/>
      <path d="${OTTER_HEAD}" fill="${paint("b-head")}"/>
      <path d="${OTTER_HEAD}" fill="${paint("b-brim-shadow")}"/>
      ${face}
      ${hat}
    </g>
    <path d="${d.rod}" fill="${paint("b-rod")}"/>
    <path d="${d.grip}" fill="${paint("b-grip")}"/><path d="${d.gripEnd}" fill="${FUR.deep}"/>
    <path d="${d.rodLight}" fill="none" stroke="${tan.light}" stroke-width="1.6" stroke-linecap="round" opacity="0.6"/>
    <path d="${d.fingers}" fill="none" stroke="${FUR.deep}" stroke-width="9.5" stroke-linecap="round"/>
    <path d="${HULL}" fill="${paint("b-hull")}"/>
    <g clip-path="url(#@@-b-hull-clip)">
      <path d="M0 356 Q 316 404 640 340 V 444 H 0 Z" fill="${paint("b-hull-low")}"/>
      <path d="${HULL}" fill="${paint("b-hull-sheen")}"/>
      <path d="${HULL}" fill="${paint("b-hull-bow")}"/>
      <path d="M0 378 Q 316 428 640 362" fill="none" stroke="${red.deep}" stroke-width="3" opacity="0.3"/>
      <path d="M0 322 Q 316 372 640 300 L 640 326 Q 316 398 0 348 Z" fill="${paint("b-stripe")}"/>
      <path d="M0 348 Q 316 398 640 326 L 640 332 Q 316 404 0 354 Z" fill="${red.deep}" opacity="0.3"/>
      <path d="M20 286 Q 316 336 612 266 L 612 282 Q 316 352 20 302 Z" fill="${paint("b-rail")}"/>
      <path d="M20 302 Q 316 352 612 282 L 612 288 Q 316 358 20 308 Z" fill="${red.deep}" opacity="0.4"/>
      <path d="M30 290.6 Q 316 339 606 270.4" fill="none" stroke="${CREAM.light}" stroke-width="3" stroke-linecap="round" opacity="0.75"/>
    </g>
    <g fill="${FUR.deep}"><ellipse cx="203" cy="308" rx="5.2" ry="8.8" transform="rotate(-6 203 308)"/><ellipse cx="215" cy="309.6" rx="5.2" ry="9.2"/><ellipse cx="227" cy="310.6" rx="5" ry="8.6" transform="rotate(6 227 310.6)"/></g>
    <g fill="${WHITE}" opacity="0.3">${circles(d.foamBack)}</g>
    <g fill="${WHITE}" opacity="0.96">${circles(d.foam)}</g>
    ${line}
  </svg>`);
}

// --- 空（雲・島） --------------------------------------------------------------
//
// 背景なので、主役（舟・魚）より前に出ない: 色の強さは前の絵のまま、影と光はごく弱く足すだけ。
// 動かすのは、今までどおり雲だけ（CSS。ここの絵は動かさない）。

// 雲（丸いこぶが3つ。下の面に、空の色がうすく映る）。3つとも同じ絵なので、グラデーションの id を持たせない。
function cloudSvg(className) {
  const tint = TONE.sky.tint;
  return (
    `<svg class="fishing-cloud ${className}" viewBox="0 0 200 80" aria-hidden="true" focusable="false">` +
    `<path d="M58 74 A 26 26 0 1 1 68.3 24.1 A 32 32 0 0 1 126.9 22.4 A 27 27 0 1 1 138 74 Z" fill="${WHITE}"/>` +
    // 下の面の影
    `<path d="M35.5 61 A 26 26 0 0 0 58 74 L 138 74 A 27 27 0 0 0 162.5 58.4 Q 100 72 35.5 61 Z" fill="${tint}" opacity="0.75"/>` +
    // まん中のこぶが手前にある（重なる所の、細い影）
    `<path d="M68.3 24.1 A 32 32 0 0 0 68.5 48.5 M126.9 22.4 A 32 32 0 0 1 128.1 46.9" fill="none" stroke="${tint}" stroke-width="2.4" stroke-linecap="round" opacity="0.6"/></svg>`
  );
}

// 近くの島（緑の丘が2つ・砂浜・ヤシが2本）。
function islandSvg() {
  const green = TONE.green;
  const brown = TONE.brown;
  const defs = [
    linearGradient("i-back", [0.2, 0, 0.8, 1], [[0, green.shade], [0.6, green.shade], [1, green.deep]]),
    linearGradient("i-front", [0.1, 0, 0.9, 1], [[0, green.base], [0.5, green.base], [1, green.shade]]),
    linearGradient("i-sand", [0, 0, 0, 1], [[0, TONE.sand.light], [1, TONE.sand.base]]),
    linearGradient("i-trunk", [0, 0, 1, 0], [[0, brown.base], [1, brown.shade]]),
  ].join("");
  return uniqueIds(`<svg class="fishing-island" viewBox="0 0 300 120" aria-hidden="true" focusable="false">
    <defs>${defs}</defs>
    <path d="M0 120 C 30 84 70 64 120 66 C 170 70 200 90 232 100 C 262 108 288 112 300 120 Z" fill="${paint("i-back")}"/>
    <path d="M38 96 C 60 78, 90 68, 120 68 C 96 72, 66 84, 38 96 Z" fill="${green.base}" opacity="0.35"/>
    <path d="M22 120 C 52 90 100 76 150 86 C 190 94 222 108 262 120 Z" fill="${paint("i-front")}"/>
    <path d="M46 106 C 70 92, 108 83, 144 87 C 112 89, 78 97, 46 106 Z" fill="${green.light}" opacity="0.38"/>
    <path d="M0 120 C 60 110 200 110 300 120 Z" fill="${paint("i-sand")}"/>
    <path d="M104.6 92 Q 113.4 62 102 34 L 106 34 Q 119.4 62 111.4 92 Z" fill="${paint("i-trunk")}"/>
    <path d="M104 34 Q 82 27 68 44 Q 86 35 104 34 Z M104 34 Q 128 27 142 46 Q 124 35 104 34 Z" fill="${green.shade}"/>
    <path d="M104 34 Q 84 18 60 34 Q 86 30 104 34 Z M104 34 Q 124 16 150 30 Q 124 30 104 34 Z M104 34 Q 96 12 106 2 Q 112 20 104 34 Z" fill="${green.base}"/>
    <circle cx="104.6" cy="36" r="3" fill="${brown.shade}"/>
    <path d="M157.4 96 Q 162 76 154.4 58 L 157.6 58 Q 167 76 162.8 96 Z" fill="${paint("i-trunk")}"/>
    <path d="M156 58 Q 140 46 122 58 Q 142 52 156 58 Z M156 58 Q 172 44 190 56 Q 170 52 156 58 Z M156 58 Q 150 42 158 34 Q 162 46 156 58 Z" fill="${green.shade}"/>
  </svg>`);
}

// 遠くの島（かすんだ淡い緑。手前に、少し濃い丘を1つ重ねる）。
function farIslandSvg() {
  const mint = TONE.mint;
  const hill = "M0 120 C 40 86 90 72 150 80 C 210 88 260 104 300 120 Z";
  return (
    `<svg class="fishing-island-far" viewBox="0 0 300 120" aria-hidden="true" focusable="false">` +
    `<path d="${hill}" fill="${mint.light}"/><path d="${hill}" fill="${mint.base}" opacity="0.22"/>` +
    `<path d="M70 120 C 104 100, 150 94, 196 103 C 232 110, 262 116, 290 120 Z" fill="${mint.base}" opacity="0.3"/></svg>`
  );
}

/** .fishing-sky の中身（夕暮れの空・遠くの島・ゆっくり流れる雲）。 */
export function fishingSkyHtml() {
  return (
    `<span class="fishing-dusk-sky"></span>` +
    farIslandSvg() +
    islandSvg() +
    cloudSvg("fishing-cloud-a") +
    cloudSvg("fishing-cloud-b") +
    cloudSvg("fishing-cloud-c")
  );
}

// --- 水の中 -------------------------------------------------------------------

// 泡・海藻の置き場。糸のまわり（アタリの起きる場所。画面の中央付近）は空けてある。
// 周期は 13 / 17 / 23 秒だけ（styles.css の環境の動きの決まりと同じ。前刺激間隔と
// 同期して見える周期を避ける）。
const FISHING_BUBBLES = [
  [7, 13, 12, -2], [15, 17, 9, -9], [24, 23, 16, -14], [33, 13, 8, -6],
  [68, 17, 14, -4], [77, 23, 10, -17], [86, 13, 16, -8], [94, 17, 9, -11],
];
// 高さは水の高さに対する %。背が低い画面でも魚の道筋（水の中の45%あたり）にかからない。
const FISHING_WEEDS = [
  [3, 26, TONE.green.shade, -1], [8, 20, TONE.green.base, -3], [13, 13, TONE.green.shade, -5],
  [83, 15, TONE.green.base, -2], [88, 27, TONE.green.shade, -4.5], [94, 19, TONE.green.base, -6],
];

// 海の底（viewBox 1180x120。横は画面の幅に合わせて伸びる）。砂・岩・サンゴは「押すと 出てくる」の
// 海と同じ部品（art/seaArt.js）。ここだけの物: 海うちわ・ヒトデ・貝。
function floorSvg() {
  const magenta = TONE.magenta;
  const red = TONE.red;
  const defs = [
    SEA_FLOOR_DEFS,
    linearGradient("f-fan", [0.1, 0, 0.9, 1], [[0, magenta.base], [0.5, magenta.base], [1, magenta.shade]]),
    radialGradient("f-star", [0.4, 0.36, 0.7], [[0, red.light], [0.55, red.base], [1, red.shade]]),
  ].join("");
  return uniqueIds(`<svg class="sea-floor" viewBox="0 0 1180 120" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <defs>${defs}</defs>
    ${seaSandSvg(
      "M0 52 C 160 32 300 62 460 46 S 760 30 900 48 S 1100 58 1180 42 V120 H0 Z",
      "M90 92 q 30 -9 60 0 M 400 100 q 30 -9 60 0 M 700 96 q 30 -9 60 0 M 1000 102 q 30 -9 60 0"
    )}
    ${seaRockSvg(190, 56, 48, 22)}${seaRockSvg(236, 64, 26, 14)}${seaRockSvg(1010, 52, 40, 18)}
    ${seaCoralSvg(860, 54)}
    <path d="M320 58 C 296 40 300 18 316 8 C 322 26 336 30 350 22 C 356 40 350 52 336 58 Z" fill="${paint("f-fan")}"/>
    <path d="M330 58 V 30 M330 44 L 318 30 M330 40 L 342 32" stroke="${magenta.deep}" stroke-width="3.2" stroke-linecap="round" fill="none" opacity="0.7"/>
    <path d="M400 84 L 410 66 L 420 84 L 438 88 L 424 100 L 428 118 L 410 108 L 392 118 L 396 100 L 382 88 Z" fill="${paint("f-star")}" stroke="${paint("f-star")}" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="410" cy="91" r="3.4" fill="${red.tint}" opacity="0.9"/><circle cx="410" cy="78" r="1.8" fill="${red.tint}" opacity="0.8"/><circle cx="398" cy="96" r="1.8" fill="${red.tint}" opacity="0.8"/><circle cx="422" cy="96" r="1.8" fill="${red.tint}" opacity="0.8"/>
    <path d="M748 100 q 22 -30 44 0 z" fill="${TONE.snow.base}"/><path d="M752 98 q 12 -20 30 -16 q -16 2 -22 16 z" fill="${WHITE}"/>
    <path d="M770 72 v28 M758 80 l6 20 M782 80 l-6 20" stroke="${TONE.pink.base}" stroke-width="3" stroke-linecap="round"/>
    <path d="M1090 62 q 12 -14 24 0 q -2 12 -12 12 q -10 0 -12 -12 z" fill="${TONE.gold.base}"/>
    <path d="M1090.6 64 q 11.4 6 22.8 0 q -3 10 -11.4 10 q -8.4 0 -11.4 -10 z" fill="${TONE.gold.shade}"/>
  </svg>`);
}

/** .fishing-deep の中身（水の中の世界。押すと 出てくる の海と同じ部品・同じ色）。 */
export function fishingSeaHtml() {
  return `<span class="fishing-sea">
    ${SEA_RAYS_HTML}
    <span class="sea-spot"></span>
    ${seaSurfaceSvg()}
    <span class="sea-bubbles">${seaBubblesHtml(FISHING_BUBBLES)}</span>
    ${seaWeedsHtml(FISHING_WEEDS, "%")}
    ${floorSvg()}
  </span>`;
}
