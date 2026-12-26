import {checkDC5} from '../../dc5-checks.mjs';

// Use Honda's common 2001 Type R panel outlines at the 15 mm higher datum.
// The two perspective references are from CAMS 3-09-015, page 1.
const raised=(v,scale)=>v+.015*scale;
await checkDC5('dc5raunz',new URL('../',import.meta.url),{
  compare:{jdmR:'dc5',aunzS:'dc5saunz'},
  launch:0xb63132,blue:0x285494,
  photos:['photos/front-au.jpg','photos/rear-au.jpg'],
  studio:[
    {ref:4,yaw:26.03,pitch:5.097,roll:-.78,scale:130.258,d:8.724,u:243.683,v:118.868,crop:[0,0,430,258],color:0x285494},
    {ref:5,yaw:-157.045,pitch:2.739,roll:-1.214,scale:130.497,d:8.227,u:250.822,v:111.141,crop:[0,0,427,241],color:0x285494}
  ],
  ends:[
    {ref:0,yaw:0,pitch:0,u:837,v:raised(963.5,1214/1.725),scale:1214/1.725,crop:[107,-34,1460,1076]},
    {ref:1,yaw:180,pitch:0,u:1030,v:raised(1429.5,1804/1.725),scale:1804/1.725,crop:[-53,-47,2166,1596]}
  ],
  profiles:[
    {ref:2,yaw:90,pitch:0,u:1640.5,v:raised(1192,1815/2.570),scale:1815/2.570,crop:[25,-39,3212,1526]},
    {ref:3,yaw:90,pitch:90,u:2+2210*3188/4385,v:723,scale:3188/4.385,crop:[-38,-52,3269,1553]}
  ]
});
