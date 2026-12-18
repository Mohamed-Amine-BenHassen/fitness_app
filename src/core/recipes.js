// Cut recipe book: halal, high-protein recipes per meal slot, and the day
// builder that adds one pick per slot up into the day's protein and calories.
// Pure module. The recipes are fixed content shipped with the app (not part of
// state or backups); only what you log from them lands in the Food log.

// Compact source rows: n name, k kcal, p protein (g), m method, i ingredients,
// s steps, t tip ('' for none). Expanded into readable objects below.
const MAIN_ROWS = [
  {n:'Chicken rice bowl',k:600,p:58,m:'Airfryer + rice cooker',i:['200 g raw halal chicken breast','75 g rice (raw)','200 g frozen veg','1 tsp oil','Paprika, garlic powder, cumin, salt','Sauce: 100 g Greek yogurt + 1 grated garlic clove + lemon + salt'],s:['Rinse the rice and start it in the rice cooker with 150 ml water.','Cut the chicken into bite-size pieces, toss with the oil and spices.','Airfry at 200 °C for 12 minutes, shaking halfway. Cut the biggest piece open: no pink means done.','Microwave the veg, or add it to the airfryer for the last 6 minutes.','Stir the sauce together. Build the bowl: rice, chicken, veg, sauce.'],t:'Make 4 portions on prep day. Reheat 3–4 minutes in the airfryer.'},
  {n:'Bolognese pasta',k:590,p:46,m:'Stove',i:['80 g pasta (dry)','150 g 5% beef mince','150 g passata','½ onion, 1 garlic clove','Oregano, salt, pepper','15 g parmesan'],s:['Brown the mince in a dry pan for 5 minutes.','Add chopped onion and garlic for 2 minutes.','Add passata and oregano, simmer 10 minutes.','Cook the pasta al dente in salted water.','Mix together and grate the parmesan on top.'],t:'Cook a triple batch of sauce and freeze portions.'},
  {n:'Home döner wrap',k:560,p:52,m:'Airfryer',i:['180 g raw chicken breast, in thin strips','1 wholegrain wrap','Lettuce, tomato, red onion','80 g yogurt-garlic sauce','Spices: paprika, cumin, oregano, garlic powder, pinch of cinnamon, salt','1 tsp oil'],s:['Toss the chicken strips with the oil and spices.','Airfry at 200 °C for 10–12 minutes, shaking once, until edges crisp.','Warm the wrap in a dry pan for 20 seconds a side.','Spread sauce, add salad, then chicken. Roll tightly.'],t:'Tastes like the shop at half the calories.'},
  {n:'Beef tacos',k:600,p:46,m:'Stove',i:['3 small corn tortillas','180 g 5% beef mince','Taco spices: cumin, paprika, chilli, garlic, oregano, salt','4 tbsp salsa','30 g light grated cheese','Lettuce, lime'],s:['Brown the mince in a dry pan, add the spices and 3 tbsp water, cook 3 minutes.','Warm the tortillas in a dry pan, 30 seconds a side.','Fill with mince, lettuce, salsa and cheese.','Squeeze lime over.'],t:''},
  {n:'Prawn stir-fry',k:590,p:50,m:'Stove + rice cooker',i:['200 g raw prawns','300 g stir-fry veg','75 g rice (raw)','1 tbsp soy sauce','1 garlic clove, small piece of ginger, chilli','1 tsp oil'],s:['Start the rice.','Heat the oil until very hot, add garlic, ginger and chilli for 20 seconds.','Add veg, stir-fry 3–4 minutes.','Add prawns and soy, cook about 2 minutes until pink all through.','Serve over the rice.'],t:'High heat and a moving pan keep veg crisp.'},
  {n:'Beef & egg skillet',k:600,p:52,m:'Stove',i:['150 g 5% beef mince','2 eggs','1 pepper, ½ onion','Paprika, cumin, salt','60 g rice (raw)'],s:['Start the rice.','Brown the mince in a dry pan for 4 minutes.','Add sliced pepper and onion and spices, cook 3 minutes.','Push to the side, crack in the eggs, scramble and fold through.','Serve with the rice.'],t:'One pan, ten minutes.'},
  {n:'Salmon & potatoes',k:650,p:53,m:'Airfryer',i:['180 g salmon fillet','250 g potatoes, in wedges','Green beans or broccoli','Salt, pepper, lemon','Dip: 100 g skyr + dill + lemon + salt'],s:['Toss the wedges with salt and a few drops of oil.','Airfry at 200 °C for 10 minutes.','Add the salmon and veg to the basket, season, and airfry 10–12 minutes more.','Stir the dip together and serve with lemon.'],t:'Good for Sunday too, with half the potatoes.'},
  {n:'Kofta plate',k:600,p:50,m:'Airfryer',i:['180 g 5% beef mince','¼ onion grated, 1 garlic clove','Parsley, cumin, paprika, salt','60 g rice (raw)','Salad','80 g yogurt-garlic sauce'],s:['Start the rice.','Mix mince, onion, garlic, parsley and spices with your hands, shape 4 fingers.','Airfry at 190 °C for 12 minutes, turning halfway.','Plate with rice, salad and sauce.'],t:'Shape a double batch and freeze half raw.'},
  {n:'Mensa',k:650,p:35,m:'Uni',i:['Fish or egg dish','Big portion of veg or salad','One small carb side'],s:['Choose the dish by its protein first.','Fill half the plate with veg.','One carb side only, sauce half or on the side.','No dessert, water to drink.'],t:'Mensa portions run low on protein: on Mensa days, have the Isoclear + skyr snack at 16:00.'}
];

