import {checkIntegra} from '../../dc5-checks.mjs';

await checkIntegra('dc2r96',new URL('../',import.meta.url),{
  spec:96,blue:0xb63132,
  photos:['photos/front-96.jpg','photos/rear-96.jpg','photos/rear-hmr-96.jpg','photos/front-hmr-96.jpg'],
  // HMR 2676, IMG_6183 and IMG_6174. Fit the lower body and wheel
  // contacts. Leave both the crown and upper glass out of the fit.
  headOn:[
    {ref:6,yaw:181.3115,pitch:1.7076,roll:-.0774,scale:427.967,d:6.5594,u:656.418,v:393.684},
    {ref:7,yaw:.2282,pitch:2.0409,roll:-.1157,scale:430.788,d:6.5783,u:646.142,v:396.689}
  ],
  studio:[
    {ref:4,yaw:42.27,pitch:-.65,roll:-.481,scale:316.13,d:29.611,u:735.51,v:375.53,crop:[49,0,1320,708]},
    {ref:5,yaw:141.786,pitch:.016,roll:.541,scale:318.73,d:24.243,u:676.95,v:390.67,crop:[49,0,1320,708]}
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
