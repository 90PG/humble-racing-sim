import {checkIntegra} from '../../dc5-checks.mjs';

await checkIntegra('db8',new URL('../',import.meta.url),{
  launch:0xb8c0c5,blue:0xfbf5df,
  spec:98,compare:{spec96:'db8r96',coupe:'dc2',coupe96:'dc2r96'},
  photos:['photos/front-96.jpg','photos/rear-96.jpg','photos/catalog-front-98.jpg','photos/catalog-rear-98.jpg'],
  catalog:[
    {ref:6,yaw:22.270,pitch:1.627,roll:-1.298,scale:207.87,d:18.808,u:338.03,v:231.30,crop:[0,68,640,345],color:0xb8c0c5},
    {ref:7,yaw:156.429,pitch:-.893,roll:-.069,scale:194.46,d:13.435,u:272.35,v:240.50,crop:[0,66,640,345],color:0xb8c0c5}
  ],
  studio:[
    {ref:4,yaw:41.127,pitch:-1.090,roll:-.935,scale:318.99,d:31.780,u:727.66,v:376.86,crop:[49,0,1320,708],color:0xb8c0c5},
    {ref:5,yaw:142.125,pitch:-.396,roll:.685,scale:317.11,d:25.452,u:679.29,v:367.97,crop:[49,0,1320,708],color:0xb8c0c5}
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
