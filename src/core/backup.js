// JSON backup: build, parse, validate, migrate. Pure module.

import { isDateKey, parseDateKey } from './dates.js';
import { REST_DAY_KEY, seedLibrary, seedPlan } from './program.js';
import { FOODS, normalizeCustomFood } from './foods.js';
import { isPlausibleWeight } from './bodyweight.js';
import { isPlausibleCalories, normalizeGoal, normalizeProfile } from './energy.js';
import { normalizeEntry } from './nutrition.js';
import { normalizeCheckIn, normalizeSplit } from './targets.js';
import { MAX_DAY_ML, normalizeWaterGoal } from './water.js';
import {
  SCHEMA_VERSION,
  defaultSettings,
  defaultState,
  clampNonNegative,
  normalizeExercise,
  normalizeSet,
  normalizeSlot,
  roundWeight
} from './schema.js';

export function backupFilename(dateKey) {
  return `ppl-backup-${dateKey}.json`;
}

export function buildBackup(state, exportedAt) {
  return {
    app: 'ppl-fitness-tracker',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: exportedAt || null,
    settings: state.settings,
    library: state.library,
    plans: state.plans,
    sessions: state.sessions,
    nutrition: state.nutrition,
    bodyweight: state.bodyweight,
    calories: state.calories,
    checkIns: state.checkIns,
    water: state.water
  };
}

