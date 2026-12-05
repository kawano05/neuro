// =====================================================================
// state.js — アプリ状態の初期値・読み込み・保存
//
// 変更点（旧 neuronodeApp.js からの改善）:
//   saveState が try/catch で保護され、localStorage への書き込み失敗
//   （容量不足・プライベートブラウズ等）が黙って握り潰されなくなった。
//   失敗時は console.error と onError コールバック（連続失敗の初回のみ）で通知する。
// =====================================================================

import { DEFAULT_PRACTICE_ARTS, sanitizeArtVersion, sanitizePracticeArts } from "./artVersion.js";
import {
  storageKey,
  readinessItems,
  visibleViews,
  switchModules,
  phraseCategories,
  matchingTasks,
  letterTasks,
  operationModes,
  operationItemTasks,
  operationPointTargets,
  evaluationTasks,
  researchConditionProfiles,
  environmentLabels,
} from "./content.js";
import { graspOutcome } from "./games/pointing.js";
import { judgeReaction } from "./games/reaction.js";
import { DIFFICULTY_MODES } from "./difficultyMode.js";
import { READINESS_STATES } from "./readinessCheck.js";
import { SELECTABLE_TEXT_MODES, TEXT_MODES } from "./i18n.js";
import { sanitizeSlotSession } from "./games/slotState.js";
import { TIMING_LEVELS_VERSION, migrateTimingLevels } from "./timingLevels.js";
import { DEFAULT_PARTY, sanitizeParty } from "./party.js";
import { sanitizePlayRecords } from "./playRecords.js";

/**
 * はじめの遊び（失敗の無い遊び）の、遊びごとの見え方と音（settings.playPrefs）。
 *
 *   background … "sea"（海。押すと 出てくる だけ）| "dark"（真っ暗な画面から出てくる）| "light"
 *   sound      … "instrument"（楽器の音）| "pop"（明るい効果音）| "boing"（ボヨーン）
 *                | "creature"（生きものの声。生きものが出る遊びだけ）
 *                | "boom"（びっくりする音。強いので既定にはしない）| "none"
 *   cheer      … できたときのおいわい。"both"（拍手と笑い声）| "applause" | "laugh"
 *                | "none"。"none" 以外なら「やったー」の声も出す（読み上げが入っているとき）
 *
 * 音は遊びごとに選べるようにする。打ち合わせで「強すぎる音ばかりだと発作を
 * 起こす人もいる。楽器の音からびっくりする音まで、ゲームによって選べると
 * いい」「動物の鳴き声とか」「笑い声があるとすごくいい」と言われた
 * （docs/design-renewal-2026-09-25.md §1.7）。
 * これらの遊びは測定の課題ではない（taskType なし）ので、記録の条件には入れない。
 */
/**
 * 枠（走査）が動いたときの音（settings.scanFeedback）。画面を見続けるのが難しい
 * 利用者のため。打ち合わせで「画面を見なくても、音なら届く」と言われた
 * （docs/design-renewal-2026-09-25.md §1.7）。
 *   none  … 鳴らさない（2026-10-21 までの既定）
 *   tick  … 小さな音
 *   speak … その項目の名前を読む（既定。読み上げを切っているときは小さな音）
 */
export const SCAN_FEEDBACKS = new Set(["none", "tick", "speak"]);

/**
 * 読み上げの声（settings.speechVoice）。
 *   app    … アプリに入れた声（既定。日本語は VOICEVOX:四国めたん、英語は Kokoro。
 *              src/lib/voicePack.js）。入っていない文だけ端末の声で読む
 *   device … いつも端末の読み上げの声（iPad の「読み上げコンテンツ」の声など）
 * 読み上げは課題の合図が鳴る前に止めるので（gameHost）、測定の条件には入れない。
 */
export const SPEECH_VOICES = new Set(["app", "device"]);

/**
 * 演出の強さ（settings.fxLevel。src/lib/fx/fxSafety.js の FX_LEVELS と同じ値）。
 * docs/overall-design-2026-09-28.md §4。光・揺れ・粒の上限は強さによらず同じ。
 *   none … 粒・揺れ・紙吹雪を出さない / subtle … すっきり / normal … にぎやか（既定）/ big … おおさわぎ
 * 設定の画面では「遊びの雰囲気」として見せる（おおさわぎの中身は src/lib/party.js）。
 * れんしゅうの回のタイミングの遊びでは測定の条件になりうるので、実際に効いていた
 * 強さを session.config.fxLevel に残す（sanitize → CSV まで）。
 */
export const FX_LEVELS = new Set(["none", "subtle", "normal", "big"]);
/** 押す合図の音色（session.config.cueTimbre。src/lib/audio.js の CUE_TIMBRES と同じ値）。 */
const CUE_TIMBRES = new Set(["sine", "bright"]);

export const PLAY_BACKGROUNDS = new Set(["sea", "dark", "light"]);
/**
 * 遊びごとに選べる背景（並びは設定の画面に出す順）。海は「押すと 出てくる」だけ
 * （出てくる動物が海の生きもの）。「黒い画面から絵が出る」形も選べるように残す——
 * 見えにくさのある子には、黒い地のほうが絵を見つけやすいことがある。
 */
export const PLAY_BACKGROUNDS_BY_GAME = {
  "color-legacy": ["sea", "dark", "light"],
  balloon: ["dark", "light"],
  coloring: ["dark", "light"],
};
export const PLAY_CHEERS = new Set(["both", "applause", "laugh", "none"]);
/** ボールを打つ遊びの、ボールの速さ（games/baseball.js の PITCH_MS）。 */
export const PLAY_SPEEDS = new Set(["verySlow", "slow", "normal", "fast"]);
/**
 * 遊びごとに選べる音（並びは設定の画面に出す順）。「生きものの声」は生きものの
 * 絵が出る遊びだけ、「カキーン」はボールを打つ遊びだけ。
 */
export const PLAY_SOUNDS_BY_GAME = {
  "color-legacy": ["instrument", "pop", "boing", "creature", "boom", "none"],
  balloon: ["instrument", "pop", "boing", "boom", "none"],
  coloring: ["instrument", "pop", "boing", "creature", "boom", "none"],
  baseball: ["bat", "instrument", "boing", "none"],
};
export const DEFAULT_PLAY_PREFS = {
  "color-legacy": { background: "sea", sound: "instrument", cheer: "both" },
  balloon: { background: "light", sound: "pop", cheer: "both" },
  coloring: { background: "light", sound: "instrument", cheer: "both" },
  baseball: { speed: "normal", sound: "bat", cheer: "both" },
  // 音あそび（音楽室。2026-11-25）。押したときの音は楽器そのものなので、選べるのは おいわいだけ。
  "music-free": { cheer: "both" },
  "music-teacher": { cheer: "both" },
};

/** 遊びごとの設定を、知っている遊び・知っている値だけに正規化する。 */
function sanitizePlayPrefs(candidate) {
  const source = candidate && typeof candidate === "object" ? candidate : {};
  return Object.fromEntries(
    Object.entries(DEFAULT_PLAY_PREFS).map(([gameId, defaults]) => {
      const entry = source[gameId] && typeof source[gameId] === "object" ? source[gameId] : {};
      // 2巡目の保存は あり／なし（true / false）だった。ありは今の既定へ読み替える。
      const cheer =
        entry.cheer === true ? defaults.cheer : entry.cheer === false ? "none" : entry.cheer;
      const validators = {
        background: (value) => enumOr(value, new Set(PLAY_BACKGROUNDS_BY_GAME[gameId] || []), defaults.background),
        sound: (value) => enumOr(value, new Set(PLAY_SOUNDS_BY_GAME[gameId]), defaults.sound),
        cheer: () => enumOr(cheer, PLAY_CHEERS, defaults.cheer),
        speed: (value) => enumOr(value, PLAY_SPEEDS, defaults.speed),
      };
      // 既定に無い項目は持ち込まない（遊びごとに持つ項目が違う）。
      return [
        gameId,
        Object.fromEntries(Object.keys(defaults).map((key) => [key, validators[key](entry[key])])),
      ];
    })
  );
}

/**
 * 旧保存キー（P0-0 移行元、detailed-design.md §9.5）。
 * v2 … src/lib 分割版（リファクタリングノート2026-06-10時点）。
 * v1 … App.svelte モノリス版（P0-0 で起動経路を一本化する前の実装）。
 * いずれも削除せず、v4 が空のときの移行元としてのみ参照する。
 */
const legacyStorageKeyV3 = "neuronode-prototype-state-v3";
const legacyStorageKeyV2 = "neuronode-prototype-state-v2";
const legacyStorageKeyV1 = "neuro-trainer-state-v1";

