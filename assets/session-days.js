'use strict';

// Inline forms survive page redraws and an incoming notification. These edits are
// session-only, scoped to the current profile, and never enter an AI request.
const volatileForms=new Map();
const pageFields=['health','move','steps','weight','focus','intention'];
let waitingNotices=[],lessonOnReturn=false,composerDay='';
const parkedDrafts=new Map(),failedDrafts=new Map();
function resetDaySession(){
 volatileForms.clear();waitingNotices=[];lessonOnReturn=false;prevToday=today();
 parkedDrafts.clear();failedDrafts.clear();composerDay=''
}
function mountDayForms(){
 for(const id of pageFields){
  const f=$(id);if(!f||!$('page').contains(f))continue;
  const key=date+'_'+id;
  f.sessionKey=key;
  const initial=Object.fromEntries(new FormData(f));
  for(const [name,value] of Object.entries(volatileForms.get(key)||{})){
   const input=f.elements.namedItem(name);
   if(input)input.value=value
  }
  const status=document.createElement('small');status.className='inline-draft';
  status.textContent='Не сохранено · '+stamp(date);status.hidden=!volatileForms.has(key);
  f.appendChild(status);
  const remember=()=>{
   const entries=[...new FormData(f)].filter(([k,v])=>v!==initial[k]);
   if(entries.length)volatileForms.set(key,Object.fromEntries(entries));else volatileForms.delete(key);
   status.hidden=!entries.length
  };
  f.addEventListener('input',remember);f.addEventListener('change',remember)
 }
}
function pageHasDraft(){
 return [...$('page').querySelectorAll('form')].some(f=>f.sessionKey&&volatileForms.has(f.sessionKey))
}
// Chat drafts live in memory only. Keep the date they were typed for, even
// when a notification or a midnight rollover changes the date of the page.
function currentDraft(){
 if(!draft.trim()&&!attachment)return null;
 return {text:draft,file:attachment,medical,coach:coachDraft,transcript}
}
function setCurrentDraft(entry){
 draft=entry?.text||'';attachment=entry?.file||'';selection='';
 medical=!!entry?.medical;coachDraft=!!entry?.coach;transcript=!!entry?.transcript
}
function draftFor(s){
 return composerDay&&composerDay!==s?parkedDrafts.get(s):currentDraft()
}
function mountChatDay(s){
 if(!composerDay)composerDay=s;
 if(composerDay===s)return;
 const entry=currentDraft();
 if(entry)parkedDrafts.set(composerDay,entry);
 setCurrentDraft(parkedDrafts.get(s));parkedDrafts.delete(s);
 composerDay=s
}
function unsavedSession(){
 return !!(volatileForms.size||parkedDrafts.size||failedDrafts.size||currentDraft()||voicePending||pending)
}
function confirmExit(){
 return !unsavedSession()||confirm('В профиле остались черновики или незавершённый запрос. При выходе они исчезнут. Выйти?')
}
function startChatDraft(text,opts={}){
 if(pending||voicePending){toast('Заверши запись или дождись ответа Рифа');return false}
 const entry=draftFor(date);
 const same=entry&&!entry.file&&entry.text===text&&entry.medical===!!opts.medical&&entry.coach===!!opts.coach;
 if(entry&&!same&&!confirm('Заменить черновик за '+stamp(date)+(entry.file?' и убрать вложение':'')+'?'))return false;
 mountChatDay(date);
 setCurrentDraft({text,medical:opts.medical,coach:opts.coach});
 go('chat');jump();
 if(opts.file)pickAttachment();
 else if(opts.focus)$('draft')?.focus();
 return true
}
function resetEmptyDraft(){
 if(draft.trim()||attachment)return;
 medical=coachDraft=transcript=false;
 for(const el of document.querySelectorAll('[data-act="clearCoach"],[data-act="clearMedical"]'))el.remove()
}
function recoverQuestion(q){
 const item={text:q.original||'',file:q.file||'',medical:q.medical,coach:q.coach,transcript:q.transcript};
 if(draftFor(q.date))failedDrafts.set(q.date,item);
 else if(composerDay&&composerDay!==q.date)parkedDrafts.set(q.date,item);
 else{composerDay=q.date;setCurrentDraft(item)}
}
function otherDraftCount(){return parkedDrafts.size+failedDrafts.size}
function otherDrafts(){
 const body=[];
 for(const [list,kind] of [[failedDrafts,'failed'],[parkedDrafts,'parked']]){
  for(const s of [...list.keys()].sort().reverse()){
   const d=list.get(s);
   const name=kind==='failed'?'Вопрос без ответа':'Черновик';
   const label=name+(d?.file?' · с файлом':'');
   body.push('<div class="row">'+btn('returnDraft:'+s+':'+kind,prettyDate(s)+'<small>'+label+'</small>','entry flex')+icon('dropChatDraft:'+s+':'+kind,'x','Удалить · '+stamp(s))+'</div>')
  }
 }
 if(!body.length){hide();render();return}
 sheet('Черновики',note('Останутся в памяти до выхода из профиля или закрытия приложения.')+rows(body.join('')))
}
function pickDraft(s,kind,remove=false){
 if(pending||voicePending)return toast('Дождись ответа или заверши запись');
 const list=kind==='failed'?failedDrafts:parkedDrafts;
 const entry=list.get(s);
 if(!entry)return;
 if(remove){
  if(confirm('Удалить черновик за '+stamp(s)+(entry.file?' вместе с вложением':'')+'?')){
   list.delete(s);render();otherDrafts()
  }
  return
 }
 if(kind==='failed'&&draftFor(s)&&!confirm('Заменить текущий черновик за '+stamp(s)+' вопросом без ответа?'))return;
 mountChatDay(s);date=s;
 list.delete(s);setCurrentDraft(entry);hide();render();jump()
}
function rolloverDay(){
 const now=today();
 if(now===prevToday||!p||planner||tour||!zHidden()||!$('writeProblem').hidden)return;
 if(tab==='chat'&&(draft||pending||attachment||voicePending))return;
 if(pageHasDraft()||document.activeElement?.matches('input,textarea,select'))return;
 const follow=date===prevToday||tab==='today';prevToday=now;
 if(follow){date=now;render()}
 plan()
}
function resumeDay(){
 rolloverDay();
 if(p?.returnLesson)lessonOnReturn=true;
 resumeNotices()
}
function noticeBlocked(){
 const current=$('quiet');
 const idleList=current&&current.initial===draftSignature(current)&&!current.contains(document.activeElement);
 return !p||needsSetup()||planner||voicePending||!$('writeProblem').hidden||!zHidden()&&!idleList||
  tab==='chat'&&(draft||pending||attachment)
}
function resumeNotices(){
 if(!p||noticeBlocked())return;
 if(waitingNotices.length){
  const notice=waitingNotices.shift();
  if(notice.profile===p.id&&Date.now()-notice.at<3*3600000)showDailyNotice(notice.type,notice.ref,notice.due,notice.action);
  return
 }
 if(lessonOnReturn){lessonOnReturn=false;checkLesson()}
}
function queueDailyNotice(type,ref,due=0,action=0){
 if(!p||needsSetup()||!/^\d{1,2}$/.test(type)||+type>19)return;
 if(ref&&!/^[a-z0-9]{5,40}$/i.test(ref))return;
 if(tour)endTour();
 if(!noticeBlocked())return showDailyNotice(String(type),ref,due,action);
 const queued=waitingNotices.find(n=>n.type===String(type)&&n.ref===ref);
 if(queued)Object.assign(queued,{due,action,at:Date.now()});
 else{
  waitingNotices.push({type:String(type),ref,due,action,at:Date.now(),profile:p.id});
  waitingNotices=waitingNotices.slice(-12)
 }
 toast('Открою напоминание, когда ты закончишь ввод.')
}
// A new quick entry from the home screen must not land on yesterday, even if
// Android suspended interval callbacks while the device was locked.
document.addEventListener('click',()=>{
 if(tab==='today'&&date!==today())rolloverDay()
},true);
