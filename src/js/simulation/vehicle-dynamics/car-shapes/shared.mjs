// 跨车族共享的车身生成器：roadsterShape（MX-5 全代/S2000 开篷截面）、notchbackPlan（E46/CL7 尾杠规划）。
// 自 body-shapes.mjs 迁出；纯函数，供 car-shapes/ 各车族文件 import。
// 自 body-shapes.mjs 按车族拆分。

function roadsterShape({opening,windscreenTop,tail,nose,sections,shoulder,halfWidth,cockpitStations,...shape}){
  // 截面依次给出纵向位置、上沿高度、腰线高度和可选的收腰量。肩面按相同斜率内收，
  // 让每段的两个三角形共面。后轴到灯角的腰线等高，肩面不中断。
  // NC 的轮眉从侧板外扩到标称车宽。
  const waist=Math.max(...sections.map(row=>row[2]));
  const side=sections.map(([z,y,h,inset=0])=>[
    z,halfWidth-(waist-h)*shape.sideTaper-inset,y,(y-h)*shoulder,y-h
  ]);
  const [[back,rw,ry,ri],[cowl,fw,fy,fi]]=cockpitStations?
    cockpitStations.map(z=>side.find(row=>Math.abs(row[0]-z)<1e-6)):
    [side[2],side[3]];
  const [height,wide,top]=shape.windscreenMesh?.top??windscreenTop;
  const flare=shape.flareWidth??0;
  const end=profile=>[profile.z,profile.bend,profile.rows[0][0]];
  return {
    archMargin:.024,paintRoughness:.51,...shape,
    body:[end(tail),...side,Array.isArray(nose)?nose:end(nose)],
    rearProfile:tail,noseProfile:Array.isArray(nose)?null:nose,
    cockpit:[back,cowl,opening],
    windscreen:[fy,fw-fi-flare,cowl,height,wide,top],
    cabin:[[fy,fw-fi-flare,back,cowl,rw-ri-flare,ry],[height,wide,back+.12,top,wide,ry]]
  };
}

// 共用同代开篷四视图。前翼、机盖隆起、升起的翻灯和示宽灯由 Blender 共边建模。
// 截面与前杠接缝见 reference/blueprints/Mazda-MX-5-NA8C/docs/model.py。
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
