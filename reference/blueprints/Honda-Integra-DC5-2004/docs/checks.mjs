import {checkDC5} from '../../dc5-checks.mjs';

await checkDC5('dc5fl',new URL('../',import.meta.url),{
  blue:0x23569a,
  studio:[
    {ref:4,yaw:34.26,pitch:7.15,roll:-.21,scale:254.32,d:11.183,u:628.09,v:362.09,crop:[25,90,1080,580]},
    {ref:5,yaw:133.65,pitch:-1.68,roll:-.73,scale:221.16,d:8.885,u:520.50,v:344.53,crop:[25,42,1080,580]}
  ],
  ends:[
    {ref:0,yaw:0,pitch:0,u:812,v:960,scale:1180/1.725,crop:[100,-34,1424,1050]},
    {ref:1,yaw:180,pitch:0,u:764,v:949,scale:1185/1.725,crop:[52,-34,1424,1050]}
  ],
  profiles:[
    {ref:2,yaw:90,pitch:0,u:1253,v:1026.5,scale:1433/2.570,crop:[-18,45,2540,1208]},
    {ref:3,yaw:90,pitch:90,u:2.5+2200*2519/4385,v:568,scale:2519/4.385,crop:[-8,-36,2540,1208]}
  ]
});
