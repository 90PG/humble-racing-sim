import {checkGC8} from '../../gc8-checks.mjs';

const blue=0x28497a;
await checkGC8('gc8r',new URL('../',import.meta.url),{
  launch:blue,blue:0xc4cbd1,
  revision:{caption:'GC8    /    WRX Type R STi Version VI     ·     2 DOOR',matchPaint:true,angles:[
    {yaw:33,pitch:8,scale:163,sun:-10,color:blue},{yaw:143,pitch:11,scale:158,sun:105,color:blue}]},
  photos:['photos/type-r-front.jpg','photos/type-r-rear.jpg'],
  studio:[
    {ref:4,yaw:32.767,pitch:-1.082,roll:-.359,scale:320.722,d:17.696,u:642.898,v:386.03,crop:[0,0,1210,660],color:blue},
    {ref:5,yaw:-142.737,pitch:-.618,roll:-.082,scale:314.783,d:8.241,u:740.766,v:524.752,crop:[0,89,1280,700],sun:-138,color:blue}
  ],
  profiles:[
    {ref:2,yaw:90,pitch:0,u:193.5,v:119,scale:191/2.52,crop:[9,-8,365,155]},
    {ref:3,yaw:90,pitch:90,u:191.36,v:85,scale:328/4.35,crop:[9,3,365,164]}
  ],
  ends:[
    {ref:0,yaw:0,pitch:0,u:98,v:135,scale:130/1.69,crop:[14,16,169,128]},
    {ref:1,yaw:180,pitch:0,u:98,v:130,scale:131/1.69,crop:[14,11,169,128]}
  ]
});
