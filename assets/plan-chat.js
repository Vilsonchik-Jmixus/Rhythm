'use strict';

// Recognise a request for a plan, distinct from asking what is already in it.
// Only a draft lives in memory until the final review is accepted.
function answerToPlanPrompt(line){
 if(date!==today()||!p||!line||line.length>300)return null;
 const last=p.messages.at(-1);
 if(!last||last.answered||last.date!==today()||![8,9].includes(last.coach)||last.mine)return null;
 if(/[?«»"“”]|^(?:как |зачем|когда |почему|объясни|напомни|заметк|запиши|добавь|я не|не |перенеси|сколько)|(?:^|[\s,.])(?:прошел|прошла|закончил[а]?|занимался|изучал|учил|пил|съел[а]?|был|гулял|выпил|выкурил|вес|бжу|еда|меню|шаги|ккал|калории|вчера|завтра|уже сделал|отметь|болит|лекарство)(?![а-я])/.test(line))return null;
 const subject=lessonTopic(line);
 if(last.coach===9&&p.topic&&p.topic!=='study')return null;
 if(subject||/^(?:хочу |давай |только )?(?:код|проект|программи[а-я]+|поработать|погулять|урок)(?:\s|$)/.test(line))return last;
 if(last.coach===8&&/(?:^|[\s,.])(?:времени (?:совсем )?нет|нет времени|никаких дел|день отдыха|хочу отдыхать|без дел|сегодня выходной|мало сил|устал[а]?|сил мало|нет сил|без сил|много сил|полон сил|мин(?:ут[а-я]*)?|полчаса|четверть часа|час|свобод[а-я]*|занят[а-я]*|готов[а]?)(?![а-я])/.test(line))return last;
 return null
}
function dayRequest(text){
 if(!text||text.length>500)return null;
 const command=/^\/план(?:\s|$)/i.test(text);
 if(p.noLocal&&!command)return null;
 let line=foodName(text).replace(/^риф[\s,!]+/,'').replace(/^пожалуйста[\s,!]+/,'');
 if(command)line=line.replace(/^\/план\s*/,'');
 const direct=/^(?:(?:помоги |давай )?(?:спланир(?:уй|овать|уем)|распланир(?:уй|овать|уем)) (?:мне |мой |наш )?(?:сегодня|завтра|день|вечер)|(?:помоги |давай )?(?:собер(?:и|ем)|собрать|состав(?:ь|им|ить)|предложи|сделай|построй|подбери|придумай) (?:мне |мой |нам )?(?:план(?: на (?:день|сегодня|завтра|вечер))?|расписание)|(?:мне )?нужен план (?:на день|на сегодня|на завтра))(?=$|[\s,.!?:—-])/.test(line);
 const prompt=command?null:answerToPlanPrompt(line);
 if(!command){
  if(/план (?:трениров|похуд|диет|питани|учебы на|лечен)|(?:на (?:недел|месяц|год|выходн)|кажд(?:ый|ое|ую) |ежедневно|послезавтра|позавчера|вчера|в следующ|через \d+ д|бюджет|купить|продукт|приготов| [₽$]|рубл|калори|ккал|бжу|если бы|как мне|сколько|хотел бы|ты можешь)/.test(line))return null;
  if(/не хочу|не буду|не надо/.test(line)&&!/(?:только|лучше|зато|а хочу|но хочу) /.test(line))return null;
  if(!direct&&!prompt){
   if(/[?«»"“”]|^(?:расскажи|покажи|посоветуй|напомни|заметк|запиши|объясни|я не|не |как )|(?:^|[\s,.])(?:прошел|прошла|закончил|занимался|изучал|учил|пил|съел|был|гулял|выпил)/.test(line))return null;
   const directed=/(?:есть|выделю|осталось)\s+[^,.]{1,24}(?:минут|час[а-я]*)/.test(line)||/(?:^|[\s,.])(?:хочу|планирую|запланируй|давай займемся|хочется|давай сегодня|есть время|(?:свободен|свободна|могу) с )/.test(line);
   const motive=lessonTopic(line)||/урок|дуолинг|duolingo|погуля|прогул|поработа|проект|кодом|программи|форм[уы] вход|заполнить дневник/.test(line);
   const specific=/сегодня|завтра(?![а-я])|после обеда|вечером|утром|[0-9]:[0-9]|минут|мало сил|сил мало|устал|свободен|свободна/.test(line);
   if(!motive||!specific||!directed&&!/(?:есть|выделю|осталось) [^,.]{1,25}мин[а-я]* (?:на |для )/.test(line))return null
  }
 }
 if(!command&&/завтра(?![а-я])/.test(line)&&/сегодня/.test(line))return null;
 return {...planSleep(line),command,direct,replyTo:prompt?.id}
}
function planSleep(line){
 // "Спал шесть часов" describes sleep, never a six-hour work window.
 let sleep=null;
 const clean=line.replace(/(^|[\s,.])(?:сегодня )?(?:я )?(?:поспал[а]?|спал[а]?|проспал[а]?)\s+((?:\d{1,2}(?:[.,]\d{1,2})?|[а-я]+(?: [а-я]+)?)\s*(?:ч(?:ас(?:а|ов)?)?)(?![а-я])(?:\s+(?:и )?\d{1,2}\s*мин[а-я]*)?)/g,(_,lead,period)=>{
  const raw=period.replace(/[а-я]+/g,word=>wordNumbers[word]??word);
  const minutes=duration(raw);
  if(minutes>0&&minutes<=1440)sleep=Math.round(minutes/60*100)/100;
  return lead
 }).replace(/^[,.;! ]+/,'');
 return {clean,sleep}
}
function startDayRequest(text,request){
 const {clean,sleep}=request;
 const explicitTomorrow=/завтра(?![а-я])/.test(clean);
 const when=explicitTomorrow?shift(today(),1):/(^|\s)сегодня/.test(clean)?today():date>=today()?date:today();
 startWizard(when);
 const w=planner;
 w.fromChat=true;w.replyTo=request.replyTo;w.originalDay=date;w.sleep=sleep;w.source=text;
 if(!clean)return;
 Object.assign(w,readPlanText(clean,w));
 w.motto=text.slice(0,400);
 // The review is also the shortest path back to change the inferred choices.
 if(!w.rest){
  const invalid=slotError(w);
  if(invalid){w.step=1;render();toast(invalid);return}
  if(!w.replyTo&&!/(?:англ|шахмат|математ|музык|учеб|дуолинг|duolingo|урок|код|програм|работ|проект|дневник|привыч|форм[уы] вход|прогул|погуля|завтрак|здоров|сил мало|мало сил|устал|минут|\d:\d)/.test(clean)){
   w.step=0;render();return
  }
 }
 Object.assign(w,makePlanResult(w));
 render();window.scrollTo(0,0)
}
function dayRequestOptions(w){
 if(!w.sleep||w.day!==today())return '';
 if(sleepOf(getDay(w.day))!=null)return note('Сон уже есть в дневнике. Оставлю запись без изменений.');
 return checkRow('recordSleep','Записать сон · '+fmt(w.sleep)+' ч',!!w.recordSleep,'Отдельно в дневник за сегодня')
}
function acceptDayRequest(w){
 if(w.sleep&&w.day===today()&&document.querySelector('[name="recordSleep"]')?.checked&&sleepOf(getDay(w.day))==null){
  const d=day(w.day);supersedeChat(w.day,'sleep');d.sleep=w.sleep;d.sleepTime=secondsNow()
 }
 if(!w.fromChat)return;
 if(w.replyTo){
  const message=p.messages.find(m=>m.id===w.replyTo&&m.coach&&m.date===w.day);
  if(message)message.answered=w.rest?'rest':'plan'
 }
 if(draft.trim()===w.source){draft='';transcript=false}
}
function returnToChat(w){
 return w.fromChat?btn('later','Вернуться в чат','full ghost'):''
}
