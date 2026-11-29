// =====================================================================
// games/coloring.js — はじめの遊び「ぬりえ」
//
// 白黒の線の絵に、押すたびに色が1か所ずつついていく。5回で絵ができあがる。
// 失敗は無い——いつ押しても、押せば必ず次の場所に色がつく。時間制限も無い。
//
// 打ち合わせで出た例（docs/design-renewal-2026-09-25.md §1.4）:
// 「塗り絵……やったことによって絵が現れてくる。達成感が得られるものが受ける」。
// 最後のひと押しで背景の丸に色がつき、絵がいちばん大きく変わるようにしてある
// （できあがった、が分かる瞬間を最後に置く）。
//
// 絵は「おすと でてくる」の動物を使い回す（art/popAnimalsArt.js）。回ごとに
// 次の動物へ替わる。動物は、背景の丸い枠の中に収まるように置く（COLORING_FIT）。
// 共通の約束は beginnerKit.js。測定の課題ではない。
// =====================================================================

import { POP_ANIMALS } from "../art/hakkiriArt.js";
import { sparklePath, uniqueIds } from "../art/artKit.js";
import { TONE } from "../art/palette.js";
import { BEGINNER_TARGET_PRESSES, createBeginnerFlow, playPrefsFor } from "./beginnerKit.js";

const GAME_ID = "coloring";

// 読み上げは押した音が終わってから。
export const COLORING_TTS_DELAY_MS = 260;
// できあがった絵を見せてから結果へ。
export const COLORING_FINISH_DELAY_MS = 1700;

// 回ごとに次の動物へ（同じ絵ばかりにならないように）。
let nextPicture = 0;

/**
 * 動物ごとの「ぬる場所」（絵の部品の番号。art/popAnimalsArt.js の body の並び順）。
 *
 * 部品の並び順で機械的に分けると、イルカの4回目が「口の線」だけになり、黒い線が
 * 紺の線に変わるだけで押しても何も起きないように見えた（2026-09-27）。どの回も
 * はっきり色が変わるよう、手で組んである: 大きい体 → ひれ・足 → おなか・模様 →
 * 顔（目が入って「生きる」のを最後に）。最後の5回目は背景（coloringMarkup）。
 *
 * どの絵も、ベースの面（単色）の上に、光と影の面（data-soft。グラデーション）を
 * 重ねてある。光と影の面は、そのベースの面と同じ回に入れる。どの回も、最初の部品をベースの面に
 * する（色のしぶきが、その fill を色として読む）。
 * カメ: こうら → ひれ・しっぽ・頭 → こうらの板（模様）とほっぺ → 顔。
 * タコ: 頭 → 腕 → 頭のもよう・吸盤・ほっぺ → 顔。
 * カニ: こうら → 脚・はさみ・目の柄 → こうらのもよう・おなか側・ほっぺ → 顔。
 * クジラ: 体 → 尾びれ・胸びれ → 潮ふき・おなか・うね・ほっぺ → 顔。
 */
export const COLORING_GROUPS = {
  dolphin: [[5, 6, 9, 10], [0, 1, 2, 3, 4, 11, 12, 13], [7, 8, 14], [15, 16, 17, 18]],
  turtle: [[14, 15, 16, 17, 18], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], [19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31], [32, 33, 34, 35]],
  octopus: [[12, 13, 14], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], [15, 16, 17, 18], [19, 20, 21, 22, 23, 24, 25]],
  crab: [[23, 24, 25], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22], [26, 27, 28, 29, 30], [31, 32, 33, 34, 35, 36, 37]],
  whale: [[4, 5, 6], [2, 3, 11, 12], [0, 1, 7, 8, 9, 10, 13], [14, 15, 16, 17]],
};

/** 背景の丸い枠（絵の座標。viewBox 300x240 の中）。最後の1回で色がつく。 */
export const COLORING_FRAME = Object.freeze({ cx: 150, cy: 122, r: 112 });

