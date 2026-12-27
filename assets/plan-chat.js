'use strict';

// Recognise a request for a plan, distinct from asking what is already in it.
// Only a draft lives in memory until the final review is accepted.
function dayRequest(text){
 if(!text||text.length>500)return null;
 const command=/^\/план(?:\s|$)/i.test(text);
 if(p.noLocal&&!command)return null;
 let line=foodName(text).replace(/^риф[\s,!]+/,'').replace(/^пожалуйста[\s,!]+/,'');
 if(command)line=line.replace(/^\/план\s*/,'');
 const direct=/^(?:(?:помоги |давай )?(?:спланир(?:уй|овать|уем)|распланир(?:уй|овать|уем)) (?:мне |мой |наш )?(?:сегодня|завтра|день|вечер)|(?:помоги |давай )?(?:собер(?:и|ем)|собрать|состав(?:ь|им|ить)|предложи|сделай|построй|подбери|придумай) (?:мне |мой |нам )?(?:план(?: на (?:день|сегодня|завтра|вечер))?|расписание)|(?:мне )?нужен план (?:на день|на сегодня|на завтра))(?=$|[\s,.!?:—-])/.test(line);
 if(!command){
  if(/план (?:трениров|похуд|диет|питани|учебы на|лечен)|(?:на (?:недел|месяц|год|выходн)|кажд(?:ый|ое|ую) |ежедневно|послезавтра|позавчера|вчера|в следующ|через \d+ д|бюджет|купить|продукт|приготов| [₽$]|рубл|калори|ккал|бжу|не хочу|не буду|если бы|как мне|сколько|не надо|хотел бы|ты можешь)/.test(line))return null;
  if(!direct){
   if(/[?«»"“”]|^(?:расскажи|покажи|посоветуй|напомни|заметк|запиши|объясни|я не|не |как )|(?:^|[\s,.])(?:прошел|прошла|закончил|занимался|изучал|учил|пил|съел|был|гулял|выпил)/.test(line))return null;
   const directed=/(?:^|[\s,.])(?:хочу|планирую|запланируй|давай займемся|хочется|давай сегодня|есть время|(?:свободен|свободна|могу) с )/.test(line);
   const motive=lessonTopic(line)||/урок|дуолинг|duolingo|погуля|прогул|поработа|проект|кодом|программи|форм[уы] вход|заполнить дневник/.test(line);
   const specific=/сегодня|завтра(?![а-я])|после обеда|вечером|утром|[0-9]:[0-9]|минут|мало сил|сил мало|устал|свободен|свободна/.test(line);
   if(!motive||!specific||!directed&&!/(?:есть|выделю|осталось) [^,.]{1,25}мин[а-я]* (?:на |для )/.test(line))return null
  }
 }
 if(!command&&/завтра(?![а-я])/.test(line)&&/сегодня/.test(line))return null;
 // "Спал шесть часов" describes sleep, never a six-hour work window.
 let sleep=null;
 const clean=line.replace(/(^|[\s,.])(?:сегодня )?(?:я )?(?:поспал[а]?|спал[а]?|проспал[а]?)\s+((?:\d{1,2}(?:[.,]\d{1,2})?|[а-я]+(?: [а-я]+)?)\s*(?:ч(?:ас(?:а|ов)?)?)(?![а-я])(?:\s+(?:и )?\d{1,2}\s*мин[а-я]*)?)/g,(_,lead,period)=>{
  const raw=period.replace(/[а-я]+/g,word=>wordNumbers[word]??word);
  const minutes=duration(raw);
  if(minutes>0&&minutes<=1440)sleep=Math.round(minutes/60*100)/100;
  return lead
 }).replace(/^[,.;! ]+/,'');
 return {clean,sleep,command,direct}
}
function startDayRequest(text,request){
 const {clean,sleep}=request;
 const explicitTomorrow=/завтра(?![а-я])/.test(clean);
 const when=explicitTomorrow?shift(today(),1):/(^|\s)сегодня/.test(clean)?today():date>=today()?date:today();
 startWizard(when);
 const w=planner;
 w.fromChat=true;w.originalDay=date;w.sleep=sleep;w.source=text;
 if(!clean)return;
 Object.assign(w,readPlanText(clean,w));
 w.motto=text.slice(0,400);
 // The review is also the shortest path back to change the inferred choices.
 if(!w.rest){
  const invalid=slotError(w);
  if(invalid){w.step=1;render();toast(invalid);return}
  if(!/(?:англ|шахмат|математ|музык|учеб|дуолинг|duolingo|урок|код|програм|работ|проект|дневник|привыч|форм[уы] вход|прогул|погуля|завтрак|здоров|сил мало|мало сил|устал|минут|\d:\d)/.test(clean)){
   w.step=0;render();return
  }
 }
 const result=makeDraft(w);
 w.step=2;w.items=result.tasks;w.waiting=result.waiting;
 render();window.scrollTo(0,0)
}
function dayRequestOptions(w){
 if(!w.fromChat||!w.sleep||w.day!==today())return '';
 if(sleepOf(getDay(w.day))!=null)return note('Сон уже есть в дневнике. Оставлю запись без изменений.');
 return checkRow('recordSleep','Записать сон · '+fmt(w.sleep)+' ч',!!w.recordSleep,'Отдельно в дневник за сегодня')
}
function acceptDayRequest(w){
 if(!w.fromChat)return;
 if(w.sleep&&w.day===today()&&document.querySelector('[name="recordSleep"]')?.checked&&sleepOf(getDay(w.day))==null){
  const d=day(w.day);supersedeChat(w.day,'sleep');d.sleep=w.sleep;d.sleepTime=secondsNow()
 }
 if(draft.trim()===w.source){draft='';transcript=false}
}
function returnToChat(w){
 return w.fromChat?btn('later','Вернуться в чат','full ghost'):''
}
