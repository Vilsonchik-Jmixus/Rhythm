'use strict';

// Primary navigation, shared UI and per-profile defaults.
Object.assign(tabs,{today:'Сегодня',agenda:'План',journal:'Дневник',chat:'Риф',goals:'Привычки',kitchen:'Меню и корзина'});
Object.assign(paths,{
 home:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
 calendar:'M6 4h12q3 0 3 3v11q0 3-3 3H6q-3 0-3-3V7q0-3 3-3M7 2v4m10-4v4M3 9h18M9 15l2 2 4-4',
 wave:'M2 10v4m5-9v14m5-18v22m5-17v12m5-8v4',
 headphones:'M3 14v-2a9 9 0 0 1 18 0v2M3 14q0-2 2-2h1q2 0 2 2v5q0 2-2 2h-1q-2 0-2-3zM21 14q0-2-2-2h-1q-2 0-2 2v5q0 2 2 2h1q2 0 2-3z',
 moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
 prev:'M15 5l-7 7 7 7',more:'M4 12h.2M12 12h.2M20 12h.2',
 edit:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1zM14 6l4 4',
 lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2M7 10V7a5 5 0 0 1 10 0v3M12 14v3',
 tune:'M3 6h4m4 0h10M3 18h10m4 0h4M7 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M13 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
 chess:'M3 3h4v4h3V3h4v4h3V3h4v6l-3 3v6H6v-6L3 9zM3 21h18',
 math:'M6 7h12M12 2v10M6 17h12M6 21h12',
 play:'M7 4v16l13-8z', water:'M12 2C8 8 5 11 5 15a7 7 0 0 0 14 0c0-4-3-7-7-13Z',
 coffee:'M3 9h14v6q0 6-7 6t-7-6zM17 10h2a3 3 0 0 1 0 6h-2M5 3v2m5-2v2m5-2v2',
 basket:'M2 10h20l-3 11H5zM6 10l4-7m8 7-4-7M9 14v3m6-3v3',
 pause:'M8 5v14m8-14v14', key:'M13 8a5 5 0 1 1 4 4L8 21H3v-4zM17 7h.2',
 shield:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6zM8 12l3 3 5-6',
 face:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8 9h.1M16 9h.1M8 14q4 5 8 0',
 bolt:'M13 2 4 14h7l-1 8 10-13h-8z',
 repeat:'M20 6H8q-5 0-5 6M16 2l4 4-4 4M4 18h12q5 0 5-6M8 14l-4 4 4 4',
 pin:'M7 3h10l-1 7 3 4H5l3-4zM12 14v7', next:'M5 12h14M13 6l6 6-6 6'
});
const baseTabs={today:'home',agenda:'calendar',journal:'book'};
const secondsNow=()=>new Date().toTimeString().slice(0,5);
const prettyDate=(s,options={weekday:'long',day:'numeric',month:'long'})=>{
 const label=new Date(s+'T12:00').toLocaleDateString('ru-RU',options);
 return label[0].toUpperCase()+label.slice(1)
};
const dateInSentence=s=>prettyDate(s,{day:'numeric',month:'long'});
const rows=(body,cl='')=>`<div class="rows ${cl}">${body}</div>`;
const dot=(k,color='mint')=>`<i class="dot ${color}">${ic(k)}</i>`;
const tagText=t=>`<span class="overline">${t}</span>`;
const miniTitle=(t,action='')=>`<div class="split section-title"><h2>${t}</h2>${action}</div>`;
const selectionRow=(act,glyph,text,extra='',color='mint')=>btn(act,dot(glyph,color)+`<span class="flex">${esc(text)}${extra?'<small>'+esc(extra)+'</small>':''}</span>`+ic('arrow'),'entry');
const checkRow=(field,title,checked,extra='')=>`<label class="choice-line"><span>${title}${extra?'<small>'+extra+'</small>':''}</span><input type="checkbox" name="${field}" ${checked?'checked':''}></label>`;
const dayLink=(text='')=>btn('date',text||prettyDate(date),'daylink');
const dateSelector=()=>`<div class="split day-selector">${icon('moveDay:-1','prev','Предыдущий день')}${dayLink(isToday()?'Сегодня, '+prettyDate(date,{day:'numeric',month:'long'}):prettyDate(date))}${icon('moveDay:1','arrow','Следующий день')}</div>`;
const topicInfo={
 eng:['Английский','chat',11],math:['Математика','math',12],chess:['Шахматы','chess',13],music:['Музыка','headphones',14]
};
let navigation=[];
function allowEntry(){
 if(date<=today())return true;
 toast('Этот день ещё не наступил. Выбери сегодня или прошлый день.');return false
}
function selectCalendarDay(s){
 if(!validDate(s))return toast('Проверь дату');
 date=s;
 if(tab==='today'&&!isToday())return go(date<today()?'journal':'agenda');
 hide();render()
}
let parentTab='today',reactionUntil=0,planner=null,journalFilter='all',journalSearch='',returnAfterVoice=null;
function reef(pose='welcome',size='',interactive=false){
 if(p?.hideReef)return '';
 const active=pose==='welcome'&&reactionUntil>Date.now()?'joy':pose;
 const body=`<span class="current-reef pose-${active}" data-posture="${pose}"><span class="reef-figure"></span><i></i><i></i><i></i></span>`;
 return interactive?`<button type="button" class="reef ${size}" data-act="pet" aria-label="Поздороваться с Рифом">${body}</button>`:
  `<span class="reef ${size}" aria-hidden="true">${body}</span>`
}
function reactReef(){
 reactionUntil=Date.now()+2850;
 for(const el of document.querySelectorAll('.current-reef')){
  if(el.dataset.posture==='sleep'||el.closest('.voice-live'))continue;
  el.className='current-reef pose-joy'
 }
 setTimeout(calmReef,3100)
}
function calmReef(){
 if(reactionUntil>Date.now())return;
 document.querySelectorAll('.current-reef.pose-joy').forEach(el=>{
  el.className='current-reef pose-'+(el.dataset.posture||'welcome')
 })
}
function reefReplies(){
 const todo=nextPlanned(date),d=getDay(date);
 if(inQuiet(secondsNow())||p.dayPlans[date]?.rest)return ['Я рядом. Отдыхай.','Тихо-тихо плыву.','Побудем в тишине?'];
 if(p.focus)return ['Я слежу за временем.','Ты в деле, а я рядом.','Если нужно, поставь таймер на паузу.'];
 if(calendarTasks(date).some(t=>t.state==='done')&&!todo)return ['Дай плавник!','Что помогло сегодня?','Я запомню твой ответ в дневнике.'];
 if(d.mood?.energy&&d.mood.energy<=3||p.dayPlans[date]?.energy===0)return ['Давай без спешки.','Одного дела хватит.','Можно оставить время себе.'];
 if(todo?.kind==='duo')return ['Урок в '+todo.time+'. Я на связи.','Что хочется изучить?','Предмет можно сменить в плане.'];
 if(todo?.kind==='project')return ['Откроем проект?','Первый шаг уже в плане.','Таймер возьму на себя.'];
 if(d.food?.length)return ['Дай плавник!','Подберём блюдо на потом?','Можно начать с того, что дома.'];
 return ['Дай плавник!','О чём сегодня мечтаешь?','Давай выберем одно дело.']
}
function greetReef(control){
 const active=control?.querySelector('.current-reef');
 if(!active)return;
 const headline=$('greeting');
 const home=!!headline&&active.closest('.greeting');
 if(home){
  stopReading();
  const turn=Number(headline.dataset.turn||0),choices=reefReplies();
  headline.textContent=choices[turn%choices.length];headline.dataset.turn=turn+1
 }
 const quiet=active.dataset.posture==='sleep';
 if(!quiet){
  active.className='current-reef pose-joy';
  clearTimeout(active.resetTimer);
  active.resetTimer=setTimeout(()=>{
   if(active.isConnected)active.className='current-reef pose-'+(active.dataset.posture||'welcome')
  },2200)
 }
 if(p.still||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 if(!quiet){
  // Repeated taps restart the short wave on this mascot only.
  void active.offsetWidth;
  active.classList.add('fin-wave')
 }
 const host=active.parentElement;
 host.querySelector('.reef-glints')?.remove();
 const glints=document.createElement('span');
 glints.setAttribute('aria-hidden','true');glints.className='reef-glints'+(quiet?' moonlight':'');
 const star='<path d="M12 1C13.4 9 15 10.6 23 12 15 13.4 13.4 15 12 23 10.6 15 9 13.4 1 12 9 10.6 10.6 9 12 1Z"/>';
 const music='<path d="M9 5 21 2V15A4.4 3.8 0 1 1 18 11.5V6L12 7.5V18A4.4 3.8 0 1 1 9 14.5Z"/>';
 const isMusic=home&&nextPlanned(date)?.subject==='music';
 glints.innerHTML=[star,isMusic?music:star,star].map(glyph=>'<svg viewBox="0 0 24 24" fill="currentColor">'+glyph+'</svg>').join('');
 host.appendChild(glints);
 setTimeout(()=>glints.remove(),1750)
}
function coverWaves(){
 return '<svg class="cover-waves" aria-hidden="true" viewBox="0 0 210 112" fill="none" preserveAspectRatio="none">'+
  Array.from({length:26},(_,i)=>`<path stroke="currentColor" stroke-width=".66" d="M 0 ${7+i*2.7} C ${48+i*1.9} ${140-i*2.5} ${100-i*3.1} ${84+i*1.5} 217 ${17+i*.48}"/>`).join('')+'</svg>'
}

function upgradeRhythm(u){
 u.tasks??=[];u.notes??=[];u.trackers??=['food','sleep','habits'];
 identifyStudyGoals(u);
 u.routine??={areas:['duo'],minutes:25,energy:1,time:'13:15',remind:true};
 if(u.setup23&&u.ready3==null)u.ready3=true;
 if(u.ready3)u.guide21=true;
 u.dayPlans??={};u.firstDay??=today();
 if(!u.reminders.some(r=>r.type===19))u.reminders.push({type:19,time:'09:15',days:'1234567',on:false});
 scheduleIds(u);
}
function activeHeader(){
 const primary=Object.hasOwn(baseTabs,tab);
 const nav=Object.entries(baseTabs).map(([k,g])=>btn('main:'+k,ic(g)+tabs[k],(primary?tab:parentTab)===k?'here':'')).join('');
 $('bar').innerHTML=nav+`<button type="button" class="speak" data-act="quickVoice" aria-label="Продиктовать Рифу">${ic('mic')}</button>`;
 $('bar').querySelector('.here')?.setAttribute('aria-current','page');
 $('bar').hidden=tab==='chat';
 $('shell').dataset.section=tab;
 $('shell').classList.toggle('subpage',!primary);
 let right=tab==='today'?icon('settings','user','Профиль и настройки'):tab==='agenda'?icon('addPlan','plus','Добавить в план'):icon('date','calendar','Выбрать день');
 if(primary){
  $('top').innerHTML=`<div class="flex"><h1>${tabs[tab]}</h1>${tab==='agenda'?'':dayLink()}</div>${right}`;
 }else{
  $('top').innerHTML=icon('backHome','prev','Назад')+`<h2>${tabs[tab]}</h2>`+(tab==='chat'?icon('aiSettings','tune','Настроить Рифа'):icon('hub','more','Все разделы'));
 }
}
function profileChooser(){
 return `<section class="chooser"><div class="logo">${ic('wave')}Rhythm</div>${reef('welcome','big-pet')}
 <h1>Кто сегодня с Рифом?</h1>
 ${rows(db.users.map(u=>selectionRow('login:'+u.id,'user',u.name,'Личный профиль')).join(''))}
 ${form('login',fld('name','Другой профиль','','text','required maxlength="32" autocomplete="off" placeholder="Твоё имя или псевдоним"'),'Создать или открыть')}
 ${note('Все профили доступны после разблокировки Android. Данные хранятся на этом телефоне.')}</section>`
}
function renderScreen(){
 const shell=$('shell');
 shell.classList.remove('talk','subpage','wizard');
 document.body.classList.toggle('still',!!p?.still);
 document.body.classList.toggle('no-reef',!!p?.hideReef);
 document.querySelectorAll('button:focus').forEach(b=>b.blur());
 $('top').hidden=$('bar').hidden=true;
 if(raw==='ERROR'){$('page').textContent='Не удалось открыть дневник. Не удаляй данные приложения.';return}
 if(!p){shell.dataset.section='login';$('page').innerHTML=profileChooser();return}
 if(needsSetup()||planner){shell.classList.add('wizard');shell.dataset.section='setup';setupChat();return}
 if(tab==='chat')mountChatDay(date);
 $('top').hidden=false;
 activeHeader();
 const pages={today:todayPage,agenda:agendaPage,journal:journalPage,chat,diary:nutrition,goals,sport,health:wellness,study,kitchen:kitchenPage};
 const body=pages[tab]||todayPage;
 $('page').innerHTML=(['goals','health','sport','study','diary'].includes(tab)?dateSelector():'')+body();
 if($('draft'))$('draft').value=draft;
 mountDayForms();
 chatLayout();paintVoice();tick();
 if(reactionUntil>Date.now())setTimeout(calmReef,3100)
}
function hubPage(){
 sheet('Все разделы',rows([
  ['go:diary','food','Питание','Калории, БЖУ, вес'],
  ['go:kitchen','basket','Меню и корзина','Продукты, цены, бюджет','amber'],
  ['go:health','health','Здоровье','Сон, встречи, анализы','purple'],
  ['go:sport','sport','Движение','Шаги, тренировки и прогресс'],
  ['go:goals','goals','Привычки','Тяга, расход, личные цели','amber'],
  ['go:study','book','Учёба','Duolingo, код и таймер','purple'],
  ['main:journal','edit','Дневник','Заметки и события'],
  ['waterPanel','water','Вода','Объём за день','sky'],
  ['coffeePanel','coffee','Кофе','Чашки и время','amber'],
  ['mood','face','Настроение','Эмоции и энергия','purple'],
  ['body','health','Замеры','Вес и фотографии'],
  ['alerts','bell','Напоминания','Расписание и тихие часы','purple'],
  ['week','bars','Статистика','Моя неделя'],
  ['go:chat','wave','Риф','Чат и голос']
 ].map(x=>selectionRow(...x)).join('')))
}

function rhythmGo(t){
 stopReading();
 if(!Object.hasOwn(tabs,t))return;
 if(voicePending?.active){Ritm.discardVoice();voiceCancelled()}
 if(Object.hasOwn(baseTabs,t)){
  navigation=[];parentTab=t
 }else if(tab!==t){
  if(Object.hasOwn(baseTabs,tab))parentTab=tab;
  // Remember the reading position for nested sections, e.g. Nutrition > Shopping.
  const backTo=navigation.findIndex(v=>v.tab===t);
  if(backTo>=0)navigation.length=backTo;
  else navigation.push({tab,date,y:window.scrollY,filter:journalFilter});
  navigation=navigation.slice(-10)
 }
 if(t==='today')date=today();
 hide();tab=t;
 if(t==='chat')p.unreadCoach=false;
 render();window.scrollTo(0,0);
 if(t==='chat')checkCoach()
}
function rhythmBack(){
 if(speechJob)return stopReading();
 if(!$('writeProblem').hidden)return;
 if(tour)return tourBack();
 if(!zHidden())return dismissSheet();
 if(voicePending?.cloud){Ritm.discardVoice();voiceCancelled();return}
 if(planner&&planner.step>0)return wizardBack();
 if(planner&&p?.ready3){planner=null;render();return}
 if(p&&!needsSetup()&&tab!=='today'){
  const last=navigation.pop();
  if(last){
   tab=last.tab;date=tab==='today'?today():last.date;journalFilter=last.filter;
   hide();render();window.scrollTo(0,last.y);return
  }
  return go(Object.hasOwn(baseTabs,tab)?'today':parentTab)
 }
 Ritm.closeApp?.()
}
function zHidden(){return $('shade').hidden}
function askReef(text,coach=false){
 return startChatDraft(text,{coach,focus:true})
}
function rhythmClick(act,id,n,control){
 switch(act){
 case 'main':go(id);break;
 case 'hub':hubPage();break;
 case 'backHome':rhythmBack();break;
 case 'moveDay':date=shift(date,+id);render();window.scrollTo(0,0);break;
 case 'readAloud':readReply(id);break;
 case 'pet':greetReef(control);break;
 case 'quickVoice':go('chat');voiceInput();break;
 case 'weeklyCourse':weeklyCourse(id);break;
  case 'repeatView':openScheduledLesson(id);break;
  case 'repeatOnce':repeatLaunch(id,'','edit');break;
  case 'repeatDone':repeatLaunch(id,'','complete');break;
  case 'repeatSkip':repeatLaunch(id,'','skip');break;
  case 'repeatStart':repeatLaunch(id);break;
 case 'repeatChoose':chooseForRepeat(id);break;
 case 'repeatPick':repeatLaunch(id,n);break;
 case 'reefSettings':reefSettings();break;
 case 'tryNotice':if(Ritm.allowed())Ritm.sampleNotice?.();else Ritm.permit();break;
 default:return false;
 }
 return true
}
function reefSettings(){
 sheet('Риф',`<div class="center">${reef('study','medium-pet',true)}</div>`+
 (!p.hideReef&&!p.still&&!matchMedia('(prefers-reduced-motion: reduce)').matches?note('Нажми на Рифа, чтобы дать плавник.'):'')+
 form('reefPrefs',checkRow('still','Уменьшить движение',p.still,'Учитывается и настройка телефона')+
  checkRow('hide','Скрыть персонажа',p.hideReef,'Подсказки и чат останутся')+
  (Ritm.readAloud?checkRow('readAloud','Кнопка «Послушать»',p.readAloud,'Для приветствия и ответов в чате. По нажатию передам текст синтезатору Android. Нужен установленный русский голос без сети.'):'')+
  checkRow('private','Скрывать предмет урока',p.privateDuo,'Только общее напоминание об учёбе')+
  checkRow('trainer','Режим тренера',p.trainer,'В чате Риф предложит небольшой следующий шаг'))+
  btn('coaching','Когда писать первым','full')+btn('aiSettings','Модели и голос','full outline'))
}
window.notificationAccess=(id,status)=>{
 toast(status==='on'?'Уведомления разрешены':'Уведомления отключены в Android');
 refreshPermissionViews()
};
