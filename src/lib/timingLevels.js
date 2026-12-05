// =====================================================================
// timingLevels.js — タイミングの遊びの速さの段階（2026-12-04 更新）
//
// 2026-11-25 に全体を1段階遅くしたのに続き、2026-12-04 の試用フィードバック
// （「ゆっくりに設定してもとても速いので、想像以上にゆっくりが良い」）を受け、
// 「ゆっくり」「とてもゆっくり」を大幅に遅くした（ふつう・はやい、および
// そくていの MEASUREMENT_PROTOCOL は維持）。
// =====================================================================

/** 今の段階の版。settings.timingLevels がこれより小さい（または無い）保存だけを移す。 */
export const TIMING_LEVELS_VERSION = 3;

/** 2026-11-25（版2）への1段目移行表。 */
const V1_TO_V2 = Object.freeze({
  slotCycleMs: Object.freeze({ 7200: 9600, 4800: 7200, 3200: 4800, 2800: 3200 }),
  rhythmBpm: Object.freeze({ 60: 50, 50: 40, 40: 30, 30: 20 }),
  craneSweepMs: Object.freeze({ 3200: 4800, 2200: 3200, 1700: 2200 }),
  fishingLimitMs: Object.freeze({ 4000: 6000, 3000: 4500, 2000: 3000, 1400: 2000 }),
});

/**
 * 2026-12-04（版2 → 版3）の移行表。「ゆっくり」「とてもゆっくり（ながい）」に選ばれていた値だけを、
 * 新しい「想像以上にゆっくり」の値へ移す。「ふつう」（4800 / null）・「はやい」・目盛りの任意値は動かさない。
 */
const V2_TO_V3 = Object.freeze({
  slotCycleMs: Object.freeze({ 9600: 24000, 7200: 12000 }),
  rhythmBpm: Object.freeze({ 30: 20, 20: 12 }),
  craneSweepMs: Object.freeze({ 7200: 18000, 4800: 9600 }),
  fishingLimitMs: Object.freeze({ 6000: 15000, 4500: 9000 }),
});

/** 版無しの保存から今の段階までの合成表（検査で参照する）。 */
export const LEGACY_TIMING_LEVELS = Object.freeze(
  Object.fromEntries(
    Object.keys(V1_TO_V2).map((key) => [
      key,
      Object.freeze(
        Object.fromEntries(
          Object.entries(V1_TO_V2[key]).map(([from, mid]) => [from, V2_TO_V3[key][mid] ?? mid])
        )
      ),
    ])
  )
);

function applyStep(settings, table) {
  let next = settings;
  for (const [key, map] of Object.entries(table)) {
    const value = next[key];
    if (typeof value !== "number" || !Object.hasOwn(map, value)) continue;
    if (next === settings) next = { ...settings };
    next[key] = map[value];
  }
  return next;
}

/**
 * 前の段階で保存された設定を、今の段階へ移す。今の版の設定はそのまま返す。
 * 入力は書き換えず、移したときだけ新しいオブジェクトを返す。版を書くのは呼び出し側（state.js）。
 *
 * @param {Record<string, unknown>} settings 保存から読んだ設定（sanitize の前）
 * @returns {Record<string, unknown>}
 */
export function migrateTimingLevels(settings) {
  if (!settings || typeof settings !== "object") return settings;
  const rawVersion = Number(settings.timingLevels);
  if (Number.isFinite(rawVersion) && rawVersion >= TIMING_LEVELS_VERSION) return settings;
  let current = settings;
  if (!Number.isFinite(rawVersion) || rawVersion < 2) {
    current = applyStep(current, V1_TO_V2);
  }
  if (!Number.isFinite(rawVersion) || rawVersion < 3) {
    current = applyStep(current, V2_TO_V3);
  }
  return current;
}
