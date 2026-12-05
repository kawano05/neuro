// 絵の描き方の決まり（2026-11-28）の検査。
//
// 絵は、真っ黒の均一な輪郭線ではなく、左上からの光で描く（art/palette.js・art/artKit.js）: 本体の
// グラデーション・重なる所の落ち影・光の3層。描き直した絵が、気づかないうちに前の描き方へ戻ったり、
// 動きやぬりえが頼っている形を壊したりしないよう、ここで見る:
//   1. 絵のファイル（src/lib/art/）は、色を直書きしない（パレットの定数から引く）。黒い輪郭線
//      （#000・#1A1A1A・#10222E）も、走査の枠の黄色（#FFC83D）も使わない。
//   2. ぼかしや影のフィルター（古い iPad で重い）と、点滅する動きを持たない。
//   3. グラデーションの id は、挿し込むたびに別の名前になる（隠れた画面の同じ id を引いて透明になる、を防ぐ）。
//   4. 動きの軸と、ほかのコードが頼っている形（ぬりえの部品の番号・ラッコの class・野球の座標・
//      くす玉の半分・音の玉の作り）を保つ。軸の数字は、絵（JS）と CSS の2か所にある。
//   5. アイコンのイルカが、アプリのイルカと同じ形のまま。
//
// 対象は、src/lib/art/ の全部と、絵を組む側（野球・ぬりえ・ふうせん・けっか・「どれかな？」）。
// 対象にしていないもの（そくていの回の刺激。docs/rules/measurement-invariance.md の決まりで変えない）:
//   games/slotArt.js・games/craneArt.js・src/assets/ の画像。

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  BALL_FIELD_ART,
  BALLOON_ART,
  DOLPHIN_BODY,
  DOLPHIN_DEFS,
  LEARN_PICTURES,
  POP_ANIMALS,
  SCENE_ART,
  artSvg,
  burstSvg,
  sceneArtFor,
} from "../src/lib/art/hakkiriArt.js";
import { uniqueIds, withRim } from "../src/lib/art/artKit.js";
import { BLUSH, CREAM, FOCUS_YELLOW, INK, INK_SOFT, INK_WARM, SKIN, TONE, UI_PURPLE, WHITE } from "../src/lib/art/palette.js";
import { ballIconSvg } from "../src/lib/art/beginnerArt.js";
import { clawHtml, craneMatHtml, cranePrizeSvg, craneRoomHtml, craneWorldHtml } from "../src/lib/art/craneWorldArt.js";
import { BOAT_OTTER_SHARED, fishingBoatSvg, fishingCatchSvg, fishingSeaHtml, fishingSkyHtml } from "../src/lib/art/fishingWorldArt.js";
import { gonogoIconSvg, gonogoNoteSvg, gonogoPadSvg, gonogoSceneryHtml, gonogoShieldSvg, gonogoStageHtml } from "../src/lib/art/gonogoWorldArt.js";
import { MUSIC_INSTRUMENTS, musicInstrumentSvg, musicRoomBackdropSvg, musicTeacherSvg } from "../src/lib/art/musicRoomArt.js";
import { OTTER_SHOULDERS, PARTY_FANS, STAR_COLORS, buntingSvg, fishSvg, jarSvg, otterSvg, starSvg } from "../src/lib/art/partyArt.js";
import {
  ballItemSvg,
  balloonItemSvg,
  birdSvg,
  crayonSvg,
  crowdSvg,
  fanSvg,
  jarItemsHtml,
  jetBalloonSvg,
  kusudamaCordSvg,
  kusudamaHalfSvg,
  kusudamaTapesSvg,
  miniJarHtml,
  noteSvg,
  paintItemSvg,
  paradeBalloonSvg,
  paradeItems,
  rosetteSvg,
  themeItemSvg,
} from "../src/lib/art/partyThemeArt.js";
import { seaSceneHtml } from "../src/lib/art/seaArt.js";
import { slotPracticeSymbolHtml, slotSymbolSvg, slotWorldHtml } from "../src/lib/art/slotWorldArt.js";
import { matchingTasks } from "../src/lib/content.js";
import { BALLOON_COLORS } from "../src/lib/games/balloon.js";
import { BASEBALL_ART, BASEBALL_PIVOTS, baseballFiguresSvg } from "../src/lib/games/baseball.js";
import { BEGINNER_TARGET_PRESSES } from "../src/lib/games/beginnerKit.js";
import { COLORING_FIT, COLORING_FRAME, COLORING_GROUPS, coloringMarkup } from "../src/lib/games/coloring.js";
import { OTTER_ARMS_UP_DEG, OTTER_CLAP_DEG } from "../src/lib/games/partyStage.js";
import { PARTY_THEMES } from "../src/lib/partyThemes.js";

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`ok - ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`not ok - ${name}`);
    console.error(error);
  }
}

const pathOf = (path) => fileURLToPath(new URL(path, import.meta.url));
const read = (path) => readFileSync(pathOf(path), "utf8").replace(/\r\n/g, "\n");
const iconSvg = read("../public/icon.svg");
const themeCss = read("../src/theme-hakkiri.css");

/** CSS の1つの決まり（セレクターが完全に一致するもの）の中身。 */
function cssRule(selector, css = themeCss, file = "theme-hakkiri.css") {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`(?:^|\\n)${escaped} \\{([^}]*)\\}`).exec(css);
  assert.ok(match, `${file} に「${selector}」の決まりがある`);
  return match[1];
}

/** 絵の中の id と、url(#…) で引いている名前。 */
const idsOf = (svg) => [...svg.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
const refsOf = (svg) => [...svg.matchAll(/url\(#([^)]+)\)/g)].map((match) => match[1]);
/** 挿し込むたびに変わる id を、比べられる形にそろえる。 */
const sameIds = (svg) => svg.replace(/(id="|url\(#)a[0-9a-z]+-/g, "$1@@-");

const PALETTE = new Set(
  [INK, INK_SOFT, INK_WARM, WHITE, BLUSH, UI_PURPLE, ...Object.values(SKIN), ...Object.values(CREAM), ...Object.values(TONE).flatMap((tone) => Object.values(tone))].map(
    (colour) => colour.toUpperCase()
  )
);
const DARK_INK = /^#(000|000000|1A1A1A|10222E)$/i;

/** 絵の文字列（定数でも、画面へ出す形でも）が、描き方の決まりから外れている所。 */
function problemsOf(svg) {
  const problems = [];
  if (typeof svg !== "string" || !svg) return ["文字列ではない／空"];
  if (/#FFC83D/i.test(svg)) problems.push("走査の枠の黄色（#FFC83D）を使っている");
  for (const [, colour] of svg.matchAll(/stroke="([^"]+)"/g)) {
    if (DARK_INK.test(colour)) problems.push(`黒い輪郭線（stroke="${colour}"）`);
  }
  for (const [, colour] of svg.matchAll(/(?:fill|stop-color)="([^"]+)"/g)) {
    if (/^#(000|000000|1A1A1A)$/i.test(colour)) problems.push(`真っ黒の塗り（${colour}）`);
  }
  // 色は、パレットの6桁の16進だけ。id とその参照（uniqueIds が付ける「a1f-…」のような名前）は、色として数えない。
  const plain = svg.replace(/url\(#[^)]*\)/g, "url()").replace(/\bid="[^"]*"/g, 'id=""');
  const short = plain.match(/#[0-9A-Fa-f]{3}(?![0-9A-Fa-f])/g) || [];
  if (short.length) problems.push(`3桁の色（${[...new Set(short)].join(" ")}）`);
  const functional = plain.match(/\b(?:rgba?|hsla?)\([^)]*\)/g) || [];
  if (functional.length) problems.push(`rgb()/hsl() の色（${[...new Set(functional)].slice(0, 3).join(" ")}）`);
  const outside = [...new Set((plain.match(/#[0-9A-Fa-f]{6}\b/g) || []).map((colour) => colour.toUpperCase()))].filter((colour) => !PALETTE.has(colour));
  if (outside.length) problems.push(`パレット（art/palette.js）に無い色: ${outside.join(" ")}`);
  if (/<filter\b|feGaussianBlur|feDropShadow|filter=|filter:/i.test(svg)) problems.push("フィルターを使っている");
  if (/<animate\b|<animateTransform\b|<animateMotion\b|<set\b/i.test(svg)) problems.push("絵の中で動かしている（点滅になりうる）");
  return problems;
}

// --- 対象の絵 ---------------------------------------------------------------

/** 何度も挿し込む絵の定数（id は「@@」のまま持つ）。 */
const CONSTANTS = {
  "イルカ（DOLPHIN_BODY）": DOLPHIN_BODY,
  ...Object.fromEntries(POP_ANIMALS.map((animal) => [`動物 ${animal.id}`, animal.body])),
  ...Object.fromEntries(Object.entries(SCENE_ART).map(([name, art]) => [`札の絵 ${name}`, art.body])),
  "野球の盤": BALL_FIELD_ART.body,
  "ふうせん": BALLOON_ART.body,
  ...Object.fromEntries(Object.entries(LEARN_PICTURES).map(([name, body]) => [`どれかな？の絵 ${name}`, body])),
  ...Object.fromEntries(Object.entries(BASEBALL_ART).map(([name, body]) => [`野球 ${name}`, body])),
};

const THEME_IDS = Object.keys(PARTY_THEMES);
const SLOT_SYMBOLS = ["circle", "square", "star", "fish", "bird", "flower"];
const CRANE_PRIZES = ["prize-bear", "prize-rabbit", "prize-star"];
const CATCHES = ["small", "medium", "large", "boot"];
const SAMPLE_COLOURS = [TONE.red.base, TONE.gold.base, TONE.green.base, TONE.blue.base, UI_PURPLE, TONE.pink.base, TONE.sky.base, TONE.magenta.base];
const perColour = (name, build) => Object.fromEntries(SAMPLE_COLOURS.map((colour) => [`${name}(${colour})`, () => build(colour)]));
const perItem = (name, list, build) => Object.fromEntries(list.map((item) => [`${name}(${item})`, () => build(item)]));

/** 画面へ出す入り口（呼ぶたびに、そのまま挿し込める文字列を返す）。 */
const SCREENS = {
  アイコン: () => iconSvg.replace(/<!--[\s\S]*?-->/g, ""),
  ...perItem("artSvg 札", Object.keys(SCENE_ART), (name) => artSvg(SCENE_ART[name])),
  "artSvg 札 learnLetters（英語）": () => artSvg(sceneArtFor("learnLetters", "en"), { slice: true }),
  ...Object.fromEntries(POP_ANIMALS.map((animal) => [`artSvg 動物 ${animal.id}`, () => artSvg(animal)])),
  ...Object.fromEntries(POP_ANIMALS.map((animal) => [`白いふち付きの動物 ${animal.id}`, () => withRim(artSvg(animal))])),
  ...Object.fromEntries(POP_ANIMALS.map((animal) => [`ぬりえ ${animal.id}`, () => `<svg>${uniqueIds(coloringMarkup(animal))}</svg>`])),
  "野球の盤": () => `<svg>${uniqueIds(BALL_FIELD_ART.body)}</svg>`,
  "野球の人とバットとボール": () => `<svg>${baseballFiguresSvg()}</svg>`,
  "ふうせん": () => artSvg(BALLOON_ART),
  ...Object.fromEntries([...BALLOON_COLORS, TONE.gold.base].map((colour) => [`はじけた星(${colour})`, () => burstSvg(colour)])),
  "けっかのボール": () => ballIconSvg(),
  ...Object.fromEntries(Object.entries(LEARN_PICTURES).map(([name, body]) => [`どれかな？ ${name}`, () => `<svg>${uniqueIds(body)}</svg>`])),
  ラッコ: () => otterSvg(),
  びん: () => jarSvg(),
  旗: () => buntingSvg(),
  ...Object.fromEntries(STAR_COLORS.map((colour) => [`星(${colour})`, () => starSvg(colour)])),
  ...Object.fromEntries(PARTY_FANS.map((fan) => [`観客の魚(${fan.color})`, () => fishSvg(fan.color)])),
  ...perColour("びんの ふうせん", balloonItemSvg),
  ...perColour("びんの 絵の具", paintItemSvg),
  "びんの ボール": () => ballItemSvg(),
  ...perColour("音符", noteSvg),
  ...perColour("小鳥", birdSvg),
  ...perColour("クレヨン", crayonSvg),
  ...perColour("応援団", fanSvg),
  ...Object.fromEntries(["fish", "bird", "crayon", "fan"].map((kind) => [`観客(${kind})`, () => crowdSvg(kind, TONE.green.base)])),
  ...perColour("パレードの ふうせん", paradeBalloonSvg),
  ...perColour("ジェット風船", jetBalloonSvg),
  "くす玉（左）": () => kusudamaHalfSvg("left"),
  "くす玉（右）": () => kusudamaHalfSvg("right"),
  "くす玉のひも": () => kusudamaCordSvg(),
  "くす玉の紙テープ": () => kusudamaTapesSvg(),
  金の札: () => rosetteSvg(),
  小さいびん: () => miniJarHtml(),
  ...Object.fromEntries(THEME_IDS.flatMap((theme) => [0, 1, 2, 3, 4, 5].map((index) => [`びんにたまるもの(${theme},${index})`, () => themeItemSvg(theme, index)]))),
  ...perItem("びんの中身", THEME_IDS, (theme) => jarItemsHtml(8, theme)),
  ...perItem("パレード", THEME_IDS, (theme) => paradeItems(theme).map((item) => item.html).join("")),
  ...perItem("楽器", MUSIC_INSTRUMENTS, (id) => musicInstrumentSvg(id)),
  先生: () => musicTeacherSvg(),
  音楽室の背景: () => musicRoomBackdropSvg(),
  ...perItem("リールの絵がら", SLOT_SYMBOLS, (id) => slotSymbolSvg(id)),
  ...perItem("リールの絵がら（れんしゅう）", SLOT_SYMBOLS, (id) => slotPracticeSymbolHtml(id)),
  遊園地: () => slotWorldHtml(),
  ...perItem("アームの景品", CRANE_PRIZES, (id) => cranePrizeSvg(id)),
  アーム: () => clawHtml(),
  アームの部屋: () => craneRoomHtml(),
  アームのマット: () => craneMatHtml(),
  アームの世界: () => craneWorldHtml(),
  ...perItem("さかなつりの魚", CATCHES, (kind) => fishingCatchSvg(kind)),
  舟: () => fishingBoatSvg(),
  "さかなつりの空": () => fishingSkyHtml(),
  "さかなつりの海": () => fishingSeaHtml(),
  海の背景: () => seaSceneHtml(),
  "高い音だけの札": () => gonogoIconSvg(),
  "音の玉（高い音）": () => gonogoNoteSvg("go"),
  "音の玉（低い音）": () => gonogoNoteSvg("nogo"),
  太鼓の的: () => gonogoPadSvg(),
  盾: () => gonogoShieldSvg(),
  舞台: () => gonogoStageHtml(),
  "高い音だけの背景": () => gonogoSceneryHtml(),
};

// --- 1〜3. どの絵にも共通の決まり -------------------------------------------

test("the shared palette never contains the scan-focus yellow, and every colour is a 6-digit hex", () => {
  assert.equal(FOCUS_YELLOW, "#FFC83D");
  for (const colour of PALETTE) {
    assert.match(colour, /^#[0-9A-F]{6}$/, `${colour}: 6桁の大文字の16進で書く`);
    assert.notEqual(colour, FOCUS_YELLOW, "走査の枠の黄色はパレットに入れない");
    assert.doesNotMatch(colour, DARK_INK, "真っ黒はパレットに入れない（目と口は INK の深い紺）");
  }
  for (const [name, tone] of Object.entries(TONE)) {
    assert.deepEqual(Object.keys(tone), ["tint", "light", "base", "shade", "deep"], `${name}: 5段そろっている`);
  }
});

test("art sources take every colour from the palette: no colour literal, no black outline, no filter", () => {
  // コメントを外して見る（// は、URL の :// を巻き込まないように見る）。
  const code = (source) =>
    source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("\n")
      .map((line) => line.replace(/(^|[^:"'`])\/\/.*$/, "$1"))
      .join("\n");
  const artFiles = readdirSync(pathOf("../src/lib/art/")).filter((name) => name.endsWith(".js") && name !== "palette.js");
  assert.ok(artFiles.length >= 12, "絵のファイルを読めている");
  for (const name of artFiles) {
    const text = code(read(`../src/lib/art/${name}`));
    assert.deepEqual(text.match(/#[0-9A-Fa-f]{6}\b|#[0-9A-Fa-f]{3}\b(?![0-9A-Za-z-])/g) || [], [], `art/${name}: 色を直書きしている（art/palette.js の定数から引く）`);
    assert.deepEqual(text.match(/\b(?:rgba?|hsla?)\(/g) || [], [], `art/${name}: rgb()/hsl() の色（パレットの色＋opacity で書く）`);
    assert.deepEqual(text.match(/<filter\b|feGaussianBlur|feDropShadow|drop-shadow|filter=/g) || [], [], `art/${name}: フィルターを使っている`);
    assert.deepEqual(text.match(/<animate\b|<animateTransform\b|<animateMotion\b|<set\b/g) || [], [], `art/${name}: 絵の中で動かしている`);
  }
  // 絵を組む・挿し込む側は、黒い輪郭・走査の黄色・フィルターを持ち込まない。
  for (const file of ["games/baseball.js", "games/coloring.js", "games/balloon.js", "games/results.js", "games/colorLegacy.js", "games/musicRoom.js", "views/matching.js"]) {
    const text = code(read(`../src/lib/${file}`));
    assert.deepEqual(text.match(/#(?:1A1A1A|10222E|000000|FFC83D)\b/gi) || [], [], `${file}: 黒・走査の枠の黄色を持ち込んでいる`);
    assert.deepEqual(text.match(/<filter\b|feGaussianBlur|feDropShadow|filter=/g) || [], [], `${file}: フィルターを使っている`);
  }
});

test("every drawing follows the drawing rules, as a constant and as it reaches the screen", () => {
  for (const [name, svg] of Object.entries(CONSTANTS)) assert.deepEqual(problemsOf(svg), [], `${name}（定数）`);
  for (const [name, build] of Object.entries(SCREENS)) assert.deepEqual(problemsOf(build()), [], name);
});

test("gradient ids are written with the @@ token and renamed for every copy that reaches the screen", () => {
  // 絵の定数（何度も挿し込むもの）は、id も参照も「@@」で書く。決まった名前の id を持たない。
  for (const [name, svg] of Object.entries(CONSTANTS)) {
    for (const id of [...idsOf(svg), ...refsOf(svg)]) {
      assert.match(id, /^@@-/, `${name}: id「${id}」が決まった名前になっている（隠れた画面の同じ id を引いて、塗りが透明になる）`);
    }
  }
  // 画面へ出す入り口は、どれも1枚ごとに別の名前にする。同じ絵を2回組んでも、id が重ならない。
  // アイコンは1枚の独立したファイルなので、決まった名前（icon-…）のまま。
  let withGradients = 0;
  for (const [name, build] of Object.entries(SCREENS)) {
    const first = build();
    const second = build();
    assert.doesNotMatch(first, /@@/, `${name}: 「@@」が残っている（uniqueIds を通していない）`);
    const firstIds = idsOf(first);
    assert.equal(new Set(firstIds).size, firstIds.length, `${name}: 1枚の中で id が重なっている`);
    for (const ref of refsOf(first)) assert.ok(firstIds.includes(ref), `${name}: url(#${ref}) の先が、同じ絵の中に無い`);
    if (!firstIds.length || name === "アイコン") continue;
    withGradients += 1;
    assert.deepEqual(firstIds.filter((id) => idsOf(second).includes(id)), [], `${name}: 2枚で同じ id を使っている`);
    // <defs> を、CSS で消えうる入れ物（<g>）の中に置かない（その <g> を消すと、塗りが消える）。
    const beforeDefs = first.slice(0, first.indexOf("<defs"));
    if (first.includes("<defs")) {
      assert.ok((beforeDefs.match(/<g\b/g) || []).length <= (beforeDefs.match(/<\/g>/g) || []).length, `${name}: <defs> が <g> の中にある`);
    }
  }
  assert.ok(withGradients >= 60, "グラデーションを持つ絵を見ている");
  // 入り口の3つは、ソースの側でも見る（絵の定数をそのまま画面へ出していない）。
  const coloringSource = read("../src/lib/games/coloring.js");
  assert.match(coloringSource, /\$\{uniqueIds\(coloringMarkup\(picture\)\)\}/, "ぬりえは、絵を uniqueIds に通してから出す");
  const baseballSource = read("../src/lib/games/baseball.js");
  assert.match(baseballSource, /\$\{uniqueIds\(BALL_FIELD_ART\.body\)\}\s*\$\{baseballFiguresSvg\(\)\}/, "野球は、盤と盤の上の絵を、id を別の名前にしてから出す");
  assert.match(read("../src/lib/views/matching.js"), /\$\{uniqueIds\(picture\)\}/, "「どれかな？」は、絵を uniqueIds に通してから出す");
  // uniqueIds そのもの。
  const body = '<defs><linearGradient id="@@-sky"></linearGradient></defs><rect fill="url(#@@-sky)"></rect>';
  assert.notEqual(uniqueIds(body), uniqueIds(body), "同じ絵でも、挿し込むたびに id が変わる");
  assert.equal(uniqueIds("<rect></rect>"), "<rect></rect>", "id の無い絵はそのまま");
});

test("a white rim is a second copy drawn under the art, not a filter on a moving element", () => {
  // 白いふち（海の上の動物・パレードの絵）は、絵の下に敷いたもう1組を、CSS が白い太い線で塗る。
  // 動いている絵に drop-shadow を重ねない（古い iPad で重い）。
  for (const animal of POP_ANIMALS) {
    const svg = withRim(artSvg(animal));
    assert.equal((svg.match(/<g class="art-rim">/g) || []).length, 1, `${animal.id}: ふちの組は1つ`);
    const rim = svg.slice(svg.indexOf('<g class="art-rim">'), svg.indexOf("</g>"));
    assert.ok(svg.indexOf('<g class="art-rim">') < svg.indexOf("<defs>"), `${animal.id}: ふちは絵より下（先）に敷く`);
    assert.doesNotMatch(rim, /\bid=|<defs|data-soft/, `${animal.id}: ふちの組は、id・<defs>・光と影の面を持たない`);
    assert.ok((rim.match(/<(?:path|circle|ellipse|rect)\b/g) || []).length >= 5, `${animal.id}: ベースの面を敷いている`);
  }
  assert.equal(withRim("<span></span>"), "<span></span>", "<svg> でないものは、そのまま返す");
  assert.match(cssRule(".art-rim"), /display: none;/);
  assert.match(cssRule(".art-rim *"), /stroke: #ffffff;[\s\S]*vector-effect: non-scaling-stroke;/);
  assert.match(cssRule(".module-pop.is-sea .pop-figure .art-rim"), /display: inline;/);
  assert.match(cssRule(".party-parade-item .art-rim"), /display: inline;/);
  assert.doesNotMatch(themeCss, /drop-shadow\(3px 0 0 #ffffff\)/, "白いふちを drop-shadow で作らない");
  assert.match(read("../src/lib/games/colorLegacy.js"), /withRim\(artSvg\(animal\)\)/, "いないいない ばあ は、ふちを敷いた絵を出す");
  // パレード: 魚（絵そのものが白いふちを持つ）のほかは、ふちを敷く。
  for (const theme of THEME_IDS) {
    for (const item of paradeItems(theme)) {
      assert.equal(/class="art-rim"/.test(item.html), !item.fish, `パレード（${theme}）: 魚のほかは、白いふちを敷く`);
    }
  }
});

test("art that sits on the dark ground carries the white rim", () => {
  // 利用者の画面の地は濃紺（2026-12-04 に、弱視の方に見やすいよう白から替えた）。青いふうせん、青い
  // 「まる」、ピアノの黒い本体は、色の面だけだと地に沈むので、白いふちを敷いて輪郭を地と分ける。
  const count = (svg, pattern) => (svg.match(pattern) || []).length;
  const shapes = /<(?:path|circle|ellipse|rect|polygon)\b/g;
  /** ふちを敷いた絵が、ふちの組を1つだけ持ち、id と 光・影の面（data-soft）を増やしていないこと。 */
  const checkRim = (name, plain, rimmed) => {
    assert.equal(count(plain, /class="art-rim"/g), 0, `${name}: 指定しなければ、ふちは敷かない`);
    assert.equal(count(rimmed, /<g class="art-rim">/g), 1, `${name}: ふちの組は1つ`);
    assert.equal(count(rimmed, /\bid="/g), count(plain, /\bid="/g), `${name}: ふちの組は id を持たない`);
    assert.equal(count(rimmed, /data-soft/g), count(plain, /data-soft/g), `${name}: 影はふちにしない（白いこぶになる）`);
    assert.ok(count(rimmed, shapes) > count(plain, shapes), `${name}: ベースの面を敷いている`);
  };
  for (const id of MUSIC_INSTRUMENTS) {
    const plain = musicInstrumentSvg(id);
    checkRim(`楽器 ${id}`, plain, musicInstrumentSvg(id, "", { rim: true }));
    assert.match(plain, /data-soft="1"/, `楽器 ${id}: 床の影は data-soft（ふちにしない）`);
  }
  let learnShadows = 0;
  for (const [name, body] of Object.entries(LEARN_PICTURES)) {
    checkRim(`どれかな？ ${name}`, `<svg>${body}</svg>`, withRim(`<svg>${body}</svg>`));
    // 足もとの影は data-soft。外すと、checkRim は前も後も 0 個で通ってしまい、影が白いこぶになる。
    for (const shadow of body.match(/<ellipse[^>]*-ground\)[^>]*>/g) || []) {
      learnShadows += 1;
      assert.match(shadow, /data-soft="1"/, `どれかな？ ${name}: 足もとの影は data-soft（ふちにしない）`);
    }
  }
  assert.ok(learnShadows >= 6, "どれかな？: 足もとの影を持つ絵がある");
  for (const colour of BALLOON_COLORS) {
    const star = `<svg>${burstSvg(colour).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>`;
    const rimmed = withRim(star);
    checkRim(`はじけた星(${colour})`, star, rimmed);
    // ふちにするのは外形だけ。つや（だ円）まで敷くと、太らせた分が星形のへこみから白いこぶになって出る。
    const rim = rimmed.slice(rimmed.indexOf('<g class="art-rim">'), rimmed.indexOf("<defs>"));
    assert.doesNotMatch(rim, /<ellipse/, `はじけた星(${colour}): つやは、ふちにしない`);
  }
  // 木琴の板が枠に落とす影（半透明）は、ふちにしない（敷くと、板の右と下だけ ふちが太くなる）。
  const xylophone = musicInstrumentSvg("xylophone");
  assert.ok(count(xylophone, /opacity="0.28"/g) >= 5, "木琴: 板の影がある");
  assert.equal(count(musicInstrumentSvg("xylophone", "", { rim: true }), /opacity="0.28"/g), count(xylophone, /opacity="0.28"/g), "木琴: 板の影は、ふちにしない");
  // カスタネットのゴムの輪は濃い灰色。線で描くと、大きい札では白いふちが線の下に隠れて、紺の札に沈む。
  assert.match(musicInstrumentSvg("castanets"), /<path fill-rule="evenodd"/, "カスタネット: ゴムの輪は面で描く");
  assert.doesNotMatch(musicInstrumentSvg("castanets"), /<ellipse[^>]*fill="none"/, "カスタネット: 線だけの輪を残さない");
  checkRim("ふうせん", `<svg>${BALLOON_ART.body}</svg>`, withRim(`<svg>${BALLOON_ART.body}</svg>`));

  // 敷く場面（絵を出す側）と、出す場面（CSS）。
  assert.match(read("../src/lib/games/balloon.js"), /withRim\(artSvg\(BALLOON_ART[\s\S]*withRim\(burstSvg\(color\)\)/, "ふうせんと、割れたあとの印");
  assert.match(read("../src/lib/views/matching.js"), /withRim\(`<svg class="match-picture"/, "どれかな？の絵");
  assert.equal(count(read("../src/lib/games/musicRoom.js"), /musicInstrumentSvg\(\w+, "", \{ rim: true \}\)/g), 2, "音楽室の札と、先生の吹き出し");
  const results = read("../src/lib/games/results.js");
  assert.match(results, /is-instrument">\$\{musicInstrumentSvg\(id, "", \{ rim: true \}\)\}/, "けっかの楽器");
  assert.match(results, /is-burst">\$\{withRim\(burstSvg\(color\)\)\}/, "けっかの印");
  assert.match(cssRule(".module-balloon .balloon-svg .art-rim,\n.module-balloon .balloon-mark .art-rim"), /display: inline;/);
  assert.match(cssRule("body.user-world .match-card .art-rim"), /display: inline;/);
  assert.match(cssRule(".hk-result-item:is(.is-burst, .is-instrument) .art-rim"), /display: inline;/);
  // はじけた星の下の先は絵の端に近い。ふちの分を、絵の枠で切らない。
  assert.match(cssRule(".module-balloon .balloon-mark svg,@@.hk-result-item.is-burst svg".replace("@@", String.fromCharCode(10))), /overflow: visible;/);
  const musicCss = read("../src/music-room.css");
  assert.match(cssRule(".music-instrument-frame .art-rim,\n.music-bubble-art .art-rim", musicCss, "music-room.css"), /display: inline;/);
  // ふちは太さがあって初めて見える（0 だと、ピアノの黒い本体が紺の札に沈む）。
  for (const [selector, css, file] of [
    [".music-instrument-frame .art-rim *", musicCss, "music-room.css"],
    [".music-bubble-art .art-rim *", musicCss, "music-room.css"],
    [".hk-result-item.is-instrument .art-rim *", themeCss, "theme-hakkiri.css"],
  ]) {
    assert.ok(Number(/stroke-width: ([\d.]+)px;/.exec(cssRule(selector, css, file))?.[1]) >= 3, `${selector}: 白いふちに太さがある`);
  }
  // けっかの楽器も、絵の端に近い部品（木琴のばちの玉）のふちを、絵の枠で切らない。
  assert.match(cssRule(".hk-result-item.is-instrument svg"), /overflow: visible;/);
  // はじけた星は自分の色のふち（絵の座標で 2.4）を持つ。白いふちは絵の座標の太さで、その外へ出す
  // （画面の上の太さだと、星が大きい画面で色のふちの下に隠れる）。
  for (const selector of [".module-balloon .balloon-mark .art-rim *", ".hk-result-item.is-burst .art-rim *"]) {
    const rule = cssRule(selector);
    assert.match(rule, /vector-effect: none;/, `${selector}: 絵の座標の太さ`);
    assert.ok(Number(/stroke-width: ([\d.]+)px;/.exec(rule)?.[1]) > 2.4 + 2, `${selector}: 色のふちの外に、白が1より太く出る`);
  }
});

// --- 5. アイコン ------------------------------------------------------------

test("the app icon carries the same dolphin as the app", () => {
  const paths = [...DOLPHIN_BODY.matchAll(/<path d="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(new Set(paths).size >= 8, "イルカの形が読めている");
  for (const d of paths) {
    assert.ok(iconSvg.includes(`d="${d}"`), `アイコンのイルカが、アプリのイルカと違う形になっている: ${d.slice(0, 40)}…`);
  }
  // グラデーションも同じもの（アイコンは1枚の独立したファイルなので、id は icon- で始まる決まった名前）。
  const stops = [...DOLPHIN_DEFS.matchAll(/<stop [^>]*>/g)].map((match) => match[0].replace("></stop>", ""));
  const iconStops = iconSvg.replace(/\/>/g, ">");
  for (const stop of stops) assert.ok(iconStops.includes(stop), `アイコンのイルカの光と影が、アプリのイルカと違う: ${stop}`);
  const icon = SCREENS.アイコン();
  for (const ref of refsOf(icon)) assert.ok(idsOf(icon).includes(ref), `アイコン: url(#${ref}) の先が無い`);
  for (const id of idsOf(icon)) assert.match(id, /^icon-/, "アイコンの id は icon- で始める");
  // 地は、左上の深い紺から右下の青への斜めのグラデーション。角は丸めない（端末が丸める）。
  assert.match(icon, /<rect width="512" height="512" fill="url\(#icon-sea\)"\/>/);
  assert.match(iconSvg, /viewBox="0 0 512 512"/);
  assert.doesNotMatch(icon, /\brx="[^"]*"[^>]*width="512"|width="512"[^>]*\brx=/, "地の角を丸めない");
  // 絵は1つの入れ物（#icon-art）に入れる。丸く切る端末向けの PNG（icon-maskable-512.png）は、
  // scripts/render-icons.mjs がこの入れ物だけを縮めて作る。地は、入れ物の外（端まで塗ったまま）。
  assert.equal((icon.match(/<g id="icon-art">/g) || []).length, 1);
  assert.ok(icon.indexOf('fill="url(#icon-sea)"') < icon.indexOf('<g id="icon-art">'), "地は #icon-art の外");
  assert.match(read("../scripts/render-icons.mjs"), /const ART_GROUP = '<g id="icon-art">';/);
  const manifest = JSON.parse(read("../public/manifest.webmanifest"));
  const maskable = manifest.icons.filter((entry) => entry.purpose === "maskable").map((entry) => entry.src);
  assert.deepEqual(maskable, ["./icon-maskable-512.png"], "丸く切る端末には、安全域に収めた絵を渡す");
});

// --- 4. ほかのコードが頼っている形 -------------------------------------------

test("the colouring game still finds every part of each animal, once", () => {
  assert.deepEqual(Object.keys(COLORING_GROUPS).sort(), POP_ANIMALS.map((animal) => animal.id).sort(), "5匹とも、ぬる場所の割り当てがある");
  for (const animal of POP_ANIMALS) {
    const id = animal.id;
    // ぬりえは <defs> をそのまま持ち込み、<path>・<circle>・<ellipse>・<rect> を1つずつ数える。
    assert.equal((animal.body.match(/<defs>/g) || []).length, 1, `${id}: <defs> は1つ`);
    assert.ok(animal.body.startsWith("<defs>"), `${id}: <defs> は先頭`);
    const parts = animal.body.replace(/<defs>[\s\S]*?<\/defs>/, "");
    // 部品を <g> で包むと、ぬりえはその中の変形や色を読まない。
    assert.doesNotMatch(parts, /<g\b|<defs\b|<svg\b/, `${id}: 部品を入れ物で包まない`);
    const tags = parts.match(/<(path|circle|ellipse|rect)\b[^>]*>/g) || [];
    const used = COLORING_GROUPS[id].flat().sort((a, b) => a - b);
    assert.deepEqual(used, tags.map((_, index) => index), `${id}: どの部品も、ちょうど1つの「ぬる場所」に入っている`);
    assert.equal(COLORING_GROUPS[id].length, BEGINNER_TARGET_PRESSES - 1, `${id}: 最後の1回は背景`);
    // ベースの面は色（16進）で塗る。ぬりえは、この fill を白からゆっくり変える。グラデーションは色として
    // 変えられないので、光と影の面（data-soft。線画のあいだは出さない）だけに使う。
    for (const tag of tags) {
      const fill = /fill="([^"]+)"/.exec(tag)[1];
      if (/data-soft/.test(tag)) continue;
      assert.match(fill, /^(#[0-9A-F]{6}|none)$/i, `${id}: ベースの面が色で塗られていない: ${tag.slice(0, 60)}`);
    }
    const markup = coloringMarkup(animal);
    assert.ok(markup.startsWith("<defs>"), `${id}: ぬりえは、グラデーションの <defs> を持ち込む`);
    const soft = markup.match(/<[^>]*class="[^"]*cl-soft[^"]*"[^>]*>/g) || [];
    assert.equal(soft.length, (parts.match(/data-soft/g) || []).length, `${id}: 光と影の面の数`);
    assert.ok(soft.length >= 8, `${id}: 光と影の面を重ねている`);
    for (const part of soft) assert.doesNotMatch(part, /fill="none"/, `${id}: 線の部品は data-soft にしない`);
    // 色のしぶきは、その回に色がつく最初の面の fill をそのまま色として読む（games/coloring.js の onPress）。
    for (let area = 0; area < BEGINNER_TARGET_PRESSES - 1; area += 1) {
      const first = (markup.match(new RegExp(`<[^>]*class="cl-part[^"]*"[^>]*data-part="${area}"[^>]*>`, "g")) || []).find((part) => !/cl-line/.test(part));
      assert.match(/fill="([^"]+)"/.exec(first)[1], /^#[0-9A-F]{6}$/i, `${id}: ${area} 回目の色が、色として読める`);
    }
    // どの回にも、ベースの面（線画に出る面）が1つはある。光と影だけの回は、押しても線画が変わらない。
    for (const [area, members] of COLORING_GROUPS[id].entries()) {
      assert.ok(members.some((index) => !/data-soft/.test(tags[index])), `${id}: ${area} 回目に、ベースの面がある`);
    }
  }
});

test("every animal sits inside the round frame of the colouring card", () => {
  // 2026-11-28 に「イルカのくちばしが丸枠から出ている」と言われた。動物は、ぬりえの中だけで縮めて置く
  // （COLORING_FIT。絵そのものは変えない: アイコンとほかの画面が同じ絵を使う）。
  // ブラウザーを使わずに見られるよう、path の数字（曲線の制御点も含む）で測る。ベジェ曲線は制御点を結んだ
  // 多角形の中にあるので、数字の組が全部、枠の内側にあれば、曲線も内側にある（厳しめの検査）。
  const LINE = 1.5; // 線画の線（太さ 3）の半分
  const MIN_GAP = 4; // 枠の線と動物の線のあいだに、最低これだけ空ける
  assert.deepEqual({ ...COLORING_FRAME }, { cx: 150, cy: 122, r: 112 });
  for (const animal of POP_ANIMALS) {
    const fit = COLORING_FIT[animal.id];
    assert.ok(fit, `${animal.id}: 丸い枠への置き方（COLORING_FIT）がある`);
    const body = animal.body.replace(/<defs>[\s\S]*?<\/defs>/, "");
    let far = 0;
    const reach = (x, y, pad) => {
      far = Math.max(far, Math.hypot((x - fit.x) * fit.scale, (y - fit.y) * fit.scale) + pad * fit.scale);
    };
    for (const [tag, d] of body.matchAll(/<path d="([^"]+)"[^>]*>/g)) {
      assert.doesNotMatch(d, /[HVASTaclmqhvstz]/, `${animal.id}: path は M・L・C・Q・Z（絶対座標）だけで書く（数字を2つずつの点として読んでいる）`);
      const own = Number((/stroke-width="([\d.]+)"/.exec(tag) || [])[1] || 0) / 2;
      const numbers = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
      assert.equal(numbers.length % 2, 0, `${animal.id}: path の数字が2つずつになっていない`);
      for (let i = 0; i < numbers.length; i += 2) reach(numbers[i], numbers[i + 1], Math.max(LINE, own));
    }
    for (const [tag] of body.matchAll(/<(?:circle|ellipse)\b[^>]*>/g)) {
      const value = (name) => Number((new RegExp(`\\b${name}="([^"]+)"`).exec(tag) || [])[1] || 0);
      reach(value("cx"), value("cy"), Math.max(value("r"), value("rx"), value("ry")) + LINE);
    }
    const limit = COLORING_FRAME.r - LINE - MIN_GAP;
    assert.ok(far <= limit, `${animal.id}: ぬりえの丸い枠から出ている、または近すぎる（${far.toFixed(1)} > ${limit}）。COLORING_FIT を測り直す`);
    // 置き方は、絵の入れ物（<g class="cl-fit">）に書かれる。背景の丸ときらきらは、その外。
    const markup = coloringMarkup(animal);
    const group = /<g class="cl-fit" transform="translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)">([\s\S]*)<\/g>/.exec(markup);
    assert.ok(group, `${animal.id}: 動物の部品が cl-fit の入れ物に入っている`);
    assert.equal(Number(group[3]), fit.scale);
    assert.ok(Math.abs(Number(group[1]) - (COLORING_FRAME.cx - fit.x * fit.scale)) < 0.01 && Math.abs(Number(group[2]) - (COLORING_FRAME.cy - fit.y * fit.scale)) < 0.01);
    assert.doesNotMatch(group[4], /data-part="4"/, `${animal.id}: 背景（最後の回）は、入れ物の外に置く`);
    assert.equal((markup.match(/data-part="4"/g) || []).length, 3, `${animal.id}: 背景は、丸い枠ときらきら2つ`);
  }
  // きらきらは、枠の線に触れない。
  for (const [, d] of coloringMarkup(POP_ANIMALS[0]).matchAll(/<path class="cl-part" data-part="4" d="([^"]+)"/g)) {
    const numbers = d.match(/-?\d+(?:\.\d+)?/g).map(Number);
    for (let i = 0; i < numbers.length; i += 2) {
      const distance = Math.hypot(numbers[i] - COLORING_FRAME.cx, numbers[i + 1] - COLORING_FRAME.cy);
      assert.ok(distance >= COLORING_FRAME.r + LINE * 2 + 2, `きらきらが枠の線に触れる（中心から ${distance.toFixed(1)}）`);
    }
  }
});

test("the otter keeps the parts that the stage animates, and never looks bald", () => {
  const svg = otterSvg();
  const fur = TONE.brown;
  assert.match(svg, /^<svg class="party-otter-svg" viewBox="0 0 200 240"/);
  for (const name of ["o-jump", "o-all", "o-arm o-arm-l", "o-arm o-arm-r", "o-eyes", "o-happy", "o-mouth", "o-open", "o-tuft", "o-pad o-up", "acc acc-bow", "acc acc-hat", "acc acc-crown"]) {
    assert.ok(svg.includes(`class="${name}"`), `${name} がある`);
  }
  // 腕は2つずつ: 体の後ろに敷いた白いふち（o-rim の中）と、腕そのもの。同じ class で一緒に回る
  // （games/partyStage.js の turnOtterArms が、同じ class の全部を回す）。
  const rimGroup = svg.slice(svg.indexOf('<g class="o-rim">'), svg.indexOf(`fill="${/url\(#[^)]*-o-tail\)/.exec(svg)[0]}"`));
  for (const side of ["o-arm-l", "o-arm-r"]) {
    assert.equal((svg.match(new RegExp(`class="o-arm ${side}"`, "g")) || []).length, 2, `${side} は、ふちと腕の2つ`);
    assert.ok(rimGroup.includes(`class="o-arm ${side}"`), `${side} のふちは、体より後ろ（o-rim の中）`);
  }
  assert.match(read("../src/lib/games/partyStage.js"), /querySelectorAll\("\.o-arm-l"\)/, "腕は、同じ class の全部を回す");
  // <defs> は絵のいちばん外に1つ。CSS が display:none にする部品（服・笑った目）の中に置くと、塗りが消える。
  assert.equal((svg.match(/<defs>/g) || []).length, 1);
  assert.ok(svg.indexOf("<defs>") < svg.indexOf("<g"), "<defs> は、どの <g> よりも前");
  // 腕は肩を軸に回る。軸は絵の座標で、CSS に同じ数字がある。
  assert.match(cssRule(".party-otter-svg .o-arm"), /transform-box: view-box;/);
  assert.match(cssRule(".party-otter-svg .o-arm-l"), new RegExp(`transform-origin: ${OTTER_SHOULDERS.left.x}px ${OTTER_SHOULDERS.left.y}px;`));
  assert.match(cssRule(".party-otter-svg .o-arm-r"), new RegExp(`transform-origin: ${OTTER_SHOULDERS.right.x}px ${OTTER_SHOULDERS.right.y}px;`));
  assert.equal(OTTER_SHOULDERS.left.x + OTTER_SHOULDERS.right.x, 200, "肩は左右対称");
  // 休みは胸の前で手をそろえた形なので、たたくときは外へ開き（正）、上げるときは頭の後ろを通す（負で半回転近く）。
  assert.ok(OTTER_CLAP_DEG > 10 && OTTER_CLAP_DEG < 60);
  assert.ok(OTTER_ARMS_UP_DEG < -150 && OTTER_ARMS_UP_DEG > -200);
  // 腕は、頭より先に描く（上げた腕が、頭の後ろを通る）。
  assert.ok(svg.indexOf('class="o-arm o-arm-r"') < svg.indexOf(`fill="${/url\(#[^)]*-o-head\)/.exec(svg)[0]}"`), "腕は頭より先");
  // 腕を上げているあいだだけ見える部品（ふち・肉球）は、ふだんは CSS で消してある。
  assert.match(cssRule(".party-otter-svg .o-up"), /opacity: 0;/);
  // ぼうし・かんむりの下では、頭の毛束を隠す。
  assert.match(themeCss, /\.has-hat \.party-otter-svg \.o-tuft,\n\.has-crown \.party-otter-svg \.o-tuft \{\n {2}display: none;/);

  // 禿げて見えない（2026-11-28 に「禿に見える」と言われた）。
  //   - 頭の毛は、ベースの茶から暗い茶へ変わるだけ。明るい茶・生成り・白を入れない。
  const headGradient = /<linearGradient id="[^"]*-o-head"[^>]*>([\s\S]*?)<\/linearGradient>/.exec(svg)[1];
  const headColours = [...headGradient.matchAll(/stop-color="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(headColours.length >= 2);
  for (const colour of headColours) assert.ok([fur.base, fur.shade, fur.deep].includes(colour), `頭の毛に明るい色（${colour}）を入れない`);
  assert.doesNotMatch(svg, new RegExp(`${fur.light}`), "毛に光の面（明るい茶）を足さない");
  //   - 生成りは口のまわりだけ。上の縁は目の高さまで（目は、茶色の毛と生成りの境にのる）。
  const muzzle = new RegExp(`<path d="([^"]+)" fill="url\\(#[^)]*-o-muzzle\\)"/>`).exec(svg)[1];
  const muzzleTop = Math.min(...[...muzzle.matchAll(/-?\d+(?:\.\d+)? (-?\d+(?:\.\d+)?)/g)].map((match) => Number(match[1])));
  const eyeY = Number(/<g class="o-eyes"><circle cx="[^"]+" cy="([^"]+)"/.exec(svg)[1]);
  assert.ok(muzzleTop >= eyeY - 8, `生成りの面が目の上まで広がっている（上の縁 ${muzzleTop}・目 ${eyeY}）`);
  assert.equal((svg.match(new RegExp(fur.tint, "g")) || []).length, 1, "淡い生成り（茶の tint）は、口のまわりのグラデーションだけ");
  //   - 毛束は、頭より暗い茶。
  const tuft = /<g class="o-tuft"><path d="[^"]+" fill="([^"]+)"\/>/.exec(svg)[1];
  assert.equal(tuft, fur.shade);

  // 白いふちは絵の中（フィルターは使わない）。線の太さは画面の上で決まる。
  assert.match(svg, /<g class="o-rim">/);
  assert.ok((svg.match(/vector-effect="non-scaling-stroke"/g) || []).length >= 8, "ふちの線は、ラッコの大きさが変わっても同じ太さ");
  // 足もとの影は、跳ねても地面に残る（o-jump の外）。
  assert.ok(svg.indexOf('class="o-ground"') < svg.indexOf('class="o-jump"'), "影は o-jump の外に置く");

  // さかなつりの舟のラッコは、同じ顔（頭・体・口のまわり・目・鼻の形と、毛のグラデーション）を使う。
  assert.ok(BOAT_OTTER_SHARED.length >= 10, "舟のラッコが、同じ部品を引いている");
  const boat = fishingBoatSvg();
  for (const part of BOAT_OTTER_SHARED) {
    assert.ok(svg.includes(part), `舟のラッコの部品が、おおさわぎのラッコと違う: ${part.slice(0, 50)}…`);
    assert.ok(boat.includes(part), `舟の絵が、その部品を使っていない: ${part.slice(0, 50)}…`);
  }
});

test("the baseball figures keep the pivots that the CSS turns them around", () => {
  const { pitcherArm, bat } = BASEBALL_PIVOTS;
  // .bb-pitcher-arm は肩、.bb-bat は手元を軸に回る（theme-hakkiri.css）。絵と CSS で同じ数字。
  assert.match(cssRule(".bb-pitcher-arm"), new RegExp(`transform-origin: ${pitcherArm.x}px ${pitcherArm.y}px;`));
  assert.match(cssRule(".bb-bat"), new RegExp(`transform-origin: ${bat.x}px ${bat.y}px;`));
  assert.match(BASEBALL_ART.pitcher, /^<g class="bb-pitcher">/);
  // 投げる腕の袖は、肩を中心にした丸みで始まる（腕を回しても、付け根がずれない）。
  const arm = /<g class="bb-pitcher-arm">([\s\S]*?)<\/g>/.exec(BASEBALL_ART.pitcher)[1];
  const cap = /A([\d.]+) [\d.]+ 0 0 0 ([\d.]+) ([\d.]+) Z/.exec(arm);
  assert.ok(cap, "袖の付け根の丸みがある");
  assert.ok(Math.abs(Math.hypot(Number(cap[2]) - pitcherArm.x, Number(cap[3]) - pitcherArm.y) - Number(cap[1])) < 0.05, "袖の丸みの中心が、肩の軸にある");
  assert.match(BASEBALL_ART.batter, /^<g class="bb-batter">/);
  // バットは2本: 振るバット（.bb-bat。押したあいだだけ見える）と、構えのバット（.bb-bat-ready）。同じ絵。
  assert.match(BASEBALL_ART.bat, /^<g class="bb-bat">/);
  assert.match(BASEBALL_ART.batReady, new RegExp(`^<g class="bb-bat-ready"><g transform="rotate\\(-?\\d+ ${bat.x} ${bat.y}\\)">`));
  const batParts = BASEBALL_ART.bat.replace(/^<g class="bb-bat">/, "").replace(/<\/g>$/, "");
  assert.ok(BASEBALL_ART.batReady.includes(batParts), "構えのバットは、振るバットと同じ絵");
  const batXs = [...batParts.matchAll(/[ML] ?(\d+(?:\.\d+)?) (\d+(?:\.\d+)?)/g)].map((match) => Number(match[1]));
  assert.ok(Math.min(...batXs) <= bat.x && Math.max(...batXs) >= 345, "バットは手元から右へ伸びる");
  // 振るバットは、待っているあいだ隠れている。場所は残す（display:none にしない）: おおさわぎの置き場と
  // 素振りの輪が、この場所を見る。振っているあいだは、すぐ後ろの構えのバットを隠す。
  assert.match(cssRule(".bb-bat"), /visibility: hidden;/);
  assert.doesNotMatch(cssRule(".bb-bat"), /display:/);
  assert.match(cssRule(".bb-bat.is-swinging"), /visibility: visible;/);
  assert.match(cssRule(".bb-bat.is-swinging + .bb-bat-ready"), /visibility: hidden;/);
  const figures = baseballFiguresSvg();
  assert.match(figures, /<\/g><g class="bb-bat-ready">/);
  const order = ["bb-pitcher", "bb-batter", "bb-bat", "bb-bat-ready", "bb-ball"].map((name) => figures.indexOf(`<g class="${name}">`));
  assert.ok(order.every((at) => at > 0), "ピッチャー・バッター・バット2本・ボールがそろっている");
  assert.deepEqual([...order].sort((a, b) => a - b), order, "下から: ピッチャー → バッター → 振るバット → 構えのバット → ボール");
  const afterBat = figures.slice(order[2]);
  assert.equal(afterBat.indexOf('<g class="bb-bat-ready">'), afterBat.indexOf("</g><g class=\"bb-bat-ready\">") + 4, "構えのバットは、振るバットのすぐ後ろ");
  // ボールは原点が中心（games/baseball.js の placeBall が translate と scale を書く）。
  assert.match(BASEBALL_ART.ball, /^<g class="bb-ball">/);
  assert.doesNotMatch(BASEBALL_ART.ball, /<circle c[xy]=/, "ボールの丸は原点に置く");
  // ボールとバットは、輪郭線をやめる前と同じ見かけの大きさを保つ（2026-10-21「ボールやバットが小さい」）。
  // 前のボールは直径 26 に黒い輪郭 3。いまは、同じ色相の濃い縁を含めて直径 29。
  const ballRadii = [...BASEBALL_ART.ball.matchAll(/<circle r="([\d.]+)"/g)].map((match) => Number(match[1]));
  assert.ok(Math.max(...ballRadii) >= 14.5, `ボールの見かけの半径が小さい（${Math.max(...ballRadii)}）`);
  const stretch = /<g transform="matrix\(1 0 0 ([\d.]+) 0 /.exec(BASEBALL_ART.bat);
  assert.ok(stretch && Number(stretch[1]) * 13.8 >= 16, "バットの太さが、前の絵（14 に輪郭 3）より細い");
  // 盤は、viewBox と地の色を保つ（地は芝の色。CSS の地の色と同じなので、盤の外とつながって見える）。
  assert.match(BALL_FIELD_ART.viewBox, /^0 0 600 600$/);
  assert.ok(BALL_FIELD_ART.body.includes(TONE.turf.base), "盤の地は、芝の色");
});

test("pictures that carry a meaning keep it: letters, answer pictures, balloons", () => {
  // 「文字を えらぶ」の札: あ・い を1つずつ持ち、表記が日本語でないときは A・B に替わる（sceneArtFor）。
  const letters = SCENE_ART.learnLetters.body;
  assert.equal((letters.match(/>あ<\/text>/g) || []).length, 1);
  assert.equal((letters.match(/>い<\/text>/g) || []).length, 1);
  const english = sceneArtFor("learnLetters", "en").body;
  assert.match(english, />A<\/text>/);
  assert.match(english, />B<\/text>/);
  assert.doesNotMatch(english, />[あい]<\/text>/);
  // 「どれかな？」の絵は、選択肢の名前で引く。名前の無い絵・絵の無い選択肢を作らない。
  const labels = [...new Set(matchingTasks.flatMap((task) => task.options.map((option) => option.label)))];
  assert.deepEqual(Object.keys(LEARN_PICTURES).sort(), [...labels].sort(), "絵の名前と、選択肢の名前が同じ");
  // ふうせんの色は CSS（--balloon）が塗る。色のつく面は fill を持たず、光と影は白と紺の重ねで描く。
  const faces = BALLOON_ART.body.match(/<[^>]*class="balloon-body"[^>]*>/g) || [];
  assert.ok(faces.length >= 2, "色のつく面がある");
  for (const face of faces) assert.doesNotMatch(face, /\bfill=/, "色のつく面に fill を書かない（CSS の色が効かなくなる）");
  // パレードの ふうせんは、同じ絵を、色を直接塗って使う（CSS の色に頼らない）。
  assert.doesNotMatch(paradeBalloonSvg(TONE.red.base), /class="balloon-body"/);
  // けっかの星は、記録に残っている色（BALLOON_COLORS）をそのまま受け取る。
  for (const colour of BALLOON_COLORS) assert.ok(burstSvg(colour).includes(colour), `はじけた星が、渡した色（${colour}）で塗られる`);
});

test("the kusudama is one sphere lit from the upper left, drawn as two different halves", () => {
  const left = sameIds(kusudamaHalfSvg("left"));
  const right = sameIds(kusudamaHalfSvg("right"));
  assert.notEqual(left, right, "右の半分は、左を裏返したものではない（裏返すと、光が右上から当たって見える）");
  for (const [side, half] of [["左", left], ["右", right]]) {
    assert.equal((half.match(/class="kusu-inside"/g) || []).length, 1, `${side}の半分に、内側（開くと見える面）がある`);
  }
  const partyCss = read("../src/party-themes.css");
  for (const [, selector, body] of partyCss.matchAll(/(?:^|\n)([^{}\n]*kusu-half[^{}]*)\{([^}]*)\}/g)) {
    assert.doesNotMatch(body, /scaleX\(-1\)/, `party-themes.css: ${selector.trim()} が、半分を裏返している`);
  }
  // 内側は、閉じているあいだ幅 0 にたたんであり、開くときに一緒にひらく（games/partyStage.js）。
  assert.match(partyCss, /\.kusu-inside \{[^}]*scale: 0 1;/);
  assert.match(read("../src/lib/games/partyStage.js"), /\.kusu-inside/);
});

test("the reel symbols and the notes stay light and identical on every call", () => {
  // リールの絵がらは、流れるリールの全部のコマにある。1つずつが <defs> を持つと重いので、面の重ねだけで描く。
  for (const id of SLOT_SYMBOLS) {
    for (const [name, svg] of [["slotSymbolSvg", slotSymbolSvg(id)], ["slotPracticeSymbolHtml", slotPracticeSymbolHtml(id)]]) {
      assert.doesNotMatch(svg, /<defs|url\(#|\bid=|clip-path/, `${name}(${id}): グラデーションや切り抜きを持たない`);
    }
    assert.equal(slotSymbolSvg(id), slotSymbolSvg(id), `${id}: 呼ぶたびに同じ文字列`);
  }
  assert.equal(slotSymbolSvg("unknown"), slotSymbolSvg("circle"), "知らない名前は まる");
  // tests/web-smoke.mjs が、ビルドの中のこの形（return`<div class="slot-world"）を目印に差し替えて確かめている。
  assert.match(read("../src/lib/art/slotWorldArt.js"), /return `<div class="slot-world"/);
  assert.match(read("../src/lib/art/seaArt.js"), /<span class="sea-spot"/);
  // アームは、開いた絵と閉じた絵の2枚。
  assert.equal((clawHtml().match(/<svg\b/g) || []).length, 2);
  // 音の玉: 合図は音。高い音と低い音の玉は、同じ作り（同じ部品・同じ強さの光と影）で描く。
  const go = gonogoNoteSvg("go");
  const nogo = gonogoNoteSvg("nogo");
  for (const [name, svg] of [["高い音", go], ["低い音", nogo], ["札", gonogoIconSvg()]]) {
    assert.doesNotMatch(svg, /<defs|url\(#|\bid=/, `${name}: id を持たない（玉は1拍ごとに作られる）`);
  }
  assert.equal(gonogoNoteSvg("go"), go, "呼ぶたびに同じ文字列");
  assert.equal(gonogoNoteSvg("unknown"), go, "知らない名前は 高い音の玉");
  const depth = (svg, part) => {
    const tags = svg.match(new RegExp(`<[^>]*class="[^"]*\\b${part}\\b[^"]*"[^>]*>`, "g")) || [];
    assert.equal(tags.length, 1, `${part} は1つ`);
    return ["opacity", "fill-opacity", "stroke-opacity", "stroke-width"].map((name) => (new RegExp(`\\b${name}="([^"]+)"`).exec(tags[0]) || [])[1] || "");
  };
  for (const part of ["rn-lit", "rn-rim", "rn-drop"]) {
    assert.deepEqual(depth(go, part), depth(nogo, part), `${part}: 2つの玉で、濃さと太さが同じ`);
  }
  // 幕と木は、左右それぞれの絵（CSS で裏返さない。裏返すと、光が右上から当たって見える）。
  assert.doesNotMatch(read("../src/world-gonogo.css"), /scaleX\(-1\)/);
});

test("the music room keeps the ring that marks the instrument to play", () => {
  const musicCss = read("../src/music-room.css");
  // 札の枠はやわらかい色にしたが、いま鳴らせる楽器の枠（走査の枠と同じ黄色と太さ）は前のまま。
  const cursor = cssRule(".music-instrument.is-cursor", musicCss, "music-room.css");
  assert.match(cursor, /border-color: #1a1a1a;/);
  assert.match(cursor, /0 0 0 3px #1a1a1a,\s*0 0 0 12px #ffc83d;/);
  assert.doesNotMatch(cssRule(".music-instrument", musicCss, "music-room.css"), /border: 4px solid #1a1a1a;/, "札の枠は、黒い太線ではない");
  // 背景の絵は、入れ物（.music-room-backdrop）と別の class（同じ class だと、入れ物の決まりが二重に掛かる）。
  assert.match(musicRoomBackdropSvg(), /^<svg class="music-room-backdrop-art"/);
  for (const id of MUSIC_INSTRUMENTS) assert.match(musicInstrumentSvg(id), /^<svg\b/, `${id}: <svg> を返す`);
});

console.log(`\n${passed + failed} tests run, ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
console.log("art style tests passed");
