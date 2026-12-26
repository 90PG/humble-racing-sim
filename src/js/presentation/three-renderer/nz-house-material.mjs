// A single opaque pass for walls, roof sheets and joinery. Fade repetitions
// before their pitch drops below two pixels, especially on oblique roofs.
export function nzHouseMaterial(T,night){
  const mat=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.82});
  mat.customProgramCacheKey=()=>'nz-house-v2';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.night=night;
    const vary='varying vec2 vHouseUV; varying vec4 vHouse; varying float vPlinth;\n';
    shader.vertexShader=vary+'attribute vec4 house; attribute float plinth;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vHouseUV=uv; vHouse=house; vHouse.yz/=1024.; vPlinth=plinth/2048.;');
    shader.fragmentShader=vary+`
      uniform float night;
      float nzBand(float dist,float radius,float aa){
        return 1.-smoothstep(radius-aa,radius+aa,abs(dist));
      }
      float nzRect(vec2 pos,vec2 extent,vec2 aa){
        vec2 mask=1.-smoothstep(extent-aa,extent+aa,abs(pos));
        return mask.x*mask.y;
      }
      float nzJoint(float u,float d,float size){
        return nzBand(fract(u+.5)-.5,size,d*.55+.005)*(1.-smoothstep(.18,.50,d));
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float kind=vHouse.x;
      vec2 p=vHouseUV;
      vec2 fw=max(fwidth(p),vec2(.0001));
      if((kind>.5&&kind<2.5)||(kind>8.5&&kind<10.5)){
        if(kind<1.5){
          float rib=cos(6.2831853*p.x/.076)*(1.-smoothstep(.015,.04,fw.x));
          diffuseColor.rgb*=1.+.10*rib-.14*nzJoint(p.x/.762,fw.x/.762,.02);
        }else if(kind<2.5){
          diffuseColor.rgb*=1.-.27*nzJoint(p.y/.32,fw.y/.32,.065)-.12*nzJoint(p.x/.26,fw.x/.26,.08);
        }else if(kind<9.5){
          float pan=cos(6.2831853*p.x/.42)*(1.-smoothstep(.012,.035,fw.x));
          diffuseColor.rgb*=1.+.07*pan-.30*nzBand(fract(p.x/.42+.5)-.5,.012,fw.x/.42+.004);
        }else{
          float barrel=.80+.30*cos(6.2831853*p.x/.27)*(1.-smoothstep(.015,.045,fw.x));
          diffuseColor.rgb*=barrel*(1.-.24*nzJoint(p.y/.35,fw.y/.35,.065));
        }
      }else if(kind>10.5&&kind<11.5){
        float mortar=max(nzJoint(p.y/.09,fw.y/.09,.064),
          nzJoint(p.x/.24+mod(floor(p.y/.09),2.)*.5,fw.x/.24,.034));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.55,.47),.44*mortar);
      }else if(kind>11.5&&kind<12.5){
        vec2 aa=max(fw,vec2(.001));
        float edge=min(min(p.x,vHouse.y-p.x),min(p.y,vHouse.z-p.y));
        float frame=1.-smoothstep(.035-aa.x,.035+aa.x,edge);
        float grid=max(nzBand(fract(p.x/.165+.5)-.5,.018,fw.x/.165+.006),
          nzBand(fract(p.y/.31+.5)-.5,.016,fw.y/.31+.006))*(1.-frame);
        diffuseColor.rgb=mix(diffuseColor.rgb*(1.+.18*grid),vec3(.52,.56,.60),frame);
      }else if(kind>13.5&&kind<14.5){
        vec2 aa=max(fw,vec2(.002));
        float edge=min(min(p.x,vHouse.y-p.x),min(p.y,vHouse.z-p.y));
        float glassMask=smoothstep(.075-aa.x,.075+aa.x,edge);
        float bars=0.;
        if(vHouse.w<-.5)bars=0.;
        else if(vHouse.w<.5)bars=nzBand(p.x-vHouse.y*.5,.024,aa.x);
        else if(vHouse.w<1.5)bars=max(nzBand(p.x-vHouse.y*.33,.022,aa.x),nzBand(p.x-vHouse.y*.67,.022,aa.x));
        else bars=max(nzBand(p.x-vHouse.y*.5,.024,aa.x),nzBand(p.y-vHouse.z*.68,.022,aa.y));
        float clear=glassMask*(1.-bars);
        vec3 glass=vec3(.04,.075,.095)+vec3(.05,.075,.085)*clamp(p.y/max(.1,vHouse.z),0.,1.);
        diffuseColor.rgb=mix(diffuseColor.rgb,glass,clear);
      }else if(kind>7.5&&kind<8.5){
        float pitch=vHouse.y/max(1.,floor(vHouse.y/.135+.5));
        float line=nzJoint(p.x/pitch,fw.x/pitch,.079);
        float post=nzBand(abs(p.x-vHouse.y*.5)-vHouse.y*.5,.047,fw.x);
        float cap=nzBand(p.y-vHouse.z+.058,.045,fw.y);
        diffuseColor.rgb*=.93-.56*line+.09*post+.1*cap;
      }else if(kind>6.5){
        float greenery=sin(p.x*21.+sin(29.*p.y))*sin(p.y*15.)+
          .6*cos(46.*p.x-29.*p.y+1.6*sin(14.*p.x))+.58*sin(5.*p.x+cos(11.*p.y));
        diffuseColor.rgb*=(.68+.42*smoothstep(-.1,vHouse.z,p.y))*
          (1.+.093*greenery*(1.-smoothstep(.02,.14,fw.x)));
      }else if(kind>2.5){
        float storey=floor(p.y),bay=max(.01,abs(vHouse.y));
        float slot=floor(p.x/bay);
        float seed=fract(dot(diffuseColor.rgb,vec3(11.8,23.2,8.5)));
        float room=fract(sin(slot*11.1+storey*9.42+seed*71.5)*2317.);
        vec2 m=vec2(p.x,(kind>5.5?1.:2.75)*p.y);
        vec2 mm=vec2(fw.x,(kind>5.5?1.:2.75)*fw.y);
        if(kind<3.5 || kind>5.5){
          float line=nzJoint(m.y/.158,mm.y/.158,.095);
          float lip=nzJoint(m.y/.158-.16,mm.y/.158,.12);
          diffuseColor.rgb*=1.-.31*line+.08*lip;
        }else if(kind<4.5){
          float mortar=max(nzJoint(m.y/.09,mm.y/.09,.064),
            nzJoint(m.x/.24+mod(floor(m.y/.09),2.)*.5,mm.x/.24,.034));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.55,.47),.44*mortar);
        }else{
          diffuseColor.rgb*=1.-.38*nzJoint(m.x/.18,mm.x/.18,.07);
        }
        if(kind<5.5){
          float style=floor((vHouse.w+.5)/2048.);
          float code=floor(vHouse.w+.5)-2048.*style;
          float entry=floor(code/32.)-1.;
          float garage=mod(code,32.)-1.;
          vec2 aa=mm*.58+vec2(.002);
          float detail=1.-smoothstep(.22,.78,max(mm.x,mm.y));
          float top=vHouse.z-p.y;
          vec2 local=vec2((fract(p.x/bay)-.5)*bay,fract(p.y)*2.75);
          vec3 frame=(style>2.5&&style<3.5)||style>4.5?vec3(.052,.06,.064):style>1.5&&seed<.41?
            vec3(.142,.137,.121):vec3(.85,.83,.76);
          vec3 paint=diffuseColor.rgb;
          vec3 glass=mix(vec3(.035,.062,.073),vec3(.155,.228,.27),local.y*.32);
          glass*=.62+.63*room;
          float windowLight=0.;
          if(p.y<0.){
            float joint=max(nzJoint(m.y/.20,mm.y/.20,.04),
              nzJoint(m.x/.40+mod(floor(m.y/.20),2.)*.5,mm.x/.40,.028));
            // A hillside can expose a full undercroft. vPlinth is the
            // highest soil sample across this bay, in storeys. The sill
            // has to clear it across the full width of the opening.
            paint=mix(vec3(.36,.345,.31),paint,.12)*(1.-.21*joint);
            paint*=.87+.13*smoothstep(-.78,0.,p.y);
            paint*=1.-.28*nzBand(m.y+.056,.042,mm.y);
            if(storey== -1. && vPlinth< -.62 && bay>2.1){
              bool full=vPlinth< -.89;
              vec2 ext=vec2(min(bay*.315,full?1.02:.68),full?.566:.28);
              vec2 d=local-vec2(0.,full?1.51:1.88);
              float bar=full?max(nzBand(abs(d.x)-ext.x*.43,.032,aa.x),
                nzBand(d.y-ext.y*.48,.033,aa.y)):nzBand(d.x,.04,aa.x);
              float sill=nzRect(d+vec2(0.,ext.y+.097),vec2(ext.x+.11,.045),aa);
              paint=mix(paint,frame,max(nzRect(d,ext+.073,aa),sill));
              paint=mix(paint,glass,nzRect(d,ext,aa)*(1.-bar*detail));
            }
          }else if(storey==0. && slot==garage){
            vec2 d=local-vec2(0.,1.1),ext=vec2(.436*bay,1.11);
            float lines=nzJoint(d.y/.44,mm.y/.44,.025);
            paint=mix(paint,frame,nzRect(d,ext+.078,aa));
            paint=mix(paint,vec3(.145,.16,.17)*(1.-.47*lines),nzRect(d,ext,aa));
          }else if(slot+storey*16.==entry){
            vec2 d=local-vec2(0.,1.065);
            float surround=nzRect(d,vec2(.65,1.15),aa);
            vec3 door=seed<.25?vec3(.29,.054,.028):seed<.52?vec3(.044,.126,.13):
              seed<.8?vec3(.07,.098,.144):vec3(.29,.175,.087);
            paint=mix(paint,frame,surround);
            paint=mix(paint,door,nzRect(d,vec2(.54,1.07),aa));
            paint=mix(paint,glass,nzRect(d-vec2(0.,.52),vec2(.36,.37),aa)*detail);
            paint=mix(paint,vec3(.84,.7,.38),nzRect(d-vec2(.41,-.04),vec2(.053,.09),aa)*detail);
          }else if(bay>1.55 && vPlinth<storey+.155 && style<3.5){
            bool sash=style==1.,large=style>1.5;
            bool picture=entry>=0. && storey==0. && (large || slot==floor(mod(entry,16.))+1.);
            bool high=entry<0. && room<.19;
            float wx=sash?.61:picture?1.45:large?1.04:.86;
            float wy=sash?.78:picture?.736:large?.614:.643;
            vec2 d=local-vec2(0.,high?1.84:sash?1.39:picture?1.36:1.49);
            vec2 ext=vec2(min(bay*(sash?.253:.36),high?.58:wx),high?.324:wy);
            float pane=nzRect(d,ext,aa);
            float trim=nzRect(d,ext+.086,aa);
            float sill=nzRect(d+vec2(0.,ext.y+.13),vec2(ext.x+.135,.054),aa);
            float mullion=ext.x>.84?abs(d.x)-ext.x*(large?.56:.33):d.x;
            float vertical=nzBand(mullion,large?.027:.037,aa.x);
            float bar=max(vertical,nzBand(d.y-ext.y*.48,.03,aa.y));
            if(sash)bar=max(nzBand(d.y,.049,aa.y),vertical*.7*step(.0,d.y));
            if(large)bar=style>2.5?nzBand(d.x+ext.x*.26,.031,aa.x):
              max(vertical,step(0.,mullion)*nzBand(d.y-ext.y*.19,.027,aa.y));
            if(high)bar=vertical;
            float clear=pane*(1.-bar*detail);
            paint*=1.-.32*nzRect(d+vec2(0.,.09),ext+.123,aa)*detail;
            paint=mix(paint,frame,max(trim,sill)*detail);
            glass*=.9+.1*smoothstep(-.02,.02,d.x);
            glass=mix(glass,vec3(.33,.317,.27),detail*step(.72,room)*smoothstep(ext.x*.52,ext.x*.62,abs(d.x)));
            paint=mix(paint,glass,mix(.30,clear,detail));
            windowLight=mix(.06,clear,detail)*smoothstep(.49,.53,room);
          }else if(bay>1.55 && vPlinth<storey+.155){
            vec2 ext,d;float bar=0.,frameW=.075,avg=.28;
            if(style<4.5){
              d=local-vec2(0.,1.46);ext=vec2(min(bay*.27,.72),.78);frameW=.06;avg=.30;
              bar=max(nzBand(abs(d.x)-ext.x*.33,.017,aa.x),nzBand(abs(d.y)-ext.y*.33,.017,aa.y));
            }else if(style<5.5){
              d=local-vec2(0.,1.42);ext=vec2(min(bay*.40,1.32),.74);frameW=.06;avg=.36;
              bar=max(max(nzBand(d.x-ext.x*.33,.022,aa.x),nzBand(d.x+ext.x*.33,.022,aa.x)),
                nzBand(d.y-ext.y*.45,.022,aa.y));
            }else{
              d=local-vec2(0.,1.46);ext=vec2(min(bay*.39,1.22),.84);frameW=.04;avg=.38;
              bar=max(max(nzBand(d.x-ext.x*.33,.016,aa.x),nzBand(d.x+ext.x*.33,.016,aa.x)),
                max(nzBand(d.y-ext.y*.33,.016,aa.y),nzBand(d.y+ext.y*.33,.016,aa.y)));
            }
            float pane=nzRect(d,ext,aa),trimMask=nzRect(d,ext+vec2(frameW),aa);
            float sill=nzRect(d+vec2(0.,ext.y+.11),vec2(ext.x+.11,.045),aa);
            float clear=pane*(1.-bar*detail);
            paint*=1.-.24*nzRect(d+vec2(0.,.08),ext+frameW*1.5,aa)*detail;
            paint=mix(paint,frame,max(trimMask,sill));
            glass=mix(vec3(.035,.062,.073),vec3(.16,.235,.28),local.y*.3)*(.65+.6*room);
            paint=mix(paint,glass,mix(avg,clear,detail));
            windowLight=mix(.06,clear,detail)*smoothstep(.50,.53,room);
          }
          float shade=(.65+.35*smoothstep(0.,.18,top))*(.78+.22*smoothstep(0.,.23,p.y));
          diffuseColor.rgb=paint*shade;
          totalEmissiveRadiance+=night*windowLight*vec3(1.1,.61,.255);
        }
      }
    `);
  };
  return mat;
}
