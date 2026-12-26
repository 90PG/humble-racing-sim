import {checkIntegra} from '../../dc5-checks.mjs';

await checkIntegra('db8r96',new URL('../',import.meta.url),{
  spec:96,compare:{coupe:'dc2r96'},launch:0xb8c0c5,blue:0xfbf5df,
  photos:['photos/front-96.jpg','photos/rear-96.jpg'],
  studio:[
    {ref:4,yaw:40.96,pitch:-1.003,roll:-.846,scale:320.56,d:33.721,u:726.98,v:376.18,crop:[49,0,1320,708],color:0xb8c0c5},
    {ref:5,yaw:142.275,pitch:-.088,roll:.704,scale:319.05,d:27.736,u:680.03,v:367.70,crop:[49,0,1320,708],color:0xb8c0c5}
  ],
  ends:[
    {ref:0,yaw:0,pitch:0,u:148.5,v:178.5,scale:200/1.695,crop:[19,2,259,191]},
    {ref:1,yaw:180,pitch:0,u:150.1,v:184,scale:202/1.695,crop:[19,8,261,192]}
  ],
  profiles:[
    {ref:2,yaw:90,pitch:0,u:304.7,v:207.8,scale:313/2.620,crop:[22,2,575,273]},
    {ref:3,yaw:90,pitch:90,u:15+2225*537/4525,v:128,scale:537/4.525,crop:[0,-3,565,268]}
  ]
});
