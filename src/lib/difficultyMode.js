// =====================================================================
// difficultyMode.js — 「そくてい（研究）」と「れんしゅう（訓練）」の切り分け
//
// なぜ要るか: 支援者が触れるつまみ（テンポ・拍数・つかめる広さ・画面の
// 手がかり・通過音）は、どれも測っているものを変えうる。これまではすべてが
// 同じ設定面に並んでいて、研究として測る回とふだんの訓練の回が、同じ場所から
// 無数の組合せで作られていた。
//
// 条件を1つずつ記録する方式には限界がある。条件が増えるほど層別すべき
// セルが増え、少ない参加者では空のセルばかりになる。「記録した」ことは
// 「交絡が無い」ことを意味しない。
//
// なので、条件の束に名前を付けて2つに畳む。
//
//   そくてい（measure）… 測るための回。パラメータは protocol 固定で支援者は
//     変更できない。画面の手がかりも通過音もアシストも無し。回どうしを
//     そのまま比較でき、参加者間でも同じ条件になる。
//   れんしゅう（practice）… ふだん遊ぶ回。支援者が利用者に合わせて自由に
//     調整でき、手がかりもアシストも使える。上達のための回。
//
// どちらだったかは session.config.difficultyMode に残し、CSVにも出す。
// 解析では、まず difficultyMode === "measure" だけを見ればよい——これが
// 「主要測定の条件を固定する」ということ。
//
// DOM に触れない純粋関数として置いてある。ここの線引きは画面を見ても
// 分からず、壊れても両方の回が普通に遊べてしまう。
// =====================================================================

/** 既定は「れんしゅう」。ふだん使うのは訓練で、測定は支援者が意図して選ぶ。 */
export const DEFAULT_DIFFICULTY_MODE = "practice";

export const DIFFICULTY_MODES = new Set(["measure", "practice"]);

/**
 * そくていの protocol 値。
 *
 * ここが「主要測定の条件」そのもの。支援者の設定より優先し、変更できない。
 * 値は content.js の rhythmPresets / cranePresets と同じものを出発点にして
 * いるが、**わざと別に持っている**——プリセット側を訓練の都合で調整したとき
 * に、測定の条件まで一緒に動いてしまわないようにするため。
 *
 * 変えるときは、それまでに取ったデータと比較できなくなることを承知で変える。
 */
export const MEASUREMENT_PROTOCOL = {
  rhythm: {
    "rhythm-l1": { bpm: 40, countInBeats: 3, targetBeats: 10 },
    "rhythm-l2": { bpm: 60, countInBeats: 4, targetBeats: 20 },
    gonogo: { bpm: 50, countInBeats: 3, targetBeats: 20 },
    // calibration は元から protocol 固定（PROTOCOL_LOCKED_GAME_IDS）なので
    // ここには置かない。二重に持つと食い違う。
  },
  slot: {
    "slot-l1": { cycleMs: 3200, toleranceMs: 220, rounds: 8, seed: "slot-measure-01" },
    "slot-l2": { cycleMs: 3200, toleranceMs: 220, rounds: 4, seed: "slot-measure-01" },
  },
  crane: { sweepMs: 2200, toleranceR: 15, targetTrials: 5 },
  // さかなつりは、アタリが続く長さ（受付時間）だけを支援者が変えられる。測定では固定。
  fishing: {
    fishing: { limitMs: 2000 },
    "fishing-gonogo": { limitMs: 2000 },
  },
};

/**
 * 押せば必ず当たる回の、アームの「つかめる広さ」（床の上の半径）。
 *
 * つかめるのは、ねらいからの距離が この半分まで（games/pointing.js の graspOutcome）。
 * 床は 0〜100 の正方形で、いちばん遠い2点の距離は対角の約 141.4。半分の 150 がそれより
 * 大きいので、どこで止めても「つかんだ」になる。
 */
export const SURE_HIT_CRANE_TOLERANCE_R = 300;

/**
 * 押せば必ず当たる回の、高い音だけの判定の窓（拍の前後、ミリ秒）。
 *
 * 拍と拍のあいだの ちょうど半分。となりの拍の窓と すきまなく つながるので、どこで押しても
 * いちばん近い拍に入る（ふだんは 拍の間隔の 45% まで。games/judge.js の
 * computeEffectiveWindowMs）。あわせて、この回は押さない合図（低い音）を出さない
 * （games/rhythm.js の resolveParams が goRatio を 1 にする）。
 */
export function sureHitRhythmWindowMs(bpm) {
  return 60000 / bpm / 2;
}

