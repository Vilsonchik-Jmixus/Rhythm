'use strict';
const kinds={vape:'Вейп',smoke:'Сигареты',drink:'Энергетики',alcohol:'Алкоголь'},units={sessions:'сеансов',puffs:'затяжек',ml:'мл',cigs:'сигарет',cans:'банок',servings:'эпизодов'},
 modeKey=k=>k==='vape'?(p.vapeMode||'sessions'):k==='drink'?'cans':k==='alcohol'?'servings':'cigs',
 habitBy=k=>p.habits.find(h=>h.tag===k)||archivedHabitByTag(k),
 validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(+new Date(s+'T12:00'))&&iso(new Date(s+'T12:00'))===s,
 dates=()=>Object.keys(p.days).filter(s=>s<=date).sort(),
 timestamp=()=>date+'T'+new Date().toTimeString().slice(0,5),
 navButton=(a,k,t)=>btn(a,ic(k)+`<span>${t}</span>`,'tile'),
 sleepOf=d=>d.sleep!==''&&d.sleep!=null?+d.sleep:d.watch?.sleep,
 stepsOf=d=>d.steps??d.watch?.steps??0,
 training=d=>d.moves?.length?sum(d.moves,'minutes'):d.watch?.minutes||0,
 courseMins=d=>Object.values(d.study||{}).reduce((a,b)=>a+b,0);
function upgrade(u){
 upgradeRhythm(u);
 for(let [tag,name] of Object.entries({vape:'Без вейпа',smoke:'Без сигарет',drink:'Без энергетиков',alcohol:'Без алкоголя'})){
  let h=u.habits.find(h=>h.name===name);if(h)h.tag=tag;
  if(!u.v2&&!u.personal&&!h&&['alcohol','vape'].includes(tag))u.habits.unshift({name,id:uid(),tag})
 }
 if(!u.v2){
  for(let [type,time,days] of [[8,'08:30','1234567'],[9,'14:00','1234567'],[10,'10:00','7']])u.reminders.push({type,time,days,on:false});
  u.habits.sort((a,b)=>(b.tag==='vape')-(a.tag==='vape'));u.v2=1
 }
 u.bases??={};u.cards??={};u.badges??=[];u.ledger??={};
}
function sections(){
 return `<div class="tiles">${navButton('year','bars','Мой год')}${navButton('quit:vape','goals','Вейп')}${navButton('learn','book','Обучение')}${navButton('body','sport','Прогресс')}${navButton('mood','heart' in paths?'heart':'health','Эмоции')}${navButton('sync','clock','Часы')}</div>`
}
let quitMode='vape',photoToken='',syncReq=null,photoCompare=[],currentWord=0;
const events=(d,k)=>(d.uses||[]).filter(x=>x.kind===k),consumed=(d,k)=>events(d,k).some(e=>e.n>0),
 cleanDay=(d,k)=>habitDayStatus(d,k)==='yes';
