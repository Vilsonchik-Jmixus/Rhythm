'use strict';

let speechJob=null;
const canRead=()=>!!p?.readAloud&&!!Ritm.readAloud&&!window.demoMode;
function readLabel(id){
 if(speechJob?.id===id){
  return '<span class="speech-meter" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'+
   (speechJob.ready?'Остановить':'Отменить')
 }
 return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M3 9h4l5-4v14l-5-4H3z M16 9q3 3 0 6M19 6q6 6 0 12"/></svg>Послушать'
}
function readButton(id){
 if(!canRead()||!id)return '';
 return btn('readAloud:'+id,readLabel(id),'read-aloud ghost')
}
function reflectSpeech(){
 document.body.classList.toggle('speaking',!!speechJob?.ready);
 document.querySelectorAll('.read-aloud').forEach(el=>{
  const id=el.dataset.act.split(':')[1];
  el.innerHTML=readLabel(id);
  el.setAttribute('aria-pressed',speechJob?.id===id?'true':'false')
 })
}
function stopReading(){
 if(!speechJob)return;
 speechJob=null;Ritm.stopReading?.();reflectSpeech()
}
function readReply(id){
 const playing=speechJob?.id===id;
 stopReading();
 if(playing||!canRead())return;
 if(voicePending)return toast('Сначала заверши диктовку');
 const msg=id==='week'?$('sheet').weekSpoken:id==='hello'?$('greeting')?.textContent:p.messages.find(x=>x.id===id&&!x.mine&&x.date===date)?.text;
 if(!msg?.trim())return;
 speechJob={id,token:uid(),ready:false};
 reflectSpeech();
 Ritm.readAloud(speechJob.token,msg)
}
window.readAloudStatus=(token,state)=>{
 if(token!==speechJob?.token)return;
 if(state==='playing')speechJob.ready=true;
 else{
  speechJob=null;
  if(state==='unavailable')toast('Нужен установленный русский голос без сети. Проверь синтез речи в Android.');
  if(state==='busy')toast('Сейчас звук занят. Попробуй чуть позже.');
  if(state==='error')toast('Не получилось прочитать этот ответ.')
 }
 reflectSpeech()
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopReading()});
