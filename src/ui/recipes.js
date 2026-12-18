// Recipe book inside the Food tab: a card that opens it, and the book itself —
// the day builder (one pick per meal, totals against today's targets, log one
// meal or the whole day) and every recipe with ingredients, steps and "Log it".
// Recipe data and the day maths live in src/core/recipes.js.

import {
  RECIPE_CHAPTERS,
  RECIPE_DONTS,
  RECIPE_RULES,
  RECIPE_SLOTS,
  dayPlan,
  dayPlanEntries,
  dayPlanTotals,
  recipeEntry,
  slotById
} from '../core/recipes.js';
import { targetOf } from '../core/nutrition.js';
import { dailyTargets } from '../core/targets.js';
import { card, el } from './dom.js';

const recipeCount = new Set(RECIPE_SLOTS.flatMap((slot) => slot.recipes.map((r) => r.id))).size;

// The card on the Food tab that opens the book.
export function recipesCard(ctx) {
  return card('recipes-entry', [
    el('div', { class: 'card-head' }, [
      el('h3', {}, 'Recipe book'),
      el('button', { type: 'button', class: 'ghost', onclick: () => ctx.actions.recipesNav({ open: true }) }, 'Open')
    ]),
    el(
      'p',
      { class: 'empty-note' },
      `${recipeCount} halal cut recipes with steps. Plan the day meal by meal and log it in one tap.`
    )
  ]);
}

function macroChips(recipe) {
  return el('div', { class: 'recipe-meta' }, [
    el('span', { class: 'chip strong' }, `${recipe.protein} g protein`),
    el('span', { class: 'chip' }, `${recipe.kcal} kcal`),
    el('span', { class: 'chip' }, recipe.method)
  ]);
}

function progress(value, target, label) {
  const ratio = target > 0 ? Math.min(1, value / target) : 0;
  return el('div', { class: 'bar', role: 'img', 'aria-label': label }, [
    el('div', { class: value >= target && target > 0 ? 'done' : null, style: `transform: scaleX(${ratio})` })
  ]);
}

function builderCard(ctx) {
  const { state, ui, actions } = ctx;
  const dayPick = ui.recipes.dayPick;
  const rows = dayPlan(dayPick);
  const totals = dayPlanTotals(dayPick);
  const targets = dailyTargets(state, ui.dateKey);
  const proteinTarget = targets?.protein ?? targetOf(state);
  const kcalTarget = targets?.kcal ?? null;

  const setPick = (slotId, recipeId) =>
    actions.setDayPick({ ...dayPick, picks: { ...dayPick.picks, [slotId]: recipeId } });

  const slotRow = ({ slot, recipe, on }) => {
    const select = el(
      'select',
      { id: `pick-${slot.id}`, 'aria-label': `${slot.name} option`, onchange: (e) => setPick(slot.id, e.target.value) },
      slot.recipes.map((r) => el('option', { value: r.id, selected: r.id === recipe.id }, r.name))
    );
    return el('div', { class: on ? 'meal-row' : 'meal-row off' }, [
      el('label', { class: 'meal-label', for: `pick-${slot.id}` }, slot.time ? `${slot.time} · ${slot.name}` : slot.name),
      el('div', { class: 'meal-line' }, [
        select,
        el(
          'button',
          {
            type: 'button',
            class: 'ghost meal-log',
            disabled: !on,
            'aria-label': `Log ${recipe.name}`,
            onclick: () => actions.logRecipes([recipeEntry(recipe)])
          },
          '+'
        )
      ]),
      el('p', { class: 'meta' }, `${recipe.protein} g protein · ${recipe.kcal} kcal`)
    ]);
  };

  const meals = rows.filter((row) => row.on).length;
  const logDay = () => {
    const ok = window.confirm(
      `Log the whole day into today's Food log?\n\n${meals} meals · ${totals.protein} g protein · ${totals.kcal.toLocaleString()} kcal`
    );
    if (ok) actions.logRecipes(dayPlanEntries(dayPick));
  };

  return card('recipe-builder', [
    el('h3', {}, 'Plan the day'),
    el(
      'p',
      { class: 'empty-note' },
      'Pick one option per meal. Options in a slot have about the same protein, so any mix stays on target.'
    ),
    el('div', { class: 'meal-totals' }, [
      el('div', {}, [
        el('div', { class: 'meal-number' }, [String(totals.protein), el('span', {}, ` / ${proteinTarget} g protein`)]),
        progress(totals.protein, proteinTarget, `${totals.protein} of ${proteinTarget} grams protein`)
      ]),
      el('div', {}, [
        el('div', { class: 'meal-number' }, [
          totals.kcal.toLocaleString(),
          el('span', {}, kcalTarget ? ` / ${kcalTarget.toLocaleString()} kcal` : ' kcal')
        ]),
        kcalTarget ? progress(totals.kcal, kcalTarget, `${totals.kcal} of ${kcalTarget} kcal`) : null
      ])
    ]),
    el('label', { class: 'check' }, [
      el('input', {
        type: 'checkbox',
        id: 'treat-night',
        checked: dayPick.treat,
        onchange: (e) => actions.setDayPick({ ...dayPick, treat: e.target.checked })
      }),
      'Treat night (replaces dinner + post-gym)'
    ]),
    el('div', { class: 'meal-list' }, rows.map(slotRow)),
    el(
      'button',
      { type: 'button', class: 'primary wide', style: 'margin-top: 14px', onclick: logDay },
      `Log day · ${meals} meals`
    ),
    el('p', { class: 'meta' }, 'Use + to log a single meal when you eat it.')
  ]);
}