/**
 * 押せば必ず当たる回の、さかなつりの数値。
 *
 *   foreperiodMs … 魚が寄ってくる時間。短く、そろえる（ふだんは 1.8〜4.2 秒の ばらばら）。
 *                   寄ってくる途中の押しは、この回では数えない（games/fishing.js）。
 *   limitMs      … アタリが続く長さ。記録に残せる いちばん長い値（state.js の sanitize の上限）。
 *                   食いついた魚は、押すまで10秒 待つ。
 *   fishCount    … 1回に来る魚の数（ふだんは 60 秒ぶん）。釣ったら すぐ次の魚が来るので、
 *                   時間ではなく数で決める。
 * あわせて、押さない合図（長靴）は出さない（fakeRatio 0）。
 */
export const SURE_HIT_FISHING = Object.freeze({ foreperiodMs: 900, limitMs: 10_000, fishCount: 10 });

/** 設定値から、いまどちらの回かを決める。 */
export function resolveDifficultyMode(settings) {
  const mode = settings?.difficultyMode;
  return DIFFICULTY_MODES.has(mode) ? mode : DEFAULT_DIFFICULTY_MODE;
}

/** 押す合図の音色を、れんしゅうの回だけ bright にする遊び（音で押す遊び）。 */
const BRIGHT_CUE_GAMES = new Set(["gonogo", "fishing", "fishing-gonogo"]);

/**
 * 押す合図（高い音）の音色（audio.js の CUE_TIMBRES）。そくていの回は、いつも sine
 * （前からの合図のまま。docs/rules/measurement-invariance.md）。
 */
export function cueTimbreFor(gameId, settings) {
  return BRIGHT_CUE_GAMES.has(gameId) && resolveDifficultyMode(settings) !== "measure" ? "bright" : "sine";
}

/**
 * 「押せば必ず当たる」（settings.sureHit）を入れてある遊び。
 *
 * 2026-11-04 に訪問先の学校で頼まれた。「どの遊びも、押したら必ず当たりになる段階が
 * ほしい」——押すことはできるが、時刻を合わせるのは まだ難しい人のための段階。
 * 判定の式は変えず、当たりの広さなどの数値を、どこで押しても当たる大きさにする
 * （それぞれの resolve…Difficulty）。数値だけで届かないところ（合図の前に押した、など）は
 * 遊びの側で扱う。押した時刻・位置などの生の値は、そのまま記録する。
 *
 * 設定画面と「この遊びの設定」に出す遊びも、ここから引く（settingDefinitions.js の inGame）。
 */
export const SURE_HIT_GAMES = Object.freeze([
  "slot-l1",
  "slot-l2",
  "crane",
  "baseball",
  "gonogo",
  "fishing",
  "fishing-gonogo",
]);

/**
 * 押せば必ず当たる回のあいだ、効かなくなる設定（当たりの広さ・長さ。この回は決まった広い値で走る）。
 * 設定の画面と「この遊びの設定」は、オンのあいだ これらを使えなくして、理由を出す
 * （効かない操作子を黙って置かない。docs/rules/supporter-settings.md）。
 */
export const SURE_HIT_OVERRIDDEN_SETTINGS = Object.freeze(["slotToleranceMs", "craneToleranceR", "fishingLimitMs"]);

/**
 * その回を「押せば必ず当たる」で走らせるか。
 *
 * そくていの回では必ず false（MUST）。そくていは protocol の値で走ることが条件そのもの。
 * どちらだったかは session.config.sureHit に残し、CSV にも出す
 * （docs/rules/measurement-invariance.md の「記録」）。
 */
export function resolveSureHit(gameId, settings) {
  return SURE_HIT_GAMES.includes(gameId) && !isMeasurementMode(settings) && settings?.sureHit === true;
}

/**
 * 「エンドレス」の回か。
 *
 * 決まった回数・決まった時間で終わらず、続けるほど難しくなる。終わりは
 * 支援者が「おわる」を押したとき（または上限に届いたとき）。
 *
 * 選ぶのは**あそびの入口**（ホームのコーナー）であって支援者の設定ではない。
 * 利用者が自分で選ぶ遊び方なので、支援者メニューのつまみとして置くと、
 * 選んだ本人からは何が変わったのか見えないまま挙動だけが変わる。
 *
 * そくていでは必ず false に解決する（MUST）。そくていは protocol で試行数と
 * パラメータを固定することが条件そのもので、難度が回の途中で動くと、回どうし
 * どころか同じ回の中の試行すら同じ条件でなくなる。エンドレスの入口は
 * そくていモード中はホームに出さないが、二重防御としてここでも落とす。
 *
 * 上限はある（各ゲームの ENDLESS_MAX_TRIALS）。state.js の検証範囲が
 * targetTrials を scan=100 / rt=200 で切るので、そこを超えて記録すると
 * 再読み込みで「完走していない回」に倒れる。無限に見せて記録が壊れるより、
 * 上限で終わるほうがよい。
 *
 * @param {object} settings state.settings
 * @param {boolean} requested ゲームの入口から渡された希望（gameHost.launch）
 */
