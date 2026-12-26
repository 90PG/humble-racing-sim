// 跨车族共享的车身生成器：roadsterShape（MX-5 NA、NB 开篷截面）、notchbackPlan（E46/CL7 尾杠规划）。
// 自 body-shapes.mjs 迁出；纯函数，供 car-shapes/ 各车族文件 import。
// 自 body-shapes.mjs 按车族拆分。

function roadsterShape({opening,tail,nose,sections,shoulder,halfWidth,cockpitStations,...shape}){
  // 截面依次给出纵向位置、上沿高度、腰线高度和可选的收腰量。肩面按相同斜率内收，
  // 让每段的两个三角形共面。后轴到灯角的腰线等高，肩面不中断。
  const waist=Math.max(...sections.map(row=>row[2]));
  const side=sections.map(([z,y,h,inset=0])=>[
    z,halfWidth-(waist-h)*shape.sideTaper-inset,y,(y-h)*shoulder,y-h
  ]);
  const [[back,rw,ry,ri],[cowl,fw,fy,fi]]=cockpitStations.map(z=>side.find(row=>row[0]===z));
  const [height,wide,top]=shape.windscreenMesh.top;
  return {
    archMargin:.024,paintRoughness:.51,...shape,
    body:[[tail.z,tail.bend,tail.rows[0][0]],...side,nose],
    rearProfile:tail,
    cockpit:[back,cowl,opening],
    windscreen:[fy,fw-fi,cowl,height,wide,top],
    cabin:[[fy,fw-fi,back,cowl,rw-ri,ry],[height,wide,back+.12,top,wide,ry]]
  };
}

function notchbackPlan(lamp,[flat,bend,corner,lipBend,sweep]){
  const [a,b,c,d]=lamp;
  const slope=(p,q)=>(q[1]-p[1])/(q[0]-p[0]);
  return {
    first:slope(a,b),second:slope(b,c),lipBend,
    lamp:{flat:a[0],bend:b[0],corner:c[0],sweep:slope(c,d)},
    bumper:{flat,bend,corner,sweep}
  };
}

// screenPlan 记录前挡下沿、车顶前缘和后缘的中央外伸量（m），两厢车再给出后窗下沿。
// noseProfile.outline 按灯底半宽、下沿高度、上沿高度和可选上沿半宽排列。
// bumper 各点给出保险杠半宽与从最前端量起的进深，转折位置独立于灯座。
// BMW 双门手册，前期 09/01 第 133 页，后期 09/03 第 155 页。两款共用 2725 mm 轴距。
// https://www.bmwsections.com/docs/d.php?file=2002_3_series_coupe
// https://www.bmwsections.com/docs/d.php?file=2004_manual_3_series_coupe

export {roadsterShape,notchbackPlan};
