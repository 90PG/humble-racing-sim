import {checkDC5} from '../../dc5-checks.mjs';

await checkDC5('dc5saunz',new URL('../',import.meta.url),{
  compare:{preR:'dc5',preAU:'dc5raunz',postR:'dc5fl',preIS:'dc5is',japan:'dc5s'},
  launch:0x23569a,blue:0x666a6c,
  photos:['photos/front-au.jpg','photos/rear-au.jpg','photos/type-s-roof.jpg'],
  studio:[
    {ref:4,yaw:-32.05,pitch:9.74,roll:1.27,scale:155.27,d:5.475,u:248.84,v:219.06,crop:[0,64,640,390],color:0x23569a},
    {ref:5,yaw:-149.44,pitch:-2.20,roll:8.02,scale:187.53,d:18.478,u:352.03,v:272.42,crop:[0,65,640,390],color:0x23569a}
  ],
  roof:{ref:6,yaw:-36.91,pitch:19.15,roll:-9.54,scale:317.04,d:4.929,u:917.78,v:824.63,crop:[578,493,601,234],color:0xb8c1c7},
  ends:[
    {ref:0,yaw:0,pitch:0,u:812,v:968,scale:1189/1.725,crop:[87,-30,1450,1069]},
    {ref:1,yaw:180,pitch:0,u:762.5,v:947,scale:1181/1.725,crop:[42,-35,1442,1063]}
  ],
  profiles:[
    {ref:2,yaw:90,pitch:0,u:1240.25,v:1019.5,scale:1418.5/2.570,crop:[0,42,2460,1169]},
    {ref:3,yaw:90,pitch:90,u:2.5+2200*2522/4385,v:568.5,scale:2522/4.385,crop:[-10,-51,2547,1210]}
  ]
});