// A purchase or an urge by itself says nothing about the day's consumption.
function habitDayStatus(d,k){
 if(consumed(d,k))return 'no';
 const h=habitBy(k),mark=h&&d.habits?.[h.id];
 return ['yes','no','skip'].includes(mark)?mark:'none'
}
function habitAmounts(entries){
 const amounts=new Map();
 for(const e of entries){
  if(!(e.n>0)||!Number.isFinite(+e.n)||!Object.hasOwn(units,e.unit))continue;
  amounts.set(e.unit,(amounts.get(e.unit)||0)+Number(e.n))
 }
 return [...amounts].map(([unit,n])=>({unit,n:+n.toFixed(8)}))
}
function habitEntryType(entry){
 return entry.n>0?'use':entry.urge?'urge':entry.paid>0?'purchase':'memo'
}
function useTimeValid(s,time){
 return s<=today()&&/^([01]\d|2[0-3]):[0-5]\d$/.test(time)&&wallExists(s,time)&&(s!==today()||time<=secondsNow())
}
function usePriceValid(value,purchase){
 return Number.isFinite(value)&&value>=(purchase?0.01:0)&&value<=1000000&&Math.abs(value*100-Math.round(value*100))<=1e-6
}
function useAmountValid(value,unit){
 return Number.isFinite(value)&&value>0&&value<=100000&&Number.isInteger(unit==='ml'?value*10:value)
}
function editHabitEntry(id){
 const matches=(getDay(date).uses||[]).filter(e=>e.id===id);
 const e=matches[0];
 if(matches.length!==1||!Object.hasOwn(kinds,e.kind))return toast('Проверь запись в дневнике');
 if(date>today()||!String(e.at).startsWith(date+'T'))return toast('Проверь день записи');
 const type=habitEntryType(e),fromTracker=!!$('sheet').querySelector('.habit-day');
 const purchase=type==='purchase',use=type==='use',urge=type==='urge',ml=e.unit==='ml';
 const title={purchase:'Только покупка',use:'Употребление',urge:'Тяга',memo:'Запись'}[type];
 const max=urge?250:200;
 quitMode=e.kind;
 sheet('Изменить запись',tagText(kinds[e.kind]+' · '+stamp(date))+
  '<div class="habit-edit-heading"><h3>'+title+'</h3>'+
  (fromTracker?'':btn('openUseTracker','Открыть трекер '+ic('arrow'),'row text-button'))+'</div>'+
  form('habitEdit',
   (use?fld('count','Количество · '+esc(units[e.unit]||'за раз'),e.n,'number',
    `required min="${ml?0.1:1}" step="${ml?0.1:1}" max="100000" inputmode="${ml?'decimal':'numeric'}"`):'')+
   (urge?urgeEditFields(e):'')+
   fld('at','Время',e.at.slice(11,16),'time')+
   (purchase||use?fld('paid',purchase?'Сумма покупки, ₽':'Расход, ₽ · по желанию',e.paid||'','number',
    (purchase?'required min="0.01"':'min="0"')+' max="1000000" step="0.01" inputmode="decimal"'):'')+
   `<label>Личная заметка<textarea rows="2" name="memo" maxlength="${max}" placeholder="Можно пропустить" autocomplete="off" spellcheck="false"></textarea></label>`,
   'Сохранить изменения')+btn('cancelUseEdit','Отмена','full ghost'));
 const f=$('habitEdit');
 f.owner={profile:p.id,day:date,kind:e.kind,id,entry:e,original:JSON.stringify(e),fromTracker};
 f.elements.memo.value=e.note||'';
 // Older chat entries can use a finer precision. Keep their exact amount
 // when the user changes only the time or note.
 if(use&&!useAmountValid(+e.n,e.unit)){
  const count=f.elements.count;
  count.step='any';count.min=0;count.removeAttribute('max')
 }
 if(urge)bindUrgeScale(f);
 f.initial=draftSignature(f)
}
function closeHabitEdit(owner){
 if(!owner?.fromTracker||owner.profile!==p?.id||owner.day!==date)return hide();
 quit(owner.kind);
 const button=[...$('sheet').querySelectorAll('.habit-edit-row')].find(el=>el.dataset.act==='editUse:'+owner.id);
 if(button){button.focus({preventScroll:true});button.scrollIntoView({block:'center'})}
}
function saveHabitEdit(r){
 const f=$('habitEdit'),owner=f?.owner;
 if(!owner||owner.profile!==p?.id||owner.day!==date||owner.kind!==quitMode||date>today())return;
 const e=(getDay(date).uses||[]).find(x=>x.id===owner.id);
 if(!e||e!==owner.entry||JSON.stringify(e)!==owner.original)return toast('Запись уже изменилась. Открой её заново.');
 if(draftSignature(f)===f.initial)return closeHabitEdit(owner);
 if(!useTimeValid(date,r.at))return toast('Укажи прошедшее время');
 const type=habitEntryType(e),purchase=type==='purchase',use=type==='use',urge=type==='urge';
 const patch={};
 if(r.at!==e.at.slice(11,16))patch.at=date+'T'+r.at;
 if(use){
  const n=Number(r.count);
  if(n!==+e.n&&!useAmountValid(n,e.unit))return toast('Проверь количество');
  if(n!==+e.n)patch.n=n
 }
 if(use||purchase){
  const paid=Number(r.paid);
  if(!usePriceValid(paid,purchase))return toast('Проверь сумму в рублях');
  if(paid!==Number(e.paid||0))patch.paid=paid
 }
 if(urge){
  const value=Number(r.urge);
  if(r.urge!==''||Number.isFinite(e.urge)){
   const precision=Number.isFinite(e.urge)&&!Number.isInteger(e.urge)?10:1;
   if(!Number.isInteger(value*precision)||value<1||value>10)return toast('Выбери оценку от 1 до 10');
   if(value!==e.urge)patch.urge=value
  }
  if(pairedUrge(e)){
   const after=Number(r.after);
   if(r.after===''||!Number.isInteger(after)||after<0||after>10)return toast('Проверь оценку после паузы');
   if(after!==e.pause.after)patch.pause={...e.pause,after}
  }
 }
 if(typeof r.memo!=='string')return;
 const memo=r.memo.trim();
 if(memo!==String(e.note||'').trim()){
  if(memo.length>(urge?250:200))return toast('Сократи заметку');
  if(type==='memo'&&!memo)return toast('Оставь текст или удали запись');
  patch.note=memo
 }
 if(!Object.keys(patch).length)return closeHabitEdit(owner);
 // Don't remove and re-add. The entry ID, unit, date and snapshot of the
 // previous day mark belong to the original event, even after a correction.
 // In 2.3 only the receipt held this snapshot. Keep it with the edited
 // entry in case a partial undo later clears that receipt.
 if(use&&!e.priorHabit){
  const first=events(getDay(date),e.kind).find(x=>x.n>0);
  const initial=priorHabitSnapshot(first,habitBy(e.kind));
  if(initial)Object.assign(patch,initial)
 }
 Object.assign(e,patch);
 supersedeChat(date,'habitUse',e.id);
 if(save()){render();closeHabitEdit(owner);toast('Изменения сохранены')}
}
function streak(test,broken=()=>false){
 let end=date;if(isToday()&&!test(getDay(end))&&!broken(getDay(end)))end=shift(end,-1);
 let count=0;while(p.days[end]&&test(p.days[end])){count++;end=shift(end,-1)}return count
}
function money(k){
 let unit=modeKey(k),b=p.bases[unit]||{},covered=dates().filter(s=>cleanDay(getDay(s),k)||events(getDay(s),k).some(e=>e.unit===unit&&e.n>0));
 let logged=covered.flatMap(s=>events(getDay(s),k)).filter(e=>e.unit===unit);
 let saved=(b.normal||0)*covered.length-sum(logged,'n');
 return {saved,days:covered.length,cash:saved*(b.price||0)/(b.normal||1),spent:sum(dates().flatMap(s=>events(getDay(s),k)),'paid')}
}
function habitHistory(k){
 return Array.from({length:7},(_,i)=>{
  const s=shift(date,-i),d=getDay(s),items=events(d,k);
  const status=habitDayStatus(d,k),amounts=habitAmounts(items),urges=items.filter(e=>e.urge).length;
  const purchase=sum(items.filter(e=>habitEntryType(e)==='purchase'),'paid'),paid=sum(items.filter(e=>e.n>0),'paid');
  const text=[...amounts.map(x=>quantity(x.n,x.unit)),amounts.length?'':habitDayLabel[status],
   urges?'Тяга · '+urges:'',purchase?'Покупка · '+rub(purchase):'',paid?'Расход · '+rub(paid):''].filter(Boolean).join(' · ');
  return row('bars',stamp(s),text||'Нет данных')
 }).join('')
}
const habitDayLabel={yes:'Без употребления',no:'Количество не указано',skip:'Пропуск'};
function habitDayCard(d,k,items,unit,last){
 const status=habitDayStatus(d,k),amounts=habitAmounts(items);
 const primary=amounts.find(x=>x.unit===unit)||amounts[0];
 const title=primary?quantity(primary.n,primary.unit):habitDayLabel[status]||(date>today()?'День впереди':'Нет данных');
 const details=amounts.filter(x=>x!==primary).map(x=>quantity(x.n,x.unit));
 if(status==='yes'){
  const count=streak(d=>cleanDay(d,k));
  if(count>1)details.push('Дней подряд · '+count)
 }else if(status==='none'&&items.some(e=>e.urge||e.paid>0))details.push('Тяга и покупки считаются отдельно');
 else if(status==='no'&&!consumed(d,k))details.push('Отметка «Сегодня нет»');
 if(last&&useTimeValid(last.slice(0,10),last.slice(11,16))&&date<=today()){
  const elapsed=Math.floor((Date.now()-new Date(last))/60000);
  if(!isToday())details.push('Последняя запись об употреблении · '+stamp(last.slice(0,10))+' в '+last.slice(11,16));
  else if(elapsed>=0)details.push(elapsed===0?'Последняя запись об употреблении · сейчас':'С последней записи об употреблении · '+
   (elapsed>=1440?Math.floor(elapsed/1440)+' дн. ':'')+(elapsed>=60?Math.floor(elapsed/60)%24+' ч ':'')+elapsed%60+' мин')
 }
 return `<section class="habit-day" data-status="${status}">
  <small>Употребление за день</small><strong>${status==='yes'?ic('ok'):''}${title}</strong>
  ${details.map(t=>`<small>${t}</small>`).join('')}</section>`
}
function habitEntryRow(e){
 const type=habitEntryType(e),time=String(e.at||'').slice(11,16);
 const name=type==='use'?quantity(+e.n,e.unit):type==='urge'?urgeEntryLabel(e):type==='purchase'?'Покупка':'Запись';
 const detail=[time,e.paid?rub(+e.paid):'',e.note].filter(Boolean).join(' · ');
 const label=esc([name,time,e.paid?rub(+e.paid):''].filter(Boolean).join(' · '));
 return `<div class="row habit-record">
  <button type="button" class="habit-edit-row flex" data-act="editUse:${esc(e.id)}" aria-label="Изменить · ${label}${e.note?' · '+esc(e.note):''}">
   <span class="flex"><b>${esc(name)}</b><small>${esc(detail)}</small></span>${ic('edit')}
  </button>${icon('delUse:'+e.id,'x','Удалить · '+label)}
 </div>`
}
function quit(k){
 quitMode=k;
 const d=day(),unit=modeKey(k),b=p.bases[unit]||{},stats=money(k),items=events(d,k);
 const last=dates().flatMap(s=>events(p.days[s],k)).reduce((latest,e)=>e.n>0&&typeof e.at==='string'&&e.at>latest?e.at:latest,'');
 const urgeText=isToday()?{vape:'Тянет парить',drink:'Хочется энергетик',alcohol:'Тяга к алкоголю',smoke:'Хочу закурить'}[k]:'Отметить тягу';
 sheet('Привычки · '+stamp(date),`<div class="pills habitsMenu" role="group" aria-label="Что отслеживаем">${Object.keys(kinds).map(key=>btn('quit:'+key,kinds[key],key===k?'selected':'')).join('')}</div>`+
 (date<=today()?btn('urge',ic('wave')+' '+urgeText,'action full row center'):'')+
 (k==='vape'?`<div class="unitPanel"><div class="groupTitle">Как считать вейп</div><div class="pills unitsMenu">${['sessions','puffs','ml'].map((u,i)=>btn('unit:'+u,['Сеансы','Затяжки','мл'][i],u===unit?'selected':'')).join('')}</div><small>Каждая единица считается отдельно.</small></div>`:'')+
 habitDayCard(d,k,items,unit,last)+
 (date<=today()?`<div class="two-actions">${btn('one','+ '+quantity(unit==='ml'?.1:1,unit))}${btn('consume','Количество и время')}</div>`+
  btn('purchase',ic('basket')+' Только покупка','full row center'):'')+
 (date<=today()&&!consumed(d,k)?btn('clean',cleanDay(d,k)?'Снять отметку за день':'Отметить день без употребления','full outline'):'')+
 personalStepButton(k)+
 (items.length?'<h2>Записи дня</h2>':'')+
 items.reverse().sort((a,b)=>String(b.at).localeCompare(String(a.at))).map(habitEntryRow).join('')+
 habitBreakdown(k)+
 `<h2>${isToday()?'За всё время':'По '+stamp(date)+' включительно'}</h2>${note(stats.spent?'Расходы по записям · '+rub(stats.spent):'Нет записей о расходах')}`+
 (b.normal&&stats.days?`<b>${stats.saved>=0?'Меньше обычного':'Больше обычного'} · ${fmt(Math.abs(stats.saved))} ${units[unit]}</b>${note('Оценка экономии · '+fmt(stats.cash)+' ₽ за отмеченные дни ('+stats.days+'). Неполный день может исказить результат.')}`:'')+
 `<details><summary>Обычный расход до отказа</summary>${form('baseUsage',num('normal',units[unit]+' в день',b.normal,100000,.1)+num('price','Обычно трачу в день, ₽',b.price,100000))}</details>`+
 `<details><summary>История за 7 дней</summary>${habitHistory(k)}</details>`)
}
// Keep the mark from before the first episode on every episode of the same kind that day.
// The first entry may be deleted before the last, including from the chat.
function priorHabitSnapshot(entry,h,change){
 if(!entry||!h||entry.priorHabit&&entry.priorHabit!==h.id)return null;
 let mark=entry.priorMark;
 if(!entry.priorHabit){
  const action=change||p.messages.flatMap(m=>m.changes||[]).find(a=>a.id===entry.id&&a.h===h.id);
  if(!action||action.h!==h.id||action.type!==entry.kind||action.s!==String(entry.at).slice(0,10))return null;
  mark=action.prev
 }
 return {priorHabit:h.id,priorMark:['yes','no','skip'].includes(mark)?mark:''}
}
function markBeforeUse(entry,h,change){
 return priorHabitSnapshot(entry,h,change)?.priorMark||''
}
function recordHabitEntry(d,entry,h){
 if(entry.n>0&&h){
  const earlier=events(d,entry.kind).find(e=>e.n>0);
  entry.priorHabit=h.id;
  entry.priorMark=earlier?markBeforeUse(earlier,h):d.habits[h.id]||'';
  d.habits[h.id]='no'
 }
 (d.uses??=[]).push(entry)
}
function removeHabitEntry(d,id,restore=false,change){
 const entry=d.uses?.find(e=>e.id===id);
 if(!entry)return;
 const first=entry.n>0&&events(d,entry.kind).find(e=>e.n>0);
 d.uses=d.uses.filter(e=>e!==entry);
 if(!(entry.n>0))return;
 const h=habitBy(entry.kind);
 const next=events(d,entry.kind).find(e=>e.n>0);
 if(next){
  // Only legacy events lack their own snapshot. Preserve the first known
  // mark in insertion order, independent of later edits to the clock time.
  if(first===entry&&!next.priorHabit){
   const initial=priorHabitSnapshot(entry,h,change);
   if(initial)Object.assign(next,initial)
  }
  return
 }
 if(!h||d.habits[h.id]!=='no'||entry.priorHabit&&entry.priorHabit!==h.id)return;
 const mark=restore&&markBeforeUse(entry,h,change);
 if(mark)d.habits[h.id]=mark;else delete d.habits[h.id]
}
function deleteHabitEntry(id,restore){
 const d=day(),entry=events(d,quitMode).find(e=>e.id===id);
 if(!entry)return;
 const h=habitBy(quitMode);
 if(restore==null&&entry.n>0&&h&&d.habits[h.id]==='no'&&
  !events(d,quitMode).some(e=>e!==entry&&e.n>0)){
  const previous=markBeforeUse(entry,h);
  if(previous){
   const label=previous==='yes'?h.name:previous==='skip'?'Пропущено':'Сегодня нет';
   return sheet('Вернуть отметку?',tagText(kinds[quitMode]+' · '+stamp(date))+
    note('До этой записи была отметка «'+esc(label)+'». Вернуть её при удалении?')+
    btn('restoreUse:'+id,'Удалить и вернуть отметку','action full')+
    btn('dropUse:'+id,'Удалить без отметки','outline full')+
    btn('quit:'+quitMode,'Оставить запись','full ghost'))
  }
 }
 removeHabitEntry(d,id,restore);
 if(save()){render();quit(quitMode)}
}
function logUse(n,note='',paid=0,urge=0,at=timestamp(),pause){
 const h=n>0||urge?ensureHabit(quitMode):null;
 recordHabitEntry(day(),{id:uid(),kind:quitMode,unit:modeKey(quitMode),n,note,paid,urge,at,pause},h);
 if(!save())return false;
 render();quit(quitMode);return true
}
function consumptionPanel(purchase){
 if(date>today())return toast('Выбери сегодняшний или прошлый день');
 const unit=modeKey(quitMode),ml=unit==='ml';
 sheet(kinds[quitMode]+' · '+stamp(date),form('consumeForm',
  `<div class="pills habitsMenu" role="group" aria-label="Что записать">
    ${btn('useMode:used','Употребление')}${btn('useMode:paid','Только покупка')}
   </div><p id="useHint" class="muted" aria-live="polite"></p>`+
  fld('count','Количество · '+units[unit],'','number',
    `min="${ml?0.1:1}" step="${ml?0.1:1}" max="100000" required inputmode="${ml?'decimal':'numeric'}"`)+
  '<div class="twin">'+fld('paid','<span id="usePrice"></span>','','number','step="0.01" max="1000000" inputmode="decimal"')+
  fld('at','Время',timestamp().slice(11),'time')+'</div>'+
  fld('memo','Заметка','','text','maxlength="200" placeholder="Можно пропустить" autocomplete="off"')));
 const f=$('consumeForm');
 f.entry={profile:p.id,kind:quitMode,day:date};
 selectUseMode(purchase);
 f.initial=draftSignature(f)
}
function selectUseMode(purchase){
 const f=$('consumeForm');if(!f)return;
 const unchanged=f.initial===draftSignature(f);
 f.entry.purchase=purchase;
 const {count,paid}=f.elements;
 count.disabled=count.closest('label').hidden=purchase;
 paid.required=purchase;paid.min=purchase?'0.01':'0';
 $('usePrice').textContent=purchase?'Сумма покупки, ₽':'Расход, ₽ · по желанию';
 $('useHint').textContent=purchase?'Запишу только сумму. Отметка за день не изменится.':
  cleanDay(day(),quitMode)?'Эта запись заменит отметку «'+habitBy(quitMode).name+'».':'Укажи количество. Если была покупка, можно добавить сумму.';
 f.querySelector('.action').textContent=purchase?'Записать покупку':'Записать употребление';
 for(const button of f.querySelectorAll('[data-act^="useMode:"]')){
  const chosen=button.dataset.act===(purchase?'useMode:paid':'useMode:used');
  button.classList.toggle('selected',chosen);button.setAttribute('aria-pressed',String(chosen))
 }
 if(unchanged)f.initial=draftSignature(f)
}
function submitConsumption(r){
 const state=$('consumeForm')?.entry;
 if(!state||state.profile!==p.id||state.day!==date||state.kind!==quitMode)return;
 const at=date+'T'+r.at,paid=Number(r.paid),n=state.purchase?0:Number(r.count);
 if(!useTimeValid(date,r.at))return toast('Укажи прошедшее время');
 if(!usePriceValid(paid,state.purchase))return toast('Проверь сумму покупки');
 if(!state.purchase){
  if(!Number.isFinite(n)||n<=0||n>100000)return toast('Укажи количество или выбери «Только покупка»');
  if(!useAmountValid(n,modeKey(quitMode)))return toast('Проверь количество')
 }
 if(logUse(n,r.memo.trim(),paid,0,at)&&state.purchase)toast('Покупка записана · '+rub(paid))
}
function promptChat(text,healthMode=false){
 return startChatDraft(text,{medical:healthMode})
}
function points(d){
 let result=[Math.min(50,Math.round(training(d)/2)+Math.floor(stepsOf(d)/1000)),Math.min(60,Math.floor(d.study?.eng||0)),Math.min(60,Math.floor(d.study?.dev||0)),Object.values(d.habits||{}).filter(v=>v==='yes').length*5+(d.mood?5:0),Math.min(40,Math.floor(Object.entries(d.study||{}).reduce((t,[k,v])=>t+(['dev','eng'].includes(k)?0:v),0)))+(d.quiz?10:0)+(d.task?10:0)];
 return result
}
function earn(){
 if(!p?.v2)return;
 for(let s of Object.keys(p.days)){
  if(s>today())continue;
  let now=points(p.days[s]),old=p.ledger[s]||[];
  p.ledger[s]=now.map((v,i)=>Math.max(v,old[i]||0))
 }
 let all=Object.values(p.days),awards=['Первое занятие','10 часов учёбы','15 тренировок','Неделя без вейпа','Неделя без энергетиков','Первый тест','7 записей настроения'];
 let chain=k=>Object.keys(p.days).sort().some(s=>s<=today()&&Array.from({length:7},(_,i)=>getDay(shift(s,-i))).every(d=>cleanDay(d,k)));
 [all.some(d=>courseMins(d)>0),all.reduce((n,d)=>n+courseMins(d),0)>=600,all.flatMap(d=>d.moves).length>=15,chain('vape'),chain('drink'),all.some(d=>d.quiz),all.filter(d=>d.mood).length>=7].forEach((yes,i)=>{if(yes&&!p.badges.includes(awards[i]))p.badges.push(awards[i])})
}
function year(){
 earn();let start=shift(date,-364),ss=dates().filter(s=>s>=start),all=ss.map(getDay),xp=[0,0,0,0,0];
 for(let [s,v] of Object.entries(p.ledger))if(s<=date)v.forEach((x,i)=>xp[i]+=x);
 let total=xp.reduce((x,y)=>x+y,0),weights=all.filter(d=>d.weight).map(d=>d.weight),months=[];
 for(let i=11;i>=0;i--){let x=new Date(date+'T12:00');x.setDate(1);x.setMonth(x.getMonth()-i);months.push({t:x.toLocaleString('ru',{month:'short'}).slice(0,3),v:ss.filter(s=>s.startsWith(iso(x).slice(0,7))).reduce((n,s)=>n+courseMins(p.days[s]),0)})}
 sheet('Мой год',`<div class="hero"><div class="split"><h3>${esc(p.name)}</h3><b>Уровень ${1+Math.floor(total/500)}</b></div><div class="big">${fmt(total)} XP</div>${track(total%500,500)}${note(500-total%500+' XP до следующего уровня · за всё время')}</div>`+
 ['Движение','Английский','Программирование','Дисциплина','Саморазвитие'].map((l,i)=>`<div class="split item">${l}<strong>Ур. ${1+Math.floor(xp[i]/200)} · ${xp[i]}</strong></div>`).join('')+
 note('Баллы за движение, занятия, тесты, настроение и привычки. Учитывается лучший результат дня, без штрафов за пропуски.')+
 `<h2>Достижения</h2>`+(p.badges.map(t=>row('ok',esc(t),'Открыто')).join('')||note('Отметь первое занятие, чтобы получить награду.'))+
 `<h2>Последние 365 дней</h2>${note(start+' — '+date)}`+
 row('book','Учёба',fmt(all.reduce((n,d)=>n+courseMins(d),0)/60)+' ч')+row('sport','Движение',fmt(all.reduce((n,d)=>n+training(d),0))+' мин · '+fmt(all.reduce((n,d)=>n+stepsOf(d),0))+' шагов')+
 (weights.length?row('bars','Вес',fmt(weights[0])+' → '+fmt(weights[weights.length-1])+' кг'):'')+
 historicalHabits(all).map(h=>row('goals',esc(h.name),all.filter(d=>d.habits[h.id]==='yes').length+' дн. · серия '+streak(d=>d.habits?.[h.id]==='yes',d=>d.habits?.[h.id]==='no'))).join('')+
 `<h2>Учёба по месяцам · часы</h2>`+bars(months.slice(0,6).map(x=>({...x,v:x.v/60})))+bars(months.slice(6).map(x=>({...x,v:x.v/60}))))
}
function bars(a){
 let max=Math.max(.1,...a.map(x=>x.v));
 return `<div class="chart">${a.map(x=>`<div>${fmt(x.v)}<i style="height:${Math.max(2,85*x.v/max)}px"></i>${esc(x.t)}</div>`).join('')}</div>`
}


