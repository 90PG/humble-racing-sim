import {checkDC5} from '../../dc5-checks.mjs';

await checkDC5('dc5s',new URL('../',import.meta.url),{
  launch:0xcc6936,blue:0x23569a,
  photos:['photos/jade-front-mt.jpg','photos/silver-rear-at.jpg'],
  studio:[
    {ref:4,yaw:46.39,pitch:7.30,roll:1.60,scale:197.73,d:12.056,u:544.07,v:288.09,crop:[42,65,936,503],color:0x567472},
    {ref:5,yaw:123.57,pitch:-.88,roll:-.72,scale:192.00,d:10.378,u:486.95,v:310.37,crop:[42,65,936,503],color:0xb8c1c7}
  ],
  ends:[
    {ref:0,yaw:0,pitch:0,u:812,v:968,scale:1189/1.725,crop:[87,-30,1450,1069]},
    {ref:1,yaw:180,pitch:0,u:762.5,v:947,scale:1181/1.725,crop:[42,-35,1442,1063]}
  ],
  profiles:[
    {ref:2,yaw:90,pitch:0,u:1240.25,v:1019.5,scale:1418.5/2.570,crop:[0,42,2460,1169]},
    {ref:3,yaw:90,pitch:90,u:2.5+2200*2522/4385,v:568.5,scale:2522/4.385,crop:[-10,-51,2547,1210]}
  ]
});
