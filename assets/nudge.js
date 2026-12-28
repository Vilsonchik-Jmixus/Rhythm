'use strict';

// A review belongs to one local profile, task and day. An incoming Android
// intent may select a review but cannot start, change or log anything by itself.
function moodOccurrence(r,day){
 if(r?.type!==19||!r.id||!repeatsOn(r,day)||day<today())return null;
 const plan=scheduleSignal(r);
 if(!plan.days.includes(String(new Date(day+'T12:00').getDay()||7))||plan.skip.split(',').includes(day))return null;
 return {kind:'duo',subject:'',title:'Выбрать предмет',detail:'Один урок в Duolingo',time:r.time,day,mins:10,
  state:'todo',remind:true,id:'mood'+r.id,projected:true,repeatId:r.id,repeatDay:day}
}
function nudgeTarget(id,s=today()){
 const task=planItem(id,s);
 if(task)return task;
 const rule=p.reminders.find(r=>r.type===19&&id==='mood'+r.id);
 return moodOccurrence(rule,s)
}
function acknowledgeTask(t){
 if(!t||!Ritm.reviewedNotice)return;
 const at=taskStamp(t);
 if(!t.projected&&t.id&&at<=Date.now())Ritm.reviewedNotice(t.id,at);
 if(t.repeatId){
  const rule=p.reminders.find(r=>r.id===t.repeatId);
  if(rule&&(!t.repeatDay||t.repeatDay===t.day))Ritm.reviewedNotice(t.repeatId,wallStamp(t.day,rule.time))
 }
}
function nudgeAllowed(t,checkFocus=true){
 if(!t||t.day!==today()||t.state!=='todo'){staleReminder();return false}
 if(checkFocus&&p.focus?.task===t.id){toast('Сначала заверши таймер');return false}
 return true
}
function dailyChoices(t){
 if(!t||t.day!==today()||t.state!=='todo'||p.focus?.task===t.id)return '';
 const later=taskStamp(t)>Date.now();
 const skip=t.projected?t.subject?'repeatSkip:'+t.repeatId:'skipMood:'+t.id:'taskSkip:'+t.id;
 return `<div class="later-choices">${btn('snoozeTask:'+t.id,later?'+15 мин':'Через 15 мин')+btn('laterHour:'+t.id,later?'+1 час':'Через час')+btn(skip,'Пропустить')}</div>`
}
function nudgeBlocks(t){
 const list=plannedTasks(t.day).filter(x=>x.id!==t.id&&x.state==='todo').map(x=>[timeInt(x.time),timeInt(x.time)+x.mins]);
 const active=p.focus;
 if(t.day===today()&&active&&active.task!==t.id&&active.paused==null&&active.end>Date.now()){
  const start=timeInt(secondsNow());
  list.push([start,start+Math.ceil((active.end-Date.now())/60000)])
 }
 return [...list,...reservedVisits(t.day),...reservedHours(t.day)]
}
function timeProblem(t,at,blocks){
 const when=new Date(at),time=when.toTimeString().slice(0,5),start=timeInt(time);
 if(!Number.isFinite(at)||at<=Date.now())return 'Это время уже прошло.';
 if(iso(when)!==t.day||start+t.mins>1440||iso(new Date(at+t.mins*60000-1))!==t.day)return 'Дело выйдет за полночь.';
 if(inQuiet(time))return 'В это время у тебя тихие часы.';
 if(blocks.some(([a,b])=>start<b&&a<start+t.mins))return 'Это время уже занято.';
 return ''
}
function nudgeTime(t,mins,fromNow=false){
 const baseline=fromNow?Date.now():Math.max(Date.now(),taskStamp(t));
 return baseline+mins*60000
}
function nextNudge(t,at,blocks){
 const first=Math.ceil(at/60000)*60000;
 for(let time=first;time<first+26*3600000&&iso(new Date(time))===t.day;time+=60000){
  if(!timeProblem(t,time,blocks))return time
 }
 return 0
}
function nudgeIntro(t,subtitle){
 return `<div class="task-brief"><div class="flex">${tagText((t.day===today()?'Сегодня':stamp(t.day))+' · '+t.time)}<h3>${esc(taskTitle(t))}</h3>${note(subtitle)}</div>${reef(t.kind==='duo'?'study':'welcome','small-pet',true)}</div>`
}
function nudgeReview(t,mode=2,options={}){
 if(!nudgeAllowed(t,mode!==1))return;
 const request={profile:p.id,id:t.id,at:taskStamp(t),subject:t.subject||'',day:t.day,mode,...options};
 const detail=t.repeatId?'Изменится только этот день. Расписание останется прежним.':'';
 if(mode===1){
  const open=t.kind==='duo'?'Открыть Duolingo':['health','habit'].includes(t.kind)?'Перейти к делу':'Запустить таймер';
  sheet('Начнём?',nudgeIntro(t,taskLength(t))+
    btn('confirmAction',open,'action full')+(t.kind==='duo'?btn('chooseAction','Другой предмет сегодня','outline full'):'')+btn('hide','Отмена','text-button full'))
 }else if(mode===3){
  sheet('Пропустить сегодня?',nudgeIntro(t,'Я больше не напомню об этом деле сегодня.')+
   (detail?note(detail):'')+btn('confirmAction','Пропустить сегодня','action full')+btn('hide','Оставить как есть','ghost full'))
 }else{
  const at=options.time||nudgeTime(t,options.mins||60,options.fromNow),blocks=nudgeBlocks(t);
  const issue=timeProblem(t,at,blocks);
  const alternative=issue?nextNudge(t,at,blocks):at;
  const clock=alternative?new Date(alternative).toTimeString().slice(0,5):'';
  const notice=issue?issue+(alternative?' Ближайшее свободное время — '+clock+'.':' Выбери другое время сегодня или оставь всё как есть.'):
   'Напомню в '+clock+'.';
  request.proposed=alternative;request.clock=clock;
  sheet('Перенести напоминание?',nudgeIntro(t,notice)+form('laterReview',
   fld('when','Сегодня в',clock,'time')+ (detail?note(detail):'')+
   (!Ritm.allowed()?note('Для уведомления понадобится разрешение Android.'):'')+
   '<p class="muted" role="status" id="laterStatus"></p>','Перенести')+
   btn('hide','Оставить как есть','text-button full'))
 }
 $('sheet').signalRequest=request
}
function readNudge(){
 const r=$('sheet').signalRequest;
 if(!r||r.profile!==p.id||r.day!==today()){staleReminder();return null}
 const task=nudgeTarget(r.id,r.day);
 if(!task||taskStamp(task)!==r.at||(task.subject||'')!==r.subject||
    r.due&&(!task.remind||taskStamp(task)!==r.due||Date.now()-r.due>=10800000||r.due>Date.now()||inQuiet(task.time))){
  staleReminder();return null
 }
 return nudgeAllowed(task,r.mode!==1)?{r,task}:null
}
function commitNudge(t,stamp,source){
 if(!nudgeAllowed(t))return;
 const when=new Date(stamp),time=when.toTimeString().slice(0,5);
 const problem=timeProblem(t,stamp,nudgeBlocks(t));
 if(problem){
  if($('laterStatus'))$('laterStatus').textContent=problem+' Укажи другое время.';
  else nudgeReview(t,2,{time:stamp,source});
  return
 }
 acknowledgeTask(t);
 const saved=materializeRepeat(t);
 saved.time=time;saved.remind=true;saved.snoozeAt=stamp;
 if(source&&draft.trim()===source){draft='';transcript=false}
 if(!done('Новое напоминание · '+time))return;
 if(source){date=today();go('agenda')}
 if(!Ritm.allowed())Ritm.permit()
}
function submitNudge(time){
 const pair=readNudge();if(!pair)return;
 const {r,task}=pair;
 if(r.mode!==2||!time)return;
 const same=time===r.clock;
 if(!same&&!wallExists(task.day,time)){$('laterStatus').textContent='Такого времени нет на часах. Выбери другое.';return}
 commitNudge(task,same?r.proposed:wallStamp(task.day,time),r.source)
}
function completeNudge(change){
 const pair=readNudge();if(!pair)return;
 const {r,task}=pair;
 if(r.mode===3){
  acknowledgeTask(task);
  const saved=materializeRepeat(task);saved.state='skip';
  if(r.source&&draft.trim()===r.source){draft='';transcript=false}
  if(done('Сегодня пропускаем')&&r.source){date=today();go('agenda')}
  return
 }
 if(r.mode!==1)return;
 if(task.projected){
  const rule=p.reminders.find(x=>x.id===task.repeatId);
  if(!rule)return staleReminder();
  if(!task.subject)return chooseSubject(task.id,true);
  $('sheet').repeatInfo={id:rule.id,day:task.day,time:rule.time,fromNotice:true,topic:rule.subject};
  if(change)chooseForRepeat(rule.id);else repeatLaunch(rule.id);
 }else if(change&&task.kind==='duo')chooseSubject(task.id,true);
 else startTask(task)
}
function nudgeClick(act,id){
 switch(act){
 case 'snoozeTask':case 'laterHour':{
  const item=nudgeTarget(id);
  if(nudgeAllowed(item))commitNudge(item,nudgeTime(item,act==='laterHour'?60:15));break}
 case 'skipMood':{
  const item=nudgeTarget(id);
  if(nudgeAllowed(item)){
   acknowledgeTask(item);materializeRepeat(item).state='skip';done('Пропустили только сегодня')
  }break}
 case 'pickChange':openChangeDay(changeDayIntent(draft.trim()),id);break;
 case 'confirmAction':completeNudge(false);break;
 case 'chooseAction':completeNudge(true);break;
 default:return false;
 }
 return true
}
function actionNotice(type,ref,due,action){
 if(!ref||!due||![1,2,3].includes(action)||![11,12,13,14,15,18,19].includes(type))return false;
 const record=p.reminders.find(r=>r.id===ref&&[7,19].includes(r.type));
 const item=record?record.type===19?moodOccurrence(record,today()):scheduledLessons(today()).find(t=>t.repeatId===ref):findTask(ref);
 if(!item||item.day!==today()||!item.remind||item.state!=='todo'||taskStamp(item)!==due||
  due>Date.now()||Date.now()-due>=10800000||inQuiet(item.time)||signalKind(item)!==type){
  staleReminder();return true
 }
 go('agenda');
 nudgeReview(item,action,{due,fromNow:true});
 return true
}
function signalKind(t){
 return t.kind==='duo'?(!t.subject?19:p.privateDuo?18:topicInfo[t.subject]?.[2]||18):15
}