const vocab=[['habit','привычка'],['to improve','улучшать'],['effort','усилие'],['consistent','последовательный'],['to achieve','достигать'],['to avoid','избегать'],['progress','прогресс'],['challenge','испытание'],['to debug','отлаживать'],['requirement','требование'],['performance','производительность'],['solution','решение'],['to deploy','развёртывать'],['to learn','учиться'],['feature','функция'],['to explain','объяснять'],['strength','сила'],['choice','выбор'],['to focus','сосредоточиться'],['recovery','восстановление'],['schedule','расписание'],['to support','поддерживать'],['to compare','сравнивать'],['balance','равновесие'],['to explore','исследовать'],['to design','проектировать'],['deadline','крайний срок'],['feedback','обратная связь'],['to build','создавать'],['to review','повторять']];
const challenges=['Верни сумму чётных чисел в списке. Проверь пустой список.','Найди самое частое слово в строке без учёта регистра.','Удали дубликаты из массива с сохранением порядка.','Реализуй двоичный поиск и проверь крайние значения.','Сгруппируй записи дневника по датам.','Напиши функцию проверки сбалансированных скобок.','Найди непрерывную серию дней с занятиями.','Составь тесты калькулятора стоимости корзины со скидкой.','Реализуй очередь задач с тремя приоритетами.','Прочитай JSON с занятиями, обработай пропущенные поля и подсчитай минуты.'];
const projects=['Консольный список задач с сохранением в файл','Карточки для изучения слов с повторением','Дневник тренировок с фильтрами и графиками','Планировщик учёбы с тестами и документацией'];
// The same next date also protects cards from older profiles. Every scored answer
// schedules a later day, so reopening a word cannot advance it twice today.
function nextReview(n){
 const next=p.cards[n]?.next;
 return validDate(next)?next:''
}
function wordSchedule(){
 return vocab.map((_,n)=>({n,next:nextReview(n)})).filter(c=>c.next).sort((a,b)=>a.next.localeCompare(b.next))
}
function dueCards(queue=wordSchedule()){
 return isToday()?queue.filter(c=>c.next<=date).map(c=>c.n):[]
}
function scoresToday(n){
 const next=nextReview(n);
 return isToday()&&(!next||next<=date)
}
function wordPracticeHint(n){
 if(!isToday())return 'За прошлую дату можно потренироваться. График не изменится.';
 if(!scoresToday(n))return 'График не изменится. Повторение · '+stamp(nextReview(n));
 return 'Для этого слова учту только первый ответ за день.'
}
function learn(){
 const d=day(),i=Math.floor(Date.parse(date)/86400000),n=((i%vocab.length)+vocab.length)%vocab.length;
 currentWord=n;
 const queue=wordSchedule(),due=dueCards(queue),task=challenges[Math.abs(i)%challenges.length],level=p.level||'A2',lang=p.language||'Python';
 const attempts=dates().filter(s=>getDay(s).quiz);
 const quizAction=date<=today()?btn('quiz:'+n,scoresToday(n)?'Мини-тест':'Потренироваться','action full')+
  note(wordPracticeHint(n)):
  note('Для тренировки выбери сегодняшний или прошлый день.');
 sheet('Практика дня','<section id="codePractice" hidden></section><div id="practiceHome">'+
 '<div id="practiceStart">'+codePracticeEntry()+'</div>'+
 `<div class="hero word-card"><small>Слово дня · ${stamp(date)}</small>
 <div class="big" lang="en">${vocab[n][0]}</div><span>${vocab[n][1]}</span>${quizAction}`+
 (due.length?btn('review','К повторению · '+due.length,'outline full'):
  isToday()&&queue.length&&queue[0].n!==n?note('Ближайшее повторение · '+stamp(queue[0].next)):'')+'</div>'+
 `<section class="daily-code"><h2>Задача дня · ${esc(lang)}</h2><p>${esc(task)}</p>`+
 form('solution',`<label>Твоё решение<textarea rows="4" name="code" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" maxlength="3000" required></textarea></label>`,'Сохранить решение')+
 btn('codeTask','Отметить выполнение','full')+
 btn('reviewCode','Проверить с ИИ','outline full')+
 note('Откроется черновик. Удали ключи и пароли перед отправкой.')+'</section>'+
 '<details><summary>Диалог и план с ИИ</summary>'+
 btn('practice','Диалог на английском · '+esc(level),'full')+btn('program','Мой учебный план с ИИ','full')+
 note('Для диалога с продолжением разреши отправку контекста перед запросом.')+'</details>'+
 '<details><summary>Прогресс и настройки</summary>'+
 form('learning',fld('level','Английский',level,'text','required maxlength=15')+fld('language','Язык задачи дня',lang,'text','required maxlength=32'))+
 (attempts.length?note('Дней с верным первым ответом · '+attempts.filter(s=>getDay(s).quiz==='ok').length+' из '+attempts.length):'')+
 '</details>'+note('Время занятий отмечай в «Учёбе».')+'</div>');
 const f=$('solution');
 f.exercise={profile:p.id,day:date,task,lang};
 f.elements.code.value=d.code||'';
 f.elements.code.readOnly=date>today();
 f.initial=draftSignature(f);
 f.addEventListener('input',updateSolution);
 updateSolution()
}
function updateSolution(){
 const f=$('solution'),d=getDay(date);
 const changed=draftSignature(f)!==f.initial;
 const empty=!f.elements.code.value.trim()||date>today();
 const review=$('sheet').querySelector('[data-act=reviewCode]'),task=$('sheet').querySelector('[data-act=codeTask]');
 const saveButton=f.querySelector('.action');
 saveButton.disabled=empty||!changed;
 const label=d.code&&!changed?'Решение сохранено':'Сохранить решение';
 if(saveButton.textContent!==label)saveButton.textContent=label;
 review.disabled=empty;
 const request=changed?'Сохранить и проверить с ИИ':'Проверить с ИИ';
 if(review.textContent!==request)review.textContent=request;
 task.hidden=!d.code||date>today();
 task.textContent=d.task?'✓ Выполнено':'Отметить выполнение';
 task.setAttribute('aria-pressed',String(!!d.task))
}
function saveSolution(review=false){
 const f=$('solution'),exercise=f?.exercise;
 if(!exercise||exercise.profile!==p.id||exercise.day!==date||date>today())return;
 const code=f.elements.code.value;
 if(!code.trim()||code.length>3000)return toast('Проверь решение. Максимум 3000 символов.');
 if(draftSignature(f)!==f.initial){
  day().code=code;
  if(!save())return;
  f.initial=draftSignature(f);updateSolution()
 }
 if(!review)return toast('Решение сохранено');
 startChatDraft('Проверь решение на '+exercise.lang+'. Объясни ошибки, сложность и предложи тесты. Задача: '+
  exercise.task+'\n'+code,{coach:true})
}
function quiz(n){
 if(!Number.isInteger(n)||!vocab[n]||date>today())return;
 currentWord=n;
 const choices=[n,(n+7)%vocab.length,(n+13)%vocab.length].sort((a,b)=>vocab[a][1].localeCompare(vocab[b][1]));
 sheet('Выбери перевод',`<section id="wordQuiz" role="group" aria-labelledby="wordPrompt">
   <div id="wordPrompt" lang="en" class="big">${vocab[n][0]}</div>
   ${choices.map(j=>btn('guess:'+j,vocab[j][1],'full')).join('')}
  </section>`+note(wordPracticeHint(n)));
 $('wordQuiz').question={word:n,profile:p.id,day:date,choices}
}
function answerWord(choice){
 const q=$('wordQuiz')?.question;
 if(!q||q.profile!==p.id||q.day!==date||!q.choices.includes(choice))return;
 const n=q.word,good=choice===n,scored=scoresToday(n);
 if(scored){
  const prev=Number(p.cards[n]?.level);
  const level=good?Math.min(4,(Number.isInteger(prev)&&prev>=0?prev:0)+1):0;
  p.cards[n]={level,next:shift(date,[1,2,4,7,14][level])};
  day().quiz||=good?'ok':'again';
  if(!save())return
 }
 const next=nextReview(n),due=dueCards();
 const info=scored?'Следующее повторение · '+stamp(next):'Тренировка. Первая попытка и график не изменились.';
 sheet(good?'Верно!':'Правильный перевод',
  card(`<span lang="en">${vocab[n][0]}</span> — ${vocab[n][1]}`)+note(info)+
  (!good?btn('quiz:'+n,'Повторить сейчас','outline full'):'')+
  (due.length?btn('review','Следующее слово · ещё '+due.length,'action full'):'')+
  btn('learn','К занятиям',due.length?'outline full':'action full'))
}
function mood(){
 let d=day(),m=d.mood||{},all=dates().filter(s=>s>=shift(date,-29)&&getDay(s).mood),mean=(key,test)=>{let a=all.map(getDay).filter(test);return a.length?fmt(a.reduce((n,d)=>n+d.mood[key],0)/a.length)+' ('+a.length+' дн.)':'—'},
 withSleep=all.map(getDay).filter(d=>sleepOf(d)!=null),avg=withSleep.length?withSleep.reduce((s,d)=>s+sleepOf(d),0)/withSleep.length:0;
 sheet('Эмоции · '+stamp(date),form('moodForm',note('По шкале от 1 до 10')+`<div class="row">${num('feel','Настроение',m.feel,10,1)}${num('stress','Стресс',m.stress,10,1)}${num('energy','Энергия',m.energy,10,1)}</div>`+
 `<label>Личный дневник<textarea name="journal" rows=4 maxlength=3000>${esc(m.journal)}</textarea></label><label>Для встречи с психологом<textarea name="therapy" rows=3 maxlength=2000>${esc(m.therapy)}</textarea></label>`)+
 note('Эти заметки не передаются в чат.')+
 `<h2>Настроение за 30 дней</h2>`+(all.length?bars(all.slice(-7).map(s=>({v:p.days[s].mood.feel,t:s.slice(5)})))+note('До 7 последних оценок. Сравнения ниже показывают среднее настроение и число записанных дней, без вывода о причинах.')+
 (withSleep.length>1?row('clock','Сон ≥ своего среднего ('+fmt(avg)+' ч)',mean('feel',d=>sleepOf(d)>=avg))+row('clock','Сон ниже среднего',mean('feel',d=>sleepOf(d)!=null&&sleepOf(d)<avg)):'')+
 row('sport','Дни с тренировкой',mean('feel',d=>training(d)>0))+row('sport','Без записи тренировки',mean('feel',d=>!training(d)))+
 row('goals','Без вейпа',mean('feel',d=>cleanDay(d,'vape')))+row('goals','С вейпом',mean('feel',d=>consumed(d,'vape')))+
 `<h2>Заметки для психолога</h2>`+all.slice().reverse().filter(s=>getDay(s).mood.therapy).map(s=>`<p><b>${stamp(s)}</b> ${esc(getDay(s).mood.therapy)}</p>`).join(''):note('Здесь появятся сравнения после первых записей.')))
}
function body(){
 let d=day(),a=dates(),m=d.body||{},photos=a.filter(s=>getDay(s).snap),arr=a.filter(s=>getDay(s).body?.lift>0);
 let exercises=[...new Set(arr.map(s=>getDay(s).body.exercise))];
 let options=photos.map(s=>`<option>${s}</option>`).join('');
 sheet('Трансформация',note('Выбранный день · '+date)+form('measures',num('weight','Вес, кг',d.weight,500,10,'')+`<div class="row">${['Талия','Грудь','Рука'].map((v,i)=>num('a'+i,v+', см',m['a'+i],400,1,'')).join('')}</div>`+
 fld('exercise','Силовое упражнение',m.exercise,'text','maxlength=50 placeholder="Жим лёжа"')+num('lift','Рабочий вес, кг',m.lift,1000,0,'')+num('reps','Повторы',m.reps,999,1,''))+
 `<h2>Личные фото</h2>${note('Один снимок на дату. Хранится зашифрованным, не отправляется в чат. Исходник из галереи остаётся там.')}`+
 btn('progressPic','Выбрать фото за '+stamp(date),'full outline')+(d.snap?btn('erasePic','Удалить снимок из дневника','ghost full'):'')+
 (photos.length?`<div class="row"><label>До<select id="leftPic">${options}</select></label><label>После<select id="rightPic">${options}</select></label></div><div id="comparison" class="row"></div>`:'')+
 [['Вес, кг',d=>d.weight],...['Талия','Грудь','Рука'].map((l,i)=>[l+', см',d=>d.body?.['a'+i]]),...exercises.map(l=>[esc(l)+' · кг',d=>d.body?.exercise===l?d.body.lift:null])].map(([name,fn])=>{
 let data=a.filter(s=>fn(getDay(s))).slice(-6);
 return data.length?`<h2>${name}</h2>`+bars(data.map(s=>({t:s.slice(5),v:+fn(getDay(s))}))):''
 }).join(''));
 if(photos.length){$('rightPic').value=photos[photos.length-1];comparePics()}
}
function comparePics(){
 $('comparison').innerHTML=['leftPic','rightPic'].map(k=>{let img=Ritm.photo(getDay($(k).value).snap);return /^\/9j\/[A-Za-z0-9+/=]+$/.test(img)?`<img style="width:48%;border-radius:12px" src="data:image/jpeg;base64,${img}">`:'Фото недоступно'}).join('')
}
function sync(){
 let w=day().watch||{};
 sheet('Health Connect',note('Android 14+. Подключи часы к их приложению и разреши ему передавать данные в Health Connect. Доступ только на чтение. Выбранный день · '+date)+
 btn('grantWatch','Выбрать разрешения','full outline')+btn('readWatch','Получить данные','action full')+
 btn('autoWatch',p.autoWatch?'✓ Обновлять при открытии':'Включить обновление при открытии','full')+
 note('Импорт применяется к текущему профилю. Значения шагов, сна и тренировок, введённые вручную, имеют приоритет. Время сна учитывается в границах календарного дня.')+
 [['steps','Шаги',''],['sleep','Сон','ч'],['pulse','Средний пульс','уд/мин'],['minutes','Тренировки','мин'],['kcal','Активные калории','ккал']].map(([k,l,u])=>row('sport',l,w[k]!=null?fmt(w[k])+' '+u:'Нет данных')).join('')+
 (day().watch?btn('removeWatch','Удалить импорт за день','ghost full'):'')+`<div id="syncState"></div>`)
}
function readWatch(s,auto=false){
 if(!p||!Ritm.watch)return;
 syncReq={token:uid(),id:p.id,s,auto};
 if($('syncState'))$('syncState').textContent='Читаю данные…';
 Ritm.watch(syncReq.token,s,false)
}
window.watchGranted=()=>{if(p&&$('syncState'))readWatch(date)};
window.watchResult=(token,val)=>{
 let q=syncReq;if(!q||q.token!==token||q.id!==p?.id)return;
 let data=val&&val!=='old'?JSON.parse(val):{};
 if(Object.keys(data).length){
 day(q.s).watch=data;save();if($('syncState'))sync();else if(!tour&&zHidden()&&(!q.auto||['today','journal','sport','health'].includes(tab)&&!document.activeElement.matches('input,textarea')))render()
 }else if(!q.auto&&$('syncState'))$('syncState').textContent=val==='old'?'Нужен Android 14 или новее.':'Нет записей или доступа за этот день. Проверь Health Connect.'
};