/**
 * 動物を、丸い枠の中に収める置き方（ぬりえだけ。絵そのものは変えない）。
 *
 * 絵の (x, y) を枠の中心へ運び、scale 倍にする。動物の絵は 300x240 いっぱいに描いてあり
 * （「おすと でてくる」で大きく見せるため）、そのまま置くと、鼻先や尾が丸い枠から出る。
 * 決め方: いちばん遠い所（線画の線の外の縁まで）が、枠の線から 8 ほど内側に来る大きさにする。
 * その動物をちょうど囲む、いちばん小さい丸を、枠の中心に合わせると、いちばん大きく置ける。
 * イルカのように細長くて反った形は、そう置くと体が片側へ寄る（尾の先と鼻先が枠の両端に届き、
 * 体はその上に弓なりに乗る）。そういう絵は、少しだけ小さくして（0.96 倍）、体の重心を枠の中心へ
 * 寄せてある（イルカ・カニ・クジラ）。
 * 丸くまとまった形（タコ）は、枠いっぱいまで大きくできるが、そうすると細長い動物より ずっと大きく
 * 見える。塗ってある面の広さがカメを超えない大きさにして、重心を枠の中心に置いてある。
 * 絵を描き直したら、測り直す。
 */
export const COLORING_FIT = Object.freeze({
  dolphin: Object.freeze({ x: 130.4, y: 125.6, scale: 0.67 }),
  turtle: Object.freeze({ x: 156.6, y: 120.7, scale: 0.735 }),
  octopus: Object.freeze({ x: 147.8, y: 122, scale: 0.655 }),
  crab: Object.freeze({ x: 154.5, y: 125.7, scale: 0.635 }),
  whale: Object.freeze({ x: 149.7, y: 129.6, scale: 0.675 }),
});

const round2 = (value) => Number(value.toFixed(2));

/**
 * 絵を、押す回数ぶんの「ぬる場所」に分ける。
 *
 * 動物の部品（体・ひれ・目……）を前から順に 0〜(回数-2) へ振り分け、
 * 最後の1回には背景の丸ときらきらを取っておく。線だけの部品（口など）は
 * 塗りの無い線として扱う（白で塗りつぶすと形が変わる）。
 *
 * @param {{viewBox: string, body: string}} art 動物の絵（viewBox 300x240）
 * @param {number} [parts] 押す回数
 * @returns {string} SVG の中身（class="cl-part" と data-part を付けたもの）。絵がグラデーションの
 *   <defs> を持つときは、先頭にそのまま付く（id は「@@」のまま。画面へ出すときに uniqueIds を通す）。
 *   動物の部品は、丸い枠に収める入れ物（<g class="cl-fit">）に入る。背景の丸ときらきらは、その外
 */
// 背景の丸は、淡い空色をさらに薄く置く。イルカのおなかが同じ淡い空色なので、同じ濃さにすると、
// おなかが背景に溶けて見える。
const BACKDROP_COLOR = TONE.sky.tint;
const BACKDROP_OPACITY = 0.66;
const SPARKLE_COLOR = TONE.gold.base;

