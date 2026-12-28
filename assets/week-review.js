'use strict';

// Week reviews do not create diary or chat entries and never start an API call.
function weekIntent(text){
 const plain=foodName(text).replace(/^риф[\s!,]+/,'').replace(/[?!.]+$/,'');
 return /^(?:(?:подведи |покажи |давай (?:подведем |посмотрим )?)?(?:мои )?(?:итоги|результаты|обзор|отчет|статистика|статистику|разбор)(?: моей)? недели|(?:покажи |подведи )?(?:итоги|результаты|статистику) за (?:эту )?неделю|(?:итоги|результаты|обзор|отчет|статистика|статистику|разбор) за (?:неделю|7 дней|семь дней)|как (?:у меня |моя )?прошла (?:у меня |моя |эта )?неделя|(?:как у меня дела|что (?:у меня )?получилось|что я (?:успел[а]?|сделал[а]?)) за (?:эту )?неделю|(?:покажи|разбери|оцени|проанализируй|обсудим|давай обсудим) (?:мою |эту )?неделю|моя неделя)$/.test(plain)
}
function localWeek(text){
 if(p.noLocal||!weekIntent(text))return false;
 draft='';transcript=false;$('draft').value='';route();
 if(date>today())showStats();else weekReview();
 return true
}
function weekModelButton(report){
 return activeAccount()&&weekText(report)?
  btn('weekCoach','Подготовить вопрос для ИИ','full outline')+
  note('Сначала покажу текст с цифрами и предметами. Названия привычек, заметки и тексты задач в него не войдут.'):''
}
function subjectDays(key){
 const report=weeklyStats(),subject=report.subjects.find(x=>x.id===key);
 if(!subject)return showStats();
 const list=report.dates.map((s,i)=>{
  const minutes=Number(getDay(s).study?.[key]||0);
  const completed=report.study[i].done.filter(t=>t.subject===key);
  if(!minutes&&!completed.length)return '';
  const details=[minutes?fmt(minutes)+' мин':'',completed.length?lessonLabel(completed.length):'',completed.some(t=>!t.logged)?'есть урок без минут':''];
  return selectionRow('journalDay:'+s,'book',prettyDate(s,{weekday:'long',day:'numeric',month:'long'}),details.filter(Boolean).join(' · '),'purple')
 });
 sheet(esc(subject.title),note('Нажми на дату, чтобы открыть записи за этот день.')+rows(list.join(''))+btn('week','К неделе','full ghost'))
}
function planDays(){
 const report=weeklyStats();
 const list=report.dates.map(s=>{
  const items=report.plan.filter(t=>t.day===s);
  if(!items.length)return '';
  return selectionRow('weekPlanDay:'+s,'calendar',prettyDate(s,{weekday:'long',day:'numeric',month:'long'}),
    'Готово · '+items.filter(t=>t.state==='done').length+' из '+items.length)
 });
 sheet('Дела за неделю',note('Дела из сохранённого плана. Открыть день можно по дате.')+rows(list.join(''))+btn('week','К неделе','full ghost'))
}
// A useful observation requires three different dates. A burst of activity
// on one day is not a pattern. Use planned start times, never chat timestamps.
function preferredPeriod(report){
 const bins=[['утро',6,12],['день',12,18],['вечер',18,24]].map(([label,start,end])=>({label,start,end,days:new Map()}));
 for(const day of report.study){
  for(const t of day.done){
   if(t.reportOnly||isArchivedGoal('studies',t.subject)||!Object.hasOwn(topicInfo,t.subject)||!validLessonClock(t.time))continue;
   const hour=+t.time.slice(0,2);
   const bucket=bins.find(x=>x.start<=hour&&hour<x.end);
   if(!bucket)continue;
   const earlier=bucket.days.get(day.s);
   if(!earlier||earlier.time>t.time)bucket.days.set(day.s,t)
  }
 }
 bins.sort((a,b)=>b.days.size-a.days.size);
 const best=bins[0],n=best.days.size;
 if(n<3||n===bins[1].days.size)return null;
 const matches=[...best.days.values()].sort((a,b)=>a.time.localeCompare(b.time));
 const time=matches[Math.floor((n-1)/2)].time;
 const named=matches.every(t=>t.subject===matches[0].subject)?topicInfo[matches[0].subject][0]:'';
 return {n,time,label:best.label,named}
}
function validLessonClock(t){
 return typeof t==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t)&&timeInt(t)+10<=1440
}
function lessonStart(){
 return validLessonClock(p.lessonTime)?p.lessonTime:p.routine.time
}
function preferredLessonTime(suggested,fromReview=false){
 const show=validLessonClock(suggested)?suggested:validLessonClock(lessonStart())?lessonStart():'13:15';
 sheet('Удобное время',tagText('Уроки Duolingo')+
   note('Подставлю это время, когда ты сам добавляешь новый урок или новое расписание. Предмет выберешь отдельно. Готовые планы, напоминания и общие часы дня останутся прежними.')+
   form('lessonPreference',fld('time','Начало урока',show,'time','required')+
    '<p class="muted" id="lessonTimeHint" role="status"></p>','Запомнить время')+
   (p.lessonTime?btn('clearLessonTime','Снова брать время из плана','full outline'):'')+
   btn(fromReview?'weekOnPhone':'weekPattern','Отмена','full ghost'));
 const f=$('lessonPreference');
 function hint(){
  const time=f.elements.time.value;
  $('lessonTimeHint').textContent=!validLessonClock(time)?'До полуночи должно остаться хотя бы 10 минут.':
   inQuiet(time)?'Это тихие часы. Риф не будет присылать сигнал в это время.':'Изменить можно в «Профиль → Обычная неделя».'
 }
 f.addEventListener('input',hint);hint()
}
function saveLessonTime(time){
 if(!validLessonClock(time))return toast('Выбери время, чтобы до полуночи осталось 10 минут.');
 p.lessonTime=time;done('Для новых уроков · '+time)
}
function tomorrowIdea(){
 const day=shift(today(),1);
 if(p.dayPlans[day]?.rest||plannedTasks(day).some(t=>t.kind==='duo'))return null;
 const t={day,kind:'duo',time:lessonStart(),subject:'',mins:10,remind:false,detail:'Один урок в Duolingo'};
 const blocks=nudgeBlocks(t);
 if(!validLessonClock(t.time))return null;
 for(let i=timeInt(t.time);i+t.mins<=1440;i+=5){
  const time=hhmm(i);
  if(wallExists(day,time)&&!timeProblem(t,wallStamp(day,time),blocks)){
   t.time=time;return t
  }
 }
 return null
}
function weekIdea(report){
 const common=preferredPeriod(report);
 if(date===today()&&common&&common.time!==lessonStart()){
  const time=common.time;
  const course=({Английский:' английского',Музыка:' музыки',Математика:' математики',Шахматы:' шахмат'})[common.named]||'';
  const period=({утро:'утренние',день:'дневные',вечер:'вечерние'})[common.label];
  const count=['','','','три','четыре','пять','шесть','семь'][common.n];
  return {text:'Ты отмечал '+period+' уроки'+course+' в '+count+' разных '+(common.n<5?'дня':'дней')+'. Предлагать '+time+' для новых уроков?',
   act:'tryLessonTime',button:'Выбрать время'}
 }
 if(date===today()&&(report.done.length||report.subjects.some(t=>Object.hasOwn(topicInfo,t.id)&&!isArchivedGoal('studies',t.id)))){
  const item=tomorrowIdea();
  if(item)return {text:'Завтра в '+item.time+' есть десять свободных минут. Оставим предмет на твой выбор?',act:'tryLessonTomorrow',button:'Посмотреть урок на завтра'}
 }
 const goal=report.habits.filter(x=>x.n&&!isArchivedGoal('habits',x.h.id)).sort((a,b)=>b.n-a.n)[0];
 if(goal){
  const {h}=goal;
  const lead=goal.n===1?'Ты отметил «'+h.name+'». ':'По цели «'+h.name+'» есть '+goal.n+' '+plural(goal.n,['ответ','ответа','ответов'])+'. ';
  const prompt=h.tag?(personalStepText(h.tag)?'Хочешь заглянуть в личную подсказку?':'Хочешь записать, что тебе помогает?'):
   goal.yes?'Что хотелось бы повторить?':'Как сделать следующий шаг проще?';
  return {text:lead+prompt,
   act:h.tag?'weekPersonal:'+h.tag:'reflect',button:h.tag?'Что мне помогает':'Записать мысль'}
 }
 if(report.active.length)return {text:'Какую одну вещь из этой недели тебе хотелось бы повторить?',act:'reflect',button:'Записать мысль'}
 return {text:'Здесь появятся итоги за семь дней. Можешь начать с одной личной записи.',act:'note',button:'Сделать запись'}
}
function weekFacts(report){
 const {done,metrics:m,finished,tasks,habits}=report;
 const facts=[];
 const without=done.filter(t=>!t.logged).length;
 if(done.length||m.study.sum){
  const subjects=report.subjects.filter(s=>!isArchivedGoal('studies',s.id)).map(x=>x.title);
  const all=[done.length?lessonLabel(done.length):'',m.study.sum?fmt(m.study.sum)+' мин':''].filter(Boolean);
  const detail=[subjects.slice(0,4).join(', '),without?without+' без замера':''].filter(Boolean).join(' · ');
  facts.push(['Учёба',all.join(' · '),detail,'book'])
 }
 if(tasks)facts.push(['План','Выполнено '+finished+' из '+tasks,'','calendar']);
 const marks=habits.filter(x=>x.n&&!isArchivedGoal('habits',x.h.id));
 if(marks.length)facts.push(['Привычки','Получилось · '+sum(marks,'yes')+' из '+sum(marks,'n'),'Только дни с ответом','goals']);
 if(m.sleep.count)facts.push(['Сон','В среднем '+fmt(m.sleep.avg)+' ч',recordedDays(m.sleep.count)+' с записями','moon']);
 if(m.move.count)facts.push(['Движение',fmt(m.move.sum)+' мин',recordedDays(m.move.count)+' с записями','sport']);
 if(m.walk.count)facts.push(['Шаги',fmt(m.walk.sum)+' за неделю',recordedDays(m.walk.count)+' с записями','sport']);
 if(m.water.count)facts.push(['Вода','В среднем '+fmt(m.water.avg)+' мл',recordedDays(m.water.count)+' с записями','water']);
 if(m.mood.count)facts.push(['Настроение',fmt(m.mood.avg)+' из 10 в среднем',recordedDays(m.mood.count)+' с записями','face']);
 const meals=report.dates.flatMap(s=>getDay(s).food||[]);
 if(meals.length)facts.push(['Питание',meals.length+' '+plural(meals.length,['блюдо','блюда','блюд']),
  !p.hideNutrition&&report.partial.some(Boolean)?'Не везде указаны калории':'По записям в дневнике','food']);
 return facts
}
function weekReview(){
 if(date>today())return showStats();
 const report=weeklyStats(),idea=weekIdea(report),facts=weekFacts(report),period=stamp(report.dates[0])+' — '+stamp(date);
 const summary=report.active.length?recordedDays(report.active.length)+' с записями':'Начнём с малого';
 const body=facts.map(([name,total,description,glyph])=>`<div class="week-fact">${dot(glyph,'purple')}<div class="flex"><small>${name}</small><b>${esc(total)}</b>${description?`<small>${esc(description)}</small>`:''}</div></div>`).join('');
 sheet('Моя неделя',`<section class="week-top"><div class="flex">${tagText('Риф · на телефоне')}<h3>${summary}</h3>${note(period)}</div>${reef(report.active.length?'joy':'listen','small-pet',true)}</section>`+
  `<section class="week-advice"><p>${esc(idea.text)}</p>${btn(idea.act,idea.button,'full action')}${readButton('week')}</section>`+
  (body?rows(body)+note('Пропуски не входят в средние. Уроки и минуты считаю отдельно.'):'')+
  btn('week','Графики и записи по дням','full outline')+weekModelButton(report));
 $('sheet').weekSpoken=[summary,idea.text,...facts.map(([name,total])=>name+'. '+total)].join('. ')
}
function weekReviewClick(act,id){
 switch(act){
 case 'weekOnPhone':weekReview();break;
 case 'weekTasks':planDays();break;
 case 'weekSubject':subjectDays(id);break;
 case 'weekPlanDay':if(validDate(id)){date=id;go('agenda')}break;
 case 'lessonPref':preferredLessonTime();break;
 case 'clearLessonTime':delete p.lessonTime;done('Для уроков снова беру время из плана');break;
 case 'tryLessonTime':{
  const c=date===today()&&preferredPeriod(weeklyStats());
  if(!c||c.time===lessonStart())weekReview();else preferredLessonTime(c.time,true);
  break
 }
 case 'tryLessonTomorrow':{
  const t=date===today()&&tomorrowIdea();
  if(t)taskEditor(t);else weekReview();
  break
 }
 case 'weekPersonal':
  if(Object.hasOwn(kinds,id)&&p.habits.some(h=>h.tag===id)){quitMode=id;editPersonalStep(id)}
  break;
 default:return false;
 }
 return true
}
