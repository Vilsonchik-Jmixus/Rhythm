'use strict';

// One private preference per profile and habit kind, independent of diary entries.
function personalStepText(kind){
 if(!Object.hasOwn(kinds,kind))return '';
 const text=p?.personalSteps?.[kind];
 return typeof text==='string'?text.trim().slice(0,140):''
}
function personalStepButton(kind){
 return btn('personalStep:'+kind,ic('lock')+' Что мне помогает','full row center text-button')
}
function editPersonalStep(kind){
 if(!p||kind!==quitMode||!Object.hasOwn(kinds,kind))return;
 const previous=personalStepText(kind);
 sheet('Что мне помогает',tagText(kinds[kind]+' · На телефоне')+
  form('personalStepEdit',
   `<label>Мой шаг
    <textarea name="step" required maxlength="140" rows="3" placeholder="Например, выйти на воздух" autocomplete="off" spellcheck="false"></textarea>
   </label>`+
   note('При тяге нажми «Показать мой шаг». Текст не попадёт в чат и уведомления.'),
   previous?'Сохранить изменения':'Сохранить шаг')+
  (previous?btn('erasePersonalStep','Удалить шаг','full ghost'):''));
 const f=$('personalStepEdit');
 f.owner={profile:p.id,kind};
 f.elements.step.value=previous;
 f.initial=draftSignature(f)
}
function savePersonalStep(values,erase=false){
 const owner=$('personalStepEdit')?.owner;
 if(!owner||owner.profile!==p?.id||owner.kind!==quitMode||!Object.hasOwn(kinds,owner.kind))return;
 const kind=owner.kind;
 if(erase){
  if(!personalStepText(kind)||!confirm('Удалить шаг из раздела «'+kinds[kind]+'»?'))return;
  delete p.personalSteps[kind];
  if(!Object.keys(p.personalSteps).length)delete p.personalSteps
 }else{
  const text=String(values?.step||'').trim().replace(/\s+/g,' ');
  if(!text||text.length>140)return toast('Напиши короткий шаг до 140 символов');
  p.personalSteps={...p.personalSteps,[kind]:text}
 }
 if(save()){quit(kind);toast(erase?'Шаг удалён':'Шаг сохранён')}
}
// No private text in markup or hidden accessibility nodes. Reveal on an explicit tap only.
function personalStepReminder(kind){
 if(!personalStepText(kind))return '';
 return `<section class="step-reminder">
  <button type="button" class="row center" aria-expanded="false" aria-controls="myStep" data-act="revealPersonalStep">
   ${ic('lock')}<span>Показать мой шаг</span>
  </button>
  <p id="myStep" hidden></p>
 </section>`
}
function togglePersonalStep(){
 const target=$('myStep');
 if(!target)return;
 const chat=$('supportChoice')?.options;
 const review=$('habitReview')?.owner;
 const owner=chat?{profile:chat.profile,kind:chat.choices.length===1?chat.choices[0]:''}:review||$('urgeForm')?.owner;
 // Hiding must still work if a date changed while the app was in the background.
 if(target.hidden){
  if(!owner||owner.profile!==p?.id)return;
  if(!chat&&(owner.day!==date||!isToday()))return;
  if(!chat&&!review&&owner.kind!==quitMode)return
 }
 const text=target.hidden?personalStepText(owner.kind):'';
 const button=target.previousElementSibling;
 target.textContent=text;target.hidden=!text;
 button.setAttribute('aria-expanded',String(!!text));
 button.querySelector('span').textContent=text?'Скрыть мой шаг':'Показать мой шаг'
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&$('myStep')?.hidden===false)togglePersonalStep()
});

