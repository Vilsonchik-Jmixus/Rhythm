'use strict';

// Weekly rules do not add records to the agenda. A specific date may also
// have its own exceptions, confirmed together with the rest of the plan.
function dayRuleButton(w,always=false){
 const spans=reservedHours(w.day,w);
 if(!spans.length&&!always&&!w.busyWarning&&!dayHours(w.day,w).weekOff)return '';
 const caption=w.busyWarning?'Проверь занятое время':spans.length?'Занято · '+busyDayText(spans):dayHours(w.day,w).weekOff?'Без обычного расписания':'Когда я занят';
 return btn('editBusy',ic('clock')+'<span>'+caption+'</span>'+ic(spans.length?'edit':'plus'),'occupied-row')+
  (w.busyGuess?note('Я поставил обед на 13:15. Можно изменить.'):'')+
  (w.shortBooking?note('На встречу я заложил полчаса. Проверь время окончания.'):'')+
  (w.busyWarning?note('Не удалось разобрать все часы. Уточни время в пределах одного дня.'):'')
}
function weekPatternName(d){
 return ({'1234567':'Каждый день','12345':'По будням','67':'По выходным'})[d]||[...d].map(i=>week[i-1]).join(' · ')
}
function weekPattern(){
 const rules=p.weekHours||[];
 sheet('Обычная неделя',
  note('Когда ты обычно занят? Риф обойдёт эти часы, когда будет собирать новый план. Текущие дела и напоминания останутся на месте.')+
  (rules.length?rows(rules.map((rule,i)=>selectionRow('editWeek:'+i,'repeat',weekPatternName(rule.days),busyDayText([rule.span]),'purple')).join('')):
   '<div class="task-brief">'+reef('study','small-pet',true)+'<div class="flex"><b>Разные дни, разный ритм</b>'+note('Например, работа в будни и тренировка в субботу.')+'</div></div>')+
  btn('editWeek:new',ic('plus')+' Добавить занятые часы','action full row center')+
  note('Выходной посреди недели? В плане на эту дату можно освободить весь день.')+
  rows(selectionRow('lessonPref','headphones','Время новых уроков',p.lessonTime||'Из плана · '+p.routine.time,'purple'))+
  btn('settings','В профиль','ghost full'))
}
function spanFields(pair,i){
 const [a,b]=pair,finish=b===1440;
 return `<div class="span-editor"><div class="row"><div class="twin flex">${fld('from'+i,'С',hhmm(a),'time')}${fld('to'+i,'До',finish?'23:59':hhmm(b),'time',finish?'disabled':'required')}</div>${i==='one'?'':icon('removeBusy:'+i,'x','Убрать интервал '+busyDayText([pair]))}</div>
  <label class="past-midnight"><input type="checkbox" name="full${i}" data-span="${i}" ${finish?'checked':''}>До конца дня</label></div>`
}
function editWeek(index){
 const rule=p.weekHours?.[+index];
 if(!rule&&p.weekHours?.length>=16)return toast('Уже есть 16 интервалов. Можно изменить любой.');
 const days=rule?.days||'12345';
 sheet('Занятые часы',form('weekRule',
  `<fieldset class="repeat-days"><legend>Дни недели</legend><div>${week.map((label,j)=>`<label>
   <input type="checkbox" name="days" value="${j+1}" ${days.includes(j+1)?'checked':''} aria-label="${['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'][j]}">
   <span>${label}</span></label>`).join('')}</div></fieldset>`+
  '<div class="window-options">'+btn('setWeek:12345','Будни','text-button')+btn('setWeek:67','Выходные','text-button')+btn('setWeek:1234567','Ежедневно','text-button')+'</div>'+
  spanFields(rule?.span||[540,1080],'one')+note('Это время будет занято каждую неделю. Для ночной смены добавь две части по дням.'))+
  (rule?btn('deleteWeek:'+index,'Удалить интервал','full ghost danger'):'')+btn('patternBack','Отмена','full text-button'));
 $('weekRule').index=index
}
function spanValue(f,i){
 const a=f.elements['from'+i]?.value,b=f.elements['to'+i]?.value;
 const all=f.elements['full'+i]?.checked;
 if(!a||!all&&!b)return null;
 const pair=[timeInt(a),all?1440:timeInt(b)];
 return validSpan(pair)?pair:null
}
function editBusy(){
 if(planner){
  rememberWizard();
  if(planner.step===2)planner.preserve=!!document.querySelector('[name="rememberDay"]')?.checked
 }
 const s=planner?.day||date;
 const {busy,weekOff}=dayHours(s,planner);
 const defaults=mergeOccupied(weekHours(s));
 const showFirst=!busy.length&&!defaults.length;
 const slots=showFirst?[[540,1080]]:busy;
 const fromPlanner=!!planner;
 sheet('Занятое время',note('Только на '+prettyDate(s,{day:'numeric',month:'long'})+'. Риф не будет предлагать новые дела в это время.')+
  form('busyDay',
   (defaults.length?checkRow('weekOn','Обычная неделя',!weekOff,busyDayText(defaults)):'')+
   '<div id="busyEntries">'+slots.map((span,i)=>spanFields(span,i)).join('')+'</div>'+
   btn('moreBusy',ic('plus')+' Ещё интервал','text-button row center full')+
   note(fromPlanner?'Сохраню часы вместе с планом.':'Уже добавленные дела и сигналы останутся на месте.'),
   fromPlanner?'Учесть в плане':'Сохранить на этот день'));
 const formEl=$('busyDay');
 formEl.originalBusy=planner?.busyEdits;formEl.seq=slots.length;formEl.s=s;formEl.fromPlanner=fromPlanner
}
function newBusy(){
 const f=$('busyDay'),list=$('busyEntries');
 if(!f||!list)return;
 if(list.children.length>=32)return toast('В этот день уже 32 интервала');
 const previous=[...list.querySelectorAll('input[data-span]')].at(-1)?.dataset.span;
 const last=spanValue(f,previous)?.[1];
 const at=last&&last<1380?last:540;
 const i=f.seq++;
 list.insertAdjacentHTML('beforeend',spanFields([at,at+60],i));
 f.elements['from'+i].scrollIntoView({block:'center'})
}
function applyBusy(f){
 if(f.fromPlanner!==!!planner||f.s!==(planner?.day||date))return toast('Выбран другой день. Открой часы заново.');
 const ranges=[...f.querySelectorAll('[data-span]')].map(b=>spanValue(f,b.dataset.span));
 if(ranges.includes(null))return toast('Время окончания должно быть позже начала. Проверь интервалы.');
 const data={busy:mergeOccupied(ranges),weekOff:!!f.elements.weekOn&&!f.elements.weekOn.checked};
 if(planner){
  const was=reservedHours(f.s,planner),before=planner.step;
  planner.busyEdits={...planner.busyEdits,[f.s]:data};planner.busyGuess=false;planner.busyWarning=false;planner.shortBooking=false;
  const changed=JSON.stringify(was)!==JSON.stringify(reservedHours(f.s,planner));
  if(changed&&before===2&&!planner.rest){
   if(planner.manualDraft&&!confirm('Пересобрать предложения с учётом новых часов? Ручные правки черновика сбросятся.')){
    planner.busyEdits=f.originalBusy;return
   }
   Object.assign(planner,makePlanResult(planner))
  }
  hide();const y=window.scrollY;render();scrollTo(0,changed&&before===2?0:y);
  toast(changed?'Учту это время':'Часы проверены')
 }else{
  p.dayPlans[f.s]={...p.dayPlans[f.s],...data};
  done('Занятое время обновлено')
 }
}
function hoursClick(act,id,b){
 switch(act){
 case 'weekPattern':weekPattern();break;
 case 'findFree':findFreeTime(id);break;
 case 'patternBack':if(safeToClose())weekPattern();break;
 case 'editWeek':editWeek(id);break;
 case 'setWeek':for(const box of $('weekRule').querySelectorAll('[name=days]'))box.checked=id.includes(box.value);break;
 case 'deleteWeek':
  if(confirm('Удалить эти часы из обычной недели?')){
   p.weekHours.splice(+id,1);if(done('Интервал удалён'))weekPattern()
  }break;
 case 'editBusy':editBusy();break;
 case 'moreBusy':newBusy();break;
 case 'removeBusy':b.closest('.span-editor')?.remove();break;
 default:return false;
 }
 return true
}
function hoursSubmit(f,fd){
 if(f.id==='busyDay'){applyBusy(f);return true}
 if(f.id!=='weekRule')return false;
 const days=fd.getAll('days').join(''),span=spanValue(f,'one');
 if(!days){toast('Выбери дни недели');return true}
 if(!span){toast('Укажи время окончания позже начала');return true}
 const rules=p.weekHours||[];
 if(rules.some((rule,i)=>i!==+f.index&&rule.days===days&&rule.span.join()===span.join())){
  toast('Эти часы уже есть');return true
 }
 if(f.index==='new')rules.push({days,span});else rules[+f.index]={days,span};
 p.weekHours=rules;
 if(done('Обычная неделя обновлена'))weekPattern();
 return true
}
document.addEventListener('change',event=>{
 const el=event.target;
 if(!el.matches?.('input[data-span]'))return;
 const until=el.form?.elements['to'+el.dataset.span];
 if(until){until.disabled=el.checked;until.required=!el.checked}
})

