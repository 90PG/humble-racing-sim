// Bind only the player's defaults here. Opponents pass their own car and line.
export function playerPlanner(sim, demo, currentCar, controls){
  function demoLine(){
    demo.line=sim.racingLine(demo.line);
    return demo.line;
  }
  function buildDrivePlan(spec,line=demoLine(),car=currentCar()){
    return sim.buildDrivePlan(spec,line,car);
  }
  function planKey(id,car=currentCar()){
    return sim.planKey(id,car);
  }
  function planLapState(plan,car=currentCar()){
    return sim.planLapState(plan,car);
  }
  function planDrive(dt){
    sim.planDriveCtx(currentCar(),demo.plan,demo.line,controls(),dt,demo,demo,null);
  }
  return {demoLine,buildDrivePlan,planKey,planLapState,planDrive};
}
