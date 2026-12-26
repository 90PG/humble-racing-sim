import {createElement, X, ChevronRight, SlidersHorizontal, Check} from 'lucide';
import {t} from '../../infrastructure/i18n/index.mjs';
import {CAR_FAMILIES} from './car-catalog.mjs';

function icon(glyph) {
  const svg = createElement(glyph);
  svg.setAttribute('aria-hidden','true');
  return svg.outerHTML;
}

function title(card) {
  return t('cars.make.' + card.make) + ' ' + t('cars.family.' + card.family);
}
function range(numbers) {
  const min = Math.min(...numbers), max = Math.max(...numbers);
  return min === max ? String(min) : min + '–' + max;
}

// Only a concrete trim has a select/customize action. The cover simply
// opens the choices, even when the currently driven car is in this family.
export function carFamilyCard(card, current, photos, garage, sort) {
  const {family, versions, id, badge, ps} = card;
  const active = id === current, model = title(card);
  const count = t('cars.versions', {n:versions.length});
  const stats = active ? badge + ' · ' + ps + ' PS' : range(versions.map(v => v.ps)) + ' PS';
  const years = range(versions.map(v => v.year));
  const summary = sort === 'sprint' && versions[0].seconds != null ? '0–100 · ' + versions[0].seconds.toFixed(2) + ' s'
    : sort === 'light' || sort === 'heavy' ? range(versions.map(v=>v.mass)) + ' kg'
    : sort === 'ratio' ? range(versions.map(v=>Math.round(v.ps*1000/v.mass))) + ' PS/t'
    : active ? stats : years + ' · ' + stats;
  const label = t('cars.versionsOpen', {model, count}) + (active ? ' · ' + t('cars.selected') + ' ' + badge : '');
  const props = `data-car-family="${family}" aria-haspopup="dialog" aria-label="${label}"${active?' aria-current="true"':''}`;
  const photo = photos[id] ? `<img data-car-img="${id}" src="${photos[id]}" alt="" draggable="false">` : '';
  const chip = `<span class="variant-chip">${count}${icon(ChevronRight)}</span>`;
  if (!garage) return `<div class="home-card family-card${active?' on':''}">
    <button type="button" class="hc-pick" ${props}>
      <em>${card.drive.toUpperCase()}</em>${photo}${chip}
      <span class="hc-txt"><b>${model}</b><span>${summary}</span></span>
    </button>
  </div>`;
  return `<button type="button" class="car-card family-card${active?' on':''}" ${props}>
    <span class="car-photo">${photo}<small>${card.drive.toUpperCase()}</small>${chip}</span>
    <strong>${model}</strong>
    <span>${versions.map(v=>v.badge).join(' · ')}</span>
    <em>${summary}</em>
    <span class="family-action">${t('cars.chooseVariant')}${icon(ChevronRight)}</span>
  </button>`;
}

function variantRow(v, current, photos) {
  const active = v.id === current, tag = t('car.' + v.id + '.tag');
  const details = [v.year, v.market && t('cars.market.' + v.market), v.gearbox].filter(Boolean);
  if (v.seconds != null) details.push('0–100 ' + v.seconds.toFixed(2) + ' s');
  if (v.upgrades === 'upgraded') details.push(t('cars.upgrades.upgraded'));
  const metrics = [[v.ps,'PS'],[v.torque,'N·m'],[v.mass,'kg']];
  const action = t(active ? 'cars.selected' : 'cars.versionSelect');
  return `<div class="variant-row${active?' on':''}">
    <button class="variant-select" type="button" data-variant="${v.id}" aria-pressed="${active}">
      ${photos[v.id]?`<img src="${photos[v.id]}" alt="" draggable="false">`:''}
      <span class="variant-meta"><b>${v.badge}</b><small>${details.join(' · ')}</small></span>
      <span class="variant-stats">${metrics.map(([n,unit])=>`<span>${n} <small>${unit}</small></span>`).join('')}</span>
      <span class="variant-pick">${action}${icon(active ? Check : ChevronRight)}</span>
    </button>
    <button class="variant-custom" type="button" data-variant-custom="${v.id}" aria-label="${t('garage.customizeAria',{tag})}">
      ${icon(SlidersHorizontal)}<span>${t('garage.customize')}</span>
    </button>
  </div>`;
}

// Use a separate native modal so the underlying menu and the driving
// garage retain their scroll positions and keyboard focus while comparing.
export function openCarVariants({root, card, trigger, focusId, current, photos, choose, customize, onClose}) {
  const dialog = document.createElement('dialog');
  dialog.id = 'car-variants';
  dialog.setAttribute('aria-labelledby','variant-title');
  const n = card.versions.length, total = CAR_FAMILIES[card.family].versions.length;
  const count = t(n === total?'cars.versions':'cars.versionsMatch', {n,total});
  dialog.innerHTML = `<header>
    <h2 id="variant-title">${title(card)}</h2><span>${count}</span>
    <button type="button" class="variant-close" aria-label="${t('cars.versionsClose')}">${icon(X)}</button>
  </header><div class="variant-list">${card.versions.map(v=>variantRow(v,current,photos)).join('')}</div>`;
  const rows = [...dialog.querySelectorAll('.variant-row')];
  const target = dialog.querySelector(`[data-variant="${focusId || current}"]`) || rows[0].firstElementChild;
  target.autofocus = true;
  function close() {
    dialog.close();
    dialog.remove();
    onClose?.();
    trigger.focus({preventScroll:true});
  }
  dialog.oncancel = e => {e.preventDefault();close()};
  dialog.onclick = e => {
    e.stopPropagation();
    const button = e.target.closest('button');
    if (e.target === dialog || button?.classList.contains('variant-close')) return close();
    if (!button) return;
    close();
    if (button.dataset.variant) choose(button.dataset.variant, e.detail === 0);
    else customize(button.dataset.variantCustom);
  };
  dialog.onkeydown = e => {
    e.stopPropagation();
    const row = e.target.closest('.variant-row');
    const i = rows.indexOf(row), end = rows.length - 1;
    let index;
    switch (e.key) {
      case 'ArrowUp': index = i <= 0 ? end : i - 1; break;
      case 'ArrowDown': index = i === end ? 0 : i + 1; break;
      case 'Home': index = 0; break;
      case 'End': index = end; break;
      case 'ArrowLeft': case 'ArrowRight': index = Math.max(0,i); break;
      default: return;
    }
    e.preventDefault();
    const custom = e.key === 'ArrowRight' || (e.key !== 'ArrowLeft' && e.target.matches('.variant-custom'));
    rows[index].children[custom?1:0].focus();
  };
  root.append(dialog);
  dialog.showModal();
  target.scrollIntoView({block:'nearest'});
}
