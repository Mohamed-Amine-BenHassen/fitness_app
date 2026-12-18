// Grocery list: what to buy for N days of the recipe-book day plan, and the
// saved list you tick off in the shop (plus items of your own). Pure module;
// src/data/store.js keeps the list per device, outside backups.

import { RECIPE_SLOTS, TREAT_REPLACES, dayPlan } from './recipes.js';

export const CATEGORIES = Object.freeze([
  'Meat & fish',
  'Dairy & eggs',
  'Fruit & veg',
  'Bread, rice & pasta',
  'Tins & jars',
  'Frozen',
  'Supplements',
  'Own items'
]);

// Item catalogue. unit: g | ml | a count noun (shown after the number). Counts
// round up when shopping: you can't buy 0.25 of a lettuce.
const ITEMS = {
  chicken: { name: 'Chicken breast (raw, halal)', category: 'Meat & fish', unit: 'g' },
  mince: { name: 'Beef mince 5% (halal)', category: 'Meat & fish', unit: 'g' },
  prawns: { name: 'Prawns (raw)', category: 'Meat & fish', unit: 'g' },
  salmon: { name: 'Salmon fillet', category: 'Meat & fish', unit: 'g' },
  tuna: { name: 'Tuna in water', category: 'Tins & jars', unit: 'tins' },

  skyr: { name: 'Skyr', category: 'Dairy & eggs', unit: 'g' },
  quark: { name: 'Quark', category: 'Dairy & eggs', unit: 'g' },
  cottage: { name: 'Cottage cheese', category: 'Dairy & eggs', unit: 'g' },
  yogurt: { name: 'Greek yogurt', category: 'Dairy & eggs', unit: 'g' },
  milk: { name: 'Milk 1.5%', category: 'Dairy & eggs', unit: 'ml' },
  eggs: { name: 'Eggs', category: 'Dairy & eggs', unit: 'eggs' },
  eggWhites: { name: 'Egg whites (carton)', category: 'Dairy & eggs', unit: 'g' },
  mozzarella: { name: 'Light mozzarella', category: 'Dairy & eggs', unit: 'g' },
  parmesan: { name: 'Parmesan', category: 'Dairy & eggs', unit: 'g' },
  lightCheese: { name: 'Light grated cheese', category: 'Dairy & eggs', unit: 'g' },

  banana: { name: 'Bananas', category: 'Fruit & veg', unit: 'pcs' },
  apple: { name: 'Apples', category: 'Fruit & veg', unit: 'pcs' },
  lemon: { name: 'Lemons', category: 'Fruit & veg', unit: 'pcs' },
  lime: { name: 'Limes', category: 'Fruit & veg', unit: 'pcs' },
  tomato: { name: 'Tomatoes', category: 'Fruit & veg', unit: 'pcs' },
  onion: { name: 'Onions', category: 'Fruit & veg', unit: 'pcs' },
  redOnion: { name: 'Red onions', category: 'Fruit & veg', unit: 'pcs' },
  garlic: { name: 'Garlic', category: 'Fruit & veg', unit: 'cloves' },
  pepper: { name: 'Peppers', category: 'Fruit & veg', unit: 'pcs' },
  cucumber: { name: 'Cucumbers', category: 'Fruit & veg', unit: 'pcs' },
  lettuce: { name: 'Lettuce', category: 'Fruit & veg', unit: 'heads' },
  spinach: { name: 'Spinach', category: 'Fruit & veg', unit: 'g' },
  mushrooms: { name: 'Mushrooms', category: 'Fruit & veg', unit: 'g' },
  potatoes: { name: 'Potatoes', category: 'Fruit & veg', unit: 'g' },
  greens: { name: 'Green beans or broccoli', category: 'Fruit & veg', unit: 'g' },
  springOnion: { name: 'Spring onions', category: 'Fruit & veg', unit: 'pcs' },
  ginger: { name: 'Ginger', category: 'Fruit & veg', unit: 'g' },

  oats: { name: 'Oats', category: 'Bread, rice & pasta', unit: 'g' },
  rice: { name: 'Rice (raw)', category: 'Bread, rice & pasta', unit: 'g' },
  pasta: { name: 'Pasta (dry)', category: 'Bread, rice & pasta', unit: 'g' },
  bread: { name: 'Wholegrain bread', category: 'Bread, rice & pasta', unit: 'slices' },
  wraps: { name: 'Wholegrain wraps', category: 'Bread, rice & pasta', unit: 'pcs' },
  tortillas: { name: 'Small corn tortillas', category: 'Bread, rice & pasta', unit: 'pcs' },
  riceCakes: { name: 'Rice cakes', category: 'Bread, rice & pasta', unit: 'pcs' },
  flour: { name: 'Pizza flour (Tipo 00 or 405/550)', category: 'Bread, rice & pasta', unit: 'g' },
  tteok: { name: 'Tteok rice cakes', category: 'Bread, rice & pasta', unit: 'g' },
  buldak: { name: 'Buldak ramen', category: 'Bread, rice & pasta', unit: 'packs' },

  passata: { name: 'Passata', category: 'Tins & jars', unit: 'g' },
  salsa: { name: 'Salsa', category: 'Tins & jars', unit: 'g' },

  frozenVeg: { name: 'Frozen veg / stir-fry mix', category: 'Frozen', unit: 'g' },
  berries: { name: 'Berries (frozen is fine)', category: 'Frozen', unit: 'g' },

  isoclear: { name: 'Isoclear', category: 'Supplements', unit: 'scoops' }
};