export function serializeBackup(state, exportedAt) {
  return JSON.stringify(buildBackup(state, exportedAt), null, 2);
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function validateBackup(data) {
  const errors = [];
  if (!isPlainObject(data)) {
    return { ok: false, errors: ['Backup is not a JSON object.'] };
  }
  if (data.app !== undefined && data.app !== 'ppl-fitness-tracker') {
    errors.push(`Backup is from a different app ("${data.app}").`);
  }
  if (!Number.isInteger(data.schemaVersion) || data.schemaVersion < 1) {
    errors.push('Missing or invalid schemaVersion.');
  } else if (data.schemaVersion > SCHEMA_VERSION) {
    errors.push(`Backup schema v${data.schemaVersion} is newer than this app (v${SCHEMA_VERSION}).`);
  }
  if (data.sessions !== undefined && !Array.isArray(data.sessions)) {
    errors.push('"sessions" must be an array.');
  }
  if (data.nutrition !== undefined && !isPlainObject(data.nutrition)) {
    errors.push('"nutrition" must be an object keyed by date.');
  }
  if (data.settings !== undefined && !isPlainObject(data.settings)) {
    errors.push('"settings" must be an object.');
  }
  if (data.library !== undefined && !isPlainObject(data.library)) {
    errors.push('"library" must be an object keyed by exercise id.');
  }
  if (data.plans !== undefined && !Array.isArray(data.plans)) {
    errors.push('"plans" must be an array.');
  }
  if (data.bodyweight !== undefined && !isPlainObject(data.bodyweight)) {
    errors.push('"bodyweight" must be an object keyed by date.');
  }
  if (data.calories !== undefined && !isPlainObject(data.calories)) {
    errors.push('"calories" must be an object keyed by date.');
  }
  if (data.checkIns !== undefined && !Array.isArray(data.checkIns)) {
    errors.push('"checkIns" must be an array.');
  }
  if (data.water !== undefined && !isPlainObject(data.water)) {
    errors.push('"water" must be an object keyed by date.');
  }
  return { ok: errors.length === 0, errors };
}

function normalizeSettings(raw) {
  const fallback = defaultSettings();
  if (!isPlainObject(raw)) return fallback;
  const target = Math.round(clampNonNegative(raw.proteinTargetG));
  const quickAdds = Array.isArray(raw.quickAdds)
    ? raw.quickAdds
        .filter(isPlainObject)
        .map((qa, i) => ({
          id: typeof qa.id === 'string' && qa.id ? qa.id : `qa-${i + 1}`,
          label: String(qa.label || '').trim() || 'Quick add',
          grams: Math.round(clampNonNegative(qa.grams))
        }))
    : fallback.quickAdds;
  const step = roundWeight(clampNonNegative(raw.weightStepKg));
  const seenFoods = new Set(FOODS.map((f) => f.id));
  const customFoods = (Array.isArray(raw.customFoods) ? raw.customFoods : [])
    .map(normalizeCustomFood)
    .filter((f) => f && !seenFoods.has(f.id) && seenFoods.add(f.id));
  const recentFoodIds = (Array.isArray(raw.recentFoodIds) ? raw.recentFoodIds : [])
    .filter((id, i, all) => seenFoods.has(id) && all.indexOf(id) === i)
    .slice(0, 8);
  return {
    proteinTargetG: target > 0 ? target : fallback.proteinTargetG,
    quickAdds,
    activePlanId: typeof raw.activePlanId === 'string' ? raw.activePlanId : fallback.activePlanId,
    customFoods,
    recentFoodIds,
    weightStepKg: step >= 0.25 && step <= 50 ? step : fallback.weightStepKg,
    profile: normalizeProfile(raw.profile),
    goal: normalizeGoal(raw.goal),
    calorieSplit: normalizeSplit(raw.calorieSplit),
    waterGoalMl: normalizeWaterGoal(raw.waterGoalMl)
  };
}

// The built-in exercises are always present (they can be archived, never
// deleted), with the stored entries — renames, notes, custom exercises — on top.
// v1 data has no library, so it gets exactly the seed.
function normalizeLibrary(raw) {
  const out = seedLibrary();
  if (!isPlainObject(raw)) return out;
  for (const [id, entry] of Object.entries(raw)) {
    if (id && isPlainObject(entry)) out[id] = normalizeExercise(entry, id);
  }
  return out;
}

// One slot per exercise per session (see plans.js#addSlot); the first wins.
function dedupeSlots(slots) {
  const seen = new Set();
  return slots.filter((slot) => !seen.has(slot.exerciseId) && seen.add(slot.exerciseId));
}

// A fresh `s-N` key, numbered past every key seen or reserved (same scheme as
// plans.js#nextSessionKey), so it cannot collide with a later plan's keys.
function freshSessionKey(taken) {
  let highest = 0;
  for (const key of taken) {
    const m = /^s-(\d+)$/.exec(key);
    if (m) highest = Math.max(highest, Number(m[1]));
  }
  return `s-${highest + 1}`;
}

// Returns { sessions, rekey }: rekey maps a key this plan reused from an
// earlier plan to the fresh key it was given, so its schedule can follow.
function normalizePlanSessions(raw, library, usedKeys, reservedKeys) {
  const rekey = new Map();
  if (!Array.isArray(raw)) return { sessions: [], rekey };
  const out = [];
  const ownKeys = new Set();
  for (const s of raw) {
    if (!isPlainObject(s) || typeof s.key !== 'string' || !s.key || s.key === REST_DAY_KEY) continue;
    // A key twice in one plan is ambiguous: the first wins.
    if (ownKeys.has(s.key)) continue;
    ownKeys.add(s.key);
    // Keys must be unique across all plans, or two sessions' history would
    // merge. A plan copied by hand often reuses the original's keys, so the
    // later session gets a fresh key (as duplicatePlan does) rather than
    // being dropped.
    let key = s.key;
    if (usedKeys.has(key)) {
      key = freshSessionKey(new Set([...usedKeys, ...reservedKeys]));
      rekey.set(s.key, key);
    }
    usedKeys.add(key);
    out.push({
      key,
      name: String(s.name || '').trim() || 'Session',
      focus: String(s.focus || '').trim(),
      archived: Boolean(s.archived),
      slots: dedupeSlots(
        (Array.isArray(s.slots) ? s.slots : [])
          .filter((slot) => isPlainObject(slot) && library[slot.exerciseId])
          .map(normalizeSlot)
      )
    });
  }
  return { sessions: out, rekey };
}

function normalizePlans(raw, library) {
  const usedKeys = new Set();
  const usedIds = new Set();
  const kept = (Array.isArray(raw) ? raw : []).filter((p) => {
    // Mark ids as seen while filtering, so only the first of a duplicate survives.
    if (!isPlainObject(p) || typeof p.id !== 'string' || !p.id || usedIds.has(p.id)) return false;
    usedIds.add(p.id);
    return true;
  });
  // Every key any plan asks for, so a fresh key never steals one a later plan uses.
  const reservedKeys = new Set(
    kept.flatMap((p) =>
      (Array.isArray(p.sessions) ? p.sessions : [])
        .map((s) => (isPlainObject(s) ? s.key : null))
        .filter((key) => typeof key === 'string')
    )
  );
  const plans = kept.map((p) => {
    const { sessions, rekey } = normalizePlanSessions(p.sessions, library, usedKeys, reservedKeys);
    const live = new Set(sessions.filter((s) => !s.archived).map((s) => s.key));
    const schedule = Array.from({ length: 7 }, (_, i) => {
      const entry = Array.isArray(p.schedule) ? p.schedule[i] : undefined;
      const key = rekey.get(entry) ?? entry;
      return live.has(key) ? key : REST_DAY_KEY;
    });
    return {
      id: p.id,
      name: String(p.name || '').trim() || 'Plan',
      archived: Boolean(p.archived),
      schedule,
      sessions
    };
  });
  return plans.length > 0 ? plans : [seedPlan()];
}

// Points activePlanId at a live plan, un-archiving the only one if it must.
function settleActivePlan(settings, plans) {
  const current = plans.find((p) => p.id === settings.activePlanId && !p.archived);
  if (current) return { settings, plans };
  const live = plans.find((p) => !p.archived);
  if (live) return { settings: { ...settings, activePlanId: live.id }, plans };
  const [first, ...rest] = plans;
  return {
    settings: { ...settings, activePlanId: first.id },
    plans: [{ ...first, archived: false }, ...rest]
  };
}

function normalizeSessions(raw) {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s) => isPlainObject(s) && isDateKey(s.dateKey) && typeof s.dayKey === 'string')
    .map((s) => ({
      dateKey: s.dateKey,
      dayKey: s.dayKey,
      entries: (Array.isArray(s.entries) ? s.entries : [])
        .filter((e) => isPlainObject(e) && typeof e.exerciseId === 'string' && Array.isArray(e.sets))
        .map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.map(normalizeSet) }))
        .filter((e) => e.sets.length > 0)
    }))
    .filter((s) => s.entries.length > 0)
    .sort((a, b) => (a.dateKey === b.dateKey ? a.dayKey.localeCompare(b.dayKey) : a.dateKey < b.dateKey ? -1 : 1));
}

