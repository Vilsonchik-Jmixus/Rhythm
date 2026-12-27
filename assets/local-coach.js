'use strict';

// Explicit requests to store a note are handled here before any model or food parser.
const noteIntent=/^\/?(?:заметка|заметку|добавь (?:в )?заметку|запиши (?:в )?заметк[уи]|запиши в дневник)(?=[\s:,.!—-]|$)[\s:,.!—-]*/i;
const reminderIntent=/^\/?напомни(?: мне)?(?=\s|[:,.]|$)[\s:,.]*/i;
const mealWish=/(?:предложи|подбери|придумай|посоветуй|составь|что (?:мне |можно |лучше )?(?:есть|съесть|поесть|приготовить|сготовить|взять)|идеи? (?:для|на)).{0,55}(?:завтрак|обед|ужин|перекус|блюд|рацион|поесть|приготовить)|(?:что (?:мне |можно |бы )?(?:поесть|съесть|приготовить|сготовить)|чем (?:мне )?(?:позавтракать|пообедать|поужинать|перекусить)|что (?:у нас |есть )?на (?:завтрак|обед|ужин|перекус))/i;
function budgetMeal(s){
 const t=foodName(s);
 if(!/\d\s*(?:[₽]|руб(?:ль|ля|лей)?\.?(?![а-я])|р\.?(?![а-я]))/.test(t))return false;
 if(/потратил|заплати|купил|выпил|выкурил|покурил|энергетик|сигарет|такси|проезд|абонемент|акци[яию]|подписк|сравни цен/.test(t))return false;
 return /белк|белок|протеин|продукт|приготов|на еду|на питани|покуша|на сегодня|на день|на одного|глобус|побольше.*овощ|в магазине|бюджет|завтрак|обед|ужин|перекус|меню|корзин/.test(t)
}
function localBudgetMeal(text){
 return budgetMeal(text)&&(!Ritm.connected(p.id)||!/(?:собери|подбери|придумай|составь|предложи|сделай|спроси|нейросет|модел[ьи]|через ии)/i.test(text))
}
const menuIntent=s=>mealWish.test(s)||budgetMeal(s)||/меню|корзин|список покупок|купить на|приготовить.*(?:есть|из)|бюджет/i.test(s);
function reminderParts(text){
 let body=text.replace(reminderIntent,'').trim();
 const relative=/(?:^|\s)через\s+((?:\d{1,4}|[а-яё]+)(?:\s+[а-яё]+)?\s*(?:мин(?:ут[а-я]*)?|час(?:а|ов)?)|полчаса|четверть часа|час)(?![а-яё])/i;
 const wait=body.match(relative);
 if(wait){
  const mins=duration(planNumerals(wait[1]));
  if(mins>0&&mins<=1440*7){
   const when=new Date(Date.now()+mins*60000);
   return {title:body.replace(relative,' ').trim(),day:iso(when),time:when.toTimeString().slice(0,5)}
  }
 }
 const dayRe=/(?:^|\s)(сегодня|завтра|послезавтра)(?![а-яё])/i;
 const dayWord=body.match(dayRe)?.[1]?.toLowerCase();
 const day=shift(today(),dayWord==='завтра'?1:dayWord==='послезавтра'?2:0);
 const spoken=/(?:^|\s)в\s+([а-яё]+|\d{1,2})(?:\s+час[а-яё]*)?\s+(утра|вечера|дня|ночи)(?![а-яё])/i;
 const clock=/(?:^|\s)(?:в\s+)?([01]?\d|2[0-3]):([0-5]\d)(?!\d)/;
 const say=body.match(spoken),mark=body.match(clock)||say&&planNumerals(say[0]).match(clock);
 if(!mark)return {title:body.replace(dayRe,' ').trim(),day,time:''};
 const title=body.replace(say?spoken:clock,' ').replace(dayRe,' ').replace(/\s+/g,' ').replace(/^[\s,.:—-]+|[\s,.:—-]+$/g,'');
 return {title,day,time:mark[1].padStart(2,'0')+':'+mark[2]}
}
function noteFromChat(text){
 let body=text.replace(noteIntent,''),reminder='';
 const match=body.match(/(?:^|[\s,.!—-]+)напомни(?: мне)?\s+(.+)$/i);
 if(match){
  const when=reminderParts(match[1]);
  if(when.time&&!when.title){
   body=body.slice(0,match.index).trim();
   reminder=when.day+'T'+when.time
  }
 }
 noteEditor({day:date,text:body,reminder});
 $('noteEdit').fromDraft=true;
 if(!body)$('noteEdit').elements.text.focus()
}
function reminderFromChat(text){
 const topic=lessonTopic(text),when=reminderParts(text);
 const slot=when.time?{time:when.time,day:when.day}:startFor(when.day,p.routine.time,10);
 const mins=duration(when.title)||10;
 const task=topic?{kind:'duo',subject:topic,title:topicInfo[topic][0],detail:'Один урок в Duolingo'}:
  {kind:'other',title:when.title};
 taskEditor({...task,...slot,mins,remind:true,chatText:text});
 if(!when.time)toast('Предложил время. Проверь его перед сохранением.')
}
function summaryIntent(text){
 const s=text.toLowerCase().replace(/ё/g,'е').replace(/[?!.,]+$/,'').replace(/\s+/g,' ').trim();
 const day=/(?:^|\s)вчера(?![а-я])/.test(s)?shift(today(),-1):/(?:^|\s)завтра(?![а-я])/.test(s)?shift(today(),1):/(?:^|\s)сегодня(?![а-я])/.test(s)?today():date;
 const q=s.replace(/(?:^|\s)(?:(?:за|на)\s+)?(?:вчера|сегодня|завтра|день)(?![а-я])/g,' ').replace(/\s+/g,' ').trim();
 if(/^(?:что (?:у меня|в плане|у нас|по плану|дальше|делать|мне делать)(?: в плане| по плану)?|(?:мой |покажи (?:мой )?)?план(?: дня)?|дела на день|какие (?:у меня )?дела)$/.test(q))return {type:'tasks',day};
 if(/^(?:сколько (?:я |у меня |мне )?(?:ещ[её] |уже )?(?:калорий|ккал|белка|жиров|углеводов|бжу|съел[а]?|набрал[а]?)(?: (?:я |мне )?(?:осталось|калорий|ккал|белка|записано|съел[а]?|набрал[а]?))?|что я (?:ел[а]?|съел[а]?)|(?:мой|мои|покажи) (?:бжу|калории)|итоги питания)$/.test(q))return {type:'food',day};
 if(/^(?:сколько (?:я )?(?:занимался|занималась|учился|училась)|что (?:по учебе|с учебой)|что я (?:изучал[а]?|учил[а]?|прош[её]л|прошла)|какие уроки (?:я )?прош[её]л|итоги учебы)$/.test(q))return {type:'study',day};
 if(/^(?:сколько (?:воды (?:я )?(?:выпил[а]?)?|(?:я )?выпил[а]? воды))$/.test(q))return {type:'water',day};
 return null
}
function dailyAnswer({day:s,type}){
 const header=prettyDate(s,{day:'numeric',month:'long'})+'\n';
 const d=getDay(s);
 if(type==='tasks'){
  const all=calendarTasks(s),left=all.filter(t=>t.state==='todo'),done=all.filter(t=>t.state==='done');
  const tasks=[
   ...left.map(t=>t.time+'　'+taskTitle(t)+' · '+t.mins+' мин'),
   ...p.visits.filter(v=>!v.done&&v.when?.slice(0,10)===s).map(v=>v.when.slice(11,16)+'　Визит'),
   ...p.notes.filter(n=>n.reminder?.slice(0,10)===s).map(n=>n.reminder.slice(11,16)+'　Напоминание о заметке')
  ].sort();
  if(!all.length&&!tasks.length)return header+(p.dayPlans[s]?.rest?'День без новых дел.':'Пока нет дел. Можно выбрать одно на пять минут.');
  const result=all.length?'Готово '+done.length+' из '+all.length+'.':'';
  return header+result+(tasks.length?(result?'\n':'')+tasks.slice(0,5).join('\n')+(tasks.length>5?'\nОстальные дела — в плане.':''):' Больше ничего в плане нет.')
 }
 if(type==='water')return header+(d.water==null?'По воде записей пока нет.':'Записано воды · '+fmt(d.water)+' мл.')
 if(type==='study'){
  const totals=Object.entries(studyTitles()).filter(([k])=>d.study?.[k]>0).map(([k,name])=>name+' · '+fmt(d.study[k])+' мин');
  const lessons=calendarTasks(s).filter(t=>t.kind==='duo'&&t.state==='done');
  const unmeasured=[...new Set(lessons.filter(t=>!d.study?.[t.subject]).map(taskTitle))];
  for(const name of unmeasured)totals.push(name+' · без минут');
  if(!totals.length)return header+'Минуты занятий пока не записаны.';
  if(lessons.length)totals.push('Уроков Duolingo подтверждено · '+lessons.length);
  return header+totals.join('\n')
 }
 const list=d.food||[];
 if(!list.length)return header+'Блюд в дневнике пока нет. Меню и покупки сюда не входят.';
 if(p.hideNutrition)return header+list.map(f=>f.title).slice(0,8).join(', ')+'.\nЧисла скрыты в разделе «Питание».';
 const lines=[],withValues=nutrients.map(key=>list.filter(f=>Number.isFinite(f[key])).length);
 const same=withValues.every(n=>n===withValues[0]);
 if(same&&withValues[0]&&withValues[0]<list.length)lines.push('Есть данные по '+withValues[0]+' из '+list.length+' блюд.');
 for(const [i,key] of nutrients.entries()){
  const known=withValues[i];
  if(!known)continue;
  const n=roundFood(sum(list,key)),goal=i?p.macros?.[i-1]:p.target,unit=i?' г':' ккал';
  const rest=goal>0&&known===list.length&&goal>n?' · до цели '+fmt(roundFood(goal-n))+unit:'';
  lines.push((i?macroNames[i-1]:'Энергия')+' · '+fmt(n)+unit+(!same&&known<list.length?' по '+known+' из '+list.length:rest))
 }
 return header+(lines.length?lines.join('\n'):'У блюд пока нет калорий и БЖУ.')+(lines.length&&lines.length<4?'\nПоказаны только заполненные поля.':'')
}
function answerHere(text,what){
 p.messages.push({date,mine:true,local:true,private:true,text},{date,id:uid(),text:dailyAnswer(what),local:true,private:true,summary:what.type,summaryDay:what.day});
 draft='';transcript=false;done();jump()
}
const summaryActions={tasks:['agenda','Открыть план'],study:['study','К занятиям'],food:['diary','Питание за день'],water:['water','Открыть воду']};
function openSummary(id){
 const m=p.messages.find(x=>x.id===id);
 if(!m||!Object.hasOwn(summaryActions,m.summary)||!validDate(m.summaryDay))return;
 date=m.summaryDay;
 const [target]=summaryActions[m.summary];
 if(target==='water'){go('journal');waterPanel()}
 else go(target)
}
