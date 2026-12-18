// The only module that talks to browser storage. Keep it thin: no logic here
// beyond load/save/migrate so src/core stays testable under node --test.

import { defaultState } from '../core/schema.js';
import { migrate } from '../core/backup.js';
import { normalizeTimer } from '../core/timer.js';
import { normalizeDayPick } from '../core/recipes.js';
import { normalizeList } from '../core/shopping.js';

export const STORAGE_KEY = 'ppl-tracker-state';

export function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return migrate(JSON.parse(raw));
  } catch (error) {
    console.warn('Could not read saved data, starting fresh.', error);
    return defaultState();
  }
}

export function save(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (error) {
    // Quota or private-mode failure: surface it rather than losing sets silently.
    console.error('Save failed.', error);
    return { ok: false, error };
  }
}

export function storageBytes() {
  try {
    return (localStorage.getItem(STORAGE_KEY) || '').length;
  } catch {
    return 0;
  }
}

// The running rest timer lives under its own key: it is per-device, short-lived
// and deliberately left out of backups.
export const TIMER_KEY = 'ppl-tracker-timer';

export function loadTimer() {
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    return raw ? normalizeTimer(JSON.parse(raw)) : null;
  } catch (error) {
    console.warn('Could not read the rest timer.', error);
    return null;
  }
}

export function saveTimer(timer) {
  try {
    if (timer) localStorage.setItem(TIMER_KEY, JSON.stringify(timer));
    else localStorage.removeItem(TIMER_KEY);
  } catch (error) {
    // Losing the timer on reload is harmless; the countdown still runs in memory.
    console.warn('Could not save the rest timer.', error);
  }
}

export function clear() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.error('Clear failed.', error);
  }
}

// When this phone last exported (or imported) a backup, and any snooze on the
// reminder. Per-device and left out of backups, like the rest timer.
export const BACKUP_RECORD_KEY = 'ppl-tracker-backup';

export function loadBackupRecord() {
  try {
    const raw = JSON.parse(localStorage.getItem(BACKUP_RECORD_KEY) || '{}');
    const ms = (value) => (Number.isFinite(value) && value > 0 ? value : null);
    return { lastBackupAt: ms(raw?.lastBackupAt), snoozedUntil: ms(raw?.snoozedUntil) };
  } catch (error) {
    console.warn('Could not read the backup record.', error);
    return { lastBackupAt: null, snoozedUntil: null };
  }
}

export function saveBackupRecord(record) {
  try {
    localStorage.setItem(BACKUP_RECORD_KEY, JSON.stringify(record));
  } catch (error) {
    // Worst case the reminder shows again; nothing is lost.
    console.warn('Could not save the backup record.', error);
  }
}

// The recipe book's day plan and the grocery list built from it. Per-device
// and left out of backups: a shopping trip, not training history.
export const DAY_PICK_KEY = 'ppl-tracker-day-pick';
export const SHOPPING_KEY = 'ppl-tracker-shopping';

function readJson(key) {
  const raw = localStorage.getItem(key);
  return raw ? JSON.parse(raw) : null;
}

export function loadDayPick() {
  try {
    return normalizeDayPick(readJson(DAY_PICK_KEY));
  } catch (error) {
    console.warn('Could not read the day plan.', error);
    return normalizeDayPick(null);
  }
}

export function saveDayPick(dayPick) {
  try {
    localStorage.setItem(DAY_PICK_KEY, JSON.stringify(dayPick));
  } catch (error) {
    console.warn('Could not save the day plan.', error);
  }
}

export function loadShopping() {
  try {
    return normalizeList(readJson(SHOPPING_KEY));
  } catch (error) {
    console.warn('Could not read the grocery list.', error);
    return null;
  }
}

export function saveShopping(list) {
  try {
    if (list) localStorage.setItem(SHOPPING_KEY, JSON.stringify(list));
    else localStorage.removeItem(SHOPPING_KEY);
    return true;
  } catch (error) {
    console.warn('Could not save the grocery list.', error);
    return false;
  }
}