/** 状態の初期値。localStorage が空・壊れている場合のフォールバック。 */
export const defaultState = {
  // P1-2（detailed-design.md §2.1）: 利用者向けフローの入口は常に "start"。
  // loadState() 呼び出し側（neuronodeApp.js）が読み込み後に必ず "start" へ
  // 上書きするため実質的にはこの初期値は上書きされるが、defaultState 自体も
  // 現行フローと矛盾しない値にしておく。
  currentView: "start",
  activeSwitchModule: "color",
  switchStep: 0,
  hitCount: 0,
  hitTimes: [],
  matchingIndex: 0,
  letterIndex: 0,
  currentPhrase: "",
  currentCategory: "あいさつ",
  operation: {
    mode: "item",
    itemIndex: 0,
    pointIndex: 0,
    pointPhase: "x",
    pointStartedAt: null,
    selectedX: null,
    selectedY: null,
    dragPhase: "start",
    trials: 0,
    successes: 0,
    distances: [],
  },
  settings: {
    scanInterval: 1600,
    autoScan: true,
    // iPadのSwitch Controlへシェル走査を委譲する明示モード。
    // 自動検知はネイティブブリッジが必要なので行わず、支援者が切り替える。
    switchControlMode: false,
    speechEnabled: true,
    // speechSynthesisの相対音量。通常時は従来相当の1.0を維持し、
    // Switch Controlモードでは発話自体をいったんOFFにして比較する。
    speechVolume: 1,
    // 読み上げの声（SPEECH_VOICES）。
    speechVoice: "app",
    soundEnabled: true,
    largeText: true,
    highContrast: false,
    // 視覚を必要とする課題（現在は crane）をロビーから隠す。
    hideVisualTasks: false,
    // 利用者の画面の下に「おす」ボタン（画面のスイッチ）を出すか。
    // 既定は出さない。「走査停止」「入力」の2つは、打ち合わせで名指しされた
    // 分からない言葉・余計なボタンだった（docs/design-renewal-2026-09-25.md §3.5）。
    // NeuroNode やキーボードのスイッチは、これが無くても使える。
    showScreenSwitch: false,
    // 枠が動いたときの音（SCAN_FEEDBACKS）。既定は名前を読む（2026-10-21。先方から
    // 「カーソルが項目に合った時点で、その名前やことばを読み上げてほしい」と頼まれた。
    // それまでの既定は none で、設定があることに気づかれていなかった）。
    // 保存してある値は変えない（いま使っている端末は、設定で選び直す）。
    scanFeedback: "speak",
    // 演出の強さ（FX_LEVELS）。
    fxLevel: "normal",
    // れんしゅうの回の、タイミングの遊びの絵（遊びの種類ごと。artVersion.js の ART_FAMILIES）。
    // 遊びの中の「この遊びの設定」で変える。そくていの回はいつも前の絵。どちらの絵を
    // 見せたかは session.config.artVersion に残る。
    practiceArts: { ...DEFAULT_PRACTICE_ARTS },
    // はじめの遊びの、遊びごとの見え方と音（ゲームの中の「この遊びの設定」で
    // 変える）。中身と理由は上の DEFAULT_PLAY_PREFS。
    playPrefs: JSON.parse(JSON.stringify(DEFAULT_PLAY_PREFS)),
    // 研究者モード。もとは操作訓練・効果測定・研究のタブを出し分けていたが、その3タブは
    // 2026-08-29 に消え、押しても何も変わらない操作子になっていたので、2026-10-01 に
    // 設定画面から外した。保存の形を変えないためにキーと sanitize だけ残す（どこからも読まない）。
    researcherMode: false,
    // P0-2（ゲーム系設定、detailed-design.md §9.1）。judgmentWindowMs は判定窓の
    // 設定半幅（既定600・範囲200〜1500）、baselineOffsetMs はキャリブレーション由来の
    // 窓中心補正（既定0）。rhythmBpm/countInBeats/targetBeats は null のとき
    // content.js の rhythmPresets の値を使う（games/rhythm.js が優先順位を解決する。
    // P2-3 で実装）。
    judgmentWindowMs: 600,
    baselineOffsetMs: 0,
    rhythmBpm: null,
    countInBeats: null,
    targetBeats: null,
    // 押せば必ず当たる（2026-11-04、訪問先の学校で頼まれた）。れんしゅうの回だけ効き、
    // 当たりの広さなどの数値を、どこで押しても当たる大きさにする（difficultyMode.js の
    // resolveSureHit）。既定はオフ。走らせた回は session.config.sureHit に残る。
    sureHit: false,
    // スロット型課題の練習条件。測定時は difficultyMode.js の slot-v1 固定値を使う。
    // slotCycleMs の既定は 2026-11-25 に 3200 から一段階遅くした（timingLevels.js）。
    slotCycleMs: 4800,
    slotToleranceMs: 220,
    slotL1Rounds: 8,
    slotL2Rounds: 4,

    // UFOキャッチャーの難易度。null のとき content.js の cranePresets を使う
    // （games/crane.js の resolveCraneConfig が優先順位を解決する）。
    // craneSweepMs はアームが端から端まで動く時間、craneToleranceR は床
    // （0..100 の正方形）の上での許容半径。実際に適用した許容半径は試行ごとに
    // 記録されるので、どの難度で測ったかは走査CSVから追える。
    craneSweepMs: null,
    craneToleranceR: null,
    // さかなつりの、アタリが続く長さ（ミリ秒）。null のとき content.js の
    // fishingPresets（3000）。れんしゅうの回だけ効く（difficultyMode.js）。
    fishingLimitMs: null,
    // タイミングの遊びの速さの段階の版（timingLevels.js）。これより前の保存は、前の札の値を
    // 同じ札の新しい値へ1回だけ移してから、この版を書く。
    timingLevels: TIMING_LEVELS_VERSION,
    craneTargetTrials: null,
    // UFOキャッチャーで、走査カーソルが目標を通過したとき音を鳴らすか
    // （games/crane.js の maybePassTone）。
    //
    // 既定 OFF。この音は目標の座標そのものを聴覚キューへ翻訳するので、ONだと
    // 画面を見ずに「音が鳴ったら押す」だけで成立してしまい、この課題が
    // visualRequired（視覚必須）である前提が崩れる。視覚追従が難しい利用者に
    // 配る手がかりとしては正当なので、支援者が必要な回だけONにする。
    // 実際に効いた値は session.config.audioGuidance に残り、走査CSVにも出る。
    craneAudioGuidance: false,
    // リズム系で、次の拍を予告するゲーム表示を出すか
    // （games/rhythm.js / rhythmVisuals.js）。ONなら通常練習はノートレーン、
    // OFFまたは測定では予告のない計器盤になる。押したあとのずれの目盛りは
    // 事後フィードバックなので、どちらの版面にも出す。
    //
    // 既定 ON。ふだんの練習はゲームとしてノートを見ながら取り組めるようにする。
    // 測定モードでは difficultyMode.js が必ず OFF に解決するため、rawOffsetMs を
    // 取る回へ予告ノートが混ざることはない。
    //
    // そくてい（calibration）は手順そのものなので、この設定に関わらず常に
    // OFF（games/rhythm.js の PROTOCOL_LOCKED_GAME_IDS と同じ線引き）。
    //
    // 実際に効いていた値は session.config.visualGuidance に毎回残し、
    // sanitizeRhythmSession でも保持し、リズムCSVにも列として出す。
    // どれか1つでも欠けると、条件の違う回をあとから区別できなくなる。
    visualGuidance: true,
    // 「そくてい（研究）」か「れんしゅう（訓練）」か（src/lib/difficultyMode.js）。
    //
    // 既定は practice。ふだん使うのは訓練で、測定は支援者が意図して選ぶもの。
    //
    // そくていを選ぶと、テンポ・拍数・つかめる広さ・画面の手がかり・通過音・
    // アシストがすべて protocol 固定になり、支援者は変更できなくなる。
    // 条件を1つずつ記録する方式には限界がある——条件が増えるほど層別すべき
    // セルが増え、少ない参加者では空のセルばかりになる。「記録した」ことは
    // 「交絡が無い」ことを意味しない。なので束に名前を付けて2つに畳む。
    //
    // どちらだったかは session.config.difficultyMode に残り、CSVにも出る。
    difficultyMode: "practice",
    // 利用者向け文言の表記（src/lib/i18n.js）。"ruby" / "en" と、足した言語（locales/index.js）。以前の "kanji" / "kana" は "ruby" に読み替える。
    //
    // 既定はひらがな（これまでの表示を変えない）。この集団は読字能力の幅が
    // 大きく、ひらがなだけが常にやさしいわけではない——日本語は漢字が語の
    // 境界を作るので、漢字を読める人には漢字表記のほうが速く読める。
    // どちらかに決め打ちすると、どちらかの利用者を締め出すことになる。
    //
    // 手順の説明が読めるかどうかは成績に効きうるので、測定条件として
    // session.config.textMode に残す。
    textMode: "ruby",
  },
  logs: [],
  evaluation: {
    participantId: "",
    condition: "web",
    isActive: false,
    sessionStartedAt: null,
    sessionEndedAt: null,
    activeTaskIndex: 0,
    taskStartedAt: null,
    taskInputs: 0,
    taskMistakes: 0,
    taskBacks: 0,
    taskTimingMissed: 0,
    taskTimingEarly: 0,
    taskTimingLate: 0,
    taskAssists: 0,
    taskDistances: [],
    effortRating: 3,
    easeRating: 3,
    engagementRating: 3,
    observerNotes: "",
    results: [],
    completedSessions: [],
  },
  research: {
    conditionProfile: "optimized",
    environment: "hospital",
    deploymentNotes: "",
    readiness: readinessItems.reduce((items, item) => ({ ...items, [item.id]: false }), {}),
  },
  // 遊びの雰囲気「おおさわぎ」の、その日にいっぱいにしたキラキラびんの数と、もらったラッコの服
  // （src/lib/party.js）。
  // 研究の記録ではない（記録を消しても残す）。
  party: { ...DEFAULT_PARTY, outfits: [] },
  // 遊びの記録（家族向けの「がんばりの記録」の元。src/lib/playRecords.js）。
  // 研究の記録ではない。1回遊び終わるごとに1件。CSV には出さない。
  playRecords: [],
  // 旧v3データとの読み書き互換用。中立UIでは新規付与・表示を行わない。
  arcade: {
    medals: 0,
    history: [],
  },
  // 課題横断のセッション正本。taskType ごとに config/summary の形を分ける。
  sessions: [],
  // v3旧構造の切り戻し口。実データは上の sessions へ移送する。
  rhythm: {
    // v3 旧データの移送元としてキーを残す。新規保存は state.sessions を使う。
    sessions: [],
  },
};

/**
 * 全 taskType 合計の保持件数上限（detailed-design.md §9.1）。
 * セッションを追加する側（games/gameHost.js）も保存時にこの定数で
 * 古い順に破棄する想定。
 */
export const MAX_SESSIONS = 50;

/** 操作ログの保持件数上限。配列先頭が最新。 */
export const MAX_LOG_ENTRIES = 300;

/** 効果測定セッションの保持件数上限。配列先頭が最新。 */
export const MAX_EVALUATION_SESSIONS = 20;

