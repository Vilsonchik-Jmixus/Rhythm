'use strict';

// A short, private reflection, kept separate from chat history and health notes.
// Future tasks remain optional. Previewing a time never changes the calendar.
function eveningIntent(text){
 const plain=foodName(text).replace(/^(?:риф[,!]?\s+)/,'').replace(/[?!.]+$/,'');
 return /^(?:\/вечер|итоги дня|подвед(?:и|ем) (?:мои )?итоги(?: дня| за сегодня)?|как прошел (?:мой )?день|что (?:у меня |мне )?(?:сегодня )?получилось(?: сегодня)?|что я (?:сегодня )?(?:сделал[а]?|успел[а]?)(?: сегодня| за день)?)$/.test(plain)
}
// Only the built-in diary step can be checked off from a reflection. A custom
// habit may have the same title but is always tracked on its own.
function reviewTask(t){
 return t?.kind==='habit'&&!t.route&&t.title==='Итоги дня'&&t.detail==='Короткая запись в дневнике'
}
function eveningQuestion(s){
 const t=calendarTasks(s).find(t=>t.state==='done'&&!reviewTask(t));
 if(t?.kind==='duo'){
  const topic=({eng:'английский',music:'музыку',math:'математику',chess:'шахматы'})[t.subject];
  return topic?'Что помогло найти время на '+topic+'?':'Что помогло пройти урок?'
 }
 if(t)return 'Что помогло закончить дело «'+taskTitle(t)+'»?';
 if(courseMins(getDay(s)))return 'Что помогло найти время для занятий?';
 return s===today()?'Что сегодня хочется запомнить?':'Что хочется запомнить об этом дне?'
}
function eveningStats(s){
 const d=getDay(s),tasks=plannedTasks(s);
 const complete=tasks.filter(t=>t.state==='done').length;
 const practice=learningLabel(learningLog(s,d)),motion=sum(d.moves||[],'minutes');
 const lines=[
  tasks.length?'Готово '+complete+' из '+tasks.length:'',
  practice?'Учёба · '+practice:'',
  motion?'Движение '+fmt(motion)+' мин':'',
  (d.food||[]).length?'Блюд в дневнике '+d.food.length:''
 ].filter(Boolean);
 return lines.join(' · ')
}
function eveningChoices(s,tomorrow){
 if(s!==today())return [];
 const tasks=plannedTasks(s),next=plannedTasks(tomorrow);
 const options=tasks.filter(t=>t.state==='todo'&&!reviewTask(t)&&t.id!==p.focus?.task&&t.id!==p.returnLesson?.id&&!projectById(t.projectId)?.done)
  .map(t=>({id:t.id,label:'Перенести · '+taskTitle(t),item:{...t}}));
 const last=tasks.slice().reverse().find(t=>t.kind==='duo'&&t.state==='done');
 const hasLesson=last||Object.keys(topicInfo).some(key=>getDay(s).study?.[key]>0);
 if(hasLesson&&!next.some(t=>t.kind==='duo'&&t.state!=='skip')&&!options.some(v=>v.item.kind==='duo')){
  options.unshift({id:'repeat',label:'Ещё один урок Duolingo',fresh:true,
   item:{kind:'duo',time:p.lessonTime||last?.time||lessonStart(),mins:Math.min(10,last?.logged||last?.mins||10),subject:'',detail:'Один урок в Duolingo'}})
 }
 return options
}
function eveningTime(text){
 const t=planNumerals(text);
 if(/не (?:хочу|подош|раньше|позже|удобно|очень|вечером|утром|после)|неудоб|лучше не|занят|не получилось/.test(t))return '';
 const at=t.match(/(?:^|\s)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
 if(at)return at[1].padStart(2,'0')+':'+at[2];
 if(/после обеда|в обед/.test(t))return '13:15';
 if(/вечером/.test(t))return '19:00';
 if(/утром|с утра/.test(t))return '09:00';
 return ''
}
function eveningReview(s=date,chatText='',fromTask=null){
 if(s>today()){toast('Выбери прошедший день или сегодня');return}
 const tomorrow=shift(today(),1),options=eveningChoices(s,tomorrow);
 const existing=p.notes.find(n=>n.day===s&&n.evening===true);
 const stats=eveningStats(s),question=eveningQuestion(s);
 const links=calendarTasks(s).filter(t=>t.state==='todo'&&reviewTask(t)&&(!fromTask||fromTask.id===t.id));
 const linked=links.length===1?links[0]:null;
 const choices=options.length?`<label>Что взять на завтра?<select name="follow">
  <option value="">Не менять план</option>${options.map(o=>choose(o.id,o.label,'')).join('')}</select></label>
  <div id="followFields"></div>`:'';
 sheet('Итоги дня',`<div class="task-brief"><div class="flex">${tagText(stamp(s)+' · Риф')}<h3>${esc(question)}</h3>
   ${stats?note(esc(stats)):''}</div>${reef('sleep','small-pet',true)}</div>`+
  form('eveningReview',`<label>Личная заметка<textarea rows="3" maxlength="6000" name="reflection" placeholder="Например, после обеда было проще">${esc(existing?.text||'')}</textarea></label>`+
  note(ic('lock')+' Останется в дневнике. В чат ничего не попадёт.')+
  (linked?checkRow('markReview','Отметить «Итоги дня» в плане',!!fromTask,'Дело на '+esc(linked.time)+' · '+stamp(s)):'')+choices,
  'Сохранить заметку')+btn('hide','Закрыть','ghost full'));
 const f=$('eveningReview');
 f.review={profile:p.id,day:s,tomorrow,options,chatText,linkedId:linked?.id,linkedTime:linked?.time,existingId:existing?.id,was:existing?.text||'',opened:secondsNow()};
 f.initial=draftSignature(f);
 f.addEventListener('change',e=>{
  if(e.target.name==='follow'){f.userTime=false;eveningFields(f)}
  updateEveningReview(f)
 });
 f.addEventListener('input',e=>{
  if(e.target.name==='follow')return;
  if(e.target.name==='time')f.userTime=true;
  if(e.target.name==='reflection'&&f.elements.time&&!f.userTime){
   f.elements.time.value=eveningTime(e.target.value)||eveningChoice(f).item.time
  }
  updateEveningReview(f)
 });
 updateEveningReview(f)
}
function eveningChoice(f){return f.review.options.find(o=>o.id===f.elements.follow?.value)}
function eveningFields(f){
 const choice=eveningChoice(f);
 if(!choice){$('followFields').innerHTML='';return}
 const t=choice.item;
 const course=choice.fresh?`<label>Предмет<select name="lessonSubject"><option value="">Выберу завтра</option>${Object.entries(topicInfo).map(([id,[label]])=>choose(id,label,'')).join('')}</select></label>`:'';
 $('followFields').innerHTML=course+
  fld('time','Завтра · '+fmt(t.mins)+' мин',eveningTime(f.elements.reflection.value)||t.time,'time','required')+
  checkRow('notify','Напомнить мне',false)+
  '<div id="eveningStatus" role="status"></div>'
}
function eveningConflict(f,choice){
 const {tomorrow}=f.review;
 const time=f.elements.time.value;
 if(tomorrow!==shift(today(),1))return 'Наступил новый день. Вернись к дневнику и проверь дату.';
 if(!time||!wallExists(tomorrow,time))return 'Проверь время на завтра.';
 const start=timeInt(time),end=start+choice.item.mins;
 if(end>1440)return 'Дело выходит за полночь. Попробуй начать раньше.';
 const tasks=plannedTasks(tomorrow).filter(t=>t.state==='todo');
 if(choice.fresh&&tasks.some(t=>t.kind==='duo'))return 'Завтра уже есть урок. Проверь план.';
 const busy=[...tasks.map(t=>[timeInt(t.time),timeInt(t.time)+t.mins]),...reservedVisits(tomorrow),...reservedHours(tomorrow)];
 if(busy.some(([a,b])=>start<b&&a<end))return 'Это время занято. Выбери другое.';
 if(f.elements.notify.checked&&!notifyOK(tomorrow,time))return 'В это время тихие часы. Измени время или отключи напоминание.';
 return ''
}
function updateEveningReview(f){
 const choice=eveningChoice(f);
 const text=f.elements.reflection.value.trim(),writing=text&&text!==f.review.was;
 const action=f.querySelector('button:not([type]),button[type="submit"]');
 const mark=!!f.elements.markReview?.checked;
 const conflict=choice?eveningConflict(f,choice):'';
 if(choice){
  const alert=f.elements.notify.checked;
  const time=f.elements.time.value;
  $('eveningStatus').textContent=conflict||(eveningTime(text)===time?'Подставил время из ответа. ':'')+
   (alert?Ritm.allowed()?'Риф напомнит.':'Для напоминания понадобится разрешение Android.':'Без уведомления.')
 }
 action.textContent=choice?
  (writing?choice.fresh?'Сохранить и добавить урок':'Сохранить и перенести дело':choice.fresh?'Добавить урок на завтра':'Перенести на завтра'):
  mark?writing||!text?'Сохранить и отметить дело':'Отметить дело':f.review.existingId?'Обновить заметку':'Сохранить заметку';
 action.disabled=!!conflict||(!choice&&!writing&&!mark)||!!((f.review.existingId||mark)&&!text)
}
function saveEveningReview(f,r){
 const v=f.review;
 if(!v||!f.isConnected||f.saved||v.profile!==p.id)return;
 const existing=p.notes.find(n=>n.id===v.existingId&&n.day===v.day);
 const text=r.reflection.trim(),choice=eveningChoice(f);
 const writing=!!text&&text!==v.was;
 const link=r.markReview&&v.linkedId?findTask(v.linkedId):null;
 if(r.markReview&&(!text||!reviewTask(link)||link.state!=='todo'||link.time!==v.linkedTime||link.day!==v.day))
  return toast('Проверь запись и связанное дело в плане.');
 if(!choice&&!writing&&!link)return;
 if(!v.existingId&&p.notes.some(n=>n.day===v.day&&n.evening))return toast('Итоги дня уже появились в дневнике. Открой запись заново.');
 if(v.existingId&&(!existing||v.was!==existing.text||!text))return toast('Проверь исходную запись в дневнике.');
 if(choice){
  const problem=eveningConflict(f,choice);
  if(problem)return toast(problem);
  let t=choice.fresh?{...choice.item,id:uid(),state:'todo'}:planItem(choice.id,v.day);
  if(!t||reviewTask(t)||t.state!=='todo'||!choice.fresh&&(t.day!==v.day||t.id===p.focus?.task||t.id===p.returnLesson?.id))return toast('Дело изменилось. Проверь план.');
  if(choice.fresh){
   if(r.lessonSubject&&!Object.hasOwn(topicInfo,r.lessonSubject))return toast('Выбери предмет.');
   t.subject=r.lessonSubject||'';t.title=taskTitle(t);p.tasks.push(t)
  }
  if(t.projected)t=materializeRepeat(t);
  Object.assign(t,{day:v.tomorrow,time:r.time,pin:false,remind:!!r.notify});
  delete t.snoozeAt
 }
 if(writing){
  if(existing)existing.text=text;
  else p.notes.push({id:uid(),day:v.day,time:v.opened,title:'Итоги дня',text,reminder:'',pinned:false,evening:true})
 }
 if(link)recordTaskFinish(link);
 f.saved=true;
 if(v.chatText&&draft.trim()===v.chatText){draft='';transcript=false}
 if(!done(link?choice?'Итоги сохранены. План обновлён.':'Итоги в дневнике. Дело выполнено.':
  choice?writing?'Заметка и план сохранены':'План на завтра обновлён':'Заметка в дневнике'))return;
 if(link)reactReef();
 if(choice&&r.notify&&!Ritm.allowed())Ritm.permit()
}