// Handle explicit moves separately from requests to create new reminders.
// Only today's pending items are eligible. Resolve competing items in the UI.
function changeDayIntent(text){
 if(!text||text.length>180||p.noLocal)return null;
 const plain=foodName(text).replace(/^риф[\s,!]+/,'').replace(/^пожалуйста[\s,!]+/,'').replace(/[.!]+$/,'').trim();
 if(/[?«»"“”]|(?:^|\s)(?:вчера|завтра|послезавтра|позавчера|если|не |кажд[а-я]*|ежедневно|навсегда|по будням|по выходным|на неделю|на месяц|на выходные)(?:\s|$)/.test(plain))return null;
 const line=plain.replace(/(?:^| )сегодня(?![а-я])/g,' ').replace(/[,!]+/g,' ').replace(/\s+/g,' ').trim();
 const skip=line.match(/^(?:я )?(?:пропущу|пропусти|пропустим|пропускаю)(?: (.+))?$/);
 const delay=line.match(/^(?:перенеси|отложи|сдвинь|давай перенесем|давай отложим)(?: (.+?))? (?:на|до|в|через) (.+)$/);
 if(!skip&&!delay)return null;
 const what=(skip?.[1]||delay?.[1]||'').replace(/^(?:мне |мо[йею] |напоминание (?:про |об? )?)/,'');
 const subject=reminderSubject(what);
 const category=subject||/^(?:предмет|дуолинго|duolingo|учебу|занятие|урок)$/.test(what)?'duo':
  /^(?:работу|проект|код|программирование)$/.test(what)?'project':'';
 let minutes=0,clock='';
 if(delay){
  const time=planNumerals(delay[2]).trim();
  const amount=time.match(/^(\d{1,3})\s*мин(?:ут[а-я]*)?$/);
  if(amount)minutes=+amount[1];
  else if(/^(?:час с половиной|полтора часа)$/.test(delay[2]))minutes=90;
  else{
   const fixed=reminderParts('Напомни в '+delay[2]);
   if(!fixed.time||fixed.error||fixed.repeat||fixed.title)return null;
   clock=fixed.time
  }
  if(!clock&&(!minutes||minutes>720))return null
 }
 const list=plannedTasks(today()).filter(t=>t.state==='todo'&&p.focus?.task!==t.id&&p.returnLesson?.id!==t.id&&(
  subject?t.kind==='duo'&&t.subject===subject:category?t.kind===category:!what||/^(?:дело|задачу|напоминание)$/.test(what)||foodName(taskTitle(t))===what
 ));
 return {source:text,mode:skip?3:2,minutes,clock,list,fromNow:/(?:^| )через /.test(line)}
}
function openChangeDay(request,id){
 if(!request)return;
 const {mode,source,minutes,clock,fromNow,list}=request;
 if(!list.length)return sheet('Проверим план?',note('На сегодня не нашёл такого незавершённого дела. Ничего не изменилось.')+
  btn('main:agenda','Открыть план','action full')+btn('hide','Вернуться в чат','ghost full'));
 if(!id&&list.length>1){
  sheet(mode===3?'Что пропустим сегодня?':'Что перенести?',
   rows(list.map(t=>selectionRow('pickChange:'+t.id,taskGlyph(t),taskTitle(t),t.time+' · '+taskLength(t))).join(''))+
   btn('hide','Вернуться в чат','ghost full'));
  return
 }
 const item=id?list.find(t=>t.id===id):list[0];
 if(!item)return staleReminder();
 const time=clock?wallExists(item.day,clock)?wallStamp(item.day,clock):0:undefined;
 if(clock&&!time)return toast('Такого времени сегодня нет на часах. Выбери другое.');
 nudgeReview(item,mode,{mins:minutes,time,fromNow,source})
}