const MAX_COUNTER_VALUE = 1_000_000_000;
const MAX_EVALUATION_DISTANCES = 1_000;
const MAX_BASELINE_OFFSET_MS = 5_000;
const MAX_TRIALS_PER_SESSION = 1_000;
const MAX_ARCADE_HISTORY = 100;
const TASK_TYPES = new Set(["sms", "gonogo", "scan", "rt", "slot"]);
/** その回の入力経路（sanitizeDevice の inputMethod）。 */
const INPUT_METHODS = new Set(["direct", "ios-switch-control"]);
/** その回がどう終わったか（session.endReason）。 */
const END_REASONS = new Set(["planned", "failure", "cap", "manual"]);
const RHYTHM_GAME_IDS = new Set(["rhythm-l1", "rhythm-l2", "gonogo", "calibration"]);
const SLOT_GAME_IDS = new Set(["slot-l1", "slot-l2"]);
const SCAN_GAME_IDS = new Set(["crane"]);
const RT_GAME_IDS = new Set(["fishing", "fishing-gonogo"]);
const RHYTHM_MODES = new Set(["cued", "continuous", "gonogo"]);
const RHYTHM_VISUAL_PRESENTATIONS = new Set(["lane", "instrument"]);
const RHYTHM_MODE_BY_GAME_ID = new Map([
  ["rhythm-l1", "cued"],
  ["rhythm-l2", "continuous"],
  ["gonogo", "gonogo"],
  ["calibration", "cued"],
]);
const RHYTHM_BEAT_KINDS = new Set(["go", "nogo"]);
const RHYTHM_JUDGMENTS = new Set([
  "hit",
  "miss",
  "extra",
  "commission",
  "correctRejection",
]);
const SWITCH_MODULE_IDS = new Set(switchModules.map((module) => module.id));
const PHRASE_CATEGORIES = new Set(Object.keys(phraseCategories));
const OPERATION_MODE_IDS = new Set(operationModes.map((mode) => mode.id));
const EVALUATION_CONDITIONS = new Set(
  researchConditionProfiles.map((profile) => profile.evaluationValue)
);
const RESEARCH_PROFILE_IDS = new Set(researchConditionProfiles.map((profile) => profile.id));
const RESEARCH_ENVIRONMENTS = new Set(Object.keys(environmentLabels));
const POINT_PHASES = new Set(["x", "y"]);
const DRAG_PHASES = new Set(["start", "end"]);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function stringOr(value, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function booleanOr(value, fallback) {
  return typeof value === "boolean" ? value : fallback;
}

function enumOr(value, allowed, fallback) {
  return typeof value === "string" && allowed.has(value) ? value : fallback;
}

function numberInRange(value, fallback, min, max, integer = false) {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  const bounded = Math.min(max, Math.max(min, value));
  return integer ? Math.trunc(bounded) : bounded;
}

function nullableNumberInRange(value, fallback, min, max, integer = false) {
  if (value === null) return null;
  return numberInRange(value, fallback, min, max, integer);
}

function isoStringOr(value, fallback = null) {
  return typeof value === "string" && value.length > 0 && Number.isFinite(Date.parse(value))
    ? value
    : fallback;
}

function sanitizeNumberArray(value, { min = -Infinity, max = Infinity, limit = 1_000 } = {}) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === "number" && Number.isFinite(item))
    .map((item) => Math.min(max, Math.max(min, item)))
    .slice(-limit);
}

function sanitizeLogEntry(entry) {
  if (!isRecord(entry)) return null;
  const sanitized = {
    // 不正日時は空欄で保持する。formatTime() は空欄を "--:--:--" として描画する。
    time: isoStringOr(entry.time, ""),
    view:
      visibleViews.has(entry.view) || entry.view === "legacy-v1" || entry.view === "system"
        ? entry.view
        : "system",
    type: stringOr(entry.type, "legacy"),
    label: stringOr(entry.label),
  };
  if (typeof entry.correct === "boolean") sanitized.correct = entry.correct;
  if (typeof entry.success === "boolean") sanitized.success = entry.success;
  if (typeof entry.skipEvaluation === "boolean") sanitized.skipEvaluation = entry.skipEvaluation;
  if (typeof entry.distance === "number" && Number.isFinite(entry.distance)) {
    sanitized.distance = Math.max(0, entry.distance);
  }
  return sanitized;
}

function sanitizeEvaluationResult(result) {
  if (!isRecord(result)) return null;
  const fallback = defaultState.evaluation;
  return {
    participantId: stringOr(result.participantId),
    condition: enumOr(result.condition, EVALUATION_CONDITIONS, fallback.condition),
    taskId: stringOr(result.taskId, "unknown"),
    taskTitle: stringOr(result.taskTitle, "不明なタスク"),
    success: booleanOr(result.success, false),
    startedAt: isoStringOr(result.startedAt, ""),
    endedAt: isoStringOr(result.endedAt, ""),
    durationSeconds: numberInRange(result.durationSeconds, 0, 0, MAX_COUNTER_VALUE),
    inputs: numberInRange(result.inputs, 0, 0, MAX_COUNTER_VALUE, true),
    mistakes: numberInRange(result.mistakes, 0, 0, MAX_COUNTER_VALUE, true),
    backs: numberInRange(result.backs, 0, 0, MAX_COUNTER_VALUE, true),
    timingMissed: numberInRange(result.timingMissed, 0, 0, MAX_COUNTER_VALUE, true),
    timingEarly: numberInRange(result.timingEarly, 0, 0, MAX_COUNTER_VALUE, true),
    timingLate: numberInRange(result.timingLate, 0, 0, MAX_COUNTER_VALUE, true),
    timingErrors: numberInRange(result.timingErrors, 0, 0, MAX_COUNTER_VALUE, true),
    assists: numberInRange(result.assists, 0, 0, MAX_COUNTER_VALUE, true),
    scanIntervalMs: numberInRange(result.scanIntervalMs, defaultState.settings.scanInterval, 800, 8000, true),
    inputsPerMinute: numberInRange(result.inputsPerMinute, 0, 0, MAX_COUNTER_VALUE),
    averageTargetDistance:
      result.averageTargetDistance === ""
        ? ""
        : numberInRange(result.averageTargetDistance, "", 0, MAX_COUNTER_VALUE),
    selectionErrorRate: numberInRange(result.selectionErrorRate, 0, 0, MAX_COUNTER_VALUE),
    totalScanningErrorRate: numberInRange(
      result.totalScanningErrorRate,
      0,
      0,
      MAX_COUNTER_VALUE
    ),
    effortRating: numberInRange(result.effortRating, fallback.effortRating, 1, 5, true),
    easeRating: numberInRange(result.easeRating, fallback.easeRating, 1, 5, true),
    engagementRating: numberInRange(
      result.engagementRating,
      fallback.engagementRating,
      1,
      5,
      true
    ),
    observerNotes: stringOr(result.observerNotes),
  };
}

function sanitizeCompletedSession(session) {
  if (!isRecord(session)) return null;
  const fallback = defaultState.evaluation;
  return {
    participantId: stringOr(session.participantId),
    condition: enumOr(session.condition, EVALUATION_CONDITIONS, fallback.condition),
    startedAt: isoStringOr(session.startedAt, ""),
    endedAt: isoStringOr(session.endedAt, ""),
    effortRating: numberInRange(session.effortRating, fallback.effortRating, 1, 5, true),
    easeRating: numberInRange(session.easeRating, fallback.easeRating, 1, 5, true),
    engagementRating: numberInRange(
      session.engagementRating,
      fallback.engagementRating,
      1,
      5,
      true
    ),
    observerNotes: stringOr(session.observerNotes),
    taskResults: Array.isArray(session.taskResults)
      ? session.taskResults.map(sanitizeEvaluationResult).filter(Boolean).slice(-100)
      : [],
  };
}

function sanitizeRhythmTrial(trial, rowIndex) {
  if (!isRecord(trial)) return null;
  // 判定値が壊れた行を miss 等へ読み替えると研究結果そのものを捏造するため、
  // 必須列や判断値別の組合せが不正な試行は捨てる。
  if (!RHYTHM_JUDGMENTS.has(trial.judgment)) return null;
  if (typeof trial.excluded !== "boolean") return null;
  if (
    typeof trial.appliedBaselineMs !== "number" ||
    !Number.isFinite(trial.appliedBaselineMs) ||
    Math.abs(trial.appliedBaselineMs) > MAX_BASELINE_OFFSET_MS
  ) return null;

  const hasBeatIndex =
    Number.isInteger(trial.beatIndex) &&
    trial.beatIndex >= 0 &&
    trial.beatIndex <= MAX_COUNTER_VALUE;
  const hasScheduledMs =
    typeof trial.scheduledMs === "number" &&
    Number.isFinite(trial.scheduledMs) &&
    trial.scheduledMs >= 0 &&
    trial.scheduledMs <= MAX_COUNTER_VALUE;
  const hasInputMs =
    typeof trial.inputMs === "number" &&
    Number.isFinite(trial.inputMs) &&
    trial.inputMs >= 0 &&
    trial.inputMs <= MAX_COUNTER_VALUE;
  const hasRawOffsetMs =
    typeof trial.rawOffsetMs === "number" &&
    Number.isFinite(trial.rawOffsetMs) &&
    Math.abs(trial.rawOffsetMs) <= MAX_COUNTER_VALUE;

  if (trial.judgment === "extra") {
    // 窓外入力はどのビートにも帰属せず、入力時刻だけを持つ。
    if (
      trial.beatIndex !== null ||
      trial.beatKind !== null ||
      trial.scheduledMs !== null ||
      !hasInputMs ||
      trial.rawOffsetMs !== null
    ) return null;
  } else {
    if (!hasBeatIndex || !hasScheduledMs) return null;
    const expectedBeatKind =
      trial.judgment === "hit" || trial.judgment === "miss" ? "go" : "nogo";
    if (trial.beatKind !== expectedBeatKind) return null;

    const judgmentHasInput = trial.judgment === "hit" || trial.judgment === "commission";
    if (judgmentHasInput) {
      if (!hasInputMs || !hasRawOffsetMs) return null;
    } else if (trial.inputMs !== null || trial.rawOffsetMs !== null) {
      // miss / correctRejection は入力が発生していない確定行。
      return null;
    }
  }

  return {
    index: numberInRange(trial.index, rowIndex, 0, MAX_COUNTER_VALUE, true),
    beatIndex: trial.beatIndex,
    beatKind: trial.beatKind,
    scheduledMs: trial.scheduledMs,
    inputMs: trial.inputMs,
    rawOffsetMs: trial.rawOffsetMs,
    appliedBaselineMs: trial.appliedBaselineMs,
    judgment: trial.judgment,
    excluded: trial.excluded,
  };
}

function average(values) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

function standardDeviation(values, mean = average(values)) {
  if (values.length < 2 || mean === null) return null;
  return Math.sqrt(
    values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1)
  );
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * sanitized trials からリズム集計を再計算する。
 * games/rhythm.js の computeSummary() と同じ規則を保存復元時にも適用し、
 * 破損trialを除外した後のCSV行とsummaryが矛盾しないようにする。
 */