const SLOT_ROWS = [
  {id:'breakfast',name:'Breakfast',time:'06:30',sub:'~450 kcal · ~40 g protein',r:[
    {n:'Skyr bowl',k:445,p:39,m:'No cooking',i:['300 g skyr','40 g oats','1 banana','Pinch of cinnamon'],s:['Spoon the skyr into a bowl.','Stir in the oats. For a softer texture, prep it the night before and leave it in the fridge.','Slice the banana on top and add cinnamon.'],t:'The default. Two minutes, no washing up.'},
    {n:'Protein pancakes',k:460,p:38,m:'Blender + stove',i:['3 eggs','100 g quark','50 g oats','½ banana','Pinch of baking powder and cinnamon','1 tsp oil'],s:['Blend everything except the oil for 30 seconds until smooth.','Let the batter rest 2 minutes so the oats soak.','Heat a non-stick pan on medium, wipe it with the oil using kitchen paper.','Pour small pancakes (about 3 tbsp each). Flip when bubbles appear, about 2 minutes a side.','Serve plain or with a few berries.'],t:'Weekend option. Keep the heat medium, or the outside burns before the middle sets.'},
    {n:'Omelette + toast',k:460,p:42,m:'Stove',i:['3 eggs','Handful of spinach, ½ tomato, ¼ onion','1 tsp oil','2 slices wholegrain bread','150 g skyr (on the side)'],s:['Chop the onion and tomato small.','Heat the oil in a pan, soften the onion 2 minutes, add spinach and tomato for 1 minute.','Whisk the eggs with salt and pepper, pour over the veg.','Cook on low until the top is just set, about 3 minutes, then fold.','Toast the bread. Eat the skyr on the side.'],t:''},
    {n:'Protein porridge',k:450,p:36,m:'Rice cooker or stove',i:['50 g oats','250 ml milk (1.5%)','150 g skyr','½ banana','Cinnamon'],s:['Put oats and milk in the rice cooker on the porridge setting, or simmer on the stove 5 minutes while stirring.','Take it off the heat and let it cool 1 minute.','Stir in the skyr. Adding it off the heat keeps it creamy instead of grainy.','Top with sliced banana and cinnamon.'],t:''}]},
  {id:'snack1',name:'Snack',time:'10:00',sub:'~230 kcal',r:[
    {n:'Eggs + apple',k:235,p:12,m:'Batch boiled',i:['2 boiled eggs','1 apple'],s:['Boil water, lower the eggs in with a spoon.','Cook 9 minutes for firm yolks.','Move them straight into cold water for 2 minutes, then peel.','Boil 7–10 at once on prep day; they keep 5 days in the fridge.'],t:''},
    {n:'Cottage cheese + berries',k:230,p:28,m:'No cooking',i:['250 g cottage cheese','100 g berries (frozen is fine)'],s:['Tip the cottage cheese into a box.','Add berries on top. Frozen ones thaw by mid-morning in your bag.'],t:''},
    {n:'Isoclear + banana',k:205,p:26,m:'Shaker',i:['1 scoop Isoclear','300 ml cold water','1 banana'],s:['Water first, then the powder.','Shake 15 seconds, let the foam settle 1 minute.','Eat the banana with it.'],t:''}]},
  {id:'lunch',name:'Lunch',time:'13:00',sub:'~600 kcal · ~50 g protein',r:MAIN_ROWS},
  {id:'snack2',name:'Snack',time:'16:00',sub:'~230 kcal · don’t skip it',r:[
    {n:'Isoclear + skyr',k:230,p:45,m:'Shaker',i:['1 scoop Isoclear','200 g skyr'],s:['Shake the Isoclear with 300 ml cold water.','Eat the skyr pot alongside, or stir a little shake into it as a pudding.'],t:'Highest protein snack. Use it on days lunch came out light.'},
    {n:'Eggs + rice cake',k:265,p:19,m:'Batch boiled',i:['3 boiled eggs','1 rice cake','Salt, pepper, chilli flakes'],s:['Slice the eggs onto the rice cake.','Season with salt, pepper and chilli.'],t:''}]},
  {id:'dinner',name:'Pre-gym dinner',time:'18:30',sub:'~600 kcal · ~50 g protein · eat ~1 hour before training',r:MAIN_ROWS},
  {id:'post',name:'Post-gym',time:'21:30',sub:'~300 kcal · ~30 g protein · light, then bed',r:[
    {n:'Tuna salad',k:330,p:32,m:'No cooking',i:['1 tin tuna in water, drained','Lettuce, cucumber, tomato, ¼ red onion','1 tsp olive oil + lemon juice','1 slice wholegrain bread'],s:['Chop the veg into a big bowl.','Drain the tuna well and flake it on top.','Dress with the oil, lemon, salt and pepper.','Bread on the side.'],t:''},
    {n:'Cottage bowl',k:230,p:28,m:'No cooking',i:['250 g cottage cheese','½ cucumber, 1 tomato, ½ pepper','Salt, pepper, chilli or za’atar'],s:['Dice the veg.','Mix into the cottage cheese and season.'],t:'Slow protein, good right before sleep.'},
    {n:'Veg omelette',k:280,p:30,m:'Stove',i:['2 eggs + 150 g egg whites (carton)','Spinach, mushrooms, pepper','1 tsp oil'],s:['Soften the veg in the oil for 3 minutes.','Whisk eggs and egg whites with salt and pepper, pour in.','Cook on low until set, fold and serve.'],t:''},
    {n:'Skyr pudding',k:300,p:49,m:'No cooking',i:['250 g skyr','1 scoop Isoclear (powder, dry)','100 g berries'],s:['Stir the dry Isoclear powder into the skyr until smooth. It thickens into a fruity pudding.','Top with berries.'],t:'Tastes like dessert. Good for sweet cravings at night.'},
    {n:'Garlic prawns + veg',k:270,p:32,m:'Stove',i:['150 g raw prawns','300 g mixed veg (frozen stir-fry mix works)','1 tsp oil, 2 garlic cloves, chilli','Lemon'],s:['Heat the oil on high, add garlic and chilli for 20 seconds.','Add the veg and stir-fry 4 minutes.','Add the prawns and cook about 2 minutes until pink all through.','Squeeze lemon over and serve.'],t:''}]},
  {id:'treat',name:'Treat night',time:'',sub:'Replaces dinner + post-gym · max 2× a week',r:[
    {n:'Protein pizza',k:920,p:65,m:'Bosch + pizza oven',i:['150 g flour (Tipo 00 or 405/550)','95 ml lukewarm water, 1.5 g dry yeast, 3 g salt','70 g passata + garlic + oregano','80 g light mozzarella, patted dry','120 g cooked chicken or 1 tin tuna','¼ red onion, 1 tsp olive oil'],s:['Knead flour, water and yeast in the Bosch on low; add salt after 1–2 minutes; knead 8–10 minutes.','Cover and rise 1 hour, then shape a tight ball and rest 1.5 hours (or fridge 24 h for better flavour).','Heat the pizza oven fully. Mix passata, garlic, oregano and a pinch of salt.','Stretch the ball by hand to ~30 cm, leaving the rim untouched.','Thin sauce, mozzarella, chicken or tuna, onion. Don’t overload.','Bake about 90 seconds, turning every 20–30 seconds. Drizzle the oil after baking.'],t:'Start 3 hours ahead, or make the dough the night before.'},
    {n:'Shrimp buldak',k:820,p:50,m:'Stove',i:['1 pack Buldak ramen','150 g raw prawns','2 eggs','1 garlic clove, 1 tsp oil','Spring onion, sesame'],s:['Sear the prawns with garlic in the oil about 2 minutes until pink, then take them out.','Boil the noodles about 4 minutes, drain but keep a few spoons of water.','On low heat stir in the sauce (¾ of the sachet for less heat and salt).','Push noodles aside, scramble the eggs in the pan, fold through.','Return the prawns, top with spring onion and sesame.'],t:'No cheese on a cut. Drink plenty of water; the scale jumps next day from salt, not fat.'},
    {n:'Buldak + tteokbokki',k:900,p:60,m:'Stove',i:['1 pack Buldak ramen','70 g tteok rice cakes, weighed','150 g raw prawns','2 eggs','1 garlic clove, 1 tsp oil'],s:['Soak hard rice cakes in warm water 10 minutes. Remove the oxygen-absorber packet from the bag.','Sear the prawns with garlic, then set aside.','Boil the tteok 3 minutes, then add the noodles for 4 more.','Drain, keeping 6–8 tbsp of water. Stir in the sauce on low heat.','Scramble in the eggs, return the prawns, toss and serve.'],t:'Weigh the tteok. A free pour is easily 200 g.'},
    {n:'Pasta night',k:850,p:60,m:'Stove',i:['100 g pasta (dry)','200 g 5% beef mince','200 g passata','½ onion, 1 garlic clove, oregano','20 g parmesan'],s:['Brown the mince in a dry pan, breaking it up, 5 minutes.','Add chopped onion and garlic, cook 2 minutes.','Pour in passata and oregano, simmer 10 minutes.','Meanwhile cook the pasta in salted water until al dente.','Toss pasta into the sauce, top with grated parmesan.'],t:''}]}
];

