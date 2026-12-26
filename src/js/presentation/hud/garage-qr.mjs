import qrcode from 'qrcode-generator';
import jsQR from 'jsqr';

// QR carries the JSON itself. No server, localhost link or external image API.
export function garageQr(text){
  const qr=qrcode(0,'M');
  qr.addData(text.replace(/[^\x20-\x7e]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0')),'Byte');
  qr.make();
  const size=qr.getModuleCount();
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  canvas.width=canvas.height=(size+8)*8;
  ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.fillStyle='black';
  for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.isDark(y,x))ctx.fillRect((x+4)*8,(y+4)*8,8,8);
  return canvas;
}
export async function readGarageFile(file,shareLimit){
  if(!file.type.startsWith('image/')&&!/\.(png|jpe?g|webp)$/i.test(file.name)){
    if(file.size>shareLimit)throw Error('invalid');
    return file.text();
  }
  if(file.size>10*1024*1024)throw Error('image');
  const bitmap=await createImageBitmap(file);
  try{
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    const w=canvas.width=Math.round(bitmap.width*scale),h=canvas.height=Math.round(bitmap.height*scale);
    ctx.drawImage(bitmap,0,0,w,h);
    const result=jsQR(ctx.getImageData(0,0,w,h).data,w,h);
    if(!result)throw Error('image');
    return result.data;
  }finally{bitmap.close()}
}
