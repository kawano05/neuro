// =====================================================================
// render-icons.mjs — public/icon.svg から、アプリのアイコンと起動画面の PNG を作る
//
//   node scripts/render-icons.mjs
//
// 出すもの:
//   public/apple-touch-icon.png（180）… iPhone / iPad の「ホーム画面に追加」。SVG は使われない
//   public/icon-192.png / icon-512.png … ウェブアプリの一覧（manifest.webmanifest）
//   public/icon-maskable-512.png … アイコンを丸く切る端末（アンドロイド）向け（manifest の purpose: maskable）。
//     絵（icon.svg の #icon-art）だけを 0.92 倍にして、中心から半径 205 の円（安全域、80%）に収める。
//     地は端まで塗ったまま。ほかの PNG は、絵が安全域より少し大きい（丸く切らない所で使う）
//   resources/icon.png（1024）… App Store とアプリ版のアイコンの元（@capacitor/assets で各大きさへ）
//   resources/splash.png / splash-dark.png（2732）… アプリ版の起動画面の元
// App Store のアイコンは透明を使えないので、どれも地を塗った正方形のまま書き出す。
// Playwright（テストで使っているもの）で SVG を描いて撮る。
// =====================================================================

import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";

const svg = readFileSync("public/icon.svg", "utf8");
mkdirSync("resources", { recursive: true });

// 丸く切る端末向けの絵。絵の入れ物（<g id="icon-art">）に、中心のまわりの縮小を足す。
const MASKABLE_ART_SCALE = 0.92;
const ART_GROUP = '<g id="icon-art">';
if (!svg.includes(ART_GROUP)) throw new Error(`public/icon.svg に ${ART_GROUP} が無い（丸く切る端末向けの絵を作れない）`);
const maskableSvg = svg.replace(ART_GROUP, `<g id="icon-art" transform="translate(256 256) scale(${MASKABLE_ART_SCALE}) translate(-256 -256)">`);

const ICONS = [
  ["public/apple-touch-icon.png", 180, svg],
  ["public/icon-192.png", 192, svg],
  ["public/icon-512.png", 512, svg],
  ["public/icon-maskable-512.png", 512, maskableSvg],
  ["resources/icon.png", 1024, svg],
];

// 起動画面: アプリの地（白・theme-hakkiri.css の --hk-paper）の真ん中にアイコン。
const SPLASHES = [
  ["resources/splash.png", "#FFFFFF"],
  ["resources/splash-dark.png", "#12305E"],
];

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const [path, size, markup] of ICONS) {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<!doctype html><style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${markup}`
    );
    await page.screenshot({ path, clip: { x: 0, y: 0, width: size, height: size } });
  }
  for (const [path, background] of SPLASHES) {
    const size = 2732;
    const icon = 640;
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<!doctype html><style>html,body{margin:0;background:${background}}` +
        `div{position:absolute;left:${(size - icon) / 2}px;top:${(size - icon) / 2}px;width:${icon}px;height:${icon}px;` +
        `border-radius:${icon * 0.22}px;overflow:hidden}svg{display:block;width:100%;height:100%}</style><div>${svg}</div>`
    );
    await page.screenshot({ path, clip: { x: 0, y: 0, width: size, height: size } });
  }
} finally {
  await browser.close();
}
console.log("icons written");
