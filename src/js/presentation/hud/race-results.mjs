import {t,tOr} from '../../infrastructure/i18n/index.mjs';
// All display strings are text, including participant names received over the network.
export function raceDisplay(element, format) {
  const text=(id,value)=>{const el=element(id);if(el)el.textContent=value};
  const delta=d=>d==null?'':(d<=0?'  −':'  +')+Math.abs(d).toFixed(2)+'s';
  function row(parent,label,value,d){
    const doc=parent.ownerDocument;
    if(!doc)return;
    const line=doc.createElement('div'),key=doc.createElement('dt'),result=doc.createElement('dd');
    key.textContent=label;
    result.textContent=value;
    if(d!=null){
      const tag=doc.createElement('span');
      tag.className=d<=0?'neg':'pos';
      tag.textContent=delta(d);
      result.append(tag);
    }
    line.append(key,result);
    parent.append(line);
  }
  function summary(session,car,title,best){
    const next=element('next-lesson-btn');
    if(next)next.hidden=true;
    const label=element('final-best')?.previousElementSibling;
    if(label)label.textContent=title;
    text('final-best',best==null?'--:--.---':format(best));
    text('final-speed',Math.round(car.topSpeed*3.6)+' km/h');
    text('final-penalty',session.resets+' / +'+session.penalty+'s');
    const list=element('split-rows');
    if(list)list.textContent='';
    return list;
  }
  return {
    format,delta,
    intro(stage,track,rivals){
      const km=(track.length/1000).toFixed(1),intro=stage.id?tOr('stage.'+stage.id+'.intro',stage.intro):stage.intro;
      if(!rivals)return t(track.loop?'race.introLoop':'race.introStage',{intro,km});
      return t(rivals.netRace?'race.introNet':'race.introRace',{intro,laps:rivals.raceLaps,count:rivals.netRace?rivals.list.length+1:rivals.list.length});
    },
    standings(rows,id){
      return rows.map((e,i)=>({
        pos:i+1,player:e.player===true,id:e.player?id:(e.r?.peer||0),fin:e.fin,name:e.name,tag:e.tag,
        txt:e.fin!=null?(i===0?format(e.fin):'+'+(e.fin-rows[0].fin).toFixed(1)+'s'):
          e.r?.disconnected?t('race.disconnected'):e.prog<=0?t('race.dns'):t('race.dnf')
      }));
    },
    message(value){
      text('message',value);
      element('message').classList.add('on');
    },
    split(value,d,record){
      text('split',value);
      const el=element('split');
      el.classList.toggle('record',!!record);
      el.classList.toggle('better',!record&&d!=null&&d<=0);
      el.classList.toggle('worse',!record&&d!=null&&d>0);
      el.classList.add('on');
    },
    reset(){
      text('count','');
      element('split').classList.remove('on','better','worse','record');
      element('message').classList.remove('on');
    },
    tick(session,dt){
      if(session.messageT>0&&(session.messageT-=dt)<=0)element('message').classList.remove('on');
      if(session.splitT>0&&(session.splitT-=dt)<=0)element('split').classList.remove('on');
    },
    countdown(seconds){
      text('count',seconds>.55?String(Math.max(1,Math.ceil(seconds)-1)):seconds>0?'GO!':'');
    },
    stage(session,car,stage,result,previous,best){
      const rows=summary(session,car,t('finish.best'),best);
      text('finish-label',t('race.stageDoneLabel',{tag:stage.tag}));
      text('finish-title',t('race.conquered',{scene:(stage.id?tOr('stage.'+stage.id+'.scene',stage.scene):stage.scene).split(' · ')[0]}));
      text('final-time',format(result.total));
      text('rating',result.rating);
      if(rows)session.splits.forEach((tt,i)=>row(rows,i===session.splits.length-1?t('race.finish'):t('race.checkpoint',{n:i+1}),
        format(tt),previous?.[i]==null?null:tt-previous[i]));
    },
    race(session,car,stage,table,me,pos){
      const list=summary(session,car,t('race.bestLap'),session.raceBestLap);
      text('finish-label',t('race.raceDoneLabel',{tag:stage.tag,laps:session.raceLaps}));
      text('finish-title',t('race.raceDoneTitle',{count:table.length,pos}));
      text('rating','P'+pos);
      text('final-time',me?.fin==null?'--:--.---':format(me.fin));
      if(list)for(const e of table)row(list,'P'+e.pos+' '+e.tag+' · '+e.name,e.txt);
    },
  };
}
