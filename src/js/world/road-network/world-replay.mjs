function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]));
}

export function createWorldRecorder({enabled = false, interval = 60} = {}) {
  if (!Number.isInteger(interval) || interval < 1) throw new RangeError('Invalid replay interval');
  const records = [];
  return {
    get enabled() { return enabled; },
    setEnabled(value) { enabled = !!value; },
    record(state, reason) {
      if(!enabled||!reason&&state.tick%interval!==0)return;
      const snapshot = structuredClone({...state, reason:reason || 'sample'});
      snapshot.entities.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      snapshot.players.sort((a, b) => String(a.id).localeCompare(String(b.id)));
      records.push(snapshot);
    },
    records() { return structuredClone(records); },
  };
}

function entitiesAt(record, interest) {
  const entities = new Map();
  for (const entity of record.entities) {
    if (!interest(entity, record)) continue;
    if (entities.has(entity.id)) return {duplicate:entity.id};
    entities.set(entity.id, entity);
  }
  return {entities};
}

// Role and presentation are intentionally excluded. Interest is the common
// authoritative area being compared, supplied by the caller's road windows.
export function firstWorldDivergence(left, right, {interest = () => true} = {}) {
  const index = records => {
    const counts = new Map();
    return new Map(records.map(record => {
      const key = JSON.stringify([record.round, record.tick, record.reason || 'sample']);
      const occurrence = counts.get(key) || 0;
      counts.set(key, occurrence + 1);
      return [key + ':' + occurrence, record];
    }));
  };
  const a = index(left), b = index(right);
  const keys = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => {
    const first = a.get(x) || b.get(x), second = a.get(y) || b.get(y);
    return first.round - second.round || first.tick - second.tick;
  });
  for (const key of keys) {
    const first = a.get(key), second = b.get(key);
    const tick = (first || second).tick;
    if(!first||!second)return {tick,entity:(first||second).events?.[0]?.id??null,reason:'missingTick'};
    for (const field of ['room', 'round', 'mapVersion', 'environmentVersion', 'roadLayer']) {
      if (first[field] !== second[field]) return {tick, entity:null, reason:field};
    }
    const firstEvents=first.events||[], secondEvents=second.events||[];
    for(let index=0;index<Math.max(firstEvents.length,secondEvents.length);index++){
      if(JSON.stringify(canonical(firstEvents[index]))!==JSON.stringify(canonical(secondEvents[index])))
        return {tick,entity:(firstEvents[index]||secondEvents[index]).id??null,reason:'event'};
    }
    const firstPlayers = new Map(first.players.map(player => [player.id, player]));
    const secondPlayers = new Map(second.players.map(player => [player.id, player]));
    const playerIds = [...new Set([...firstPlayers.keys(), ...secondPlayers.keys()])].sort();
    for (const id of playerIds) {
      if (JSON.stringify(canonical(firstPlayers.get(id))) !==
          JSON.stringify(canonical(secondPlayers.get(id)))) return {tick, entity:id, reason:'player'};
    }
    const firstEntities = entitiesAt(first, interest), secondEntities = entitiesAt(second, interest);
    const duplicate = firstEntities.duplicate ?? secondEntities.duplicate;
    if (duplicate !== undefined) return {tick, entity:duplicate, reason:'duplicate'};
    const ids = [...new Set([...firstEntities.entities.keys(), ...secondEntities.entities.keys()])].sort();
    for (const id of ids) {
      if (JSON.stringify(canonical(firstEntities.entities.get(id))) !==
          JSON.stringify(canonical(secondEntities.entities.get(id)))) return {tick, entity:id, reason:'entity'};
    }
  }
  return null;
}

// Rendering may run at any cadence. The road world, including its signals,
// has one integer timebase. A paused frame never contributes catch-up time.
export function createWorldClock({round=1,tick=0,environmentVersion=1,hz=60}={}){
  if(![round,tick,environmentVersion,hz].every(v=>Number.isSafeInteger(v)&&v>=0)||!hz)
    throw new RangeError('Invalid simulation clock');
  let pending=0;
  return {
    round,tick,environmentVersion,hz,paused:false,
    get seconds(){return this.tick/hz},
    advance(dt,step){
      if(this.paused||!Number.isFinite(dt)||dt<=0)return;
      pending+=dt*hz;
      while(!this.paused&&pending>=1-1e-9){
        pending=Math.max(0,pending-1);
        this.tick++;
        step(this,1/hz);
      }
    },
    accept(frame){
      if(!frame||![frame.tick,frame.round,frame.environmentVersion].every(n=>Number.isSafeInteger(n)&&n>=0))return false;
      if(frame.round<this.round||frame.round===this.round&&
        (frame.tick<this.tick||frame.environmentVersion<this.environmentVersion))return false;
      this.round=frame.round;
      this.tick=frame.tick;
      this.environmentVersion=frame.environmentVersion;
      pending=0;
      return true;
    },
  };
}
