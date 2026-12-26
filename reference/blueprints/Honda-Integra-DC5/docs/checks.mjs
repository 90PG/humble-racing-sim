import {checkDC5} from '../../dc5-checks.mjs';

await checkDC5('dc5',new URL('../',import.meta.url),{
  blue:0x285494,
  studio:[
    {ref:4,yaw:38.187,pitch:3.253,roll:-.87,scale:412.01,d:11.693,u:946.20,v:599.72,crop:[26,161,1739,934]},
    {ref:5,yaw:131.533,pitch:2.595,roll:-.432,scale:377.52,d:11.01,u:803.62,v:680.15,crop:[26,220,1739,934]}
  ],
  ends:[
    {ref:0,yaw:0,pitch:0,u:837,v:963.5,scale:1214/1.725,crop:[107,-34,1460,1076]},
    {ref:1,yaw:180,pitch:0,u:1030,v:1429.5,scale:1804/1.725,crop:[-53,-47,2166,1596]}
  ],
  profiles:[
    {ref:2,yaw:90,pitch:0,u:1640.5,v:1192,scale:1815/2.570,crop:[25,-39,3212,1526]},
    {ref:3,yaw:90,pitch:90,u:2+2210*3188/4385,v:723,scale:3188/4.385,crop:[-38,-52,3269,1553]}
  ]
});
