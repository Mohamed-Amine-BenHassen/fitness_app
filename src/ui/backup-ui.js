// Backup tab: download the whole state as JSON, restore it from a file.
// Validation and migration are pure and live in src/core/backup.js.

import { backupFilename, backupSummary, parseBackup, serializeBackup } from '../core/backup.js';
import { formatHuman, formatRelative, localDateKey } from '../core/dates.js';
import { card, clear, el } from './dom.js';

function download(filename, text) {
  const blob = new Blob([text], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = el('a', { href: url, download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  // Give the download a tick to start before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Used by the Backup tab and by the reminder on the Workout tab.
export function exportBackup(ctx) {
  download(backupFilename(ctx.ui.dateKey), serializeBackup(ctx.state, new Date().toISOString()));
  ctx.actions.markBackedUp();
  ctx.actions.toast('Backup downloaded.');
}

function stat(term, value) {
  return el('div', { class: 'stat' }, [el('dt', {}, term), el('dd', {}, value)]);
}

function summaryCard(ctx) {
  const summary = backupSummary(ctx.state);
  const span =
    summary.firstDate && summary.lastDate
      ? summary.firstDate === summary.lastDate
        ? formatHuman(summary.firstDate)
        : `${formatHuman(summary.firstDate)} – ${formatHuman(summary.lastDate)}`
      : '—';

  return card(null, [
    el('h3', {}, 'Your data'),
    el('dl', { class: 'stat-grid' }, [
      stat('Sessions', String(summary.sessions)),
      stat('Sets', String(summary.sets)),
      stat('Protein days', String(summary.nutritionDays)),
      stat('Weigh-ins', String(summary.weighIns)),
      stat('Calorie days', String(summary.calorieDays)),
      stat('Stored', `${Math.max(1, Math.round(ctx.storageBytes() / 1024))} KB`)
    ]),
    el('p', { class: 'meta' }, `Logged span: ${span}`)
  ]);
}

function lastBackupText(ctx) {
  const at = ctx.backupRecord.lastBackupAt;
  if (!at) return 'No backup from this phone yet.';
  return `Last backup: ${formatRelative(localDateKey(new Date(at)), ctx.ui.dateKey)}.`;
}

function exportCard(ctx) {
  return card(null, [
    el('h3', {}, 'Export'),
    el(
      'p',
      { class: 'empty-note' },
      'Downloads every session, protein entry and setting as a single JSON file.'
    ),
    el('p', { class: 'meta' }, lastBackupText(ctx)),
    el(
      'button',
      {
        type: 'button',
        class: 'primary wide',
        style: 'margin-top: 12px',
        onclick: () => exportBackup(ctx)
      },
      'Export backup'
    )
  ]);
}

function importCard(ctx) {
  const errorBox = el('div', { class: 'errors', hidden: true });

  const showErrors = (errors) => {
    clear(errorBox);
    errorBox.append(
      el('strong', {}, 'Import failed'),
      el('ul', {}, errors.map((message) => el('li', {}, message)))
    );
    errorBox.hidden = false;
  };

  const fileInput = el('input', {
    type: 'file',
    id: 'import-file',
    accept: 'application/json,.json'
  });

  // Shared by the file picker and the paste box. Returns true once restored.
  const restore = (text) => {
    const result = parseBackup(text);
    if (!result.ok) {
      showErrors(result.errors);
      return false;
    }

    const summary = backupSummary(result.state);
    const confirmed = window.confirm(
      'Replace all current data with this backup?\n\n' +
        `${summary.sessions} sessions, ${summary.sets} sets, ${summary.nutritionDays} protein days.\n\n` +
        'This cannot be undone.'
    );
    if (!confirmed) return false;

    ctx.actions.replaceState(result.state);
    return true;
  };

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    errorBox.hidden = true;

    let text;
    try {
      text = await file.text();
    } catch (error) {
      showErrors([`Could not read the file: ${error.message}`]);
      return;
    }

    fileInput.value = '';
    restore(text);
  });

  // For phones where the backup arrived as text (a note, a message, an email
  // body) rather than as a file in Files or Drive.
  const pasteBox = el('textarea', {
    id: 'import-paste',
    rows: 4,
    placeholder: 'Or paste the backup text here',
    'aria-label': 'Backup text'
  });

  const pasteButton = el(
    'button',
    {
      type: 'button',
      class: 'wide',
      style: 'margin-top: 8px',
      onclick: () => {
        const text = pasteBox.value.trim();
        errorBox.hidden = true;
        if (!text) {
          showErrors(['Paste the backup text first.']);
          return;
        }
        if (restore(text)) pasteBox.value = '';
      }
    },
    'Import pasted text'
  );

  return card(null, [
    el('h3', {}, 'Import'),
    el(
      'p',
      { class: 'empty-note' },
      'Restores from a backup file. This replaces everything currently stored. ' +
        'On a phone, send the file to yourself first (email, Drive, a chat), then pick it here.'
    ),
    el('div', { style: 'margin-top: 12px' }, [fileInput]),
    el('div', { style: 'margin-top: 12px' }, [pasteBox, pasteButton]),
    errorBox
  ]);
}

// Which version of the app this phone runs, from the name of the offline
// cache (ppl-vNN). Lets you check an update arrived before importing.
function versionLine() {
  const line = el('p', { class: 'meta', style: 'text-align: center; margin: 4px 0 0' }, 'App version: …');
  const show = (text) => (line.textContent = `App version: ${text}`);
  if (!('caches' in window)) show('online only');
  else
    caches
      .keys()
      .then((keys) => {
        const version = keys.filter((k) => /^ppl-v\d+$/.test(k)).sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))[0];
        show(version ? version.replace('ppl-', '') : 'not installed yet');
      })
      .catch(() => show('unknown'));
  return line;
}

export function renderBackup(root, ctx) {
  clear(root);
  root.append(summaryCard(ctx), exportCard(ctx), importCard(ctx), versionLine());
}
