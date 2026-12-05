import assert from "node:assert/strict";
import { nextSlotPosition } from "../src/lib/games/slot.js";
import {
  SLOT_ENGINE_VERSION,
  SLOT_PROTOCOL_VERSION,
  createSeededSlotPlan,
  judgeSlotStop,
  nearestTargetPassMs,
  summarizeSlotTrials,
} from "../src/lib/games/slotJudge.js";
import { sanitizeSlotSession } from "../src/lib/games/slotState.js";
import { buildSlotCsvRows } from "../src/lib/slotCsv.js";
import { SLOT_ART_VERSION } from "../src/lib/art/slotWorldArt.js";
import { buildSessionLedgerRows } from "../src/lib/dataExport.js";
import { sanitizeState } from "../src/lib/state.js";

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

function makeSession({
  gameId = "slot-l2",
  rounds = 2,
  finished = true,
  aborted = false,
  cycleMs = 3200,
  toleranceMs = 220,
  difficultyMode = "measure",
  // ねらいの時刻から、どれだけずらして押すか。
  offsetMs = 0,
} = {}) {
  const reelCount = gameId === "slot-l2" ? 3 : 1;
  const seed = "slot-measure-01";
  const plan = createSeededSlotPlan({ seed, rounds, reelCount });
  const trials = [];

  plan.forEach((round, roundIndex) => {
    const reelStartMs = roundIndex * Math.max(20_000, cycleMs * 3);
    round.reels.forEach((reel, reelIndex) => {
      const activeStartMs = reelStartMs + reelIndex * 1100;
      let targetPassMs = nearestTargetPassMs({
        inputMs: activeStartMs,
        reelStartMs,
        cycleMs,
        symbolCount: reel.symbolOrder.length,
        initialPhase: reel.initialPhase,
        targetIndex: reel.targetIndex,
      });
      while (targetPassMs < activeStartMs) targetPassMs += cycleMs;
      const result = judgeSlotStop({
        inputMs: targetPassMs + offsetMs,
        reelStartMs,
        activeStartMs,
        cycleMs,
        toleranceMs,
        symbolOrder: reel.symbolOrder,
        targetSymbol: round.targetSymbol,
        initialPhase: reel.initialPhase,
      });
      trials.push({
        index: trials.length,
        roundIndex,
        reelIndex,
        targetSymbol: round.targetSymbol,
        targetIndex: result.targetIndex,
        symbolOrder: [...reel.symbolOrder],
        initialPhase: reel.initialPhase,
        reelStartMs,
        activeStartMs,
        inputMs: targetPassMs + offsetMs,
        timeoutAtMs: null,
        targetPassMs: result.targetPassMs,
        signedErrorMs: result.signedErrorMs,
        absoluteErrorMs: result.absoluteErrorMs,
        stoppedPhase: result.stoppedPhase,
        stoppedIndex: result.stoppedIndex,
        stoppedSymbol: result.stoppedSymbol,
        observedCycles: result.observedCycles,
        judgment: result.judgment,
        inputSource: "keyboard",
        ignoredDuplicateInputs: 0,
      });
    });
  });

  const config = {
    difficultyMode,
    reelCount,
    symbolCount: 6,
    cycleMs,
    toleranceMs,
    rounds,
    maxCyclesPerReel: 4,
    seed,
    visualGuidance: false,
    textMode: "ruby",
    measurementReadiness: "met",
  };
  return {
    sessionId: "slot-test-session",
    taskType: "slot",
    gameId,
    protocolVersion: SLOT_PROTOCOL_VERSION,
    engineVersion: SLOT_ENGINE_VERSION,
    participantId: "P001",
    startedAtIso: "2026-08-20T00:00:00.000Z",
    endedAtIso: "2026-08-20T00:01:00.000Z",
    aborted,
    finished,
    config,
    device: { viewportWidth: 1024, viewportHeight: 768, devicePixelRatio: 2, userAgent: "test" },
    trials,
    summary: summarizeSlotTrials(trials, { reelCount, completionTimeMs: 60_000, extraInputCount: 0 }),
  };
}

test("one input advances exactly one reel and never skips the sequence", () => {
  assert.deepEqual(
    nextSlotPosition({ roundIndex: 0, reelIndex: 0, reelCount: 3, rounds: 4 }),
    { roundIndex: 0, reelIndex: 1, roundComplete: false, sessionComplete: false }
  );
  assert.deepEqual(
    nextSlotPosition({ roundIndex: 0, reelIndex: 1, reelCount: 3, rounds: 4 }),
    { roundIndex: 0, reelIndex: 2, roundComplete: false, sessionComplete: false }
  );
});

