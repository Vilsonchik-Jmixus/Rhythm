'use strict';

// Recognise a few explicit Russian time expressions locally. Ambiguous text remains editable.
const wordNumbers={
 ноль:0,один:1,одна:1,одну:1,два:2,две:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,
 десять:10,одиннадцать:11,двенадцать:12,тринадцать:13,четырнадцать:14,пятнадцать:15,шестнадцать:16,
 семнадцать:17,восемнадцать:18,девятнадцать:19,двадцать:20,тридцать:30,сорок:40,пятьдесят:50,шестьдесят:60
};
function planNumerals(phrase){
 return phrase.toLowerCase().replace(/ё/g,'е')
  .replace(/(?:полчаса|пол часа)/g,'30 минут').replace(/четверть часа/g,'15 минут')
  .replace(/([а-я]+)/g,word=>wordNumbers[word]??word)
  .replace(/(^|[^\d])(20|30|40|50|60)\s+([1-9])(?!\d)/g,(_,lead,tens,units)=>lead+(+tens+ +units))
  .replace(/(^|\s)в\s+(\d{1,2})(?:\s+час[а-я]*)?\s+(утра|вечера|дня|ночи)/g,(_,lead,hr,period)=>{
   let h=+hr;
   if(h<12&&['вечера','дня'].includes(period))h+=12;
   if(h===12&&period==='ночи')h=0;
   return lead+'в '+String(h).padStart(2,'0')+':00'
  })
  .replace(/(^|[^\d])(\d{1,2})\s+час(?:а|ов)?(?![а-я])/g,(_,lead,num)=>lead+(+num*60)+' минут')
  .replace(/(^|\s)час(?=\s+на\s|[.,!]|$)/g,(_,space)=>space+'60 минут')
  .replace(/((?:утром|вечером|в обед|днем|после обеда)\s+(?:(?:еще|есть|свободно)\s+)?)(\d{1,3})(?=[.!?,;]|$)/g,'$1$2 минут')
  .replace(/((?:еще|и)\s+\d{1,3})(?=\s+(?:вечером|утром|днем|после обеда))/g,'$1 минут')
}
function timeWishes(phrase,defaultTime){
 const t=planNumerals(phrase),spans=[];
 const point='([01]?\\d|2[0-3]):([0-5]\\d)';
 const range=new RegExp('(?:^|[^\\d])(?:с\\s+)?'+point+'\\s*(?:до|по|[—–-])\\s*'+point,'g');
 const words=/после обеда|в обед|днем|утром|вечером|с утра/g;
 let match;
 const picks=[];
 while((match=range.exec(t))){
  const a=+match[1]*60+ +match[2],b=+match[3]*60+ +match[4];
  if(a>=b)continue;
  picks.push({time:hhmm(a),minutes:Math.min(b-a,240),fixed:true,index:match.index,until:b,offset:range.lastIndex});
  spans.push([match.index,match.index+match[0].length])
 }
 const times=[];
 const re=new RegExp('(?:^|[^\\d])'+point+'(?!\\d)','g');
 while((match=re.exec(t))){
  if(!spans.some(([a,b])=>match.index>=a&&match.index<b))times.push({index:match.index,time:hhmm(+match[1]*60+ +match[2]),explicit:true})
 }
 while((match=words.exec(t)))times.push({index:match.index,time:match[0]==='вечером'?'19:00':/утр/.test(match[0])?'09:00':'13:15'});
 times.sort((a,b)=>a.index-b.index);
 const duration=/(?:^|[^\d])(\d{1,3})\s*мин(?:ут[а-я]*)?(?![а-я])/g;
 let previous=-1;
 while((match=duration.exec(t))){
  const minutes=+match[1];if(!minutes)continue;
  // A budget and the surrounding interval describe one slot, not two.
  const inside=picks.find(entry=>{
   if(!entry.until||entry.durationSet)return false;
   const earlier=entry.index<match.index;
   const gap=earlier?t.slice(entry.offset,match.index):t.slice(duration.lastIndex,entry.index);
   return gap.length<=36&&!/[,;.!?:]|(?:еще|потом|вечером|утром|днем|в обед|далее)/.test(gap)&&
    (earlier||entry.index>=duration.lastIndex-1)
  });
  if(inside){
   inside.minutes=Math.min(inside.minutes,minutes);inside.durationSet=true;
   previous=match.index;continue
  }
  const before=times.filter(a=>!a.taken&&a.index>previous&&a.index<=match.index);
  let nearest=before.filter(a=>a.explicit).pop()||before.pop();
  if(!nearest){
   const after=times.find(a=>!a.taken&&a.index>match.index&&a.index-match.index<42);
   if(after&&!/[.,!]/.test(t.slice(duration.lastIndex,after.index)))nearest=after
  }
  if(nearest)nearest.taken=true;
  const fixed=!!(nearest?.explicit&&nearest.index<match.index&&/(?:есть|свобод[а-я]*|ровно|только|всего|доступно)\s*$/.test(t.slice(nearest.index,match.index)));
  picks.push({time:nearest?.time||(!picks.length?defaultTime:'19:00'),minutes:Math.min(minutes,240),index:match.index,fixed});
  previous=match.index
 }
 picks.sort((a,b)=>a.index-b.index);
 return {items:picks.slice(0,2),time:picks[0]?.time||times.find(a=>a.explicit)?.time||times[0]?.time||defaultTime}
}
function readPlanText(phrase,w){
 const t=phrase.trim().toLowerCase().replace(/ё/g,'е'),set=new Set();
 const {clean,busy,suggested,invalid,estimated}=calendarLimits(t);
 const targetDay=/завтра(?![а-я])/.test(t)?shift(today(),1):/(^|\s)сегодня/.test(t)?today():w.day;
 const wish=positiveWishes(clean);
 const subject=lessonTopic(wish);
 if(subject||/учеб|учу |заняти|урок|дуолин|duoling/.test(wish))set.add('duo');
 if(/работ|проект|код|програм|дизайн|сайт|задач|форм[ауойы]+\s+вход|приложени|интерфейс/.test(wish))set.add('project');
 const restOfSentence=wish.replace(/(?:после|перед|до|в|за|к|во время)\s+(обед|завтрак|ужин|сн)[а-я]*/g,'');
 if(/питани|здоров|обед|меню|сон|погуля|прогул|завтрак|ужин|рацион/.test(restOfSentence))set.add('health');
 if(/привыч|дневник|вейп|кури|запис|замет/.test(wish))set.add('habit');
 const parsed=timeWishes(clean,w.firstTime||w.time);
 const busyEdits={...w.busyEdits};
 const old=dayHours(targetDay);
 const combined=mergeOccupied([...old.busy,...busy]);
 busyEdits[targetDay]={...old,busy:combined.slice(0,32)};
 const [first,second]=parsed.items;
 const rest=/нет времени|времени (?:совсем )?нет|никаких дел|без дел|сегодня выходной|хочу отдыхать|день отдыха|(?:^|\s)(?:0|ноль)\s*мин/.test(clean);
 const energy=/мало сил|устал|сил мало|нет сил|без сил/.test(t)?0:/много сил|полон сил/.test(t)?2:w.energy;
 const health=/погуля|прогул/.test(wish)?'walk':/сон|выспал/.test(wish)?'sleep':w.health;
 const work=/форм[ауойы]+\s+вход/.test(wish)?'Набросать форму входа':w.work;
 const priority=/сначала (?:работ|проект|код)|главное (?:работ|проект)|в приоритете (?:работ|проект)/.test(t)?'project':'';
 const result={areas:set.size?[...set]:w.areas,subject:subject||w.subject||'',energy,health,work,rest,priority,
  busyEdits,busyGuess:suggested,shortBooking:estimated,busyWarning:invalid||combined.length>32,timeChosen:true,
  bounds:parsed.items.filter(item=>item.until).map(({time,until})=>({time,until})),
  remind:/не напомин|без напомин|никаких уведомлен/.test(t)?false:/напомни/.test(t)?true:w.remind,
  onlyLesson:/только (?:про |об |о )?(?:урок|занят|учеб|дуолин|duoling)/.test(t),
  time:parsed.time,minutes:first?first.minutes+(second?.minutes||0):w.minutes,
  split:!!second,limited:!!first?.fixed,secondTime:second?.time,secondMins:second?.minutes||0,
  day:targetDay};
 if(result.rest)result.remind=false;
 return result
}
function reservedVisits(day){
 const yesterday=shift(day,-1);
 return p.visits.filter(v=>!v.done&&[day,yesterday].includes(v.when?.slice(0,10))).flatMap(v=>{
  const start=timeInt(v.when.slice(11))-(v.when.slice(0,10)===day?0:1440);
  const end=start+Math.max(1,Number(v.mins)||30);
  return end>0?[[Math.max(0,start),Math.min(1440,end)]]:[]
 })
}
function planBlocks(w){
 const blocks=w.split?[{at:timeInt(w.time),budget:w.minutes-w.secondMins},{at:timeInt(w.secondTime),budget:w.secondMins}]:
  [{at:timeInt(w.time),budget:w.minutes,flexible:!w.limited}];
 for(const b of blocks){
  const end=w.bounds?.find(s=>s.time===hhmm(b.at))?.until;
  b.limit=b.flexible?1440:Math.max(b.at+b.budget,end||0)
 }
 return blocks
}
function planBudget(w){return w.rest?0:Math.min(w.minutes,w.energy===0?10:480)}
function slotError(w){
 if(w.day<today())return 'Начался новый день. Проверь дату и время.';
 if(!wallExists(w.day,w.time)||w.split&&!wallExists(w.day,w.secondTime))return 'Этого времени нет на часах из-за перевода стрелок.';
 const blocks=planBlocks(w);
 if(!blocks.every(b=>Number.isFinite(b.at)&&b.budget>0))return 'Проверь время и длительность';
 if(blocks.length>1&&blocks[1].at<blocks[0].limit)return 'Второе окно должно начинаться после первого';
 if(blocks.some(b=>!b.flexible&&b.at+b.budget>1440))return 'Свободное время выходит за полночь';
 return ''
}
function findSlot(w,busy,minutes,kind,after,placed=[]){
 const now=w.day===today()?timeInt(secondsNow())+1:0;
 const preferred=kind==='project'?19*60:kind==='habit'?20*60:0;
 const blocks=planBlocks(w);
 for(const b of blocks){
  const limit=b.limit;
  if(!b.flexible&&minutes+sum(placed.filter(t=>timeInt(t.time)>=b.at&&timeInt(t.time)<limit),'mins')>b.budget)continue;
  let start=Math.max(b.at,b.flexible&&b.at<now?Math.ceil((now+9)/5)*5:now,after);
  if(b.flexible&&after&&preferred+minutes<=limit)start=Math.max(start,preferred);
  for(const [a,end,buffer=5] of busy){
   if(start<end&&start+minutes>a)start=end+buffer
  }
  if(start+minutes<=limit)return start
 }
 return -1
}
function startFor(day,preferred,mins,allowTomorrow=true){
 let chosen=day<today()?today():day;
 const time=soonest(chosen,preferred);
 if(allowTomorrow&&chosen===today()&&timeInt(time)+mins>1440)return {day:shift(today(),1),time:preferred};
 return {day:chosen,time}
}
