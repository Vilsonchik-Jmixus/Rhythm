'use strict';

// Extract spoken calendar constraints before treating a clock as available time.
// The result carries only local minute ranges and a cleaned sentence for the planner.
const genitiveHours={часа:1,одного:1,двух:2,трех:3,четырех:4,пяти:5,шести:6,семи:7,восьми:8,девяти:9,десяти:10,одиннадцати:11,двенадцати:12,тринадцати:13,четырнадцати:14,пятнадцати:15,шестнадцати:16,семнадцати:17,восемнадцати:18,девятнадцати:19,двадцати:20};
function clockPhrase(value,part){
 const [hour,min='0']=value.split(':');
 let h=Number(genitiveHours[hour]??wordNumbers[hour]??hour);
 if(!(h>=0&&h<24&&+min>=0&&+min<60))return '';
 if(h<12&&/дня|вечера/.test(part))h+=12;
 if(h===12&&part==='ночи')h=0;
 return hhmm(60*h+ +min)
}
function spokenIntervals(input){
 const word='(\\d{1,2}(?::[0-5]\\d)?|[а-я]+)(?:\\s+час(?:а|ов)?)?(?:\\s+(утра|вечера|дня|ночи))?';
 const range=new RegExp('(^|[^а-я\\d:])(?:со?\\s+)?'+word+'\\s*(?:до|по|[—–-])\\s*'+word+'(?![а-я\\d:])','g');
 return input.toLowerCase().replace(/ё/g,'е').replace(range,(raw,lead,h1,a,h2,b)=>{
  const left=clockPhrase(h1,a),right=clockPhrase(h2,b);
  if(!left||!right||!/(^|[\s,])со? |[:—–-]/.test(raw))return raw;
  return lead+left+'–'+right
 })
}
const occupiedCue=/(?:^|[^а-я])(?:занят(?:а|о|ы)?|забронирован[а-я]*|на работе|работаю|работа|рабоч(?:ий день|ая смена)|смена|встреч[аеиу]|на встрече|пары|на парах|дорога|в дороге|созвон[а-я]*|недоступ[а-я]*|несвобод[а-я]*|нет времени|не могу|не получится|не планируй|не ставь|не беспоко[а-я]*)(?![а-я])/;
const freeCue=/(?:^|[^а-я])(?:свобод[а-я]*|не занят[а-я]*|есть время|есть окно|могу|удобно|можно|получится)(?![а-я])/;
function calendarCue(near){
 const cleaned=near.replace(/не\s+занят[а-я]*/g,'свободен').replace(/не\s+(могу|получится)/g,'занят');
 return occupiedCue.test(cleaned)?'busy':freeCue.test(cleaned)?'free':''
}
function calendarLimits(phrase){
 const busy=[];
 let suggested=false,invalid=false,estimated=false;
 const collect=(start,end)=>{
  if(start>=end){invalid=true;return}
  busy.push([start,end])
 };
 const raw=spokenIntervals(phrase).replace(/(^|[\s,])не занят(?:а|о|ы)?(?![а-я])/g,'$1свободен').replace(/(^|[\s,])((?:в|после|к)\s+)([01]?\d|2[0-3])(?![\d:]|\s*(?:мин|час|утра|вечера|дня|ночи|руб|[₽%]))/g,
  (_,lead,pre,hour)=>lead+pre+hhmm(+hour*60));
 let priorEnd=-1,priorCue='';
 const normalized=raw.replace(/([01]?\d|2[0-3]):([0-5]\d)\s*(?:до|по|[—–-])\s*([01]?\d|2[0-3]):([0-5]\d)/g,(entry,h1,m1,h2,m2,i)=>{
  const left=raw.slice(0,i).split(/[,;.!?\n]|\s(?:зато|а|но)\s/).pop().slice(-48);
  const right=raw.slice(i+entry.length).split(/[,;.!?\n]|\s(?:зато|и|а|но)\s/)[0].slice(0,35);
  const next=calendarCue(right),before=calendarCue(left);
  const coupled=priorEnd>=0&&/^[ ,]*(?:и\s+)?$/.test(raw.slice(priorEnd,i));
  const cue=next||before||(coupled?priorCue:'');
  priorCue=cue;priorEnd=i+entry.length;
  const start=+h1*60+ +m1,end=+h2*60+ +m2;
  if(cue==='busy'){collect(start,end);return ' '}
  if(end<=start)invalid=true;
  return entry
 });
 const halfDay=normalized.replace(/(?:занят[а-я]*|работаю|на работе|недоступ[а-я]*)\s+до обеда|до обеда\s+(?:я\s+)?(?:занят[а-я]*|работаю|на работе|недоступ[а-я]*)/g,()=>{
  collect(0,13*60+15);suggested=true;return ' '
 });
 const cue='(?:занят(?:а|о|ы)?|работаю|на работе|смена|в дороге|на встрече|недоступ(?:ен|на)|не могу|нет времени|времени нет)';
 const edge='(до|с)\\s+(\\d{1,2}(?::[0-5]\\d)?|[а-я]+)(?:\\s+час(?:а|ов)?)?(?:\\s+(утра|дня|вечера|ночи))?(?![а-я\\d:])';
 const lock=(raw,lead,side,val,period)=>{
  const clock=clockPhrase(val,period);
  if(!clock)return raw;
  const at=timeInt(clock);
  if(side==='до')collect(0,at);else collect(at,1440);
  return lead
 };
 const point='(?:в\\s+)?([01]?\\d|2[0-3]):([0-5]\\d)';
 const meeting='(?:созвон|встреча|на встрече|на созвоне|занят(?:а|о|ы)?)';
 const length='(?:\\s+(?:на\\s+)?(\\d{1,3})\\s*мин(?:ут[а-я]*)?)?';
 const blockMeeting=(_,lead,h,m,mins)=>{
  const at=+h*60+ +m;
  if(!mins)estimated=true;
  collect(at,Math.min(1440,at+ +(mins||30)));
  return lead
 };
 const clean=halfDay
  .replace(new RegExp('(^|[\\s,])'+cue+'\\s+'+edge,'g'),lock)
  .replace(new RegExp('(^|[\\s,])'+edge+'\\s+(?:я\\s+)?'+cue+'(?![а-я])','g'),lock)
  .replace(/(?:занят(?:а|о)? весь день|весь день (?:занят(?:а|о)?|на работе|работаю))/g,()=>{collect(0,1440);return ' '})
  .replace(new RegExp('(^|[\\s,])'+meeting+'\\s+'+point+'(?![\\d:])'+length,'g'),blockMeeting)
  .replace(new RegExp('(^|[\\s,])'+point+'\\s+(?:я\\s+)?'+meeting+'(?![а-я])'+length,'g'),blockMeeting);
 return {busy,clean,suggested,invalid,estimated}
}
function positiveWishes(text){
 return text
  .replace(/(?:после|перед|до|с|во время)\s+(?:работ(?:[ыа]|ой)|смен(?:ы|ой)|встреч[иеу])|на (?:работе|смене|встрече)(?![а-я])/g,' ')
  .replace(/(?:^|[\s,])(?:работаю|рабочий день|работа)(?=\s*(?:[,.!;]|$))/g,' ')
  .replace(/(?:^|[\s,])(?:без|кроме|не надо|не нужно|не хочу|не буду|не напоминай|не ставь|не планируй|не добавляй|не включай|пропущу)\s+[^,.!;?\n]*?(?=[,.!;?\n]|\s+(?:а|но|зато|только|хочу|давай|лучше|потом|затем|нужен)\s+|$)/g,' ')
  .replace(/(?:^|\s)([а-я]+)\s+(?:сегодня\s+)?(?:не надо|не хочу|не нужно|пропущу)(?![а-я])/g,' ')
}

