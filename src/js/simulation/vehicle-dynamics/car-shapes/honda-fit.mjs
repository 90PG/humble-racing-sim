// Honda Fit 四代（共享 fit-mesh）。
// 自 body-shapes.mjs 按车族拆分；条目为纯数据对象，聚合层 CAR_SHAPES spread 合并。
import {fit01Shape,fit08Shape,fit14Shape,fit20Shape} from '../fit-mesh.mjs';

// GE8 机盖横向分段只控制侧视弧度。中间和两侧分别插值，保留从格栅到雨刷槽的两条筋线。
function ge8BonnetNormals({paint}){
  // 按网格顶点列出左右对应点和切面坡度（横向、纵向），灯眉外侧仍用原面法线。
  const center=[[27,27,0,.72],[31,33,0,.65],[28,26,0,.48],[29,34,0,.25]];
  const shoulder=[[31,33,.14,.62],[28,26,.12,.48],[29,34,.08,.25],
    [44,45,.18,.6],[152,153,.20,.53],[30,32,.15,.39],[35,36,.09,.18],[39,37,.05,.1]];
  const corners=[];
  for(const [panel,side] of [[center,0],[shoulder,1],[shoulder,-1]]){
    const normals=new Map();
    for(const [right,left,x,z] of panel){
      const length=Math.hypot(x,1,z);
      if(side>=0)normals.set(right,[x/length,1/length,z/length]);
      if(side<=0)normals.set(left,[-x/length,1/length,z/length]);
    }
    for(let i=0;i<paint.length;i+=3){
      if(!normals.has(paint[i])||!normals.has(paint[i+1])||!normals.has(paint[i+2]))continue;
      for(let j=i;j<i+3;j++)corners.push(j,...normals.get(paint[j]));
    }
  }
  return corners;
}

export default {
  fit01:{...fit01Shape,rimColor:0xe7e9ee},
  fit08:{...fit08Shape,paintNormals:ge8BonnetNormals(fit08Shape.mesh),rimColor:0xdde2e9},
  fit14:{...fit14Shape,rimColor:0x48505a},
  fit20:{...fit20Shape,rimColor:0x272c32},
};