export function resolveEndlessMode(settings, requested) {
  if (isMeasurementMode(settings)) return false;
  return requested === true;
}

/**
 * エンドレスの難度の上げ方の版。
 *
 * 傾斜の定数（何試行ごとに何%か、下限をどこに置くか）は、そのままその回の
 * プロトコル。ところが記録に残っていたのは `endless: true` だけだったので、
 * 定数を変えると変更前後の回が見分けられなくなる——実際に 2026-08-29 に
 * 下限の当て方を直しており、その前後で難度の上がり方が違う。
 *
 * 版を上げるのは「同じ版どうしなら比較してよい」という約束を壊すときだけ。
 * 見た目や文言だけを直したときは上げない。
 *
 *   endless-v1 … 初版。下限を Math.max だけで当てていたため、下限より
 *                厳しい設定から始めた回が易化していた（欠陥あり）。
 *   endless-v2 … 始めた条件より易しくしないことを保証（2026-08-29）。
 */
export const ENDLESS_PROTOCOL_VERSION = "endless-v2";

/**
 * エンドレスで、いま何段目の難度か。
 *
 * 上げ方は「一定の試行数ごとに1段」。連続で成功したら上げる、という
 * 出来高制にはしない——上達したから上がったのか、たまたま当たったから
 * 上がったのかが記録から分けられなくなる。試行数で上がるなら、何試行目が
 * どの段だったかは後から必ず言える（試行ごとに実際に適用した値を記録して
 * あるので、解析側は段を数え直さなくてよい）。
 *
 * @param {number} trialIndex 0始まり
 * @param {number} trialsPerStep 1段あたりの試行数
 * @param {number} maxStep 最大段数（これ以上は上げない）
 */
export function endlessDifficultyStep(trialIndex, trialsPerStep, maxStep) {
  if (!(trialsPerStep > 0) || !(maxStep > 0)) return 0;
  const index = Number.isFinite(trialIndex) && trialIndex > 0 ? Math.floor(trialIndex) : 0;
  return Math.min(maxStep, Math.floor(index / trialsPerStep));
}

/** そくていの回か。支援者のつまみを効かせてよいかの判断はすべてこれで引く。 */
export function isMeasurementMode(settings) {
  return resolveDifficultyMode(settings) === "measure";
}

/**
 * リズム系の実効パラメータ。
 *
 * そくていでは protocol 固定。れんしゅうでは支援者の設定 → あそびごとの
 * 既定、の順で解決する（従来の優先順位をそのまま残す）。
 *
 * @param {string} gameId
 * @param {object} settings state.settings
 * @param {object} preset content.js の rhythmPresets[gameId]
 * @returns {{bpm:number, countInBeats:number, targetBeats:number}}
 */
export function resolveRhythmDifficulty(gameId, settings, preset) {
  const protocolValues = MEASUREMENT_PROTOCOL.rhythm[gameId];
  if (isMeasurementMode(settings) && protocolValues) {
    return { ...protocolValues };
  }
  return {
    bpm: settings?.rhythmBpm ?? preset.bpm,
    countInBeats: settings?.countInBeats ?? preset.countInBeats,
    targetBeats: settings?.targetBeats ?? preset.targetBeats,
  };
}

/**
 * スロット型課題の実効パラメータ。測定ではslot-v1を固定し、練習だけを調整可能にする。
 * 許容幅は常に絵柄間隔の半分以内へ収め、隣の絵柄なのにhitになる条件を作らない。
 */