// Pantry staples: no amounts, just "check you have it".
const PANTRY = {
  oil: 'Cooking oil',
  oliveOil: 'Olive oil',
  salt: 'Salt & pepper',
  paprika: 'Paprika',
  garlicPowder: 'Garlic powder',
  cumin: 'Cumin',
  oregano: 'Oregano',
  cinnamon: 'Cinnamon',
  chilli: 'Chilli (flakes or fresh)',
  zaatar: 'Za’atar',
  bakingPowder: 'Baking powder',
  yeast: 'Dry yeast',
  soy: 'Soy sauce',
  sesame: 'Sesame seeds',
  parsley: 'Fresh parsley',
  dill: 'Fresh dill'
};

// What one portion of each recipe needs, keyed by recipe name: [[item, amount]]
// and pantry staples. Read from the recipe text; a "salad" or "handful" is
// turned into a shop-sized amount.
const SHOP = {
  // Breakfast
  'Skyr bowl': { buy: [['skyr', 300], ['oats', 40], ['banana', 1]], pantry: ['cinnamon'] },
  'Protein pancakes': { buy: [['eggs', 3], ['quark', 100], ['oats', 50], ['banana', 0.5]], pantry: ['bakingPowder', 'cinnamon', 'oil'] },
  'Omelette + toast': { buy: [['eggs', 3], ['spinach', 30], ['tomato', 0.5], ['onion', 0.25], ['bread', 2], ['skyr', 150]], pantry: ['oil', 'salt'] },
  'Protein porridge': { buy: [['oats', 50], ['milk', 250], ['skyr', 150], ['banana', 0.5]], pantry: ['cinnamon'] },
  // Snack 10:00
  'Eggs + apple': { buy: [['eggs', 2], ['apple', 1]], pantry: [] },
  'Cottage cheese + berries': { buy: [['cottage', 250], ['berries', 100]], pantry: [] },
  'Isoclear + banana': { buy: [['isoclear', 1], ['banana', 1]], pantry: [] },
  // Lunch & dinner
  'Chicken rice bowl': { buy: [['chicken', 200], ['rice', 75], ['frozenVeg', 200], ['yogurt', 100], ['garlic', 1], ['lemon', 0.5]], pantry: ['oil', 'paprika', 'garlicPowder', 'cumin', 'salt'] },
  'Bolognese pasta': { buy: [['pasta', 80], ['mince', 150], ['passata', 150], ['onion', 0.5], ['garlic', 1], ['parmesan', 15]], pantry: ['oregano', 'salt'] },
  'Home döner wrap': { buy: [['chicken', 180], ['wraps', 1], ['lettuce', 0.25], ['tomato', 1], ['redOnion', 0.25], ['yogurt', 80], ['garlic', 1]], pantry: ['oil', 'paprika', 'cumin', 'oregano', 'garlicPowder', 'cinnamon', 'salt'] },
  'Beef tacos': { buy: [['tortillas', 3], ['mince', 180], ['salsa', 60], ['lightCheese', 30], ['lettuce', 0.25], ['lime', 0.5]], pantry: ['cumin', 'paprika', 'chilli', 'garlicPowder', 'oregano', 'salt'] },
  'Prawn stir-fry': { buy: [['prawns', 200], ['frozenVeg', 300], ['rice', 75], ['garlic', 1], ['ginger', 10]], pantry: ['soy', 'chilli', 'oil'] },
  'Beef & egg skillet': { buy: [['mince', 150], ['eggs', 2], ['pepper', 1], ['onion', 0.5], ['rice', 60]], pantry: ['paprika', 'cumin', 'salt'] },
  'Salmon & potatoes': { buy: [['salmon', 180], ['potatoes', 250], ['greens', 150], ['lemon', 1], ['skyr', 100]], pantry: ['dill', 'salt', 'oil'] },
  'Kofta plate': { buy: [['mince', 180], ['onion', 0.25], ['garlic', 2], ['rice', 60], ['lettuce', 0.25], ['tomato', 1], ['yogurt', 80]], pantry: ['parsley', 'cumin', 'paprika', 'salt'] },
  Mensa: { buy: [], pantry: [] },
  // Snack 16:00
  'Isoclear + skyr': { buy: [['isoclear', 1], ['skyr', 200]], pantry: [] },
  'Eggs + rice cake': { buy: [['eggs', 3], ['riceCakes', 1]], pantry: ['salt', 'chilli'] },
  // Post-gym
  'Tuna salad': { buy: [['tuna', 1], ['lettuce', 0.25], ['cucumber', 0.5], ['tomato', 1], ['redOnion', 0.25], ['lemon', 0.5], ['bread', 1]], pantry: ['oliveOil', 'salt'] },
  'Cottage bowl': { buy: [['cottage', 250], ['cucumber', 0.5], ['tomato', 1], ['pepper', 0.5]], pantry: ['salt', 'chilli', 'zaatar'] },
  'Veg omelette': { buy: [['eggs', 2], ['eggWhites', 150], ['spinach', 30], ['mushrooms', 80], ['pepper', 0.5]], pantry: ['oil', 'salt'] },
  'Skyr pudding': { buy: [['skyr', 250], ['isoclear', 1], ['berries', 100]], pantry: [] },
  'Garlic prawns + veg': { buy: [['prawns', 150], ['frozenVeg', 300], ['garlic', 2], ['lemon', 0.5]], pantry: ['oil', 'chilli'] },
  // Treat nights
  'Protein pizza': { buy: [['flour', 150], ['passata', 70], ['garlic', 1], ['mozzarella', 80], ['tuna', 1], ['redOnion', 0.25]], pantry: ['yeast', 'salt', 'oregano', 'oliveOil'] },
  'Shrimp buldak': { buy: [['buldak', 1], ['prawns', 150], ['eggs', 2], ['garlic', 1], ['springOnion', 1]], pantry: ['oil', 'sesame'] },
  'Buldak + tteokbokki': { buy: [['buldak', 1], ['tteok', 70], ['prawns', 150], ['eggs', 2], ['garlic', 1]], pantry: ['oil'] },
  'Pasta night': { buy: [['pasta', 100], ['mince', 200], ['passata', 200], ['onion', 0.5], ['garlic', 1], ['parmesan', 20]], pantry: ['oregano'] }
};

