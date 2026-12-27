function needsSetup(){return !!(p&&!window.demoMode&&!p.ready3)}
function estimatePlan(r){
 if(!(r.age>=19&&r.age<=78&&r.height>=100&&r.weight>=30))return null;
 const kcal=Math.round((10*r.weight+6.25*r.height-5*r.age+Number(r.sex))*r.factor);
 return kcal>0?{kcal,grams:[Math.round(kcal*.2/4),Math.round(kcal*.3/9),Math.round(kcal*.5/4)]}:null
}
function eventForm(){
 if(attachment||medical||pending)return false;
 const s=draft.trim();
 let m=s.match(/^\/?(?:врач|визит|запись к врачу)\s+(.+?)\s+(сегодня|завтра|\d{4}-\d\d-\d\d)\s+(?:в\s+)?([01]?\d|2[0-3]):([0-5]\d)$/i);
 if(m){
  visit();let f=$('appointment').elements;
  f.title.value=m[1];f.when.value=(m[2].toLowerCase()==='сегодня'?today():m[2].toLowerCase()==='завтра'?shift(today(),1):m[2])+'T'+m[3].padStart(2,'0')+':'+m[4];updateVisitHint();$('appointment').initial=draftSignature($('appointment'))
 }else if(m=s.match(/^\/?анализ\s+(.+?)\s+(\d+(?:[.,]\d+)?)\s+(\S+)$/i)){
  lab({name:m[1],value:m[2].replace(',','.'),unit:m[3]})
 }else if(m=s.match(/^\/?напомни\s+(английский|программирование)\s+(?:в\s+)?([01]?\d|2[0-3]):([0-5]\d)$/i)){
  alarm(p.reminders.findIndex(x=>x.type===(m[1].toLowerCase()==='английский'?2:3)));
  $('alarmForm').elements.time.value=m[2].padStart(2,'0')+':'+m[3];$('alarmForm').elements.on.checked=true
 }else return false;
 $('sheet').dataset.fromChat='1';return true
}
function recalculate(){
 const plan=estimatePlan(p.body);p.target=plan?.kcal||0;p.macros=plan?.grams||[];p.autoPlan=!!plan
}
function voiceInput(){
 stopReading();
 if(!Ritm.transcribe||p.androidSpeech)return dictate();
 if(voicePending?.active)return Ritm.finishVoice();
 if(voicePending)return toast('Дождись расшифровки');
 const account=activeAccount('voice');
 if(!account)return sheet('Голос Рифа',note('Для расшифровки через OpenAI нужен ключ OpenAI. Бесплатно можно набирать текст вручную. Диктовка Android зависит от системного сервиса и может использовать сеть.')+
  btn('aiSettings','Подключить OpenAI','action full')+btn('dictateOnce','Диктовка Android на этот раз','full')+btn('hide','Написать текст','ghost full'));
 if(p.voiceConsent!==account.id){
  if(!confirm('Аудио до 60 секунд будет отправлено в OpenAI для расшифровки. Возможна плата по тарифу API. Нажми микрофон ещё раз, чтобы остановить. Текст проверишь перед отправкой. Продолжить?'))return;
  p.voiceConsent=account.id;save()
 }
 voicePending={id:p.id,date,token:uid(),cloud:true};Ritm.transcribe(p.id,voicePending.token)
}
window.voiceCancelled=token=>{if(token&&token!==voicePending?.token)return;voicePending=null;paintVoice();route()};
window.recording=(token,state)=>{
 if(voicePending?.token!==token)return;
 voicePending.active=state==='start';paintVoice()
};
function paintVoice(){speechStatus()}
