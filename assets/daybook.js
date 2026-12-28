'use strict';

const trackers={
 food:['Питание','food','mint','go:diary','meal'],
 sleep:['Сон','moon','purple','go:health','sleepPanel'],
 water:['Вода','water','sky','waterPanel','waterPanel'],
 coffee:['Кофе','coffee','amber','coffeePanel','addCoffee'],
 habits:['Привычки','goals','amber','go:goals','habitPicker'],
 study:['Учёба','book','purple','go:study','duo'],
 activity:['Движение','sport','mint','go:sport','go:sport'],
 mood:['Настроение','face','purple','mood','mood'],
 weight:['Вес','health','sky','body','body'],
 vape:['Вейп','wave','purple','quit:vape','quit:vape'],
 smoke:['Сигареты','fire','amber','quit:smoke','quit:smoke'],
 drink:['Энергетики','bolt','amber','quit:drink','quit:drink'],
 alcohol:['Алкоголь','coffee','amber','quit:alcohol','quit:alcohol'],
 notes:['Заметки','edit','mint','main:journal','note']
};
const habitTemplates={vape:'Без вейпа',smoke:'Без сигарет',drink:'Без энергетиков',alcohol:'Без алкоголя'};
function ensureHabit(k){
 if(!Object.hasOwn(habitTemplates,k))return null;
 let h=habitBy(k);
 if(!h){
  h={name:habitTemplates[k],tag:k,id:uid()};
  p.habits.push(h)
 }
 return h
}
function trackerValue(key,d){
 if(key==='study')return learningLabel(learningLog(date,d),true)||'—';
 if(kinds[key]){
  const list=events(d,key),unit=modeKey(key);
  if(cleanDay(d,key))return 'Без употребления';
  const use=list.filter(x=>x.n>0),same=use.filter(x=>x.unit===unit);
  return use.length?same.length?quantity(sum(same,'n'),unit)+(same.length<use.length?' +':''):'Есть запись':list.some(e=>e.urge)?'Есть тяга':list.some(e=>e.paid)?'Есть покупка':'—'
 }
 const sleep=sleepOf(d),c=coffeeCount(d);
 return {
  food:d.food.length?(!p.hideNutrition&&diaryEnergy(d.food)||d.food.length+' '+plural(d.food.length,['блюдо','блюда','блюд'])):'—',
  sleep:sleep!=null?fmt(+sleep)+' ч':'—',
  habits:p.habits.some(h=>d.habits[h.id])?p.habits.filter(h=>d.habits[h.id]==='yes').length+' из '+p.habits.length:'—',
  water:d.water!=null?fmt(d.water)+' мл':'—',coffee:c?c+' '+plural(c,['чашка','чашки','чашек']):'—',
  weight:d.weight?fmt(+d.weight)+' кг':'—',activity:training(d)?fmt(training(d))+' мин':stepsOf(d)?fmt(stepsOf(d))+' шагов':'—',
  mood:d.mood?.feel?d.mood.feel+' из 10':'—',notes:String(p.notes.filter(t=>t.day===date).length)
 }[key]
}
function plural(n,words){return words[n%100>10&&n%100<20?2:n%10===1?0:[2,3,4].includes(n%10)?1:2]}
function trackerLine(key,d){
 const [title,glyph,color,act,add]=trackers[key];
 return `<div class="tracker-row">
  <button type="button" class="tracker-open" data-act="${act}">${dot(glyph,color)}<span>${title}</span><small>${trackerValue(key,d)}</small></button>
  ${icon(add,'plus','Добавить · '+title)}</div>`
}
function profileAge(){
 return Math.floor((Date.parse(today())-Date.parse(p.firstDay||today()))/86400000)
}
function emptyDayGreeting(){
 const tips=['На что найдём время сегодня?','Выберем один урок под настроение?','Добавим любимый завтрак?','Поменяем трекеры под твой день?','Пять минут на свой проект?','Что хочется записать в дневник?','Заглянем в итоги недели?'];
 const age=profileAge();
 return tips[age>6&&age%7===6?6:age]||'С чего начнём сегодня?'
}
function todayPage(){
 const d=day(),task=nextPlanned(date),tasks=plannedTasks(date),f=p.focus;
 const complete=tasks.filter(t=>t.state==='done').length;
 const quiet=inQuiet(secondsNow())||(new Date().getHours()<6||new Date().getHours()>=23);
 const resting=!task&&!f&&!complete&&p.dayPlans[date]?.rest;
 const hello=resting?'Ты оставил день для себя.':quiet?'Оставим время на отдых?':f?'Я побуду рядом.':task?.kind==='duo'?(task.subject?'Есть '+task.mins+' '+plural(task.mins,['минута','минуты','минут'])+' на '+({eng:'английский',math:'математику',music:'музыку',chess:'шахматы'})[task.subject]+'?':'Что выберем на сегодня?'):
   task?'Сделаем первый шаг?':complete?'Уже есть чем гордиться!':d.mood?.energy<=3?'Оставим пять минут для себя?':emptyDayGreeting();
 const pose=quiet||resting?'sleep':f?'study':complete&&tasks.every(t=>t.state!=='todo')?'joy':'welcome';
 const invite=hello==='Заглянем в итоги недели?';
 const cards=p.trackers.filter(k=>Object.hasOwn(trackers,k)).map(k=>trackerLine(k,d)).join('');
 return `<div class="greeting"><div class="greet-text">${tagText('Риф')}<h3 id="greeting" aria-live="polite">${invite?btn('weekOnPhone',hello+' '+ic('arrow'),'greet-week'):hello}</h3>
  ${btn('go:chat',(p.unreadCoach?'Риф написал':'Поговорить')+ic('arrow'),'text-button row')}${readButton('hello')}</div>
  ${reef(pose,'home-pet',true)}</div>
  ${focusCover(task,complete)}
  ${miniTitle('Мои трекеры',icon('trackers','tune','Настроить трекеры'))}
  ${cards?rows(cards,'tracker-table'):btn('trackers','Добавить трекеры','outline full')}
  ${btn('hub','Все разделы '+ic('arrow'),'row center full text-button')}
  <div class="two-actions home-tools">${btn('note',ic('edit')+' Заметка','row center')}${btn('alerts',ic('bell')+' Напоминания','row center')}</div>`
}
function focusCover(task,complete){
 const f=p.focus;
 const resting=!f&&!task&&!complete&&p.dayPlans[date]?.rest;
 const reflected=p.notes.some(n=>n.day===date&&n.evening===true);
 let title=resting?'День без дел':f?focusTitle():task?taskTitle(task):complete?'Время для себя':'План на день';
 let subtitle=resting?'Можно просто сохранить мысль':f?'<span id="clockHome"></span>':task?esc(task.detail||areas[task.kind]?.[1]||'Личное дело')+' · '+esc(task.time):complete?reflected?'Итоги уже в дневнике':'Можно записать, как всё прошло':'Выбери занятие и свой темп';
 let cta=resting?'Сделать запись':f?'К таймеру':!task?complete?reflected?'Дополнить итоги':'Подвести итоги':'Собрать с Рифом':task.projected?'К уроку Duolingo':task.kind==='duo'?(task.subject?'Открыть Duolingo':'Выбрать предмет'):reviewTask(task)?reflected?'Дополнить итоги':'Подвести итоги':task.kind==='health'||task.kind==='habit'?'Перейти к делу':'Начать на '+task.mins+' мин';
 let action=resting?'note':f?'focusPanel':task?.projected?planAction(task):task?'startTask:'+task.id:complete?'reflect':'buildDay';
 return `<section class="focus-cover main-cover">
  ${coverWaves()}<div class="split">${tagText(ic(f?'clock':task?taskGlyph(task):'headphones')+(f?'В фокусе':task?'Фокус дня':'Твой ритм'))}
  ${icon(f?'focusPanel':task?planAction(task):'addPlan','more','Действия с планом')}</div>
  <h2>${esc(title)}</h2><p>${subtitle}</p>${btn(action,ic(resting||!task&&!f&&complete?'edit':'play')+cta,'start-cta full center row')}</section>`
}
function trackerPanel(){
 const entries=Array.from(new Set([...p.trackers,...Object.keys(trackers)])).filter(x=>trackers[x]);
 sheet('Мои трекеры',note('Выбери строки для главной. Скрытые останутся в разделе «Все разделы».')+
  form('trackers',(entries.length>1?btn('reorder','Изменить порядок','outline full'):'')+rows(entries.map(k=>{
   const [label,glyph,color]=trackers[k];
   return `<div class="tracker-control" data-key="${k}">${checkRow(k,'<span class="row">'+dot(glyph,color)+label+'</span>',p.trackers.includes(k))}
    <span class="order-pair">${icon('lift:'+k,'prev','Выше · '+label)}${icon('lower:'+k,'arrow','Ниже · '+label)}</span></div>`
  }).join('')),'Сохранить набор'))
}
function moveTracker(key,up){
 const host=$('trackers'),row=host.querySelector('[data-key="'+key+'"]');
 const adjacent=up?row.previousElementSibling:row.nextElementSibling;
 if(!adjacent)return;
 if(up)adjacent.before(row);else adjacent.after(row);
 row.scrollIntoView({block:'nearest'});
 row.querySelector('[data-act^="'+(up?'lift':'lower')+':"]').focus({preventScroll:true})
}
function habitPicker(){
 const on=p.habits.map(h=>selectionRow(h.tag?'quit:'+h.tag:'habit:'+h.id,'goals',h.name,({yes:'Получилось',no:'Сегодня нет',skip:'Пропуск'})[day().habits[h.id]]||'Без отметки')).join('');
 const available=Object.keys(habitTemplates).filter(k=>!habitBy(k)).map(k=>selectionRow('quit:'+k,'wave',kinds[k],'Тяга, расход и дни без употребления','purple')).join('');
 sheet('Мои привычки',(on?rows(on):note('Выбери только то, за чем хочешь наблюдать.'))+
  btn('edit','Добавить свою привычку','action full')+
  goalArchiveButton('habits')+
  (available?miniTitle('Готовые трекеры')+rows(available)+note('Трекер появится в списке после первой записи.'):''))
}
function sleepPanel(t){
 const d=day();
 sheet('Сон · '+stamp(date),form('sleepEdit',num('sleep','Продолжительность в часах',d.sleep??d.watch?.sleep,24,0)+
  '<div class="twin">'+fld('bed','Лёг спать',d.bed,'time','')+fld('wake','Проснулся',d.wake,'time','')+'</div>'+
  note('Если указать оба времени, длительность рассчитается автоматически.')+
  fld('quality','Качество сна от 1 до 5',d.quality,'number','min="1" max="5"')+
  `<input type="hidden" name="task" value="${t?.id||''}">`)+btn('go:health','Сон и самочувствие','ghost full'))
}
function waterPanel(){
 sheet('Вода · '+stamp(date),`<div class="big">${fmt(day().water||0)} мл</div>`+
  '<div class="row">'+[150,250,500].map(n=>btn('addWater:'+n,'+ '+n,'flex')).join('')+'</div>'+
  form('waterEdit',fld('water','Всего за день, мл',day().water||0,'number','required min=0 max=30000'),'Исправить итог'))
}
const coffeeCount=d=>(d.coffee||[]).length;
function coffeePanel(){
 sheet('Кофе · '+stamp(date),btn('addCoffee',ic('plus')+' Чашка кофе','action full')+
  note('Кофе попадёт в привычки. Молоко и сахар можно отдельно внести в питание.')+
  (day().coffee||[]).map(x=>row('coffee','Кофе',esc(x.time),icon('delCoffee:'+x.id,'x','Удалить чашку'))).join('')+
  btn('meal','Указать калории напитка','full outline'))
}
function noteEditor(n,remind=false,t=null){
 let s=n?.day||date,when=n?.reminder||'';
 const time=soonest(s<today()?today():s,p.routine.time);
 if(remind&&!when)when=(s<today()?today():s)+'T'+time;
 sheet(n?.id?'Изменить заметку':'Личная заметка',form('noteEdit',
  fld('title','Заголовок',n?.title||'','text','maxlength=90 placeholder="Можно оставить пустым"')+
  `<label>Запись<textarea name="text" rows="5" required maxlength="6000" placeholder="Что хочется сохранить?">${esc(n?.text||'')}</textarea></label>`+
  fld('day','День в дневнике',s,'date','required min="1900-01-01" max="2099-12-31"')+
  fld('reminder','Напомнить мне',when,'datetime-local','min="1900-01-01T00:00" max="2099-12-31T23:59"')+
  note('Поле можно оставить пустым. Риф не отправляет личные заметки в ИИ. Текст скрыт в уведомлении.')+
  checkRow('pinned','Закрепить заметку',n?.pinned)+
  `<input type="hidden" name="noteId" value="${n?.id||''}"><input type="hidden" name="task" value="${t?.id||''}">`)+
  (when?btn('clearReminder','Убрать напоминание','ghost full'):'')+
  (!when&&n?.savedReminder&&new Date(n.savedReminder)>new Date()?btn('restoreNoteTime:'+n.id,'Вернуть время из копии · '+stamp(n.savedReminder.slice(0,10))+' в '+n.savedReminder.slice(11),'outline full'):'')+
  (n?.id?btn('deleteNote:'+n.id,'Удалить заметку','danger ghost full'):''));
 $('noteEdit').opened=secondsNow()
}
function saveNote(r){
 if(!r.text.trim())return toast('Добавь текст заметки');
 const n=p.notes.find(x=>x.id===r.noteId);
 if(r.noteId&&!n)return toast('Заметка уже удалена.');
 if(n?.evening&&n.day!==r.day&&p.notes.some(v=>v.day===r.day&&v.evening))return toast('В этот день уже есть итоги. Дополни существующую запись.');
 const previous=noteWhen(n);
 if(r.reminder&&r.reminder!==n?.reminder){
  if(!wallExists(r.reminder.slice(0,10),r.reminder.slice(11,16)))return toast('Из-за перевода часов выбери другое время.');
  if(+new Date(r.reminder)<=Date.now())return toast('Время напоминания уже прошло');
  if(inQuiet(r.reminder.slice(11)))return toast('Напоминание попадает в тихие часы');
 }
 const value={id:n?.id||uid(),day:r.day,time:n?.time||$('noteEdit').opened||secondsNow(),pinned:!!r.pinned,title:r.title.trim()||'Личная заметка',text:r.text.trim(),reminder:r.reminder};
 if(n){Object.assign(n,value);if(value.reminder)delete n.savedReminder}else p.notes.push(value);
  if($('noteEdit')?.fromDraft)setCurrentDraft(null);
 if(tab==='journal')date=r.day;
 if(r.task&&findTask(r.task))finishTask(findTask(r.task));
 else if(!done('Заметка сохранена'))return;
 if(n&&previous&&previous!==noteWhen(n))Ritm.reviewedNotice?.(n.id,previous);
 if(r.reminder&&+new Date(r.reminder)>Date.now()&&!Ritm.allowed())Ritm.permit()
}
document.addEventListener('input',e=>{
 const f=e.target.form?.elements;
 if(e.target.form?.id==='sleepEdit'&&['bed','wake'].includes(e.target.name)&&f.bed.value&&f.wake.value){
  f.sleep.value=Math.round(((timeInt(f.wake.value)-timeInt(f.bed.value)+1440)%1440)/6)/10
 }
});
function journalRows(){
 const d=day(),entries=[];
 const add=(category,glyph,title,text,time,act,color='mint',pinned=false)=>{
  entries.push({category,glyph,title,text,time,act,color,pinned})
 };
 for(const n of p.notes.filter(t=>t.day===date)){
  const signal=n.reminder?'\n'+(new Date(n.reminder)>new Date()?'Риф напомнит':'Напоминание')+' · '+stamp(n.reminder.slice(0,10))+' в '+n.reminder.slice(11):'';
  add('note',n.pinned?'pin':'lock',n.title,n.text+signal,n.time,'note:'+n.id,'purple',n.pinned)
 }
 for(const t of calendarTasks(date).filter(t=>t.state!=='todo')){
  const text=t.state==='skip'?'Пропущено':[(t.kind==='duo'?'Duolingo':'Готово'),t.result,t.logged?fmt(t.logged)+' мин':''].filter(Boolean).join(' · ');
  add('study',taskGlyph(t),taskTitle(t),text,t.finished||t.time,'task:'+t.id)
 }
 for(const f of d.food)add('food','food',f.title,(f.meal||'Еда')+(p.hideNutrition||f.k==null?'':' · '+fmt(+f.k)+' ккал'),f.time,'meal:'+f.id,'amber');
 for(const c of d.coffee||[])add('habit','coffee','Кофе','1 чашка',c.time,'coffeePanel','amber');
 for(const m of d.moves)add('health','sport',m.name||m.title||'Движение',fmt(+m.minutes)+' мин',m.time,'go:sport');
 const titles=studyTitles(true);
 for(const [k,v] of Object.entries(d.study)){
  const extra=+v-sum(calendarTasks(date).filter(t=>t.state==='done'&&t.subject===k),'logged');
  const archived=isArchivedGoal('studies',k),known=Object.hasOwn(titles,k);
  if(extra>0)add('study','book',known?titles[k]:'Занятие',fmt(extra)+' мин'+(archived?' · Архив':''),
   d.lessons?.filter(x=>x.topic===k).slice(-1)[0]?.time,archived?'archivedStudy:'+k:known?'go:study':'missingGoal:studies')
 }
 for(const x of d.uses||[]){
  const title=(kinds[x.kind]||'Привычка')+(x.urge?' · тяга':!x.n&&x.paid?' · покупка':'');
  const text=[x.n?quantity(x.n,x.unit):'',pairedUrge(x)?x.urge+' → '+x.pause.after+' из 10':typeof x.urge==='number'&&x.urge?x.urge+'/10':'',x.note,x.paid?rub(x.paid):''].filter(Boolean).join(' · ');
  add('habit','wave',title,text,x.at?.slice(11),x.id&&Object.hasOwn(kinds,x.kind)?'editUse:'+x.id:'quit:'+x.kind,'amber')
 }
 const habitNames=new Map(historicalHabits([d]).map(h=>[h.id,h.name]));
 for(const [id,value] of Object.entries(d.habits)){
  if(!['yes','no','skip'].includes(value))continue;
  const archived=isArchivedGoal('habits',id),title=habitNames.get(id);
  const result=({yes:'Получилось',no:'Сегодня нет',skip:'Пропуск'})[value];
  add('habit','goals',title||'Привычка без названия',result+(archived?' · Архив':''),'',
   archived?'archivedHabit:'+id:title?'habit:'+id:'missingGoal:habits','amber')
 }
 if(d.water!=null)add('food','water','Вода',fmt(d.water)+' мл','','waterPanel','sky');
 if(d.mood)add('health','face','Настроение',[d.mood.feel+' из 10',d.mood.energy?'Энергия '+d.mood.energy+' из 10':'',d.mood.journal].filter(Boolean).join(' · '),d.mood.time,'mood','purple');
 if(sleepOf(d)!=null||d.note||d.score)add('health','moon','Сон и самочувствие',
  [sleepOf(d)!=null?fmt(+sleepOf(d))+' ч':'',d.quality?'Качество '+d.quality+' из 5':'',d.score?'Самочувствие '+d.score+' из 10':'',d.note].filter(Boolean).join(' · '),d.sleepTime,'go:health','purple');
 if(d.weight)add('health','health','Вес',fmt(+d.weight)+' кг','','body');
 if(d.steps!=null||d.watch?.steps!=null)add('health','sport','Шаги',fmt(+stepsOf(d)),'','go:sport');
 for(const v of p.visits.filter(t=>t.when.startsWith(date)))add('health','calendar','Визит',v.title,v.when.slice(11),'visit:'+v.id);
 for(const l of p.labs.filter(t=>t.date===date))add('health','health',l.name,l.value+' '+l.unit,'','lab:'+l.id);
 return entries.filter(x=>journalFilter==='all'||journalFilter===x.category)
  .sort((a,b)=>+b.pinned-+a.pinned||(b.time||'').localeCompare(a.time||''))
}
const journalGroups={all:'Все записи',note:'Заметки',study:'Учёба и дела',food:'Питание',health:'Здоровье',habit:'Привычки'};
function journalPage(){
 const entries=journalRows();
 const question=eveningQuestion(date),answered=p.notes.some(n=>n.day===date&&n.evening===true);
 return `<section class="review">
  <div class="flex">${tagText('Риф　 /　 Итог дня')}<h3>${esc(question)}</h3>${btn('reflect',(answered?'Дополнить запись':'Ответить')+' '+ic('arrow'),'row text-button')}</div>
  ${reef('welcome','small-pet',true)}</section>
  ${btn('note',ic('plus')+' Личная заметка','action full')}
  ${miniTitle('Хроника',btn('journalFilter',journalGroups[journalFilter],'ghost'))}
  <section class="timeline">${entries.map(x=>`<button type="button" class="journal-entry" data-act="${esc(x.act)}">${dot(x.glyph,x.color)}
   <span class="flex"><span class="split"><b>${esc(x.title)}</b><small>${esc(x.time||'')}</small></span><span class="story">${esc(x.text)}</span></span></button>`).join('')||
    note(journalFilter==='all'?'Здесь будут записи за выбранный день. Начни с личной заметки.':'В этот день таких записей нет.')}</section>
  <div class="two-actions">${btn('searchNotes','Найти заметку')}${btn('survey','Цели и самочувствие')}</div>${btn('week','Обзор недели','full text-button')}`
}
function searchNotes(text=''){
 const query=text.trim().toLocaleLowerCase();
 const found=p.notes.filter(n=>(n.title+' '+n.text).toLocaleLowerCase().includes(query)).sort((a,b)=>+b.pinned-+a.pinned||b.day.localeCompare(a.day));
 return found.map(n=>selectionRow('note:'+n.id,n.pinned?'pin':'lock',n.title,stamp(n.day)+' · '+n.text.slice(0,88),'purple')).join('')||note('Заметок не нашлось')
}
function dayClick(act,id){
 if(noteQuickClick(act,id))return true;
 switch(act){
 case 'trackers':trackerPanel();break;
 case 'reorder':{
  const changing=$('trackers').classList.toggle('changing-order');
  $('trackers').querySelector('[data-act="reorder"]').textContent=changing?'К выбору трекеров':'Изменить порядок';break}
 case 'lift':case 'lower':moveTracker(id,act==='lift');break;
 case 'habitPicker':habitPicker();break;
 case 'noteRemind':noteEditor(undefined,true);break;
 case 'note':noteEditor(p.notes.find(t=>t.id===id));break;
 case 'reflect':if(date>today())noteEditor();else eveningReview();break;
 case 'restoreNoteTime':$('noteEdit').elements.reminder.value=p.notes.find(n=>n.id===id)?.savedReminder||'';$('noteEdit').elements.reminder.focus();break;
 case 'clearReminder':$('noteEdit').elements.reminder.value='';break;
 case 'deleteNote':
  if(confirm('Удалить заметку и напоминание?')){
   const due=noteWhen(p.notes.find(n=>n.id===id));
   p.notes=p.notes.filter(n=>n.id!==id);
   if(done('Заметка удалена')&&due)Ritm.reviewedNotice?.(id,due)
  }
  break;
 case 'searchNotes':searchNotePanel();break;
 case 'journalFilter':sheet('Показать в дневнике',Object.entries(journalGroups).map(([k,t])=>btn('filterType:'+k,t,'full '+(k===journalFilter?'action':''))).join(''));break;
 case 'filterType':journalFilter=id;hide();render();break;
 case 'sleepPanel':sleepPanel();break;
 case 'waterPanel':waterPanel();break;
 case 'addWater':if((day().water||0)+ +id<=30000){day().water=(day().water||0)+ +id;done('Записано '+id+' мл')}else toast('Проверь объём воды');break;
 case 'coffeePanel':coffeePanel();break;
 case 'addCoffee':(day().coffee??=[]).push({id:uid(),time:secondsNow()});done('Чашка кофе · '+coffeeCount(day())+' за день');break;
 case 'delCoffee':day().coffee=day().coffee.filter(x=>x.id!==id);save();render();coffeePanel();break;
 default:return false;
 }
 return true
}
function rhythmSubmit(f,r,fd){
 if(wizardSubmit(f.id,r))return true;
 switch(f.id){
 case 'lessonTimeEdit':submitLessonMinutes(f,r);break;
 case 'lessonPreference':saveLessonTime(r.time);break;
 case 'taskEdit':submitTask(f,r);break;
 case 'finishTask':finishTask(f.repeatLesson||findTask(f.taskId),+r.mins||0,r.detail,r.completedSubject,!!r.trackHabit,f.recordDay);break;
 case 'trackers':p.trackers=Object.keys(r).filter(k=>Object.hasOwn(trackers,k));done('Главная обновлена');break;
 case 'noteEdit':saveNote(r);break;
 case 'noteSignalEdit':commitNoteSignal(f,r);break;
 case 'eveningReview':saveEveningReview(f,r);break;
 case 'sleepEdit':{
  const d=day();supersedeChat(date,'sleep');Object.assign(d,{sleep:+r.sleep,bed:r.bed,wake:r.wake,quality:r.quality,sleepTime:secondsNow()});
  if(r.task&&findTask(r.task))finishTask(findTask(r.task));else done('Сон записан');break}
 case 'waterEdit':supersedeChat(date,'water');day().water=+r.water;done('Итог исправлен');break;
 case 'reefPrefs':p.readAloud=!!r.readAloud;p.still=!!r.still;p.hideReef=!!r.hide;p.privateDuo=!!r.private;p.trainer=!!r.trainer;done('Настройки Рифа сохранены');break;
 default:return foodSubmit(f,r,fd)||connectionSubmit(f,r)||coachSubmit(f,r)
 }
 return true
}
document.addEventListener('input',e=>{if(e.target.id==='queryNotes')$('noteList').innerHTML=searchNotes(e.target.value)});