export function shopFor(recipeName) {
  return SHOP[recipeName] || null;
}

// Every recipe in the book has a shopping entry, and every entry names real items.
export function missingShopData() {
  const names = new Set(RECIPE_SLOTS.flatMap((slot) => slot.recipes.map((r) => r.name)));
  const problems = [...names].filter((name) => !SHOP[name]).map((name) => `no shop data: ${name}`);
  for (const [name, { buy, pantry }] of Object.entries(SHOP)) {
    if (!names.has(name)) problems.push(`shop data for unknown recipe: ${name}`);
    for (const [item] of buy) if (!ITEMS[item]) problems.push(`${name}: unknown item ${item}`);
    for (const key of pantry) if (!PANTRY[key]) problems.push(`${name}: unknown pantry ${key}`);
  }
  return problems;
}

export const MAX_DAYS = 14;

// Days and treat nights as whole numbers in range: 1–14 days, treats ≤ days.
export function normalizeSpan({ days, treats } = {}) {
  const d = Math.min(MAX_DAYS, Math.max(1, Math.round(Number(days)) || 7));
  const t = Math.min(d, Math.max(0, Math.round(Number(treats)) || 0));
  return { days: d, treats: t };
}

// How many portions of each recipe N days of the plan need: every slot once a
// day, except that each treat night swaps dinner and post-gym for the treat.
// [{ recipe, portions }], one row per recipe (lunch and dinner merge).
export function portionsFor(dayPick, span) {
  const { days, treats } = normalizeSpan(span);
  const counts = new Map();
  for (const { slot, recipe } of dayPlan(dayPick)) {
    let portions = days;
    if (slot.id === 'treat') portions = treats;
    else if (TREAT_REPLACES.includes(slot.id)) portions = days - treats;
    if (portions <= 0) continue;
    const row = counts.get(recipe.name) || { recipe, portions: 0 };
    row.portions += portions;
    counts.set(recipe.name, row);
  }
  return [...counts.values()];
}

