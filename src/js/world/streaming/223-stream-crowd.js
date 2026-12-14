// 观众：起点与每个检查点门口必有，其余按块概率
function personPairChunk(ctx,cap,shadow){return{body:chunkInst(ctx,'geo:person',personGeometry,'mat:person',()=>new T.MeshStandardMaterial({vertexColors:true,roughness:.88,flatShading:true}),cap,shadow),fixed:chunkInst(ctx,'geo:personFixed',personFixedGeometry,'mat:prop',propMat,cap,shadow)}}
function* chunkSpectators(ctx,p){
  const W=game.track.width*.5,S=game.track.samples,r=ctx.rng,spots=[];
  if(ctx.k===0)spots.push(18+Math.floor(r()*8));
  for(const cp of game.track.checkpoints)if(cp.index>=ctx.a&&cp.index<ctx.b&&r()<.85)spots.push(cp.index);
  if(r()<p)spots.push(ctx.a+14+Math.floor(r()*Math.max(1,ctx.b-ctx.a-28)));
  if(!spots.length)return;
  const P=personPairChunk(ctx,spots.length*18,true),items=[],c=new T.Color();let k=0;
  for(const i of spots){
    const s=S[i],sd=r()<.5?1:-1,off=W+4.6+r()*3,m=5+Math.floor(r()*11),half=m*.4+1.6;
    for(let j=0;j<m&&k<P.body.instanceMatrix.count;j++){
      const a=(r()-.5)*2*half,l=off+r()*3.6,x=s.p.x+s.t.x*a+s.r.x*l*sd,z=s.p.z+s.t.z*a+s.r.z*l*sd;if(!roadClear(x,z,3.4)||inLake(x,z)||!ctx.zones.free(x,z,.55,.25))continue;
      const sc=.92+r()*.16,pt={x:x,y:groundHeight(x,z)-.04,z:z,ry:r()*6.28,s:sc,ph:r()*6.28,b:0};placePerson(P,k,pt,c.set(JACKET[Math.floor(r()*JACKET.length)]));items.push(pt);ctx.obs.push({x:x,z:z,r:.28,label:'观众'});ctx.zones.add(x,z,.55);k++;
    }
  }
  finishPeople(P,k);if(k)ctx.anim.spectators={P:P,items:items};
}