function busyClash(t,w){
 if(!t||t.state!=='todo'||t.day<today()||t.id===p.focus?.task)return false;
 const start=timeInt(t.time);
 return [...reservedHours(t.day,w),...reservedVisits(t.day)].some(([a,b])=>start<b&&a<start+t.mins)
}
function busyWarning(w){
 const list=plannedTasks(w.day).filter(t=>busyClash(t,w));
 if(!list.length)return '';
 const first=list[0];
 return note('В занятые часы остаётся «'+esc(taskTitle(first))+'» в '+first.time+(list.length>1?' и ещё '+(list.length-1):'')+'. Можно подобрать другое время в плане.')
}
function resolveTimeButton(t){
 return busyClash(t)?btn('findFree:'+t.id,ic('clock')+' Это время занято · найти другое','full row center outline'):''
}
function findFreeTime(id){
 const item=planItem(id,date);
 if(!item||!busyClash(item))return staleReminder();
 const current=date===today();
 const limit=current?Math.ceil((timeInt(secondsNow())+5)/5)*5:0;
 const start=Math.max(limit,timeInt(item.time));
 const busy=nudgeBlocks(item);
 let found='';
 for(let i=start;i+item.mins<=1440;i++){
  const time=hhmm(i);
  if(!wallExists(date,time)||inQuiet(time)||busy.some(([a,b])=>i<b&&a<i+item.mins))continue;
  found=time;break
 }
 const task={...item,time:found||item.time,remind:item.remind&&!!found};
 if(item.projected){delete task.projected;delete task.id}
 delete task.snoozeAt;
 taskEditor(task);
 toast(found?'Свободно в '+found+'. Проверь новое время.':'Позже в этот день нет места. Выбери другое время или дату.')
}