export function resolveSlotDifficulty(gameId, settings, preset, practiceSeed) {
  const protocolValues = MEASUREMENT_PROTOCOL.slot[gameId];
  const measuring = isMeasurementMode(settings);
  const cycleMs = measuring
    ? protocolValues.cycleMs
    : settings?.slotCycleMs ?? preset.cycleMs;
  const requestedToleranceMs = measuring
    ? protocolValues.toleranceMs
    : settings?.slotToleranceMs ?? preset.toleranceMs;
  const roundsKey = gameId === "slot-l2" ? "slotL2Rounds" : "slotL1Rounds";
  const rounds = measuring
    ? protocolValues.rounds
    : settings?.[roundsKey] ?? preset.rounds;
  const maximumUnambiguousTolerance = cycleMs / (preset.symbolCount * 2);
  // れんしゅうの回は、「合った」にする広さを速さに合わせて広げる。設定の広さ（ミリ秒）は、ふつうの速さ
  // （preset.cycleMs）での広さ。ミリ秒のまま使うと、1周を遅くするほど、絵1つぶんに対する広さが狭く
  // なる（1周 24 秒では ふつうの 1/5 で、枠の真ん中あたりに止めても外れになる）。ふつうより遅いとき
  // だけ、1周の長さに比例させる（ボールを打つ遊びの pitchScale と同じ考え方）。ふつうより速いときは、
  // 設定のミリ秒のまま。そくていの回は protocol の値のまま（広げない）。記録の config.toleranceMs には、
  // 広げたあとの値が残る（games/slotState.js の sanitize の上限は、下の「取り違えない上限」と同じ式）。
  const slowScale = measuring ? 1 : Math.max(1, cycleMs / preset.cycleMs);
  const scaledToleranceMs = Math.round(requestedToleranceMs * slowScale);
  // 押せば必ず当たる回: 「合った」にする広さを1周ぶんにする。目標の絵は1周に1回 通るので、
  // どこで押しても、いちばん近い通過から1周より離れない（最初の通過の前に押しても同じ）。
  // となりの絵と取り違えない上限は、この回だけ外す（games/slotJudge.js の wideTolerance）。
  const sureHit = resolveSureHit(gameId, settings);
  return {
    ...preset,
    cycleMs,
    toleranceMs: sureHit ? cycleMs : Math.min(scaledToleranceMs, maximumUnambiguousTolerance),
    rounds,
    seed: measuring ? protocolValues.seed : practiceSeed,
    sureHit,
  };
}

/**
 * UFOキャッチャーの実効パラメータ。
 *
 * そくていでは protocol 固定に加えてアシストも切る。連続失敗で許容半径が
 * 広がる仕組みは訓練としては正しいが、測定では「同じ課題を解いた回」で
 * なくなる——同じセッションの中でも試行ごとに難度が変わってしまう。
 */
export function resolveCraneDifficulty(settings, preset) {
  if (isMeasurementMode(settings)) {
    return {
      ...preset,
      ...MEASUREMENT_PROTOCOL.crane,
      // アシスト無し。assistMaxSteps を 0 にすると assistedToleranceR は
      // 常に素の toleranceR を返す（games/craneGeometry.js）。
      assistMaxSteps: 0,
      audioGuidance: false,
      sureHit: false,
    };
  }
  const sureHit = resolveSureHit("crane", settings);
  return {
    ...preset,
    sweepMs: settings?.craneSweepMs ?? preset.sweepMs,
    // 押せば必ず当たる回: つかめる広さを、床のどこで止めても届く大きさにする
    // （SURE_HIT_CRANE_TOLERANCE_R）。これ以上は広げないので、アシストも切る。
    toleranceR: sureHit ? SURE_HIT_CRANE_TOLERANCE_R : settings?.craneToleranceR ?? preset.toleranceR,
    ...(sureHit ? { assistMaxSteps: 0 } : {}),
    targetTrials: settings?.craneTargetTrials ?? preset.targetTrials,
    audioGuidance: settings?.craneAudioGuidance === true,
    sureHit,
  };
}

/**
 * さかなつりの実効パラメータ。
 *
 * れんしゅうの回だけ、アタリが続く長さ（食いついてから逃げるまで。limitMs）を
 * 支援者が変えられる（2026-09-27）。打ち合わせで「ゲームの中で、速いねと
 * 思ったら その場で調整したい」と言われ、リール・アーム・高い音だけには速さの
 * 設定があったが、さかなつりだけ何も変えられなかった。変えた値は試行ごとの
 * limitMs と session.config に残り、CSV にも出る（state.js / dataExport.js）。
 * そくていでは protocol 固定。
 */
export function resolveFishingDifficulty(gameId, settings, preset) {
  if (isMeasurementMode(settings)) {
    return { ...preset, ...MEASUREMENT_PROTOCOL.fishing[gameId], sureHit: false };
  }
  if (resolveSureHit(gameId, settings)) {
    const { foreperiodMs, limitMs, fishCount } = SURE_HIT_FISHING;
    return {
      ...preset,
      foreperiodMinMs: foreperiodMs,
      foreperiodMaxMs: foreperiodMs,
      // 魚は、寄ってくる時間いっぱいを使って糸まで来る。
      approachMs: foreperiodMs,
      limitMs,
      fakeRatio: 0,
      sessionMs: fishCount * (foreperiodMs + limitMs),
      sureHit: true,
    };
  }
  return { ...preset, limitMs: settings?.fishingLimitMs ?? preset.limitMs, sureHit: false };
}

/**
 * その回、画面から拍の手がかりを出してよいか。
 *
 * そくていでは支援者の設定に関わらず常に切る。手がかりを出した回は
 * 「聴覚キューへの同期」を測った回ではないので、測定の回に混ぜられない。
 */
export function allowsVisualGuidance(settings) {
  return !isMeasurementMode(settings) && settings?.visualGuidance === true;
}