export function summarizeRhythmTrials(trials) {
  const included = trials.filter((trial) => !trial.excluded);
  const hits = included.filter((trial) => trial.judgment === "hit");
  const misses = included.filter((trial) => trial.judgment === "miss").length;
  const extras = included.filter((trial) => trial.judgment === "extra").length;
  const commissions = included.filter((trial) => trial.judgment === "commission").length;
  const correctRejections = included.filter(
    (trial) => trial.judgment === "correctRejection"
  ).length;
  const goCount = included.filter((trial) => trial.beatKind === "go").length;
  const nogoCount = included.filter((trial) => trial.beatKind === "nogo").length;
  const rawOffsets = hits
    .map((trial) => trial.rawOffsetMs)
    .filter((value) => typeof value === "number" && Number.isFinite(value));
  const meanRawOffsetMs = rawOffsets.length
    ? rawOffsets.reduce((sum, value) => sum + value, 0) / rawOffsets.length
    : null;
  const sdRawOffsetMs =
    rawOffsets.length >= 2 && meanRawOffsetMs !== null
      ? Math.sqrt(
          rawOffsets.reduce((sum, value) => sum + (value - meanRawOffsetMs) ** 2, 0) /
            (rawOffsets.length - 1)
        )
      : null;
  const sortedOffsets = [...rawOffsets].sort((a, b) => a - b);
  const middle = Math.floor(sortedOffsets.length / 2);
  const medianRawOffsetMs = sortedOffsets.length
    ? sortedOffsets.length % 2
      ? sortedOffsets[middle]
      : (sortedOffsets[middle - 1] + sortedOffsets[middle]) / 2
    : null;

  return {
    hits: hits.length,
    misses,
    extras,
    commissions,
    correctRejections,
    goHitRate: goCount ? hits.length / goCount : 0,
    commissionRate: nogoCount ? commissions / nogoCount : 0,
    meanRawOffsetMs,
    sdRawOffsetMs,
    medianRawOffsetMs,
  };
}

/** 正常完了セッションに必要な、1ビート1行の計画整合性を確認する。 */
function hasCompleteRhythmPlan(trials, config) {
  const primaryTrials = trials.filter((trial) => trial.judgment !== "extra");
  if (primaryTrials.length !== config.targetBeats) return false;

  const seenBeatIndexes = new Set();
  for (const trial of primaryTrials) {
    if (trial.beatIndex >= config.targetBeats || seenBeatIndexes.has(trial.beatIndex)) {
      return false;
    }
    seenBeatIndexes.add(trial.beatIndex);

    if (config.mode === "gonogo") {
      if (config.seedSequence[trial.beatIndex] !== trial.beatKind) return false;
    } else if (trial.beatKind !== "go") {
      return false;
    }
  }
  return seenBeatIndexes.size === config.targetBeats;
}

function sanitizeRhythmSession(session, taskType) {
  if (!isRecord(session)) return null;
  const config = isRecord(session.config) ? session.config : {};
  const visualPresentationFallback =
    session.gameId === "calibration" || config.visualGuidance !== true
      ? "instrument"
      : "lane";
  const sanitizedConfig = {
    mode: enumOr(config.mode, RHYTHM_MODES, "cued"),
    bpm: numberInRange(config.bpm, 40, 10, 240, true),
    countInBeats: numberInRange(config.countInBeats, 3, 1, 16, true),
    targetBeats: numberInRange(config.targetBeats, 10, 1, 200, true),
    judgmentWindowMs: numberInRange(config.judgmentWindowMs, 600, 200, 1500, true),
    effectiveWindowMs: numberInRange(config.effectiveWindowMs, 600, 1, 1500),
    baselineOffsetMs: numberInRange(
      config.baselineOffsetMs,
      0,
      -MAX_BASELINE_OFFSET_MS,
      MAX_BASELINE_OFFSET_MS
    ),
    goRatio: nullableNumberInRange(config.goRatio, null, 0, 1),
    // その回に画面から拍の手がかりを出していたか（settings.visualGuidance）。
    //
    // ここで落とすと、再読み込みしたとたん条件が消える——記録として残す
    // 意味がなくなる。既定は false にしてある: この列を持たない古い記録は
    // 手がかりを出す仕組み自体が無かった頃のもので、実際に出していない。
    visualGuidance: config.visualGuidance === true,
    // 実際に表示したリズム版面。古い記録は当時の visualGuidance と gameId から
    // 復元し、未知値は保存しない。
    visualPresentation: enumOr(
      config.visualPresentation,
      RHYTHM_VISUAL_PRESENTATIONS,
      visualPresentationFallback
    ),
    // そくてい／れんしゅうのどちらの回か（src/lib/difficultyMode.js）。
    // 落とすと再読み込みで消え、測定の回と練習の回を後から分けられない。
    // 既定は practice: この列を持たない古い記録は、モードという概念自体が
    // 無かった頃のもので、支援者が自由に調整できる状態で取られている。
    difficultyMode: enumOr(config.difficultyMode, DIFFICULTY_MODES, "practice"),
    // 演出の強さ（src/lib/fx/）。れんしゅうの回は、当たったときの星や紙吹雪が
    // 成績に効きうるので、実際に効いていた強さを残す。この列を持たない古い記録は
    // 演出エンジンが無かった頃のもので、null（分からない）のまま。
    fxLevel: enumOr(config.fxLevel, FX_LEVELS, null),
    // 見え方の版（その回に画面へ出した絵の版。src/lib/artVersion.js）。高い音だけの
    // れんしゅうの回は絵を作り直した（art/gonogoWorldArt.js）。落とすと再読み込みで消え、
    // 絵が変わる前後の回を分けられない。この列を持たない古い記録は null（分からない）。
    artVersion: sanitizeArtVersion(config.artVersion),
    // 押す合図の音色（audio.js の CUE_TIMBRES）。れんしゅうの回は bright のことがある
    // （2026-10-21 から）。落とすと再読み込みで消え、音色の違う回を分けられない。
    // この列を持たない古い記録は null（その頃はいつも sine だったが、推測で埋めない）。
    cueTimbre: enumOr(config.cueTimbre, CUE_TIMBRES, null),
    // 押せば必ず当たる回か（difficultyMode.js の resolveSureHit）。持たない古い記録は false。
    sureHit: config.sureHit === true,
    // どの表記で回したか。手順の説明が読めるかは成績に効きうる。
    // 記録は当時の値のまま残す（kanji / kana も妥当な値）。列を持たない
    // 古い記録の既定が "kana" なのは、当時の既定がかなだったから。
    textMode: enumOr(config.textMode, TEXT_MODES, "kana"),
    // 成立確認が通った状態で測ったか（src/lib/readinessCheck.js）。
    // 既定 "n/a": この列を持たない古い記録は成立確認の仕組み自体が無かった
    // 頃のもので、「確認できていた」と復元してしまうと、確認を経た回と
    // 区別できなくなる。分からないものは分からないと残す。
    measurementReadiness: enumOr(config.measurementReadiness, READINESS_STATES, "n/a"),
    seedSequence: Array.isArray(config.seedSequence)
      ? config.seedSequence
          .filter((kind) => RHYTHM_BEAT_KINDS.has(kind))
          .slice(0, 200)
      : [],
  };
  const rawTrials = Array.isArray(session.trials) ? session.trials : null;
  const sanitizedTrialSlots =
    rawTrials?.map((trial, index) => sanitizeRhythmTrial(trial, index)) || [];
  const allTrialsRetained =
    rawTrials !== null &&
    rawTrials.length <= MAX_TRIALS_PER_SESSION &&
    sanitizedTrialSlots.every(Boolean);
  const trials = sanitizedTrialSlots.filter(Boolean).slice(0, MAX_TRIALS_PER_SESSION);

  const planConfigIsValid =
    RHYTHM_GAME_IDS.has(session.gameId) &&
    taskType === (session.gameId === "gonogo" ? "gonogo" : "sms") &&
    RHYTHM_MODE_BY_GAME_ID.get(session.gameId) === config.mode &&
    Number.isInteger(config.targetBeats) &&
    config.targetBeats >= 1 &&
    config.targetBeats <= 200 &&
    (config.mode !== "gonogo" ||
      (Array.isArray(config.seedSequence) &&
        config.seedSequence.length === config.targetBeats &&
        config.seedSequence.every((kind) => RHYTHM_BEAT_KINDS.has(kind))));
  // 実ゲームは正常終了時に finished:true / aborted:false を同時保存する。
  // それ以外（リロード・クラッシュ中の途中snapshotを含む）は再開不能なので、
  // 復元時に中断セッションへ倒し、正常完了データとしてCSVへ混入させない。
  // trialが1件でも除外/切詰めされた場合や、primary beat計画が不完全な場合も
  // 完了扱いにはしない（欠落した研究データを静かに正常群へ混ぜない）。
  const completedNormally =
    session.finished === true &&
    session.aborted === false &&
    allTrialsRetained &&
    planConfigIsValid &&
    hasCompleteRhythmPlan(trials, sanitizedConfig);
  return {
    sessionId: stringOr(session.sessionId, "unknown"),
    taskType,
    gameId: enumOr(session.gameId, RHYTHM_GAME_IDS, "rhythm-l1"),
    participantId: stringOr(session.participantId),
    startedAtIso: isoStringOr(session.startedAtIso, ""),
    // その回が終わった時刻（games/gameHost.js の persistSession が押す）。
    // 終端を立てないまま消えた回は null のまま残す。
    endedAtIso: isoStringOr(session.endedAtIso, "") || null,
    // その回がどう終わったか。エンドレスでは「続いた回数」が主要指標に
    // なるので、同じ数でも失敗・支援者の停止・上限到達で意味が違う。
    // 記録の無い回は null（「分からない」と「予定どおり終わった」は違う）。
    endReason: enumOr(session.endReason, END_REASONS, null),
    aborted: !completedNormally,
    finished: completedNormally,
    config: sanitizedConfig,
    // 走査/反応課題と同じ sanitizeDevice を使う。以前はここだけ同じ3項目を
    // 直書きしていたので、端末情報を足すと片方だけ落ちる状態だった。
    device: sanitizeDevice(session.device),
    trials,
    // 保存済みsummaryは派生値。破損・改変されていても採用せずtrialを正本にする。
    summary: summarizeRhythmTrials(trials),
  };
}

