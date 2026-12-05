// 支援者の設定の定義（settingDefinitions.js）と、設定画面の決まり（settingsFields.js）。
//
// 同じ保存キーを、設定画面と遊びの中の「この遊びの設定」（games/gameSettings.js）の
// 2か所から変えられる。名前・範囲・「そくていで固定されるか」が片方だけ変わると、
// 画面どうしで食い違うか、sanitize が黙って別の値に丸める（記録と食い違う）。
// ここで、定義が sanitize・遊びの中の選択肢・そくていの値と合っていることを固定する。
//
//   node tests/settings-definitions.test.mjs

import assert from "node:assert/strict";
import { ATMOSPHERE_LEVELS } from "../src/lib/atmosphere.js";
import { slotPresets } from "../src/lib/content.js";
import { MEASUREMENT_PROTOCOL, resolveSlotDifficulty } from "../src/lib/difficultyMode.js";
import { GAME_SETTINGS } from "../src/lib/games/gameSettings.js";
import { SETTING_DEFINITIONS, protocolText } from "../src/lib/settingDefinitions.js";
import {
  PLAY_DETAILS,
  SETTINGS_FIELDS,
  SETTINGS_GROUPS,
  describeReset,
  describedByIds,
  fieldValue,
  formatFieldValue,
  resetPlan,
  settingPath,
  settingsField,
  settingsGroup,
  unavailableReason,
  usedValueNote,
} from "../src/lib/settingsFields.js";
import { defaultState, sanitizeState } from "../src/lib/state.js";
import { TIMING_LEVELS_VERSION } from "../src/lib/timingLevels.js";
import { say, supporterLang } from "../src/lib/supporterText.js";

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    console.log(`ok - ${name}`);
    passed += 1;
  } catch (error) {
    console.error(`not ok - ${name}`);
    console.error(error);
    failed += 1;
  }
}

/**
 * 設定1つだけを入れて読み込み直したときの値（state.js の sanitize を通す）。今の版で保存した
 * 設定として読む（版の無い保存は、前の速さの段階として timingLevels.js が移す。それは
 * tests/timing-levels.test.mjs が見る）。
 */
function sanitized(key, value) {
  return sanitizeState({ settings: { timingLevels: TIMING_LEVELS_VERSION, [key]: value } }).settings[key];
}

test("every field on the screen comes from the shared definitions, once", () => {
  const keys = SETTINGS_FIELDS.map((field) => field.key);
  assert.equal(new Set(keys).size, keys.length, "同じキーを2か所に置かない");
  assert.deepEqual([...keys].sort(), Object.keys(SETTING_DEFINITIONS).sort(), "定義と画面の項目が一致する");
  const ids = SETTINGS_FIELDS.map((field) => field.id);
  assert.equal(new Set(ids).size, ids.length, "DOM の id は重ならない");
  SETTINGS_FIELDS.forEach((field) => assert.ok(field.label && field.hint, `${field.key} に名前と説明がある`));
  // 8つ目は「押せば必ず当たる」（2026-11-24。訪問先で頼まれた段階なので、開いてすぐの所に置く）。
  assert.equal(SETTINGS_GROUPS[0].fields.length, 8, "よく使う設定は8つ（言語を含む）");
  assert.equal(SETTINGS_FIELDS.some((field) => field.key === "researcherMode"), false, "効かない研究者モードは画面に出さない");
});

test("range limits are the same as the ones sanitize keeps", () => {
  SETTINGS_FIELDS.filter((field) => field.type === "range").forEach((field) => {
    assert.equal(sanitized(field.key, field.min), field.min, `${field.key} の下限が保存で残る`);
    assert.equal(sanitized(field.key, field.max), field.max, `${field.key} の上限が保存で残る`);
    assert.notEqual(sanitized(field.key, field.min - field.step), field.min - field.step, `${field.key} の下限より下は残らない`);
    assert.notEqual(sanitized(field.key, field.max + field.step), field.max + field.step, `${field.key} の上限より上は残らない`);
  });
});

