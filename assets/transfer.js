'use strict';

// Files are decrypted by Android. No provider keys are part of the journal.
let restoreOptions=null;
function backup(restore){
 const help=restore?
  'Открой свою копию .ritm. Создам отдельный профиль. Текущие записи сохранятся. Подключения к ИИ и часам нужно настроить заново.':
  'В копию войдут записи, чаты и фото текущего профиля. Ключи ИИ останутся на телефоне. Без пароля копию открыть нельзя.';
 sheet(restore?'Восстановить копию':'Защитить копию',note(help)+
  form(restore?'recover':'backupForm',
   fld('password','Пароль от 10 символов','','password','required minlength=10 maxlength=256 autocomplete="new-password"')+
   (restore?checkRow('resumeReminders','Вернуть напоминания',false,'Расписание, вопросы Рифа на телефоне, дела, заметки и визиты. Облачные вопросы останутся выключенными.'):
    fld('confirm','Повтори пароль','','password','required minlength=10 maxlength=256 autocomplete="new-password"')),
   restore?'Выбрать файл':'Выбрать место сохранения'))
}
function restoreProfile(u,alarms){
 const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
 const isClock=x=>typeof x==='string'&&/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(x);
 const localTime=t=>typeof t==='string'&&validDate(t.slice(0,10))&&t[10]==='T'&&isClock(t.slice(11));
 const objects=v=>Array.isArray(v)&&v.every(record);
 const require=ok=>{if(!ok)throw Error('backup')};
 require(record(u)&&u.v2&&typeof u.name==='string'&&record(u.days)&&Array.isArray(u.quiet)&&u.quiet.length===2&&u.quiet.every(isClock));
 for(const k of ['habits','studies','messages','reminders','labs','visits'])require(objects(u[k]));
 if(u.foodLabels!=null)require(validFoodLabels(u.foodLabels));
 if(u.savedShop!=null)require(validateSavedShop(u.savedShop));
 if(u.codePractice!=null)require(validCodePractice(u.codePractice));
 if(u.lessonTime!=null)require(validLessonClock(u.lessonTime));
 if(u.personalSteps!=null){
  require(record(u.personalSteps));
  for(const [k,v] of Object.entries(u.personalSteps))require(Object.hasOwn(kinds,k)&&typeof v==='string'&&v.length<=140)
 }
 if(u.goalArchive!=null){
  require(record(u.goalArchive));
  for(const [group,list] of Object.entries(u.goalArchive)){
   require(['habits','studies'].includes(group)&&objects(list));
   const ids=new Set(u[group].map(h=>h.id));
   for(const h of list){
    require(typeof h.name==='string'&&typeof h.id==='string'&&!ids.has(h.id));
    if(h.tag!=null)require(Object.hasOwn(kinds,h.tag));
    if(group==='studies')require(Number.isFinite(+h.goal)&&+h.goal>0);
    ids.add(h.id)
   }
  }
 }
 // Legacy user-authored text can contain quotes, comparison signs or ampersands.
 const fields=new Set(['name','note','title','text','info','journal','therapy','code','intent','memory','exercise','detail','result','memo','work','label','prompt','recipe','shop','origin','source','language','level','ref','unit','value','logged','situation','reason','trigger','wishes','pantry','comment','noteText','how','tip']);
 const projectGoals=new Set();
 if(u.workProjects!=null){
  require(objects(u.workProjects));
  for(const x of u.workProjects){
   require(typeof x.id==='string'&&typeof x.title==='string'&&typeof x.goal==='string'&&x.title.length<=60&&x.goal.length<=160);
   if(x.deadline!=null)require(validDate(x.deadline)&&x.deadline>='1900-01-01'&&x.deadline<='2099-12-31');
   projectGoals.add(x)
  }
 }
 const inspect=(v,k='',depth=0)=>{
  require(depth<=40);
  if(v&&typeof v==='object'){
   for(const [a,b] of Object.entries(v)){
    require(!['__proto__','prototype','constructor'].includes(a)&&!/[<>"'&]/.test(a));
    inspect(b,(projectGoals.has(v)&&a==='goal'||v===u.personalSteps&&Object.hasOwn(kinds,a))?'text':a,depth+1)
   }
  }else if(typeof v==='string'){
   if(k==='id'||k==='snap')require(/^[a-z0-9]{2,40}$/.test(v));
   if(!fields.has(k))require(!/[<>"'&]/.test(v))
  }else if(typeof v==='number')require(Number.isFinite(v))
 };
 inspect(u);
 for(const [key,d] of Object.entries(u.days)){
  require(validDate(key)&&record(d));
  d.food??=[];d.moves??=[];d.habits??={};d.study??={};
  require(objects(d.food)&&objects(d.moves)&&record(d.study)&&record(d.habits));
  for(const entry of d.food)if(entry.batch!=null){
   const b=entry.batch;
   require(record(b)&&objects(b.items));
   if(b.total!=null)require(record(b.total)&&b.items.length===0);
   require(b.items.every(x=>typeof x.name==='string'&&Number.isFinite(x.amount)));
   require(!servingMath(b).error)
  }
  for(const name of ['lessons','uses','coffee'])if(d[name]!=null)require(objects(d[name]));
  if(d.snap!==undefined)require(typeof d.snap==='string'&&/^[a-z0-9]{5,40}$/.test(d.snap))
 }
 for(const v of u.visits){
  require(localTime(v.when)&&Number.isFinite(+v.lead)&&+v.lead>=0);
  if(!alarms)v.muted=true
 }
 for(const r of u.reminders){
  require(isClock(r.time)&&typeof r.days==='string'&&/^[1-7]*$/.test(r.days)&&Number.isInteger(r.type)&&r.type>=0&&r.type<=19);
  if(r.type===7&&r.subject)require(Object.hasOwn(topicInfo,r.subject)&&(!Object.hasOwn(r,'mins')||Number.isInteger(r.mins)&&r.mins>0&&r.mins<=240));
  r.on=alarms&&r.on===true
 }
 upgrade(u);
 require(objects(u.tasks)&&objects(u.notes)&&Array.isArray(u.trackers)&&record(u.dayPlans)&&record(u.routine));
 require(Array.isArray(u.routine.areas)&&isClock(u.routine.time));
 require(validActivityHours(u));
 if(u.routine.bounds!=null)require(objects(u.routine.bounds)&&u.routine.bounds.length<=2&&u.routine.bounds.every(v=>isClock(v.time)&&Number.isInteger(v.until)&&v.until>timeInt(v.time)&&v.until<=1440));
 if(u.routine.split)require(isClock(u.routine.secondTime)&&Number.isInteger(u.routine.secondMins)&&u.routine.secondMins>0&&u.routine.secondMins<=240&&u.routine.minutes>u.routine.secondMins&&u.routine.minutes-u.routine.secondMins<=240);
 for(const t of u.tasks){
  require(validDate(t.day)&&isClock(t.time)&&typeof t.title==='string'&&Number.isInteger(t.mins)&&(t.mins>=1||t.mins===0&&t.kind==='duo'&&t.state==='done'&&t.reportOnly===true)&&t.mins<=1440);
  if(t.kind==='duo'&&t.subject)require(Object.hasOwn(topicInfo,t.subject));
  if(t.repeatDay!=null)require(validDate(t.repeatDay));
  if(t.snoozeAt!=null)require(Number.isSafeInteger(t.snoozeAt)&&t.snoozeAt>0);
  t.remind=alarms&&t.remind===true;
  if(!alarms)delete t.snoozeAt
 }
 // Undoing a lesson can put its old task back into the plan. Honour the
 // same opt-in for these saved snapshots, including snoozed reminders.
 for(const message of u.messages){
  if(message.menuDay!=null)require(validDate(message.menuDay));
  if(message.basket)require(validDate(message.date));
  if(message.changes==null)continue;
  require(objects(message.changes));
  for(const a of message.changes){
   require(typeof a.type==='string'&&validDate(a.s));
   if(a.type!=='lessonReport'||!a.previous)continue;
   const t=a.previous;
   require(record(t)&&t.id===a.id&&t.kind==='duo'&&t.day===a.s&&isClock(t.time)&&
    t.state==='todo'&&(!t.subject||Object.hasOwn(topicInfo,t.subject))&&
    Number.isInteger(t.mins)&&t.mins>=1&&t.mins<=1440);
   t.remind=alarms&&t.remind===true;
   if(!alarms)delete t.snoozeAt
  }
 }
 for(const n of u.notes){
  require(validDate(n.day)&&typeof n.text==='string'&&typeof n.title==='string'&&(!n.reminder||localTime(n.reminder)));
  if(!alarms&&n.reminder){n.savedReminder=n.reminder;n.reminder=''}
 }
 for(const key of ['focus','balance','lastCheck','returnLesson','voiceConsent','unreadCoach','preciseAlerts'])delete u[key];
 u.readAloud=false;u.autoBalance=false;u.autoWatch=false;u.dialogue=!!(alarms&&u.dialogue===true&&u.reminders.some(r=>r.on&&[4,8,9].includes(r.type)));u.coachAI=false;
 return u
}
function discardRestoredPhotos(u){
 // Only Android-generated staging IDs can belong to this particular restore.
 const inUse=new Set(db.users.flatMap(user=>Object.values(user.days).map(day=>day.snap)));
 for(const d of Object.values(u?.days||{})){
  if(typeof d?.snap==='string'&&/^[a-f0-9]{32}$/.test(d.snap)&&!inUse.has(d.snap))Ritm.erasePhoto?.(d.snap)
 }
}
// Do not greet a person by a chain of generated backup suffixes. Legacy
// names are recognised only by the four-character suffix of that profile ID.
function profileCallName(u){
 const name=u.name.trim();
 if(Number.isSafeInteger(u.copyNumber)&&u.copyNumber>0&&name.endsWith(' · копия '+u.copyNumber))
  return name.slice(0,name.lastIndexOf(' · копия ')).trim();
 if(typeof u.id==='string'&&u.id.length>=4&&name.endsWith(' · копия '+u.id.slice(-4)))return name.replace(/(?: · копия [a-z0-9]{4})+$/i,'').trim();
 return name
}
function restoredProfileName(u){
 const root=profileCallName(u).replace(/\s+/g,' ')||'Мой профиль';
 const names=new Set(db.users.map(v=>v.name.trim().toLocaleLowerCase('ru')));
 for(let copy=0;copy<=names.size;copy++){
  const suffix=copy?' · копия '+copy:'';
  let name='';
  for(const char of root){
   if(name.length+char.length+suffix.length>64)break;
   name+=char
  }
  name=name.trimEnd()+suffix;
  if(!names.has(name.toLocaleLowerCase('ru')))return {name,copy}
 }
}
window.transferResult=(id,val)=>{
 const alarms=!!(restoreOptions?.profile===id&&restoreOptions.alarms);
 if(val==='busy')return toast('Дождись окончания операции');
 restoreOptions=null;
 if(val==='cancel')return;
 if(val==='ok'){if(id===p?.id)toast('Зашифрованная копия сохранена');return}
 let u;
 try{
  u=JSON.parse(val);
  if(id!==p?.id){discardRestoredPhotos(u);return}
  restoreProfile(u,alarms)
 }catch(e){
  discardRestoredPhotos(u);
  return toast('Проверь пароль и файл резервной копии')
 }
 const detail=alarms?'Будут включены сохранённые напоминания.':'Напоминания останутся выключенными.';
 const label=restoredProfileName(u);
 if(!confirmExit()||!confirm('Восстановить «'+label.name+'» как отдельный профиль? '+detail)){discardRestoredPhotos(u);return}
 u.id=uid();u.name=label.name;
 if(label.copy)u.copyNumber=label.copy;else delete u.copyNumber;
 db.users.push(u);login(u.id);
 if(!$('writeProblem').hidden)return;
 toast(alarms?'Копия восстановлена вместе с напоминаниями.':'Копия восстановлена. Напоминания выключены.');
 if(alarms&&!Ritm.allowed()&&(u.reminders.some(r=>r.on)||u.tasks.some(taskAlert)||u.notes.some(n=>n.reminder)||u.visits.some(v=>!v.done&&!v.muted)))Ritm.permit()
};

function profileRemoval(){
 if(!Ritm.removeProfile)return;
 if(pending||voicePending||autoReply||restoreOptions)return toast('Дождись завершения текущего действия');
 sheet('Удалить профиль?',note('На телефоне будут удалены дневник, напоминания, фото и API-ключи профиля «'+esc(p.name)+'». Остальные профили и копии .ritm сохранятся.')+
  btn('backup','Сначала создать копию','full outline')+
  form('removeProfile',fld('name','Введи имя профиля для подтверждения','','text','required autocomplete="off"')+
   note('Вернуть записи можно будет только из копии. Удаление ключа с телефона не отзывает его у провайдера.'),'Удалить профиль «'+esc(p.name)+'»')+
  btn('hide','Отмена','full ghost'));
 $('removeProfile').querySelector('button').className='danger full'
}
function removeLocalProfile(r){
 if(!Ritm.removeProfile||r.name.trim()!==p.name)return toast('Имя не совпадает');
 if(pending||voicePending||autoReply||restoreOptions)return toast('Сначала заверши текущее действие');
 if(!confirm('Удалить «'+p.name+'» вместе со всеми записями на этом телефоне?'))return;
 if(!Ritm.removeProfile(p.id))return toast('Удалить не удалось. Заверши перенос и попробуй снова.');
 db.users=db.users.filter(user=>user!==p);
 login();toast('Профиль удалён')
}