function sanitizeDevice(device) {
  const value = isRecord(device) ? device : {};
  return {
    outputLatencyS: nullableNumberInRange(value.outputLatencyS, null, 0, 60),
    baseLatencyS: nullableNumberInRange(value.baseLatencyS, null, 0, 60),
    userAgent: stringOr(value.userAgent),
    // 画面の実寸（audio.js の getDeviceInfo）。同じ課題を iPad とスマホの
    // 両方で回せるようにした以上、回ごとの端末は測定条件のひとつになる
    // ——視距離・視角・刺激の実寸・音の出方がまとめて変わるため。
    // 落とすと再読み込みで消え、iPad の回とスマホの回を後から分けられない。
    viewportWidth: nullableNumberInRange(value.viewportWidth, null, 0, 20_000, true),
    viewportHeight: nullableNumberInRange(value.viewportHeight, null, 0, 20_000, true),
    devicePixelRatio: nullableNumberInRange(value.devicePixelRatio, null, 0, 16),
    // その回の入力がどの経路で届いていたか（games/gameHost.js の
    // persistSession が押す）。
    //
    //   "direct"             … アプリが直接受ける（物理スイッチ・キーボード・タップ）
    //   "ios-switch-control" … iPad の Switch Control へ走査を委譲中
    //
    // 経路が違えば届くイベントも遅延も違う（OS走査は合成clickのみを送る）。
    // 反応時間はここが一次の交絡になるのに、他の測定条件（手がかり・端末・
    // そくてい／れんしゅう）を全部記録しながら、ここだけ残していなかった。
    // 記録が無いと、あとから分離する手立てが無い。
    //
    // 値を持たない古い記録は null のまま（「記録していない」と「direct
    // だった」は違う）。
    inputMethod: enumOr(value.inputMethod, INPUT_METHODS, null),
  };
}

/**
 * つかめる広さ（toleranceR）の上限。ふだんは 100（床の1辺）。押せば必ず当たる回
 * （config.sureHit）は、床のどこで止めても届く大きさで走る（difficultyMode.js の
 * SURE_HIT_CRANE_TOLERANCE_R）ので、その回だけ広く受け取る。ここで落とすと、遊べた回が
 * 読み直したときに「完走していない回」になる。
 */
const MAX_SCAN_TOLERANCE_R = 100;
const MAX_SURE_HIT_SCAN_TOLERANCE_R = 400;

function sanitizeScanTrial(trial, rowIndex, fallbackSweepMs, maxToleranceR = MAX_SCAN_TOLERANCE_R) {
  if (!isRecord(trial)) return null;
  const judgment = enumOr(trial.judgment, new Set(["grip", "slip", "miss"]), null);
  if (!judgment) return null;
  const numericKeys = [
    "targetX",
    "targetY",
    "toleranceR",
    "selectedX",
    "selectedY",
    "xPhaseMs",
    "yPhaseMs",
  ];
  if (numericKeys.some((key) => typeof trial[key] !== "number" || !Number.isFinite(trial[key]))) {
    return null;
  }
  if (
    trial.targetX < 0 ||
    trial.targetX > 100 ||
    trial.targetY < 0 ||
    trial.targetY > 100 ||
    trial.selectedX < 0 ||
    trial.selectedX > 100 ||
    trial.selectedY < 0 ||
    trial.selectedY > 100 ||
    trial.toleranceR <= 0 ||
    trial.toleranceR > maxToleranceR ||
    trial.xPhaseMs < 0 ||
    trial.yPhaseMs < 0
  ) return null;

  const dx = trial.selectedX - trial.targetX;
  const dy = trial.selectedY - trial.targetY;
  const distance = Math.hypot(dx, dy);
  if (graspOutcome(distance, trial.toleranceR) !== judgment) return null;

  return {
    index: numberInRange(trial.index, rowIndex, 0, MAX_COUNTER_VALUE, true),
    targetX: trial.targetX,
    targetY: trial.targetY,
    toleranceR: trial.toleranceR,
    // その試行のアームの速さ。エンドレスでは試行ごとに変わる
    // （games/crane.js の endlessSweepMs）。要求された時間精度は
    // 「grip圏の半径 × sweepMs/100」なので、落とすと、同じ距離の外れ方でも
    // どれだけ難しい試行だったかを後から言えない。
    // 持たない古い記録はセッションの値で補う。
    sweepMs:
      typeof trial.sweepMs === "number" && Number.isFinite(trial.sweepMs) && trial.sweepMs > 0
        ? trial.sweepMs
        : fallbackSweepMs,
    selectedX: trial.selectedX,
    selectedY: trial.selectedY,
    dx,
    dy,
    distance,
    xPhaseMs: trial.xPhaseMs,
    yPhaseMs: trial.yPhaseMs,
    judgment,
  };
}

function summarizeScanTrials(trials) {
  const distances = trials.map((trial) => trial.distance);
  const xPhases = trials.map((trial) => trial.xPhaseMs);
  const yPhases = trials.map((trial) => trial.yPhaseMs);
  const grips = trials.filter((trial) => trial.judgment === "grip").length;
  const slips = trials.filter((trial) => trial.judgment === "slip").length;
  const misses = trials.filter((trial) => trial.judgment === "miss").length;
  const meanDistance = average(distances);
  return {
    trials: trials.length,
    grips,
    slips,
    misses,
    gripRate: trials.length ? grips / trials.length : 0,
    meanDistance,
    sdDistance: standardDeviation(distances, meanDistance),
    medianDistance: median(distances),
    meanXPhaseMs: average(xPhases),
    meanYPhaseMs: average(yPhases),
  };
}

function sanitizeScanSession(session) {
  if (!isRecord(session) || !SCAN_GAME_IDS.has(session.gameId)) return null;
  const config = isRecord(session.config) ? session.config : {};
  // 押せば必ず当たる回か（difficultyMode.js の resolveSureHit）。持たない古い記録は false。
  const sureHit = config.sureHit === true;
  const sanitizedConfig = {
    sweepMs: numberInRange(config.sweepMs, 2400, 400, 24_000, true),
    toleranceR: numberInRange(config.toleranceR, 12, 1, sureHit ? MAX_SURE_HIT_SCAN_TOLERANCE_R : 50),
    sureHit,
    targetTrials: numberInRange(config.targetTrials, 5, 1, 100, true),
    graspAnimMs: numberInRange(config.graspAnimMs, 1200, 100, 10_000, true),
    // その回、目標の通過音を鳴らしていたか（settings.craneAudioGuidance）。
    // 落とすと再読み込みで条件が消える。既定 false: この列を持たない古い
    // 記録は音が常時鳴っていた頃のものだが、そこを true と復元してしまうと
    // 「支援者が意図してONにした回」と区別できなくなる。区別できないなら、
    // 意図の記録としては空（false）のほうが誤読を生まない。
    audioGuidance: config.audioGuidance === true,
    // その回が「ずっとあそぶ」だったか。回数が回ごとに変わるので、決まった
    // 回数の回と同じ分布に混ぜてはいけない（試行の後半ほど疲れが乗る）。
    endless: config.endless === true,
    // 難度の上げ方の版（difficultyMode.js の ENDLESS_PROTOCOL_VERSION）。
    // 定数を変えると変更前後の回が見分けられなくなる。
    endlessProtocolVersion: stringOr(config.endlessProtocolVersion) || null,
    // そくてい／れんしゅうのどちらの回か（src/lib/difficultyMode.js）。
    difficultyMode: enumOr(config.difficultyMode, DIFFICULTY_MODES, "practice"),
    // 演出の強さ（src/lib/fx/）。れんしゅうの回は、当たったときの星や紙吹雪が
    // 成績に効きうるので、実際に効いていた強さを残す。この列を持たない古い記録は
    // 演出エンジンが無かった頃のもので、null（分からない）のまま。
    fxLevel: enumOr(config.fxLevel, FX_LEVELS, null),
    // 見え方の版（art/craneWorldArt.js・art/fishingWorldArt.js）。落とすと再読み込みで
    // 消え、絵が変わる前後の回を分けられない。持たない古い記録は null（分からない）。
    artVersion: sanitizeArtVersion(config.artVersion),
    // 記録は当時の値のまま残す（kanji / kana も妥当な値）。列を持たない
    // 古い記録の既定が "kana" なのは、当時の既定がかなだったから。
    textMode: enumOr(config.textMode, TEXT_MODES, "kana"),
    // 成立確認が通った状態で測ったか（src/lib/readinessCheck.js）。リズム側と
    // 同じ既定・同じ理由。
    measurementReadiness: enumOr(config.measurementReadiness, READINESS_STATES, "n/a"),
    targetSequence: Array.isArray(config.targetSequence)
      ? config.targetSequence
          .filter(
            (target) =>
              isRecord(target) &&
              typeof target.x === "number" &&
              Number.isFinite(target.x) &&
              target.x >= 0 &&
              target.x <= 100 &&
              typeof target.y === "number" &&
              Number.isFinite(target.y) &&
              target.y >= 0 &&
              target.y <= 100
          )
          .map((target) => ({ x: target.x, y: target.y }))
          .slice(0, 100)
      : [],
  };
  const rawTrials = Array.isArray(session.trials) ? session.trials : null;
  const slots =
    rawTrials?.map((trial, index) =>
      sanitizeScanTrial(
        trial,
        index,
        sanitizedConfig.sweepMs,
        sureHit ? MAX_SURE_HIT_SCAN_TOLERANCE_R : MAX_SCAN_TOLERANCE_R
      )
    ) || [];
  const trials = slots.filter(Boolean).slice(0, MAX_TRIALS_PER_SESSION);
  const completedNormally =
    session.finished === true &&
    session.aborted === false &&
    rawTrials !== null &&
    rawTrials.length <= MAX_TRIALS_PER_SESSION &&
    slots.every(Boolean) &&
    trials.length === sanitizedConfig.targetTrials;
  return {
    sessionId: stringOr(session.sessionId, "unknown"),
    taskType: "scan",
    gameId: session.gameId,
    participantId: stringOr(session.participantId),
    startedAtIso: isoStringOr(session.startedAtIso, ""),
    // その回が終わった時刻（games/gameHost.js の persistSession が押す）。
    // 終端を立てないまま消えた回は null のまま残す。
    endedAtIso: isoStringOr(session.endedAtIso, "") || null,
    // その回がどう終わったか。エンドレスでは「続いた回数」が主要指標に
    // なるので、同じ数でも失敗・支援者の停止・上限到達で意味が違う。
    // 記録の無い回は null（「分からない」と「予定どおり終わった」は違う）。
    endReason: enumOr(session.endReason, END_REASONS, null),
    aborted: !completedNormally,
    finished: completedNormally,
    config: sanitizedConfig,
    device: sanitizeDevice(session.device),
    trials,
    summary: summarizeScanTrials(trials),
  };
}

