import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAR_SHAPES} from '../src/js/application/runtime.mjs';

// Work in the exported coordinate system (mm), including the original
// spoiler and splitter. The reference sections come from the drawings.
const extent=values=>[Math.min(...values),Math.max(...values)];
function connected(faces){
  const groups=new Map();
  for(let i=0;i<faces.length;i+=3){
    const tri=faces.slice(i,i+3);
    const group=tri.map(v=>groups.get(v)).find(Boolean)??new Set();
    for(const v of tri){
      const other=groups.get(v);
      if(other===group)continue;
      for(const j of other??[v]){
        group.add(j);
        groups.set(j,group);
      }
    }
  }
  return [...new Set(groups.values())];
}

function section(edges,z){
  const hits=[];
  for(const [a,b] of edges){
    if((a[2]<z)===(b[2]<z))continue;
    const t=(z-a[2])/(b[2]-a[2]);
    hits.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
  }
  return hits;
}

function checkSections(rows,stepStart,count,limits,average,sample){
  assert.equal(rows.length,count);
  const total=limits.map(()=>0);
  for(const [i,[z,...expected]] of rows.entries()){
    assert.equal(z,stepStart+i*50);
    const values=sample(z);
    assert.equal(values.length,limits.length);
    for(const [j,value] of values.entries()){
      const error=Math.abs(value-expected[j]);
      assert.ok(error<=limits[j],z+' mm, expected '+expected+', got '+values);
      total[j]+=error;
    }
  }
  for(const sum of total)assert.ok(sum/count<=average,'mean error '+sum/count+' mm');
}

