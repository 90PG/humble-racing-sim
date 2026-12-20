// THREE 命名空间注入点：页面启动与 Node 测试各 bindThree 一次，模块图经 live binding 共享 T。
// 约定：车辆模块一律从这里取 T，禁止 import "three"（否则 browserRuntime 会内联第二份 three）。
export let T;
export function bindThree(three){T=three}
