'use strict';
function study(){
 const times=day().study;
 const allTopics=Object.entries(studyTitles());
 const optional=allTopics.filter(([id])=>!p.studies.some(h=>h.id===id));
 const weekData=Array.from({length:7},(_,i)=>{
   const s=shift(date,i-6);
   return {s,minutes:Object.values(getDay(s).study||{}).reduce((a,v)=>a+Number(v),0)}
 });
 const peak=Math.max(1,...weekData.map(v=>v.minutes));
 const completed=p.studies.filter(h=>times[h.id]>=h.goal).length;
 const graph=weekData.map(({s,minutes})=>{
   const label=week[(new Date(s+'T12:00').getDay()+6)%7];
   return `<div aria-label="${stamp(s)}, ${fmt(minutes)} мин" role="img"><i><span style="height:${minutes?Math.max(7,minutes*100/peak):0}%"></span></i>${label}</div>`
 }).join('');
 const topics=p.studies.map(h=>{
   const mins=times[h.id]||0;
   return `<div class="item">
     <div class="row">${badge(h.id==='dev'?'code':'book')}<b class="flex">${esc(studyTitles()[h.id])}</b>
     ${icon('edit:'+h.id,'arrow','Изменить цель · '+esc(h.name))}</div>
     ${track(mins,h.goal)}
     <div class="split wrap"><small>${mins>=h.goal?'✓ ':''}${fmt(mins)} из ${fmt(h.goal)} мин</small>
     ${btn('minutes:'+h.id,mins?'Изменить время':'Внести время','study-time')}</div>
   </div>`
 }).join('');
 const lessons=calendarTasks(date).filter(t=>t.kind==='duo'&&t.state!=='skip');
 const picked=lessons.find(t=>t.state==='todo'&&t.subject)||lessons.find(t=>t.subject);
 const progress=lessons.length?'Уроков пройдено · '+lessons.filter(t=>t.state==='done').length+' из '+lessons.length:p.studies.length?'Целей выполнено · '+completed+' из '+p.studies.length:'Время занятий';
 const next=picked?.subject||p.studies.find(h=>(times[h.id]||0)<h.goal)?.id||Object.keys(times)[0];
 const timer=p.focus?
   `<h3>${esc(focusTitle())}</h3>
   <div id="clock" class="big"></div>${btn('focusPanel','Управление таймером','full')}${btn('finish','Завершить и записать','full action')}${btn('cancelFocus','Отменить таймер','ghost full')}`:
   isToday()&&allTopics.length?form('focus',`<div class="study-fields">
     <label>Предмет<select name="topic">${allTopics.map(([id,title])=>choose(id,title,next)).join('')}</select></label>
     ${fld('duration','Минут',25,'number','required min=1 max=240')}</div>`,'Запустить таймер'):'';
 return `<section class="study-page">
   ${rows(selectionRow('duo','headphones','Duolingo','Английский, математика, шахматы, музыка','purple'))}
   ${calendarTasks(date).filter(t=>t.kind==='duo').map(t=>taskCard(t)).join('')}
   <div class="hero">
     <div class="split wrap"><div><small>${isToday()?'Сегодня':stamp(date)}</small>
     <div><span class="big">${fmt(weekData[6].minutes)}</span> мин</div>
     <small>${progress}</small></div>
     <div class="study-bars" aria-label="Последние семь дней">${graph}</div></div>
     ${timer?'<div class="study-timer">'+timer+'</div>':''}
   </div>
   ${rows(selectionRow('learn','book','Практика дня','Слова, мини-тест и задача по коду')+
    selectionRow('projectList','code','Мои проекты','Шаги, таймер и идеи для практики','purple'))}
   <div class="split study-heading"><h2>Предметы</h2>${btn('newStudy','+ Добавить','ghost')}</div>
   ${topics?card(topics):note('Можно просто отмечать время или добавить свою цель.')}
   ${optional.length?(topics?miniTitle('Без цели по времени'):'')+rows(optional.map(([id,title])=>selectionRow('minutes:'+id,topicInfo[id]?.[1]||'book',title,times[id]!=null?fmt(+times[id])+' мин · Изменить':'Записать время','purple')).join('')):''}
   ${btn('studyCoach','Попросить Рифа о практике','full outline')}
   <h2>Напоминания</h2>${note('Риф может напоминать о выборе предмета в дни, когда урок ещё не запланирован. После выбора он напомнит о самом уроке в назначенное время.')}${card(p.reminders.map((r,i)=>[19,2,3].includes(r.type)?row('bell',remNames[r.type],r.on?r.time+' · '+[...r.days].map(n=>week[n-1]).join(' '):'Выключено',icon('alarm:'+i,'arrow','Настроить · '+remNames[r.type])):'').join(''))}
 </section>`
}

document.addEventListener('click',e=>{
 if(!p||!e.target.closest('[data-act="newStudy"]'))return;
 editId=undefined;
 sheet('Новый предмет',form('goal','<input type="hidden" name="kind" value="study">'+
   fld('title','Название','','text','required maxlength=50')+num('goal','Минут в день',20,1440,1)))
});