// Shop-sized amount: whole units for counts, 10 g steps up to 100, 50 above.
function roundAmount(qty, unit) {
  if (unit !== 'g' && unit !== 'ml') return Math.ceil(qty - 1e-9);
  if (qty <= 100) return Math.ceil(qty / 10) * 10;
  return Math.ceil(qty / 50) * 50;
}

export function amountText(qty, unit) {
  if (qty === null || qty === undefined) return '';
  if (unit === 'g') return qty >= 1000 ? `${(qty / 1000).toLocaleString('en-US', { maximumFractionDigits: 2 })} kg` : `${qty} g`;
  if (unit === 'ml') return qty >= 1000 ? `${(qty / 1000).toLocaleString('en-US', { maximumFractionDigits: 2 })} L` : `${qty} ml`;
  return `${qty} ${unit}`;
}

// The list to buy: [{ id, name, category, qty, unit }] in category order, then
// pantry staples [{ id, name }] to check at home.
export function buildGroceries(dayPick, span) {
  const totals = new Map();
  const pantry = new Set();
  for (const { recipe, portions } of portionsFor(dayPick, span)) {
    const shop = SHOP[recipe.name];
    if (!shop) continue;
    for (const [item, qty] of shop.buy) totals.set(item, (totals.get(item) || 0) + qty * portions);
    for (const key of shop.pantry) pantry.add(key);
  }
  const order = (category) => CATEGORIES.indexOf(category);
  const items = [...totals.entries()]
    .map(([id, qty]) => ({ id, ...ITEMS[id], qty: roundAmount(qty, ITEMS[id].unit) }))
    .sort((a, b) => order(a.category) - order(b.category) || a.name.localeCompare(b.name));
  const staples = Object.keys(PANTRY)
    .filter((key) => pantry.has(key))
    .map((key) => ({ id: `pantry-${key}`, name: PANTRY[key] }));
  return { items, pantry: staples };
}