// Keep unsaved ratings and notes on this sheet only. Leaving the sheet discards the session.
function urgeScale(name,amount,minimum,label){
 // The 2.3 numeric field allowed tenths. Don't round an older rating on open.
 const step=Number.isInteger(amount)?1:0.1;
 return `<div class="urge-scale">
  <div class="split"><label for="${name}Scale">${label}</label><b aria-hidden="true"><output for="${name}Scale">${fmt(amount)}</output> / 10</b></div>
  <input type="range" min="${minimum}" max="10" step="${step}" value="${amount}" name="${name}" id="${name}Scale">
  <div class="split" aria-hidden="true"><small>${minimum?'Слабо':'Не тянет'}</small><small>Очень сильно</small></div>
 </div>`
}
function bindUrgeScale(form){
 for(const slider of form.querySelectorAll('.urge-scale input[type="range"]')){
  const output=slider.closest('.urge-scale').querySelector('output');
  function syncRating(){
   output.value=fmt(+slider.value);
   slider.setAttribute('aria-valuetext',output.value+' из 10')
  }
  slider.addEventListener('input',syncRating);syncRating()
 }
}
function urgeEditFields(entry){
 if(pairedUrge(entry))return urgeScale('urge',entry.urge,1,'До паузы')+urgeScale('after',entry.pause.after,0,'После паузы');
 if(Number.isFinite(entry.urge)&&entry.urge>=1&&entry.urge<=10)return urgeScale('urge',entry.urge,1,'Сила тяги');
 // Earlier chat logs used a marker without a rating. Don't invent a value.
 return '<label>Сила тяги<select name="urge">'+choose('','Без оценки','')+
  Array.from({length:10},(_,i)=>choose(i+1,(i+1)+' из 10')).join('')+'</select></label>'
}
function urgeMemo(value=''){
 return fld('memo','Что вызвало тягу?',value,'text','maxlength="250" placeholder="Можно пропустить" autocomplete="off"')
}
function urgePanel(localOnly=false){
 if(date>today())return toast('Выбери сегодняшний или прошлый день');
 const now=isToday();
 sheet('Отметить тягу',tagText(kinds[quitMode]+' · '+stamp(date))+
  (now?personalStepReminder(quitMode):'')+
  form('urgeForm',urgeScale('urge',5,1,now?'Как сильно тянет?':'Как сильно тянуло?')+urgeMemo(),
   'Записать без употребления')+
  (now?btn('pauseReef',ic('pause')+' Побыть с Рифом · 1 мин','outline full row center'):'')+
  (now&&!localOnly?`<button type="button" class="full text-button" data-act="support" aria-expanded="false" aria-controls="urgeHelp">Поддержка Рифа</button>
    <section id="urgeHelp" class="week-advice" hidden></section>`:''));
 $('urgeForm').owner={profile:p.id,day:date,kind:quitMode};
 bindUrgeScale($('urgeForm'))
}
// Keep the unsaved rating and note in the form. Support never adds a chat
// message, creates a habit or starts a request.
function showUrgeHelp(open){
 const target=$('urgeHelp'),owner=$('urgeForm')?.owner;
 if(!target||!sameUrgeSession(owner)||!isToday())return;
 const show=open??target.hidden;
 target.hidden=!show;
 const button=target.previousElementSibling;
 button.setAttribute('aria-expanded',String(show));
 button.textContent=show?'Скрыть поддержку':'Поддержка Рифа';
 if(!show){target.replaceChildren();return}
 target.innerHTML=`<div class="task-brief"><div class="flex">${tagText('Риф · на телефоне')}
  <h3>Я рядом.</h3></div>${reef('listen','small-pet')}</div>
  <p>Если хочешь, отложи решение на минуту. Оглянись и найди три предмета одного цвета.</p>
  <small>Оценка и заметка пока не сохранены.</small>`+
  (habitModelAvailable()?btn('urgeQuestion','Подготовить вопрос для ИИ','outline full')+note('Вопрос будет без оценки и заметки.'):'');
 target.scrollIntoView({block:'nearest'})
}
function prepareUrgeQuestion(){
 const f=$('urgeForm'),owner=f?.owner;
 if(!sameUrgeSession(owner)||!isToday()||$('urgeHelp')?.hidden!==false)return;
 if(!habitModelAvailable())return showUrgeHelp(true);
 if((f.elements.memo.value.trim()||f.elements.urge.value!=='5')&&!confirm('Закрыть оценку и заметку без сохранения? Они не попадут в вопрос.'))return;
 const wish={vape:'попарить',smoke:'закурить',drink:'энергетика',alcohol:'алкоголя'}[owner.kind];
 askReef('Сейчас мне хочется '+wish+'. Помоги переждать ближайшие несколько минут, без осуждения.',true)
}
function beginUrgePause(){
 const f=$('urgeForm');
 if(!sameUrgeSession(f?.owner)||!isToday())return toast('Открой сегодняшнюю запись');
 runReefPause({profile:p.id,kind:quitMode,day:date,at:timestamp(),
  before:+f.elements.urge.value,memo:f.elements.memo.value})
}
function runReefPause(state){
 state.start=Date.now();state.tick=performance.now();
 const phrases=['Я рядом. Эта минута для тебя.','Какой цвет вокруг первым бросается в глаза?',
  'Можно просто побыть здесь ещё немного.','Чего тебе хочется после паузы?'];
 sheet('Побыть с Рифом',
  `<section class="urge-break" id="urgeBreak">
    <div class="urge-ring">
     <svg aria-hidden="true" viewBox="0 0 180 180" fill="none" stroke-width="4">
      <circle cx="90" cy="90" r="85" stroke="var(--line)"/>
      <circle cx="90" cy="90" r="85" pathLength="60" stroke="var(--aqua)" stroke-dasharray="60" stroke-linecap="round"/>
     </svg>
     ${reef('listen','medium-pet')}
     <div role="timer">1:00</div>
    </div>
    <h3 aria-live="polite"></h3>
   </section>`+
  btn('pauseEnd','Завершить паузу','action full')+btn('hide',state.quiet&&tab==='chat'?'Вернуться в чат':'Закрыть без записи','full ghost'));
 const panel=$('urgeBreak'),timer=panel.querySelector('[role=timer]'),phrase=panel.querySelector('h3');
 const ring=panel.querySelector('circle:last-child');
 panel.session=state;
 let last=-1;
 function update(){
  if(!panel.isConnected||!sameUrgeSession(state))return;
  const left=60-urgeElapsed(state);
  if(!left)return endUrgePause();
  if(left!==last){
   timer.textContent=left===60?'1:00':'0:'+String(left).padStart(2,'0');
   timer.setAttribute('aria-label','До конца паузы · '+left+' '+plural(left,['секунда','секунды','секунд']));
   ring.setAttribute('stroke-dashoffset',60-left);
   const line=phrases[Math.floor((60-left)/15)];
   if(line!==phrase.textContent)phrase.textContent=line;
   last=left
  }
  setTimeout(update,250)
 }
 update()
}
function sameUrgeSession(state){
 return state&&state.profile===p?.id&&(state.quiet||state.kind===quitMode)&&state.day===date
}
function urgeElapsed(state){
 return Math.min(60,Math.floor(Math.max(Date.now()-state.start,performance.now()-state.tick,0)/1000))
}
function endUrgePause(){
 const state=$('urgeBreak')?.session;
 if(!sameUrgeSession(state))return;
 if(state.quiet)return finishQuietSupport();
 state.seconds=urgeElapsed(state);
 sheet('Как сейчас?',
  `<div class="task-brief">
   <div class="flex">${tagText(kinds[state.kind]+(state.seconds?' · '+state.seconds+' сек':''))}
    <h3>До паузы · ${state.before} из 10</h3>${note('Любая оценка подходит.')}
   </div>${reef('welcome','small-pet')}
  </div>`+
  form('pauseForm',urgeScale('after',state.before,0,'Тяга после паузы')+urgeMemo(state.memo),
   'Сохранить обе оценки')+
  btn('hide','Закрыть без записи','full ghost'));
 const formEl=$('pauseForm');
 formEl.session=state;
 bindUrgeScale(formEl)
}
function saveUrgePause(values){
 const state=$('pauseForm')?.session,after=Number(values.after);
 if(!sameUrgeSession(state)||state.saved||!Number.isInteger(after)||after<0||after>10)return;
 state.saved=true;
 if(logUse(0,values.memo.trim(),0,state.before,state.at,{seconds:state.seconds,after}))toast('Оценки сохранены')
}
function pairedUrge(entry){
 return entry.n===0&&Number.isFinite(entry.urge)&&entry.urge>=1&&entry.urge<=10&&
  Number.isInteger(entry.pause?.after)&&entry.pause.after>=0&&entry.pause.after<=10
}
function urgeEntryLabel(entry){
 if(pairedUrge(entry))return 'Тяга · '+fmt(entry.urge)+' → '+fmt(entry.pause.after)+' из 10';
 return Number.isFinite(entry.urge)?'Тяга · '+fmt(entry.urge)+'/10':'Тяга'
}
