'use strict';
let review=null,voiceStarted=0,transcript=false,localOffer=null,coachDraft=false;
function resetChatState(){
 review=null;voiceStarted=0;transcript=false;localOffer=null;coachDraft=false;foodTab='menu';mealRequest=null;kitchenOffer=null
}
function messageView(m){
 const mark=m.summary?'Риф · на телефоне':m.medical?'Здоровье':m.coach?'Риф · '+remNames[m.coach]:m.source?m.source:m.logged?'Дневник · на телефоне':'';
 let body=`<div class="bubble ${m.mine?'mine':''}">${mark?'<small class="sender">'+esc(mark)+'</small>':''}${esc(m.text)}${receipt(m)}</div>`;
 if(!m.mine&&m.text)body+=readButton(m.id);
 if(m.id&&Object.hasOwn(summaryActions,m.summary))body+=btn('summary:'+m.id,summaryActions[m.summary][1],'outline full');
  if(m.coach&&m.answered)body+=btn('main:agenda',ic('ok')+(m.answered==='rest'?' День без новых дел':' План сохранён'),'row center outline full');
 else if(m.coach)body+=btn(m.coach===4?'reflect':m.coach===8?'buildDay':'go:study',m.coach===4?'Итоги дня':m.coach===8?'План на сегодня':'К занятиям','outline full');
 if(m.profile)body+=btn('editProfile:'+m.id,'Проверить изменения профиля','full action');
 if(m.food)body+=btn('proposal:'+m.id,esc(m.food.title)+' · ≈ '+fmt(+m.food.k)+' ккал · Проверить','full outline');
 if(m.suggestions?.length)body+=btn('aiPreview:'+m.id,'Проверить предложенные записи','full outline');
 if(m.basket){
  const tally=shopping(m.basket),n=m.basket.dishes.length;
  body+=`<div class="proposal-card">${tagText('Меню · '+esc(mealWhen(m.menuDay??m.date)))}
   <h3>${n} ${plural(n,['блюдо','блюда','блюд'])} · ${tally.missing?'цены неполные':rub(tally.checkout)}</h3>
   ${note('Бюджет '+fmt(m.basket.budget)+' ₽ · '+m.basket.people+' чел.')}
   ${m.basket.dishes.map(r=>`<p>${esc(r.meal)} · ${esc(r.title)}</p>`).join('')}
   ${note('Цены приблизительные. Проверь состав и ограничения перед покупкой.')}
   ${btn('acceptMenu:'+m.id,'В меню и корзину','action full')}</div>`
 }
 return body+(m.labs||[]).map((l,i)=>btn('candidate:'+m.id+':'+i,esc(l.name+' · '+l.value+' '+l.unit)+' · Проверить','full outline')).join('')
}
function chat(){
 const list=p.messages.filter(m=>m.date===date);
 const connected=activeAccount();
 const name=connected?'Текст　/　'+serviceName():'На телефоне · Подключить ИИ';
 const next=nextPlanned(date);
 const nickname=profileCallName(p);
 const greeting=!nickname||nickname==='Мой профиль'?'Привет!':'Привет, '+esc(nickname)+'!';
 const nudge=next?next.kind==='duo'&&next.subject&&!p.noLocal?'Передумал? Открой карточку или напиши «Лучше '+(next.subject==='music'?'английский':'музыка')+'».':'Открыть ближайшее дело?':
  p.dayPlans[date]?.rest?'Ты оставил день для себя. Я рядом.':(p.trainer?'Я Риф, твой тренер.':'Я Риф.')+' Что сделаем вместе?';
 const focus=next?btn(planAction(next),ic(taskGlyph(next))+'<span class="flex">'+esc(taskTitle(next))+' · '+next.time+'</span>'+ic('arrow'),'row active-lesson'):
  btn('chatPlan',ic('calendar')+' Собрать план дня','row');
 const intro=!list.length?`<div class="bubble">${greeting} ${nudge}</div>
  <div class="intro-options">${focus}
  ${btn('menuAI',ic('basket')+' Придумать меню','row')}
  ${btn('tryMacro',ic('food')+' Посчитать калории по БЖУ','row')}</div>`:'';
 return `<div id="balanceBanner">${balanceWarning()}</div>
 <div id="thread"><div class="reef-chat-top">${reef(pending?'listen':'welcome',list.length>4?'medium-pet':'big-pet',true)}
  ${btn('aiSettings',esc(name),'provider-name')}${isToday()?'':dayLink()}</div>
  ${otherDraftCount()?btn('otherDrafts','Другие черновики · '+otherDraftCount(),'text-button draft-link'):''}
  ${intro}${list.length>35?note('Последние 35 сообщений за день'):''}
  ${list.slice(-35).map(messageView).join('')}
  ${pending?'<div class="bubble waiting">Риф думает…</div>':''}</div>
 <div class="quick">${btn('meal','+ Еда')}${btn('habitPicker','Привычки')}${btn('chatTools','Ещё '+ic('more'))}</div>
 <div class="composer"><div id="dictation" role="status"></div>
 ${medical?btn('clearMedical','Здоровье · Отменить вопрос','text-button small-mode'):coachDraft?btn('clearCoach','Вопрос Рифу · Вернуть обычный ввод','text-button small-mode'):''}
 ${attachment?`<div class="row">${attachment.startsWith('data:image')?`<img src="${esc(attachment)}" width="52" height="52" alt="Вложение">`:'PDF'} Вложение ${icon('unpick','x','Убрать')}</div>`:''}
 <div class="row">${icon('pick','photo','Выбрать фото или PDF')}<textarea rows="1" id="draft" class="flex" maxlength="4000" placeholder="Напиши Рифу" aria-label="Сообщение Рифу"></textarea>${icon('voice','mic','Продиктовать сообщение')}<button type="button" class="action icon" data-act="send" aria-label="Продолжить">${ic('send')}</button></div></div>
 <small id="route" aria-live="polite"></small>`
}
function chatExtras(){
 sheet('Чем помочь?',rows((otherDraftCount()?selectionRow('otherDrafts','edit','Другие черновики','В памяти · '+otherDraftCount()):'')+selectionRow('chatPlan','calendar','План на день','По времени и силам')+
  selectionRow('menuAI','basket','Меню и корзина','Бюджет и продукты дома','amber')+
  selectionRow('meal','food','Записать еду','Вручную или по БЖУ')+
  selectionRow('pauseSupport','wave','Побыть с Рифом','Минута без записи')+
  selectionRow('note','edit','Личная заметка','С напоминанием или без него')+
  selectionRow('duo','headphones','Урок Duolingo','Выбрать предмет','purple')+
  selectionRow('codePractice','code','Код с Рифом','Упражнения на телефоне','purple')+
  selectionRow('newTask:project','code','Добавить проект')+
  selectionRow('coaching','bell','Вопросы Рифа')+
  selectionRow('trainer','wave','Команды и режим тренера')+
  selectionRow('date','calendar','День переписки',prettyDate(date)))+
  (draft.trim()&&!noteIntent.test(draft.trim())&&!urgeSignal(draft.trim())?btn('directAI','Спросить у модели','outline full'):''))
}
function simpleMacros(text){
 const t=text.toLowerCase().replace(/ё/g,'е').replace(/(\d),(\d)/g,'$1.$2');
 const list=t.match(/б\s*\/?\s*ж\s*\/?\s*у\s*[:=—-]?\s*(\d+(?:\.\d+)?)\s*[/\s;,]+\s*(\d+(?:\.\d+)?)\s*[/\s;,]+\s*(\d+(?:\.\d+)?)/i);
 const data={};
 for(let [i,word] of ['б(?:ел(?:ок|к[а-я]*))?','ж(?:ир[а-я]*)?','у(?:глевод[а-я]*)?'].entries()){
  const lead=new RegExp('(?:^|[^а-я])'+word+'(?![а-я])\\s*(?:[:=—-]\\s*)?(\\d+(?:\\.\\d+)?)','i').exec(t);
  const trail=new RegExp('(\\d+(?:\\.\\d+)?)\\s*(?:г(?:рамм[а-я]*)?\\s*)?'+word+'(?:$|[^а-я0-9])','i').exec(t);
  const field=list?.[i+1]??lead?.[1]??trail?.[1];
  if(field==null)return null;
  data['m'+i]=+field
 }
 const kcal=t.match(/(\d+(?:\.\d+)?)\s*(?:ккал|калори[а-я]*)/),hundred=/на\s*100\s*(?:г|гр)/.test(t);
 const grams=t.replace(/на\s*100\s*(?:грамм[а-я]*|гр|г)\.?/g,'').match(/(?:порци[а-я]*|вес|съел[а]?|итого|взял[а]?)\s*[:=—-]?\s*(\d+(?:\.\d+)?)\s*г/);
 const m=foodMath({...data,k:kcal?.[1],basis:hundred?'100':'1',grams:grams?.[1]||100});
 if(m.error)return m;
 const title=text.match(/(?:съел[а]?|завтрак|обед|ужин|перекус)\s*[:—-]?\s*([а-яё][а-яё -]{2,45}?)(?=[,.]| на 100| бжу| б\s*\d)/i);
 return {...m,title:title?.[1]||'Блюдо по БЖУ',origin:m.estimated?'Расчёт по БЖУ':'Этикетка из чата'}
}
function macroReply(text,m){
 if(m.error)return toast(m.error);
 const factor=m.grams?m.grams/100:1;
 const explanation='(4 × '+fmt(m.label.m0)+' + 9 × '+fmt(m.label.m1)+' + 4 × '+fmt(m.label.m2)+')'+(factor===1?'':' × '+fmt(factor))+' = '+fmt(m.fromBju)+' ккал.';
 const answer=(m.estimated?'≈ '+fmt(m.k)+' ккал':'По этикетке '+fmt(m.k)+' ккал')+(m.grams?' на '+fmt(m.grams)+' г.': ' за порцию.')+'\n'+explanation+'\n'+macroLine(m)+' г\nВ дневник пока не добавлено.';
 p.messages.push({date,mine:true,text,local:true},{id:uid(),date,text:answer,food:m,local:true});
 draft='';transcript=false;done();jump()
}
function eventDescription(a){
 const name=topicInfo[a.type]?.[0]||kinds[a.type]||({
  dev:'Программирование',water:'Вода',coffee:'Кофе',steps:'Шаги',sleep:'Сон',walk:'Прогулка',workout:a.detail||'Тренировка',
  cleanVape:'День без вейпа',cleanSmoke:'День без сигарет',cleanAlcohol:'День без алкоголя',cleanDrink:'День без энергетиков',
  clarify:'Какой напиток?',askSmoke:'Что именно?',duo:'Какой предмет?',craving:'Тяга к вейпу',food:a.detail
 })[a.type]||'Запись';
 let label='';
 if(a.type==='askSmoke'||a.type==='clarify')label='Уточни вид';
 else if(a.type==='water'&&!a.amount)label='Укажи объём';
 else if(topicInfo[a.type]&&!a.amount)label='Укажи минуты';
 else if(a.type==='food')label=fmt(a.amount)+' ккал';
 else if(a.type==='coffee')label=fmt(a.amount)+' '+plural(a.amount,['чашка','чашки','чашек']);
 else if(a.type.startsWith('clean'))label='Отметка';
 else if(a.amount>0)label=kinds[a.type]?quantity(a.amount,a.unit||modeKey(a.type)):a.type==='water'?fmt(a.amount)+' мл':a.type==='steps'?fmt(a.amount):a.type==='sleep'?fmt(roundFood(a.amount/60))+' ч':fmt(a.amount)+' мин';
 return {name,label}
}
const choiceEvents=['askSmoke','duo','clarify'];
function reviewLine(a,i){
 if(a.type==='lessonReport'||a.type==='unknownPart')return lessonReviewLine(a,i);
 const {name,label}=eventDescription(a),needs=choiceEvents.includes(a.type);
 const s=a.logDay;
 const type=a.type;
 const key=type==='food'?'food':type==='coffee'?'coffee':type==='sleep'?'moon':type==='water'?'water':topicInfo[type]?'book':'wave';
 const options={askSmoke:{smoke:'Сигареты',vape:'Вейп'},duo:Object.fromEntries(Object.entries(topicInfo).map(([k,v])=>[k,v[0]])),clarify:{alcohol:'Алкоголь',drink:'Энергетик'}};
 const conflict=Boolean(topicInfo[type]||type==='dev')&&((getDay(s).lessons||[]).some(t=>t.topic===type&&Date.now()-t.at<=3600000)||p.focus?.id===type);
 return `<article class="card review-event"><div class="row">${dot(key,i%2?'amber':'mint')}<span class="flex">
  <b>${esc(name)}</b><small>${esc([label,stamp(s),a.time].filter(Boolean).join(' · '))}</small></span>
  ${!needs?icon('adjustEvent:'+i,'edit','Изменить строку'):''}${icon('dropEvent:'+i,'x','Убрать строку')}</div>
  ${needs?'<div class="pills">'+Object.entries(options[type]).map(([k,v])=>btn('clarifyEvent:'+i+':'+k,v)).join('')+'</div>':''}
  ${conflict?note('Есть таймер или недавняя запись по этому предмету. Проверь, что это ещё одно занятие.'):''}</article>`
}
function showReview(text,items,fromAI=null){
 // Resolve relative dates once. The sheet may stay open past midnight or a timezone change.
 const now=fromAI?.referenceDay||fromAI?.date||today(),selected=fromAI?.date||date;
 const days={selected,today:now,yesterday:shift(now,-1)};
 const fixedTime=secondsNow();
 review={text,days,items:items.map(x=>({...x,logDay:days[x.when]||selected,time:x.time||fixedTime})),fromAI,voice:transcript};
 renderReview()
}
function renderReview(){
 if(!review)return;
 if(!review.items.length){review=null;hide();return}
 const {text,items,voice}=review,unresolved=items.some(unresolvedEvent);
 sheet('Проверить запись',`<section class="voice-check">
  ${voice?'<div class="center">'+reef('listen','small-pet')+'</div>'+audioWave()+note('Голос · Проверь расшифровку'):''}
  <div class="card"><small>${voice?'Распознанный текст':'Из сообщения'}</small><p>${esc(text)}</p>${review.fromAI?'':btn('editReview','Исправить текст','text-button')}</div>
  ${miniTitle(items.length===1?'Одна запись':items.length===2?'Две записи':'К записи · '+items.length)}${items.map(reviewLine).join('')}
  ${note('Пока ничего не сохранено')}
  ${unresolved?note('Уточни выделенные события или убери ненужные строки.'):btn('saveReview',items.length===2?'Сохранить обе записи':items.length>2?'Сохранить записи · '+items.length:'Сохранить запись','action full')}
  ${btn('hide','Отмена','ghost full')}</section>`)
}
function adjustEvent(index){
 const item=review.items[index];
 if(item.type==='lessonReport')return lessonReportPanel({...item,s:item.logDay},index);
 const a=review.items[index],{name}=eventDescription(a);
 const study=!!topicInfo[a.type]||a.type==='dev',countable=kinds[a.type]&&a.unit!=='ml'||['coffee','steps'].includes(a.type);
 const field=kinds[a.type]?units[a.unit]||units[modeKey(a.type)]:({water:'Миллилитры',coffee:'Чашки',steps:'Шаги',food:'Ккал'})[a.type]||'Минут';
 sheet('Уточнить · '+esc(name),form('eventEdit',
  (a.type==='food'?fld('title','Название',a.detail,'text','required maxlength=100'):'')+
  (a.type.startsWith('clean')||a.type==='craving'?'':fld('amount',field,a.amount,'number',`required min="${countable?1:0.1}" step="${countable?1:.1}" max="${study?1440:a.type==='coffee'?50:200000}"`))+
  fld('time','Когда',a.time||secondsNow(),'time')+
  `<label>День<select name="when">${Object.entries({...review.days,now:today()}).filter(([key,day])=>key!=='now'||day!==review.days.today).map(([v,t])=>choose(v,stamp(t)+(v==='selected'?' · в чате':t===today()?' · сегодня':t===shift(today(),-1)?' · вчера':''),a.when)).join('')}</select></label>
  <input type="hidden" name="idx" value="${index}">`,'Готово')+btn('backReview','Назад к списку','full ghost'))
}
function confirmReview(){
 if(!review)return;
 const {text,items,fromAI}=review;
 if(items.some(unresolvedEvent))return renderReview();
 if(items.some(isPastEventInvalid))return toast('Исправь время. Оно ещё не наступило.');
 const possible=items.some(a=>topicInfo[a.type]||a.type==='dev');
 if(possible&&items.some(a=>p.focus?.id===a.type||(getDay(a.logDay).lessons||[]).some(x=>x.topic===a.type&&Date.now()-x.at<=3600000))&&
   !confirm('Недавно это занятие уже отмечали или запустили таймер. Добавить минуты ещё раз?'))return;
 const prev=p.messages.slice(-2);
 if(prev[1]?.changes?.length&&prev[1].date===date&&prev[0]?.text===text&&!confirm('Похоже на предыдущую запись. Сохранить ещё раз?'))return;
 if(fromAI){
  const result=applyEvents(items,fromAI.date);
  if(!result.changes.length)return toast('Проверь дату, количество и отметки');
  fromAI.changes=result.changes;fromAI.logged=result.labels.join('\n');delete fromAI.suggestions;done();jump()
 }else if(items.some(a=>a.type==='lessonReport'))recordLessonEvents(text,items);
 else localEntry(text,items);
 if(zHidden()){transcript=false;review=null;reactReef()}
}
function isPastEventInvalid(a){
 const s=a.logDay;
 return !validDate(s)||s>today()||s===today()&&a.time>secondsNow()
}
function audioWave(){
 return '<div class="record-wave" aria-hidden="true">'+Array.from({length:48},(_,i)=>
  `<i style="height:${Math.round(7+Math.pow(Math.sin(i/5+.3),2)*23+Math.sin(i*.18)*4)}px;animation-delay:-${i%9*.1}s"></i>`).join('')+'</div>'
}
function speechStatus(){
 const box=$('dictation'),mic=document.querySelector('[data-act="voice"]');
 if(!box||!mic)return;
 const active=voicePending?.active;
 document.querySelector('.reef-chat-top')?.classList.toggle('recording-now',!!voicePending?.cloud);
 if(active&&!voiceStarted)voiceStarted=Date.now();
 if(!active)voiceStarted=0;
 box.innerHTML=voicePending?.cloud?
  `<div class="voice-live">${reef('listen','small-pet')}<div class="flex">${audioWave()}<small>${active?'OpenAI · <span id="audioTime">0:00</span>':'Распознаю речь…'}</small></div>${icon('discardVoice','x','Отменить запись')}</div>`:'';
 mic.innerHTML=active?'■':ic('mic');mic.classList.toggle('action',!!active);
 mic.setAttribute('aria-label',active?'Остановить запись':'Продиктовать сообщение')
}
setInterval(()=>{
 if($('audioTime')&&voiceStarted){
  const n=Math.min(60,Math.floor((Date.now()-voiceStarted)/1000));
  $('audioTime').textContent=Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
 }
},500);
function lessonTopic(text){
 const t=text.toLowerCase();
 return /англ|english/.test(t)?'eng':/матем|алгеб|геометр/.test(t)?'math':/шахмат/.test(t)?'chess':/музык|нотн/.test(t)?'music':''
}
function textFood(s){
 const t=s.toLowerCase();
 if(!/съел|поел|обедал|ужинал|завтракал|перекусил|съела/.test(t)||/[?]|хочу|завтра |бы |не ел|не съел|если|друг|он |она |планирую/.test(t))return [];
 const k=t.match(/(\d+(?:[.,]\d+)?)\s*(?:ккал|калори[а-я]*)/i);
 if(!k||!(+k[1].replace(',','.')>0)||/позавчера|дней назад|неделю назад|не (?:поел|обедал|ужинал|завтракал|перекусил)/.test(t))return [];
 const clock=t.match(/(?:^|\s)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
 const time=clock?clock[1].padStart(2,'0')+':'+clock[2]:'';
 const when=t.includes('вчера')?'yesterday':t.includes('сегодня')?'today':'selected';
 const title=s.replace(/(?:^|\s)(?:в )?(?:[01]?\d|2[0-3]):[0-5]\d(?!\d)/g,' ').replace(/(?:^|\s)(?:вчера|сегодня)(?![а-я])/gi,' ').replace(/(\d)[.,](\d)/g,'$1$2').split(/[,.!]/)[0].replace(/^.*?(?:съел[а]?|поел[а]?|обедал[а]?|ужинал[а]?|завтракал[а]?|перекусил[а]?)\s*/i,'').replace(/(?:на |около )?\d+\s*(ккал|калори[а-я]*).*$/i,'').replace(/^[:—\s]+|[:—\s]+$/g,'').trim();
 const items=[{type:'food',amount:+k[1].replace(',','.'),detail:title?(title[0].toUpperCase()+title.slice(1,100)):'Блюдо',when,time}];
 if(/кофе|капучино|латте/.test(t)&&!/без кофе/.test(t))items.push({type:'coffee',amount:+(t.match(/(\d+)\s*чаш/)?.[1]||1),when,time});
 return items
}
function localCoach(text,answer){
 p.messages.push({date,mine:true,text,local:true},{date,id:uid(),text:answer,local:true});draft='';done();jump()
}
function submitReef(){
 stopReading();
 if(voicePending||pending)return toast('Дождись ответа или заверши запись');
 const text=draft.trim();
 if(!text&&!attachment)return toast('Напиши сообщение или выбери файл');
 if(/(?:gk|sk)-[A-Za-z0-9_-]{12,}|AIza[A-Za-z0-9_-]{25,}/.test(text))return toast('Введи ключ только в профиле');
 const notes=notebookRequest(text);
 if(notes){
  if(attachment)return toast('Чтобы искать на телефоне, сначала убери вложение.');
  return openNotebook(notes)
 }
 if(noteIntent.test(text)){
  if(attachment&&!confirm('В личную заметку попадёт только текст. Убрать вложение после сохранения?'))return;
  return noteFromChat(text)
 }
 if(supportFromChat(text))return;
 if(attachment||medical||coachDraft)return prepare();
 if(shoppingRequest(text))return commandHere(openShopping);
 const habit=!p.noLocal&&habitReviewIntent(text);
 if(habit)return commandHere(()=>openHabitReview(habit));
 const change=changeDayIntent(text);
 if(change)return openChangeDay(change);
 if(reminderIntent.test(text))return reminderFromChat(text);
 if(command(text)||localWeek(text))return;
 if((!p.noLocal||/^\/вечер$/i.test(text))&&eveningIntent(text))return eveningReview(/сегодня/i.test(text)?today():date,text);
 const replacement=lessonSwitchIntent(text);
 if(replacement)return switchLessonPanel(replacement);
 const request=dayRequest(text);
 if(request)return startDayRequest(text,request);
 if(!p.noLocal&&openLessonReport(text))return;
 const macros=simpleMacros(text);
 if(!p.noLocal&&weightedChat(text,macros))return;
 if(macros)return macroReply(text,macros);
 if(!p.noLocal&&servingFromChat(text))return;
 if(eventForm())return;
 if(!p.noLocal&&datedMealRequest(text))return mealIdeas();
 if(!p.noLocal&&reviseMenuFromChat(text))return;
 if(/^(?:\/меню|меню|корзина)$/i.test(text)){draft='';go('kitchen');return}
 if(menuIntent(text)){
  if(!p.noLocal&&localBudgetMeal(text))return mealIdeas();
  if(activeAccount())return prepare();
  if(mealWish.test(text)||/(?:на (?:весь )?день|дневное меню|на сутки)/i.test(text))return mealIdeas();
  return sheet('Меню и корзина',note('Подберу блюда из рецептов на телефоне. Проверь продукты, ограничения и цены. Для других рецептов можно подключить модель.')+
    btn('mealIdeas','Идеи из моих продуктов','action full')+btn('sampleMenu','Пример на 500 ₽','outline full')+btn('go:kitchen','Моё меню','full')+btn('aiSettings','Подключить ИИ','full outline'))
 }
 if(!p.noLocal){
  const what=summaryIntent(text);
   if(what)return answerHere(text,what);
   const food=textFood(text);
  if(food.length)return showReview(text,food);
  if(/(?:^|\s)0+(?:[,.]0+)?\s*(?:затяж|сигарет|сеанс|банк|мл)|ноль (?:сигарет|затяж)/i.test(text)&&!parseText(text).length)
   return localCoach(text,'Запись об употреблении не добавил. Если хочешь отметить день без привычки, выбери её в трекере.');
  if(/^(?:\/совет|что дальше\??|что мне делать\??)$/i.test(text)&&!activeAccount()){
   const t=nextPlanned(date);
   return localCoach(text,t?'В плане «'+taskTitle(t)+'». Попробуй начать с '+Math.min(5,t.mins)+' минут. Я рядом.':'Выбери одно дело на пять минут. Нажми «Ещё» и соберём план на день.')
  }
 }
 return sendOrLog()
}
function reefChatClick(act,id,n){
 if(lessonSwitchClick(act,id))return true;
 switch(act){
 case 'summary':openSummary(id);break;
 case 'otherDrafts':otherDrafts();break;
 case 'returnDraft':case 'dropChatDraft':pickDraft(id,n,act==='dropChatDraft');break;
 case 'clearMedical':
  if(confirm('Удалить черновик вопроса'+(attachment?' и убрать вложение':'')+'? Записи в разделе «Здоровье» останутся.')){
   setCurrentDraft(null);render();$('draft')?.focus()
  }
  break;
  case 'chatTools':chatExtras();break;
 case 'directAI':hide();coachDraft=true;prepare();break;
  case 'clearCoach':coachDraft=false;render();$('draft')?.focus();break;
 case 'chatPlan':startWizard(date);break;
 case 'tryMacro':askReef('БЖУ 30/10/40');break;
 case 'manualOnce':case 'manualRepeat':chooseReminderMode(act==='manualRepeat');break;
  case 'editReview':hide();$('draft')?.focus();break;
 case 'dropEvent':review.items.splice(+id,1);renderReview();break;
 case 'clarifyEvent':{
  const a=review.items[+id];a.type=n;
  if(kinds[n]){a.amount=a.amount||1;a.unit=n==='vape'?'sessions':modeKey(n)}
  renderReview();if(topicInfo[n]&&!a.amount)adjustEvent(+id);break}
 case 'adjustEvent':adjustEvent(+id);break;
 case 'backReview':renderReview();break;
 case 'saveReview':confirmReview();break;
 case 'aiPreview':{
  const m=p.messages.find(x=>x.id===id);
  if(m?.suggestions?.length)showReview(m.text,m.suggestions,m);break}
 default:return false;
 }
 return true
}
function coachSubmit(f,r){
 if(f.id==='lessonReport'){saveLessonReport(f,r);return true}
 if(f.id!=='eventEdit')return false;
 let item=review.items[+r.idx];
 if(r.amount)item.amount=+r.amount;
 if(r.title)item.detail=r.title.trim();
 item.when=r.when;item.logDay=r.when==='now'?today():review.days[r.when];item.time=r.time;renderReview();return true
}
// An AI menu is untrusted draft data. The app recomputes quantities and prices locally.
const menuSchema=obj({
 reply:str,budget:number,people:number,shop:str,
 products:{type:'array',items:obj({name:str,pack:number,price:{type:['number','null']},home:number,k:number,m0:number,m1:number,m2:number})},
 dishes:{type:'array',items:obj({meal:{type:'string',enum:meals},title:str,recipe:str,
  parts:{type:'array',items:obj({product:number,grams:number})}})}
});
const menuInstructions='Ты Риф. Составь меню на один день на русском с учётом бюджета в рублях, запасов и исключений. Не назначай медицинскую диету. Укажи в reply, если данных не хватает. В этом случае верни пустые массивы. Учитывай только указанные предпочтения. Цены не выдавай за проверенные, неизвестные оставляй null. products без повторов. pack — граммы съедобной части в упаковке, price — рубли за всю упаковку, home — суммарный запас дома в граммах, k и m0,m1,m2 — ккал и БЖУ на 100 г. В dishes перечисли блюда, в parts product — индекс в products от нуля, grams — граммы на одну порцию для одного человека. Общую закупку рассчитывает приложение по полным упаковкам за вычетом запасов. Обязательно учитывай аллергии и исключения, не добавляй скрытые ингредиенты и подробно опиши приготовление. Числа неотрицательные. Если не уверен в безопасности или доступности, скажи об этом. Данные не сохраняй, пользователь проверит их сам.';
function parseMenuCandidate(data){
 const inRange=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
 const text=(x,max)=>typeof x==='string'?x.trim().slice(0,max):'';
 if(!Array.isArray(data.products)||!data.products.length||data.products.length>80||!Array.isArray(data.dishes)||!data.dishes.length||data.dishes.length>15)return null;
 if(!inRange(data.people,1,50)||!Number.isInteger(data.people)||!inRange(data.budget,0,1000000))return null;
 const items=[],dishes=[];
 for(const a of data.products){
  if(!a||!text(a.name,75)||!inRange(a.pack,1,50000)||!inRange(a.home,0,100000)||
    !(a.price===null||inRange(a.price,0,1000000))||!inRange(a.k,0,1000)||
    ![a.m0,a.m1,a.m2].every(n=>inRange(n,0,100))||a.m0+a.m1+a.m2>101)return null;
  items.push({id:uid(),name:text(a.name,75),pack:roundFood(a.pack),home:roundFood(a.home),price:a.price==null?null:cash(a.price),k:roundFood(a.k),m0:roundFood(a.m0),m1:roundFood(a.m1),m2:roundFood(a.m2)})
 }
 for(const d of data.dishes){
  if(!d||!meals.includes(d.meal)||!text(d.title,95)||!Array.isArray(d.parts)||!d.parts.length||d.parts.length>40)return null;
  const parts=[];
  for(const a of d.parts){
   if(!a||!Number.isInteger(a.product)||!items[a.product]||!inRange(a.grams,1,10000))return null;
   parts.push({item:items[a.product].id,amount:roundFood(a.grams)})
  }
  dishes.push({id:uid(),title:text(d.title,95),recipe:text(d.recipe,1600),meal:d.meal,parts})
 }
 return {source:'ai',shop:text(data.shop,80),budget:cash(data.budget),people:data.people,items,dishes,checked:{}}
}
function aiSuggestions(events){
 return Array.isArray(events)?events.filter(x=>x&&eventKinds.includes(x.type)&&Number.isFinite(x.amount)&&x.amount>=0&&x.amount<=200000&&
  ['selected','yesterday','today'].includes(x.when)).slice(0,14).map(a=>({
   type:a.type,unit:typeof a.unit==='string'?a.unit.slice(0,20):'',detail:typeof a.detail==='string'?a.detail.slice(0,100):'',when:a.when,amount:a.amount
  })):[]
}
