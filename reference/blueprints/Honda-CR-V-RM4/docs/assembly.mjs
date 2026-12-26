// Verify the assembled CR-V against its export and dump the shell for review.
// Run from repo root: node reference/blueprints/Honda-CR-V-RM4/docs/assembly.mjs <out-dir>
import assert from 'node:assert/strict';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {join} from 'node:path';
import {GameContext, CAR_SHAPES, CAR_ORDER} from '../../../../src/js/application/runtime.mjs';
import {bindThree} from '../../../../src/js/presentation/three-renderer/three-context.mjs';
import {createCarObject} from '../../../../src/js/presentation/three-renderer/car-object.mjs';

const T = new Function('window', readFileSync(new URL('../../../../src/vendor/three.js', import.meta.url), 'utf8') + ';return window.THREE')({});
bindThree(T);
const game = new GameContext();
game.scene = new T.Scene();
const {CAR_SPECS, resetPowertrain, applySpec} = game.simulation;
applySpec('crv');
const {makeCar} = createCarObject({
  game, settings: game.settings, CAR_ORDER, CAR_SPECS, resetPowertrain,
  carColorOf: (id, part) => part === 'rim' ? CAR_SHAPES[id].rimColor : CAR_SPECS[id].paintColor,
  contactShadow: () => new T.Texture(),
});
const car = makeCar('crv', true);
const crvModel = car.models.crv;

function verifyShell(shell, mesh, label) {
  const remaining = new Set(Object.keys(mesh).filter(k => k !== 'xyz' && k !== 'glassNormals' && mesh[k].length > 0));
  const p = new T.Vector3();
  const dumpTris = [];
  let bodyTris = 0, maxErrMm = 0;
  shell.updateWorldMatrix(true, true);
  shell.traverse(node => {
    if (!node.isMesh) return;
    const pos = node.geometry.attributes.position;
    if (pos.count === 0) return;
    bodyTris += pos.count / 3;
    const matches = [];
    for (const key of remaining) {
      if (mesh[key].length !== pos.count) continue;
      let delta = 0;
      for (let j = 0; j < pos.count; j++) {
        p.fromBufferAttribute(pos, j).applyMatrix4(node.matrixWorld).multiplyScalar(1000);
        const vi = mesh[key][j] * 3;
        for (let k = 0; k < 3; k++) delta = Math.max(delta, Math.abs(p.getComponent(k) - mesh.xyz[vi + k]));
        if (delta > 0.001) break;
      }
      if (delta <= 0.001) {
        matches.push(key);
        maxErrMm = Math.max(maxErrMm, delta);
      }
    }
    assert.equal(matches.length, 1, `${label} assembled node stream mismatch: ${node.name} count=${pos.count} matches=${matches.join(',')}`);
    remaining.delete(matches[0]);
    for (let i = 0; i < pos.count; i += 3) {
      const tri = [0, 1, 2].map(k => {
        const v = new T.Vector3().fromBufferAttribute(pos, i + k).applyMatrix4(node.matrixWorld);
        return [v.x, v.y, v.z];
      });
      dumpTris.push({g: matches[0], pts: tri});
    }
  });
  assert.equal(remaining.size, 0, `${label} unmatched export groups: ` + [...remaining].join(','));
  return {bodyTris, maxErrMm, tris: dumpTris};
}

const body = verifyShell(crvModel.shell, CAR_SHAPES.crv.mesh, 'crv');
assert.equal(body.bodyTris, 540);
assert.ok(crvModel.shell.visible && crvModel.wheelsGroup.visible);

// Enclose a tyre at every steering angle by a sphere around the hub. The
// inner wall lies outside the actual lateral sweep, even at full lock.
function archClearance(tris, wheels) {
  const spec = CAR_SPECS.crv;
  const nearest = new T.Vector3();
  const panels = tris.map(({pts}) => new T.Triangle(...pts.map(p => new T.Vector3(...p))));
  let clearance = Infinity;
  for (const wheel of wheels) {
    const halfWidth = wheel.width / 2;
    const reach = Math.hypot(wheel.radius, halfWidth);
    const lateral = halfWidth + (wheel.front ? wheel.radius * Math.sin(spec.maxSteer) : 0);
    const hub = wheel.pivot.position;
    for (const panel of panels) {
      const xs = [panel.a.x, panel.b.x, panel.c.x];
      if (Math.min(...xs) > hub.x + lateral || Math.max(...xs) < hub.x - lateral) continue;
      panel.closestPointToPoint(hub, nearest);
      clearance = Math.min(clearance, nearest.distanceTo(hub) - reach);
    }
  }
  assert.ok(clearance > 0, 'factory tyre sweep overlaps wheel arch');
  return clearance * 1000;
}

const clearanceMm = archClearance(body.tris, crvModel.wheels);

crvModel.wheelsGroup.updateWorldMatrix(true, true);
const wheelBounds = new T.Box3().setFromObject(crvModel.wheelsGroup, true);
const out = process.argv[2] || '/tmp/crv-assembly';
mkdirSync(out, {recursive: true});
writeFileSync(join(out, 'assembled.json'), JSON.stringify({
  tris: body.tris, bodyTris: body.bodyTris, maxErrMm: body.maxErrMm, clearanceMm,
  paintColor: CAR_SPECS.crv.paintColor,
  wheelBounds: {min: wheelBounds.min.toArray(), max: wheelBounds.max.toArray()},
}));
console.log(JSON.stringify({
  bodyTris: body.bodyTris, maxErrMm: body.maxErrMm, clearanceMm,
  wheelMinY: wheelBounds.min.y,
}));