function normalizeNutrition(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [dateKey, entries] of Object.entries(raw)) {
    if (!isDateKey(dateKey) || !Array.isArray(entries)) continue;
    const clean = entries
      .filter(isPlainObject)
      .map((e) => normalizeEntry(e, e.ts))
      .filter(Boolean);
    if (clean.length > 0) out[dateKey] = clean;
  }
  return out;
}

// Implausible weights are typos, not weigh-ins.
function normalizeBodyweight(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [dateKey, kg] of Object.entries(raw)) {
    if (isDateKey(dateKey) && isPlausibleWeight(kg)) out[dateKey] = roundWeight(kg);
  }
  return out;
}

function normalizeCalories(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [dateKey, kcal] of Object.entries(raw)) {
    if (isDateKey(dateKey) && isPlausibleCalories(kcal)) out[dateKey] = Math.round(kcal);
  }
  return out;
}

// Coerces any accepted backup (or a stored blob from an older schema) into the
// current state shape. Add a case here whenever SCHEMA_VERSION is bumped.
//
// v1 → v2: v1 has no `library` or `plans`, so both are seeded with the default
// plan, whose session keys (pushA … legsB) match the keys v1 history was logged
// under. Sessions and nutrition are untouched.
// v2 → v3: adds an empty `bodyweight` and the default weight step.
// v3 → v4: sets may carry `ts`. Older sets keep none, so their sessions simply
// show no duration.
// v4 → v5: adds an empty `calories`, no `settings.profile` and no `settings.goal`.
// v5 → v6: food-log entries and custom foods may carry kcal, fat and carbs.
// Older ones keep protein only, and simply count no calories. Adds empty
// `checkIns` and an even `settings.calorieSplit`.
// v6 → v7: adds an empty `water` and no `settings.waterGoalMl` (goal from weight).
export function migrate(data) {
  if (!isPlainObject(data)) return defaultState();
  const library = normalizeLibrary(data.library);
  const { settings, plans } = settleActivePlan(
    normalizeSettings(data.settings),
    normalizePlans(data.plans, library)
  );
  return {
    schemaVersion: SCHEMA_VERSION,
    settings,
    library,
    plans,
    sessions: normalizeSessions(data.sessions),
    nutrition: normalizeNutrition(data.nutrition),
    bodyweight: normalizeBodyweight(data.bodyweight),
    calories: normalizeCalories(data.calories),
    checkIns: normalizeCheckIns(data.checkIns),
    water: normalizeWater(data.water)
  };
}

