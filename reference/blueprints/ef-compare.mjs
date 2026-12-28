// Assemble the archived, unwarped reference and registered layers after
// ef-checks.mjs. The prior layers are frozen images, never alternate game meshes.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const {chromium}=createRequire(import.meta.url)('playwright');
const [,,out]=process.argv;
if(!out)throw Error('Specify a separate output folder.');

async function boards({assets,car,errors,centre}){
  const cr=car==='EF8',pictures={};
  for(const [key,src] of Object.entries(assets)){
    const image=new Image();image.src=src;await image.decode();pictures[key]=image;
  }
  function board(w,h){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const g=canvas.getContext('2d');g.imageSmoothingQuality='high';
    g.fillStyle='#f3f4f4';g.fillRect(0,0,w,h);
    return g;
  }
  function label(g,x,y,text,size=25,weight=500,color='#203243'){
    g.fillStyle=color;g.font=weight+' '+size+'px "Helvetica Neue","PingFang SC",sans-serif';
    g.fillText(text,x,y);
  }
  function title(g,text,note){
    g.fillStyle='#a42937';g.fillRect(28,26,8,40);
    label(g,52,58,(cr?'CR-X':'CIVIC')+'  SiR     '+car+'    /    '+text,33,700);
    g.textAlign='right';label(g,g.canvas.width-28,55,note,21,500,'#516171');g.textAlign='left';
  }
  const width=600,gap=12,margin=28,frame=3*width+2*(gap+margin);
  const g=board(frame,1424);
  title(g,'车尾复核','1989  JDM     /     原图等比裁切     /     每行共用同一机位');
  function columns(g,labels){
    for(const [i,title] of labels.entries())
      label(g,margin+i*(width+gap),112,title,26,650,i===2?'#a42937':'#203243');
  }
  columns(g,['实车照片','修前','修后']);
  function row(g,y,kind,crop,opacity){
    const [sx,sy,sw,sh]=crop,h=sh*width/sw;
    for(let k=0;k<3;k++){
      const x=margin+k*(width+gap);
      g.fillStyle='#e1e5e8';g.fillRect(x,y,width,h);
      const draw=img=>g.drawImage(img,sx,sy,sw,sh,x,y,width,h);
      if(!k||opacity<1)draw(pictures[kind]);
      if(k){
        g.globalAlpha=opacity;draw(pictures[kind+k]);g.globalAlpha=1;
      }
    }
  }
  row(g,132,'direct',[0,50,1024,688],1);
  const boundaries=cr?'辅助窗上沿、灯带上下沿':'玻璃下沿、黑边下沿、灯带上下沿';
  label(g,margin,586,boundaries+'   ·   55% 模型叠合   ·   原图 x = '+centre.x+' px 处读数',24,600);
  row(g,605,'direct',cr?[170,81,690,345]:[184,182,690,345],.55);
  for(const [i,key] of ['ref','prior','current'].entries()){
    const ys=centre[key],x=margin+i*(width+gap);
    const detail=cr?'辅助窗高 '+(ys[1]-ys[0])+' px':'黑边 '+(ys[1]-ys[0])+' px    同色板 '+(ys[2]-ys[1])+' px';
    label(g,x,941,'y = '+ys.join(' / ')+' px',22,500,'#516171');
    label(g,x+(cr?304:324),941,detail,22,650,i===2?'#a42937':'#203243');
  }
  label(g,margin,1001,(cr?'右后方   ·   日规 SiR':'右后方   ·   FIA A-5400 认证照')+'   ·   55% 模型叠合',24,600);
  row(g,1020,'oblique',cr?[45,139,700,398]:[36,108,737,419],.55);
  label(g,margin,1400,cr?'白色实车为 1991 年 SiR，轮圈和排气有改动。':'白色实车为 1989 年 SiR II，排气和饰条与目录车有差异。模型采用原厂左侧双出。',21,450,'#516171');

  const c=board(frame,1340);
  title(c,cr?'深色玻璃顶 SiR':'红色 SiR II',(cr?'1991':'1990')+'  JDM     /     同机位     /     模型叠合 55%');
  columns(c,[cr?'实车近照 · 低翼和辅助窗':'实车近照 · 窗下黑边和同色板','修前叠图','修后叠图']);
  row(c,132,'detail',cr?[0,213,1280,640]:[80,50,560,280],.55);
  for(const [i,key] of ['left','right'].entries()){
    const caption=(i?'右后方':'左后方')+'    /    '+(cr?'辅助窗上沿':'黑边下沿')+'和灯带上下沿    ·    9 点平均绝对偏差    '+errors[key]+' px';
    const y=484+425*i;
    label(c,margin,y,caption,24,600);
    const crop=cr?(i?[0,150,900,540]:[350,120,920,552]):(i?[30,29,455,273]:[160,68,440,264]);
    row(c,y+18,key,crop,.55);
  }
  label(c,margin,1316,cr?'玻璃顶样车换过轮组。模型保留普通车顶。近照仅作目视检查。':
    '样车改过尾翼、包围和悬架。模型保留原厂配置。近照仅作目视检查，红漆仅用于观察分界。',21,450,'#516171');

  const b=board(1760,1258);
  title(b,'蓝图核对','Honda Fact Book     /     1987.09     /     '+(cr?'CR-X 1.5X     p.44':'Civic 25X     p.41'));
  for(const [i,key] of ['rear','side','front','top'].entries()){
    const x=28+(i%2)*860,y=124+Math.floor(i/2)*550;
    label(b,x,y-12,['后视','侧视','正视','俯视'][i],24,600);
    b.fillStyle='#fff';b.fillRect(x,y,844,490);
    const pic=pictures[key],k=Math.min(844/pic.width,490/pic.height);
    b.drawImage(pic,x+(844-k*pic.width)/2,y+(490-k*pic.height)/2,k*pic.width,k*pic.height);
  }
  label(b,28,1222,'按图示轴距、裸车宽或车长等比标定。早期同车身图用于核对轮廓，1989 年 SiR 的包围、灯组与尾翼另按同期实车复核。',21,450,'#516171');
  return {rear:g.canvas.toDataURL('image/jpeg',.96),extra:c.canvas.toDataURL('image/jpeg',.96),plans:b.canvas.toDataURL()};
}
const browser=await chromium.launch({channel:process.env.CHROME?undefined:'chrome',executablePath:process.env.CHROME});
try{
  const page=await browser.newPage({offline:true});
  for(const [car,name,direct,oblique] of [
    ['EF9','Civic','rear-1989-sir2.jpg','rear-right-fia.png'],
    ['EF8','CR-X','rear-1991.jpg','rear-right-1991.jpg']]){
    const assets={},folder=join(out,car),base=new URL('./Honda-'+name+'-'+car+'/',import.meta.url);
    mkdirSync(folder,{recursive:true});
    // A classic script can load from file:// without a local web server.
    // Always derive the viewer's marks from the very same two raycast logs.
    const measurements=version=>JSON.parse(readFileSync(new URL('docs/'+car+'-'+version+'slices.json',base)));
    const prior=measurements('prior-'),current=measurements(''),marks={};
    for(const [photo,sections] of Object.entries(current)){
      marks[photo]=sections.map((row,i)=>{
        const old=prior[photo][i];
        assert.equal(row.x,old.x);
        assert.deepEqual(row.observed,old.observed);
        assert.equal(row.glass?.observed,old.glass?.observed);
        const ys=(r,key)=>r.glass?[r.glass[key],...r[key]]:r[key];
        return {x:row.x,ref:ys(row,'observed'),prior:ys(old,'model'),current:ys(row,'model')};
      });
    }
    writeFileSync(join(folder,'model-samples.js'),
      '// Generated by ef-compare.mjs from the two archived measurements.\nconst '+car+'Samples='+JSON.stringify(marks)+';\n');
    function add(key,f){
      assets[key]='data:image/'+(f.endsWith('.png')?'png':'jpeg')+';base64,'+readFileSync(new URL(f,base)).toString('base64');
    }
    const suffix=car==='EF8'?'1991-glass.jpg':'1990-red.jpg',errors={};
    for(const [key,file] of Object.entries({direct,oblique,detail:'detail-'+suffix,left:'rear-left-'+suffix,right:'rear-right-'+suffix})){
      add(key,'photos/'+file);
      for(const [i,prefix] of ['prior-',''].entries())add(key+(i+1),'checks/model-'+prefix+'fit-'+file.split('.')[0]+'.png');
      if(key==='left'||key==='right')errors[key]=[prior,current].map(log=>{
        const deltas=log[file].flatMap(r=>r.error.map(Math.abs));
        assert.equal(deltas.length,9);
        return (deltas.reduce((s,e)=>s+e)/deltas.length).toFixed(1);
      }).join('  →  ');
    }
    for(const key of ['front','rear','side','top'])add(key,'checks/model-overlay-'+key+'.png');
    const {rear,extra,plans}=await page.evaluate(boards,{assets,car,errors,centre:marks[direct][1]});
    writeFileSync(join(folder,'model-rear-audit.jpg'),Buffer.from(rear.split(',')[1],'base64'));
    writeFileSync(join(folder,'model-rear-detail.jpg'),Buffer.from(extra.split(',')[1],'base64'));
    writeFileSync(join(folder,'model-blueprint-audit.png'),Buffer.from(plans.split(',')[1],'base64'));
  }
}finally{
  await browser.close();
}
