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
 const tasks=p.tasks.filter(t=>dates.includes(t.day));
 const series={
  study:days.map(d=>Object.values(d.study||{}).length?courseMins(d):null),
  move:days.map(d=>d.moves?.length||d.watch?.minutes!=null?training(d):null),
  sleep:days.map(d=>sleepOf(d)??null),
  food:dates.map(s=>!p.hideNutrition&&getDay(s).food?.some(f=>f.k!=null)?total(s):null),
  walk:days.map(d=>d.steps!=null||d.watch?.steps!=null?stepsOf(d):null),
  water:days.map(d=>d.water??null),mood:days.map(d=>d.mood?.feel??null)
 };
 const subjects=Object.entries(studyTitles(true)).map(([id,title])=>{
  const mins=days.reduce((n,d)=>n+(+d.study?.[id]||0),0);
  return {id,title,mins}
 }).filter(t=>t.mins>0).sort((a,b)=>b.mins-a.mins);
 const metrics=Object.fromEntries(Object.entries(series).map(([k,values])=>{
  const count=values.filter(v=>v!=null).length;
  return [k,{count,values,avg:average(values),sum:values.reduce((n,v)=>n+(Number(v)||0),0)}]
 }));
 return {dates,subjects,metrics,tasks:tasks.length,finished:tasks.filter(t=>t.state==='done').length}
}
const metricNames={study:['Учёба','мин'],move:['Движение','мин'],sleep:['Сон','ч'],food:['Питание','ккал'],walk:['Шаги','шагов'],water:['Вода','мл'],mood:['Настроение','из 10']};
function weekText(weekData){
 const {subjects,metrics,tasks,finished}=weekData;
 const lines=[];
 if(tasks)lines.push(`Дела по плану · ${finished} из ${tasks}`);
 const active=subjects.filter(s=>!isArchivedGoal('studies',s.id));
 if(active.length)lines.push('Занятия · '+active.map(s=>s.title+' '+fmt(s.mins)+' мин').join(', '));
 for(const k of Object.keys(metrics)){
  if(k==='study'||!metrics[k].count)continue;
  const [name,unit]=metricNames[k],m=metrics[k];
  lines.push(`${name} · в среднем ${fmt(m.avg)} ${unit} за ${m.count} ${plural(m.count,['день','дня','дней'])} с записями`)
 }
 return lines.join('\n')
}
function weekChart(dates,metric,unit){
 const max=Math.max(1,...metric.values.filter(x=>x!=null));
 return `<div class="week-chart">${dates.map((s,i)=>{
  const v=metric.values[i],dayLabel=week[(new Date(s+'T12:00').getDay()+6)%7];
  return `<button type="button" aria-label="${stamp(s)} · ${v==null?'нет данных':fmt(v)+' '+unit}" data-act="journalDay:${s}">
   <span>${v==null?'—':Math.round(v)}</span><i><em style="height:${v?Math.max(4,v/max*100):0}%"></em></i>${dayLabel}</button>`
 }).join('')}</div>`
}
function showStats(selected='study'){
 if(p.hideNutrition&&selected==='food')selected='study';
 const report=weeklyStats(),{dates,metrics,subjects,finished,tasks}=report;
 const picked=metrics[selected],sumInstead=['study','move','walk'].includes(selected);
 const value=picked.count?fmt(sumInstead?picked.sum:picked.avg):'—';
 const [label,unit]=metricNames[selected];
 const headline=picked.count?`${sumInstead?'Всего':'В среднем'} · ${picked.count} ${plural(picked.count,['день','дня','дней'])} с записями`:'Нет записей за неделю';
 const habits=historicalHabits(dates.map(getDay)).map(h=>{
  const archived=isArchivedGoal('habits',h.id);
  const history=dates.map(s=>getDay(s).habits?.[h.id]);
  const yes=history.filter(x=>x==='yes').length,no=history.filter(x=>x==='no').length;
  const status=history.map((v,i)=>`<i class="h-${['yes','no'].includes(v)?v:'none'}" aria-label="${stamp(dates[i])} · ${v==='yes'?'да':v==='no'?'нет':'без оценки'}"></i>`).join('');
  return `<button type="button" class="week-habit" data-act="${esc(archived?'archivedHabit:'+h.id:h.tag?'quit:'+h.tag:'habit:'+h.id)}">
   <span class="split"><b>${esc(h.name)}</b><small>${yes+no?yes+' из '+(yes+no):'Нет отметок'}${archived?' · Архив':''}</small></span>
   <span class="habit-strip">${status}</span></button>`
 }).join('');
 sheet('Неделя · '+stamp(dates[0])+' — '+stamp(date),
  `<section class="week-top"><div class="flex">${tagText('Риф · '+label)}<div class="big">${value} <small>${unit}</small></div>${note(headline)}</div>${reef(finished&&finished===tasks?'joy':'study','small-pet',true)}</section>`+
  `<div class="metric-list">${Object.entries(metricNames).filter(([id])=>id!=='food'||!p.hideNutrition).map(([id,[name]])=>btn('metric:'+id,name,id===selected?'selected':'')).join('')}</div>`+
  weekChart(dates,picked,unit)+
  note((selected==='food'?'Сумма по блюдам с указанными калориями. ':'')+'Прочерк означает отсутствие записи. Нажми на столбик, чтобы открыть день.')+
  (tasks?rows(selectionRow('main:agenda','calendar','Выполнено дел · '+finished+' из '+tasks)):'')+
  (subjects.length?miniTitle('Время по предметам')+rows(subjects.map(t=>{
   const archived=isArchivedGoal('studies',t.id);
   return selectionRow(archived?'archivedStudy:'+t.id:'go:study',topicInfo[t.id]?.[1]||(t.id==='dev'?'code':'book'),t.title,
    fmt(t.mins)+' мин'+(archived?' · Архив':''),'purple')
  }).join('')):'')+
  (habits?miniTitle('Привычки')+rows(habits)+note('Бирюзовый день — получилось. Персиковый — сегодня нет. Серый — пропуск или нет отметки.'):'')+
  (weekText(report)?btn('weekCoach',ic('wave')+' Обсудить неделю','full action')+note('Покажу черновик с цифрами. Личные заметки и тексты задач останутся в дневнике.'):'')+btn('year','Мой год','full outline'))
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
 const amount=sum(uses,'n'),cost=sum(history,'paid');
 return {days,count,amount,cost,urges:urges.length,pauses,common:primary.count>1&&primary.count>windows[1].count?primary.label:'',unit}
}
function habitBreakdown(k){
 const report=habitStats(k),s=report.days[0],pauses=report.pauses;
 const tag=habitBy(k)?.id;
 const days=report.days.map(s=>{
  const d=getDay(s);
  if(cleanDay(d,k))return 'yes';
  return consumed(d,k)||d.habits?.[tag]==='no'?'no':'none'
 });
 const recorded=days.filter(day=>day!=='none').length;
 const why=report.common?report.common+' ты чаще отмечал тягу. Что в это время обычно происходит?':'Можно отмечать тягу отдельно, даже если ты ничего не употреблял.';
 return `<section class="habit-week"><div class="split"><h3>За 7 дней</h3><small>${stamp(s)} — ${stamp(date)}</small></div>
 <div class="habit-strip">${days.map(v=>`<i class="h-${v}"></i>`).join('')}</div>
 ${note(recorded?'Дней без употребления · '+report.count+' из '+recorded+' с отметкой':'Пока нет отметок по дням')}
 <div class="stats"><div><small>${units[report.unit]}</small><b>${fmt(report.amount)}</b></div><div><small>Тяга</small><b>${report.urges}</b></div><div><small>Расход</small><b>${rub(report.cost)}</b></div></div>
 ${pauses?`<div class="pause-dynamics">Тяга до и после паузы
  <b>${fmt(pauses.before)} → ${fmt(pauses.after)} из 10</b>
  <small>${pauses.count===1?'Одна запись с двумя оценками':'В среднем за '+pauses.count+' '+plural(pauses.count,['паузу','паузы','пауз'])}</small>
 </div>`:''}
 ${note(why)}${btn('habitCoach:'+k,'Обсудить с Рифом','outline full')}</section>`
}
function insightClick(act,id){
 switch(act){
 case 'goalArchive':openGoalArchive(id);break;
 case 'missingGoal':missingGoalInfo(id);break;
 case 'archivedStudy':case 'archivedHabit':archivedGoalInfo(act==='archivedStudy'?'studies':'habits',id);break;
 case 'restoreStudy':case 'restoreHabit':returnArchivedGoal(act==='restoreStudy'?'studies':'habits',id);break;
 case 'week':showStats();break;
 case 'metric':showStats(id);break;
 case 'weekCoach':askReef('Разбери мою неделю без оценок и предложи одно небольшое изменение. Учти, что пропущенные дни не равны нулю.\n'+weekText(weeklyStats()),true);break;
 case 'journalDay':date=id;journalFilter='all';go('journal');break;
 case 'habitCoach':{
  const a=habitStats(id);
  const pair=a.pauses;
  const ratings=pair?` Пауз с двумя оценками — ${pair.count}. В среднем до паузы тяга ${fmt(pair.before)} из 10, после — ${fmt(pair.after)} из 10.`:'';
  askReef(`Помоги составить мягкий план на завтра. Привычка — ${kinds[id]}. За 7 дней в записях ${quantity(a.amount,a.unit)}, отмечено дней без употребления — ${a.count}, отметок тяги — ${a.urges}.${ratings} Не делай выводов по пропущенным дням.${a.common?' Больше всего отметок тяги — '+a.common.toLowerCase()+'.':''}`,true);break}
 default:return false;
 }
 return true
}
