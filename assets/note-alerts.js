'use strict';

// Reminder actions never include a note's title or text in the Android intent.
// Recheck the date and profile after unlock and again before committing a change.
function noteWhen(note){return note?.reminder?wallStamp(note.reminder.slice(0,10),note.reminder.slice(11,16)):0}
function noteClock(when){
 return iso(when)+'T'+when.toTimeString().slice(0,5)
}
function noteWhenLabel(value){
 const s=value.slice(0,10);
 return (s===today()?'Сегодня':s===shift(today(),1)?'Завтра':stamp(s))+' · '+value.slice(11,16)
}
function noteReminderRecords(){
 const pending=[],quiet=[],restored=[],past=[],now=Date.now();
 for(const n of p.notes){
  if(n.reminder){
   if(noteWhen(n)<=now)past.push(n);
   else (inQuiet(n.reminder.slice(11,16))?quiet:pending).push(n)
  }else if(n.savedReminder&&+new Date(n.savedReminder)>now)restored.push(n)
 }
 const order=(x,y)=>(x.reminder||x.savedReminder).localeCompare(y.reminder||y.savedReminder);
 return {pending:pending.sort(order),quiet:quiet.sort(order),restored:restored.sort(order),past:past.sort(order).reverse()}
}
function noteAlertLink(){
 const {pending,quiet,restored,past}=noteReminderRecords();
 const next=pending[0];
 const lead=next?noteWhenLabel(next.reminder):quiet.length?'Есть сигналы в тихие часы':restored.length?'Остались выключены после переноса':'Все сигналы прошли';
 return next||quiet.length||restored.length||past.length?
  selectionRow('noteAlerts','lock','Напоминания о заметках',lead,'purple'):
  selectionRow('noteRemind','edit','Заметка с напоминанием','', 'purple')
}
function noteAlerts(){
 const {pending,quiet,restored,past}=noteReminderRecords();
 const list=records=>rows(records.map(n=>selectionRow('noteSignal:'+n.id,'lock',n.title,noteWhenLabel(n.reminder||n.savedReminder),'purple')).join(''));
 sheet('Заметки с напоминанием',
  btn('noteRemind',ic('plus')+' Создать заметку','action row center full')+
  (pending.length?miniTitle('Впереди · '+pending.length)+list(pending)+
    (!Ritm.allowed()?note('Для доставки нужно включить уведомления Android.'):''):note('Предстоящих сигналов нет.'))+
  (quiet.length?miniTitle('Тихие часы')+note('Эти сигналы не прозвучат. Можно изменить время.')+list(quiet):'')+
  (restored.length?miniTitle('Выключены после переноса')+note('Выбери заметку и верни время, если нужен сигнал.')+list(restored):'')+
  (past.length?'<details><summary>Прошедшие · '+past.length+'</summary>'+list(past)+'</details>':'')+
  note('Текст заметки остаётся в приложении. В уведомлении будет общий текст.')+
  btn('alerts','Все напоминания','full ghost'))
}
function noteSignalCard(n){
 const value=n.reminder||n.savedReminder;
 return `<div class="task-brief note-signal">${dot('lock','purple')}<div class="flex"><h3>${esc(n.title)}</h3>${note(value?noteWhenLabel(value):stamp(n.day))}</div></div>`
}
function noteOptions(id){
 const n=p.notes.find(x=>x.id===id);
 if(!n)return noteAlerts();
 sheet('Напоминание о заметке',noteSignalCard(n)+
  (n.text?`<p class="note-excerpt">${esc(n.text)}</p>`:'')+
  btn('note:'+n.id,'Открыть заметку','action full')+
  (n.reminder?btn('deferNote:'+n.id,'Выбрать новое время','outline full')+btn('stopNote:'+n.id,'Снять напоминание','full ghost'):note('Время из копии можно вернуть при редактировании.'))+
  btn('noteAlerts','К списку','full text-button'))
}
// Round up, so the proposed signal never comes earlier than promised.
// Walk forward in real minutes across midnight, quiet hours and clock changes.
function nextNoteTime(from=Date.now()){
 const start=Math.ceil(from/60000)*60000;
 for(let i=0;i<27*60;i++){
  const at=start+i*60000,local=noteClock(new Date(at));
  if(!inQuiet(local.slice(11,16))&&wallStamp(local.slice(0,10),local.slice(11,16))===at)return local
 }
 return ''
}
function noteSignalDraft(n,stop=false,due=0){
 if(!n?.reminder)return toast('У заметки нет напоминания');
 const soon=Date.now()+3600000,proposed=nextNoteTime(soon);
 const early=!due&&noteWhen(n)>Date.now();
 const start=early&&!inQuiet(n.reminder.slice(11,16))?n.reminder:proposed;
 const moved=!early&&proposed&&+new Date(proposed)-soon>=60000;
 sheet(stop?'Снять напоминание?':due?'Напомнить ещё раз?':'Новое время',
  noteSignalCard(n)+form('noteSignalEdit',
   (stop?'':fld('when','Напомнить',start,'datetime-local','required min="1900-01-01T00:00" max="2099-12-31T23:59"')+
    (moved?note('Через час будут тихие часы. Предлагаю напомнить после них.'):'')+
    '<p class="muted" role="status" id="noteAlertHint"></p>')+
   note('Сама заметка останется в дневнике за '+dateInSentence(n.day)+'.'),
   stop?'Снять напоминание':'Сохранить время')+
   btn('hide','Отмена','full ghost'));
 const f=$('noteSignalEdit');
 f.item={profile:p.id,id:n.id,original:n.reminder,due,stop};
 if(!stop){
  const hint=()=>{
   const value=f.elements.when.value,problem=noteTimeIssue(value);
   $('noteAlertHint').textContent=problem||noteWhenLabel(value)+(!Ritm.allowed()?' · Нужны уведомления Android':'');
   f.querySelector('[type=submit],button:not([type])').disabled=!!problem||value===n.reminder
  };
  f.addEventListener('input',hint);hint()
 }
}
function noteTimeIssue(value){
 if(!value||!validDate(value.slice(0,10))||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)||
    !wallExists(value.slice(0,10),value.slice(11)))return 'Проверь дату и время.';
 if(wallStamp(value.slice(0,10),value.slice(11))<=Date.now())return 'Это время уже прошло.';
 if(inQuiet(value.slice(11)))return 'Это тихие часы. Выбери другое время.';
 return ''
}
function validNoteNotice(n,due){
 return n?.reminder&&Number.isFinite(due)&&due===noteWhen(n)&&due<=Date.now()&&Date.now()-due<3*3600000&&!inQuiet(n.reminder.slice(11))
}
function commitNoteSignal(f,r){
 const v=f.item,n=p.notes.find(x=>x.id===v?.id);
 if(!v||f.submitted||!f.isConnected||!n||v.profile!==p.id||v.original!==n.reminder||v.due&&!validNoteNotice(n,v.due)){
  return toast('Напоминание уже изменилось. Проверь его в заметке.')
 }
 if(!v.stop){
  const problem=noteTimeIssue(r.when);
  if(problem)return toast(problem);
  if(r.when===n.reminder)return
 }
 f.submitted=true;
 const previous=noteWhen(n);
 n.reminder=v.stop?'':r.when;delete n.savedReminder;
 if(!done(v.stop?'Напоминание снято. Заметка сохранена.':'Риф напомнит · '+noteWhenLabel(n.reminder)))return;
 Ritm.reviewedNotice?.(n.id,previous);
 if(!v.stop&&!Ritm.allowed())Ritm.permit()
}
function noteNotice(ref,due,action=0){
 const now=Date.now();
 const records=p.notes.filter(n=>n.reminder&&noteWhen(n)<=now&&(ref?n.id===ref:now-noteWhen(n)<4*3600000));
 const match=records.length===1?records[0]:null;
 if(due&&!validNoteNotice(match,due)||action&&(!ref||!due||!match)){
  toast('Напоминание уже изменено или больше не действует.');return true
 }
 prevToday=today();
 date=match?match.day:prevToday;
 go('journal');
 if(match){
  if(action===2||action===3)noteSignalDraft(match,action===3,due);
  else{
   noteEditor(match);
   if(due)Ritm.reviewedNotice?.(match.id,due)
  }
 }else if(records.length)sheet('Напоминания',rows(records.map(n=>selectionRow('note:'+n.id,'lock',n.title,noteWhenLabel(n.reminder))).join('')));
 else if(ref)toast('Это напоминание уже изменено или удалено.');
 return true
}
function noteQuickClick(act,id){
 switch(act){
 case 'noteAlerts':noteAlerts();break;
 case 'noteSignal':noteOptions(id);break;
 case 'stopNote':case 'deferNote':noteSignalDraft(p.notes.find(n=>n.id===id),act==='stopNote');break;
 default:return false;
 }
 return true
}
function notebookRequest(text){
 const plain=text.toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/^риф[\s!,]+/,'').replace(/[?!.]+$/,'').trim();
 if(/^(?:\/заметки|(?:открой |покажи )?(?:мои )?заметки)$/.test(plain))return {type:'search',q:''};
 if(/^(?:открой |покажи )?(?:мои )?(?:напоминания о заметках|заметки с напоминани(?:ем|ями))$/.test(plain))return {type:'notes'};
 if(/^(?:открой |покажи )?(?:мои )?(?:напоминания|все напоминания)$/.test(plain))return {type:'all'};
 const match=text.trim().match(/^(?:риф[\s!,]+)?(?:найди|поищи|покажи) (?:мои |мою |в )?заметк(?:у|и|ах)\s+(?:(?:про|о|об|по слову|со словом)\s+)?(.+)$/i);
 if(match)return {type:'search',q:match[1].replace(/^[«" ]+|[»" ?!.]+$/g,'').slice(0,200)};
 return null
}
function openNotebook(request){
 draft='';transcript=false;$('draft').value='';route();
 if(request.type==='all')alerts();
 else if(request.type==='notes')noteAlerts();
 else searchNotePanel(request.q)
}
function searchNotePanel(value=''){
 sheet('Все заметки','<label>Поиск за все дни<input type="search" id="queryNotes" placeholder="По словам из записи"></label><div class="rows" id="noteList">'+searchNotes(value)+'</div>');
 $('queryNotes').value=value
}
