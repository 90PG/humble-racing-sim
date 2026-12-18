import {createElement, Search, SlidersHorizontal, ArrowUpDown, RotateCcw, X} from 'lucide';
import {t, getLang} from '../../infrastructure/i18n/index.mjs';
import {CAR_FACETS, CAR_GROUPS, CAR_SORTS, carFilterLabel} from './car-catalog.mjs';

function icon(glyph) {
  const svg = createElement(glyph);
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}

const label = (field, value) => carFilterLabel(field, value, t);

// The two lists share criteria but expand independently. Keep the actual
// controls mounted during a search so IME, selection and focus stay intact.
export function installCarFilters(root, state, change) {
  const tools = root.querySelector('.car-tools');
  const count = root.querySelector('.car-count');
  const filters = root.querySelector('.car-filters');
  const groups = filters.querySelector('.car-groups');
  const facets = document.createElement('div');
  facets.className = 'car-facets';
  facets.id = root.id + '-facets';
  facets.hidden = true;
  const summary = document.createElement('div');
  summary.className = 'car-applied';
  const empty = document.createElement('div');
  empty.className = 'car-empty';
  filters.append(facets, summary, empty);
  let lang, search, toggle, sort, reset;

  function setup() {
    lang = getLang();
    const hint = t('cars.search');
    tools.innerHTML = `
      <label class="car-query" title="${hint}"><input type="search" placeholder="${hint}" aria-label="${hint}" maxlength="80" autocomplete="off" spellcheck="false" autocapitalize="off"><span aria-hidden="true">${t('cars.find')}</span></label>
      <button type="button" class="car-toggle" aria-controls="${facets.id}" aria-expanded="${!facets.hidden}">${t('cars.filter')}<b></b></button>
      <label class="car-sort" title="${t('cars.sort')}"><select aria-label="${t('cars.sort')}">${CAR_SORTS.map(v => `<option value="${v}">${t('cars.sort.' + v)}</option>`).join('')}</select></label>
      <button type="button" class="car-reset" aria-label="${t('cars.reset')}" title="${t('cars.reset')}"></button>`;
    search = tools.querySelector('input');
    search.before(icon(Search));
    toggle = tools.querySelector('.car-toggle');
    toggle.prepend(icon(SlidersHorizontal));
    sort = tools.querySelector('select');
    sort.before(icon(ArrowUpDown));
    reset = tools.querySelector('.car-reset');
    reset.append(icon(RotateCcw));
    groups.innerHTML = ['all', ...CAR_GROUPS].map(k =>
      `<button type="button" data-car-filter="${k}">${label('group', k)}<small></small></button>`).join('');
    facets.innerHTML = Object.entries(CAR_FACETS).map(([field, options]) =>
      `<label><span>${t('cars.' + field)}</span><select data-facet="${field}" aria-label="${t('cars.' + field)}">${['all', ...options].map(v => `<option value="${v}"></option>`).join('')}</select></label>`).join('');
    empty.innerHTML = `<strong>${t('cars.none')}</strong><button type="button" class="car-reset">${t('cars.resetAll')}</button>`;
    empty.querySelector('button').prepend(icon(RotateCcw));
    toggle.onclick = () => {
      facets.hidden = !facets.hidden;
      toggle.setAttribute('aria-expanded', String(!facets.hidden));
      if (!facets.hidden) {
        const scroller = root.querySelector('.car-scroll');
        if (scroller) scroller.scrollTop = 0;
        else root.scrollIntoView({block:'nearest'});
      }
    };
    const updateQuery = () => {
      if (search.value !== (state.query || '')) change('query', search.value);
    };
    search.oninput = e => { if (!e.isComposing) updateQuery() };
    search.oncompositionend = updateQuery;
    sort.onchange = () => change('sort', sort.value);
    reset.onclick = empty.querySelector('button').onclick = () => {
      change('reset');
      toggle.focus({preventScroll:true});
    };
  }

  filters.addEventListener('change', e => {
    const field = e.target.dataset.facet;
    if (field) change(field, e.target.value);
  });
  filters.addEventListener('click', e => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.carFilter) change('group', button.dataset.carFilter);
    if (button.dataset.remove) {
      change(button.dataset.remove, 'all');
      toggle.focus({preventScroll:true});
    }
  });
  // Enter in a search or native select must never trigger the race shortcut.
  for (const box of [tools, filters]) box.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode === 229) return e.stopPropagation();
    if (!e.target.matches('input,select')) return;
    if (e.key === 'Enter') e.stopPropagation();
    if (e.key === 'Escape' && e.target === search && search.value) {
      e.preventDefault();
      e.stopPropagation();
      change('query', '');
    }
  });

  return ({counts, results, total}) => {
    if (lang !== getLang()) setup();
    count.textContent = results.length + ' / ' + total;
    count.setAttribute('aria-label', t('cars.count', {n:results.length, total}));
    if (search.value !== (state.query || '')) search.value = state.query || '';
    sort.value = state.sort || 'default';
    sort.parentElement.classList.toggle('active', sort.value !== 'default');
    sort.parentElement.title = t('cars.sort') + ' · ' + sort.selectedOptions[0].textContent;
    for (const button of groups.children) {
      const key = button.dataset.carFilter, n = counts.group[key] || 0;
      const on = key === (state.group || 'all');
      button.setAttribute('aria-pressed', String(on));
      button.setAttribute('aria-label', label('group', key) + ' (' + n + ')');
      button.classList.toggle('on', on);
      button.querySelector('small').textContent = n;
      button.disabled = !n && !on && key !== 'all';
    }
    summary.replaceChildren();
    for (const select of facets.querySelectorAll('select')) {
      const field = select.dataset.facet, value = state[field] || 'all';
      for (const opt of select.options) {
        const n = counts[field][opt.value] || 0;
        const name = label(field, opt.value) + (opt.value === 'all' ? '' : ' (' + n + ')');
        if (opt.textContent !== name) opt.textContent = name;
        opt.disabled = !n && opt.value !== 'all' && opt.value !== value;
      }
      select.value = value;
      select.classList.toggle('active', value !== 'all');
      if (value === 'all') continue;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.dataset.remove = field;
      chip.textContent = label(field, value) + (field === 'power' ? ' PS' : field === 'weight' ? ' kg' : '');
      chip.title = t('cars.remove', {label:chip.textContent});
      chip.setAttribute('aria-label', chip.title);
      chip.append(icon(X));
      summary.append(chip);
    }
    const n = summary.childElementCount;
    toggle.querySelector('b').textContent = n || '';
    toggle.classList.toggle('active', n > 0);
    reset.disabled = !n && !state.query && sort.value === 'default' && (!state.group || state.group === 'all');
    empty.hidden = results.length !== 0;
  };
}
