import {checkIntegra} from '../../dc5-checks.mjs';

const front={ref:4,yaw:22.411,pitch:2.187,roll:-1.347,scale:554.97,d:21.474,u:980.10,v:634.04,crop:[0,115,1791,963]};
await checkIntegra('dc2',new URL('../',import.meta.url),{
  blue:0xb63132,
  spec:98,compare:{spec96:'dc2r96'},
  photos:['photos/front-98.jpg','photos/rear-96.jpg','photos/catalog-rear-98.jpg'],
  catalog:[
    front,
    {ref:6,yaw:156.601,pitch:-1.034,roll:-.308,scale:203.12,d:13.821,u:279.51,v:245.50,crop:[0,71,640,345]}
  ],
  studio:[
    front,
    {ref:5,yaw:141.605,pitch:-.171,roll:.472,scale:316.68,d:22.413,u:675.75,v:390.90,crop:[49,0,1320,708]}
  ],
  ends:[
    {ref:0,yaw:0,pitch:0,u:151.1,v:175.3,scale:200.4/1.695,crop:[21,0,260,192]},
    {ref:1,yaw:180,pitch:0,u:156.6,v:182,scale:202/1.695,crop:[26,6,261,192]}
  ],
  profiles:[
    {ref:2,yaw:90,pitch:0,u:302,v:217.9,scale:308.2/2.570,crop:[24,2,555,264]},
    {ref:3,yaw:90,pitch:90,u:15+2200*521/4380,v:128,scale:521/4.380,crop:[2,-2,547,260]}
  ]
});
