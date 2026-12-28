'use strict';

// Android receives only identifiers and scheduling fields. The name of a
// personal reminder is looked up after the profile has been unlocked.
function scheduleIds(user){
 let changed=false;
 const used=new Set();
 for(const entry of user.reminders){
  if(entry.type!==7&&entry.type!==19)continue;
  if(!/^[a-z0-9]{5,40}$/.test(entry.id||'')||used.has(entry.id)){
   entry.id=uid();changed=true
  }
  used.add(entry.id)
 }
 return changed
}
function scheduleSubject(r){
 return r?.type===7&&Object.hasOwn(topicInfo,r.subject)?r.subject:''
}
function scheduleSignal(r){
 const topic=scheduleSubject(r);
 const type=topic?p.privateDuo?18:topicInfo[topic][2]:r.type;
 const days=r.type===19?[...r.days].filter(day=>!p.reminders.some(x=>x.on&&scheduleSubject(x)&&x.days.includes(day))).join(''):r.days;
 return {type,time:r.time,days,skip:repeatSkips(r),...([7,19].includes(r.type)?{ref:r.id}:{})}
}
function studySchedules(){
 const existing=p.reminders.filter(r=>scheduleSubject(r));
 const defaults=p.reminders.filter(r=>[19,2,3].includes(r.type));
 return note('По настроению Риф предложит выбрать курс в дни без урока. Для конкретного предмета задай своё расписание.')+
  rows([...existing,...defaults].map(r=>selectionRow('alarm:'+p.reminders.indexOf(r),r.type===19?'headphones':topicInfo[scheduleSubject(r)]?.[1]||'bell',
   reminderName(r),r.on?reminderLabel(r):'Выключено',r.on?'mint':'purple')).join(''))+
  btn('weeklyCourse',ic('plus')+' По дням недели','full center row outline')
}
function weeklyCourse(subject){
 const label=topicInfo[subject]?.[0];
 if(!label){
  return sheet('Урок по расписанию',note('Какой предмет предложить? Ты сможешь поменять его на один день.')+
   topicsGrid('','weeklyCourse')+btn('alarm:'+p.reminders.findIndex(r=>r.type===19),'Выбирать по настроению','full ghost'))
 }
 alarm(p.reminders.length,{type:7,on:true,name:label,time:p.routine.time,days:'12345',subject})
}
function repeatTarget(r){
 const subject=scheduleSubject(r);
 return `<label>Когда нажму на уведомление<select name="subject">${choose('','Открыть напоминание',subject)}${Object.entries(topicInfo).map(([k,[name]])=>choose(k,'Duolingo · '+name,subject)).join('')}</select></label>
  <div id="repeatMinutes" ${subject?'':'hidden'}>${fld('mins','Минут на урок',r.mins||10,'number','min="1" max="240" required')}</div><div id="repeatHelp" class="muted"></div>`
}
function repeatHelp(){
 const tips=$('repeatHelp'),f=$('alarmForm');
 if(!tips||!f)return;
 const subject=f.elements.subject.value;
 const course=topicInfo[subject]?.[0];
 const title=f.elements.namedItem('name');
 if(course&&(!title.value.trim()||title.value===f.suggested))title.value=course;
 f.suggested=course;
 $('repeatMinutes').hidden=!course;f.elements.mins.disabled=!course;
 tips.textContent=course?(p.privateDuo?'На экране блокировки предмет скрыт.':'Риф напомнит про «'+course+'».')+
  ' При открытии можно выбрать другой предмет на этот день.':'Название останется в приложении.'
}
function coachOptions(){
 return p.reminders.filter(r=>[4,8,9].includes(r.type))
}
function commitSchedule(f,data,fd){
 const prev=p.reminders[editId];
 const kind=prev?.type??7,days=fd.getAll('days').join('');
 if(data.on&&!days){toast('Выбери дни недели');return false}
 if(data.on&&inQuiet(data.time)){toast('Выбери время вне тихих часов или измени их в напоминаниях');return false}
 const entry={type:kind,on:!!data.on,time:data.time,days};
 if(kind===19)entry.id=prev?.id||uid();
 if(kind===7){
  entry.id=prev?.id||uid();
  entry.name=(data.name||'').trim();
  if(!entry.name){toast('Укажи название напоминания');return false}
  if(Object.hasOwn(topicInfo,data.subject)){entry.subject=data.subject;entry.mins=+data.mins||10}
  const duplicate=p.reminders.some(r=>r!==prev&&r.on&&entry.on&&r.time===entry.time&&
   [...days].some(day=>r.days.includes(day))&&(entry.subject?
    scheduleSubject(r)===entry.subject||r.type===2&&entry.subject==='eng':
    r.type===7&&!scheduleSubject(r)&&(r.name||'').trim().toLowerCase()===entry.name.toLowerCase()));
  if(duplicate&&!confirm('В это время уже есть похожее напоминание. Сохранить оба?'))return false
 }
 p.reminders[editId]=entry;
 if([4,8,9].includes(kind)){
  p.dialogue=coachOptions().some(r=>r.on);
  if(!p.dialogue)p.coachAI=false
 }
 return true
}
function accessTips(allowed){
 return allowed?'':note('Уведомления выключены. Все дела останутся в плане.')+btn('permit','Разрешить в Android','full action')
}
function alertActions(allowed){
 return allowed?btn('tryNotice','Проверить уведомление','full outline')+btn('permit','Настройки Android','full ghost'):''
}
function refreshPermissionViews(){
 refreshAlertAccess();refreshPrecision();
 const allowed=Ritm.allowed();
 if($('timerNotice')&&allowed)$('timerNotice').remove();
 updateVisitHint();
 if(tab==='agenda'&&zHidden()&&!planner&&!tour&&p&&$('page').dataset.alerts!==String(allowed)){
  const y=window.scrollY;render();scrollTo(0,y)
 }
}
function refreshAlertAccess(){
 const tips=$('alertAccess'),actions=$('alertActions');
 if(!tips||!actions)return;
 const allowed=Ritm.allowed();
 if(!!tips.childElementCount===allowed){
  tips.innerHTML=accessTips(allowed);actions.innerHTML=alertActions(allowed)
 }
}
function repeatsOn(r,s){
 return !!r?.on&&r.days.includes(String(new Date(s+'T12:00').getDay()||7))
}
function scheduledLessons(s,tasks=calendarTasks(s)){
 if(s<today())return [];
 const lessons=[];
 for(const r of p.reminders){
  const subject=scheduleSubject(r);
  if(!subject||!repeatsOn(r,s)||tasks.some(t=>replacesRepeat(t,r))||p.tasks.some(t=>t.repeatId===r.id&&t.repeatDay===s))continue;
  lessons.push({kind:'duo',subject,title:topicInfo[subject][0],detail:'Duolingo по расписанию',
   id:'repeat'+r.id,projected:true,repeatId:r.id,repeatDay:s,time:r.time,day:s,mins:r.mins||10,state:'todo',remind:true})
 }
 return lessons
}
// Project reminders into the plan without writing a permanent task for every
// calendar day. A task materialises on the first action, after confirmation.
function plannedTasks(s){
 const items=calendarTasks(s);
 return [...items,...scheduledLessons(s,items)].sort((a,b)=>a.time.localeCompare(b.time))
}
function nextPlanned(s){
 const list=plannedTasks(s).filter(t=>t.state==='todo');
 return list.find(t=>t.pin)||list[0]
}
function planItem(id,s){
 return plannedTasks(s).find(t=>t.id===id)
}
function materializeRepeat(lesson){
 if(!lesson.projected)return lesson;
 const t={...lesson,id:uid()};
 delete t.projected;
 p.tasks.push(t);
 return t
}
function planAction(t){
 return t.projected?'repeatView:'+t.repeatId:'task:'+t.id
}
function noticeIsCurrent(r,due){
 const when=wallStamp(today(),r.time),age=Date.now()-when;
 return repeatsOn(r,today())&&!inQuiet(r.time)&&(!due||due===when)&&age>=0&&age<3*3600000
}
function staleReminder(){
 go('agenda');toast('Это напоминание уже не действует. Проверь расписание в плане.')
}
function scheduleNotice(type,ref,due){
 if(type===19){
  const r=p.reminders.find(r=>r.type===19&&(ref?r.id===ref:due&&wallStamp(today(),r.time)===due));
  if(r){
   const t=moodOccurrence(r,today());
   if(!t||!noticeIsCurrent(r,due)){staleReminder();return true}
   go('agenda');chooseSubject(t.id,true);return true
  }
 }
 if(!ref)return false;
 const index=p.reminders.findIndex(r=>r.type===7&&r.id===ref);
 if(index<0){
  if(type!==7)return false;
  go('agenda');toast('Напоминание удалено.');return true
 }
 const r=p.reminders[index];
 if(!noticeIsCurrent(r,due)||scheduleSignal(r).type!==type){
  staleReminder();return true
 }
 go('agenda');
 if(scheduleSubject(r))repeatLesson(r,true);
 else alarm(index);
 return true
}
function openScheduledLesson(id){
 const r=p.reminders.find(r=>r.id===id&&scheduleSubject(r));
 if(!r||!repeatsOn(r,date)||date<today())return staleReminder();
 repeatLesson(r)
}
function repeatLesson(r,fromNotice=false){
 const id=r.id,topic=scheduleSubject(r);
 const subject=topicInfo[topic]?.[0];
 if(!subject)return;
 const existing=calendarTasks(date).find(t=>replacesRepeat(t,r));
 if(existing)return showTask(existing);
 const current=isToday();
 const info=inQuiet(r.time)?'В это время действуют тихие часы.':!Ritm.allowed()?'Уведомления в Android выключены.':'';
 sheet('Урок Duolingo',`<div class="task-brief"><div class="flex">${tagText((current?'Сегодня':stamp(date))+' · '+r.time)}<h3>${esc(subject)}</h3>${note(current?'Начнём с одного урока?':'По расписанию · '+(r.mins||10)+' мин')}</div>${reef('study','small-pet',true)}</div>`+
  (current?btn('repeatStart:'+id,ic('play')+' Открыть Duolingo','full action row center')+
   dailyChoices(scheduledLessons(date).find(t=>t.repeatId===id))+
   btn('repeatChoose:'+id,'Другой предмет сегодня','full outline')+
   note('Выбери курс в Duolingo. Когда вернёшься, я спрошу о занятии.')+
   btn('repeatDone:'+id,'Отметить пройденный урок','full outline'):'')+
  (info?note(info):'')+resolveTimeButton(scheduledLessons(date).find(t=>t.repeatId===id))+
  btn('repeatOnce:'+id,'Изменить только на этот день','full')+
  btn('alarm:'+p.reminders.indexOf(r),'Изменить расписание','full ghost')+
  (current?'':btn('repeatSkip:'+id,'Пропустить в этот день','full ghost')));
 $('sheet').repeatInfo={id,day:date,time:r.time,fromNotice,topic}
}
function repeatEntry(id){
 const info=$('sheet').repeatInfo;
 const r=p.reminders.find(r=>r.id===id&&r.on&&scheduleSubject(r));
 if(!info||!r||info.id!==id||info.topic!==r.subject||info.time!==r.time||info.day!==date||
    date<today()||!repeatsOn(r,date)||info.fromNotice&&!noticeIsCurrent(r,wallStamp(info.day,info.time))){
  staleReminder();return null
 }
 return r
}
function repeatLaunch(id,choice,action='start'){
 const r=repeatEntry(id);
 if(!r)return;
 const lesson=scheduledLessons(date).find(t=>t.repeatId===id);
 if(!lesson)return staleReminder();
 if(action==='edit'){
  const single={...lesson,remind:notifyOK(lesson.day,lesson.time)};
  delete single.projected;delete single.id;
  return taskEditor(single)
 }
 if(action==='skip'){
  acknowledgeTask(lesson);const task=materializeRepeat(lesson);task.state='skip';
  return done('Урок пропущен. Расписание осталось прежним.')
 }
 if(!isToday())return staleReminder();
 if(action==='complete'){
  completionPanel(lesson);
  $('finishTask').repeatLesson=lesson;
  return
 }
 const subject=choice||lesson.subject;
 if(!Object.hasOwn(topicInfo,subject))return;
 const earlier=calendarTasks(today()).find(t=>t.kind==='duo'&&t.time===r.time&&t.subject===subject);
 if(earlier)return showTask(earlier);
 if(!Ritm.duolingo)return toast('Открыть Duolingo можно в Android');
 const task=materializeRepeat({...lesson,subject,title:topicInfo[subject][0],remind:notifyOK(lesson.day,lesson.time)});
 startTask(task)
}
function chooseForRepeat(id){
 const r=repeatEntry(id);
 if(!r)return;
 if(!isToday())return staleReminder();
 const info=$('sheet').repeatInfo;
 sheet('Что сегодня интересно?',topicsGrid(r.subject,'repeatPick:'+id)+note('Изменится только этот урок. Расписание останется прежним. Выбери тот же курс в Duolingo.'));
 $('sheet').repeatInfo=info
}
function visitAlarmDate(v){return new Date(+new Date(v.when)-60000*Number(v.lead||0))}
function mutedVisit(v){
 if(v.done||v.muted)return false;
 const at=visitAlarmDate(v);
 return +at>Date.now()&&inQuiet(at.toTimeString().slice(0,5))
}
function visitSignalInfo(v){
 if(v.done)return '';
 if(v.muted)return 'Без уведомления';
 const at=visitAlarmDate(v);
 if(!Number.isFinite(+at))return 'Укажи дату и время';
 if(+at<=Date.now())return 'Время напоминания уже прошло';
 const time=at.toTimeString().slice(0,5);
 const when=stamp(iso(at))+' в '+time;
 if(inQuiet(time))return when+' · тихие часы, уведомления не будет';
 return 'Напоминание · '+when+(!Ritm.allowed()?' · нужно разрешение Android':'')
}
function updateVisitHint(){
 const f=$('appointment'),out=$('visitSignal');
 if(!f||!out)return;
 const e=f.elements;
 out.textContent=visitSignalInfo({when:e.when.value,lead:e.lead.value,done:e.done.checked,muted:!e.notice.checked})
}
function timerHint(){
 return Ritm.allowed()?'':`<div id="timerNotice">${note('Таймер идёт. Чтобы получить сигнал с закрытым приложением, разреши уведомления.')+btn('permit','Разрешить в Android','full ghost')}</div>`
}