function sanitizeReactionTrial(trial, rowIndex) {
  if (!isRecord(trial)) return null;
  const kind = enumOr(trial.kind, new Set(["real", "fake"]), null);
  const judgment = enumOr(
    trial.judgment,
    new Set(["hit", "timeout", "falseStart", "commission", "correctRejection"]),
    null
  );
  if (!kind || !judgment || typeof trial.excluded !== "boolean") return null;
  if (
    typeof trial.foreperiodMs !== "number" ||
    !Number.isFinite(trial.foreperiodMs) ||
    trial.foreperiodMs < 0 ||
    typeof trial.cueMs !== "number" ||
    !Number.isFinite(trial.cueMs) ||
    trial.cueMs < 0
  ) return null;
  const inputMs =
    typeof trial.inputMs === "number" && Number.isFinite(trial.inputMs) && trial.inputMs >= 0
      ? trial.inputMs
      : null;
  const inferredLimitMs =
    typeof trial.limitMs === "number" && Number.isFinite(trial.limitMs) && trial.limitMs >= 0
      ? trial.limitMs
      : Number.MAX_SAFE_INTEGER;
  if (judgeReaction(inputMs, trial.cueMs, inferredLimitMs, kind) !== judgment) return null;
  const reactionTimeMs = judgment === "hit" ? inputMs - trial.cueMs : null;
  return {
    index: numberInRange(trial.index, rowIndex, 0, MAX_COUNTER_VALUE, true),
    kind,
    foreperiodMs: trial.foreperiodMs,
    cueMs: trial.cueMs,
    // その試行に適用した受付時間。エンドレスでは試行ごとに変わるので、
    // 落とすと「何段目の試行か」も「なぜ時間切れになったか」も復元できない。
    limitMs: inferredLimitMs === Number.MAX_SAFE_INTEGER ? null : inferredLimitMs,
    inputMs,
    reactionTimeMs,
    judgment,
    excluded: trial.excluded,
  };
}

function summarizeReactionTrials(trials) {
  const included = trials.filter((trial) => !trial.excluded);
  const hits = included.filter((trial) => trial.judgment === "hit");
  const timeouts = included.filter((trial) => trial.judgment === "timeout").length;
  const falseStarts = included.filter((trial) => trial.judgment === "falseStart").length;
  const commissions = included.filter((trial) => trial.judgment === "commission").length;
  const correctRejections = included.filter(
    (trial) => trial.judgment === "correctRejection"
  ).length;
  const realCount = included.filter((trial) => trial.kind === "real").length;
  const fakeCount = included.filter((trial) => trial.kind === "fake").length;
  const reactionTimes = hits.map((trial) => trial.reactionTimeMs);
  const meanRtMs = average(reactionTimes);
  return {
    trials: included.length,
    hits: hits.length,
    timeouts,
    falseStarts,
    commissions,
    correctRejections,
    hitRate: realCount ? hits.length / realCount : 0,
    commissionRate: fakeCount ? commissions / fakeCount : 0,
    falseStartRate: included.length ? falseStarts / included.length : 0,
    meanRtMs,
    sdRtMs: standardDeviation(reactionTimes, meanRtMs),
    medianRtMs: median(reactionTimes),
  };
}

function sanitizeReactionSession(session) {
  if (!isRecord(session) || !RT_GAME_IDS.has(session.gameId)) return null;
  const config = isRecord(session.config) ? session.config : {};
  const targetTrials = numberInRange(config.targetTrials, 8, 1, 200, true);
  const limitMs = numberInRange(config.limitMs, 2000, 100, 20_000, true);
  const sanitizedConfig = {
    foreperiodMinMs: numberInRange(config.foreperiodMinMs, 1500, 100, 60_000, true),
    foreperiodMaxMs: numberInRange(config.foreperiodMaxMs, 5000, 100, 60_000, true),
    limitMs,
    targetTrials,
    fakeRatio: numberInRange(config.fakeRatio, 0.25, 0, 1),
    seedSequence: Array.isArray(config.seedSequence)
      ? config.seedSequence
          .filter((value) => typeof value === "number" && Number.isFinite(value))
          .map((value) => numberInRange(value, 1500, 0, 60_000, true))
          .slice(0, 200)
      : [],
    kindSequence: Array.isArray(config.kindSequence)
      ? config.kindSequence.filter((kind) => kind === "real" || kind === "fake").slice(0, 200)
      : [],
    // その回が「ずっとあそぶ」だったか（scan 側と同じ意味）。
    endless: config.endless === true,
    endlessProtocolVersion: stringOr(config.endlessProtocolVersion) || null,
    // そくてい／れんしゅうのどちらの回か（src/lib/difficultyMode.js）。
    // sanitize が落とすと、再読み込みしただけで測定条件が消える——
    // visualGuidance を落としていたときと同じ穴なので、ここで必ず保持する。
    difficultyMode: enumOr(config.difficultyMode, DIFFICULTY_MODES, "practice"),
    // 演出の強さ（src/lib/fx/）。れんしゅうの回は、当たったときの星や紙吹雪が
    // 成績に効きうるので、実際に効いていた強さを残す。この列を持たない古い記録は
    // 演出エンジンが無かった頃のもので、null（分からない）のまま。
    fxLevel: enumOr(config.fxLevel, FX_LEVELS, null),
    // 見え方の版（art/craneWorldArt.js・art/fishingWorldArt.js）。落とすと再読み込みで
    // 消え、絵が変わる前後の回を分けられない。持たない古い記録は null（分からない）。
    artVersion: sanitizeArtVersion(config.artVersion),
    // 押す合図の音色（audio.js の CUE_TIMBRES）。れんしゅうの回は bright のことがある
    // （2026-10-21 から）。落とすと再読み込みで消え、音色の違う回を分けられない。
    // この列を持たない古い記録は null（その頃はいつも sine だったが、推測で埋めない）。
    cueTimbre: enumOr(config.cueTimbre, CUE_TIMBRES, null),
    // 成立確認の状態（src/lib/readinessCheck.js）。met / overridden / n/a。
    measurementReadiness: enumOr(config.measurementReadiness, READINESS_STATES, "n/a"),
    // 押せば必ず当たる回か（difficultyMode.js の resolveSureHit）。持たない古い記録は false。
    sureHit: config.sureHit === true,
  };
  const rawTrials = Array.isArray(session.trials) ? session.trials : null;
  // 受付時間は試行ごとに違いうる（エンドレスでは試行とともに短くなる。
  // games/fishing.js の endlessLimitMs）。以前は config の値を全試行へ
  // 上書きしていたので、試行ごとに変えた回は再判定が食い違い、行がまるごと
  // 落ちていた（sanitizeReactionTrial は判定が合わない行を null にする）。
  // 試行が自分の値を持っていればそれを使い、無い古い記録だけ config で補う。
  const withLimit =
    rawTrials?.map((trial) => {
      if (!isRecord(trial)) return trial;
      const trialLimitMs =
        typeof trial.limitMs === "number" && Number.isFinite(trial.limitMs) && trial.limitMs > 0
          ? trial.limitMs
          : limitMs;
      return { ...trial, limitMs: trialLimitMs };
    }) || [];
  const slots = withLimit.map((trial, index) => sanitizeReactionTrial(trial, index));
  const trials = slots.filter(Boolean).slice(0, MAX_TRIALS_PER_SESSION);
  const completedNormally =
    session.finished === true &&
    session.aborted === false &&
    rawTrials !== null &&
    rawTrials.length <= MAX_TRIALS_PER_SESSION &&
    slots.every(Boolean) &&
    trials.length === targetTrials;
  return {
    sessionId: stringOr(session.sessionId, "unknown"),
    taskType: "rt",
    gameId: session.gameId,
    participantId: stringOr(session.participantId),
    startedAtIso: isoStringOr(session.startedAtIso, ""),
    // その回が終わった時刻（games/gameHost.js の persistSession が押す）。
    // 終端を立てないまま消えた回は null のまま残す。
    endedAtIso: isoStringOr(session.endedAtIso, "") || null,
    // その回がどう終わったか。エンドレスでは「続いた回数」が主要指標に
    // なるので、同じ数でも失敗・支援者の停止・上限到達で意味が違う。
    // 記録の無い回は null（「分からない」と「予定どおり終わった」は違う）。
    endReason: enumOr(session.endReason, END_REASONS, null),
    aborted: !completedNormally,
    finished: completedNormally,
    config: sanitizedConfig,
    device: sanitizeDevice(session.device),
    trials,
    summary: summarizeReactionTrials(trials),
  };
}

function inferredTaskType(session) {
  if (TASK_TYPES.has(session?.taskType)) return session.taskType;
  if (session?.gameId === "gonogo") return "gonogo";
  if (RHYTHM_GAME_IDS.has(session?.gameId)) return "sms";
  if (SLOT_GAME_IDS.has(session?.gameId)) return "slot";
  if (SCAN_GAME_IDS.has(session?.gameId)) return "scan";
  if (RT_GAME_IDS.has(session?.gameId)) return "rt";
  return null;
}

function sanitizeSession(session) {
  const taskType = inferredTaskType(session);
  if (taskType === "sms" || taskType === "gonogo") {
    return sanitizeRhythmSession(session, taskType);
  }
  if (taskType === "slot") return sanitizeSlotSession(session);
  if (taskType === "scan") return sanitizeScanSession(session);
  if (taskType === "rt") return sanitizeReactionSession(session);
  return null;
}

