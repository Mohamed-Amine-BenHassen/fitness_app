import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultDayPick, normalizeDayPick } from '../src/core/recipes.js';
import {
  addOwnItem,
  amountText,
  buildGroceries,
  clearChecked,
  createList,
  listProgress,
  missingShopData,
  normalizeList,
  normalizeSpan,
  portionsFor,
  rebuildList,
  removeItem,
  toggleItem
} from '../src/core/shopping.js';

const pick = (picks = {}, treat = false) => {
  const base = defaultDayPick();
  return { picks: { ...base.picks, ...picks }, treat };
};
const item = (list, id) => list.items.find((i) => i.id === id);

test('every recipe has shopping data and it only names known items', () => {
  assert.deepEqual(missingShopData(), []);
});

test('portions: every slot once a day; treat nights swap dinner and post-gym', () => {
  const rows = portionsFor(pick(), { days: 7, treats: 2 });
  const by = Object.fromEntries(rows.map((r) => [r.recipe.name, r.portions]));
  // Chicken rice bowl is both lunch (7) and dinner (7 - 2).
  assert.equal(by['Chicken rice bowl'], 12);
  assert.equal(by['Skyr bowl'], 7);
  assert.equal(by['Tuna salad'], 5);
  assert.equal(by['Protein pizza'], 2);
  assert.equal(by['Shrimp buldak'], undefined, 'only the picked treat is bought');
});

test('no treats: the treat recipe is not on the list', () => {
  const names = portionsFor(pick(), { days: 3, treats: 0 }).map((r) => r.recipe.name);
  assert.ok(!names.includes('Protein pizza'));
});

test('amounts add up across recipes and round to shop sizes', () => {
  const { items, pantry } = buildGroceries(pick(), { days: 7, treats: 0 });
  const get = (id) => items.find((i) => i.id === id);
  // Skyr: bowl 300×7 + snack 200×7 = 3500 g.
  assert.equal(get('skyr').qty, 3500);
  // Chicken: rice bowl 200 g × 14.
  assert.equal(get('chicken').qty, 2800);
  // Eggs: Eggs + apple 2 × 7.
  assert.equal(get('eggs').qty, 14);
  // Lettuce: tuna salad ¼ head × 7 = 1.75 → 2 heads.
  assert.equal(get('lettuce').qty, 2);
  // Rice 75 × 14 = 1050.
  assert.equal(get('rice').qty, 1050);
  assert.equal(get('tuna').qty, 7);
  assert.ok(pantry.some((p) => p.name === 'Cinnamon'));
  // Sorted by category: meat before dairy before produce.
  const cats = items.map((i) => i.category);
  assert.ok(cats.indexOf('Meat & fish') < cats.indexOf('Dairy & eggs'));
  assert.ok(cats.indexOf('Dairy & eggs') < cats.indexOf('Fruit & veg'));
});

test('Mensa adds nothing to buy', () => {
  const plain = buildGroceries(pick({ lunch: 'mensa', dinner: 'mensa' }), { days: 1 });
  assert.equal(plain.items.find((i) => i.id === 'chicken'), undefined);
});

test('amounts read as kg, L and counts', () => {
  assert.equal(amountText(3500, 'g'), '3.5 kg');
  assert.equal(amountText(250, 'ml'), '250 ml');
  assert.equal(amountText(1750, 'ml'), '1.75 L');
  assert.equal(amountText(14, 'eggs'), '14 eggs');
  assert.equal(amountText(null, ''), '');
});

test('span stays in range', () => {
  assert.deepEqual(normalizeSpan({ days: 99, treats: 5 }), { days: 14, treats: 5 });
  assert.deepEqual(normalizeSpan({ days: 2, treats: 5 }), { days: 2, treats: 2 });
  assert.deepEqual(normalizeSpan({ days: 'x', treats: -1 }), { days: 7, treats: 0 });
});

test('tick, add your own, remove, clear ticked', () => {
  let list = createList(pick(), { days: 7 }, 1000);
  assert.equal(list.days, 7);
  assert.ok(list.meals.includes('Chicken rice bowl × 14'));
  list = toggleItem(list, 'skyr');
  assert.equal(item(list, 'skyr').checked, true);
  list = addOwnItem(list, '  Kitchen paper  ', 2000);
  const own = list.items.at(-1);
  assert.deepEqual([own.name, own.own, own.category], ['Kitchen paper', true, 'Own items']);
  assert.equal(addOwnItem(list, '   ', 3000), list, 'blank names are ignored');
  const { done, total } = listProgress(list);
  assert.equal(done, 1);
  assert.equal(total, list.items.length + list.pantry.length);
  list = clearChecked(list);
  assert.equal(item(list, 'skyr'), undefined);
  list = removeItem(list, own.id);
  assert.ok(!list.items.some((i) => i.own));
});

test('adding your own item works with no list yet', () => {
  const list = addOwnItem(null, 'Bin bags', 5);
  assert.equal(list.items.length, 1);
  assert.equal(list.days, 0);
});

test('rebuilding keeps ticks and your own items', () => {
  let list = toggleItem(createList(pick(), { days: 7 }, 1), 'eggs');
  list = addOwnItem(list, 'Foil', 2);
  const next = rebuildList(list, pick({ breakfast: 'protein-pancakes' }), { days: 3 }, 3);
  assert.equal(next.days, 3);
  assert.equal(item(next, 'eggs').checked, true);
  assert.ok(next.items.some((i) => i.own && i.name === 'Foil'));
  assert.ok(item(next, 'quark'), 'new recipe items appear');
  assert.equal(item(next, 'oats').qty, 150, 'pancakes 50 g × 3');
});

test('stored lists are validated', () => {
  assert.equal(normalizeList(null), null);
  assert.equal(normalizeList({ items: 'x' }), null);
  const list = normalizeList({
    builtAt: 5,
    days: 7,
    treats: 1,
    items: [{ id: 'a', name: 'A', category: 'Nope', qty: -1, checked: 1 }, { id: '', name: 'bad' }, 'junk'],
    pantry: [{ id: 'p', name: 'Salt' }]
  });
  assert.deepEqual(list.items, [{ id: 'a', name: 'A', category: 'Own items', qty: null, unit: '', checked: true, own: false }]);
  assert.equal(list.pantry.length, 1);
  assert.deepEqual([list.days, list.treats], [7, 1]);
  assert.equal(normalizeList({ days: 0, items: [] }).days, 0);
});

test('a saved day pick survives unknown recipes and slots', () => {
  const saved = normalizeDayPick({ picks: { lunch: 'kofta-plate', dinner: 'gone', extra: 'x' }, treat: 1 });
  assert.equal(saved.picks.lunch, 'kofta-plate');
  assert.equal(saved.picks.dinner, defaultDayPick().picks.dinner);
  assert.equal(saved.picks.extra, undefined);
  assert.equal(saved.treat, true);
  assert.deepEqual(normalizeDayPick(null), defaultDayPick());
});
