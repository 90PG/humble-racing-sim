import test from 'node:test';
import assert from 'node:assert/strict';
import {syncPortraitVisibility} from '../src/js/presentation/three-renderer/portrait-visibility.mjs';

function node(userData = {}, visible = true, children = []) {
  const n = {userData, visible, children, name: userData.name || ''};
  n.traverse = fn => { fn(n); for (const child of children) child.traverse(fn); };
  return n;
}

test('portrait visibility restores hood-view parts without reopening a folded soft top', () => {
  const foldedStack = node({name: 'folded stack'}, false, [node({name: 'folded canvas'}, true)]);
  const cabin = node({name: 'cabin', hideInHoodView: true}, false, [foldedStack]);
  const stripe = node({stripe: true}, false);
  const driver = node({driver: true}, false);
  const busMark = node({busLiveryMark: true, hideInHoodView: true}, false);
  const root = node({}, true, [cabin, stripe, driver, busMark]);

  syncPortraitVisibility(root, true, true);
  assert.equal(cabin.visible, true);
  assert.equal(foldedStack.visible, false, 'closed roof must not also show the folded soft top');
  assert.equal(stripe.visible, true);
  assert.equal(driver.visible, true);
  assert.equal(busMark.visible, false, 'bus livery marks keep their applied visibility');

  syncPortraitVisibility(root, false, false);
  assert.equal(stripe.visible, false);
  assert.equal(driver.visible, false);
  assert.equal(foldedStack.visible, false);
});