test("the last reel starts the next round and the last round completes", () => {
  assert.deepEqual(
    nextSlotPosition({ roundIndex: 0, reelIndex: 2, reelCount: 3, rounds: 4 }),
    { roundIndex: 1, reelIndex: 0, roundComplete: true, sessionComplete: false }
  );
  assert.equal(
    nextSlotPosition({ roundIndex: 3, reelIndex: 2, reelCount: 3, rounds: 4 }).sessionComplete,
    true
  );
});

test("a valid completed slot session round-trips through the sanitizer", () => {
  const source = makeSession();
  const restored = sanitizeSlotSession(JSON.parse(JSON.stringify(source)));
  assert.equal(restored.finished, true);
  assert.equal(restored.aborted, false);
  assert.equal(restored.trials.length, 6);
  assert.equal(restored.summary.hits, 6);
  assert.equal(restored.protocolVersion, "slot-v1");
});

test("an invalid symbol removes only that trial and revokes completed status", () => {
  const source = makeSession();
  source.trials[2].symbolOrder[0] = "seven";
  const restored = sanitizeSlotSession(source);
  assert.equal(restored.trials.length, 5);
  assert.equal(restored.finished, false);
  assert.equal(restored.aborted, true);
});

test("invalid cycleMs is constrained and inconsistent trials cannot remain completed", () => {
  const source = makeSession();
  source.config.cycleMs = -100;
  const restored = sanitizeSlotSession(source);
  assert.equal(restored.config.cycleMs, 800);
  assert.equal(restored.finished, false);
  assert.ok(restored.trials.length < source.trials.length);
});

test("an interrupted session keeps valid rows but never becomes completed", () => {
  const source = makeSession({ finished: false, aborted: true });
  source.trials = source.trials.slice(0, 2);
  source.summary = summarizeSlotTrials(source.trials, {
    reelCount: 3,
    completionTimeMs: 12_000,
    extraInputCount: 1,
  });
  const restored = sanitizeSlotSession(source);
  assert.equal(restored.trials.length, 2);
  assert.equal(restored.finished, false);
  assert.equal(restored.aborted, true);
  assert.equal(restored.summary.trials, 2);
  assert.equal(restored.summary.extraInputCount, 1);
});

test("the shown reel cell size survives config -> sanitize -> CSV", () => {
  // 画面に出した1コマの高さ（games/slotFit.js）は刺激の大きさ。そくていの回でも、
  // 画面に入りきらないときは決まった大きさより小さくなる。sanitize が落とすと、
  // 再読み込みしただけで消える（このリポジトリで何度も踏んだ形）。
  const source = makeSession();
  source.config.reelCellPx = 62.7;
  source.trials.forEach((trial) => {
    trial.reelCellPx = 62.7;
  });
  // 途中で向きを変えると、そのあとの回は大きさが変わる。止めた1回ごとの値を出す。
  source.trials.at(-1).reelCellPx = 75.3;
  const restored = sanitizeSlotSession(JSON.parse(JSON.stringify(source)));
  assert.equal(restored.config.reelCellPx, 62.7);
  assert.equal(restored.trials.at(-1).reelCellPx, 75.3);
  const rows = buildSlotCsvRows([restored]);
  const cellIndex = rows[0].indexOf("reelCellPx");
  assert.ok(cellIndex >= 0);
  assert.ok(rows.slice(1, -1).every((row) => row[cellIndex] === 62.7));
  assert.equal(rows.at(-1)[cellIndex], 75.3);
  // 1回ごとの値を持たない記録は、回の始めの値で埋める。
  const startOnly = makeSession();
  startOnly.config.reelCellPx = 82;
  assert.ok(buildSlotCsvRows([sanitizeSlotSession(startOnly)]).slice(1).every((row) => row[cellIndex] === 82));
  // 無い値・おかしな値は null（分からない）。0 や負の値を大きさとして残さない。
  assert.equal(sanitizeSlotSession(makeSession()).config.reelCellPx, null);
  for (const bogus of [0, -5, Number.NaN, "94", 1e9]) {
    const session = makeSession();
    session.config.reelCellPx = bogus;
    assert.equal(sanitizeSlotSession(session).config.reelCellPx, null, `reelCellPx ${bogus}`);
  }
});

