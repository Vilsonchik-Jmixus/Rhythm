'use strict';

// Minutes come only from the diary. A confirmed task supplies the lesson
// count, never its planned length. Unlinked timer/manual totals stay totals.
function studyStartedAtZero(d,topic){
 return d.study?.[topic]===0||!!d.lessons?.some(a=>a.topic===topic&&a.fromZero)
}
function updateLessonTotal(d,topic,next){
 if(next||studyStartedAtZero(d,topic))d.study[topic]=next;
 else delete d.study[topic]
}
function lessonLabel(n){
 return n+' '+plural(n,['урок','урока','уроков'])
}
function learningLog(s,d=getDay(s)){
 const done=p.tasks.filter(t=>t.day===s&&t.kind==='duo'&&t.state==='done');
 const mins=courseMins(d);
 const recorded=Object.values(d.study||{}).some(v=>v!=null&&v!==''&&Number.isFinite(+v));
 return {s,mins,recorded,done,without:done.filter(t=>!t.logged).length}
}
function learningLabel(log,short=false){
 const count=log.done.length;
 const minutes=log.mins>0||log.recorded&&!count?fmt(log.mins)+' мин':'';
 if(short&&minutes&&!log.without)return minutes;
 return [count?lessonLabel(count):'',minutes].filter(Boolean).join(' · ')
}
function learningCaption(log){
 if(!log.without)return '';
 if(log.done.length===log.without&&!log.mins)return 'Без записи минут';
 return 'Уроков без длительности · '+log.without
}
function recordedDuration(t){
 if(t.state==='done')return t.logged>0?fmt(t.logged)+' мин':t.kind==='duo'?'Без минут':'Без замера';
 return t.reportOnly&&!t.mins?'Урок без минут':t.mins+' мин'
}

// Changing the duration is a correction to one lesson, not another lesson.
// A manual total may already include it. Show the resulting total before saving.
function lessonBalance(t){
 if(!t||t.state!=='done'||t.kind!=='duo'||!Object.hasOwn(topicInfo,t.subject)||t.day>today())return null;
 const d=getDay(t.day),key=t.subject,old=Number(t.logged||0),total=Number(d.study?.[key]||0);
 const entries=(d.lessons||[]).filter(l=>l.topic===key),links=entries.filter(l=>l.source===t.id);
 if(links.length>1||old!==Number(links[0]?.amount||0)||total<old)return null;
 const other=sum(calendarTasks(t.day).filter(x=>x.id!==t.id&&x.state==='done'&&x.kind==='duo'&&x.subject===key),'logged');
 const timed=sum(entries.filter(l=>!l.manualTotal&&['chat','timer','saved'].includes(l.source)),'amount');
 const available=Math.round((total-other-timed)*10)/10;
 if(available<old)return null;
 return {d,old,total,entry:links[0],available}
}
function lessonMinutePanel(id){
 const t=findTask(id),facts=lessonBalance(t);
 if(!facts)return toast('Проверь итог в разделе «Учёба». Минуты не изменены.');
 const {total,old,available,entry}=facts;
 sheet('Минуты урока',tagText(esc(taskTitle(t))+' · '+stamp(t.day))+
  note('Сейчас за день по этому предмету · '+fmt(total)+' мин.'+(old?' Из них в этом уроке · '+fmt(old)+' мин.':''))+
  form('lessonTimeEdit',fld('mins','Длительность, мин',old||'','number','required min="0" max="720" step="1" inputmode="numeric"')+
   note('Укажи 0, чтобы оставить только отметку о прохождении.')+
   (available>old||entry?.manualTotal?checkRow('included','Минуты уже есть в итоге',!!entry?.manualTotal,'Сохранить общий итог. Можно отнести к уроку до '+fmt(available)+' мин.'):'')+
   '<p role="status" id="lessonTotal" class="muted"></p>','Сохранить длительность')+
  btn('task:'+t.id,'Отмена','full ghost'));
 const f=$('lessonTimeEdit');
 f.record={id,day:t.day,old,total,available,subject:t.subject,user:p.id};
 function preview(){
  const n=+f.elements.mins.value,keep=f.elements.included?.checked;
  $('lessonTotal').textContent=f.elements.mins.value===''?'':keep&&n>available?'В итоге недостаточно свободных минут.':
   !f.elements.mins.validity.valid?'Проверь количество минут.':'После изменения · '+fmt(keep?total:total-old+n)+' мин за день по предмету.'
 }
 f.addEventListener('input',preview);preview()
}
function submitLessonMinutes(f,r){
 const snapshot=f.record,t=findTask(snapshot?.id),facts=lessonBalance(t);
 if(!snapshot||!facts||snapshot.user!==p.id||snapshot.day!==t.day||snapshot.subject!==t.subject||
    ['old','total','available'].some(k=>facts[k]!==snapshot[k]))return toast('Запись изменилась. Открой урок заново.');
 const {d,old,entry,available,total}=facts,n=Number(r.mins),key=t.subject;
 if(r.mins===''||!Number.isInteger(n)||n<0||n>720)return toast('Укажи от 0 до 720 минут.');
 if(n===old)return showTask(t);
 if(r.included&&n>available)return toast('Не хватает минут в общем итоге.');
 const next=r.included?total:Math.round((total-old+n)*10)/10;
 if(courseMins(d)-total+next>1440)return toast('Проверь минуты за день.');
 if(n){
  const item=entry||{id:uid(),topic:key,source:t.id,time:t.finished||t.time,at:Date.now()};
  if(!entry&&studyStartedAtZero(d,key))item.fromZero=true;
  item.amount=n;
  if(r.included)item.manualTotal=true;else delete item.manualTotal;
  if(!entry)(d.lessons??=[]).push(item)
 }
 d.study??={};
 updateLessonTotal(d,key,next);
 if(!n&&entry)d.lessons=d.lessons.filter(x=>x!==entry);
 t.logged=n||null;
 supersedeLesson(t);
 done(n?'Длительность сохранена':'Урок сохранён без минут')
}
// Only detach the matching chat receipt. The same task can be completed again.
function supersedeLesson(t){
 if(t.lessonReceipt){
  for(const m of p.messages)for(const a of m.changes||[]){
   if(a.type==='lessonReport'&&a.id===t.id&&a.token===t.lessonReceipt)a.replaced=true
  }
  delete t.lessonReceipt
 }
}