for(const [id,code,half,inner,outer] of [
  ['sport95','BCNR33',890,[431,777,65],[594,783,68]],
  ['r34','BNR34',892.5,[449,815,74],[639,840,98]],
]){
  const read=name=>JSON.parse(readFileSync(new URL('../reference/blueprints/Nissan-Skyline-'+code+
    '/docs/'+name+'.json',import.meta.url),'utf8'));
  const r33=id==='sport95';
  const {mesh,wingFit,frontIndicator,rearIndicator}=CAR_SHAPES[id];
  const tags=Object.keys(mesh).filter(t=>t!=='xyz');
  const point=i=>mesh.xyz.slice(3*i,3*i+3);
  const points=tag=>Array.from(new Set(mesh[tag]),point);
  const edges=indices=>indices.map((j,i)=>[point(j),point(indices[i%3===2?i-2:i+1])]);

  test(code+' keeps every exported Blender face and uses one shell for each wing setting',()=>{
    const source=read((r33?'r33':'r34')+'-mesh');
    assert.deepEqual(tags.slice().sort(),Object.keys(source).sort());
    for(const tag of tags)assert.deepEqual(mesh[tag].map(point),source[tag].flat(),tag);
    assert.deepEqual(extent(points('paint').map(p=>p[0])),[-half,half]);
    assert.deepEqual(extent(points('housing').map(p=>p[0])),r33?[-965,965]:[-963,963]);
    assert.equal(Math.max(...points('roof').map(p=>p[1])),1360);
    const stock=mesh.paint.slice(),bare=wingFit.barePanel(mesh).paint;
    assert.deepEqual(mesh.paint,stock);
    const rest=tags.filter(t=>t!=='paint').flatMap(t=>mesh[t]);
    assert.ok((stock.length+rest.length)/3<=1500);
    for(const skin of [stock,bare]){
      const indices=skin.concat(rest);
      assert.equal(connected(indices).length,1);
      const links=new Map();
      for(const [i,v] of indices.entries()){
        const w=indices[i%3===2?i-2:i+1],key=v+','+w;
        assert.ok(!links.has(key),'duplicate edge '+key);
        links.set(key,w+','+v);
      }
      for(const key of links.values())assert.ok(links.has(key),'open edge '+key);
      const rear=skin.map(point).filter(([, ,z])=>z< -1800);
      const height=Math.max(...rear.map(p=>p[1]));
      assert.ok(skin===stock?height>1190:height<1060);
    }
  });

  test(code+' follows the upper contour and both half-widths at 50 mm intervals',()=>{
    const lines=tags.filter(t=>!['housing','mirror'].includes(t)).flatMap(t=>edges(mesh[t]));
    checkSections(read('profile'),-2300,r33?93:92,r33?[11,14,14]:[10,10,10],4,z=>{
      const cross=section(lines,z);
      const [lo,hi]=extent(cross.map(p=>p[0]));
      return [Math.max(...cross.map(p=>p[1])),hi,-lo];
    });
  });

  test(code+' carries its factory wing on the correct pair of supports',()=>{
    // Cut the rear deck horizontally below the blade and both end plates.
    // The R33 stands on its end plates, the R34 on two inboard pedestals.
    const rear=edges(mesh.paint).filter(([a,b])=>a[2]<-1750&&b[2]<-1750);
    const posts=section(rear.map(pair=>pair.map(([x,y,z])=>[x,z,y])),1100);
    const tips=points('paint').filter(([,y,z])=>y>1100&&z<-1750);
    const overhang=Math.max(...tips.map(p=>Math.abs(p[0])));
    for(const side of [-1,1]){
      const post=posts.filter(([x])=>side*x>0);
      const [inside,outside]=extent(post.map(([x])=>side*x));
      const [back,front]=extent(post.map(([,z])=>z));
      assert.ok(Math.abs(inside-(r33?569:374))<5);
      assert.ok(Math.abs(outside-(r33?657:466))<5);
      assert.ok(Math.abs(front-back-(r33?327:245))<5);
      assert.ok(r33?overhang-outside<15:overhang-outside>210);
    }
  });

  test(code+' has two windscreens and one uninterrupted side pane on each side',()=>{
    const panes=connected(mesh.glass);
    assert.equal(panes.length,4);
    assert.equal(panes.filter(p=>[...p].some(i=>point(i)[0]===0)).length,2);
    for(const side of [-1,1]){
      const pane=panes.find(p=>[...p].every(i=>point(i)[0]*side>0));
      assert.ok(pane,'side window '+side);
      const lines=edges(mesh.glass.filter(i=>pane.has(i)));
      checkSections(read('side-window'),r33?-1050:-950,r33?34:32,[6,6],2,
        z=>extent(section(lines,z).map(p=>p[1])));
    }
  });

  test(code+' follows the actual shoulder edges over the rear arch',()=>{
    // Find the actual painted crease edges at the changes of slope.
    // R33 has one continuous waist, R34 has two converging rear folds.
    const stations=r33?[1053,835,145,-571,-1016,-1420,-1700,-1950,-2181]:
      [-625,-816,-1166,-1650,-1910,-2146];
    for(const side of [-1,1]){
      const rows=stations.map(z=>points('paint').filter(([x,y,u])=>
        u===z&&side*x>=730&&y>=715&&y<=835).sort((a,b)=>a[1]-b[1]));
      const paintEdges=edges(mesh.paint);
      const rails=(r33?[0]:[0,-1]).map(index=>{
        const rail=rows.map(row=>row.at(index));
        return rail.slice(1).map((b,i)=>{
          const a=rail[i];
          assert.ok(paintEdges.some(([p,q])=>String(p)===String(a)&&String(q)===String(b)),
            'missing fold from '+a+' to '+b);
          return [a,b];
        });
      });
      checkSections(read(r33?'waist':'quarter'),r33?-2050:-2100,r33?60:30,r33?[5]:[4,4],2,
        z=>rails.map(line=>section(line,z)[0][1]));
    }
  });

  test(code+' keeps separate grille, recessed intercooler and corner openings above the splitter',()=>{
    const openings=connected(mesh.grille).map(set=>[...set].map(point))
      .filter(panel=>panel.every(([, ,z])=>z>0));
    const centre=openings.filter(panel=>panel.some(([x])=>x===0));
    assert.equal(centre.length,2);
    const mouth=centre.find(panel=>panel.every(([,y])=>y<540));
    const upper=centre.find(panel=>panel.every(([,y])=>y>540));
    assert.ok(mouth&&upper);
    const span=panel=>Math.max(...panel.map(([x])=>x));
    assert.equal(span(upper),r33?278:328);
    assert.equal(span(mouth),r33?397:328);
    const trim=points('trim');
    for(const [x,y,z] of mouth){
      assert.ok(trim.some(([u,v,w])=>u===x&&v===y&&w-z===(r33?43:32)),
        'missing intake return at '+[x,y,z]);
    }
    for(const side of [-1,1]){
      const corners=openings.filter(panel=>panel.every(([x])=>side*x>400))
        .map(panel=>extent(panel.map(([,y])=>y))).sort(([a],[b])=>a-b);
      assert.equal(corners.length,r33?2:3);
      for(let i=1;i<corners.length;i++)assert.ok(corners[i][0]>corners[i-1][1]);
    }
  });

  test(code+' has two wrapping headlamps, four plain circular tail lenses and separate turn signals',()=>{
    assert.equal(connected(mesh.head).length,2);
    assert.equal(connected(mesh.tail).length,4);
    assert.equal(points('tail').length,48);
    assert.ok(!mesh.indicator);
    for(const side of [-1,1]){
      const lamp=points('head').filter(p=>p[0]*side>0);
      const [start,end]=extent(lamp.map(p=>p[0]*side));
      assert.ok(Math.abs(start-(r33?297:381))<5&&Math.abs(end-(r33?811:758))<5);
      const [corner,leading]=extent(lamp.map(p=>p[2]));
      assert.ok(leading-corner>(r33?300:175),'lens ends too early on fender');
      for(const [cx,cy,r] of [inner,outer]){
        const ring=points('tail').filter(([x,y])=>Math.abs(Math.hypot(x-side*cx,y-cy)-r)<.002);
        assert.equal(ring.length,12);
        assert.ok(ring.every(([, ,z])=>z< -2100));
      }
    }
    const [x,y,z]=frontIndicator;
    assert.ok(x>.6&&x<.69&&Math.abs(y-(r33 ? .33 : .467))<.015&&z>2.04&&z<2.15);
    assert.ok(Math.hypot(rearIndicator[0]-(r33 ? .613 : .449),rearIndicator[1]-(r33 ? .67 : .815))<.01);
    assert.ok(rearIndicator[2]<-2.2);
  });
}