test("every select option survives sanitize, and the empty choice means null", () => {
  SETTINGS_FIELDS.filter((field) => field.type === "select").forEach((field) => {
    field.options.forEach(([value]) => {
      const stored = field.nullable ? (value === "" ? null : Number(value)) : value;
      assert.equal(sanitized(field.key, stored), stored, `${field.key}=${value} が保存で残る`);
    });
    if (field.nullable) assert.equal(field.options[0][0], "", `${field.key} の最初は「あそびごとの既定」`);
  });
  assert.deepEqual(settingsField("fxLevel").options.map(([value]) => value), ATMOSPHERE_LEVELS, "雰囲気の段は atmosphere.js の表のまま");
});

test("in-game settings use the same keys, names, measured flags and ranges", () => {
  const seen = new Map();
  Object.entries(GAME_SETTINGS).forEach(([gameId, { groups }]) => {
    groups
      // 遊びの中だけの設定（はじめの遊びの playPrefs、れんしゅうの回の絵 practiceArts）は表に無い。
      .filter((group) => !group.key.startsWith("playPrefs.") && !group.key.startsWith("practiceArts."))
      .forEach((group) => {
        const definition = SETTING_DEFINITIONS[group.key];
        assert.ok(definition, `${gameId} の ${group.key} が共有の定義にある`);
        assert.equal(group.label, definition.label, `${group.key} の名前が同じ`);
        assert.equal(Boolean(group.measured), Boolean(definition.measured), `${group.key} の measured が同じ`);
        assert.ok(definition.inGame?.includes(gameId), `${group.key} の inGame に ${gameId} がある`);
        group.options.forEach(([value]) => {
          if (value === null) {
            assert.equal(defaultState.settings[group.key], null, `${group.key} は null（あそびごとの既定）を持てる`);
          } else if (definition.type === "range") {
            assert.ok(value >= definition.min && value <= definition.max, `${group.key}=${value} が範囲の中`);
          } else if (definition.type === "checkbox") {
            assert.equal(typeof value, "boolean", `${group.key}=${value} はオン／オフ`);
          } else {
            assert.ok(definition.options.some(([option]) => option === String(value)), `${group.key}=${value} が選択肢にある`);
          }
          assert.equal(sanitized(group.key, value), value, `${group.key}=${value} が保存で残る`);
        });
        seen.set(`${gameId}:${group.key}`, true);
      });
  });
  Object.entries(SETTING_DEFINITIONS).forEach(([key, definition]) => {
    (definition.inGame || []).forEach((gameId) => {
      assert.ok(seen.has(`${gameId}:${key}`), `${key} は ${gameId} の「この遊びの設定」にある`);
    });
  });
});

test("the protocol value shown for a measured field is the one the games use", () => {
  // 画面に出すそくていの値は1つ。遊びごとに違う値になったら、出し方を変える必要がある。
  const slot = MEASUREMENT_PROTOCOL.slot;
  assert.equal(slot["slot-l1"].cycleMs, slot["slot-l2"].cycleMs);
  assert.equal(slot["slot-l1"].toleranceMs, slot["slot-l2"].toleranceMs);
  assert.equal(MEASUREMENT_PROTOCOL.fishing.fishing.limitMs, MEASUREMENT_PROTOCOL.fishing["fishing-gonogo"].limitMs);
  assert.equal(protocolText("slotCycleMs"), "3.2秒");
  assert.equal(protocolText("slotL2Rounds"), `${slot["slot-l2"].rounds}回`);
  assert.equal(protocolText("craneSweepMs"), "2.2秒");
  assert.equal(protocolText("fishingLimitMs"), "2秒");
  assert.equal(protocolText("rhythmBpm"), `1分に${MEASUREMENT_PROTOCOL.rhythm.gonogo.bpm}回`);
  assert.equal(protocolText("visualGuidance"), "オフ");
  assert.equal(protocolText("scanInterval"), "", "固定されない項目には出さない");
  SETTINGS_FIELDS.filter((field) => field.measured).forEach((field) => {
    assert.notEqual(field.protocol, undefined, `${field.key} にそくていの値がある`);
  });
});

