'use strict';

const areas={duo:['book','Учёба'],project:['code','Работа и проекты'],health:['food','Питание и здоровье'],habit:['edit','Привычки и дневник']};
const effortNames=['Сил мало','Как обычно','Много сил'];
const taskTitle=t=>t.kind==='duo'?(topicInfo[t.subject]?.[0]||'Выбрать предмет'):t.title;
const taskGlyph=t=>t.kind==='duo'?(topicInfo[t.subject]?.[1]||'headphones'):(areas[t.kind]?.[0]||'calendar');
const calendarTasks=s=>p.tasks.filter(t=>t.day===s).sort((a,b)=>a.time.localeCompare(b.time));
const findTask=id=>p.tasks.find(t=>t.id===id);
const nextTask=s=>calendarTasks(s).filter(t=>t.state==='todo').sort((a,b)=>+!!b.pin-+!!a.pin)[0];
const timeInt=t=>+t.slice(0,2)*60 + +t.slice(3,5);
const hhmm=m=>[Math.floor((m+1440)%1440/60),(m+1440)%60].map(x=>('0'+x).slice(-2)).join(':');
const wallStamp=(s,t)=>+new Date(s+'T'+t);
const wallExists=(s,t)=>{
 const value=new Date(s+'T'+t);
 return Number.isFinite(+value)&&iso(value)===s&&value.toTimeString().slice(0,5)===t
};
const isPast=(s,t)=>!(wallStamp(s,t)>Date.now());
const notifyOK=(s,t)=>!isPast(s,t)&&!inQuiet(t);
const taskStamp=t=>t.snoozeAt||wallStamp(t.day,t.time);
const taskAlert=t=>t.remind&&t.state==='todo'&&taskStamp(t)>Date.now()&&!inQuiet(t.time);
const choose=(value,label,current)=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`;
function soonest(s,time,margin=10){
 if(s!==today()||!isPast(s,time))return time;
 const next=Math.ceil((timeInt(secondsNow())+margin)/5)*5;
 return next<1440?hhmm(next):'23:59'
}
function startWizard(s=today()){
 const r=p.routine;
 const initial=!p.ready3;
 const when=r.split?{time:r.time,day:s<today()?today():s}:startFor(s,r.time,Math.min(10,r.minutes));
 planner={step:0,initial,areas:initial?[]:[...r.areas],energy:1,minutes:r.minutes,...when,
  subject:'',remind:r.remind,work:r.work||'',name:p.name==='Мой профиль'?'':p.name,
  firstTime:r.time,motto:'',items:[],preserve:false,split:!!r.split,secondMins:r.split?r.secondMins:0,secondTime:r.secondTime||'19:00',
  priority:initial?'':r.priority||r.areas[0],limited:!!r.limited,rest:false,busyEdits:{},bounds:r.bounds||[]};
 if(!initial&&getDay(planner.day).mood){
  const level=getDay(planner.day).mood.energy;
  if(level>0)planner.energy=level<=3?0:level>=7?2:1;
 }
 hide();render();scrollTo(0,0)
}
function choiceBox(k,g,name,chosen){
 return `<button type="button" class="pick ${chosen?'picked':''}" aria-pressed="${chosen}" data-act="area:${k}">${ic(g)}<span>${name}</span><i>${chosen?ic('ok'):''}</i></button>`
}
function topicsGrid(selected,act='subject'){
 return `<div class="topics-grid">${Object.entries(topicInfo).map(([k,[name,g]])=>
  `<button type="button" class="pick ${k===selected?'picked':''}" aria-pressed="${k===selected}" data-act="${act}:${k}">${ic(g)}<span>${name}</span>${k===selected?'<i>'+ic('ok')+'</i>':''}</button>`).join('')}</div>`
}
function wizardTop(){
 const w=planner;
 const title=w.step===0?(w.initial?'Знакомство':'Соберём день'):w.step===1?(w.areas.length===1&&w.areas.includes('duo')?'Duolingo':'Мой ритм'):'План на '+(w.day===today()?'сегодня':stamp(w.day));
 return `<header class="wizard-head">${w.step?icon('wizardBack','prev','На шаг назад'):ic('wave')}<strong>${title}</strong><small>${w.step+1} из 3</small>${w.initial&&w.step===0?btn('later','Позже','text-button wizard-skip'):''}</header>
 <div class="step-dots" aria-hidden="true">${[0,1,2].map(n=>'<i class="'+(n<=w.step?'done':'')+'"></i>').join('')}</div>`
}
function setupChat(){
 if(!planner)return startWizard();
 const w=planner;
 let content='';
 if(w.step===0){
  content=`<div class="hello ${w.initial?'first-hello':''}">${reef('welcome','big-pet',true)}
   <div><h1>${w.initial?'Привет, я Риф!':w.day===today()?'Что сегодня важно?':'План на '+stamp(w.day)}</h1>
   <p>${w.initial?'Выбери одно или несколько направлений':'Можно выбрать несколько направлений'}</p></div></div>
   ${w.day!==today()?btn('wizardDay:today','План на '+stamp(w.day)+' · Вернуться к сегодня','full text-button'):''}
   <div class="priorities">${Object.entries(areas).map(([k,[g,t]])=>choiceBox(k,g,t,w.areas.includes(k))).join('')}</div>
   ${w.initial?`<input class="first-name" aria-label="Как тебя называть? Имя необязательно" name="reefName" value="${esc(w.name)}" maxlength="32" autocomplete="off" placeholder="Имя · по желанию">`:''}
   ${w.motto?note(esc(w.motto)):''}
   <div class="wizard-end first-actions">${btn('wizardNext',w.rest?'Оставить день свободным':'Продолжить','full action')}${btn('ownWords','Скажу своими словами','full text-button')}${w.initial?'':btn('later','Отмена','full ghost')}
   ${w.initial?note('Профиль на телефоне. Доступ через разблокировку Android. Если удалить приложение, записи исчезнут.')+btn('recover','Восстановить из копии','ghost full'):''}</div>`
 }else if(w.step===1){
  const duo=w.areas.includes('duo');
  content=`<div class="wizard-intro"><div class="flex"><h1>${duo?'На что тянет?':'Сколько есть времени?'}</h1>${note(w.day===today()?(duo?'Завтра выберем заново.':'Предложу то, что поместится в этот день.'):'План на '+stamp(w.day))}</div>${reef(duo?'study':'welcome','small-pet',true)}</div>
   <form id="planPrefs">
   ${duo?topicsGrid(w.subject)+btn('subject:none','Выберу позже','full text-button'+(!w.subject?' selected-link':'')):''}
   ${w.areas.includes('project')?projectField(w.projectId)+fld('project','Один шаг по проекту',w.work,'text','maxlength="100" placeholder="Например, исправить форму входа"'):''}
   ${w.areas.includes('health')?`<label>Что поможет сегодня?<select name="health">${[['meal','Продумать меню'],['walk','Прогуляться'],['sleep','Отметить сон']].map(([key,t])=>choose(key,t,w.health||'meal')).join('')}</select></label>`:''}
   ${w.areas.includes('habit')?fld('habit','Маленькая привычка',w.habit||'','text','maxlength="50" placeholder="Например, читать перед сном"')+note('Оставь пустым, если хочешь просто записать итоги в дневник.'):''}
   <div class="twin">${fld('minutes',w.split?'Сначала, мин':'Всего минут',w.minutes-(w.split?w.secondMins:0),'number','required min="1" max="240" inputmode="numeric"')}${fld('time','Начать в',w.time,'time')}</div>
   ${w.split?'<div class="twin">'+fld('secondMins','Потом, мин',w.secondMins,'number','required min="1" max="240" inputmode="numeric"')+fld('secondTime','Начать в',w.secondTime,'time')+'</div>':''}
   <div class="window-options">${btn('secondWindow',w.split?'Убрать второе окно':'+ Ещё одно время','text-button')}
   ${btn('wizardDay:'+(w.day===today()?'tomorrow':'today'),w.day===today()?'На завтра':'На сегодня','text-button')}</div>
   ${(w.bounds||[]).filter(r=>r.time===w.time||w.split&&r.time===w.secondTime).map(r=>note('Свободное окно · '+r.time+'–'+hhmm(r.until))).join('')}
   ${dayRuleButton(w,true)}
   <fieldset class="power"><legend>Как ты себя чувствуешь?</legend>${effortNames.map((x,i)=>`<label><input type="radio" name="energy" value="${i}" ${w.energy===i?'checked':''}><span>${x}</span></label>`).join('')}</fieldset>
   ${w.areas.length>1?'<label>Что важнее всего?<select name="priority">'+w.areas.map(key=>choose(key,areas[key][1],w.priority||w.areas[0])).join('')+'</select></label>':''}
   ${checkRow('remind','Риф напомнит',w.remind,duo&&(!w.priority||w.priority==='duo'||w.onlyLesson)?w.subject?'О выбранном предмете в Duolingo':'Предложит выбрать предмет':'Об одном деле из плана')}
   <p class="muted quiet-info"></p><button class="full action">Дальше</button></form>
   ${btn('restDay','Нет времени · оставить день свободным','full text-button')}`
 }else content=planPreview();
 $('page').innerHTML=`<section class="wizard-page">${wizardTop()}${content}</section>`;
 updateQuietInfo()
}
function updateQuietInfo(){
 const el=document.querySelector('.quiet-info');
 if(!el)return;
 const f=el.closest('form').elements;
 const t=f.time?.value;
 const s=planner?.day||f.day?.value||date;
 el.textContent=!f.remind?.checked?'Без уведомления.':!t?'Выбери время.':
  isPast(s,t)?'Это время уже прошло. Чтобы получить напоминание, выбери время позже.':
  inQuiet(t)?'В это время у тебя тихие часы. Звука и уведомления не будет.':
  !Ritm.allowed()?'Для напоминания понадобится разрешение Android.':'Android может доставить уведомление чуть позже.'
}
function rememberWizard(){
 const w=planner;
 if(!w)return;
 const checked=document.querySelector('[name="recordSleep"]');
 if(checked)w.recordSleep=checked.checked;
 const f=$('planPrefs');
 if(document.querySelector('[name="reefName"]'))w.name=document.querySelector('[name="reefName"]').value.trim();
 if(!f)return;
 const r=Object.fromEntries(new FormData(f));
 if(r.time&&r.time!==w.time)w.timeChosen=true;
 Object.assign(w,{minutes:(+r.minutes||1)+(+r.secondMins||0),energy:+r.energy,time:r.time||w.time,remind:!!r.remind,
  priority:r.priority||w.areas[0],secondMins:+r.secondMins||0,secondTime:r.secondTime||'19:00',
  work:r.project?.trim()||'',projectId:r.projectId||'',health:r.health,habit:r.habit?.trim()})
}
function wizardBack(){
 rememberWizard();
 if(planner.rest){planner.step=0;planner.rest=false}else planner.step=Math.max(0,planner.step-1);
 render();window.scrollTo(0,0)
}
function ownWords(){
 rememberWizard();
 sheet('Мои приоритеты',form('myWords',`<label>Что хочешь успеть?<textarea name="words" maxlength="400" rows="4" required placeholder="Хочу поиграть в шахматы и заняться кодом. Есть 25 минут после 19:00.">${esc(planner.motto)}</textarea></label>`+
  note('На телефоне распознаю предмет, время, силы и направления. На следующем экране всё можно изменить.'),'Разобрать'))
}
function readPriorities(s){
 const w=planner;
 const {clean,sleep}=planSleep(foodName(s));
 Object.assign(w,readPlanText(clean,w),{sleep,recordSleep:false});
 w.motto=s.trim();hide();render();
 toast(w.rest?'Предложу день без новых дел':'Проверь, что я выбрал')
}
function makeDraft(w){
 const existing=plannedTasks(w.day);
 const busy=[...existing.filter(t=>t.state==='todo').map(t=>[timeInt(t.time),timeInt(t.time)+t.mins]),...reservedVisits(w.day),
  ...reservedHours(w.day,w).map(([a,b])=>[a,b,0])].sort((a,b)=>a[0]-b[0]);
 const tasks=[],waiting=[];
 if(w.rest)return {tasks,waiting};
 let rest=planBudget(w),after=0;
 const queue=[...new Set([w.priority,...w.areas])].filter(k=>w.areas.includes(k)&&areas[k]);
 for(let i=0;i<queue.length;i++){
  const kind=queue[i];
  const [title,detail]={
   duo:[topicInfo[w.subject]?.[0]||'Выбрать предмет','Один урок в Duolingo'],
   project:[w.work||projectById(w.projectId)?.title||'Мой проект','Один небольшой шаг'],
   health:({meal:['Продумать меню','Проверить продукты и бюджет'],walk:['Прогулка','Немного пройтись'],sleep:['Отметить сон','Как прошла ночь?']})[w.health||'meal'],
   habit:[w.habit||'Итоги дня',w.habit?'Одно действие для себя':'Короткая запись в дневнике']
  }[kind];
  if(existing.some(t=>t.state!=='skip'&&t.kind===kind&&taskTitle(t)===title)){
   waiting.push(title+' уже есть в плане');continue
  }
  const remaining=queue.length-i-1;
  let mins=Math.min(rest,kind==='duo'?10:kind==='habit'?5:kind==='health'?10:w.energy===2?60:25);
  if(w.energy!==0&&remaining&&mins===rest&&rest>=10)mins=Math.max(5,Math.floor(rest/(remaining+1)/5)*5);
  if(!mins||(mins<5&&tasks.length)||w.energy===0&&tasks.length){
   waiting.push('Отложим «'+title+'»');continue
  }
  const lower=Math.min(mins,5);
  let minute=findSlot(w,busy,mins,kind,after,tasks);
  while(minute<0&&mins>lower){
   mins=Math.max(lower,Math.floor((mins-1)/5)*5);
   minute=findSlot(w,busy,mins,kind,after,tasks)
  }
  if(minute<0){waiting.push('Для «'+title+'» нет свободного времени. Измени часы или перенеси на завтра.');continue}
  const when=hhmm(minute);
  if(!tasks.length&&when!==w.time)waiting.push('Начало в '+when+' с учётом времени и занятых дел.');
  const allow=w.remind&&(w.onlyLesson?kind==='duo':!tasks.length)&&notifyOK(w.day,when);
  tasks.push({id:uid(),day:w.day,time:when,kind,title,detail,subject:kind==='duo'?w.subject:'',
   projectId:kind==='project'?w.projectId||'':'',
   route:kind==='health'?w.health:kind==='habit'&&w.habit?'habit':'',mins,remind:!!allow,state:'todo',pin:!tasks.length&&!nextPlanned(w.day)});
  rest-=mins;after=minute+mins+(w.limited||w.split?0:5)
 }
 return {tasks,waiting}
}
function makePlanResult(w){
 const {tasks,waiting}=makeDraft(w);
 return {items:tasks,waiting,step:2,manualDraft:false,finalStart:'',finalSecond:''}
}
function planPreview(){
 const w=planner;
 if(w.rest)return `<div class="empty-day">${reef('sleep','medium-pet',true)}
  <h2>Оставим время для себя</h2>${note('Новых дел и напоминаний на '+stamp(w.day)+' не будет. Сохраним уже запланированные встречи и дела.')}
  </div>${dayRuleButton(w)+dayRequestOptions(w)+btn('acceptDay','Продолжить','action full')+btn('wizardBack','Изменить','text-button full')+returnToChat(w)}`;
 const mins=sum(w.items,'mins'),many=w.items.length>1;
 const headline=w.items.length?many?'Сначала '+taskTitle(w.items[0]).toLocaleLowerCase('ru')+', потом '+(w.items[1].kind==='project'?'проект':taskTitle(w.items[1]).toLocaleLowerCase('ru'))+'?':'Начнём с одного дела?':'Оставим место для отдыха?';
 return `<div class="wizard-intro">
  <div class="flex"><h1>${mins} мин</h1>${note(effortNames[w.energy])}${tagText('Риф')}</div>${reef('welcome','medium-pet',true)}</div>
  <h3 class="suggestion">${esc(headline)}</h3>
  ${w.items.map((t,i)=>`<button type="button" class="preview ${!i?'focus-cover':''}" data-act="draftTask:${i}">
  ${!i?coverWaves():''}<span class="split">${tagText(t.time+'　 /　 '+(t.kind==='duo'?'Duolingo':areas[t.kind][1]))}${ic('edit')}</span>
  <b>${esc(taskTitle(t))}</b><span>${t.kind==='duo'?'1 урок · ':''}${t.mins} мин</span>
  <small>${ic(t.remind?'bell':'clock')} ${t.remind?(t.kind==='duo'&&!t.subject?'Риф предложит выбрать предмет':'Напомнит Риф'):'Без уведомления'}</small></button>`).join('')}
  ${dayRuleButton(w)}${busyWarning(w)}
  ${w.waiting.map(t=>note(esc(t))).join('')}
  ${w.energy===0?note('Сил мало, поэтому оставил до 10 минут.'):''}
  ${w.remind&&w.items.length&&!w.items.some(t=>t.remind)?note('Сигнал отключён. Измени время или включи напоминание в карточке.'):''}
  <div class="plan-total"><div class="split"><span>Распределено</span><b>${mins} из ${w.minutes} минут</b></div>
  <div class="segments">${w.items.map(t=>`<i style="width:${100*t.mins/w.minutes}%"></i>`).join('')}</div></div>
  ${dayRequestOptions(w)}
  ${!w.initial&&w.items.length?checkRow('rememberDay','Запомнить мой выбор',w.preserve,routineSummary(w)):note(w.items.some(t=>t.kind==='duo')?'Предмет выбираешь на один день.':'Эти дела появятся только в выбранный день.')}
  <div class="wizard-end">${btn('acceptDay',w.items.length?(w.day===today()?'Принять на сегодня':'Добавить в план'):'Продолжить без новых дел','full action')}${btn('wizardBack','Изменить','full text-button')+returnToChat(w)}</div>`
}
function saveRoutineChoices(w){
 const time=w.finalStart||w.time,secondTime=w.finalSecond||w.secondTime;
 const split=w.split&&timeInt(time)+w.minutes-w.secondMins<=timeInt(secondTime)&&timeInt(secondTime)+w.secondMins<=1440;
 const bounds=(w.bounds||[]).filter(slot=>slot.time===time||split&&slot.time===secondTime);
 return {areas:[...w.areas],priority:w.priority||w.areas[0],...(bounds.length?{bounds}:{}),minutes:Math.min(split?480:240,w.minutes),time,
  remind:w.items.length?w.items.some(t=>t.remind):w.remind,
  ...(split?{split:true,secondTime,secondMins:w.secondMins}:w.limited&&!w.split?{limited:true}:{})}
}
function routineSummary(w){
 const r=saveRoutineChoices(w);
 const windows=r.split?r.time+' и '+r.secondTime:r.time;
 return 'Приоритет · '+areas[r.priority]?.[1]+'. '+windows+(r.remind?' с напоминанием.':' без сигнала.')+(w.areas.includes('duo')?' Предмет выберем заново.':'')
}
function rollWizardDay(w){
 if(w.day>=today())return false;
 w.day=today();
 if(!w.rest)w.step=1;
 w.items=[];render();scrollTo(0,0);
 toast('Начался новый день. Проверь время перед добавлением.');
 return true
}
function finishWizard(skipped=false){
 const w=planner;
 if(!w)return;
 rememberWizard();
 if(!skipped&&rollWizardDay(w))return;
 if(w.initial&&w.name){
  const duplicate=db.users.find(u=>u!==p&&u.name.toLocaleLowerCase()===w.name.toLocaleLowerCase());
  if(duplicate)return toast('Профиль с таким именем уже есть');
  p.name=w.name
 }
 if(!skipped){
  if(w.items.some(t=>!wallExists(t.day,t.time)))return toast('Из-за перевода часов такого времени нет. Измени его в карточке.');
  if(w.items.some(t=>t.remind&&!notifyOK(t.day,t.time)))return toast('Время напоминания прошло. Измени его в карточке.');
  acceptDayRequest(w);
  const at=w.items.filter(t=>t.pin)[0];
  if(at)calendarTasks(w.day).forEach(t=>t.pin=false);
  p.tasks.push(...w.items);
  if(!w.rest&&(w.initial||document.querySelector('[name="rememberDay"]')?.checked)){
   p.routine=saveRoutineChoices(w)
  }
  p.dayPlans[w.day]={...preserveHours(w.day,w),...(w.rest?{rest:true,budget:0}:{energy:w.energy,budget:w.minutes})};
  if(w.initial){
   p.trackers=['food','sleep',w.areas.includes('habit')||!w.areas.includes('duo')?'habits':'study'];
  }
 }
 if(!db.users.includes(p))db.users.push(p);
 db.active=p.id;p.ready3=true;p.guide21=true;p.setup23=true;
 const needsPermission=!skipped&&w.items.some(taskAlert)&&!Ritm.allowed();
 const target=w.initial&&(skipped||w.day===today())?'today':'agenda';
 planner=null;date=w.day;
 if(!save())return;
 go(target);
 if(needsPermission)Ritm.permit();
 if(!skipped&&w.items.length)reactReef();
 if(w.initial)offerTour(true);
}
function wizardClick(act,id){
 if(!planner)return false;
 const w=planner;
 switch(act){
 case 'area':
  rememberWizard();
  w.rest=false;
  w.areas=w.areas.includes(id)?w.areas.filter(x=>x!==id):w.areas.concat(id);
  if(!w.areas.includes(w.priority))w.priority=w.areas[0];render();break;
 case 'ownWords':rememberWizard();ownWords();break;
 case 'restDay':
  rememberWizard();w.rest=true;w.waiting=[];w.items=[];w.step=2;render();scrollTo(0,0);break;
 case 'wizardDay':{
  rememberWizard();w.day=id==='today'?today():shift(today(),1);
  if(!w.timeChosen&&!w.split&&!w.limited)w.time=w.day===today()?soonest(w.day,w.firstTime):w.firstTime;
  const y=window.scrollY;render();scrollTo(0,y);break}
 case 'secondWindow':{
  rememberWizard();const y=window.scrollY;
  if(w.split){w.minutes-=w.secondMins;w.secondMins=0;w.split=false}
  else{
   w.split=true;w.secondMins=15;w.minutes+=w.secondMins;
   const start=timeInt(w.time)+w.minutes;
   w.secondTime=hhmm(Math.min(1425,Math.max(19*60,start)))
  }
  render();scrollTo(0,y);break}
 case 'wizardNext':
  if(w.rest)return wizardClick('restDay');
  if(!w.areas.length)return toast('Выбери направление или нажми «Позже»');
  rememberWizard();w.step=1;render();scrollTo(0,0);break;
 case 'subject':{
  rememberWizard();const y=window.scrollY;w.subject=id==='none'?'':id;render();scrollTo(0,y);break}
 case 'wizardBack':wizardBack();break;
 case 'later':if(w.initial)finishWizard(true);else{planner=null;render()}break;
 case 'draftTask':rememberWizard();w.preserve=!!document.querySelector('[name="rememberDay"]')?.checked;taskEditor(w.items[+id],+id);break;
 case 'acceptDay':finishWizard();break;
 default:return false;
 }
 return true
}
function wizardSubmit(id,r){
 if(!planner)return false;
 switch(id){
 case 'myWords':
  if(!r.words.trim())return toast('Напиши пару слов')||true;
  readPriorities(r.words);break;
 case 'planPrefs':{
  rememberWizard();
  if(rollWizardDay(planner))break;
  const invalid=slotError(planner);
  if(invalid){toast(invalid);break}
  Object.assign(planner,makePlanResult(planner));render();scrollTo(0,0);break}
 default:return false;
 }
 return true
}
document.addEventListener('input',e=>{if(e.target.closest('#planPrefs,#taskEdit,#noteEdit'))updateQuietInfo()});
function replacesRepeat(task,repeat){
 if(task.kind!=='duo')return false;
 if(repeat.type===19)return !!(task.subject||task.remind||task.repeatId&&task.repeatId===repeat.id);
 if(repeat.type===7)return !!scheduleSubject(repeat)&&(task.repeatId===repeat.id||task.subject===repeat.subject&&task.time===repeat.time);
 return repeat.type===2&&task.subject==='eng'&&task.time===repeat.time
}
function repeatSkips(repeat){
 if(repeat.type===9&&skipNoon())return today();
 if(![19,2].includes(repeat.type)&&!scheduleSubject(repeat))return '';
 const days=p.tasks.filter(t=>t.day>=today()&&replacesRepeat(t,repeat)).map(t=>t.day);
 if(scheduleSubject(repeat)||repeat.type===19&&repeat.id)for(const t of p.tasks){
  if(t.repeatId===repeat.id&&t.repeatDay>=today())days.push(t.repeatDay)
 }
 return [...new Set(days)].sort().join(',')
}
function agendaPage(){
 $('page').dataset.alerts=String(Ritm.allowed());
 const start=shift(date,-((new Date(date+'T12:00').getDay()+6)%7));
 const tasks=plannedTasks(date),focus=tasks.find(t=>t.state==='todo'&&t.pin)||tasks.find(t=>t.state==='todo');
 const reminders=p.notes.filter(t=>t.reminder?.slice(0,10)===date);
 const scheduled=p.reminders.filter(t=>!scheduleSubject(t)&&t.on&&!(t.type===9&&isToday()&&skipNoon())&&!tasks.some(item=>replacesRepeat(item,t))&&t.days.includes(String(new Date(date+'T12:00').getDay()||7)));
 const dateNav=`<div class="split week-title">${dayLink(prettyDate(date,{month:'long',year:'numeric'}).replace(/ г\.$/,''))}
  <div class="row">${icon('moveDay:-7','prev','Неделей раньше')}${icon('moveDay:7','arrow','Неделей позже')}</div></div>
  <div class="week-strip">${week.map((label,i)=>{
   const s=shift(start,i),has=plannedTasks(s).length||p.notes.some(t=>t.day===s||t.reminder?.startsWith(s))||p.visits.some(t=>t.when.startsWith(s));
   return `<button type="button" class="${s===date?'picked':''} ${s===today()?'real-day':''}" data-act="setDay:${s}" aria-label="${prettyDate(s)}" aria-pressed="${s===date}">${label}<b>${+s.slice(-2)}</b><i class="${has?'event-dot':''}"></i></button>`
  }).join('')}</div>`;
 const slots=tasks.map(t=>({time:t.time,html:taskCard(t,t===focus)}));
 for(let entry of reminders)slots.push({time:entry.reminder.slice(11),html:rows(selectionRow('note:'+entry.id,'lock',entry.title||'Личная заметка',entry.reminder.slice(11)+' · Заметка','purple'))});
 for(let v of p.visits.filter(t=>t.when.startsWith(date)))slots.push({time:v.when.slice(11),html:rows(selectionRow('visit:'+v.id,'health',v.title,v.when.slice(11)+(v.done?' · Завершён':' · Визит')))});
 const body=slots.sort((a,b)=>a.time.localeCompare(b.time)).map(t=>t.html).join('');
 const blocked=!Ritm.allowed()&&date>=today()&&(tasks.some(taskAlert)||scheduled.some(r=>notifyOK(date,r.time))||
  reminders.some(n=>notifyOK(date,n.reminder.slice(11)))||p.visits.some(v=>!v.done&&!v.muted&&v.when.startsWith(date)&&+visitAlarmDate(v)>Date.now()));
 return dateNav+miniTitle(isToday()?'Сегодня':prettyDate(date,{day:'numeric',month:'long'}),tasks.length?`<small>${tasks.filter(t=>t.state==='done').length} из ${tasks.length} готово</small>`:'')+
  (blocked?btn('permit',ic('bell')+' Разрешить уведомления Android','row center full outline plan-permit'):'')+
  (date>=today()?dayRuleButton({day:date}):'')+
  (body||`<div class="empty-day">${reef('study','medium-pet',true)}<h3>${date>=today()&&scheduled.length?'Нет разовых дел':'День свободен'}</h3>${note(date<today()?'В этот день дел не было.':scheduled.length?'Ниже — напоминания по расписанию.':'Сколько времени оставим для себя?')}</div>`)+
  (date>=today()?btn('buildDay',ic('wave')+' Собрать день с Рифом',body?'outline full center row':'action full'):'')+
  btn('addPlan',ic('plus')+' Добавить в план','full row center ghost')+
  miniTitle('Повторять',icon('alerts','tune','Все напоминания'))+
  rows(scheduled.length?scheduled.map(r=>selectionRow('alarm:'+p.reminders.indexOf(r),'repeat',r.name||remNames[r.type]||'Напоминание',r.time+(inQuiet(r.time)?' · Тихие часы':''),'purple')).join(''):selectionRow('alerts','bell','Настроить напоминания','Дни недели и тихие часы','purple'))+
  rows(selectionRow('projectList','code','Мои проекты','Шаги и результаты','purple')+selectionRow('go:study','book','Учёба и таймер'))+
  (!isToday()?btn('today','Вернуться к сегодняшнему дню','full text-button'):'')
}
const taskLength=recordedDuration;
function taskCard(t,focus=false){
 const active=t.state==='todo';
 return `<button type="button" class="plan-card ${focus?'primary-task':''} ${active?'':'archived-task'}" data-act="${planAction(t)}">
  <span class="row">${dot(active?taskGlyph(t):t.state==='done'?'ok':'x',active?(focus?'mint':'purple'):'mint')}<b class="flex">${esc(taskTitle(t))}</b>${ic('more')}</span>
  <span class="task-detail">${esc(projectById(t.projectId)?.title||t.detail||areas[t.kind]?.[1]||'Личное дело')}</span>
  ${busyClash(t)?'<small class="row">'+ic('clock')+' Занятое время · можно перенести</small>':''}
  <small class="row">${ic('clock')}${esc(t.time)}　/　${taskLength(t)} ${taskAlert(t)&&Ritm.allowed()?ic('bell'):''}<strong class="flex">${active?focus?'Фокус дня':'':t.state==='done'?'Готово':'Пропуск'}</strong></small>
 </button>`
}
function addPlan(){
 sheet('Добавить в план',rows(selectionRow('buildDay','wave','Собрать день с Рифом','По времени и силам')+
 selectionRow('duo','headphones','Урок Duolingo','Выбрать предмет по настроению','purple')+
 selectionRow('newTask:project','code','Проект или работа')+
 selectionRow('newTask:other','calendar','Личное дело','Время, длительность и напоминание','purple')+
 selectionRow('noteRemind','edit','Заметка с напоминанием')+
 selectionRow('visit','health','Визит к специалисту','', 'amber')+
 selectionRow('editBusy','clock','Занятое время','Только на этот день')+
  selectionRow('alarm','repeat','Повторяющееся напоминание')))
}
function chooseSubject(id,openNow=false){
 sheet('Урок Duolingo',`<div class="wizard-intro"><div class="flex"><h2>На что тянет?</h2>${note(openNow?'Выбери предмет, и я открою Duolingo.':'Выбор только на этот день.')}</div>${reef('study','small-pet')}</div>`+
  topicsGrid(findTask(id)?.subject||'','pickDuo')+
  (openNow?dailyChoices(nudgeTarget(id)):'')+
  note(openNow?'Выбери курс в самом Duolingo и вернись за отметкой.':'Дальше можно изменить время и настроить напоминание.'));
 $('sheet').dataset.changeSubject=id||'';$('sheet').dataset.openLesson=openNow?'1':''
}
function duoEdit(subject){
 const id=$('sheet').dataset.changeSubject;
 const old=findTask(id);
 if(id&&!old&&$('sheet').dataset.openLesson){
  const mood=nudgeTarget(id);
  if(!mood?.projected||mood.subject||!nudgeAllowed(mood))return staleReminder();
  if(!Ritm.duolingo)return toast('Открыть Duolingo можно в Android');
  return startTask(materializeRepeat({...mood,subject,title:topicInfo[subject][0],remind:false}))
 }
 if(id&&!old)return staleReminder();
 if(old&&$('sheet').dataset.openLesson&&old.day===today()&&old.state==='todo'){
  old.title=topicInfo[subject][0];old.subject=subject;old.remind=false;
  return startTask(old)
 }
 const t=old?{...old}:{kind:'duo',...startFor(date,lessonStart(),10),mins:10};
 if(!t.subject&&t.day>=today()){
  t.time=soonest(t.day,t.time);t.remind=notifyOK(t.day,t.time)&&(old?p.routine.remind:true)
 }
 taskEditor({...t,subject,title:topicInfo[subject][0],detail:'Один урок в Duolingo'})
}
function taskEditor(t,index){
 const editing=!!t.id&&index==null,duo=t.kind==='duo';
 let start=t.day||date,time=t.time;
 if(!time){const defaultSlot=startFor(start,p.routine.time,t.mins||15);time=defaultSlot.time;start=defaultSlot.day}
 const notify=(t.remind??true)&&notifyOK(start,time);
 sheet(index!=null?'Изменить шаг':editing?'Изменить дело':duo?'Урок Duolingo':'Новое дело',
  form('taskEdit',
   (t.kind==='project'?projectField(t.projectId):'')+
   (duo?`<label>Предмет<select name="subject">${choose('','Выберу позже',t.subject||'')}${Object.entries(topicInfo).map(([id,[label]])=>choose(id,label,t.subject)).join('')}</select></label>`:
    fld('title',t.kind==='project'?'Проект или задача':'Название',t.title,'text','required maxlength="100" placeholder="Например, набросать экран входа"'))+
   fld('detail','Подробности',t.detail||'','text','maxlength="200"')+
   (index==null?fld('day','День',start,'date','required min="1900-01-01" max="2099-12-31"'):'')+
   `<div class="twin">${fld('time','Начало',time,'time')}${fld('mins','Минут',t.mins||15,'number','min="1" max="240" required')}</div>`+
   checkRow('remind','Риф напомнит',notify,duo?'Уведомление о выбранном предмете':'В уведомлении не будет текста задачи')+
   '<p class="muted quiet-info"></p>'+
   checkRow('pin','Фокус дня',!!t.pin,'Показать первым на главной'),
    index!=null?'Обновить черновик':editing?'Сохранить изменения':'Добавить в план')+
   (index!=null?btn('dropDraft:'+index,'Убрать из плана','ghost full'):editing?btn('deleteTask:'+t.id,'Удалить дело','ghost full'):''));
 $('taskEdit').data={t,index};updateQuietInfo()
}
function submitTask(f,r){
 const {t,index}=f.data,duo=t.kind==='duo';
 const updated={...t,id:t.id||uid(),state:t.state||'todo',day:r.day||t.day,
  time:r.time,detail:r.detail.trim(),title:duo?(topicInfo[r.subject]?.[0]||'Выбрать предмет'):r.title.trim(),
  subject:duo?r.subject:'',projectId:r.projectId||'',mins:+r.mins,remind:!!r.remind,pin:!!r.pin};
 if(!validDate(updated.day))return toast('Проверь дату');
 if(!wallExists(updated.day,updated.time))return toast('Из-за перевода часов такого времени нет. Выбери другое.');
 if(updated.day!==t.day||updated.time!==t.time||!updated.remind)delete updated.snoozeAt;
 if(updated.remind&&!taskAlert(updated))return toast('Выбери другое время или отключи напоминание');
 const other=(index!=null?planner.items:p.tasks).filter(item=>item.id!==t.id&&item.day===updated.day);
 if(updated.route==='habit'&&updated.title!==t.title)delete updated.habitId;
 if(index!=null&&sum(other,'mins')+updated.mins>planBudget(planner))return toast('План длиннее доступного времени');
 const start=timeInt(updated.time);
 if(start+updated.mins>1440)return toast('Поставь начало пораньше или сократи время');
 const repeats=scheduledLessons(updated.day).filter(x=>x.repeatId!==updated.repeatId&&
  !(updated.kind==='duo'&&updated.subject===x.subject&&updated.time===x.time));
 const overlap=[...other,...repeats,...(index!=null?calendarTasks(updated.day):[])];
 const clash=overlap.find(item=>item.state==='todo'&&timeInt(item.time)<start+updated.mins&&timeInt(item.time)+item.mins>start);
 if(clash&&!confirm('Совпадает с «'+taskTitle(clash)+'». Оставить оба дела?'))return;
 if(reservedVisits(updated.day).some(([a,b])=>start<b&&start+updated.mins>a)&&!confirm('В это время запланирована встреча. Всё равно добавить дело?'))return;
 if(reservedHours(updated.day,index!=null?planner:null).some(([a,b])=>start<b&&start+updated.mins>a)&&!confirm('Это время отмечено как занятое. Всё равно добавить дело?'))return;
 if(updated.pin)other.forEach(item=>item.pin=false);
 if(index!=null){
  if(t.time!==updated.time){
   if(planner.split&&t.time>=planner.secondTime)planner.finalSecond=updated.time;
   else if(!index)planner.finalStart=updated.time
  }
  planner.manualDraft=true;planner.items[index]=updated;hide();render();return
 }
 if(t.id){
  const place=p.tasks.findIndex(item=>item.id===t.id);
  if(place<0)return toast('Дело уже удалено. Открой план заново.');
  const previous=p.tasks[place];
  if(previous.time!==updated.time||previous.day!==updated.day||previous.subject!==updated.subject||!updated.remind)acknowledgeTask(previous);
  p.tasks[place]=updated
 }
 else p.tasks.push(updated);
 if(t.chatText){delete updated.chatText;p.messages.push({date,mine:true,private:true,text:t.chatText},{date,private:true,text:'В плане · '+taskTitle(updated)+' · '+stamp(updated.day)+' в '+updated.time});draft=''}
 date=updated.day;done('План сохранён');
 if(tab!=='today'||date!==today())go('agenda');
 if(taskAlert(updated)&&!Ritm.allowed())Ritm.permit()
}
function showTask(t){
 if(!t)return;
 const active=t.state==='todo',duo=t.kind==='duo',current=t.day===today();
 const intro=`<div class="task-brief">${reef(duo?'study':active?'welcome':'joy','small-pet',true)}
  <div class="flex">${tagText(duo?'Duolingo':'В плане')}<h3>${esc(taskTitle(t))}</h3>
  ${note(stamp(t.day)+' · '+t.time+' · '+taskLength(t))}</div></div>`;
 const change=duo&&active&&(t.subject||!current)?btn('duo:'+t.id,t.subject?'Выбрать другой предмет':'Выбрать предмет','ghost full'):'';
 const first=duo?(t.subject?'Открыть Duolingo':'Выбрать предмет'):reviewTask(t)?'Подвести итоги':t.kind==='health'||t.kind==='habit'?'Перейти к делу':'Запустить таймер';
 sheet(active?'Дело на день':t.state==='done'?'Готово':'Пропуск',intro+note(esc(t.detail))+
  (projectById(t.projectId)?rows(selectionRow('projectView:'+t.projectId,'code',projectById(t.projectId).title,'К проекту','purple')):'')+
  (active?(current?btn('startTask:'+t.id,first,'full action')+dailyChoices(t):'')+resolveTimeButton(t)+change+
   (t.day<=today()?btn('completeTask:'+t.id,duo?'Отметить урок':'Отметить готовым','full outline'):'')+
   (duo?note('Откроется приложение или сайт Duolingo. Выбери там нужный курс. Подтверди результат вручную.'):'')+
   btn('editTask:'+t.id,'Изменить дело','full')+
   (t.day<=today()?btn('tomorrowTask:'+t.id,'Перенести на завтра','full'):'')+
   (current?'':btn('taskSkip:'+t.id,'Пропустить','full ghost')):
   (t.state==='done'&&t.result?note(esc(t.result)):'')+
   (t.state==='done'&&duo?btn('lessonMinutes:'+t.id,t.logged?'Изменить минуты урока':'Добавить минуты урока','full outline'):'')+
   btn('reopenTask:'+t.id,'Вернуть в план','full')+btn('deleteTask:'+t.id,'Удалить','ghost full')))
}
function startTask(t){
 if(!t||t.state!=='todo'||t.day!==today())return;
 if(t.kind==='duo'){
  if(!t.subject)return chooseSubject(t.id,true);
  if(!Ritm.duolingo)return toast('Открыть Duolingo можно в Android');
  acknowledgeTask(t);p.returnLesson={id:t.id,at:Date.now()};
  if(!save())return;
  hide();render();Ritm.duolingo();return
 }
 acknowledgeTask(t);
 if(reviewTask(t))return eveningReview(t.day,'',t);
 if(t.kind==='habit')return t.route==='habit'?completionPanel(t):noteEditor(undefined,false,t);
 if(t.kind==='health'){
  if(t.route==='sleep')return sleepPanel(t);
  if(t.route==='walk')return go('sport');
  return go('kitchen')
 }
 if(p.focus)return focusPanel();
 p.focus={task:t.id,date:t.day,start:Date.now(),end:Date.now()+60000*t.mins,duration:t.mins,title:t.title};
 done();focusPanel()
}
window.duoUnavailable=()=>{
 delete p.returnLesson;save();toast('Не удалось открыть Duolingo. Проверь, установлен ли браузер.')
};
function checkLesson(){
 if(!p?.returnLesson||planner||!zHidden())return;
 const {id,at}=p.returnLesson,t=findTask(id);
 delete p.returnLesson;save();
 if(t?.state==='todo'&&Date.now()-at<86400000)completionPanel(t,true)
}
function completionPanel(t,returning=false,recordDay=t?.day){
 if(!t||t.state!=='todo')return;
 if(recordDay>today())return toast('Дата дела ещё не наступила. Проверь время на устройстве.');
 const duo=t.kind==='duo',f=p.focus?.task===t.id?p.focus:null;
 const track=habitForTask(t);
 const actual=f?Math.floor(Math.max(0,Math.min(f.duration*60000,f.paused??(Date.now()-f.start)))/60000):'';
 sheet(returning?'Как прошёл урок?':'Отметить результат',
  `<div class="task-brief">${reef('listen','small-pet')}<div><h3>${esc(taskTitle(t))}</h3>${note(stamp(recordDay)+' · В плане '+t.mins+' мин')}</div></div>`+
  form('finishTask',(duo?`<label>Какой предмет прошёл?<select name="completedSubject" required>${t.subject?'':'<option value="">Выбери предмет</option>'}${Object.entries(topicInfo).map(([id,[label]])=>choose(id,label,t.subject)).join('')}</select></label>
   <div id="priorLesson" class="muted" role="status"></div>`:'')+
   (t.route==='habit'?checkRow('trackHabit',track?'Отметить и в привычках':'Добавить в мои привычки',true,track?'Отметка за этот день':'Сохраню название и отмечу выполнение за этот день.'):
    fld('mins','Сколько минут добавить?',actual,'number','min="0" max="720" placeholder="Только отметка без минут"'))+
   fld('detail','Что получилось?','','text','maxlength="200" placeholder="Необязательно"'),duo?'Урок пройден':'Готово')+
  btn('hide',returning?'Пока не проходил':'Отмена','full ghost'));
 $('finishTask').taskId=t.id;$('finishTask').recordDay=recordDay;
 if(duo){
  const field=$('finishTask').elements.completedSubject;
  const refresh=()=>{
   const value=getDay(recordDay).study?.[field.value]||0;
   $('priorLesson').textContent=!field.value?'Укажи предмет, чтобы отметить урок.':value?'За этот день уже записано '+fmt(+value)+' мин. Если это тот же урок, оставь поле минут пустым.':
    field.value===t.subject||!t.subject?'':'Сохраню один урок по выбранному предмету. Прежнее дело заменится.'
  };
  field.addEventListener('change',refresh);refresh()
 }
}
function habitForTask(t){
 if(t?.route!=='habit')return null;
 return p.habits.find(h=>h.id===t.habitId||h.name.trim().toLocaleLowerCase('ru')===t.title.trim().toLocaleLowerCase('ru'))
}
function finishTask(t,mins=0,detail='',completedSubject,trackHabit=false,recordDay=t?.day){
 if(!t||t.state!=='todo')return;
 if(!validDate(recordDay)||recordDay>today())return toast('Проверь день записи');
 const d=day(recordDay);
 if(t.kind==='duo'){
  const topic=completedSubject||t.subject;
  if(!Object.hasOwn(topicInfo,topic))return toast('Выбери предмет');
  if(courseMins(d)+mins>1440)return toast('Проверь минуты за день');
  if(t.projected){
   const current=planItem(t.id,recordDay);
   if(!current?.projected||current.time!==t.time||current.subject!==t.subject)return toast('Расписание изменилось. Открой план ещё раз.');
   t=materializeRepeat(current)
  }
  t.subject=topic;t.title=topicInfo[topic][0];
  if(mins)addLessonMinutes(d,topic,mins,t.id)
 }
 if(t.route==='habit'&&trackHabit){
  let h=habitForTask(t);
  if(h?.tag&&consumed(d,h.tag))return toast('В этот день есть запись об употреблении. Проверь трекер.');
  if(!h){h=restoreTaskHabit(t,recordDay);if(h===false)return}
  if(!h){h={id:uid(),name:t.title};p.habits.push(h)}
  t.habitId=h.id;
  t.priorMark=d.habits[h.id]||'';
  d.habits[h.id]='yes'
 }
 if(recordDay!==t.day){
  t.day=recordDay;t.pin=false;delete t.snoozeAt;
  if(p.focus?.task===t.id)t.time=new Date(p.focus.start).toTimeString().slice(0,5)
 }
 recordTaskFinish(t,mins,detail);
 if(done('Готово · '+taskTitle(t)))reactReef()
}
function recordTaskFinish(t,mins=0,detail=''){
 acknowledgeTask(t);t.state='done';t.finished=secondsNow();t.logged=mins||null;t.result=detail.trim();
 if(p.focus?.task===t.id)delete p.focus;
 if(p.returnLesson?.id===t.id)delete p.returnLesson
}
function addLessonMinutes(d,topic,amount,source){
 const entry={id:uid(),topic,amount,source,time:secondsNow(),at:Date.now()};
 if(studyStartedAtZero(d,topic))entry.fromZero=true;
 d.study[topic]=(d.study[topic]||0)+amount;
 (d.lessons??=[]).push(entry)
}
function revertLesson(t){
 const d=getDay(t.day);
 if(t.habitId&&t.priorMark!=null){
  if(t.priorMark!=='yes'&&d.habits?.[t.habitId]==='yes'&&confirm('Отменить и отметку о привычке? Если нажать «Отмена», отметка сохранится.')){
   if(t.priorMark)d.habits[t.habitId]=t.priorMark;
   else delete d.habits[t.habitId]
  }
  delete t.priorMark
 }
 const entry=d.lessons?.find(x=>x.source===t.id);
 if(entry?.manualTotal){
  d.lessons=d.lessons.filter(x=>x!==entry)
 }else if(entry){
  if(!confirm('Убрать и '+entry.amount+' мин этого урока из дневника? Если нажать «Отмена», минуты сохранятся.')){
   entry.source='saved'
  }else{
   const left=Math.round(((d.study[entry.topic]||0)-entry.amount)*10)/10;
   updateLessonTotal(d,entry.topic,Math.max(0,left));
   d.lessons=d.lessons.filter(x=>x!==entry)
  }
 }
 if(t.reportOnly){delete t.reportOnly;if(!t.mins)t.mins=10}
 supersedeLesson(t);t.logged=0;delete t.finished;delete t.result
}
function focusTitle(){
 return p.focus?.title||studyTitles(true)[p.focus?.id]||standardSubject(p.focus?.id)||'Фокус'
}
function focusPanel(){
 const f=p.focus;if(!f)return;
 const paused=f.paused!=null;
 sheet('Фокус',`<div class="center">${reef('study','medium-pet',true)}</div><h3>${esc(focusTitle())}</h3>
  <div id="clockSheet" class="big"></div>`+
  (paused||f.end>Date.now()?btn('pauseFocus',paused?'Продолжить':'Пауза','full action'):'')+
  btn('finish','Завершить и записать','full outline')+(!paused&&f.end>Date.now()?timerHint():'')+btn('cancelFocus','Отменить таймер','full ghost'));
 tick()
}
function pauseFocus(){
 const f=p.focus;if(!f)return;
 if(f.paused!=null){
  f.start=Date.now()-f.paused;f.end=f.start+60000*f.duration;delete f.paused
 }else f.paused=Math.max(0,Date.now()-f.start);
 save();render();focusPanel()
}
function tickFocus(){
 const f=p?.focus;
 if(!f)return;
 const seconds=Math.max(0,Math.ceil(((f.paused==null?f.end-Date.now():60000*f.duration-f.paused))/1000));
 const display=seconds?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Время вышло';
 for(let name of ['clock','clockSheet','clockHome'])if($(name))$(name).textContent=(f.paused==null?'':'Пауза · ')+display
}
function finishFocus(chosenDay){
 const f=p.focus;if(!f)return;
 const now=today();
 if(!chosenDay&&f.date!==now){
  // When the user travels west the original local day can still be in the future.
  const options=[...new Set([f.date,iso(new Date(f.start)),now])].filter(s=>s<=now);
  return sheet('За какой день записать?',note('Во время таймера изменилась дата. Выбери день для «'+esc(focusTitle())+'».'+(f.task?' Готовое дело появится в этом дне.':''))+
   options.map(s=>btn('finishFocusDay:'+s,prettyDate(s)+(s===now?' · сегодня':''),'full outline')).join('')+btn('focusPanel','Назад к таймеру','ghost full'))
 }
 const recordDay=chosenDay||f.date;
 if(!validDate(recordDay)||recordDay>now)return toast('Проверь день записи');
 if(f.task&&findTask(f.task))return completionPanel(findTask(f.task),false,recordDay);
 const mins=Math.min(f.duration,Math.floor((f.paused??(Date.now()-f.start))/60000));
 if(mins<1)return toast('Прошло меньше минуты');
 const d=day(recordDay);
 if(!f.id||courseMins(d)+mins>1440)return toast('Проверь минуты за день');
 const duplicate=d.lessons?.some(x=>x.topic===f.id&&x.at>=f.start);
 if(duplicate&&!confirm('Во время таймера уже были записи по этому предмету. Добавить ещё '+mins+' мин?'))return;
 addLessonMinutes(d,f.id,mins,'timer');delete p.focus;done('Записано '+mins+' мин за '+stamp(recordDay));reactReef()
}
function planClick(act,id){
 if(act==='lessonMinutes'){lessonMinutePanel(id);return true}
 const t=findTask(id);
 if(p.focus?.task&&t&&p.focus.task===id&&['editTask','snoozeTask','tomorrowTask','taskSkip','deleteTask'].includes(act)){
  toast('Сначала заверши таймер');return true
 }
 switch(act){
 case 'buildDay':startWizard(date);break;
 case 'setDay':date=id;render();break;
 case 'addPlan':addPlan();break;
 case 'newTask':taskEditor({kind:id,...(id==='project'?{remind:false}:{})});break;
 case 'task':showTask(t);break;
 case 'editTask':taskEditor(t);break;
 case 'duo':chooseSubject(id,!!t&&t.state==='todo'&&t.day===today()&&taskStamp(t)<=Date.now());break;
 case 'pickDuo':duoEdit(id);break;
 case 'startTask':startTask(t);break;
 case 'completeTask':completionPanel(t);break;
 case 'taskSkip':acknowledgeTask(t);t.state='skip';done('Пропустили без штрафа');break;
 case 'reopenTask':{
  const proj=projectById(t.projectId);
  if(proj?.done){
   if(!confirm('Вернуть в работу и шаг, и завершённый проект «'+proj.title+'»?'))break;
   if(proj.idea==null)proj.done=false;else p.projects[proj.idea]=false
  }
  revertLesson(t);t.state='todo';done();break}
 case 'tomorrowTask':{
   const next=shift(today(),1);
   if(t.day===next){taskEditor(t);break}
   const start=timeInt(t.time);
   const other=plannedTasks(next).filter(v=>v.state==='todo').map(v=>[timeInt(v.time),timeInt(v.time)+v.mins]);
   if([...other,...reservedVisits(next),...reservedHours(next)].some(([a,b])=>start<b&&start+t.mins>a)){
    taskEditor({...t,day:next,pin:false});toast('Это время завтра занято. Выбери другое.');break
   }
   if(!wallExists(next,t.time)){taskEditor({...t,day:next,pin:false});toast('Из-за перевода часов выбери другое время.');break}
   acknowledgeTask(t);t.day=next;delete t.snoozeAt;t.pin=false;done('Перенесено на завтра');break}
 case 'deleteTask':if(confirm('Удалить дело «'+taskTitle(t)+'»?')){acknowledgeTask(t);revertLesson(t);p.tasks=p.tasks.filter(v=>v!==t);done('Дело удалено')}break;
 case 'dropDraft':planner.manualDraft=true;planner.items.splice(+id,1);hide();render();break;
 case 'focusPanel':focusPanel();break;
 case 'pauseFocus':pauseFocus();break;
 case 'cancelFocus':if(confirm('Отменить таймер без записи?')){delete p.focus;done()}break;
 case 'finish':finishFocus();break;
 case 'finishFocusDay':finishFocus(id);break;
 default:return false;
 }
 return true
}
function planReminders(list){
 for(let t of p.tasks){
  if(!taskAlert(t))continue;
  const type=signalKind(t);
  list.push(t.snoozeAt?{type,ref:t.id,at:t.snoozeAt}:{type,ref:t.id,date:t.day,time:t.time})
 }
 for(let n of p.notes){
  if(n.reminder&&notifyOK(n.reminder.slice(0,10),n.reminder.slice(11)))list.push({type:16,ref:n.id,date:n.reminder.slice(0,10),time:n.reminder.slice(11)})
 }
 for(const item of list){
  if(item.type!==6){item.quietStart=p.quiet[0];item.quietEnd=p.quiet[1]}
  if(p.preciseAlerts===true)item.precise=true
 }
}
function handleNotice(type,ref='',scheduled=0){
 if(type<11)return false;
 const now=Date.now();date=today();
 // For legacy signals without an identifier include yesterday within the notification lifetime.
 const relevant=t=>type===15?t.kind!=='duo':type===19?t.kind==='duo'&&!t.subject:
  type===18?t.kind==='duo':topicInfo[t.subject]?.[2]===type;
 const task=p.tasks.filter(t=>t.state==='todo'&&t.remind&&taskStamp(t)<=now&&relevant(t)&&
   (ref?t.id===ref&&(!scheduled||taskStamp(t)===scheduled&&now-scheduled<10800000&&signalKind(t)===type):t.day===date||now-taskStamp(t)<4*3600000)).sort((a,b)=>taskStamp(b)-taskStamp(a))[0];
 if(task)date=task.day;
 go('agenda');
 if(ref&&!task)toast('Это дело уже изменено или завершено.');
 else if(type===19&&date===today()&&task)chooseSubject(task.id,true);
 else if(type===19&&!task)toast('Это напоминание уже не действует.');
 else if(task)showTask(task);
 return true
}