function deliveryState(){
 const wants=p?.preciseAlerts===true,can=!!Ritm.preciseAccess?.();
 const at=Number(Ritm.nextSignal?.())||0;
 const ready=Ritm.allowed();
 const mode=wants?can?'Точный режим':'Нет доступа к точным сигналам':'Обычный режим';
 let next='';
 if(at>0&&Number.isSafeInteger(at)&&at<8640000000000000){
  const moment=new Date(at),s=iso(moment);
  const atDay=s===today()?'Сегодня':s===shift(today(),1)?'Завтра':stamp(s);
  next=atDay+' в '+moment.toTimeString().slice(0,5)
 }
 return {wants,can,ready,mode,next}
}
function deliveryRow(){
 const {ready,mode,next}=deliveryState();
 return rows(selectionRow('deliveryPanel','clock','Точность напоминаний',
  ready?next?mode+' · '+next:mode:'Уведомления выключены','purple'))
}
function deliveryDetails(){
 const {wants,can,ready,mode,next}=deliveryState();
 const timing=ready?next?'Ближайший сигнал · '+next.toLocaleLowerCase('ru'):'Пока нет запланированных сигналов.':'Сначала разреши уведомления в Android.';
 return '<div class="task-brief"><div class="flex">'+tagText('Сейчас')+'<h3>'+esc(mode)+'</h3>'+note(esc(timing))+'</div>'+reef('welcome','small-pet',true)+'</div>'+
  (!ready?btn('permit','Разрешить уведомления','action full'):'')+
  note(wants&&can?'Риф запрашивает точное время для напоминаний и таймера этого профиля. Это может увеличить расход батареи.':'Android иногда объединяет напоминания и доставляет их позже. Если важна конкретная минута, можно включить точный режим. Он может увеличить расход батареи.')+
  (!can?note('Нужен доступ к будильникам и напоминаниям. Пока он выключен, действует обычный режим.'):'')+
  (ready&&(!can||!wants)?btn('enablePrecision',can?'Включить точный режим':'Разрешить точные сигналы в Android','action full'):'')+
  (wants?btn('defaultPrecision','Вернуть обычный режим','full outline'):'')+
  note('Тихие часы действуют в обоих режимах, кроме таймера. Задержки всё равно возможны.')+
  btn('alerts','К напоминаниям','ghost full')
}
function refreshPrecision(){
 if(!p||!Ritm.preciseAccess)return;
 if($('deliveryLink'))$('deliveryLink').innerHTML=deliveryRow();
 if($('deliveryDetails'))$('deliveryDetails').innerHTML=deliveryDetails()
}
function adjustPrecision(enable){
 if(!p||!Ritm.preciseAccess)return;
 if(enable&&!Ritm.allowed())return Ritm.permit();
 p.preciseAlerts=enable;
 if(!save())return;
 refreshPrecision();
 if(enable&&!Ritm.preciseAccess())Ritm.askForPrecision?.()
}
window.precisionUnavailable=()=>toast('Не удалось открыть настройки. Найди «Будильники и напоминания» в Android.');
