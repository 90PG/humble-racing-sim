import {launchRoadBrowser,openRoadPage} from './fixtures/road-page.mjs';
import assert from 'node:assert/strict';

// The photo dialog's "invert drag" switch flips the mouse/touch look direction.
// Photo mode pauses the race and only redraws on demand, so a given camera pose
// always renders the same frame: an inverted rightward drag must land on the
// same view as a plain leftward drag, measured over screenshots.
const browser=await launchRoadBrowser();
try{
  const page=await openRoadPage(browser,'A');
  await page.evaluate(()=>game.photo.open());
  await page.waitForSelector('#nz-photo[open]');
  const pressed=()=>page.getAttribute('#photo-invert','aria-pressed');
  assert.equal(await pressed(),'false');
  const reset=()=>page.click('#photo-reset');
  const drag=async(dx,dy)=>{
    await page.mouse.move(450,300);
    await page.mouse.down();
    await page.mouse.move(450+dx,300+dy,{steps:4});
    await page.mouse.up();
    await page.waitForTimeout(160);
  };
  const shot=()=>page.screenshot({type:'png'});
  const meanDiff=async(a,b)=>page.evaluate(async([x,y])=>{
    const load=s=>new Promise(r=>{const i=new Image();i.onload=()=>r(i);i.src='data:image/png;base64,'+s});
    const [ia,ib]=await Promise.all([load(x),load(y)]);
    const c=document.createElement('canvas');c.width=ia.width;c.height=ia.height;
    const ctx=c.getContext('2d',{willReadFrequently:true});
    const pixels=img=>{ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(img,0,0);
      return ctx.getImageData(0,0,c.width,c.height).data};
    const A=pixels(ia),B=pixels(ib);
    let sum=0;
    for(let i=0;i<A.length;i+=4)sum+=Math.abs(A[i]-B[i])+Math.abs(A[i+1]-B[i+1])+Math.abs(A[i+2]-B[i+2]);
    return sum/(A.length/4*3);
  },[a.toString('base64'),b.toString('base64')]);
  const seen={};
  const compare=async(name,a,b)=>{seen[name]=await meanDiff(a,b);return seen[name]};

  if(await pressed()==='true')await page.click('#photo-invert');
  await reset();await drag(180,0);
  const right=await shot();
  await reset();await drag(-180,0);
  const left=await shot();
  await reset();await drag(0,140);
  const down=await shot();
  await reset();await drag(0,-140);
  const up=await shot();
  assert.ok(await compare('rightVsLeft',right,left)>5,'opposite drags must show different views');
  assert.ok(await compare('downVsUp',down,up)>5);

  // The switch flips both axes of the drag, and persists through the click.
  await page.click('#photo-invert');
  assert.equal(await pressed(),'true');
  await reset();await drag(180,0);
  const invRight=await shot();
  await reset();await drag(0,140);
  const invDown=await shot();
  assert.ok(await compare('rightVsInvertedRight',right,invRight)>5,'inverting must change the same drag');
  assert.ok(await compare('invertedRightVsLeft',invRight,left)<5,'an inverted right drag must match a plain left');
  assert.ok(await compare('downVsInvertedDown',down,invDown)>5);
  assert.ok(await compare('invertedDownVsUp',invDown,up)<5,'an inverted down drag must match a plain up');

  // The choice survives a reload.
  await page.reload({waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>window.__RALLY?.race.state==='racing'&&document.querySelector('#boot.hidden'),
    null,{timeout:120000});
  await page.waitForFunction(()=>!__RALLY.nations.nz.building&&
    tileHeightAt(game.car.position.x,game.car.position.z)!=null,null,{timeout:120000});
  await page.evaluate(()=>game.photo.open());
  await page.waitForSelector('#nz-photo[open]');
  assert.equal(await pressed(),'true');
  await page.click('#photo-invert'); // leave the default for later runs
  assert.equal(await pressed(),'false');
  console.log(JSON.stringify(seen));
}finally{await browser.close()}
