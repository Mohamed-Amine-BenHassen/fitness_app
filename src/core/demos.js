// Short looping demo of each exercise, shown in the technique dialog after the
// written description. The files live in demos/<exercise id>.webp and are
// precached by the service worker, so they play offline.
//
// "A / B" exercises show the first option only.

export const DEMO_IDS = [
  // push
  'incline-db-press',
  'flat-db-machine-press',
  'seated-db-shoulder-press',
  'cable-lateral-raise',
  'overhead-triceps-extension',
  'triceps-pushdown',
  'machine-chest-press-dips',
  'db-lateral-raise',
  // pull
  'pullup-wide-lat-pulldown',
  'chest-supported-row',
  'seated-cable-row-wide',
  'face-pull',
  'rear-delt-fly',
  'db-cable-curl',
  'barbell-chest-supported-row',
  'lat-pulldown-neutral',
  'single-arm-db-row',
  'incline-db-curl',
  'hammer-curl',
  // legs
  'back-squat',
  'leg-press',
  'bulgarian-split-squat',
  'leg-extension',
  'standing-calf-raise',
  'hanging-leg-raise',
  'romanian-trap-bar-deadlift',
  'lying-leg-curl',
  'hip-thrust-back-extension',
  'leg-press-feet-high',
  'seated-calf-raise',
  'cable-crunch'
];

const WITH_DEMO = new Set(DEMO_IDS);

// Relative to index.html. Null for exercises the user added themselves.
export function demoFor(exerciseId) {
  return WITH_DEMO.has(exerciseId) ? `./demos/${exerciseId}.webp` : null;
}
