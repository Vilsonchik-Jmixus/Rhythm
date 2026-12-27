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
const isPast=(s,t)=>s<today()||s===today()&&t<=secondsNow();
const notifyOK=(s,t)=>!isPast(s,t)&&!inQuiet(t);
const taskAlert=t=>t.remind&&t.state==='todo'&&notifyOK(t.day,t.time);
const choose=(value,label,current)=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(label)}</option>`;
function soonest(s,time,margin=10){
 if(s!==today()||!isPast(s,time))return time;
 const next=Math.ceil((timeInt(secondsNow())+margin)/5)*5;
 return next<1440?hhmm(next):'23:59'
}
function startWizard(s=today()){
 const r=p.routine;
 const initial=!p.ready3;
 planner={step:0,initial,day:s<today()?today():s,areas:[...r.areas],energy:1,minutes:r.minutes,
  time:soonest(s,r.time),subject:'',remind:r.remind,work:r.work||'',name:p.name==='Мой профиль'?'':p.name,
  firstTime:r.time,detail:'',motto:'',items:[],preserve:false};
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
 const title=w.step===0?(w.initial?'Знакомство':'Соберём день'):w.step===1?(w.areas.includes('duo')?'Duolingo':'Мой ритм'):'План на '+(w.day===today()?'сегодня':stamp(w.day));
 return `<header class="wizard-head">${w.step?icon('wizardBack','prev','На шаг назад'):ic('wave')}<strong>${title}</strong><small>${w.step+1} из 3</small>${w.initial&&w.step===0?btn('later','Позже','text-button wizard-skip'):''}</header>
 <div class="step-dots" aria-hidden="true">${[0,1,2].map(n=>'<i class="'+(n<=w.step?'done':'')+'"></i>').join('')}</div>`
}
function setupChat(){
 if(!planner)return startWizard();
 const w=planner;
 let content='';
 if(w.step===0){
  content=`<div class="hello">${reef('welcome','big-pet',true)}
   <h1>${w.initial?'Привет, я Риф!':'Что сегодня важно?'}</h1>
   <p>${w.initial?'На что сегодня важнее всего<br>найти время?':'Выбери одно или несколько направлений'}</p></div>
   <div class="priorities">${Object.entries(areas).map(([k,[g,t]])=>choiceBox(k,g,t,w.areas.includes(k))).join('')}</div>
   ${w.initial?fld('reefName','Как тебя называть?',w.name,'text','maxlength="32" autocomplete="off" placeholder="Можно пропустить"'):''}
   ${w.motto?note(esc(w.motto)):''}
   <div class="wizard-end">${btn('wizardNext','Продолжить','full action')}${btn('ownWords','Скажу своими словами','full text-button')}${w.initial?'':btn('later','Отмена','full ghost')}
   ${w.initial?note('Профиль на телефоне. Доступ через разблокировку Android. Если удалить приложение, записи исчезнут.')+btn('recover','Восстановить из копии','ghost full'):''}</div>`
 }else if(w.step===1){
  const duo=w.areas.includes('duo');
  content=`<div class="wizard-intro"><div class="flex"><h1>${duo?'На что сегодня тянет?':'Сколько есть времени?'}</h1>${note(duo?'Завтра выберем заново.':'Предложу то, что поместится в этот день.')}</div>${reef(duo?'study':'welcome','small-pet',true)}</div>
   <form id="planPrefs">
   ${duo?topicsGrid(w.subject)+btn('subject:none','Выберу позже','full text-button'+(!w.subject?' selected-link':'')):''}
   ${w.areas.includes('project')?fld('project','Один шаг по проекту',w.work,'text','maxlength="100" placeholder="Например, исправить форму входа"'):''}
   ${w.areas.includes('health')?`<label>Что поможет сегодня?<select name="health">${[['meal','Продумать меню'],['walk','Прогуляться'],['sleep','Отметить сон']].map(([key,t])=>choose(key,t,w.health||'meal')).join('')}</select></label>`:''}
   ${w.areas.includes('habit')?fld('habit','Маленькая привычка',w.habit||'','text','maxlength="80" placeholder="Например, записать итоги дня"'):''}
   <div class="twin">${fld('minutes','Всего минут',w.minutes,'number','required min="1" max="240" inputmode="numeric"')}${fld('time','Начать в',w.time,'time')}</div>
   <fieldset class="power"><legend>Как ты себя чувствуешь?</legend>${effortNames.map((x,i)=>`<label><input type="radio" name="energy" value="${i}" ${w.energy===i?'checked':''}><span>${x}</span></label>`).join('')}</fieldset>
   ${checkRow('remind','Риф напомнит',w.remind,duo?'О выбранном предмете в Duolingo':'Об одном деле из плана')}
   <p class="muted quiet-info"></p><button class="full action">Дальше</button></form>`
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
 const f=$('planPrefs');
 if(document.querySelector('[name="reefName"]'))w.name=document.querySelector('[name="reefName"]').value.trim();
 if(!f)return;
 const r=Object.fromEntries(new FormData(f));
 Object.assign(w,{minutes:+r.minutes||w.minutes,energy:+r.energy,time:r.time||w.time,remind:!!r.remind,work:r.project?.trim()||'',health:r.health,habit:r.habit?.trim()})
}
function wizardBack(){
 rememberWizard();planner.step=Math.max(0,planner.step-1);render();window.scrollTo(0,0)
}
function ownWords(){
 rememberWizard();
 sheet('Мои приоритеты',form('myWords',`<label>Что хочешь успеть?<textarea name="words" maxlength="400" rows="4" required placeholder="Хочу поиграть в шахматы и заняться кодом. Есть 25 минут после 19:00.">${esc(planner.motto)}</textarea></label>`+
  note('На телефоне распознаю предмет, время, силы и направления. На следующем экране всё можно изменить.'),'Разобрать'))
}
function readPriorities(s){
 const w=planner,t=s.toLowerCase(),a=new Set();
 const subject=Object.keys(topicInfo).find(k=>({eng:/англ|english/,math:/матем|алгеб|геометр/,chess:/шахмат/,music:/музык|нотн/})[k].test(t));
 if(subject||/уч[иёе]|урок|дуолин|duoling/.test(t))a.add('duo');
 if(subject)w.subject=subject;
 if(/работ|проект|код|програм|дизайн|сайт|задач/.test(t))a.add('project');
 if(/питани|здоров|обед|меню|сон|погуля|прогул|завтрак/.test(t))a.add('health');
 if(/привыч|дневник|вейп|кури|запис|замет/.test(t))a.add('habit');
 if(a.size)w.areas=[...a];
 if(/мало сил|устал|сил мало|нет сил/.test(t))w.energy=0;
 if(/много сил|полон сил/.test(t))w.energy=2;
 if(/погуля|прогул/.test(t))w.health='walk';
 if(/не напомин|без напомин/.test(t))w.remind=false;
 const time=t.match(/(?:^|\s)([01]?\d|2[0-3]):([0-5]\d)/),m=t.match(/(\d{1,3})\s*мин/);
 if(time)w.time=time[1].padStart(2,'0')+':'+time[2];
 if(m)w.minutes=Math.min(240,Math.max(1,+m[1]));
 w.motto=s.trim();hide();render();
 if(a.size)toast('Проверь, что я выбрал');
 else toast('Выбери подходящее направление')
}
function makeDraft(w){
 const existing=calendarTasks(w.day);
 const busy=existing.filter(t=>t.state==='todo').map(t=>[timeInt(t.time),timeInt(t.time)+t.mins]);
 const available=w.energy===0?Math.min(w.minutes,10):w.minutes;
 let rest=available,minute=timeInt(w.time);
 let tasks=[],waiting=[];
 const queue=['duo','project','health','habit'].filter(k=>w.areas.includes(k));
 for(let kind of queue){
  const [title,detail]={
   duo:[topicInfo[w.subject]?.[0]||'Выбрать предмет','Один урок в Duolingo'],
   project:[w.work||'Мой проект','Один небольшой шаг'],
   health:({meal:['Продумать меню','Проверить продукты и бюджет'],walk:['Прогулка','Немного пройтись'],sleep:['Отметить сон','Как прошла ночь?']})[w.health||'meal'],
   habit:[w.habit||'Итоги дня','Короткая запись в дневнике']
  }[kind];
  if(existing.some(t=>t.state!=='skip'&&t.kind===kind&&taskTitle(t)===title)){
   waiting.push(title+' уже есть в плане');continue
  }
  const remaining=queue.length-queue.indexOf(kind)-1;
  let mins=Math.min(rest,kind==='duo'?(w.energy===0?5:10):kind==='habit'?5:kind==='health'?10:w.energy===2?60:30);
  if(remaining&&mins===rest&&rest>=10)mins=Math.max(5,Math.floor(rest/(remaining+1)/5)*5);
  if(!mins||(mins<5&&tasks.length)){waiting.push(title+' можно отложить');continue}
  if(tasks.length&&kind==='project'&&minute<19*60)minute=19*60;
  if(tasks.length&&kind==='habit'&&minute<20*60)minute=20*60;
  for(const [a,b] of busy.sort((x,y)=>x[0]-y[0]))if(minute<b&&minute+mins>a)minute=b+5;
  if(minute+mins>1440){waiting.push(title+' не помещается до полуночи');continue}
  const when=hhmm(minute);
  const allow=w.remind&&!tasks.length&&(kind!=='duo'||w.subject)&&notifyOK(w.day,when);
  tasks.push({id:uid(),day:w.day,time:when,kind,title,detail,subject:kind==='duo'?w.subject:'',
   route:kind==='health'?w.health:'',mins,remind:!!allow,state:'todo',pin:!tasks.length&&!nextTask(w.day)});
  rest-=mins;minute+=mins+5;
 }
 return {tasks,waiting}
}
function planPreview(){
 const w=planner;
 const mins=sum(w.items,'mins'),many=w.items.length>1;
 const headline=w.items.length?many?'Сначала '+taskTitle(w.items[0]).toLocaleLowerCase('ru')+', потом '+(w.items[1].kind==='project'?'проект':taskTitle(w.items[1]).toLocaleLowerCase('ru'))+'?':'Начнём с одного дела?':'Оставим место для отдыха?';
 return `<div class="wizard-intro">
  <div class="flex"><h1>${mins} мин</h1>${note(effortNames[w.energy])}${tagText('Риф')}</div>${reef('welcome','medium-pet',true)}</div>
  <h3 class="suggestion">${esc(headline)}</h3>
  ${w.items.map((t,i)=>`<button type="button" class="preview ${!i?'focus-cover':''}" data-act="draftTask:${i}">
  ${!i?coverWaves():''}<span class="split">${tagText(t.time+'　 /　 '+(t.kind==='duo'?'Duolingo':areas[t.kind][1]))}${ic('edit')}</span>
  <b>${esc(taskTitle(t))}</b><span>${t.kind==='duo'?'1 урок · ':''}${t.mins} мин</span>
  <small>${ic(t.remind?'bell':'clock')} ${t.remind?'Напомнит Риф':'Без уведомления'}</small></button>`).join('')}
  ${w.waiting.map(t=>note(esc(t))).join('')}
  ${w.energy===0?note('Сил мало, поэтому оставил до 10 минут.'):''}
  ${w.remind&&w.items.length&&!w.items.some(t=>t.remind)?note(!w.subject&&w.areas.includes('duo')?'Выбери предмет позже, чтобы поставить напоминание.':'Время прошло или попадает в тихие часы. Измени время для напоминания.'):''}
  <div class="plan-total"><div class="split"><span>Распределено</span><b>${mins} из ${w.minutes} минут</b></div>
  <div class="segments">${w.items.map(t=>`<i style="width:${100*t.mins/w.minutes}%"></i>`).join('')}</div></div>
  <div class="wizard-end">${btn('acceptDay',w.items.length?(w.day===today()?'Принять на сегодня':'Добавить в план'):'Продолжить без новых дел','full action')}${btn('wizardBack','Изменить','full text-button')}</div>`
}
function finishWizard(skipped=false){
 const w=planner;
 if(!w)return;
 rememberWizard();
 if(w.initial&&w.name){
  const duplicate=db.users.find(u=>u!==p&&u.name.toLocaleLowerCase()===w.name.toLocaleLowerCase());
  if(duplicate)return toast('Профиль с таким именем уже есть');
  p.name=w.name
 }
 if(!skipped){
  if(w.items.some(t=>t.remind&&!notifyOK(t.day,t.time)))return toast('Время напоминания прошло. Измени его в карточке.');
  const at=w.items.filter(t=>t.pin)[0];
  if(at)calendarTasks(w.day).forEach(t=>t.pin=false);
  p.tasks.push(...w.items);
  p.routine={areas:w.areas,minutes:w.minutes,energy:w.energy,time:w.time,remind:w.remind,work:w.work};
  p.dayPlans[w.day]={energy:w.energy,budget:w.minutes};
  if(w.initial){
   p.trackers=['food','sleep',w.areas.includes('habit')||!w.areas.includes('duo')?'habits':'study'];
  }
 }
 if(!db.users.includes(p))db.users.push(p);
 db.active=p.id;p.ready3=true;p.guide21=true;p.setup23=true;
 const needsPermission=!skipped&&w.items.some(taskAlert)&&!Ritm.allowed();
 const target=w.initial?'today':'agenda';
 planner=null;date=w.day;
 if(!save())return;
 go(target);
 if(needsPermission)Ritm.permit();
 if(!skipped&&w.items.length)reactReef();
}
function wizardClick(act,id){
 if(!planner)return false;
 const w=planner;
 switch(act){
 case 'area':
  rememberWizard();
  w.areas=w.areas.includes(id)?w.areas.filter(x=>x!==id):w.areas.concat(id);render();break;
 case 'ownWords':ownWords();break;
 case 'wizardNext':
  if(!w.areas.length)return toast('Выбери направление или нажми «Позже»');
  rememberWizard();w.step=1;render();scrollTo(0,0);break;
 case 'subject':{
  rememberWizard();const y=window.scrollY;w.subject=id==='none'?'':id;render();scrollTo(0,y);break}
 case 'wizardBack':wizardBack();break;
 case 'later':if(w.initial)finishWizard(true);else{planner=null;render()}break;
 case 'draftTask':taskEditor(w.items[+id],+id);break;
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
  const result=makeDraft(planner);
  planner.step=2;planner.items=result.tasks;planner.waiting=result.waiting;render();scrollTo(0,0);break}
 default:return false;
 }
 return true
}
document.addEventListener('input',e=>{if(e.target.closest('#planPrefs,#taskEdit,#noteEdit'))updateQuietInfo()});
function scheduledLessonDays(){
 return [...new Set(p.tasks.filter(t=>t.kind==='duo'&&t.subject&&t.day>=today()).map(t=>t.day))].sort().join(',')
}
function agendaPage(){
 const start=shift(date,-((new Date(date+'T12:00').getDay()+6)%7));
 const tasks=calendarTasks(date),focus=nextTask(date);
 const reminders=p.notes.filter(t=>t.reminder?.slice(0,10)===date);
 const scheduled=p.reminders.filter(t=>t.on&&!(t.type===19&&tasks.some(t=>t.kind==='duo'&&t.subject))&&t.days.includes(String(new Date(date+'T12:00').getDay()||7)));
 const dateNav=`<div class="split week-title">${dayLink(prettyDate(date,{month:'long',year:'numeric'}).replace(/ г\.$/,''))}
  <div class="row">${icon('moveDay:-7','prev','Неделей раньше')}${icon('moveDay:7','arrow','Неделей позже')}</div></div>
  <div class="week-strip">${week.map((label,i)=>{
   const s=shift(start,i),has=calendarTasks(s).length||p.notes.some(t=>t.day===s||t.reminder?.startsWith(s))||p.visits.some(t=>t.when.startsWith(s));
   return `<button type="button" class="${s===date?'picked':''} ${s===today()?'real-day':''}" data-act="setDay:${s}" aria-label="${prettyDate(s)}" aria-pressed="${s===date}">${label}<b>${+s.slice(-2)}</b><i class="${has?'event-dot':''}"></i></button>`
  }).join('')}</div>`;
 const slots=tasks.map(t=>({time:t.time,html:taskCard(t,t===focus)}));
 for(let entry of reminders)slots.push({time:entry.reminder.slice(11),html:rows(selectionRow('note:'+entry.id,'lock',entry.title||'Личная заметка',entry.reminder.slice(11)+' · Заметка','purple'))});
 for(let v of p.visits.filter(t=>t.when.startsWith(date)))slots.push({time:v.when.slice(11),html:rows(selectionRow('visit:'+v.id,'health',v.title,v.when.slice(11)+(v.done?' · Завершён':' · Визит')))});
 const body=slots.sort((a,b)=>a.time.localeCompare(b.time)).map(t=>t.html).join('');
 return dateNav+miniTitle(isToday()?'Сегодня':prettyDate(date,{day:'numeric',month:'long'}),tasks.length?`<small>${tasks.filter(t=>t.state==='done').length} из ${tasks.length} готово</small>`:'')+
  (body||`<div class="empty-day">${reef('study','medium-pet',true)}<h3>День свободен</h3>${note(date<today()?'В этот день дел не было.':'Сколько времени оставим для себя?')}</div>`)+
  (date>=today()?btn('buildDay',ic('wave')+' Собрать день с Рифом',body?'outline full center row':'action full'):'')+
  btn('addPlan',ic('plus')+' Добавить в план','full row center ghost')+
  miniTitle('Повторять',icon('alerts','tune','Все напоминания'))+
  rows(scheduled.length?scheduled.map(r=>selectionRow('alarm:'+p.reminders.indexOf(r),'repeat',r.name||remNames[r.type]||'Напоминание',r.time+(inQuiet(r.time)?' · Тихие часы':''),'purple')).join(''):selectionRow('alerts','bell','Настроить напоминания','Дни недели и тихие часы','purple'))+
  btn('go:study','Учёба и таймер','full')+
  (!isToday()?btn('today','Вернуться к сегодняшнему дню','full text-button'):'')
}
function taskCard(t,focus=false){
 const active=t.state==='todo';
 return `<button type="button" class="plan-card ${focus?'primary-task':''} ${active?'':'archived-task'}" data-act="task:${t.id}">
  <span class="row">${dot(active?taskGlyph(t):t.state==='done'?'ok':'x',active?(focus?'mint':'purple'):'mint')}<b class="flex">${esc(taskTitle(t))}</b>${ic('more')}</span>
  <span class="task-detail">${esc(t.detail||areas[t.kind]?.[1]||'Личное дело')}</span>
  <small class="row">${ic('clock')}${esc(t.time)}　/　${t.mins} мин ${taskAlert(t)?ic('bell'):''}<strong class="flex">${active?focus?'Фокус дня':'':t.state==='done'?'Готово':'Пропуск'}</strong></small>
 </button>`
}
function addPlan(){
 sheet('Добавить в план',rows(selectionRow('buildDay','wave','Собрать день с Рифом','По времени и силам')+
 selectionRow('duo','headphones','Урок Duolingo','Выбрать предмет по настроению','purple')+
 selectionRow('newTask:project','code','Проект или работа')+
 selectionRow('newTask:other','calendar','Личное дело','Время, длительность и напоминание','purple')+
 selectionRow('noteRemind','edit','Заметка с напоминанием')+
 selectionRow('visit','health','Визит к специалисту','', 'amber')+
 selectionRow('alarm','repeat','Повторяющееся напоминание')))
}
function chooseSubject(id){
 sheet('Урок Duolingo',`<div class="wizard-intro"><div class="flex"><h2>На что тянет?</h2>${note('Выбор только на этот день.')}</div>${reef('study','small-pet')}</div>`+
  topicsGrid(findTask(id)?.subject||'','pickDuo')+
  note('Открою Duolingo. Выбери курс в самом приложении и потом вернись за отметкой.'));
 $('sheet').dataset.changeSubject=id||''
}
function duoEdit(subject){
 const old=findTask($('sheet').dataset.changeSubject);
 const t=old?{...old}:{kind:'duo',time:soonest(date,p.routine.time),day:date,mins:10};
 if(!t.subject&&t.day>=today()){
  t.time=soonest(t.day,t.time);t.remind=notifyOK(t.day,t.time)&&(old?p.routine.remind:true)
 }
 taskEditor({...t,subject,title:topicInfo[subject][0],detail:'Один урок в Duolingo'})
}
function taskEditor(t,index){
 const editing=!!t.id&&index==null,duo=t.kind==='duo';
 let start=t.day||date,time=t.time||soonest(start,p.routine.time);
 const notify=t.remind??notifyOK(start,time);
 sheet(index!=null?'Изменить шаг':editing?'Изменить дело':duo?'Урок Duolingo':'Новое дело',
  form('taskEdit',
   (duo?`<label>Предмет<select name="subject">${Object.entries(topicInfo).map(([id,[label]])=>choose(id,label,t.subject)).join('')}</select></label>`:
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
  time:r.time,detail:r.detail.trim(),title:duo?topicInfo[r.subject][0]:r.title.trim(),
  subject:r.subject||t.subject||'',mins:+r.mins,remind:!!r.remind,pin:!!r.pin};
 if(!validDate(updated.day))return toast('Проверь дату');
 if(updated.remind&&!notifyOK(updated.day,updated.time))return toast('Выбери другое время или отключи напоминание');
 const other=(index!=null?planner.items:p.tasks).filter(item=>item.id!==t.id&&item.day===updated.day);
 if(index!=null&&sum(other,'mins')+updated.mins>planner.minutes)return toast('План длиннее доступного времени');
 const start=timeInt(updated.time);
 if(start+updated.mins>1440)return toast('Поставь начало пораньше или сократи время');
 const clash=other.find(item=>item.state==='todo'&&timeInt(item.time)<start+updated.mins&&timeInt(item.time)+item.mins>start);
 if(clash&&!confirm('Совпадает с «'+taskTitle(clash)+'». Оставить оба дела?'))return;
 if(updated.pin)other.forEach(item=>item.pin=false);
 if(index!=null){planner.items[index]=updated;hide();render();return}
 if(t.id)p.tasks[p.tasks.findIndex(item=>item.id===t.id)]=updated;
 else p.tasks.push(updated);
 if(t.chatText){delete updated.chatText;p.messages.push({date,mine:true,text:t.chatText},{date,text:'В плане · '+taskTitle(updated)+' · '+stamp(updated.day)+' в '+updated.time});draft=''}
 date=updated.day;done('План сохранён');
 if(tab!=='today'||date!==today())go('agenda');
 if(taskAlert(updated)&&!Ritm.allowed())Ritm.permit()
}
function showTask(t){
 if(!t)return;
 const active=t.state==='todo',duo=t.kind==='duo',current=t.day===today();
 const intro=`<div class="task-brief">${reef(duo?'study':active?'welcome':'joy','small-pet',true)}
  <div class="flex">${tagText(duo?'Duolingo':'В плане')}<h3>${esc(taskTitle(t))}</h3>
  ${note(stamp(t.day)+' · '+t.time+' · '+t.mins+' мин')}</div></div>`;
 const change=duo&&active?btn('duo:'+t.id,'Выбрать другой предмет','ghost full'):'';
 const first=duo?(t.subject?'Открыть Duolingo':'Выбрать предмет'):t.kind==='health'||t.kind==='habit'?'Перейти к делу':'Запустить таймер';
 sheet(active?'Дело на день':t.state==='done'?'Готово':'Пропуск',intro+note(esc(t.detail))+
  (active?(current?btn('startTask:'+t.id,first,'full action'):'')+change+
   (t.day<=today()?btn('completeTask:'+t.id,duo?'Отметить урок':'Отметить готовым','full outline'):'')+
   (duo?note('Откроется приложение или сайт Duolingo. Выбери там нужный курс. Подтверди результат вручную.'):'')+
   btn('editTask:'+t.id,'Изменить дело','full')+
   (current?btn('snoozeTask:'+t.id,'Напомнить через 15 минут','full'):'')+
   btn('tomorrowTask:'+t.id,'Перенести на завтра','full')+
   btn('taskSkip:'+t.id,'Пропустить','full ghost'):
   note(t.logged?'Учтено '+fmt(t.logged)+' мин':'')+btn('reopenTask:'+t.id,'Вернуть в план','full')+btn('deleteTask:'+t.id,'Удалить','ghost full')))
}
function startTask(t){
 if(!t||t.state!=='todo'||t.day!==today())return;
 if(t.kind==='duo'){
  if(!t.subject)return chooseSubject(t.id);
  if(!Ritm.duolingo)return toast('Открыть Duolingo можно в Android');
  p.returnLesson={id:t.id,at:Date.now()};
  if(!save())return;
  hide();Ritm.duolingo();return
 }
 if(t.kind==='habit')return noteEditor(undefined,false,t);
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
function completionPanel(t,returning=false){
 if(!t||t.state!=='todo'||t.day>today())return;
 const duo=t.kind==='duo',f=p.focus?.task===t.id?p.focus:null;
 if(duo&&!t.subject)return chooseSubject(t.id);
 const already=duo?(getDay(t.day).study?.[t.subject]||0):0;
 const actual=f?Math.floor(Math.max(0,Math.min(f.duration*60000,f.paused??(Date.now()-f.start)))/60000):'';
 sheet(returning?'Как прошёл урок?':'Отметить результат',
  `<div class="task-brief">${reef('listen','small-pet')}<div><h3>${esc(taskTitle(t))}</h3>${note(stamp(t.day)+' · В плане '+t.mins+' мин')}</div></div>`+
  (already?note('За этот день уже записано '+fmt(already)+' мин. Если это тот же урок, оставь поле пустым.'):'')+
  form('finishTask',fld('mins','Сколько минут добавить?',actual,'number','min="0" max="720" placeholder="Только отметка без минут"')+
   fld('detail','Что получилось?','','text','maxlength="200" placeholder="Необязательно"'),duo?'Урок пройден':'Готово')+
  btn('hide',returning?'Пока не проходил':'Отмена','full ghost'));
 $('finishTask').taskId=t.id
}
function finishTask(t,mins=0,detail=''){
 if(!t||t.state!=='todo'||t.day>today())return;
 const d=day(t.day);
 if(t.kind==='duo'&&t.subject&&mins){
  if(courseMins(d)+mins>1440)return toast('Проверь минуты за день');
  addLessonMinutes(d,t.subject,mins,t.id);
 }
 t.state='done';t.finished=secondsNow();t.logged=mins;t.result=detail.trim();
 if(p.focus?.task===t.id)delete p.focus;
 if(p.returnLesson?.id===t.id)delete p.returnLesson;
 done('Готово · '+taskTitle(t));reactReef()
}
function addLessonMinutes(d,topic,amount,source){
 d.study[topic]=(d.study[topic]||0)+amount;
 (d.lessons??=[]).push({id:uid(),topic,amount,source,time:secondsNow(),at:Date.now()})
}
function revertLesson(t){
 const d=getDay(t.day);
 const entry=d.lessons?.find(x=>x.source===t.id);
 if(entry){
  if(!confirm('Убрать и '+entry.amount+' мин этого урока из дневника? Если нажать «Отмена», минуты сохранятся.')){
   entry.source='saved'
  }else{
   d.study[entry.topic]=Math.max(0,(d.study[entry.topic]||0)-entry.amount);
   d.lessons=d.lessons.filter(x=>x!==entry)
  }
 }
 t.logged=0;delete t.finished;delete t.result
}
function focusTitle(){
 return p.focus?.title||p.studies.find(h=>h.id===p.focus?.id)?.name||'Фокус'
}
function focusPanel(){
 const f=p.focus;if(!f)return;
 const paused=f.paused!=null;
 sheet('Фокус',`<div class="center">${reef('study','medium-pet',true)}</div><h3>${esc(focusTitle())}</h3>
  <div id="clockSheet" class="big"></div>`+
  (paused||f.end>Date.now()?btn('pauseFocus',paused?'Продолжить':'Пауза','full action'):'')+
  btn('finish','Завершить и записать','full outline')+btn('cancelFocus','Отменить таймер','full ghost'));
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
function finishFocus(){
 const f=p.focus;
 if(!f)return;
 if(f.task&&findTask(f.task))return completionPanel(findTask(f.task));
 const mins=Math.min(f.duration,Math.floor((f.paused??(Date.now()-f.start))/60000));
 if(mins<1)return toast('Прошло меньше минуты');
 const d=day(f.date);
 if(!f.id||courseMins(d)+mins>1440)return toast('Проверь минуты за день');
 const duplicate=d.lessons?.some(x=>x.topic===f.id&&x.at>=f.start);
 if(duplicate&&!confirm('Во время таймера уже были записи по этому предмету. Добавить ещё '+mins+' мин?'))return;
 addLessonMinutes(d,f.id,mins,'timer');delete p.focus;done('Записано '+mins+' мин за '+stamp(f.date));reactReef()
}
function planClick(act,id){
 const t=findTask(id);
 if(p.focus?.task&&t&&p.focus.task===id&&['editTask','snoozeTask','tomorrowTask','taskSkip','deleteTask'].includes(act)){
  toast('Сначала заверши таймер');return true
 }
 switch(act){
 case 'buildDay':startWizard(date);break;
 case 'setDay':date=id;render();break;
 case 'addPlan':addPlan();break;
 case 'newTask':taskEditor({kind:id});break;
 case 'task':showTask(t);break;
 case 'editTask':taskEditor(t);break;
 case 'duo':chooseSubject(id);break;
 case 'pickDuo':duoEdit(id);break;
 case 'startTask':startTask(t);break;
 case 'completeTask':completionPanel(t);break;
 case 'taskSkip':t.state='skip';done('Пропустили без штрафа');break;
 case 'reopenTask':revertLesson(t);t.state='todo';done();break;
 case 'snoozeTask':{
  const when=new Date(Date.now()+15*60000),time=when.toTimeString().slice(0,5);
  if(inQuiet(time)){toast('Начинаются тихие часы. Измени время вручную.');break}
  t.day=iso(when);t.time=time;t.remind=true;done('Напоминание на '+time);
  if(!Ritm.allowed())Ritm.permit();break}
 case 'tomorrowTask':t.day=shift(today(),1);t.pin=false;done('Перенесено на завтра');break;
 case 'deleteTask':if(confirm('Удалить дело «'+taskTitle(t)+'»?')){revertLesson(t);p.tasks=p.tasks.filter(v=>v!==t);done('Дело удалено')}break;
 case 'dropDraft':planner.items.splice(+id,1);hide();render();break;
 case 'focusPanel':focusPanel();break;
 case 'pauseFocus':pauseFocus();break;
 case 'cancelFocus':if(confirm('Отменить таймер без записи?')){delete p.focus;done()}break;
 case 'finish':finishFocus();break;
 default:return false;
 }
 return true
}
function planReminders(list){
 for(let t of p.tasks){
  if(!taskAlert(t))continue;
  const type=t.kind==='duo'?(p.privateDuo?18:topicInfo[t.subject]?.[2]||18):15;
  list.push({type,date:t.day,time:t.time})
 }
 for(let n of p.notes){
  if(n.reminder&&notifyOK(n.reminder.slice(0,10),n.reminder.slice(11)))list.push({type:16,date:n.reminder.slice(0,10),time:n.reminder.slice(11)})
 }
 for(const item of list)if(item.type!==6){item.quietStart=p.quiet[0];item.quietEnd=p.quiet[1]}
}
function handleNotice(type){
 if(type<11)return false;
 const now=Date.now();date=today();
 if(type===19){
  go('agenda');
  const pendingLesson=calendarTasks(date).find(t=>t.kind==='duo'&&t.state==='todo');
  if(pendingLesson?.subject)showTask(pendingLesson);
  else chooseSubject(pendingLesson?.id);
  return true
 }
 if(type===16){
  go('journal');
  const due=p.notes.filter(n=>n.reminder&&+new Date(n.reminder)<=now&&now-new Date(n.reminder)<4*3600000);
  if(due.length===1)noteEditor(due[0]);
  else if(due.length)sheet('Напоминания',rows(due.map(n=>selectionRow('note:'+n.id,'lock',n.title,n.reminder.slice(11))).join('')));
  return true
 }
 go('agenda');
 const tasks=calendarTasks(date).filter(t=>t.state==='todo'&&t.remind&&t.time<=secondsNow()&&
  (type===15?t.kind!=='duo':type===18?t.kind==='duo':topicInfo[t.subject]?.[2]===type));
 if(tasks.length)showTask(tasks[tasks.length-1]);
 return true
}
