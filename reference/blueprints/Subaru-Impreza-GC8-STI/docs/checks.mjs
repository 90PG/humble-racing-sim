import {checkGC8,sedan} from '../../gc8-checks.mjs';

const gold=0xf1d36e;
await checkGC8('gc8sti',new URL('../',import.meta.url),{
  ...sedan,launch:gold,
  revision:{caption:'GC8    /    WRX STi Version VI     ·     4 DOOR',matchPaint:true,angles:[
    {yaw:33,pitch:8,scale:163,sun:-10,color:gold},{yaw:143,pitch:11,scale:158,sun:105,color:0xf5f5ef}]},
  photos:['photos/sedanfront.jpg','photos/type-ra-sti-rear.jpg'],
  studio:[
    {ref:4,yaw:32.257,pitch:-1.564,roll:-1.72,scale:328.355,d:20.916,u:625.83,v:394.33,crop:[0,0,1230,647],color:gold},
    {ref:5,yaw:142.028,pitch:-.33,roll:.403,scale:300.785,d:13.766,u:557.67,v:384.83,crop:[0,0,1230,647],color:0xf6f5ef}
  ]
});
