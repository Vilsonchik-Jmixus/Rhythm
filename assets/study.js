'use strict';
// An explicitly planned lesson remains available even if its daily target is archived.
function studyTopicsForDay(){
 const topics=studyTitles();
 for(const t of plannedTasks(date)){
  if(t.kind==='duo'&&t.state==='todo'&&Object.hasOwn(topicInfo,t.subject))
   topics[t.subject]??=topicInfo[t.subject][0]
 }
 return topics
}
function study(){
 const times=day().study;
 const names=studyTopicsForDay(),allTopics=Object.entries(names);
 const optional=allTopics.filter(([id])=>!p.studies.some(h=>h.id===id));
 const weekData=Array.from({length:7},(_,i)=>{
   const s=shift(date,i-6);
   return learningLog(s)
 });
 const here=weekData[6],peak=Math.max(1,...weekData.map(v=>v.mins));
 const completed=p.studies.filter(h=>times[h.id]>=h.goal).length;
 const graph=weekData.map(log=>{
   const {s,mins:minutes}=log;
   const label=week[(new Date(s+'T12:00').getDay()+6)%7];
   return `<div aria-label="${stamp(s)}, ${learningLabel(log)||'нет отметок'}" role="img"><i>${log.done.length&&!minutes?'<b class="unmeasured-dot"></b>':''}<span style="height:${minutes?Math.max(7,minutes*100/peak):0}%"></span></i>${label}</div>`
 }).join('');
 const topics=p.studies.map(h=>{
   const mins=times[h.id]||0;
   return `<div class="item">
     <div class="row">${badge(h.id==='dev'?'code':'book')}<b class="flex">${esc(names[h.id])}</b>
     ${icon('edit:'+h.id,'arrow','Изменить цель · '+esc(h.name))}</div>
     ${track(mins,h.goal)}
     <div class="split wrap"><small>${mins>=h.goal?'✓ ':''}${fmt(mins)} из ${fmt(h.goal)} мин</small>
     ${btn('minutes:'+h.id,mins?'Изменить время':'Внести время','study-time')}</div>
   </div>`
 }).join('');
 const lessons=plannedTasks(date).filter(t=>t.kind==='duo'&&t.state!=='skip');
 const picked=lessons.find(t=>t.state==='todo'&&t.subject)||lessons.find(t=>t.subject);
 const progress=lessons.length?'Уроков пройдено · '+lessons.filter(t=>t.state==='done').length+' из '+lessons.length:p.studies.length?'Целей выполнено · '+completed+' из '+p.studies.length:'Время занятий';
 const next=picked?.subject||p.studies.find(h=>(times[h.id]||0)<h.goal)?.id||allTopics.find(([id])=>times[id]>0)?.[0];
 const timer=p.focus?
   `<h3>${esc(focusTitle())}</h3>
   <div id="clock" class="big"></div>${btn('focusPanel','Управление таймером','full')}${btn('finish','Завершить и записать','full action')}${btn('cancelFocus','Отменить таймер','ghost full')}`:
   isToday()&&allTopics.length?form('focus',`<div class="study-fields">
     <label>Предмет<select name="topic">${allTopics.map(([id,title])=>choose(id,title,next)).join('')}</select></label>
     ${fld('duration','Минут',25,'number','required min=1 max=240')}</div>`,'Запустить таймер'):'';
 return `<section class="study-page">
   ${rows(selectionRow('duo','headphones','Duolingo','Английский, математика, шахматы, музыка','purple'))}
   ${plannedTasks(date).filter(t=>t.kind==='duo').map(t=>taskCard(t)).join('')}
   <div class="hero">
     <div class="split wrap"><div><small>${isToday()?'Сегодня':stamp(date)}</small>
     <div>${here.mins||!here.done.length?`<span class="big">${here.mins||here.recorded?fmt(here.mins):'—'}</span> мин`:`<span class="big">${here.done.length}</span> ${plural(here.done.length,['урок','урока','уроков'])}`}</div>
      <small>${learningCaption(here)||progress}</small></div>
     <div class="study-bars" aria-label="Последние семь дней">${graph}</div></div>
     ${timer?'<div class="study-timer">'+timer+'</div>':''}
   </div>
   ${rows(selectionRow('learn','book','Практика дня','Английский и код с подсказками')+
    selectionRow('projectList','code','Мои проекты','Шаги, таймер и идеи для практики','purple'))}
   <div class="split study-heading"><h2>Предметы</h2>${btn('newStudy','+ Добавить','ghost')}</div>
   ${studyReviewRows()}
   ${topics?card(topics):note('Можно просто отмечать время или добавить свою цель.')}
   ${goalArchiveButton('studies')}
   ${optional.length?(topics?miniTitle('Без цели по времени'):'')+rows(optional.map(([id,title])=>selectionRow('minutes:'+id,topicInfo[id]?.[1]||'book',title,times[id]!=null?fmt(+times[id])+' мин · Изменить':'Записать время','purple')).join('')):''}
   ${btn('studyCoach','Попросить Рифа о практике','full outline')}
   <h2>Напоминания</h2>${studySchedules()}
 </section>`
}

