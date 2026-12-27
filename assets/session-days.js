'use strict';

// Inline forms survive page redraws and an incoming notification. These edits are
// session-only, scoped to the current profile, and never enter an AI request.
const volatileForms=new Map();
const pageFields=['health','move','steps','weight','focus','intention'];
let waitingNotices=[],lessonOnReturn=false,hiddenChatDay='';
function resetDaySession(){
 volatileForms.clear();waitingNotices=[];lessonOnReturn=false;hiddenChatDay='';prevToday=today()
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
function protectChatDay(){
 if(tab==='chat'&&(draft||attachment))hiddenChatDay=date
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
 return !p||needsSetup()||planner||voicePending||!$('writeProblem').hidden||!zHidden()||
  tab==='chat'&&(draft||pending||attachment)
}
function resumeNotices(){
 if(!p||noticeBlocked())return;
 if(waitingNotices.length){
  const notice=waitingNotices.shift();
  if(notice.profile===p.id&&Date.now()-notice.at<3*3600000)showDailyNotice(notice.type,notice.ref);
  return
 }
 if(lessonOnReturn){lessonOnReturn=false;checkLesson()}
}
function queueDailyNotice(type,ref){
 if(!p||needsSetup()||!/^\d{1,2}$/.test(type)||+type>19)return;
 if(ref&&!/^[a-z0-9]{5,40}$/i.test(ref))return;
 if(tour)endTour();
 if(!noticeBlocked())return showDailyNotice(String(type),ref);
 if(!waitingNotices.some(n=>n.type===type&&n.ref===ref)){
  waitingNotices.push({type:String(type),ref,at:Date.now(),profile:p.id});
  waitingNotices=waitingNotices.slice(-12)
 }
 toast('Открою напоминание, когда ты закончишь ввод.')
}
// A new quick entry from the home screen must not land on yesterday, even if
// Android suspended interval callbacks while the device was locked.
document.addEventListener('click',()=>{
 if(tab==='today'&&date!==today())rolloverDay()
},true);