function normalizeWater(raw) {
  if (!isPlainObject(raw)) return {};
  const out = {};
  for (const [dateKey, ml] of Object.entries(raw)) {
    if (isDateKey(dateKey) && Number.isFinite(ml) && ml > 0 && ml <= MAX_DAY_ML) out[dateKey] = Math.round(ml);
  }
  return out;
}

// Oldest first, one per day (the later wins).
function normalizeCheckIns(raw) {
  if (!Array.isArray(raw)) return [];
  const byDate = new Map();
  for (const checkIn of raw.map(normalizeCheckIn).filter(Boolean)) byDate.set(checkIn.dateKey, checkIn);
  return [...byDate.values()].sort((a, b) => (a.dateKey < b.dateKey ? -1 : 1));
}

export function parseBackup(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return { ok: false, errors: [`Not valid JSON: ${error.message}`], state: null };
  }
  const { ok, errors } = validateBackup(data);
  if (!ok) return { ok: false, errors, state: null };
  return { ok: true, errors: [], state: migrate(data) };
}

export function backupSummary(state) {
  const sessions = state.sessions;
  const nutritionDays = Object.keys(state.nutrition).length;
  return {
    sessions: sessions.length,
    sets: sessions.reduce((t, s) => t + s.entries.reduce((n, e) => n + e.sets.length, 0), 0),
    firstDate: sessions.length ? sessions[0].dateKey : null,
    lastDate: sessions.length ? sessions[sessions.length - 1].dateKey : null,
    nutritionDays,
    weighIns: Object.keys(state.bodyweight).length,
    calorieDays: Object.keys(state.calories).length
  };
}

// Backup reminder. The record is per-device ({ lastBackupAt, snoozedUntil }, epoch
// ms) and never part of a backup. With no export yet, the clock starts at the
// first day anything was logged, so a brand-new user isn't nagged on day one.
export const BACKUP_REMIND_DAYS = 14;
export const BACKUP_SNOOZE_DAYS = 3;
const DAY_MS = 86400000;

function firstLoggedDay(state) {
  const keys = [
    ...state.sessions.map((s) => s.dateKey),
    ...Object.keys(state.nutrition),
    ...Object.keys(state.bodyweight),
    ...Object.keys(state.calories),
    ...Object.keys(state.water)
  ].sort();
  return keys.length ? keys[0] : null;
}

// null when no reminder is due, else { daysSince } — null daysSince means never.
export function backupReminder(state, record, now) {
  const first = firstLoggedDay(state);
  if (!first) return null;
  if (record?.snoozedUntil && now < record.snoozedUntil) return null;
  const last = Number.isFinite(record?.lastBackupAt) ? record.lastBackupAt : null;
  const since = last ?? parseDateKey(first).getTime();
  if (now - since < BACKUP_REMIND_DAYS * DAY_MS) return null;
  return { daysSince: last === null ? null : Math.floor((now - last) / DAY_MS) };
}

export function markBackedUp(record, now) {
  return { ...record, lastBackupAt: now, snoozedUntil: null };
}

export function snoozeBackup(record, now) {
  return { ...record, snoozedUntil: now + BACKUP_SNOOZE_DAYS * DAY_MS };
}