export const RECIPE_RULES = Object.freeze([
  ['Weigh carbs raw', 'Rice, pasta, oats and tteok are weighed dry. That’s where a plan quietly breaks.'],
  ['Protein is fixed', 'Swap freely inside a slot. Only the carbs change between options.'],
  ['Treats are planned', 'Max two treat nights a week, logged before you eat them.']
]);

export const RECIPE_DONTS = Object.freeze([
  'Don’t add extra oil, cheese or sauce on top of a recipe. It’s already counted.',
  'Don’t stack two treats in one day.',
  'Don’t skip the 16:00 snack. It’s what stops dinner turning into 1,200 kcal.',
  'Don’t judge the plan before two full weeks of weekly-average weigh-ins.'
]);

const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function expand(row) {
  return Object.freeze({
    id: slugify(row.n),
    name: row.n,
    kcal: row.k,
    protein: row.p,
    method: row.m,
    ingredients: Object.freeze([...row.i]),
    steps: Object.freeze([...row.s]),
    tip: row.t
  });
}

const MAINS = Object.freeze(MAIN_ROWS.map(expand));

// [{ id, name, time, sub, recipes }]; lunch and dinner share the same recipes.
export const RECIPE_SLOTS = Object.freeze(
  SLOT_ROWS.map((slot) =>
    Object.freeze({
      id: slot.id,
      name: slot.name,
      time: slot.time,
      sub: slot.sub,
      recipes: slot.r === MAIN_ROWS ? MAINS : Object.freeze(slot.r.map(expand))
    })
  )
);

