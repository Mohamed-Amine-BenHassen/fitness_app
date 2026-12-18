import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RECIPE_CHAPTERS,
  RECIPE_SLOTS,
  TREAT_REPLACES,
  dayPlan,
  dayPlanEntries,
  dayPlanTotals,
  defaultDayPick,
  recipeEntry,
  recipeIn,
  slotById
} from '../src/core/recipes.js';
import { addEntry, dayMacros } from '../src/core/nutrition.js';
import { defaultState } from '../src/core/schema.js';

test('every recipe is complete and ids are unique within a slot', () => {
  for (const slot of RECIPE_SLOTS) {
    assert.ok(slot.recipes.length > 0, slot.id);
    const ids = slot.recipes.map((r) => r.id);
    assert.equal(new Set(ids).size, ids.length, `duplicate id in ${slot.id}`);
    for (const r of slot.recipes) {
      assert.match(r.id, /^[a-z0-9-]+$/);
      assert.ok(r.name && r.method, r.id);
      assert.ok(r.protein > 0 && r.kcal > 0, r.id);
      assert.ok(r.ingredients.length > 0 && r.steps.length > 0, r.id);
    }
  }
});

test('lunch and dinner offer the same recipes; every chapter points at a slot', () => {
  assert.deepEqual(
    slotById('lunch').recipes.map((r) => r.id),
    slotById('dinner').recipes.map((r) => r.id)
  );
  for (const chapter of RECIPE_CHAPTERS) assert.ok(slotById(chapter.slotId), chapter.id);
});

test('the default day is the first recipe of every slot, treat off', () => {
  const totals = dayPlanTotals(defaultDayPick());
  // Skyr bowl 39/445 + Eggs + apple 12/235 + Chicken rice bowl 58/600 twice
  // + Isoclear + skyr 45/230 + Tuna salad 32/330.
  assert.deepEqual(totals, { protein: 39 + 12 + 58 + 45 + 58 + 32, kcal: 445 + 235 + 600 + 230 + 600 + 330 });
});

test('a treat night replaces dinner and post-gym', () => {
  const pick = { ...defaultDayPick(), treat: true };
  const rows = dayPlan(pick);
  const off = rows.filter((row) => !row.on).map((row) => row.slot.id);
  assert.deepEqual(off, [...TREAT_REPLACES]);
  const pizza = recipeIn('treat', 'protein-pizza');
  assert.deepEqual(dayPlanTotals(pick), { protein: 39 + 12 + 58 + 45 + pizza.protein, kcal: 445 + 235 + 600 + 230 + pizza.kcal });
});

test('changing one pick changes only that slot; unknown picks fall back', () => {
  const base = defaultDayPick();
  const pick = { ...base, picks: { ...base.picks, dinner: 'salmon-potatoes', snack1: 'nope' } };
  const rows = dayPlan(pick);
  assert.equal(rows.find((r) => r.slot.id === 'dinner').recipe.name, 'Salmon & potatoes');
  assert.equal(rows.find((r) => r.slot.id === 'snack1').recipe.id, 'eggs-apple');
  assert.equal(dayPlanTotals(pick).kcal, dayPlanTotals(base).kcal - 600 + 650);
  assert.deepEqual(dayPlan(undefined).length, RECIPE_SLOTS.length);
});

test('logged recipes add their protein and calories to the day', () => {
  const entries = dayPlanEntries(defaultDayPick());
  assert.equal(entries.length, 6);
  assert.deepEqual(recipeEntry(recipeIn('breakfast', 'skyr-bowl')), { label: 'Recipe · Skyr bowl', grams: 39, kcal: 445 });
  const state = entries.reduce((s, e) => addEntry(s, '2026-12-18', e, 1), defaultState());
  const macros = dayMacros(state, '2026-12-18');
  const totals = dayPlanTotals(defaultDayPick());
  assert.equal(macros.protein, totals.protein);
  assert.equal(macros.kcal, totals.kcal);
});
