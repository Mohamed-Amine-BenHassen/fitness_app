// Technique dialog: how to perform an exercise. Built-in content lives in
// src/core/techniques.js; the user's own notes come from the exercise library. The dialog is appended to <body>, outside #view, so a
// re-render of the tab underneath never closes it.

import { demoFor } from '../core/demos.js';
import { techniqueFor, videoSearchUrl } from '../core/techniques.js';
import { el } from './dom.js';

function section(title, items, ordered = false) {
  return el('section', { class: 'tech-section' }, [
    el('h3', {}, title),
    el(ordered ? 'ol' : 'ul', {}, items.map((item) => el('li', {}, item)))
  ]);
}

// The user's own notes from the exercise library, one paragraph per line.
function userNotes(text) {
  if (!text) return null;
  return el('section', { class: 'tech-section' }, [
    el('h3', {}, 'Your notes'),
    ...text.split(/\n+/).map((line) => el('p', { class: 'tech-note' }, line))
  ]);
}

// Looping demo of the movement. Removes itself if the file cannot be loaded, so
// a missing demo never leaves a broken image in the sheet.
function demo(exercise) {
  const src = demoFor(exercise.id);
  if (!src) return null;
  const image = el('img', {
    class: 'tech-demo-img',
    src,
    alt: `Demo of ${exercise.name}`,
    width: 480,
    height: 480,
    loading: 'lazy',
    decoding: 'async'
  });
  const block = el('section', { class: 'tech-section tech-demo' }, [el('h3', {}, 'Demo'), image]);
  image.addEventListener('error', () => block.remove());
  return block;
}

function body(exercise, technique) {
  if (!technique) {
    return [
      userNotes(exercise.technique) ||
        el('p', { class: 'empty-note' }, 'No technique notes yet. Add your own in Plan → Exercise library.')
    ];
  }
  return [
    userNotes(exercise.technique),
    el('p', { class: 'tech-muscles' }, technique.muscles.join(' · ')),
    technique.variants
      ? el('section', { class: 'tech-section' }, [
          el('h3', {}, 'Options'),
          ...technique.variants.map((v) =>
            el('div', { class: 'tech-variant' }, [el('strong', {}, v.name), el('p', {}, v.text)])
          )
        ])
      : null,
    section('Setup', technique.setup),
    section('How to do it', technique.steps, true),
    section('Key cues', technique.cues),
    section('Common mistakes', technique.mistakes),
    demo(exercise),
    el(
      'a',
      { class: 'tech-video', href: videoSearchUrl(exercise.name), target: '_blank', rel: 'noopener' },
      'Watch on YouTube ↗'
    )
  ];
}

export function openTechnique(exercise) {
  // Remove directly rather than only in the 'close' event, which Chromium does
  // not always deliver promptly — closed dialogs would otherwise pile up.
  const dismiss = () => {
    if (dialog.open) dialog.close();
    dialog.remove();
  };

  const dialog = el('dialog', { class: 'tech-dialog', 'aria-labelledby': 'tech-title' }, [
    el('div', { class: 'tech-head' }, [
      el('h2', { id: 'tech-title' }, exercise.name),
      el('button', { type: 'button', class: 'icon', 'aria-label': 'Close', onclick: dismiss }, '×')
    ]),
    el('div', { class: 'tech-body' }, body(exercise, techniqueFor(exercise.id)))
  ]);

  // Tapping the dimmed backdrop closes it; the click target is the dialog itself.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dismiss();
  });
  // Escape and the Android back gesture close the dialog natively.
  dialog.addEventListener('close', () => dialog.remove());
  for (const stale of document.querySelectorAll('dialog.tech-dialog')) stale.remove();

  document.body.append(dialog);
  dialog.showModal();
}
