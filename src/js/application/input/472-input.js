// ---------- 键盘/触屏/手柄输入 ----------
// 逻辑在 keyboard-input.mjs（经 RallyRuntime 暴露）；页面态经 env 注入，
// 键盘与触屏事件仍挂本壳的全局监听。900-boot 与各台架的裸 makeInput() 零改动。
function makeInput(){
  return RallyRuntime.createKeyboardInput({settings,demo,navigator,document,$,game,
    get flying(){return typeof flying!=='undefined'&&flying},
    uiActive:()=>typeof overlaySurface==='function'&&!!overlaySurface(),
    addEventListener:(...args)=>addEventListener(...args),
    dispatchEvent:(...args)=>dispatchEvent(...args)});
}