// ---------- the saved list ----------
// { builtAt, days, treats, meals: [text], items: [{ id, name, category, qty,
// unit, checked, own }], pantry: [{ id, name, checked }] } or null.

export function createList(dayPick, span, now) {
  const { days, treats } = normalizeSpan(span);
  const { items, pantry } = buildGroceries(dayPick, { days, treats });
  const meals = portionsFor(dayPick, { days, treats }).map(({ recipe, portions }) => `${recipe.name} × ${portions}`);
  return {
    builtAt: now,
    days,
    treats,
    meals,
    items: items.map((item) => ({ ...item, checked: false, own: false })),
    pantry: pantry.map((item) => ({ ...item, checked: false }))
  };
}

// Rebuilding keeps your own items and anything you already ticked.
export function rebuildList(list, dayPick, span, now) {
  const next = createList(dayPick, span, now);
  if (!list) return next;
  const ticked = new Set([...list.items, ...list.pantry].filter((i) => i.checked).map((i) => i.id));
  const own = list.items.filter((i) => i.own);
  return {
    ...next,
    items: [...next.items.map((i) => ({ ...i, checked: ticked.has(i.id) })), ...own],
    pantry: next.pantry.map((i) => ({ ...i, checked: ticked.has(i.id) }))
  };
}

export function emptyList(now) {
  return { builtAt: now, days: 0, treats: 0, meals: [], items: [], pantry: [] };
}

export function toggleItem(list, id) {
  const flip = (i) => (i.id === id ? { ...i, checked: !i.checked } : i);
  return { ...list, items: list.items.map(flip), pantry: list.pantry.map(flip) };
}

export function addOwnItem(list, name, now) {
  const clean = String(name || '').trim().slice(0, 80);
  const base = list || emptyList(now);
  if (!clean) return base;
  const id = `own-${now}-${base.items.length}`;
  return {
    ...base,
    items: [...base.items, { id, name: clean, category: 'Own items', qty: null, unit: '', checked: false, own: true }]
  };
}

export function removeItem(list, id) {
  return { ...list, items: list.items.filter((i) => i.id !== id), pantry: list.pantry.filter((i) => i.id !== id) };
}

export function clearChecked(list) {
  return { ...list, items: list.items.filter((i) => !i.checked), pantry: list.pantry.filter((i) => !i.checked) };
}

export function listProgress(list) {
  const all = list ? [...list.items, ...list.pantry] : [];
  return { done: all.filter((i) => i.checked).length, total: all.length };
}

// Whatever came out of storage, as a valid list or null.
export function normalizeList(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items)) return null;
  const text = (value) => String(value ?? '').trim();
  const items = raw.items
    .filter((i) => i && typeof i === 'object' && text(i.id) && text(i.name))
    .map((i) => ({
      id: text(i.id),
      name: text(i.name),
      category: CATEGORIES.includes(i.category) ? i.category : 'Own items',
      qty: Number.isFinite(i.qty) && i.qty > 0 ? i.qty : null,
      unit: text(i.unit),
      checked: Boolean(i.checked),
      own: Boolean(i.own)
    }));
  const pantry = (Array.isArray(raw.pantry) ? raw.pantry : [])
    .filter((i) => i && typeof i === 'object' && text(i.id) && text(i.name))
    .map((i) => ({ id: text(i.id), name: text(i.name), checked: Boolean(i.checked) }));
  // A list of only your own items has no span (days 0).
  const span = raw.days === 0 ? { days: 0, treats: 0 } : normalizeSpan(raw);
  return {
    builtAt: Number.isFinite(raw.builtAt) ? raw.builtAt : 0,
    ...span,
    meals: Array.isArray(raw.meals) ? raw.meals.map(text).filter(Boolean) : [],
    items,
    pantry
  };
}