test("slot art version survives config -> reload -> slot CSV and ledger without retiring version 5", () => {
  // 絵だけの更新で、端末に残る版5の測定記録を解析の表から外さない。
  assert.equal(SLOT_ENGINE_VERSION, 5);
  const source = makeSession();
  source.config.artVersion = SLOT_ART_VERSION;
  const restored = sanitizeState(JSON.parse(JSON.stringify({ sessions: [source] }))).sessions[0];
  assert.equal(restored.config.artVersion, SLOT_ART_VERSION);
  assert.notEqual(restored.legacyVersion, true);
  assert.equal(restored.trials.length, source.trials.length);
  const rows = buildSlotCsvRows([restored]);
  const artIndex = rows[0].indexOf("artVersion");
  assert.ok(artIndex >= 0);
  assert.ok(rows.slice(1).every(row => row[artIndex] === SLOT_ART_VERSION));
  const ledger = buildSessionLedgerRows([restored]);
  const ledgerArt = ledger[0].indexOf("artVersion");
  assert.equal(ledger[1][ledgerArt], SLOT_ART_VERSION);

  const old = sanitizeSlotSession(makeSession());
  assert.equal(old.config.artVersion, null);
  assert.notEqual(old.legacyVersion, true);
  assert.equal(buildSlotCsvRows([old]).length, old.trials.length + 1);
  assert.ok(buildSlotCsvRows([old]).slice(1).every(row => row[artIndex] === ""));
  assert.equal(buildSessionLedgerRows([old])[1][ledgerArt], "");
  const invalid = makeSession();
  invalid.config.artVersion = "two";
  assert.equal(sanitizeSlotSession(invalid).config.artVersion, null);
});

test("a slow practice turn keeps its widened window through the sanitizer", () => {
  // れんしゅうの回は、1周がふつう（4.8秒）より遅い分だけ、当たりの幅を同じ割合で広げる
  // （difficultyMode.js の resolveSlotDifficulty。1周 24秒・広さ 0.22秒なら ±1100ms）。
  // 読み直しで 1周や幅を削ると、広い幅で当たった行が検算に通らず、回ごと「中断・試行 0」になる。
  // 2組目は、設定で作れるいちばん広い組（1周 30秒・広さ 0.6秒 → 上限の 1周÷12 = ±2500ms）。
  // 上限を少しだけ狭める変更（1周を 24秒まで、幅を 1周÷18 まで）も、ここで落ちる。
  const turns = [
    { cycleMs: 24_000, toleranceMs: 1100, offsetMs: 900 },
    { cycleMs: 30_000, toleranceMs: 2500, offsetMs: 2400 },
  ];
  for (const gameId of ["slot-l1", "slot-l2"]) {
    for (const { cycleMs, toleranceMs, offsetMs } of turns) {
      const name = `${gameId} 1周 ${cycleMs}ms`;
      const source = makeSession({ gameId, cycleMs, toleranceMs, difficultyMode: "practice", offsetMs });
      assert.ok(source.trials.every((trial) => trial.judgment === "hit" && trial.absoluteErrorMs === offsetMs), `${name}: ふつうの幅（±220ms）の外で当たっている`);
      const restored = sanitizeSlotSession(JSON.parse(JSON.stringify(source)));
      assert.equal(restored.config.cycleMs, cycleMs, `${name}: 1周`);
      assert.equal(restored.config.toleranceMs, toleranceMs, `${name}: 当たりの幅`);
      assert.equal(restored.finished, true, `${name}: 完走のまま`);
      assert.equal(restored.aborted, false, `${name}: 中断にしない`);
      assert.equal(restored.trials.length, source.trials.length, `${name}: 試行を捨てない`);
      assert.equal(restored.summary.hits, source.trials.length, `${name}: 当たりの数`);
    }
  }
});

test("artVersion preserves positive integers without clamping or rounding", () => {
  for (const value of [-1, 0, 1.8, "2", NaN, Infinity, null, undefined, 1, 1001]) {
    const session = makeSession();
    session.config.artVersion = value;
    assert.equal(sanitizeSlotSession(session).config.artVersion,
      Number.isInteger(value) && value >= 1 ? value : null);
  }
});

console.log(`\n${passed + failed} tests run, ${passed} passed, ${failed} failed.`);
if (failed) process.exit(1);
console.log("slot session tests passed");
