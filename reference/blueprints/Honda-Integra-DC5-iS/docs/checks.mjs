import {checkDC5} from '../../dc5-checks.mjs';

await checkDC5('dc5is',new URL('../',import.meta.url),{
  compare:{successor:'dc5s'},
  launch:0xb7c0c5,blue:0x304761,
  photos:['photos/front.jpg','photos/rear-option.jpg'],
  studio:[
    {ref:4,yaw:40.568,pitch:6.013,roll:.227,scale:423.215,d:11.15,u:952.51,v:683.66,crop:[18,232,1755,942],color:0xb7c0c5},
    {ref:5,yaw:132.09,pitch:3.289,roll:-.273,scale:383.82,d:11.452,u:815.52,v:656.65,crop:[25,211,1741,935],color:0xb63132}
  ],
  ends:[
    {ref:0,yaw:0,pitch:0,u:834.75,v:967.5,scale:1219/1.725,crop:[98,-36,1474,1086]},
    {ref:1,yaw:180,pitch:0,u:1030.5,v:1421.5,scale:1787/1.725,crop:[-48,-74,2157,1589]}
  ],
  profiles:[
    {ref:2,yaw:90,pitch:0,u:1645.25,v:1187,scale:1822.5/2.570,crop:[34,-61,3222,1531]},
    {ref:3,yaw:90,pitch:90,u:2+2210*3195/4385,v:730.25,scale:3195/4.385,crop:[-36,-48,3272,1555]}
  ]
});