function recipeItem(ctx, recipe) {
  const { actions } = ctx;
  return el('details', { class: 'recipe' }, [
    el('summary', {}, [
      el('span', { class: 'recipe-name' }, recipe.name),
      el('span', { class: 'recipe-sum' }, `${recipe.protein} g · ${recipe.kcal} kcal`)
    ]),
    el('div', { class: 'recipe-body' }, [
      macroChips(recipe),
      el('h4', {}, 'You need'),
      el('ul', {}, recipe.ingredients.map((text) => el('li', {}, text))),
      el('h4', {}, 'Steps'),
      el('ol', {}, recipe.steps.map((text) => el('li', {}, text))),
      recipe.tip ? el('p', { class: 'recipe-tip' }, recipe.tip) : null,
      el(
        'button',
        { type: 'button', class: 'primary wide', onclick: () => actions.logRecipes([recipeEntry(recipe)]) },
        'Log it'
      )
    ])
  ]);
}

function chapterCard(ctx, chapter) {
  const slot = slotById(chapter.slotId);
  const sub =
    chapter.id === 'mains'
      ? '~600 kcal · ~50 g protein · one for 13:00 and one for 18:30'
      : [slot.time, slot.sub].filter(Boolean).join(' · ');
  return card('recipe-chapter', [
    el('h3', { id: `chapter-${chapter.id}` }, chapter.name),
    el('p', { class: 'meta' }, sub),
    el('div', { class: 'recipe-list' }, slot.recipes.map((recipe) => recipeItem(ctx, recipe)))
  ]);
}

function chapterNav() {
  return el(
    'nav',
    { class: 'chapter-nav', 'aria-label': 'Recipe chapters' },
    RECIPE_CHAPTERS.map((chapter) =>
      el(
        'button',
        {
          type: 'button',
          class: 'ghost',
          onclick: () => document.getElementById(`chapter-${chapter.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        },
        chapter.name
      )
    )
  );
}

function rulesCard() {
  return card('recipe-rules', [
    el('h3', {}, 'House rules'),
    el(
      'dl',
      {},
      RECIPE_RULES.flatMap(([term, text]) => [el('dt', {}, term), el('dd', {}, text)])
    ),
    el('h4', {}, 'What not to do'),
    el('ul', {}, RECIPE_DONTS.map((text) => el('li', {}, text)))
  ]);
}

export function renderRecipes(root, ctx) {
  root.append(
    el('button', { type: 'button', class: 'ghost back', onclick: () => ctx.actions.recipesNav({ open: false }) }, '‹ Food'),
    builderCard(ctx),
    chapterNav(),
    ...RECIPE_CHAPTERS.map((chapter) => chapterCard(ctx, chapter)),
    rulesCard()
  );
}