document.addEventListener('click',e=>{
 if(!p)return;
 const [act,id]=e.target.closest('[data-act]')?.dataset.act.split(':')||[];
 if(act==='reviewStudy')return reviewStudy(id);
 if(act==='keepStudy'||act==='moveStudy')return resolveStudyReview(id,act==='moveStudy');
 if(act!=='newStudy')return;
 editId=undefined;
 sheet('Новый предмет',form('goal','<input type="hidden" name="kind" value="study">'+
   fld('title','Название','','text','required maxlength=50')+num('goal','Минут в день',20,1440,1)))
});

function editStudyTime(id){
 const title=studyTopicsForDay()[id];
 if(!title)return;
 editId=id;
 const linked=plannedTasks(date).filter(t=>t.state==='done'&&t.subject===id&&t.logged);
 const reserved=sum(linked,'logged');
 sheet(esc(title),
  note('Итог за '+dateInSentence(date)+'. Включи сюда уже записанные минуты уроков и таймера.')+
  form('study',num('minutes','Всего минут за день',day().study[id]||0,1440,reserved))+
  (!p.studies.some(t=>t.id===id)&&standardSubject(id)?btn('studyGoal:'+id,'Задать цель на день','outline full'):'')+
  (linked.length?note('Из них '+fmt(reserved)+' мин в отмеченных уроках. Чтобы изменить длительность, открой урок ниже.')+
  rows(linked.map(t=>selectionRow('task:'+t.id,taskGlyph(t),'Урок в '+t.time,fmt(t.logged)+' мин')).join('')):''))
}
function totalStudyTime(d,id,minutes){
 const prev=Number(d.study[id]||0);
 if(!Number.isFinite(minutes)||minutes<0||courseMins(d)-prev+minutes>1440){
  toast('Проверь минуты за день');return false
 }
 if(minutes!==prev){
  const goal=p.studies.find(h=>h.id===id);
  if(goal?.studyReview)clearStudyReview(goal,date,d);
  // An explicit total supersedes old unlinked log entries. Never undo a later manual correction.
  d.lessons=(d.lessons||[]).filter(l=>l.topic!==id||!['chat','timer','saved'].includes(l.source));
  for(const entry of d.lessons)if(entry.topic===id){entry.manualTotal=true;delete entry.fromZero}
 }
 d.study[id]=minutes;
 return true
}
function practicePrompt(){
 const subject=plannedTasks(date).find(t=>t.kind==='duo'&&t.state==='todo'&&t.subject)?.subject;
 const topics=studyTopicsForDay();
 if(!Object.keys(topics).length)return sheet('Практика с Рифом',note('Добавь предмет или верни его из архива.')+
  btn('newStudy','Добавить предмет','action full')+goalArchiveButton('studies'));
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
function allStudyGoals(u=p){return [...(u.studies||[]),...archivedGoals('studies',u)]}
// Only these two built-in IDs could be renamed in 2.3. A custom goal must
// never take ownership of future Duolingo reports or programming entries.
function renamedStudy(h){
 return ['eng','dev'].includes(h?.id)&&!!subjectWords(h.name)&&defaultSubjectId(h.name)!==h.id
}
function separateStudy(u,h){
 const key=h.id,review={},base=uid();
 const used=new Set([...allStudyGoals(u),...u.habits,...archivedGoals('habits',u)].map(t=>t.id));
 for(const d of Object.values(u.days||{}))for(const id of Object.keys(d.study||{}))used.add(id);
 let id=base;
 for(let i=1;used.has(id);i++)id=base+i;
 h.id=id;
 // A different built-in name, e.g. eng renamed to «Шахматы», is still a
 // separate goal. Don't coalesce it with another counter on the next boot.
 if(defaultSubjectId(h.name))h.separateSubject=true;
 if(u.focus?.id===key&&!u.focus.task)u.focus.id=id;
 const linked=new Map();
 for(const t of u.tasks||[]){
  if(t.state!=='done'||t.subject!==key||!(t.logged>0))continue;
  if(!linked.has(t.day))linked.set(t.day,[]);
  linked.get(t.day).push(t)
 }
 for(const [s,d] of Object.entries(u.days||{})){
  if(!Object.hasOwn(d.study||{},key))continue;
  const total=Number(d.study[key]);
  if(!Number.isFinite(total)||total<0)continue;
  const entries=(d.lessons||[]).filter(l=>l.topic===key),tasks=linked.get(s)||[];
  // A plan item and its matching receipt describe one lesson. Time entered
  // directly or with a free timer was shown under the user's custom title.
  const bound=entries.filter(l=>l.source!=='timer');
  const reserve=sum(bound,'amount')+sum(tasks.filter(t=>!bound.some(l=>l.source===t.id)),'logged');
  if(!Number.isFinite(reserve)||reserve<0||(reserve>0&&reserve>=total))continue;
  const rest=total-reserve;
  d.study[id]=rest;
  if(reserve)d.study[key]=reserve;else delete d.study[key];
  const mixed=reserve>0||entries.length>0||(u.firstDay?s>=u.firstDay:u.ready3);
  if(mixed&&rest>0)review[s]=rest;
  for(const l of entries)if(l.source==='timer'){
   l.topic=id;
   if(review[s])l.reviewTimer=true
  }
 }
 for(const m of u.messages||[]){
  if(!Array.isArray(m.changes))continue;
  for(const a of m.changes){
   if(a?.type!==key||a.after==null||a.linked||a.studyId)continue;
   if(!u.days[a.s]?.lessons?.some(l=>l.id===a.id))a.studyId=id
  }
 }
 if(Object.keys(review).length)h.studyReview={key,days:review}
}
function identifyStudyGoals(u){
 u.studies??=[];
 normalizeGoalArchive(u);
 for(const h of allStudyGoals(u))if(renamedStudy(h))separateStudy(u,h);
 const entries=Object.values(u.days||{});
 for(const h of u.studies||[]){
  const prev=h.id,key=defaultSubjectId(h.name);
  if(!key||!prev||h.separateSubject||prev===key||standardSubject(prev)||archivedGoals('studies',u).some(t=>t.id===key)||
     u.studies.some(t=>t!==h&&(t.id===key||defaultSubjectId(t.name)===key)))continue;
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
// A profile already used in 3.x can contain manual totals for both subjects.
// Only the old, unlinked part is eligible. Later timers stay where recorded.
function studyReviewDays(h){
 const review=h?.studyReview;
 if(!['eng','dev'].includes(review?.key)||standardSubject(h.id))return [];
 const days=[];
 for(const [s,n] of Object.entries(review.days||{})){
  if(!validDate(s)||!Number.isFinite(n)||n<=0)continue;
  const d=getDay(s),later=(d.lessons||[]).filter(l=>l.topic===h.id&&!l.reviewTimer);
  const minutes=Number(d.study?.[h.id])-sum(later,'amount');
  if(minutes>0&&minutes<=n)days.push({s,minutes})
 }
 return days.sort((a,b)=>b.s.localeCompare(a.s))
}
function studyReviewRows(list=p.studies){
 let rowsHtml='';
 for(const h of list){
  const days=studyReviewDays(h);
  if(!days.length)continue;
  rowsHtml+=selectionRow('reviewStudy:'+h.id,'clock','Уточнить старые минуты',h.name+' · '+fmt(sum(days,'minutes'))+' мин','purple')
 }
 return rowsHtml?rows(rowsHtml):''
}
function reviewStudy(id){
 const h=allStudyGoals().find(t=>t.id===id);
 const days=studyReviewDays(h);
 if(!days.length)return;
 const a=esc(h.name),b=esc(standardSubject(h.studyReview.key));
 const label=d=>stamp(d.s)+' '+d.s.slice(0,4)+' · '+fmt(d.minutes)+' мин';
 sheet('Старые занятия',
  note('Раньше я считал «'+a+'» и «'+b+'» вместе. К какому предмету отнести это время?')+
  (days.length===1?tagText(label(days[0])):'<label>За какой день?<select id="reviewDay">'+
    choose('all','Все дни · '+fmt(sum(days,'minutes'))+' мин','all')+
    days.map(d=>choose(d.s,label(d))).join('')+'</select></label>')+
  note('Уроки из плана и новые записи останутся на месте. Общее время сохранится.')+
  btn('keepStudy:'+id,'Оставить · '+a,'full action')+
  btn('moveStudy:'+id,'Перенести · '+b,'full outline')+btn('hide','Решу позже','full ghost'))
}
function clearStudyReview(h,s,d,move=false){
 const review=h.studyReview;
 if(!review?.days||!Object.hasOwn(review.days,s))return;
 for(const l of d.lessons||[])if(l.topic===h.id&&l.reviewTimer&&l.source==='timer'){
  if(move)l.topic=review.key;
  delete l.reviewTimer
 }
 delete review.days[s];
 if(!Object.keys(review.days).length)delete h.studyReview
}
function resolveStudyReview(id,move){
 const h=allStudyGoals().find(t=>t.id===id);
 const choice=$('reviewDay')?.value||'all';
 const days=studyReviewDays(h).filter(d=>choice==='all'||d.s===choice);
 if(!days.length)return;
 const key=h.studyReview.key;
 if(move&&days.length>1&&!confirm('Перенести '+fmt(sum(days,'minutes'))+' мин за все дни в «'+standardSubject(key)+'»?'))return;
 for(const {s,minutes} of days){
  const d=getDay(s);
  if(move){
   d.study[key]=Number(d.study[key]||0)+minutes;
   d.study[id]-=minutes;
   if(!d.study[id])delete d.study[id]
  }
  clearStudyReview(h,s,d,move)
 }
 if(move){
  const moved=new Set(days.map(d=>d.s));
  for(const m of p.messages){
   if(!Array.isArray(m.changes))continue;
   for(const a of m.changes)if(a?.studyId===id&&moved.has(a.s))a.studyId=key
  }
 }
 done(move?'Минуты перенесены':'Минуты оставлены на месте')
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
  if(subjectWords(h.name)!==subjectWords(name)&&archivedGoalMatch('studies',name,key)){toast('Такой предмет есть в архиве');return false}
  h.name=name;h.goal=goal;return true
 }
 const existing=p.studies.find(t=>key?t.id===key:subjectWords(t.name)===subjectWords(name));
 if(existing){
  if(existing.goal!==goal&&!confirm('У «'+existing.name+'» уже есть цель. Изменить её с '+fmt(existing.goal)+' до '+fmt(goal)+' мин?'))return false;
  existing.goal=goal
 }else{
  const old=archivedGoalMatch('studies',name,key);
  if(old){
   if(!confirmArchivedGoal(old,goal)||!restoreGoal('studies',old))return false;
   old.goal=goal
  }else p.studies.push({id:key||uid(),name:standardSubject(key)||name,goal})
 }
 return true
}