test("values read as the same sentence on screen and in VoiceOver", () => {
  const read = (key, value) => formatFieldValue(settingsField(key), value);
  assert.equal(read("scanInterval", 1600), "1.6秒");
  assert.equal(read("speechVolume", 0.6), "60%");
  assert.equal(read("slotL1Rounds", 8), "8回");
  assert.equal(read("craneToleranceR", 15), "15");
  assert.equal(read("craneSweepMs", null), "3.2秒", "null はプリセットの値で読む");
  assert.equal(read("rhythmBpm", null), "あそびごとの既定");
  assert.equal(read("fishingLimitMs", 4500), "ながい（4.5秒）");
  assert.equal(read("largeText", true), "オン");
  // つまみは生の値（1600）を読ませない。どの range にも文の形がある。
  SETTINGS_FIELDS.filter((field) => field.type === "range").forEach((field) => {
    assert.ok(field.format, `${field.key} に format がある`);
  });
  assert.equal(fieldValue(settingsField("craneSweepMs"), { craneSweepMs: null }), 3200);
  assert.equal(fieldValue(settingsField("rhythmBpm"), { rhythmBpm: null }), null, "選択肢の null は「あそびごとの既定」のまま");
  assert.equal(fieldValue(settingsField("textMode"), { textMode: "kana" }), "ruby", "選べなくなった表記は読み替える");
  assert.equal(fieldValue(settingsField("difficultyMode"), { difficultyMode: "???" }), "practice");
});

test("a control that cannot be changed says why in its own row, from one function", () => {
  const practice = { ...defaultState.settings };
  SETTINGS_FIELDS.forEach((field) => {
    assert.equal(unavailableReason(field, practice), "", `${field.key} は既定のままなら変えられる`);
    assert.ok(!describedByIds(field, practice).includes("Reason"), `${field.key} は理由を読ませない`);
  });

  // iPad のスイッチコントロール中: 枠の速さ（よく使う設定）にも理由が出る。
  const delegated = { ...practice, switchControlMode: true, autoScan: false };
  const scanInterval = settingsField("scanInterval");
  assert.match(unavailableReason(scanInterval, delegated), /スイッチコントロール/);
  assert.equal(describedByIds(scanInterval, delegated), "scanIntervalHint scanIntervalReason");
  assert.match(unavailableReason(settingsField("autoScan"), delegated), /スイッチコントロール/);
  assert.ok(describedByIds(settingsField("switchControlMode"), delegated).includes("switchControlModeNotice"));
  assert.equal(unavailableReason(settingsField("switchControlMode"), delegated), "", "戻すスイッチ自体は使える");

  // 読み上げがオフ: 声の大きさ・声の選択。
  const silent = { ...practice, speechEnabled: false };
  assert.match(unavailableReason(settingsField("speechVolume"), silent), /声で読み上げる/);
  assert.match(unavailableReason(settingsField("speechVoice"), silent), /声で読み上げる/);

  // そくていの回: 固定される項目だけ。れんしゅうの値ではなく、そくていで使う値を添える。
  const measuring = { ...practice, difficultyMode: "measure", slotCycleMs: 4800 };
  SETTINGS_FIELDS.forEach((field) => {
    const reason = unavailableReason(field, measuring);
    if (field.measured) {
      assert.ok(reason.includes(`そくていでは ${protocolText(field.key)}`), `${field.key}: ${reason}`);
      assert.ok(describedByIds(field, measuring).endsWith(`${field.id}Reason`));
    } else {
      assert.equal(reason, "", `${field.key} はそくていでも変えられる`);
    }
  });
  assert.equal(unavailableReason(settingsField("slotCycleMs"), measuring), "そくていの回は固定です（そくていでは 3.2秒）。");
  assert.equal(describedByIds(settingsField("fxLevel"), practice), "fxLevelHint fxLevelDescription");
});