function memory(){
 sheet('Память помощника',note('Текст передаётся только вместе с контекстом по твоему выбору. Можно записать предпочтения и темы обучения.')+
 form('remember',`<textarea rows="7" name="memory" maxlength="2000">${esc(p.memory||'')}</textarea>`))
}
function extraClick(act,id,n){
 switch(act){
 case 'year':year();break;
 case 'hub':sheet('Мой Ритм',sections()+btn('coaching','Диалог первым','full outline')+btn('quit:drink','Энергетики и тяга','full outline')+btn('memory','Память помощника','full')+btn('settings','Профиль и копии','full'));break;
 case 'quit':quit(id);break;
 case 'unit':p.vapeMode=id;save();quit('vape');break;
 case 'one':if(date>today())return toast('Выбери сегодняшний или прошлый день');logUse(modeKey(quitMode)==='ml'?.1:1);break;
 case 'clean':{
  if(date>today()||consumed(day(),quitMode))return;
  const {id}=ensureHabit(quitMode),marks=day().habits;
  supersedeChat(date,'habit',id);
  if(marks[id]==='yes')delete marks[id];else marks[id]='yes';
  if(save()){render();quit(quitMode)}
  break
 }
 case 'purchase':case 'consume':consumptionPanel(act==='purchase');break;
 case 'editUse':editHabitEntry(id);break;
 case 'openUseTracker':{
  const owner=$('habitEdit')?.owner;
  if(owner&&owner.profile===p?.id&&owner.day===date&&safeToClose())quit(owner.kind);
  break
 }
 case 'cancelUseEdit':if($('habitEdit')&&safeToClose())closeHabitEdit($('habitEdit').owner);break;
 case 'useMode':selectUseMode(id==='paid');break;
 case 'urge':urgePanel();break;
 case 'pauseReef':beginUrgePause();break;
 case 'pauseEnd':endUrgePause();break;
 case 'support':askReef('Сейчас мне хочется '+({vape:'попарить',smoke:'закурить',drink:'энергетика',alcohol:'алкоголя'})[quitMode]+'. Помоги переждать ближайшие несколько минут, без осуждения.',true);break;
 case 'delUse':deleteHabitEntry(id);break;
 case 'restoreUse':case 'dropUse':deleteHabitEntry(id,act==='restoreUse');break;
 case 'body':body();break;
 case 'progressPic':if(day().snap&&!confirm('Заменить фото за этот день?'))return;
 photoToken=uid();photoCompare=[p.id,date];Ritm.pick(photoToken);break;
 case 'erasePic':if(confirm('Удалить фото из дневника?')){let key=day().snap;delete day().snap;if(save())Ritm.erasePhoto(key);body()}break;
 case 'mood':mood();break;
 case 'learn':learn();break;
 case 'quiz':quiz(+id);break;
 case 'review':{
 const due=dueCards();
 if(due.length)quiz(due[0]);else toast('Нет слов к повторению');break}
 case 'guess':answerWord(+id);break;
 case 'practice':promptChat('Проведи короткую беседу на английском уровня '+(p.level||'A2')+' о моём дне. Задавай по одному вопросу и объясняй ошибки на русском.');break;
 case 'program':promptChat('Составь персональный план на неделю. Английский '+(p.level||'A2')+', программирование '+(p.language||'Python')+'. '+p.studies.map(h=>h.name+' '+h.goal+' мин в день').join(', ')+'. Начни с уточнения уровня и предложи мини-проект.');break;
 case 'reviewCode':saveSolution(true);break;
 case 'codeTask':if($('solution')&&day().code){day().task=!day().task;if(save())updateSolution()}break;

 case 'sync':sync();break;
 case 'grantWatch':Ritm.watch('',date,true);break;
 case 'readWatch':readWatch(date);break;
 case 'autoWatch':p.autoWatch=!p.autoWatch;save();sync();if(p.autoWatch)readWatch(today());break;
 case 'removeWatch':delete day().watch;save();render();sync();break;
 case 'memory':memory();break;
 case 'coach':promptChat('Составим реалистичный план на остаток дня? Предложи один первый шаг и спроси, сколько у меня времени.');break;
 case 'backup':backup(false);break;
 case 'recover':backup(true);break
 }
}
function extraForm(id,r){
 let d=day();
 switch(id){
 case 'baseUsage':p.bases[modeKey(quitMode)]={normal:+r.normal,price:+r.price};save();quit(quitMode);break;
 case 'consumeForm':submitConsumption(r);break;
 case 'habitEdit':saveHabitEdit(r);break;
 case 'personalStepEdit':savePersonalStep(r);break;
 case 'urgeForm':if(date>today())return toast('Дата ещё не наступила');logUse(0,r.memo.trim(),0,+r.urge);break;
 case 'pauseForm':saveUrgePause(r);break;
 case 'moodForm':d.mood={...r,time:secondsNow(),feel:+r.feel,stress:+r.stress,energy:+r.energy};save();render();mood();break;
 case 'measures':if(r.lift&&!r.exercise.trim())return toast('Укажи упражнение');
 if(r.weight)d.weight=+r.weight;delete r.weight;d.body=r;save();render();body();break;
 case 'learning':if(!safeToClose())return;p.level=r.level;p.language=r.language;save();learn();break;
 case 'solution':saveSolution();break;
 case 'remember':p.memory=r.memory;done('Память обновлена');break;
 case 'backupForm':case 'recover':
 if(id==='backupForm'&&r.password!==r.confirm)return toast('Пароли не совпадают');
 if(!save())return;
 if(id==='recover')restoreOptions={profile:p.id,alarms:!!r.resumeReminders};
 hide();Ritm.transfer(p.id,r.password,id==='recover');break
 }
}
function receivePhoto(token,v){
 if(token!==photoToken||!photoToken||p?.id!==photoCompare[0]||date!==photoCompare[1])return;
 photoToken='';let id=uid(),old=day().snap;
 if(!Ritm.keepPhoto(id,v))return toast('Нужно фото до 6 МБ');
 day().snap=id;if(save()&&old)Ritm.erasePhoto(old);body()
}
document.addEventListener('change',e=>{if(['leftPic','rightPic'].includes(e.target.id))comparePics()});
remNames[19]='Выбрать предмет по настроению';remNames[8]='План на утро';remNames[9]='Дневной вопрос';remNames[10]='Фото прогресса';
