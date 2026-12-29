import {checkGC8,sedan} from '../../gc8-checks.mjs';

const silver=0xb2b9c0;
await checkGC8('gc8wrx',new URL('../',import.meta.url),{
  ...sedan,launch:silver,blue:0x28497a,
  revision:{caption:'GC8    /    WRX     ·     4 DOOR',matchPaint:true,angles:[
    {yaw:33,pitch:8,scale:163,sun:-10,color:silver},{yaw:143,pitch:11,scale:158,sun:105,color:silver}]},
  photos:['photos/wrx-front.jpg','photos/wrx-rear.jpg'],
  studio:[
    {ref:4,yaw:32.48,pitch:-1.011,roll:-1.089,scale:322.011,d:18.116,u:641.541,v:391.668,crop:[0,0,1210,658],color:0x25262a},
    {ref:5,yaw:145.075,pitch:-.833,roll:-1.584,scale:225.159,d:5.608,u:355.07,v:411.697,crop:[0,160,933,508],color:0x28497a,sun:131}
  ]
});
