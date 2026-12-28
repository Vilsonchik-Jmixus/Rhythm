'use strict';

// Missing observations are distinct from a recorded zero.
function period(start,days=7){
 return Array.from({length:days},(_,n)=>shift(start,n))
}
function average(values){
 const observed=values.filter(x=>x!=null&&Number.isFinite(+x));
 return observed.length?observed.reduce((n,x)=>n+Number(x),0)/observed.length:null
}
// Opt in to archived names only in history. New timers, questions and model context use active topics.
function studyTitles(history=false){
 const list=history?p.studies.concat(archivedGoals('studies')):p.studies;
 const subjects=Object.fromEntries(list.map(t=>[t.id,!standardSubject(t.id)&&defaultSubjectId(t.name)?t.name+' · своя цель':t.name]));
 for(const [id,[title]] of Object.entries(topicInfo))if(!subjects[id]&&!isArchivedGoal('studies',id))subjects[id]=title;
 if(!isArchivedGoal('studies','dev'))subjects.dev??='Программирование';
 return subjects
}
function weeklyStats(last=date){
 const dates=period(shift(last,-6)),days=dates.map(getDay);
 // Do not infer past attendance from currently enabled repeat rules.
 const plan=p.tasks.filter(t=>dates.includes(t.day)&&!t.reportOnly);
 const study=dates.map(s=>learningLog(s)),done=study.flatMap(v=>v.done);
 const habits=historicalHabits(days).map(h=>{
  const marks=days.map(d=>h.tag&&!isArchivedGoal('habits',h.id)?habitDayStatus(d,h.tag):d.habits?.[h.id]||'none');
  const yes=marks.filter(v=>v==='yes').length,no=marks.filter(v=>v==='no').length;
  return {h,marks,yes,n:yes+no}
 }).filter(item=>item.marks.some(v=>v!=='none'));
 // An unfinished meal log is useful, but would understate a daily average.
 const food=days.map(d=>p.hideNutrition?[]:d.food||[]);
 const partial=food.map(list=>list.some(f=>f.k==null||!Number.isFinite(+f.k)));
 const series={
  study:study.map(v=>v.recorded?v.mins:null),
  move:days.map(d=>d.moves?.some(m=>m.minutes!=null&&+m.minutes>0)||d.watch?.minutes!=null?training(d):null),
  sleep:days.map(d=>sleepOf(d)??null),
  food:food.map((list,i)=>list.length&&!partial[i]?sum(list,'k'):null),
  walk:days.map(d=>d.steps!=null||d.watch?.steps!=null?stepsOf(d):null),
  water:days.map(d=>d.water??null),mood:days.map(d=>d.mood?.feel??null)
 };
 const subjects=Object.entries(studyTitles(true)).map(([id,title])=>{
  const mins=days.reduce((n,d)=>n+(+d.study?.[id]||0),0);
  return {id,title,mins}
 }).filter(v=>v.mins>0||done.some(t=>t.subject===v.id)).sort((a,b)=>b.mins-a.mins);
 const metrics=Object.fromEntries(Object.entries(series).map(([k,values])=>{
  const count=values.filter(v=>v!=null).length;
  return [k,{count,values,avg:average(values),sum:values.reduce((n,v)=>n+(Number(v)||0),0)}]
 }));
 const active=dates.filter((s,i)=>Object.values(series).some(list=>list[i]!=null)||study[i].done.length||
  habits.some(x=>['yes','no'].includes(x.marks[i]))||partial[i]||plan.some(t=>t.day===s&&t.state==='done')||
  days[i].uses?.length||days[i].moves?.length||days[i].food?.length||days[i].weight||days[i].note||
  days[i].score||days[i].coffee?.length||p.notes.some(note=>note.day===s));
 return {dates,subjects,metrics,study,done,partial,habits,active,plan,tasks:plan.length,finished:plan.filter(t=>t.state==='done').length}
}
const metricNames={study:['Учёба','мин'],move:['Движение','мин'],sleep:['Сон','ч'],food:['Питание','ккал'],walk:['Шаги','шагов'],water:['Вода','мл'],mood:['Настроение','из 10']};
function recordedDays(n){
 return n+' '+plural(n,['день','дня','дней'])
}
function weekText(weekData){
 // Only the aggregate is offered to a model, with the usual editable preview.
 const {subjects,metrics,tasks,finished,done,partial,habits}=weekData;
 const lines=[];
 if(tasks)lines.push(`Дела по плану · ${finished} из ${tasks}`);
 const active=subjects.filter(s=>!isArchivedGoal('studies',s.id));
 if(active.length)lines.push('Занятия · '+active.map(s=>{
  const count=done.filter(t=>t.subject===s.id).length;
  return s.title+' '+[s.mins?fmt(s.mins)+' мин':'',count?lessonLabel(count):''].filter(Boolean).join(' · ')
 }).join(', '));
 const included=habits.filter(x=>x.n&&!isArchivedGoal('habits',x.h.id));
 if(included.length)lines.push('Привычки · положительных отметок '+sum(included,'yes')+' из '+sum(included,'n')+'. Без названий.');
 for(const k of Object.keys(metrics)){
  if(k==='study'||!metrics[k].count)continue;
  const [name,unit]=metricNames[k],m=metrics[k];
  lines.push(`${name} · в среднем ${fmt(m.avg)} ${unit} за ${recordedDays(m.count)} с записями`)
 }
 if(!p.hideNutrition&&(metrics.food.count||partial.some(Boolean))){
  lines.push('Питание отражает только записанные блюда. Дней с пропусками калорий у блюд · '+partial.filter(Boolean).length+'. Эти дни не входят в среднее.')
 }
 return lines.join('\n')
}
function weekChart(report,selected){
 const {dates,metrics,study,partial}=report,metric=metrics[selected],unit=metricNames[selected][1];
 const peak=Math.max(1,...metric.values.filter(x=>x!=null));
 return `<div class="week-chart">${dates.map((s,i)=>{
  const v=metric.values[i],label=week[(new Date(s+'T12:00').getDay()+6)%7];
  const lesson=selected==='study'&&study[i].done.length;
  const missing=selected==='food'&&partial[i];
  const detail=lesson?learningLabel(study[i]):missing?'не все калории указаны':v==null?'нет данных':fmt(v)+' '+unit;
  const mark=lesson&&!v?'✓':missing?'…':v==null?'—':v>=10000?fmt(v/1000)+'к':fmt(v);
  return `<button type="button" aria-label="${stamp(s)} · ${detail}" data-act="journalDay:${s}">
   <span>${mark}</span><i>${v?`<em style="height:${Math.max(4,v/peak*100)}%"></em>`:lesson?'<em class="week-check"></em>':''}</i>${label}</button>`
 }).join('')}</div>`
}
function weekHeadline(report,selected){
 const m=report.metrics[selected]||{count:0},sumInstead=['study','move','walk'].includes(selected);
 const [label,unit]=metricNames[selected]||[],count=report.done.length;
 let value=m.count?fmt(sumInstead?m.sum:m.avg)+' <small>'+unit+'</small>':'—';
 let headline=m.count?(sumInstead?'Всего':'В среднем')+' · '+recordedDays(m.count)+' с записями':'По этому показателю нет данных';
 if(selected==='study'&&count){
  const n=report.done.filter(t=>!t.logged).length;
  if(!m.sum)value=count+' <small>'+plural(count,['урок','урока','уроков'])+'</small>';
  headline=!m.sum?'Без записи минут':lessonLabel(count)+(n?' · '+n+' без замера':'')
 }
 if(selected==='food'&&!m.count&&report.partial.some(Boolean))headline='Указаны не все калории';
 if(selected==='actions'){
  value=report.active.length?recordedDays(report.active.length):'Пока пусто';
  headline=report.active.length?'С записями за неделю':'Отметь то, что хочется запомнить.'
 }
 return `<section class="week-top"><div class="flex">${tagText(selected==='actions'?'Риф · за неделю':'Риф · '+label)}<div class="big">${value}</div>${note(headline)}</div>${reef(report.finished&&report.finished===report.tasks?'joy':'study','small-pet',true)}</section>`
}
function weekHabitRow(report,item){
 const {h,marks,yes,n}=item,archived=isArchivedGoal('habits',h.id);
 const label=n?yes+' из '+n:'Без оценки';
 const split=`<span class="split wrap"><b>${esc(h.name)}</b><small>${label}${archived?' · Архив':''}</small></span>`;
 const dots=marks.map((v,i)=>{
  const record=({yes:'получилось',no:'нет',skip:'пропуск'})[v]||'без оценки';
  if(archived)return `<i class="h-${['yes','no'].includes(v)?v:'none'}"></i>`;
  const s=report.dates[i];
  return `<button type="button" data-act="journalDay:${s}" aria-label="${esc(h.name)} · ${stamp(s)} · ${record}">
    <i class="h-${['yes','no'].includes(v)?v:'none'}"></i>${week[(new Date(s+'T12:00').getDay()+6)%7]}</button>`
 }).join('');
 const strip=`<span class="habit-strip${archived?'':' habit-dates'}">${dots}</span>`;
 return archived?btn('archivedHabit:'+h.id,split+strip,'week-habit'):`<div class="week-habit">${split}${strip}</div>`
}
function showStats(selected){
 const report=weeklyStats(),{dates,metrics,subjects,finished,tasks,habits}=report;
 const available=Object.keys(metricNames).filter(id=>id!=='food'||!p.hideNutrition);
 const showSummary=habits.length||tasks||report.active.length;
 if(!available.includes(selected)){
  selected=report.done.length?'study':available.find(id=>metrics[id].count)||(showSummary?'actions':'study')
 }
 const actions=selected==='actions';
 const hint=selected==='food'?'Среднее по записанным блюдам. Дни с пропусками калорий (…) исключены. ':
  selected==='study'&&report.study.some(v=>v.done.length&&!v.mins)?'✓ Урок без записи минут. ':'';
 sheet('Неделя · '+stamp(dates[0])+' — '+stamp(date),
  weekHeadline(report,selected)+
  (date<=today()?btn('weekOnPhone',ic('wave')+' Разобрать с Рифом','week-local outline full row center'):'')+
  `<div class="metric-list">${available.map(id=>btn('metric:'+id,metricNames[id][0],id===selected?'selected':'')).join('')}</div>`+
  (actions?'':weekChart(report,selected)+note(hint+'Нажми на день, чтобы открыть записи.'))+
  (tasks?rows(selectionRow('weekTasks','calendar','Выполнено дел · '+finished+' из '+tasks,'Посмотреть по дням')):'')+
  (subjects.length?miniTitle('Занятия')+rows(subjects.map(t=>{
   const archived=isArchivedGoal('studies',t.id),count=report.done.filter(x=>x.subject===t.id).length;
   const details=[t.mins?fmt(t.mins)+' мин':'',count?lessonLabel(count):'',archived?'Архив':''].filter(Boolean).join(' · ');
   return selectionRow(archived?'archivedStudy:'+t.id:'weekSubject:'+t.id,topicInfo[t.id]?.[1]||(t.id==='dev'?'code':'book'),t.title,details,'purple')
  }).join('')):'')+
  (habits.length?miniTitle('Привычки')+rows(habits.map(item=>weekHabitRow(report,item)).join(''))+note('Бирюзовый день — получилось. Персиковый — нет. Серый — пропуск или нет отметки.'):'')+
  weekModelButton(report)+btn('year','Мой год','full outline'))
}
function habitStats(k){
 const days=period(shift(date,-6)),unit=modeKey(k);
 const history=days.flatMap(s=>events(getDay(s),k));
 const uses=history.filter(e=>e.n>0&&e.unit===unit);
 const urges=history.filter(e=>e.urge);
 const paired=urges.filter(pairedUrge);
 const pauses=paired.length?{count:paired.length,before:average(paired.map(e=>e.urge)),after:average(paired.map(e=>e.pause.after))}:null;
 const hours=[[0,6,'Ночью'],[6,12,'Утром'],[12,18,'Днём'],[18,24,'Вечером']];
 const times=urges.map(e=>String(e.at||'').slice(11,13)).filter(h=>/^\d\d$/.test(h)).map(Number);
 const windows=hours.map(([a,b,label])=>({label,count:times.filter(h=>h>=a&&h<b).length}));
 const primary=windows.sort((a,b)=>b.count-a.count)[0];
 const count=days.filter(s=>cleanDay(getDay(s),k)).length;
 const amounts=habitAmounts(history),recorded=days.filter(s=>['yes','no'].includes(habitDayStatus(getDay(s),k))).length;
 const amount=sum(uses,'n'),cost=sum(history,'paid');
 return {days,count,amount,cost,amounts,recorded,urges:urges.length,pauses,common:primary.count>1&&primary.count>windows[1].count?primary.label:'',unit}
}
function habitQuantity(report){
 return report.amounts.length?report.amounts.map(x=>quantity(x.n,x.unit)).join(' · '):
  report.count>0&&report.count===report.recorded?'Без употребления':'Нет данных о количестве'
}
function habitBreakdown(k){
 const report=habitStats(k),s=report.days[0],pauses=report.pauses;
 const days=report.days.map(s=>habitDayStatus(getDay(s),k));
 const recorded=report.recorded;
 const why=report.common?report.common+' ты чаще отмечал тягу. Что в это время обычно происходит?':'Можно отмечать тягу отдельно, даже если ты ничего не употреблял.';
 return `<section class="habit-week"><div class="split"><h3>За 7 дней</h3><small>${stamp(s)} — ${stamp(date)}</small></div>
 <div class="habit-strip">${days.map(v=>`<i class="h-${v}"></i>`).join('')}</div>
 ${note(recorded?'Дней без употребления · '+report.count+' из '+recorded+' с отметкой':'Пока нет отметок по дням')}
 <p class="habit-volume"><small>Употребление</small><b>${habitQuantity(report)}</b></p>
 <div class="stats habit-facts"><div><small>Отметки тяги</small><b>${report.urges}</b></div><div><small>Расход</small><b>${report.cost?rub(report.cost):'<span aria-label="Нет записей о расходах">—</span>'}</b></div></div>
 ${pauses?`<div class="pause-dynamics">Тяга до и после паузы
  <b>${fmt(pauses.before)} → ${fmt(pauses.after)} из 10</b>
  <small>${pauses.count===1?'Одна запись с двумя оценками':'В среднем за '+pauses.count+' '+plural(pauses.count,['паузу','паузы','пауз'])}</small>
 </div>`:''}
 ${note(why)}${btn('habitCoach:'+k,'Обсудить с Рифом','outline full')}</section>`
}
function insightClick(act,id){
 if(weekReviewClick(act,id))return true;
 switch(act){
 case 'goalArchive':openGoalArchive(id);break;
 case 'missingGoal':missingGoalInfo(id);break;
 case 'archivedStudy':case 'archivedHabit':archivedGoalInfo(act==='archivedStudy'?'studies':'habits',id);break;
 case 'restoreStudy':case 'restoreHabit':returnArchivedGoal(act==='restoreStudy'?'studies':'habits',id);break;
 case 'week':showStats();break;
 case 'metric':showStats(id);break;
 case 'weekCoach':if(!activeAccount()){weekReview();break}askReef('Разбери мою неделю без оценок и предложи одно небольшое изменение. Учти, что пропущенные дни не равны нулю.\n'+weekText(weeklyStats()),true);break;
 case 'journalDay':date=id;journalFilter='all';go('journal');break;
 case 'habitCoach':{
  const a=habitStats(id);
  const pair=a.pauses;
  const ratings=pair?` Пауз с двумя оценками — ${pair.count}. В среднем до паузы тяга ${fmt(pair.before)} из 10, после — ${fmt(pair.after)} из 10.`:'';
  askReef(`Помоги составить мягкий план на завтра. Привычка — ${kinds[id]}. За 7 дней в записях ${habitQuantity(a)}. ${a.recorded?'Дней без употребления · '+a.count+' из '+a.recorded+' с отметкой':'Отметок по дням нет'}, отметок тяги — ${a.urges}.${ratings} Не делай выводов по пропущенным дням.${a.common?' Больше всего отметок тяги — '+a.common.toLowerCase()+'.':''}`,true);break}
 default:return false;
 }
 return true
}
