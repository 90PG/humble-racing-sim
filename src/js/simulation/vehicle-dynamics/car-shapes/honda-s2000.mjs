// Honda S2000（AP1，roadsterShape 开篷截面）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {roadsterShape} from './shared.mjs';

export default {
  s2000:roadsterShape({
    rimColor:0xb3bac2,sill:.143,frontSill:.182,sideTaper:.075,headIntensity:.46,
    halfWidth:.875,shoulder:.82,
    sections:[[-1.633,.949,.778],[-1.2,.958,.778],[-1.005,.948,.771],
      [.245,.877,.717],[1.2,.816,.745],[1.584,.73,.621]],
    tail:{z:-2.135,bend:.686,curve:[.323,.063],corner:.275,
      outline:[[.348,.693,.712],[.401,.695,.803],[.457,.696,.826],[.686,.705,.842],[.775,.723,.839],[.805,.767,.808]],
      rows:[[.899,.092],[.676,.056],[.627,0],[.379,.024],[.262,.103]]},
    nose:{z:2,bend:.596,curve:[.302,.065],corner:.215,
      outline:[[.385,.547,.569],[.442,.53,.621],[.596,.541,.673],[.698,.557,.693],[.737,.58,.691],[.753,.657,.68]],
      rows:[[.68,.19],[.491,0],[.182,.039]]},
    opening:.621,windscreenTop:[1.24,.569,-.161],windscreenFrame:.038,seat:-.523,hoop:1.1
  }),
};