function sanitizeSessions(currentSessions, legacyRhythmSessions) {
  const candidates = [
    ...(Array.isArray(currentSessions) ? currentSessions : []),
    ...(Array.isArray(legacyRhythmSessions) ? legacyRhythmSessions : []),
  ];
  const seen = new Set();
  return candidates
    .map(sanitizeSession)
    .filter((session) => {
      if (!session || seen.has(session.sessionId)) return false;
      seen.add(session.sessionId);
      return true;
    })
    .slice(-MAX_SESSIONS);
}

/** defaultState の深いコピーを返す。 */
export function cloneDefaultState() {
  return JSON.parse(JSON.stringify(defaultState));
}

/**
 * JSONから復元した値を、現在のstateスキーマへ防御的に正規化する。
 *
 * 欠落キーを補うだけでなく、画面分岐に使う列挙値、タイマー/配列添字に使う
 * 数値範囲、描画時に配列として扱う入れ子を検証する。未知のキーは保存状態へ
 * 持ち込まず、壊れた1項目だけを既定値へ戻すことで他の有効データは維持する。
 */
export function sanitizeState(candidate) {
  const fallback = cloneDefaultState();
  if (!isRecord(candidate)) return fallback;

  // 前の段階の速さで保存された設定は、ここで今の段階へ移す（timingLevels.js。1回だけ）。
  const settings = migrateTimingLevels(isRecord(candidate.settings) ? candidate.settings : {});
  const switchControlMode = booleanOr(
    settings.switchControlMode,
    fallback.settings.switchControlMode
  );
  const operation = isRecord(candidate.operation) ? candidate.operation : {};
  const evaluation = isRecord(candidate.evaluation) ? candidate.evaluation : {};
  const research = isRecord(candidate.research) ? candidate.research : {};
  const readiness = isRecord(research.readiness) ? research.readiness : {};
  const arcade = isRecord(candidate.arcade) ? candidate.arcade : {};
  const rhythm = isRecord(candidate.rhythm) ? candidate.rhythm : {};

  const operationTrials = numberInRange(
    operation.trials,
    fallback.operation.trials,
    0,
    MAX_COUNTER_VALUE,
    true
  );
  const sessionStartedAt = isoStringOr(evaluation.sessionStartedAt, null);
  const isActive =
    booleanOr(evaluation.isActive, fallback.evaluation.isActive) && Boolean(sessionStartedAt);

  return {
    currentView: enumOr(candidate.currentView, visibleViews, fallback.currentView),
    activeSwitchModule: enumOr(
      candidate.activeSwitchModule,
      SWITCH_MODULE_IDS,
      fallback.activeSwitchModule
    ),
    switchStep: numberInRange(
      candidate.switchStep,
      fallback.switchStep,
      0,
      MAX_COUNTER_VALUE,
      true
    ),
    hitCount: numberInRange(candidate.hitCount, fallback.hitCount, 0, MAX_COUNTER_VALUE, true),
    hitTimes: sanitizeNumberArray(candidate.hitTimes, {
      min: 0,
      max: MAX_COUNTER_VALUE,
      limit: 1_000,
    }),
    matchingIndex: numberInRange(
      candidate.matchingIndex,
      fallback.matchingIndex,
      0,
      Math.max(0, matchingTasks.length - 1),
      true
    ),
    letterIndex: numberInRange(
      candidate.letterIndex,
      fallback.letterIndex,
      0,
      Math.max(0, letterTasks.length - 1),
      true
    ),
    currentPhrase: stringOr(candidate.currentPhrase, fallback.currentPhrase),
    currentCategory: enumOr(
      candidate.currentCategory,
      PHRASE_CATEGORIES,
      fallback.currentCategory
    ),
    operation: {
      mode: enumOr(operation.mode, OPERATION_MODE_IDS, fallback.operation.mode),
      itemIndex: numberInRange(
        operation.itemIndex,
        fallback.operation.itemIndex,
        0,
        Math.max(0, operationItemTasks.length - 1),
        true
      ),
      pointIndex: numberInRange(
        operation.pointIndex,
        fallback.operation.pointIndex,
        0,
        Math.max(0, operationPointTargets.length - 1),
        true
      ),
      pointPhase: enumOr(operation.pointPhase, POINT_PHASES, fallback.operation.pointPhase),
      pointStartedAt: nullableNumberInRange(
        operation.pointStartedAt,
        null,
        0,
        MAX_COUNTER_VALUE * 10_000,
        true
      ),
      selectedX: nullableNumberInRange(operation.selectedX, null, 0, 100),
      selectedY: nullableNumberInRange(operation.selectedY, null, 0, 100),
      dragPhase: enumOr(operation.dragPhase, DRAG_PHASES, fallback.operation.dragPhase),
      trials: operationTrials,
      successes: Math.min(
        operationTrials,
        numberInRange(
          operation.successes,
          fallback.operation.successes,
          0,
          MAX_COUNTER_VALUE,
          true
        )
      ),
      distances: sanitizeNumberArray(operation.distances, {
        min: 0,
        max: MAX_COUNTER_VALUE,
        limit: 40,
      }),
    },
    settings: {
      scanInterval: numberInRange(
        settings.scanInterval,
        fallback.settings.scanInterval,
        800,
        8000,
        true
      ),
      // Switch Controlへ委譲しているあいだは、自前走査との同時ONを
      // 保存データからも復元させない。二重走査は製品設定として不許可。
      autoScan: switchControlMode
        ? false
        : booleanOr(settings.autoScan, fallback.settings.autoScan),
      switchControlMode,
      speechEnabled: booleanOr(settings.speechEnabled, fallback.settings.speechEnabled),
      speechVolume:
        Math.round(
          numberInRange(settings.speechVolume, fallback.settings.speechVolume, 0.2, 1) * 10
        ) / 10,
      soundEnabled: booleanOr(settings.soundEnabled, fallback.settings.soundEnabled),
      largeText: booleanOr(settings.largeText, fallback.settings.largeText),
      highContrast: booleanOr(settings.highContrast, fallback.settings.highContrast),
      hideVisualTasks: booleanOr(
        settings.hideVisualTasks,
        fallback.settings.hideVisualTasks
      ),
      showScreenSwitch: booleanOr(settings.showScreenSwitch, fallback.settings.showScreenSwitch),
      scanFeedback: enumOr(settings.scanFeedback, SCAN_FEEDBACKS, fallback.settings.scanFeedback),
      speechVoice: enumOr(settings.speechVoice, SPEECH_VOICES, fallback.settings.speechVoice),
      fxLevel: enumOr(settings.fxLevel, FX_LEVELS, fallback.settings.fxLevel),
      practiceArts: sanitizePracticeArts(settings.practiceArts),
      playPrefs: sanitizePlayPrefs(settings.playPrefs),
      researcherMode: booleanOr(settings.researcherMode, fallback.settings.researcherMode),
      judgmentWindowMs: numberInRange(
        settings.judgmentWindowMs,
        fallback.settings.judgmentWindowMs,
        200,
        1500,
        true
      ),
      baselineOffsetMs: numberInRange(
        settings.baselineOffsetMs,
        fallback.settings.baselineOffsetMs,
        -MAX_BASELINE_OFFSET_MS,
        MAX_BASELINE_OFFSET_MS,
        true
      ),
      sureHit: booleanOr(settings.sureHit, fallback.settings.sureHit),
      rhythmBpm: nullableNumberInRange(settings.rhythmBpm, null, 10, 240, true),
      countInBeats: nullableNumberInRange(settings.countInBeats, null, 1, 16, true),
      targetBeats: nullableNumberInRange(settings.targetBeats, null, 1, 200, true),
      slotCycleMs: numberInRange(
        settings.slotCycleMs,
        fallback.settings.slotCycleMs,
        2800,
        30000,
        true
      ),
      slotToleranceMs: numberInRange(
        settings.slotToleranceMs,
        fallback.settings.slotToleranceMs,
        60,
        600,
        true
      ),
      slotL1Rounds: numberInRange(settings.slotL1Rounds, fallback.settings.slotL1Rounds, 3, 20, true),
      slotL2Rounds: numberInRange(settings.slotL2Rounds, fallback.settings.slotL2Rounds, 2, 12, true),
      // 範囲は sanitizeScanSession が config に許す幅（sweepMs 400〜10000 /
      // toleranceR 1〜50）の内側に収める。ここを外すと、設定どおりに遊んだ
      // セッションが保存時に別の値へ丸められて記録と食い違う。
      craneSweepMs: nullableNumberInRange(settings.craneSweepMs, null, 800, 24000, true),
      craneToleranceR: nullableNumberInRange(settings.craneToleranceR, null, 4, 40, true),
      fishingLimitMs: nullableNumberInRange(settings.fishingLimitMs, null, 800, 15000, true),
      craneTargetTrials: nullableNumberInRange(settings.craneTargetTrials, null, 3, 15, true),
      visualGuidance: booleanOr(settings.visualGuidance, fallback.settings.visualGuidance),
      difficultyMode: enumOr(
        settings.difficultyMode,
        DIFFICULTY_MODES,
        fallback.settings.difficultyMode
      ),
      // 設定は「いまどう表示するか」なので、選べる表記へ倒す。以前の
      // kanji / kana が保存された端末はここでルビ付き漢字になる。
      // セッション記録側（下の sanitize）は当時の値をそのまま残す——
      // あちらは「そのときどう表示していたか」という測定条件だから。
      textMode: enumOr(settings.textMode, SELECTABLE_TEXT_MODES, fallback.settings.textMode),
      craneAudioGuidance: booleanOr(
        settings.craneAudioGuidance,
        fallback.settings.craneAudioGuidance
      ),
      // 上の migrateTimingLevels で今の段階へ移したので、今の版を書く。
      timingLevels: TIMING_LEVELS_VERSION,
    },
    logs: Array.isArray(candidate.logs)
      ? candidate.logs.map(sanitizeLogEntry).filter(Boolean).slice(0, MAX_LOG_ENTRIES)
      : [],
    evaluation: {
      participantId: stringOr(evaluation.participantId, fallback.evaluation.participantId),
      condition: enumOr(
        evaluation.condition,
        EVALUATION_CONDITIONS,
        fallback.evaluation.condition
      ),
      isActive,
      // 終了後も直前セッションの開始・終了時刻は履歴表示/CSVの補助値として保持する。
      sessionStartedAt,
      sessionEndedAt: isoStringOr(evaluation.sessionEndedAt, null),
      activeTaskIndex: numberInRange(
        evaluation.activeTaskIndex,
        fallback.evaluation.activeTaskIndex,
        0,
        evaluationTasks.length,
        true
      ),
      taskStartedAt: isActive ? isoStringOr(evaluation.taskStartedAt, null) : null,
      taskInputs: numberInRange(
        evaluation.taskInputs,
        fallback.evaluation.taskInputs,
        0,
        MAX_COUNTER_VALUE,
        true
      ),
      taskMistakes: numberInRange(
        evaluation.taskMistakes,
        fallback.evaluation.taskMistakes,
        0,
        MAX_COUNTER_VALUE,
        true
      ),
      taskBacks: numberInRange(
        evaluation.taskBacks,
        fallback.evaluation.taskBacks,
        0,
        MAX_COUNTER_VALUE,
        true
      ),
      taskTimingMissed: numberInRange(
        evaluation.taskTimingMissed,
        fallback.evaluation.taskTimingMissed,
        0,
        MAX_COUNTER_VALUE,
        true
      ),
      taskTimingEarly: numberInRange(
        evaluation.taskTimingEarly,
        fallback.evaluation.taskTimingEarly,
        0,
        MAX_COUNTER_VALUE,
        true
      ),
      taskTimingLate: numberInRange(
        evaluation.taskTimingLate,
        fallback.evaluation.taskTimingLate,
        0,
        MAX_COUNTER_VALUE,
        true
      ),
      taskAssists: numberInRange(
        evaluation.taskAssists,
        fallback.evaluation.taskAssists,
        0,
        MAX_COUNTER_VALUE,
        true
      ),
      taskDistances: sanitizeNumberArray(evaluation.taskDistances, {
        min: 0,
        max: MAX_COUNTER_VALUE,
        limit: MAX_EVALUATION_DISTANCES,
      }),
      effortRating: numberInRange(
        evaluation.effortRating,
        fallback.evaluation.effortRating,
        1,
        5,
        true
      ),
      easeRating: numberInRange(
        evaluation.easeRating,
        fallback.evaluation.easeRating,
        1,
        5,
        true
      ),
      engagementRating: numberInRange(
        evaluation.engagementRating,
        fallback.evaluation.engagementRating,
        1,
        5,
        true
      ),
      observerNotes: stringOr(evaluation.observerNotes, fallback.evaluation.observerNotes),
      results: Array.isArray(evaluation.results)
        ? evaluation.results.map(sanitizeEvaluationResult).filter(Boolean).slice(-100)
        : [],
      completedSessions: Array.isArray(evaluation.completedSessions)
        ? evaluation.completedSessions
            .map(sanitizeCompletedSession)
            .filter(Boolean)
            .slice(0, MAX_EVALUATION_SESSIONS)
        : [],
    },
    research: {
      conditionProfile: enumOr(
        research.conditionProfile,
        RESEARCH_PROFILE_IDS,
        fallback.research.conditionProfile
      ),
      environment: enumOr(
        research.environment,
        RESEARCH_ENVIRONMENTS,
        fallback.research.environment
      ),
      deploymentNotes: stringOr(research.deploymentNotes, fallback.research.deploymentNotes),
      readiness: readinessItems.reduce((items, item) => {
        items[item.id] = booleanOr(readiness[item.id], fallback.research.readiness[item.id]);
        return items;
      }, {}),
    },
    party: sanitizeParty(candidate.party),
    playRecords: sanitizePlayRecords(candidate.playRecords),
    arcade: {
      medals: numberInRange(
        arcade.medals,
        fallback.arcade.medals,
        0,
        MAX_COUNTER_VALUE,
        true
      ),
      history: Array.isArray(arcade.history)
        ? arcade.history
            .filter((entry) => isRecord(entry))
            .map((entry) => ({
              at: isoStringOr(entry.at, ""),
              gameId: stringOr(entry.gameId),
              medalsAdded: numberInRange(entry.medalsAdded, 0, 0, MAX_COUNTER_VALUE, true),
            }))
            .slice(-MAX_ARCADE_HISTORY)
        : [],
    },
    sessions: sanitizeSessions(candidate.sessions, rhythm.sessions),
    rhythm: {
      // 旧v3データは上の sessions へ移送済み。キー自体は切り戻し用に残す。
      sessions: [],
    },
  };
}

