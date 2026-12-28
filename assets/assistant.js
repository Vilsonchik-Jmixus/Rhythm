
'use strict';
let voicePending,modelToken;
const efforts={auto:'Авто',low:'Низкий',medium:'Средний',high:'Высокий'};
function modelOptions(values,key){
 return [...new Set([key,...values])].map(x=>`<option ${key===x?'selected':''} value="${esc(x)}">${esc(x)}</option>`).join('')
}
window.catalogResult=(token,rawList)=>{
 if(token!==modelToken||!$('modelList')||!targetShop())return;
 let a=JSON.parse(rawList).filter(x=>/^[a-zA-Z0-9./_:-]{1,90}$/.test(x));
 if(!a.length)return toast('Список недоступен. Оставлен предыдущий.');
 targetModels.splice(0,targetModels.length,...a);
 $('modelList').innerHTML=modelOptions(a,$('modelList').value);toast('Список обновлён')
};
function dictate(){
 if(!Ritm.dictate)return toast('Диктовка доступна на Android');
 voicePending={token:uid(),id:p.id,date};Ritm.dictate(voicePending.token)
}
window.dictated=(token,t)=>{
 if(voicePending?.token!==token)return;
 if(voicePending.id!==p?.id||voicePending.date!==date){window.voiceCancelled(token);return}
 const cloud=voicePending.cloud;voicePending=null;paintVoice();
 if(!t&&cloud&&Ritm.active()){if(confirm('Нет расшифровки. Проверь микрофон и поддержку аудио у провайдера. Повторить через голосовой ввод Android?'))dictate();return}
 if(!t)return toast('Не удалось распознать речь. Проверь голосовой ввод Android.');
 transcript=true;draft=[draft.trim(),t].filter(Boolean).join(' ').slice(0,4000);
 if($('draft')){$('draft').value=draft;resizeDraft();route()}
 toast('Проверь текст перед отправкой')
};
function resizeDraft(){
 let box=$('draft');if(!box)return;
 box.style.height='auto';box.style.height=Math.min(104,box.scrollHeight)+'px'
}
function route(){
 if(!$('route'))return;
 const text=draft.trim();
 const here=!coachDraft&&(!text||shoppingRequest(text)||changeDayIntent(text)||lessonSwitchIntent(text)||dayRequest(text)||simpleMacros(text)||reminderIntent.test(text)||/^\/(?:план|неделя|дневник|привычки|таймер|меню|вечер)/i.test(text)||
  !p.noLocal&&(habitReviewIntent(text)||datedMealRequest(text)||localBudgetMeal(text)||weekIntent(text)||eveningIntent(text)||summaryIntent(text)||lessonReportFromText(text)||parseServing(text,date,today())||
    p.menus?.[date]?.dishes?.length&&menuRevisionIntent(text)||weightedChat(text,null,true)||parseText(text).length||textFood(text).length)||!Ritm.connected(p.id)&&menuIntent(text));
 $('route').textContent=pending?'Жду ответ от '+pending.source+'…':urgeSignal(text)?'Личная пауза · без записи в чат':notebookRequest(text)?'Поиск и напоминания · на телефоне':noteIntent.test(text)?'Личная заметка · только текст на телефоне':attachment?'Вложение · проверь перед отправкой':medical?'Вопрос о здоровье · отправка после проверки':here?'Записи на телефоне · ИИ по запросу':Ritm.connected(p.id)?'К модели после подтверждения':'Для вопросов подключи ключ в профиле'
}
function chatLayout(){
 $('shell').classList.toggle('talk',!!p&&tab==='chat');
 if(!p||tab!=='chat')return;
 let messages=$('thread');
 resizeDraft();route();
 if(messages)messages.scrollTop=messages.scrollHeight
}
function healthContext(){
 let d=day();return {самочувствие:d.note,сон:d.sleep,оценка:d.score,вес:d.weight,анализы:p.labs.slice(-25)}
}
function shortPlan(){
 let now=new Date(),found=[];
 if(!p.dialogue)return 'Вопросы отключены';
 for(let i=0;i<8;i++){
  let s=shift(today(),i);
  for(let r of p.reminders.filter(x=>[8,9,4].includes(x.type)&&x.on)){
   let when=new Date(s+'T'+r.time);
   if(when<=now||s===today()&&r.type===9&&skipNoon()||!r.days.includes(String(when.getDay()||7))||inQuiet(r.time)||p.initiated?.[s+'-'+r.type])continue;
   found.push({when,t:(i===0?'Сегодня':i===1?'Завтра':stamp(s))+' в '+r.time+' · '+remNames[r.type]})
  }
 }
 return found.sort((a,b)=>a.when-b.when)[0]?.t||'В тихие часы вопросы не приходят'
}
function schedulePanel(){
 sheet('Вопросы Рифа',`<div class="hero"><small>Следующий вопрос по плану</small><h3>${shortPlan()}</h3>${note(Ritm.allowed()?'Android может задержать уведомление.':'Разреши уведомления, чтобы видеть вопросы вне чата.')}</div>`+
 [8,9,4].map(i=>{let r=p.reminders.find(x=>x.type===i);return row('clock',remNames[i],r.on?reminderLabel(r):'Выключено',icon('alarm:'+p.reminders.indexOf(r),'arrow','Время и дни'))}).join('')+
 btn('coachOn','Включить все три','action full')+btn('coachOff','Отключить вопросы','full ghost')+
 form('topics',`<label>О чём спрашивать днём<select name="topic">${[['study','Учёба'],['walk','Движение'],['mood','Самочувствие']].map(([id,n])=>`<option value="${id}" ${p.topic===id?'selected':''}>${n}</option>`).join('')}</select></label>
 <label class="row"><input name="skip" type="checkbox" ${p.skipDone?'checked':''}>Пропускать дневной вопрос, когда дело сделано</label>`+note('Для учёбы учитываются пройденный урок или цели в минутах, для движения — запись занятия, для самочувствия — отметка настроения. Утром и вечером остаются общие вопросы.'),'Сохранить тему')+
 btn('demoCoach','Пример вопроса сейчас','full')+btn('alerts','Уведомления и тихие часы','full')+
 `<h2>Как формируется вопрос</h2>`+note('Обычно вопрос выбирается на телефоне. В течение трёх часов после сигнала при открытии чата доступен последний вопрос. Персонализация через ИИ добавляет до трёх платных запросов в день при активном приложении. Передаются период дня, выбранная тема, минуты движения, английского и программирования, число выполненных привычек. Без записей здоровья и переписки.')+
 btn('toggleGPT',p.coachAI?'Отключить персонализацию':'Подключить ИИ для вопросов','outline full'))
}
function skipNoon(){
 let d=day(today());return !!p.skipDone&&(p.topic==='walk'?training(d)>0:p.topic==='mood'?!!d.mood:(calendarTasks(today()).some(t=>t.kind==='duo'&&t.state==='done')||p.studies.length>0&&p.studies.every(h=>(d.study[h.id]||0)>=h.goal)))
}