test("the match-window row shows the width actually used when it differs from the knob", () => {
  // 絵あわせの広さは、れんしゅうの回では、1周がふつう（4.8秒）より遅い分だけ広げ、1周の 1/12 で
  // 押さえて使う。つまみの数字だけだと、評価ログの「合う幅」（1周 24秒なら ±1100ms）と食い違って見える。
  const field = settingsField("slotToleranceMs");
  const practice = { ...defaultState.settings };
  const at = (extra) => usedValueNote(field, { ...practice, ...extra });
  assert.equal(at({}), "", "ふつうの速さ・既定の広さは、つまみのまま");
  assert.equal(at({ slotCycleMs: 3200 }), "", "ふつうより速いときも、つまみのまま");
  assert.equal(at({ slotCycleMs: 24000 }), "いまの速さでは 1.1秒です。");
  assert.equal(at({ slotCycleMs: 24000, textMode: "en" }), "At the current speed, this is 1.1 s.");
  // 同じ値のあいだは、どの言語でも出さない（比べる2つの文を、同じ言語で作る）。
  for (const textMode of ["en", "de", "es", "fr", "pt"]) assert.equal(at({ textMode }), "", textMode);
  // 上限（1周の 1/12）で押さえて、つまみより狭くなるときは「までです」と言う。ふつうの速さでは 0.4秒が上限。
  assert.equal(at({ slotToleranceMs: 600 }), "いまの速さでは 0.4秒までです。");
  assert.equal(at({ slotToleranceMs: 600, textMode: "en" }), "At the current speed, this can be at most 0.4 s.");
  assert.equal(at({ slotCycleMs: 2800, slotToleranceMs: 300 }), "いまの速さでは 0.23秒までです。", "ふつうより速いときの上限");
  // 遅くして広げた値が上限に当たっても、つまみより広ければ「です」のまま。
  assert.equal(at({ slotCycleMs: 24000, slotToleranceMs: 600 }), "いまの速さでは 2秒です。");
  // 5ms の端数は四捨五入する。1周 4.9秒では、0.22〜0.25秒のどれも 5ms 広がり、どれも出る。
  assert.deepEqual(
    [220, 230, 240, 250].map((slotToleranceMs) => at({ slotCycleMs: 4900, slotToleranceMs })),
    ["0.23", "0.24", "0.25", "0.26"].map((n) => `いまの速さでは ${n}秒です。`)
  );
  assert.equal(at({ slotCycleMs: 4900, slotToleranceMs: 410 }), "", "端数だけの違い（408ms と 410ms。どちらも 0.41秒）では出さない");
  assert.equal(at({ slotCycleMs: 24000, difficultyMode: "measure" }), "", "そくていの回は、固定の理由が実際の値を伝える");
  // つまみが そくていの値（0.22秒）と違っても出さない（同じ値だから出ない、ではない）。
  const measuredWide = { ...practice, difficultyMode: "measure", slotCycleMs: 24000, slotToleranceMs: 400 };
  assert.equal(usedValueNote(field, measuredWide), "");
  assert.equal(describedByIds(field, measuredWide), "slotToleranceMsHint slotToleranceMsReason");
  assert.equal(at({ slotCycleMs: 24000, sureHit: true }), "", "押せば必ず当たる回は、使わない理由を出す");
  // 行に出したら、読み上げにも渡す。
  assert.equal(describedByIds(field, { ...practice, slotCycleMs: 24000 }), "slotToleranceMsHint slotToleranceMsUsed");
  assert.equal(describedByIds(field, practice), "slotToleranceMsHint");
  // 出す値は、遊びが実際に使う値（「ひとつ止める」も「3つ止める」も同じ）。
  for (const gameId of ["slot-l1", "slot-l2"]) {
    for (const extra of [{}, { slotCycleMs: 24000 }, { slotToleranceMs: 600 }, { slotCycleMs: 30000, slotToleranceMs: 600 }, { slotCycleMs: 2800 }]) {
      const settings = { ...practice, ...extra };
      assert.equal(
        field.used.value(settings),
        resolveSlotDifficulty(gameId, settings, slotPresets[gameId]).toleranceMs,
        `${gameId} ${JSON.stringify(extra)}`
      );
    }
  }
  // ほかの項目には出さない（添える値を持つのは、この項目だけ）。
  SETTINGS_FIELDS.filter((other) => other.key !== "slotToleranceMs").forEach((other) => {
    assert.equal(usedValueNote(other, { ...practice, slotCycleMs: 24000 }), "", other.key);
  });
});