function mergeOccupied(intervals){
 const merged=[];
 for(const [a,b] of intervals.slice().sort((x,y)=>x[0]-y[0])){
  const last=merged.at(-1);
  if(last&&last[1]>=a)last[1]=Math.max(last[1],b);
  else merged.push([a,b])
 }
 return merged
}
function weekHours(s){
 const weekday=String(new Date(s+'T12:00').getDay()||7);
 return (p.weekHours||[]).filter(rule=>rule.days.includes(weekday)).map(rule=>rule.span)
}
function dayHours(s,w){
 const data=w?.busyEdits?.[s]||p.dayPlans[s]||{};
 return {busy:data.busy||[],weekOff:!!data.weekOff}
}
function reservedHours(s,w){
 const data=dayHours(s,w);
 return mergeOccupied([...data.busy,...(data.weekOff?[]:weekHours(s))])
}
function validSpan(span){
 return Array.isArray(span)&&span.length===2&&span.every(Number.isInteger)&&span[0]>=0&&span[0]<span[1]&&span[1]<=1440
}
function validActivityHours(u){
 return (!u.weekHours||Array.isArray(u.weekHours)&&u.weekHours.length<=16&&u.weekHours.every(rule=>
  rule&&typeof rule.days==='string'&&/^[1-7]{1,7}$/.test(rule.days)&&validSpan(rule.span)))&&
  Object.values(u.dayPlans).every(config=>config&&typeof config==='object'&&
   (config.busy==null||Array.isArray(config.busy)&&config.busy.length<=32&&config.busy.every(validSpan))&&
   (config.weekOff==null||typeof config.weekOff==='boolean'))
}
function busyDayText(ranges){
 return ranges.map(([a,b])=>!a&&b===1440?'весь день':b===1440?'с '+hhmm(a):!a?'до '+hhmm(b):hhmm(a)+'–'+hhmm(b)).join(', ')
}
function preserveHours(s,w){
 const {busy,weekOff}=dayHours(s,w);
 return {...(busy.length?{busy}:{}),...(weekOff?{weekOff:true}:{})}
}
