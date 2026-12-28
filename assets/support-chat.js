'use strict';

// Match the whole request. Negations, questions, reports of use and unrelated wishes stay untouched.
function urgeSignal(text){
 if(typeof text!=='string'||text.length>160)return null;
 const line=text.trim().toLowerCase().replace(/ё/g,'е').replace(/[.!…]+$/,'')
  .replace(/[,—:–]+/g,' ').replace(/\s+/g,' ').trim();
 if(line==='/пауза')return 'choose';
 const root=line.replace(/^(?:(?:риф|я|мне|меня|у меня|сейчас|опять|очень|снова|сильно|прямо|прям) )+/,'');
 const hit=root.match(/^(тянет|хочется|хочу|появилась тяга|тяга|накрывает)(?: (.+))?$/);
 if(!hit)return null;
 const wish=(hit[2]||'').replace(/^(?:(?:опять|сейчас|снова|сильно|очень|прямо|прям) )+/,'')
  .replace(/ (?:опять|сейчас|снова|сильно|очень)$/,'').replace(/^(?:к|на) /,'');
 if((!wish||/^(?:очень|сильно|снова|опять|сейчас)$/.test(wish))&&['тянет','тяга','появилась тяга'].includes(hit[1]))return 'choose';
 if(/^(?:вейп[ау]?|парить|попарить|электронную сигарету|сделать затяжку вейпа)$/.test(wish))return 'vape';
 if(/^(?:сигарет[уаы]?|сигаретам|сигарете|табаку|закурить|выкурить сигарету|покурить сигарету)$/.test(wish))return 'smoke';
 if(/^(?:покурить|курить|затянуться|сделать затяжку)$/.test(wish))return 'nicotine';
 if(/^(?:энергетик[ау]?|энергетикам|выпить энергетик[а]?)$/.test(wish))return 'drink';
 if(/^(?:алкогол[ьюя]|пива|пиво|вина|вино|выпить пива|выпить алкоголь)$/.test(wish))return 'alcohol';
 return null
}
function showSupport(signal){
 const kind=Object.hasOwn(kinds,signal)?signal:'';
 const choices=kind?[kind]:signal==='nicotine'?['smoke','vape']:['smoke','vape','drink','alcohol'];
 const option=kind?btn('recordSupport:'+kind,'Оценить тягу · '+esc(kinds[kind]),'outline full'):
  `<div class="support-picks" role="group" aria-label="Оценить тягу">
    <p>Если хочешь оценить тягу</p>
    ${choices.map(k=>btn('recordSupport:'+k,esc(kinds[k]))).join('')}
   </div>`;
 sheet('Я рядом',`<section id="supportChoice">
   <div class="task-brief"><div class="flex">${tagText(ic('lock')+' На телефоне')}
    <h3>Можно просто сделать паузу.</h3></div>${reef('listen','small-pet')}</div>
   ${btn('quietSupport',ic('pause')+' Побыть с Рифом · 1 мин','action full')}
   ${note('Без оценок и записей в дневнике.')}
   ${kind?personalStepReminder(kind):''}
   ${option}
   ${note('Пауза и оценки не попадут в переписку и не уйдут модели.')}
   ${btn('hide','Вернуться в чат','ghost full')}
  </section>`);
 $('supportChoice').options={profile:p.id,choices}
}
function supportFromChat(text){
 const signal=urgeSignal(text);
 if(!signal)return false;
 // Do not keep a copy in message history, in the next model context or on the reusable sheet.
 if(draft.trim()===text.trim()){
  draft='';transcript=false;
  if(!attachment){
   medical=false;coachDraft=false;
   document.querySelector('[data-act="clearCoach"]')?.remove()
  }
  if($('draft')){$('draft').value='';resizeDraft();route()}
 }
 showSupport(signal);
 return true
}
function supportChatClick(act,id){
 switch(act){
 case 'personalStep':editPersonalStep(id);break;
 case 'erasePersonalStep':savePersonalStep(null,true);break;
 case 'revealPersonalStep':togglePersonalStep();break;
 case 'pauseSupport':
  if(!supportFromChat(draft.trim()))showSupport('choose');
  break;
 case 'quietSupport':
  runReefPause({quiet:true,profile:p.id,day:date});
  break;
 case 'recordSupport':{
  const choice=$('supportChoice')?.options;
  if(choice?.profile!==p.id||!choice.choices.includes(id))break;
  if(!isToday()){
   if(draft||attachment){toast('Для оценки открой сегодняшний чат после работы с черновиком.');break}
   date=today();render()
  }
  quitMode=id;urgePanel(true);
  break}
 default:return false;
 }
 return true
}
function finishQuietSupport(){
 sheet('Пауза завершена',
  `<div class="task-brief"><div class="flex"><h3>Можно идти в своём темпе.</h3>
   ${note('Ничего не записано.')}</div>${reef('welcome','small-pet')}</div>`+
  btn('hide',tab==='chat'?'Вернуться в чат':'Закрыть','action full')+btn('quietSupport','Ещё одна минута','outline full'))
}
