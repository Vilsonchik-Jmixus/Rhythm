'use strict';
// A lesson in the day plan and its minutes are a single activity. Finishing a
// lesson from chat must never launch Duolingo or infer progress from another app.
function lessonReportFromText(text,selected=date){
 const plain=foodName(text).replace(/[.!]+$/,'')
  .replace(/,\s*(?=(?:за )?(?:\d{1,3}|[а-я]+(?: [а-я]+)?) (?:мин|час))/,' ');
 if(!plain||plain.length>175||/[?;.!«»"“”,]|(?:^|\s)(?:не|хочу|завтра|позавчера|если|сколько|вроде|без|он|она|друг|мы|планирую|только начал|попробую|можно|кажется|несколько|нескольких|пару|назад|бы)(?:\s|$)|уроков|урока|планирую|хотел| и /.test(plain))return null;
 if(plain.includes('вчера')&&plain.includes('сегодня'))return null;
 const s=plain.includes('вчера')?shift(today(),-1):plain.includes('сегодня')?today():selected;
 const report=/^(?:(?:я|сегодня|вчера|уже|утром|с утра|наконец|в \d\d?:\d\d) )*(?:прошел|прошла|закончил[а]?|завершил[а]?|выполнил[а]?|сделал[а]?|закрыл[а]?) (?:.+ )?(?:урок|дуолинго|duolingo)(?: |$)/.test(plain);
 const changed=/^(?:сегодня|вчера) (?:была?|были) (?:английский|математика|музыка|шахматы)$/.test(plain);
 const spoken=planNumerals(plain);
 // "Уже занимался с утра" needs a subject. Never infer a lesson from a
 // workout, programming or an arbitrary activity following "занимался".
 const studied=/^(?:(?:я|сегодня|вчера|уже|утром|с утра|вечером|днем|в \d\d?:\d\d) )*(?:по)?занимал(?:ся|ась)(?: (?:уже|сегодня|вчера|утром|с утра|вечером|днем|в \d\d?:\d\d|(?:в )?(?:дуолинго|duolingo)|английск[а-я]*|математик[а-я]*|шахмат[а-я]*|музык[а-я]*|\d+ ?мин[а-я]*))*$/.test(spoken);
 const topic=lessonTopic(plain),duo=/duolingo|дуолинг/.test(plain);
 if(!studied&&(!report&&!changed||!topic&&!duo&&!/урок(?: за \d+ ?мин[а-я]*)?$/.test(spoken)))return null;
 const mentioned=[/англ|english/,/матем|алгеб|геометр/,/шахмат/,/музык|нотн/].filter(pattern=>pattern.test(plain));
 if(mentioned.length>1)return null;
 const left=plannedTasks(s).filter(t=>t.kind==='duo'&&t.state==='todo');
 if(changed&&!left.length)return null;
 if(!duo&&/урок (?:по )?(?:игры|русского|истории|чтения|литературы|программирования|физики|биологии|танцев)/.test(plain))return null;
 const time=spoken.match(/(?:^| )([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
 return {text,s,topic,left,amount:duration(spoken),time:time?time[1].padStart(2,'0')+':'+time[2]:secondsNow()}
}
function lessonTarget(t){
 return t?{linked:t.id,plannedTime:t.time,plannedSubject:t.subject}:{linked:'extra'}
}
function suggestedLesson(left,topic,mixed){
 const same=left.filter(t=>topic&&t.subject===topic);
 if(same.length===1)return lessonTarget(same[0]);
 if(left.length===1&&(!mixed||!topic||!left[0].subject))return lessonTarget(left[0]);
 return left.length?{linked:''}:lessonTarget(null)
}
// Dictation may omit punctuation between verbs. Keep the day with the
// clause that names it, and the minutes with their original lesson.
function lessonClauses(text){
 const hundreds={сто:100,двести:200,триста:300,четыреста:400,пятьсот:500,шестьсот:600,семьсот:700,восемьсот:800,девятьсот:900};
 const spoken=planNumerals(foodName(text.replace(/\n+/g,'; ')))
  .replace(/миллилитр[а-я]*/g,'мл')
  .replace(/(^| )([а-я]+)(?: (\d\d?))?(?= ?мл)/g,
   (all,lead,word,num)=>hundreds[word]?lead+(hundreds[word]+(+num||0)):all)
  .replace(/(^| )(час|(?:60|120|180) минут) и (\d+) минут[а-я]*/g,
   (_,lead,h,m)=>lead+((h==='час'?60:parseInt(h,10))+(+m))+' минут')
  .replace(/,\s*(?=(?:за )?\d+\s*(?:мин|час|ккал|калори))/g,' ');
 const actions=/(?:^| )(?:(?:вчера|сегодня|уже|я|утром|не) )*(?:прошел|прошла|(?:за|вы|с|про|по)?курил[а]?|(?:по)?парил[а]?|(?:по)?занимал(?:ся|ась)|выпил[а]?|съел[а]?|поел[а]?|(?:по)?спал[а]?|(?:по)?гулял[а]?|прогулял(?:ся|ась)|(?:по)?тренировал(?:ся|ась)|кодил[а]?|сделал[а]?|выполнил[а]?|завершил[а]?|закончил[а]?|закрыл[а]?)(?![а-я])/g;
 const parts=[];
 for(const raw of spoken.split(/[,;.!]+(?!\d)|\s+(?:и|а|но|затем|потом)\s+/)){
  const part=raw.trim().replace(/^(?:(?:и|а|но|затем|потом) )+/,'');
  if(!part)continue;
  let start=0;
  for(const {index} of [...part.matchAll(actions)].slice(1)){
   parts.push(part.slice(start,index).trim());start=index
  }
  parts.push(part.slice(start).trim())
 }
 return parts
}
// A lesson is one review row with a plan link, not a generic minute counter.
// Unknown clauses block saving until explicitly removed or corrected.
function openLessonReport(text){
 if(!/урок|дуолинг|duolingo|занимал|(?:сегодня|вчера) был/i.test(text))return false;
 const parts=lessonClauses(text);
 if(parts.length<=1){
  const req=lessonReportFromText(parts[0]||text);
  if(req)req.text=text;
  if(!req)return false;
  if(req.s>today()){toast('Это занятие ещё впереди. Проверь выбранный день.');return true}
  lessonReportPanel(req);return true
 }
 const items=[];
 let when='selected';
 for(const part of parts){
  if(part.includes('вчера'))when='yesterday';else if(part.includes('сегодня'))when='today';
  const s=when==='yesterday'?shift(today(),-1):when==='today'?today():date;
  const lesson=lessonReportFromText(part,s);
  if(lesson){
   const {topic,amount,time,left}=lesson;
   const available=left.filter(t=>!items.some(x=>x.linked===t.id));
   items.push({type:'lessonReport',when,topic,amount,time,...suggestedLesson(available,topic,true)});
   continue
  }
  const food=textFood(part);
  const events=food.length?food:/урок|дуолинг|duolingo/.test(part)?[]:parseText(part.replace(/прогулял(?:ся|ась)/,'гулял'));
  if(!events.length&&/^(?:(?:вчера|сегодня|я|уже|утром) )*(?:вы|по)?пил[а]? (?:стакан |кружку )?вод[ыу]$/.test(part))items.push({type:'water',amount:'',when});
  else if(!events.length)items.push({type:'unknownPart',detail:part,when});
  else items.push(...events.map(a=>({...a,when})))
 }
 const unfinished=items.some(a=>a.type==='unknownPart'&&
  /(?:^| )(?:прошел|прошла|завершил[а]?|закончил[а]?|сделал[а]?|выполнил[а]?) .*(?:урок|дуолинг|duolingo)/.test(a.detail)&&
  !/(?:^| )(?:не|если|бы|он|она|завтра)(?: |$)|\?/.test(a.detail));
 if(!unfinished&&!items.some(a=>a.type==='lessonReport'))return false;
 showReview(text,items);return true
}
function earlierLesson(s,topic,items,index){
 return !!topic&&(calendarTasks(s).some(x=>x.kind==='duo'&&x.state==='done'&&x.subject===topic)||
  items.slice(0,index).some(x=>x.type==='lessonReport'&&x.logDay===s&&x.topic===topic))
}
function lessonIssue(a,index,items){
 if(!Object.hasOwn(topicInfo,a.topic))return 'Выбери предмет';
 if(!a.linked)return 'Укажи, с каким делом связать урок';
 if(!Number.isInteger(a.amount)||a.amount<0||a.amount>720)return 'Проверь минуты урока';
 if(!a.time||isPastEventInvalid(a))return 'Проверь время урока';
 if(!a.again&&earlierLesson(a.logDay,a.topic,items,index))return 'Такой урок уже есть. Это ещё один?';
 if(a.linked==='extra')return '';
 const t=planItem(a.linked,a.logDay);
 if(!t||t.state!=='todo'||t.kind!=='duo'||t.time!==a.plannedTime||t.subject!==a.plannedSubject)return 'План изменился. Выбери урок заново.';
 if(p.focus?.task===t.id)return 'Сначала заверши таймер этого урока';
 if(items.slice(0,index).some(x=>x.type==='lessonReport'&&x.linked===t.id))return 'Этот урок уже выбран в другой строке';
 return ''
}
function unresolvedEvent(a,i,items){
 return choiceEvents.includes(a.type)||a.type==='unknownPart'||(a.type==='water'||topicInfo[a.type])&&!a.amount||
  a.type==='lessonReport'&&!!lessonIssue(a,i,items)
}
function lessonReviewLine(a,i){
 if(a.type==='unknownPart')return `<article class="card review-event"><div class="row"><span class="flex">
  <b>Не понял этот фрагмент</b><small>«${esc(a.detail)}»</small></span>${icon('dropEvent:'+i,'x','Убрать фрагмент')}</div>
  ${btn('editReview','Исправить текст','text-button')}</article>`;
 const issue=lessonIssue(a,i,review.items);
 const title=topicInfo[a.topic]?.[0]||'Урок';
 const link=a.linked==='extra'?'Отдельный урок':a.plannedSubject&&a.plannedSubject!==a.topic?
  'В '+a.plannedTime+' заменю «'+(topicInfo[a.plannedSubject]?.[0]||'Урок')+'» и отмечу урок.':'Отмечу урок из плана на '+a.plannedTime;
 const minutes=getDay(a.logDay).study?.[a.topic]||0;
 return `<article class="card review-event"><div class="row">${dot('book','mint')}<span class="flex">
  <b>${esc(title)}</b><small>${esc([a.amount?a.amount+' мин':'Без минут',stamp(a.logDay),a.time].join(' · '))}</small></span>
  ${issue?'':icon('adjustEvent:'+i,'edit','Изменить урок')}${icon('dropEvent:'+i,'x','Убрать урок')}</div>
  ${note(esc(issue||link))}${issue?btn('adjustEvent:'+i,'Уточнить урок','outline full'):''}
  ${!issue&&minutes?note('Уже записано · '+fmt(minutes)+' мин по этому предмету.'):''}</article>`
}
function lessonReportPanel(req,index=-1){
 const {s,topic,amount}=req,mixed=index!==-1;
 const items=mixed?review.items:[];
 const dates=mixed?[...new Set([...Object.values(review.days),today()])]:[s];
 const dateField=mixed?`<label>День<select name="lessonDay">${dates.map(d=>choose(d,stamp(d)+(d===today()?' · сегодня':d===shift(today(),-1)?' · вчера':''),s)).join('')}</select></label>`:'';
 sheet(mixed?'Уточнить урок':'Отметить урок',`<div class="task-brief"><div class="flex">${tagText(mixed?'Duolingo':stamp(s)+' · Duolingo')}<h3>Какой предмет прошёл?</h3></div>${reef('study','small-pet')}</div>`+
  form('lessonReport',`<label>Предмет<select name="lessonTopic" required>
   <option value="">Выбери предмет</option>${Object.entries(topicInfo).map(([id,[label]])=>choose(id,label,topic)).join('')}</select></label>`+
   dateField+'<div id="lessonLink"></div><div id="linkInfo" role="status"></div>'+
   `<div class="twin">${fld('minutes','Минуты',amount||'','number','min="1" max="720" placeholder="Без минут"')}${fld('time','Время',req.time,'time','required')}</div>`+
   note('Проверь, сколько минут ещё нужно добавить. Если уже указал время в таймере, оставь минуты пустыми.'),
  mixed?'Готово':'Записать один урок')+(mixed?btn('backReview','Назад к списку','full ghost'):btn('hide','Отмена','full ghost')));
 const f=$('lessonReport');f.request=req;f.profile=p.id;f.lessonIndex=index;
 function links(selected){
  const d=f.elements.lessonDay?.value||s;
  f.left=plannedTasks(d).filter(t=>t.kind==='duo'&&t.state==='todo').map(t=>({...t}));
  const linked=selected==='extra'||f.left.some(t=>t.id===selected)?selected:suggestedLesson(f.left,f.elements.lessonTopic.value,mixed).linked;
  $('lessonLink').innerHTML=f.left.length?`<label>С каким делом связать?<select name="linked" required>
   ${linked?'':'<option value="">Выбери урок</option>'}${f.left.map(t=>choose(t.id,t.time+' · '+taskTitle(t),linked)).join('')}
   ${choose('extra','Отдельный урок',linked)}</select></label>`:'<input type="hidden" name="linked" value="extra">'
 }
 function info(){
  const topic=f.elements.lessonTopic.value,d=f.elements.lessonDay?.value||s;
  const t=f.left.find(t=>t.id===f.elements.linked.value);
  const old=earlierLesson(d,topic,items,index);
  const mins=getDay(d).study?.[topic]||0;
  let hint=t&&topic&&t.subject&&t.subject!==topic?'Заменю «'+taskTitle(t)+'» на «'+topicInfo[topic][0]+'». В плане останется один урок.':
   t?'Закрою дело из плана. Вторую запись не добавлю.':'';
  if(mins)hint+=' В дневнике уже '+fmt(mins)+' мин по этому предмету.';
  $('linkInfo').innerHTML=(hint?note(esc(hint)):'')+(old?checkRow('again','Это ещё один урок',!!req.again&&topic===req.topic&&s===d,'За этот день такой предмет уже отмечен. Проверь, что это другое занятие.'):'')
 }
 f.addEventListener('change',e=>{
  if(e.target.name==='lessonDay')links();
  if(['linked','lessonTopic','lessonDay'].includes(e.target.name))info()
 });
 links(req.linked);info();f.initial=draftSignature(f)
}
function saveLessonReport(f,r){
 if(!f.isConnected||f.profile!==p.id)return;
 const {s,text}=f.request,index=f.lessonIndex;
 const target=f.left.find(t=>t.id===r.linked);
 if(!target&&r.linked!=='extra')return toast('Выбери урок из плана или отдельный урок');
 const item={type:'lessonReport',topic:r.lessonTopic,logDay:r.lessonDay||s,amount:Number(r.minutes),time:r.time,again:!!r.again,...lessonTarget(target)};
 const issue=lessonIssue(item,index,index<0?[]:review.items);
 if(issue)return toast(issue);
 if(index>=0){
  review.items[index]=item;renderReview();return
 }
 if(recordLessonEvents(text,[item]))reactReef()
}
// applyEvents also handles independent chat lines. Stage just the touched
// days so an invalid second event cannot leave an unconfirmed partial entry.
function stageCompanionEvents(items){
 const days=new Map(),habitCount=p.habits.length;
 for(const {logDay:s} of items){
  if(days.has(s))continue;
  const d=p.days[s];
  days.set(s,d);
  if(!d)continue;
  const next={...d,habits:{...d.habits},study:{...d.study}};
  for(const key of ['food','moves','coffee','lessons','uses'])if(d[key])next[key]=d[key].slice();
  p.days[s]=next
 }
 let ok=false;
 try{
  const result=applyEvents(items,date);
  ok=result.changes.length===items.length;
  return ok?result:null
 }finally{
  if(!ok){
   p.habits.length=habitCount;
   for(const [s,d] of days)if(d)p.days[s]=d;else delete p.days[s]
  }
 }
}
function recordLessonEvents(text,items){
 const targets=new Map(),minutes=new Map();
 for(const [i,a] of items.entries()){
  const s=a.logDay;
  if(a.type==='lessonReport'){
   const issue=lessonIssue(a,i,items);
   if(issue)return toast(issue);
   if(a.linked!=='extra')targets.set(a,planItem(a.linked,s))
  }
  if(a.type==='lessonReport'||topicInfo[a.type]||a.type==='dev'){
   const total=(minutes.get(s)??courseMins(getDay(s)))+a.amount;
   if(total>1440)return toast('Проверь минуты за день');
   minutes.set(s,total)
  }
 }
 const other=items.filter(a=>a.type!=='lessonReport');
 const result=stageCompanionEvents(other);
 if(!result)return toast('Не сохранил записи. Проверь количество и повторные отметки.');
 for(const [i,a] of items.entries()){
  if(a.type!=='lessonReport')continue;
  const {topic,amount:mins,logDay:s,time}=a,previous=targets.get(a);
  const d=day(s);
  const t=previous?materializeRepeat(previous):{id:uid(),day:s,kind:'duo',time,detail:'Урок Duolingo',mins,reportOnly:true,remind:false};
  const change={type:'lessonReport',s,id:t.id,topic,mins,prev:d.study[topic],token:uid(),previous:previous&&!previous.projected?{...previous}:null};
  if(!previous)p.tasks.push(t);
  Object.assign(t,{state:'done',lessonReceipt:change.token,subject:topic,title:topicInfo[topic][0],finished:time,logged:mins||null,result:''});
  if(mins){
   addLessonMinutes(d,topic,mins,t.id);
   d.lessons[d.lessons.length-1].time=time
  }
  if(p.returnLesson?.id===t.id)delete p.returnLesson;
  result.changes.splice(i,0,change);
  result.labels.splice(i,0,[t.title,'1 урок',mins?mins+' мин':'Без добавления минут',stamp(s)].join(' · '))
 }
 const previous=p.messages[p.messages.length-1];
 if(previous?.question)delete previous.question;
 p.messages.push({date,mine:true,local:true,text},{id:uid(),date,text:'',local:true,logged:result.labels.join('\n'),changes:result.changes});
 draft='';transcript=false;
 if(!done(items.length>1?'Записи сохранены':'Урок записан'))return false;
 jump();return true
}
function canUndoLessonReports(changes){
 const minutes=new Map(),ids=new Set();
 for(const a of changes){
  if(a.type!=='lessonReport')continue;
  const t=findTask(a.id);
  if(ids.has(a.id)||!t||t.state!=='done'||!a.token||a.token!==t.lessonReceipt||t.day!==a.s||a.topic!==t.subject||a.mins!==(t.logged||0))return false;
  ids.add(a.id);
  if(!a.mins)continue;
  const d=getDay(a.s),key=a.s+'-'+a.topic;
  const entry=d.lessons?.find(x=>x.source===a.id&&x.topic===a.topic&&x.amount===a.mins);
  if(!entry)return false;
  const total=(minutes.get(key)||0)+(entry.manualTotal?0:a.mins);
  if(total>Number(d.study?.[a.topic]||0))return false;
  minutes.set(key,total)
 }
 return true
}
function undoLessonReport(a){
 const t=findTask(a.id);
 if(!t||t.state!=='done'||!a.token||a.token!==t.lessonReceipt||t.day!==a.s||a.topic!==t.subject||a.mins!==(t.logged||0))return false;
 const d=day(a.s);
 if(a.mins){
  const entry=d.lessons?.find(x=>x.source===a.id&&x.topic===a.topic&&x.amount===a.mins);
  if(!entry||!entry.manualTotal&&d.study[a.topic]<a.mins)return false;
  if(!entry.manualTotal){
   const next=Math.round((d.study[a.topic]-a.mins)*10)/10;
   if(a.prev===0&&!next)d.study[a.topic]=0;
   else updateLessonTotal(d,a.topic,next)
  }
  d.lessons=d.lessons.filter(x=>x!==entry)
 }
 if(a.previous)p.tasks[p.tasks.indexOf(t)]=a.previous;
 else p.tasks=p.tasks.filter(x=>x!==t);
 return true
}

// Changing one's mind is not another lesson. Restrict a plain "хочу" to the
// exact time of an already planned lesson. More complex plans use the planner.
function lessonSwitchIntent(text){
 if(p.noLocal||!text||text.length>140)return null;
 const plain=planNumerals(foodName(text).replace(/^риф[\s,!]+/,'')).replace(/[.!,]+$/,'');
 const line=plain.replace(/(?:^| )(сегодня|завтра)(?![а-я])/g,' ').replace(/\s+/g,' ').trim();
 const s=plain.includes('завтра')?shift(today(),1):plain.includes('сегодня')?today():date;
 if(s<today()||plain.includes('завтра')&&plain.includes('сегодня'))return null;
 const change=line.match(/^(?:(?:давай )?лучше|передумал[а]?[, ]+хочу|поменяй (?:урок|предмет) на|(?:замени|поменяй) ([а-я]+) на|вместо ([а-я]+) (?:лучше )?|хочу|давай) ?(английский|математику|математика|музыку|музыка|шахматы)(?: в ([01]?\d|2[0-3]):([0-5]\d))?$/);
 if(!change)return null;
 const original=change[1]||change[2],before=original?lessonTopic(original):'';
 const after=lessonTopic(change[3]),time=change[4]?change[4].padStart(2,'0')+':'+change[5]:'';
 if(!after||original&&!before)return null;
 const candidates=plannedTasks(s).filter(t=>t.kind==='duo'&&t.state==='todo'&&t.id!==p.returnLesson?.id&&
  t.id!==p.focus?.task&&(!time||t.time===time)&&(!original||t.subject===before));
 const simple=/^(?:хочу|давай (?!лучше))/.test(line);
 if(simple&&(!time||!candidates.length))return null;
 return {text,s,after,candidates,time}
}
function switchLessonPanel(req,id=''){
 const {s,candidates,after}=req;
 if(!candidates.length){
  sheet('Нет такого урока',note('На '+stamp(s)+' не нашёл подходящего незавершённого урока. Можно добавить новый.')+
   btn('planInstead','Добавить · '+esc(topicInfo[after][0]),'full action')+btn('hide','Вернуться в чат','ghost full'));
 }else if(candidates.length>1&&!id){
  sheet('Какой урок заменить?',note(stamp(s)+' · Новый предмет — '+esc(topicInfo[after][0]))+
   rows(candidates.map(t=>selectionRow('pickSwitch:'+t.id,taskGlyph(t),taskTitle(t),t.time+' · '+t.mins+' мин')).join(''))+
   btn('hide','Отмена','ghost full'));
 }else{
  const t=id?candidates.find(t=>t.id===id):candidates[0];
  if(!t)return;
  req.chosen={id:t.id,at:t.time,subject:t.subject};
  const same=t.subject===after;
  const title=topicInfo[after][0];
  const next=taskAlert(t)?p.privateDuo?'Риф напомнит без названия предмета.':'Риф напомнит о новом предмете.':'Без нового уведомления.';
  sheet(same?'Такой урок уже есть':'Сменить предмет?',
    `<div class="task-brief"><div class="flex">${tagText(stamp(s)+' · '+t.time)}<h3>${esc(same?title:taskTitle(t)+' → '+title)}</h3>
     ${note('Duolingo · '+t.mins+' мин')}</div>${reef('study','small-pet')}</div>`+
    (same?'':note(next+' Все остальные дела останутся на месте.')+btn('switchLesson','Сменить предмет','action full'))+
    btn('hide','Вернуться в чат','ghost full'))
 }
 $('sheet').contextData={request:req,profile:p.id}
}
function lessonSwitchClick(act,id){
 if(!['planInstead','pickSwitch','switchLesson'].includes(act))return false;
 const ctx=$('sheet').contextData;
 if(ctx?.profile!==p.id)return true;
 const req=ctx.request;
 if(act==='pickSwitch'){switchLessonPanel(req,id);return true}
 if(act==='planInstead'){
  const slot=req.time?{time:req.time,day:req.s}:startFor(req.s,p.routine.time,10);
  taskEditor({...slot,kind:'duo',title:topicInfo[req.after][0],subject:req.after,detail:'Один урок в Duolingo',mins:10,chatText:req.text});return true
 }
 const info=req.chosen;
 let t=planItem(info?.id,req.s);
 if(!t||t.state!=='todo'||t.kind!=='duo'||t.subject!==info.subject||t.day!==req.s||t.time!==info.at||t.day<today()||p.returnLesson?.id===t.id||p.focus?.task===t.id){
  toast('Урок изменился. Проверь план.');return true
 }
 if(t.projected)t=materializeRepeat(t);
 t.subject=req.after;t.title=topicInfo[t.subject][0];
 if(draft.trim()===req.text){draft='';transcript=false}
 if(done('В плане · '+t.title+' в '+t.time))reactReef();
 return true
}