export function coloringMarkup(art, parts = BEGINNER_TARGET_PRESSES) {
  // 光と影の面が使うグラデーション。ぬる部品ではないので、数えずにそのまま持ち込む。
  const defs = (art.body.match(/<defs>[\s\S]*?<\/defs>/) || [""])[0];
  const tags = art.body.replace(defs, "").match(/<(path|circle|ellipse|rect)\b[^>]*>(?:<\/\1>)?/g) || [];
  const lastPart = parts - 1;
  // 手で組んだ場所があればそれを使う。無い絵（あとから足した絵）は並び順で分ける。
  const groups = art.id && parts === BEGINNER_TARGET_PRESSES ? COLORING_GROUPS[art.id] : null;
  const groupOf = (index) => {
    if (groups) {
      const found = groups.findIndex((members) => members.includes(index));
      if (found >= 0) return found;
    }
    return Math.min(lastPart - 1, Math.floor((index * lastPart) / tags.length));
  };
  const tag = (markup, part) => {
    const line = /fill="none"/.test(markup);
    // 光・影・ほっぺの面（絵の中で data-soft を付けた部品）は、線画のあいだは出さない。
    // 白地に線で描くと、形の中に余計な線が増える。色がつく回に、ふわっと出る（CSS の .cl-soft）。
    const soft = /data-soft/.test(markup);
    return markup.replace(/^<(\w+)/, `<$1 class="cl-part${line ? " cl-line" : ""}${soft ? " cl-soft" : ""}" data-part="${part}"`);
  };
  // 背景: 丸い枠と、きらきら2つ（枠の線に触れない所に置く）。きらきらは金色（橙に寄せた金。
  // 走査の枠の黄色は使わない）。
  const { cx, cy, r } = COLORING_FRAME;
  const backdrop = [
    `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${BACKDROP_COLOR}" fill-opacity="${BACKDROP_OPACITY}"></circle>`,
    `<path d="${sparklePath(33, 52, 19, 0.2)}" fill="${SPARKLE_COLOR}"></path>`,
    `<path d="${sparklePath(264, 38, 14, 0.2)}" fill="${SPARKLE_COLOR}"></path>`,
  ].map((markup) => tag(markup, lastPart));
  const body = tags.map((markup, index) => tag(markup, groupOf(index)));
  const fit = art.id ? COLORING_FIT[art.id] : null;
  const placed = fit
    ? [`<g class="cl-fit" transform="translate(${round2(cx - fit.x * fit.scale)} ${round2(cy - fit.y * fit.scale)}) scale(${fit.scale})">`, ...body, "</g>"]
    : body;
  return [defs, ...backdrop.slice(0, 1), ...placed, ...backdrop.slice(1)].join("");
}

/**
 * 絵のまわり（画面の余白）に散らした星。押すたびに、決まった数ずつ色がつく。
 * 2026-10-21 の打ち合わせで、施設の試用から「イルカが細かく塗られていくのが伝わりにくい。
 * 周りの星も黄色になるなど、画面全体に色が入っていくと分かりやすい」と言われた。
 * 位置は画面に対する % （左, 上）。縦長の画面では、絵のカードの裏に回る星もある。
 * 上の帯（のこり・設定・おわる）の高さには置かない。10個で、押すたびに2つずつ色がつく。
 */
const SKY_STARS = [
  [5, 20], [13, 42], [4, 64], [12, 84], [95, 22], [87, 40],
  [96, 62], [88, 84], [30, 93], [70, 93],
];
// 星の色（絵と同じパレット。走査の枠の黄色は使わない）。
const SKY_COLORS = [TONE.gold.base, TONE.pink.base, TONE.sky.base, TONE.green.base, TONE.red.base, TONE.magenta.base];
const STAR_PATH = "M50 6 L62 37 L95 38 L69 59 L78 92 L50 73 L22 92 L31 59 L5 38 L38 37 Z";

function skyMarkup() {
  return SKY_STARS.map(([left, top], index) => {
    const color = SKY_COLORS[index % SKY_COLORS.length];
    return `<svg class="cl-sky-star" style="left:${left}%;top:${top}%;--star-color:${color}" viewBox="0 0 100 100" aria-hidden="true" focusable="false"><path d="${STAR_PATH}"></path></svg>`;
  }).join("");
}

/** 何回押したら、いくつの星に色がつくか（5回目で全部）。 */
function skyStarsColored(colored) {
  return Math.round((SKY_STARS.length * Math.min(colored, BEGINNER_TARGET_PRESSES)) / BEGINNER_TARGET_PRESSES);
}