function editStudyTime(id){
 const title=studyTitles()[id];
 if(!title)return;
 editId=id;
 const linked=calendarTasks(date).filter(t=>t.state==='done'&&t.subject===id&&t.logged);
 const reserved=sum(linked,'logged');
 sheet(esc(title),
  note('Итог за '+stamp(date)+'. Включи сюда уже записанные минуты уроков и таймера.')+
  form('study',num('minutes','Всего минут за день',day().study[id]||0,1440,reserved))+
  (!p.studies.some(t=>t.id===id)&&standardSubject(id)?btn('studyGoal:'+id,'Задать цель на день','outline full'):'')+
  (linked.length?note('Из них '+fmt(reserved)+' мин в отмеченных уроках. Чтобы изменить запись урока, верни его в план.')+
  rows(linked.map(t=>selectionRow('task:'+t.id,taskGlyph(t),'Урок в '+t.time,fmt(t.logged)+' мин')).join('')):''))
}
function totalStudyTime(d,id,minutes){
 const prev=Number(d.study[id]||0);
 if(!Number.isFinite(minutes)||minutes<0||courseMins(d)-prev+minutes>1440){
  toast('Проверь минуты за день');return false
 }
 if(minutes!==prev){
  // An explicit total supersedes old unlinked log entries. Never undo a later manual correction.
  d.lessons=(d.lessons||[]).filter(l=>l.topic!==id||!['chat','timer','saved'].includes(l.source));
  for(const entry of d.lessons)if(entry.topic===id)entry.manualTotal=true;
 }
 d.study[id]=minutes;
 return true
}
function practicePrompt(){
 const subject=calendarTasks(date).find(t=>t.kind==='duo'&&t.state==='todo')?.subject;
 const topics=studyTitles();
 const selected=subject||Object.keys(topics).find(id=>day().study[id]>0)||'eng';
 sheet('Практика с Рифом',form('practicePrompt',
  '<label>Предмет<select name="topic">'+Object.entries(topics).map(([id,title])=>choose(id,title,selected)).join('')+'</select></label>'+
  fld('duration','Сколько есть минут?',5,'number','min="1" max="120" required')+
  fld('topicNote','Что хочется разобрать?','','text','maxlength="150" placeholder="Например, двойной удар"')+
  note('Откроется черновик. Ты решишь, отправлять ли его модели.'),'Составить вопрос')+
  btn('learn','Практика на телефоне','full outline'))
}

// The four Duolingo subjects and programming already have stable IDs used by the
// timer and by chat. A new daily goal for any of them must track the same minutes.
const subjectWords=s=>String(s||'').trim().toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/\s+/g,' ');
function defaultSubjectId(s){
 const label=subjectWords(s);
 const aliases={eng:['английский','английский язык','english'],math:['математика','math','mathematics'],
  chess:['шахматы','chess'],music:['музыка','music'],dev:['программирование','programming']};
 return Object.keys(aliases).find(key=>aliases[key].includes(label))||''
}
function standardSubject(key){return key==='dev'?'Программирование':topicInfo[key]?.[0]||''}
function identifyStudyGoals(u){
 const entries=Object.values(u.days||{});
 for(const h of u.studies||[]){
  const prev=h.id,key=defaultSubjectId(h.name);
  if(!key||!prev||prev===key||standardSubject(prev)||u.studies.some(t=>t!==h&&(t.id===key||defaultSubjectId(t.name)===key)))continue;
  // Never sum or discard two existing totals for the same date.
  if(entries.some(d=>d.study?.[prev]!=null&&d.study?.[key]!=null))continue;
  h.id=key;
  for(const d of entries){
   if(d.study&&Object.hasOwn(d.study,prev)){d.study[key]=d.study[prev];delete d.study[prev]}
   for(const l of d.lessons||[])if(l.topic===prev)l.topic=key
  }
  if(u.focus?.id===prev)u.focus.id=key
 }
}
function createStudyGoal(key){
 if(!standardSubject(key)||!safeToClose())return;
 editId=undefined;
 sheet('Цель на день',form('goal','<input type="hidden" name="kind" value="study">'+
  fld('title','Предмет',standardSubject(key),'text','required readonly')+num('goal','Минут в день',key==='dev'?25:10,1440,1)))
}
function saveStudyGoal(h,r){
 const name=r.title.trim(),key=defaultSubjectId(name),goal=Number(r.goal);
 if(!name||!Number.isInteger(goal)||goal<1||goal>1440){toast('Укажи название и минуты от 1 до 1440');return false}
 if(h){
  if(key&&h.id!==key&&subjectWords(h.name)!==subjectWords(name)){
   toast('Это встроенный предмет. Задай ему цель в разделе «Учёба».');return false
  }
  if(p.studies.some(t=>t.id!==h.id&&subjectWords(t.name)===subjectWords(name))){toast('Такая цель уже есть');return false}
  h.name=name;h.goal=goal;return true
 }
 const existing=p.studies.find(t=>key?t.id===key:subjectWords(t.name)===subjectWords(name));
 if(existing){
  if(existing.goal!==goal&&!confirm('У «'+existing.name+'» уже есть цель. Изменить её с '+fmt(existing.goal)+' до '+fmt(goal)+' мин?'))return false;
  existing.goal=goal
 }else p.studies.push({id:key||uid(),name:standardSubject(key)||name,goal});
 return true
}