// A treat night replaces these two slots.
export const TREAT_REPLACES = Object.freeze(['dinner', 'post']);
const TREAT_SLOT = 'treat';

// The book's chapters: lunch and dinner are one chapter, since they share recipes.
export const RECIPE_CHAPTERS = Object.freeze([
  { id: 'breakfast', name: 'Breakfast', slotId: 'breakfast' },
  { id: 'snack1', name: 'Snack 10:00', slotId: 'snack1' },
  { id: 'mains', name: 'Lunch & dinner', slotId: 'lunch' },
  { id: 'snack2', name: 'Snack 16:00', slotId: 'snack2' },
  { id: 'post', name: 'Post-gym', slotId: 'post' },
  { id: 'treat', name: 'Treat night', slotId: 'treat' }
]);

export function slotById(slotId) {
  return RECIPE_SLOTS.find((slot) => slot.id === slotId) || null;
}

export function recipeIn(slotId, recipeId) {
  return slotById(slotId)?.recipes.find((r) => r.id === recipeId) || null;
}

// Every slot starts on its first recipe; the treat is off.
export function defaultDayPick() {
  return { picks: Object.fromEntries(RECIPE_SLOTS.map((slot) => [slot.id, slot.recipes[0].id])), treat: false };
}

// A saved day pick, as a valid one: unknown slots and recipes drop back to the
// default, so a pick saved before a recipe was renamed still loads.
export function normalizeDayPick(raw) {
  const base = defaultDayPick();
  const picks = raw && typeof raw === 'object' && raw.picks && typeof raw.picks === 'object' ? raw.picks : {};
  for (const slot of RECIPE_SLOTS) {
    if (recipeIn(slot.id, picks[slot.id])) base.picks[slot.id] = picks[slot.id];
  }
  return { picks: base.picks, treat: Boolean(raw?.treat) };
}

