// Shop tab: build a grocery list from the recipe book's day plan for N days
// (with treat nights), then tick items off in the shop, add your own, clear.
// The maths lives in src/core/shopping.js; the list is kept per device.

import { dayPlan } from '../core/recipes.js';
import { CATEGORIES, MAX_DAYS, amountText, listProgress, normalizeSpan } from '../core/shopping.js';
import { formatRelative, localDateKey } from '../core/dates.js';
import { card, el } from './dom.js';

function numberSelect(id, label, value, max, min, onchange) {
  const options = [];
  for (let n = min; n <= max; n += 1) options.push(el('option', { value: String(n), selected: n === value }, String(n)));
  return el('div', { class: 'field' }, [
    el('label', { for: id }, label),
    el('select', { id, onchange: (e) => onchange(Number(e.target.value)) }, options)
  ]);
}

function buildCard(ctx) {
  const { ui, actions, shopping } = ctx;
  const span = normalizeSpan(ui.shop.span);
  const setSpan = (patch) => actions.setShopSpan(normalizeSpan({ ...span, ...patch }));
  const rows = dayPlan(ui.recipes.dayPick);
  const meals = rows.filter((row) => row.slot.id !== 'treat');
  const treat = rows.find((row) => row.slot.id === 'treat');
  const built = shopping && shopping.days > 0;

  return card('shop-build', [
    el('h3', {}, 'Build the list'),
    el(
      'p',
      { class: 'empty-note' },
      'Adds up every ingredient of your day plan from the recipe book for the days you shop for.'
    ),
    el('div', { class: 'add-row' }, [
      numberSelect('shop-days', 'Days', span.days, MAX_DAYS, 1, (days) => setSpan({ days })),
      numberSelect('shop-treats', 'Treat nights', span.treats, span.days, 0, (treats) => setSpan({ treats }))
    ]),
    el('details', { class: 'shop-meals' }, [
      el('summary', {}, 'Meals in the plan'),
      el('ul', {}, [
        ...meals.map((row) => el('li', {}, `${row.slot.time} · ${row.recipe.name}`)),
        span.treats > 0 ? el('li', {}, `Treat × ${span.treats} · ${treat.recipe.name} (instead of dinner + post-gym)`) : null
      ]),
      el('button', { type: 'button', class: 'ghost', onclick: () => actions.openRecipes() }, 'Change meals in the recipe book')
    ]),
    el(
      'button',
      { type: 'button', class: 'primary wide', style: 'margin-top: 14px', onclick: () => actions.buildShopping(span) },
      built ? 'Rebuild list' : 'Build list'
    ),
    built ? el('p', { class: 'meta' }, 'Rebuilding keeps your own items and what you already ticked.') : null
  ]);
}

function itemRow(ctx, item) {
  const { actions } = ctx;
  const amount = amountText(item.qty, item.unit);
  return el('li', { class: item.checked ? 'shop-item done' : 'shop-item' }, [
    el(
      'button',
      {
        type: 'button',
        class: 'shop-toggle',
        'aria-pressed': item.checked ? 'true' : 'false',
        onclick: () => actions.toggleShopItem(item.id)
      },
      [
        el('span', { class: 'shop-box', 'aria-hidden': 'true' }, item.checked ? '✓' : ''),
        el('span', { class: 'shop-name' }, item.name),
        amount ? el('span', { class: 'shop-amount' }, amount) : null
      ]
    ),
    item.own
      ? el(
          'button',
          { type: 'button', class: 'ghost shop-remove', 'aria-label': `Remove ${item.name}`, onclick: () => actions.removeShopItem(item.id) },
          '×'
        )
      : null
  ]);
}

function addOwnForm(ctx) {
  const input = el('input', {
    type: 'text',
    id: 'shop-own',
    placeholder: 'Add an item (e.g. kitchen paper)',
    autocomplete: 'off',
    'aria-label': 'Item to add',
    maxlength: '80'
  });
  const submit = () => {
    if (!input.value.trim()) {
      input.focus();
      return;
    }
    ctx.actions.addShopItem(input.value);
  };
  input.addEventListener('keydown', (e) => e.key === 'Enter' && submit());
  return el('div', { class: 'add-row shop-add' }, [
    input,
    el('button', { type: 'button', class: 'primary', onclick: submit }, 'Add')
  ]);
}

function listCard(ctx) {
  const { shopping, actions, ui } = ctx;
  const { done, total } = listProgress(shopping);
  const groups = CATEGORIES.map((category) => [category, (shopping?.items || []).filter((i) => i.category === category)]).filter(
    ([, items]) => items.length > 0
  );
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
  const heading =
    shopping && shopping.days > 0
      ? [
          `For ${plural(shopping.days, 'day')}`,
          shopping.treats ? plural(shopping.treats, 'treat night') : null,
          `built ${formatRelative(localDateKey(new Date(shopping.builtAt)), ui.dateKey)}`
        ]
          .filter(Boolean)
          .join(' · ')
      : null;

  return card('shop-list', [
    el('div', { class: 'card-head' }, [
      el('h3', {}, 'Grocery list'),
      total > 0 ? el('span', { class: 'meta shop-count' }, `${done} / ${total}`) : null
    ]),
    heading ? el('p', { class: 'meta' }, heading) : null,
    total === 0
      ? el('p', { class: 'empty-note', style: 'margin-top: 8px' }, 'Nothing on the list yet. Build it from your plan above, or add items yourself.')
      : null,
    ...groups.map(([category, items]) =>
      el('section', { class: 'shop-group' }, [el('h4', {}, category), el('ul', {}, items.map((item) => itemRow(ctx, item)))])
    ),
    shopping && shopping.pantry.length > 0
      ? el('section', { class: 'shop-group' }, [
          el('h4', {}, 'Check at home'),
          el('ul', {}, shopping.pantry.map((item) => itemRow(ctx, item)))
        ])
      : null,
    addOwnForm(ctx),
    total > 0
      ? el('div', { class: 'button-row' }, [
          el('button', { type: 'button', class: 'ghost', disabled: done === 0, onclick: () => actions.clearShopChecked() }, 'Remove ticked'),
          el(
            'button',
            {
              type: 'button',
              class: 'ghost danger-text',
              onclick: () => window.confirm('Clear the whole grocery list?') && actions.clearShopList()
            },
            'Clear list'
          )
        ])
      : null
  ]);
}

export function renderShopping(root, ctx) {
  root.replaceChildren(buildCard(ctx), listCard(ctx));
}