test("each detailed group can go back to the state.js defaults, except what cannot change now", () => {
  const withReset = SETTINGS_GROUPS.filter((group) => group.reset).map((group) => group.id);
  assert.deepEqual(withReset, ["switch", "senses", "slot", "rhythm", "crane", "fishing"], "くわしい設定のまとまりごと");

  const slot = settingsGroup("slot");
  const changed = { ...defaultState.settings, slotCycleMs: 7200, slotToleranceMs: 100 };
  const plan = resetPlan(slot, changed);
  assert.equal(plan.blockedReason, "");
  assert.deepEqual(
    plan.changes.map(({ field, from, to }) => [field.key, from, to]),
    [
      ["slotCycleMs", 7200, defaultState.settings.slotCycleMs],
      ["slotToleranceMs", 100, defaultState.settings.slotToleranceMs],
    ]
  );
  assert.equal(
    describeReset(slot, plan),
    "「絵あわせ」を既定に戻しました: 絵が回る速さ（7.2秒 → 4.8秒）、「合った」にする広さ（0.1秒 → 0.22秒）。"
  );
  assert.equal(describeReset(slot, resetPlan(slot, defaultState.settings)), "「絵あわせ」は、もう既定のままです。");

  // null（あそびごとの既定）へ戻すものは null へ。値の文はプリセットで読む。
  const crane = settingsGroup("crane");
  const cranePlan = resetPlan(crane, { ...defaultState.settings, craneSweepMs: 4800, craneAudioGuidance: true });
  assert.deepEqual(cranePlan.changes.map(({ field, to }) => [field.key, to]), [["craneSweepMs", null], ["craneAudioGuidance", false]]);
  assert.match(describeReset(crane, cranePlan), /アームの速さ（4\.8秒 → 3\.2秒）/);

  // そくていの回: 固定される項目は戻さない。全部固定のまとまりは押せず、理由を出す。
  const measuring = { ...changed, difficultyMode: "measure" };
  ["slot", "rhythm", "crane", "fishing"].forEach((id) => {
    const measuredPlan = resetPlan(settingsGroup(id), measuring);
    assert.equal(measuredPlan.changes.length, 0, `${id} はそくていで戻さない`);
    assert.equal(measuredPlan.blockedReason, "そくていの回は固定なので、戻せません。");
  });
  assert.equal(resetPlan(settingsGroup("senses"), measuring).blockedReason, "", "固定されないまとまりは、そくていでも戻せる");

  // スイッチ: iPad 本体に合わせる項目は戻さない。スイッチコントロール中は枠の自動も戻さない（枠が2つ出る）。
  const switchGroup = settingsGroup("switch");
  const delegated = { ...defaultState.settings, switchControlMode: true, autoScan: false, scanFeedback: "tick", showScreenSwitch: true };
  const switchPlan = resetPlan(switchGroup, delegated);
  assert.deepEqual(switchPlan.changes.map(({ field }) => field.key), ["scanFeedback", "showScreenSwitch"]);
  assert.deepEqual(switchPlan.kept.map(({ field }) => field.key), ["switchControlMode", "autoScan"]);
  const message = describeReset(switchGroup, switchPlan);
  assert.match(message, /枠が動いたときの音（小さな音 → 名前を読む）/);
  assert.match(message, /変えていないもの: iPad のスイッチコントロールを使う（iPad 本体の設定と合わせるため）/);
  assert.match(message, /変えていないもの: 枠を自動で動かす（iPad のスイッチコントロールを使っているあいだは/);

  // 読み上げがオフのあいだは、声の大きさと声を戻さない（戻しても効かない）。
  const sensesPlan = resetPlan(settingsGroup("senses"), { ...defaultState.settings, speechEnabled: false, highContrast: true, speechVolume: 0.4 });
  assert.deepEqual(sensesPlan.changes.map(({ field }) => field.key), ["highContrast"]);
});

