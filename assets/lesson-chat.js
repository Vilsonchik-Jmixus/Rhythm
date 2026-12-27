'use strict';
// A lesson in the day plan and its minutes are a single activity. Finishing a
// lesson from chat must never launch Duolingo or infer progress from another app.
function lessonReportFromText(text){
 const plain=foodName(text).replace(/[.!]+$/,'')
  .replace(/,\s*(?=(?:за )?(?:\d{1,3}|[а-я]+(?: [а-я]+)?) (?:мин|час))/,' ');
 if(!plain||plain.length>175||/[?;«»"“”,]|(?:^|\s)(?:не|хочу|завтра|позавчера|если|сколько|вроде|без|он|она|друг|мы|планирую|только начал|попробую|можно|кажется|несколько|нескольких|пару|назад|бы)(?:\s|$)|уроков|урока|планирую|хотел| и /.test(plain))return null;
 if(plain.includes('вчера')&&plain.includes('сегодня'))return null;
 const s=plain.includes('вчера')?shift(today(),-1):plain.includes('сегодня')?today():date;
 const report=/^(?:(?:я|сегодня|вчера|уже|наконец) )*(?:прошел|прошла|закончил[а]?|завершил[а]?|выполнил[а]?|сделал[а]?|закрыл[а]?) (?:.+ )?(?:урок|дуолинго|duolingo)(?: |$)/.test(plain);
 const changed=/^(?:сегодня|вчера) (?:была?|были) (?:английский|математика|музыка|шахматы)$/.test(plain);
 const topic=lessonTopic(plain),duo=/duolingo|дуолинг/.test(plain);
 if(!report&&!changed||!topic&&!duo)return null;
 const mentioned=[/англ|english/,/матем|алгеб|геометр/,/шахмат/,/музык|нотн/].filter(pattern=>pattern.test(plain));
 if(mentioned.length>1)return null;
 const left=calendarTasks(s).filter(t=>t.kind==='duo'&&t.state==='todo');
 if(changed&&!left.length)return null;
 if(!duo&&/урок (?:по )?(?:игры|русского|истории|чтения|литературы|программирования|физики|биологии|танцев)/.test(plain))return null;
 const spoken=planNumerals(plain);
 const time=spoken.match(/(?:^| )([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
 return {text,s,topic,left,amount:duration(spoken),time:time?time[1].padStart(2,'0')+':'+time[2]:secondsNow()}
}
function openLessonReport(text){
 const req=lessonReportFromText(text);
 if(!req)return false;
 const {s,topic,left,amount}=req;
 if(s>today()){toast('Это занятие ещё впереди. Проверь выбранный день.');return true}
 const same=left.filter(t=>topic&&t.subject===topic);
 const guess=same.length===1?same[0]:left.length===1?left[0]:null;
 const options=left.map(t=>choose(t.id,t.time+' · '+taskTitle(t),guess?.id)).join('');
 const selection=left.length?`<label>С каким делом связать?<select name="linked" required>
  ${guess?'':'<option value="">Выбери урок</option>'}${options}
  <option value="extra">Отдельный урок</option></select></label>`:'<input type="hidden" name="linked" value="extra">';
 sheet('Отметить урок',`<div class="task-brief"><div class="flex">${tagText(stamp(s)+' · Duolingo')}<h3>Какой предмет прошёл?</h3></div>${reef('study','small-pet')}</div>`+
  form('lessonReport',`<label>Предмет<select name="lessonTopic" required>
   <option value="">Выбери предмет</option>${Object.entries(topicInfo).map(([id,[label]])=>choose(id,label,topic)).join('')}</select></label>`+
   selection+`<div id="linkInfo" role="status"></div>
   <div class="twin">${fld('minutes','Добавить минут',amount||'','number','min="1" max="720" placeholder="Без минут"')}${fld('time','Время',req.time,'time')}</div>`+
   note('Проверь, сколько минут ещё нужно добавить. Если уже указал время в таймере, оставь минуты пустыми.'),
  'Записать один урок')+btn('hide','Отмена','full ghost'));
 const f=$('lessonReport');f.request=req;f.profile=p.id;
 function info(){
  const topic=f.elements.lessonTopic.value;
  const t=left.find(t=>t.id===f.elements.linked.value);
  const old=calendarTasks(s).filter(x=>x.kind==='duo'&&x.state==='done'&&x.subject===topic);
  const mins=getDay(s).study?.[topic]||0;
  let hint=t&&topic&&t.subject&&t.subject!==topic?'Заменю «'+taskTitle(t)+'» на «'+topicInfo[topic][0]+'». В плане останется один урок.':
   t?'Закрою дело из плана. Вторую запись не добавлю.':'';
  if(mins)hint+=' В дневнике уже '+fmt(mins)+' мин по этому предмету.';
  $('linkInfo').innerHTML=(hint?note(esc(hint)):'')+(old.length?checkRow('again','Это ещё один урок',false,'За этот день такой предмет уже отмечен. Проверь, что это другое занятие.'):'')
 }
 f.addEventListener('change',e=>{if(['linked','lessonTopic'].includes(e.target.name))info()});info();f.initial=draftSignature(f);return true
}
function saveLessonReport(f,r){
 const {s,text}=f.request;
 if(!f.isConnected||f.saved||f.profile!==p.id)return;
 const topic=r.lessonTopic,mins=Number(r.minutes)||0;
 if(!Object.hasOwn(topicInfo,topic))return toast('Выбери предмет');
 if(s>today()||s===today()&&r.time>secondsNow())return toast('Проверь время урока');
 const old=calendarTasks(s).some(x=>x.kind==='duo'&&x.state==='done'&&x.subject===topic);
 if(old&&!r.again)return toast('Проверь, это ещё один урок или уже записанный');
 const previous=r.linked==='extra'?null:findTask(r.linked);
 if(r.linked!=='extra'&&(!previous||previous.state!=='todo'||previous.day!==s||previous.kind!=='duo'))return toast('План изменился. Открой запись снова.');
 const d=day(s);
 if(!Number.isInteger(mins)||mins<0||mins>720||mins+courseMins(d)>1440)return toast('Проверь минуты за день');
 const t=previous||{id:uid(),day:s,kind:'duo',time:r.time,detail:'Урок Duolingo',mins,reportOnly:true,remind:false};
 const change={type:'lessonReport',s,id:t.id,topic,mins,prev:d.study[topic],token:uid(),previous:previous?{...previous}:null};
 if(!previous)p.tasks.push(t);
 Object.assign(t,{state:'done',lessonReceipt:change.token,subject:topic,title:topicInfo[topic][0],finished:r.time,logged:mins||null,result:''});
 if(mins){
  addLessonMinutes(d,topic,mins,t.id);
  d.lessons[d.lessons.length-1].time=r.time
 }
 if(p.returnLesson?.id===t.id)delete p.returnLesson;
 f.saved=true;
 p.messages.push({date,mine:true,local:true,text},{id:uid(),date,text:'',local:true,logged:[t.title,'1 урок',mins?mins+' мин':'Без добавления минут',stamp(s)].join(' · '),changes:[change]});
 draft='';transcript=false;done('Урок записан');jump();reactReef()
}
function undoLessonReport(a){
 const t=findTask(a.id);
 if(!t||t.state!=='done'||!a.token||a.token!==t.lessonReceipt||t.day!==a.s||a.topic!==t.subject||a.mins!==(t.logged||0))return false;
 const d=day(a.s);
 if(a.mins){
  const entry=d.lessons?.find(x=>x.source===a.id&&x.topic===a.topic&&x.amount===a.mins);
  if(!entry||!entry.manualTotal&&d.study[a.topic]<a.mins)return false;
  if(!entry.manualTotal){
   d.study[a.topic]-=a.mins;
   if(!d.study[a.topic]&&a.prev==null)delete d.study[a.topic]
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
 const candidates=calendarTasks(s).filter(t=>t.kind==='duo'&&t.state==='todo'&&t.id!==p.returnLesson?.id&&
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
 const info=req.chosen,t=findTask(info?.id);
 if(!t||t.state!=='todo'||t.kind!=='duo'||t.subject!==info.subject||t.day!==req.s||t.time!==info.at||t.day<today()||p.returnLesson?.id===t.id||p.focus?.task===t.id){
  toast('Урок изменился. Проверь план.');return true
 }
 t.subject=req.after;t.title=topicInfo[t.subject][0];
 if(draft.trim()===req.text){draft='';transcript=false}
 if(done('В плане · '+t.title+' в '+t.time))reactReef();
 return true
}