export function createColoringGame(ctx) {
  const { settings, t, tHtml, fx } = ctx;

  let stageEl = null;
  let picture = POP_ANIMALS[0];

  // 押す → 音 → 進み → 5回目 → フィナーレ → けっか（beginnerKit.js の共通の流れ）。
  const flow = createBeginnerFlow(ctx, {
    gameId: GAME_ID,
    ttsDelayMs: COLORING_TTS_DELAY_MS,
    finishDelayMs: COLORING_FINISH_DELAY_MS,
    logLabel: "ぬりえ",
    onPress(pressIndex) {
      update();
      // ② 起きたこと: 色がついた場所から、その色のしぶき。
      const parts = [...(stageEl?.querySelectorAll(`.cl-part[data-part="${pressIndex}"]`) || [])];
      const painted = parts.find((part) => !part.classList.contains("cl-line"));
      fx?.paintSplash(stageEl?.querySelector(".coloring-card"), {
        k: pressIndex,
        color: painted?.getAttribute("fill") || TONE.gold.base,
        parts,
      });
      fx?.motion.stamp(stageEl?.querySelector(".coloring-word"), { delayMs: 90 });
      return { creature: picture.id, source: painted || stageEl?.querySelector(".coloring-card") };
    },
    progressSpeech: (remaining) => t("coloring.voice.progress", { n: remaining }),
    finishSpeech: () => t("coloring.voice.finish", { name: t(`animal.${picture.id}`) }),
    finishSummary: () => ({ presses: BEGINNER_TARGET_PRESSES, picture: picture.id }),
    // ⑤ フィナーレ: できあがった絵が跳ねて、絵の具のしぶきと輪（粒は src/lib/partyThemes.js の ぬりえ の型）。
    onFinale: () => fx?.finale(stageEl, { hero: stageEl?.querySelector(".coloring-card"), theme: GAME_ID }),
  });

  function wordKey() {
    const colored = flow.count();
    if (colored === 0) return "color.prompt";
    return `coloring.word.${Math.min(colored - 1, BEGINNER_TARGET_PRESSES - 1)}`;
  }

  /** 絵を置く（開いたときに1回だけ。色は update が付ける）。 */
  function build() {
    if (!stageEl) return;
    stageEl.innerHTML = `
      <span class="coloring-sky" aria-hidden="true">${skyMarkup()}</span>
      <span class="coloring-stage" aria-hidden="true">
        <span class="coloring-card">
          <svg class="coloring-art" viewBox="${picture.viewBox}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">${uniqueIds(coloringMarkup(picture))}</svg>
        </span>
        <span class="coloring-word"></span>
      </span>
    `;
    update();
  }

  function update() {
    if (!stageEl) return;
    const colored = flow.count();
    stageEl.classList.toggle("is-light", playPrefsFor(settings, GAME_ID).background === "light");
    stageEl.querySelectorAll(".cl-part").forEach((part) => {
      part.classList.toggle("is-colored", Number(part.dataset.part) < colored);
    });
    const starsColored = skyStarsColored(colored);
    stageEl.querySelectorAll(".cl-sky-star").forEach((star, index) => {
      star.classList.toggle("is-colored", index < starsColored);
    });
    stageEl.classList.toggle("is-complete", colored >= BEGINNER_TARGET_PRESSES);
    const word = stageEl.querySelector(".coloring-word");
    if (word) word.innerHTML = tHtml(wordKey());
  }

  /** スイッチ入力1回ぶん。いつ押しても次の場所に色がつく（失敗が無い）。 */
  function handleInput() {
    flow.handleInput();
  }

  return {
    mount(el) {
      stageEl = el;
      flow.reset();
      picture = POP_ANIMALS[nextPicture % POP_ANIMALS.length];
      nextPicture += 1;
      stageEl.classList.add("module-coloring");
      build();
    },
    handleInput,
    /** この遊びの設定を変えたあと。ぬった場所はそのまま。 */
    applySettings() {
      update();
    },
    destroy() {
      flow.destroy();
      if (stageEl) {
        stageEl.classList.remove("module-coloring", "is-light", "is-complete");
        stageEl.innerHTML = "";
      }
      stageEl = null;
    },
  };
}