// 支援者の画面の言語（2026-10-02、「言語が変わったら、支援者設定の名称も変更されるように」）。
test("every supporter-screen name, hint, option and group title has Japanese and English", () => {
  const kana = /[\u3040-\u30ff]/;
  const check = (text, where) => {
    assert.ok(say(text, "ja"), `${where}: 日本語がある`);
    assert.ok(say(text, "en"), `${where}: English exists`);
    if (typeof text === "object") assert.ok(!kana.test(text.en), `${where}: English has no kana (${text.en})`);
  };
  SETTINGS_FIELDS.forEach((field) => {
    if (field.key !== "textMode") check(field.label, `${field.key}.label`);
    check(field.hint, `${field.key}.hint`);
    (field.options || []).forEach(([value, label]) => {
      if (field.key !== "textMode") check(label, `${field.key}=${value}`);
    });
  });
  SETTINGS_GROUPS.forEach((group) => {
    check(group.title, `${group.id}.title`);
    if (group.reset) check(group.reset, `${group.id}.reset`);
  });
  check(PLAY_DETAILS.title, "PLAY_DETAILS");
});

test("the language choice sits at the top of the common settings and drives the supporter language", () => {
  assert.equal(settingsGroup("common").fields[0].key, "textMode", "言語は よく使う設定の いちばん上");
  assert.ok(!settingsGroup("senses").fields.some((field) => field.key === "textMode"), "見え方・声には もう無い");
  // はじめの2つは日本語と英語。そのあとに、足した言語が並ぶ（src/lib/locales/index.js。中身は locales.test.mjs が見る）。
  assert.deepEqual(settingsField("textMode").options.slice(0, 2), [["ruby", "日本語"], ["en", "English"]]);
  assert.equal(supporterLang({ textMode: "en" }), "en");
  assert.equal(supporterLang({ textMode: "ruby" }), "ja");
  assert.equal(supporterLang({ textMode: "kana" }), "ja", "古い表記は日本語");
});

test("lock reasons, values and reset messages follow the supporter language", () => {
  const english = { ...defaultState.settings, textMode: "en", difficultyMode: "measure" };
  assert.equal(unavailableReason(settingsField("slotCycleMs"), english), "Fixed in measured runs (measured runs use 3.2 s).");
  assert.equal(formatFieldValue(settingsField("scanInterval"), 1600, "en"), "1.6 s");
  assert.equal(formatFieldValue(settingsField("largeText"), true, "en"), "On");
  assert.equal(formatFieldValue(settingsField("slotL2Rounds"), 1, "en"), "1 time");
  const slot = settingsGroup("slot");
  const englishPractice = { ...defaultState.settings, textMode: "en", slotCycleMs: 7200 };
  assert.equal(
    describeReset(slot, resetPlan(slot, englishPractice), "en"),
    "Reset “Picture match” to the defaults: Spin speed (7.2 s → 4.8 s)."
  );
  const blocked = resetPlan(slot, english);
  assert.equal(blocked.blockedReason, "Fixed in measured runs, so it cannot be reset.");
  assert.equal(settingPath("craneSweepMs", "en"), "“Difficulty of each game” → “Claw machine” → “Claw speed”");
});

console.log(`\n${passed + failed} tests run, ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
console.log("settings definition tests passed");
