'use strict';
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const {renderCycle}=require('./engine-lab');
const root=path.resolve(__dirname,'../..');
const loads=[0,.40,1], samples=384, harmonics=48;
const displacement={
  e60535d:2.993,e46330ci:2.979,e46330cd:2.993,e82135i:2.979,e87120i:1.995,cl7:1.998,dc5:1.998,eg6:1.595,
  r53:1.598,nb1:1.839,nb8:1.839,nc1:1.998,nc:1.998,nd:1.998,gti7:1.984,golf7r:1.984,prado14:3.955,evo3:1.997,
  fit01:1.496,fit08:1.496,fit14:1.496,fit20:1.496,
  r1:.997,cf450sr:.4495,zx820rr:.8188,
  c6z06:7,f458italia:4.5,f458speciale:4.5,a3rally:2,e90:3,e90323:2.497,m3g80:3,x6mf96:4.395,
  gt93:3,tour01:2.5,sport95:2.6,saloon03:5.439,
  gtir:1.998,hybrid12:1.5,nhw20:1.5,liftback10:1.8,city13:1.5,zc31s:1.6,utility16:2.5,
  broncoraptor:3,wrxsti:1.994,wrx:1.998,ek9:1.595,s2000:2,na6:1.597,na8:1.839,gryaris:1.6,gt86:1.998,gr86:2.387,sedan05:1.8,pickup15:2.8,hiace200:2.8,van20:2.8,f45tourer:1.5,