/** localStorage の生値を読み、JSON として壊れていれば null を返す。 */
function readLegacyState(key) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * 旧 settings から、現行 defaultState.settings に「同名キーのみ」を写す。
 * v1 の inputLockMs / buttonScale のように v3 に対応先がないキーは無視する
 * （detailed-design.md §9.5 手順3）。
 */
function migrateSettingsKeys(sourceSettings) {
  if (!isRecord(sourceSettings)) return {};
  const migrated = {};
  Object.keys(defaultState.settings).forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(sourceSettings, key)) {
      migrated[key] = sourceSettings[key];
    }
  });
  return migrated;
}

/**
 * v1（App.svelte モノリス版）のログ1件を v3 のログ形状へ写す。
 * v1 は時刻キーが `at`（v3 は `time`）で、`view` を持たないなど形が異なるため、
 * そのまま複製すると views/log.js の formatTime(entry.time) 等が
 * undefined を渡されて壊れる。ここで安全な形へ正規化する。
 */
function migrateLegacyLogEntryV1(entry) {
  return {
    time: typeof entry?.at === "string" ? entry.at : new Date().toISOString(),
    view: "legacy-v1",
    type: typeof entry?.type === "string" ? entry.type : "legacy",
    label: typeof entry?.label === "string" ? entry.label : "",
    success: entry?.success,
  };
}

/**
 * v4 が空のときに、v3 → v2 → v1 の順で旧保存を読む。v3はセッションも保持する
 * （detailed-design.md §9.5）。移行できるのは settings（同名キーのみ）・logs・
 * evaluation（v2 のみ保有、participantId・completedSessions 等）まで。
 * v1 の metrics 構造は v3 に対応先がないため移行しない。移行元・移行範囲は
 * logs の先頭に記録する（旧キー自体は削除しない）。
 * @returns {object|null} 移行後の state。移行元が1つも無ければ null。
 */
function migrateLegacyState() {
  const v2 = readLegacyState(legacyStorageKeyV2);
  const v3 = readLegacyState(legacyStorageKeyV3);
  if (v3) {
    const migrated = sanitizeState(v3);
    migrated.logs.unshift({
      time: new Date().toISOString(),
      view: "system",
      type: "migration",
      label: `旧保存(${legacyStorageKeyV3})からv4へ移行しました。`,
      success: true,
    });
    return sanitizeState(migrated);
  }

  if (v2) {
    const migrated = cloneDefaultState();
    migrated.settings = { ...migrated.settings, ...migrateSettingsKeys(v2.settings) };
    migrated.logs = Array.isArray(v2.logs) ? v2.logs.slice(0, MAX_LOG_ENTRIES - 1) : [];
    if (isRecord(v2.evaluation)) {
      migrated.evaluation = {
        ...migrated.evaluation,
        ...v2.evaluation,
        results: Array.isArray(v2.evaluation.results) ? v2.evaluation.results : [],
        completedSessions: Array.isArray(v2.evaluation.completedSessions)
          ? v2.evaluation.completedSessions
          : [],
      };
    }
    migrated.logs.unshift({
      time: new Date().toISOString(),
      view: "system",
      type: "migration",
      label: `旧保存(${legacyStorageKeyV2})から移行しました（settings/logs/evaluationのみ）。`,
      success: true,
    });
    return sanitizeState(migrated);
  }

  const v1 = readLegacyState(legacyStorageKeyV1);
  if (v1) {
    const migrated = cloneDefaultState();
    migrated.settings = { ...migrated.settings, ...migrateSettingsKeys(v1.settings) };
    migrated.logs = Array.isArray(v1.logs)
      ? v1.logs.slice(0, MAX_LOG_ENTRIES - 1).map(migrateLegacyLogEntryV1)
      : [];
    // v1 から移行・metrics は引き継ぎ対象外（v3 に対応するスキーマがないため）。
    migrated.logs.unshift({
      time: new Date().toISOString(),
      view: "system",
      type: "migration",
      label: `旧保存(${legacyStorageKeyV1})から移行しました。metricsは引き継ぎ対象外です。`,
      success: true,
    });
    return sanitizeState(migrated);
  }

  return null;
}

/**
 * localStorage から状態を読み込む。
 * 保存形式の差分（古い保存・欠落キー）は defaultState とマージして吸収する。
 * v4 キーが空の場合は v3 → v2 → v1 の順で旧保存からの移行を試みる（§9.5）。
 */
export function loadState() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return migrateLegacyState() || cloneDefaultState();
    const parsed = JSON.parse(raw);
    return sanitizeState(parsed);
  } catch {
    return cloneDefaultState();
  }
}

/**
 * 保存関数を生成する。
 * @param {object} state - 保存対象の状態（参照を保持する）
 * @param {(error: Error) => void} [onError] - 連続する保存失敗の「初回のみ」呼ばれる通知
 * @returns {() => boolean} saveState - 保存成功なら true、失敗なら false
 */
export function createStateSaver(state, onError) {
  let notified = false;
  let notificationVersion = 0;
  return function saveState() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      // 一度保存できた後に再び失敗した場合は、新しい障害として再通知する。
      notified = false;
      notificationVersion += 1;
      return true;
    } catch (error) {
      // 旧実装ではここで例外がそのまま伝播し、以降の描画処理が
      // 中断される可能性があった（localStorage黙落ち問題）。
      console.error("[neuro] 状態の保存に失敗しました", error);
      if (!notified) {
        notified = true;
        const version = ++notificationVersion;
        // 多くの呼び出し元は save() 直後に成功メッセージをannounceする。
        // 同期通知だと保存失敗が即座に上書きされるため、現在のイベント処理が
        // 終わった直後に通知する。後続saveが成功済みなら通知は取り消す。
        queueMicrotask(() => {
          if (!notified || version !== notificationVersion) return;
          try {
            onError?.(error);
          } catch (notificationError) {
            // 通知UI側の例外でも、呼び出し元の描画や入力処理を止めない。
            console.error("[neuro] 保存失敗の通知処理に失敗しました", notificationError);
          }
        });
      }
      return false;
    }
  };
}
