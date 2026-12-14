// LINZ NZTopo50 BQ31 is the reference sheet. Pixel coordinates increase south.
const letters='ABCDEFGHJKLMNPQRSTUVWXYZ';
export const DEM_STEP=8, BLOCK=512, COLS=3000, ROWS=4500;
export const MISSING=-32768;
export function demSheet(i,j){
  const row=letters.length+letters.indexOf('Q')+j;
  return letters[Math.floor(row/letters.length)]+letters[row%letters.length]+String(31+i).padStart(2,'0');
}
export function gridPoint(e,n){
  return [(e-1732000)/DEM_STEP,(5442000-n)/DEM_STEP];
}
export function blockAt(u,v){
  const i=Math.floor(u/COLS),j=Math.floor(v/ROWS);
  const x=u-i*COLS,y=v-j*ROWS;
  const col=Math.floor(x/BLOCK),row=Math.floor(y/BLOCK);
  const sheet=demSheet(i,j),index=6*row+col;
  const left=col*BLOCK,top=row*BLOCK;
  return {key:sheet+'-'+index,sheet,index,u:i*COLS+left,v:j*ROWS+top,
    width:Math.min(BLOCK,COLS-left),height:Math.min(BLOCK,ROWS-top)};
}
// Include the short last row/column of a sheet even across the zero meridian.
export function demBlocks(u,v,radius){
  const r=radius/DEM_STEP,blocks=[];
  for(let y=Math.floor(v-r);y<=v+r;){
    let bottom;
    for(let x=Math.floor(u-r);x<=u+r;){
      const b=blockAt(x,y);
      bottom=b.v+b.height;
      x=b.u+b.width;
      if(Math.hypot(Math.max(b.u-u,u-x,0),Math.max(b.v-v,v-bottom,0))<=r)blocks.push(b);
    }
    y=bottom;
  }
  return blocks;
}
export function demUrl(sheet,contour){
  const dataset=contour?'new-zealand-contour/dem_8m':'new-zealand/dem_1m';
  return 'https://nz-elevation.s3-ap-southeast-2.amazonaws.com/new-zealand/'+dataset+'/2193/'+sheet+'.tiff';
}