// The day as rows: [{ slot, recipe, on }]. An unknown or missing pick falls
// back to the slot's first recipe, so the builder never shows a hole.
export function dayPlan(dayPick) {
  const treat = Boolean(dayPick?.treat);
  return RECIPE_SLOTS.map((slot) => {
    const recipe = recipeIn(slot.id, dayPick?.picks?.[slot.id]) || slot.recipes[0];
    const on = slot.id === TREAT_SLOT ? treat : !(treat && TREAT_REPLACES.includes(slot.id));
    return { slot, recipe, on };
  });
}

export function dayPlanTotals(dayPick) {
  return dayPlan(dayPick)
    .filter((row) => row.on)
    .reduce((sum, row) => ({ protein: sum.protein + row.recipe.protein, kcal: sum.kcal + row.recipe.kcal }), {
      protein: 0,
      kcal: 0
    });
}

// A Food-log entry for one recipe. Recipes carry protein and calories only;
// normalizeEntry records the unknown fat and carbs as 0.
export function recipeEntry(recipe) {
  return { label: `Recipe · ${recipe.name}`, grams: recipe.protein, kcal: recipe.kcal };
}

export function dayPlanEntries(dayPick) {
  return dayPlan(dayPick)
    .filter((row) => row.on)
    .map((row) => recipeEntry(row.recipe));
}
