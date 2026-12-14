const personalBests=RallyRuntime.createPersonalBests({
  storage:settingsStorage,
  stageFor:id=>id===game.stageDef.id?game.stageDef:STAGES.find(stage=>stage.id===id),
  upgradesFor:car=>settings.upgrades[car]
});
const pbKey=personalBests.key;

function bestTime(sid=game.stageDef.id,car=settings.car,seed=stageSeed){
  return personalBests.time(sid,seed,car);
}
function bestSplits(sid=game.stageDef.id,car=settings.car,seed=stageSeed){
  return personalBests.splits(sid,seed,car);
}
function bestTraj(sid=game.stageDef.id,car=settings.car,seed=stageSeed){
  return personalBests.trajectory(sid,seed,car);
}
function pruneStageStorage(sid=game.stageDef.id,seed=stageSeed){
  personalBests.prune(sid,seed);
}
