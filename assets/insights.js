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
 // A series of taps on one date must not look like a recurring time of day.
 const windows=['Ночью','Утром','Днём','Вечером'].map(label=>({label,days:new Set()}));
 let count=0,skips=0,recorded=0,withoutAmount=0,lastEntry='',urgeDays=0,sharedDays=0;
 for(const s of days){
  const d=getDay(s),entries=events(d,k),status=habitDayStatus(d,k);
  if(status==='yes')count++;
  if(status==='skip')skips++;
  if(status==='no'&&!entries.some(e=>e.n>0))withoutAmount++;
  if(status==='yes'||status==='no')recorded++;
  if(entries.length||status!=='none')lastEntry=s;
  if(entries.some(e=>e.urge)){
   urgeDays++;
   if(status==='yes')sharedDays++
  }
  for(const e of entries){
   if(!e.urge||typeof e.at!=='string'||!e.at.startsWith(s+'T')||!/^([01]\d|2[0-3]):[0-5]\d$/.test(e.at.slice(11)))continue;
   windows[Math.floor(+e.at.slice(11,13)/6)].days.add(s)
  }
 }
 windows.sort((a,b)=>b.days.size-a.days.size);
 const best=windows[0],commonDays=best.days.size>=3&&best.days.size>windows[1].days.size?best.days.size:0;
 const amounts=habitAmounts(history),purchases=history.filter(e=>habitEntryType(e)==='purchase').length;
 const amount=sum(uses,'n'),cost=sum(history,'paid');
 return {days,count,amount,cost,amounts,recorded,skips,withoutAmount,lastEntry,purchases,urges:urges.length,urgeDays,sharedDays,pauses,
  common:commonDays?best.label:'',commonDays,unit}
}
function habitQuantity(report){
 return report.amounts.length?report.amounts.map(x=>quantity(x.n,x.unit)).join(' · '):
  report.count>0&&report.count===report.recorded?'Без употребления':'Нет данных о количестве'
}
function habitBreakdown(k){
 const report=habitStats(k),s=report.days[0],pauses=report.pauses;
 const days=report.days.map(s=>habitDayStatus(getDay(s),k));
 const recorded=report.recorded;
 const why=report.common?report.common+' есть отметки тяги за '+recordedDays(report.commonDays)+'.':'Тягу можно отмечать отдельно от употребления.';
 return `<section class="habit-week"><div class="split"><h3>За 7 дней</h3><small>${stamp(s)} — ${stamp(date)}</small></div>
 <div class="habit-strip">${days.map(v=>`<i class="h-${v}"></i>`).join('')}</div>
 ${note(recorded?'Дней без употребления · '+report.count+' из '+recorded+' с отметкой':'Пока нет отметок по дням')}
 <p class="habit-volume"><small>Употребление</small><b>${habitQuantity(report)}</b></p>
 <div class="stats habit-facts"><div><small>Отметки тяги</small><b>${report.urges}</b></div><div><small>Расход</small><b>${report.cost?rub(report.cost):'<span aria-label="Нет записей о расходах">—</span>'}</b></div></div>
 ${pauses?`<div class="pause-dynamics">Тяга до и после паузы
  <b>${fmt(pauses.before)} → ${fmt(pauses.after)} из 10</b>
  <small>${pauses.count===1?'Одна запись с двумя оценками':'В среднем за '+pauses.count+' '+plural(pauses.count,['паузу','паузы','пауз'])}</small>
 </div>`:''}
 ${note(why)}${date<=today()?btn('habitCoach:'+k,'Обсудить с Рифом','outline full'):''}</section>`
}
// Match only a complete request about one habit over a rolling week.
// In particular, "хочу закурить" and "неделя без сигарет" are not requests.
function habitReviewIntent(text){
 if(typeof text!=='string'||text.length>160)return '';
 const s=text.toLowerCase().replace(/ё/g,'е').replace(/\s+/g,' ').trim()
  .replace(/^риф[!, ]+/,'').replace(/[?!.…]+$/,'').replace(/,? пожалуйста$/,'').trim();
 const query=s.replace(/ за (?:неделю|последнюю неделю|(?:последние )?(?:7|семь) дней)$/,'');
 if(query===s)return '';
 if(/^сколько (?:(?:я )?выкурил[а]? сигарет|сигарет (?:я )?выкурил[а]?)$/.test(query))return 'smoke';
 if(/^сколько (?:(?:я )?выпил[а]? энергетиков|энергетиков (?:я )?выпил[а]?)$/.test(query))return 'drink';
 if(/^сколько (?:(?:я )?выпил[а]? алкоголя|алкоголя (?:я )?выпил[а]?)$/.test(query))return 'alcohol';
 const match=query.match(/^(?:(?:как (?:у меня |мои )?(?:дела )?|что у меня )с |(?:покажи |дай )?(?:итоги|разбор|статистик[ау]|отчет|сводк[ау]) (?:по )?|сколько (?:у меня )?(?:было )?(?:дней без |отметок тяги к ))(.+)$/);
 if(!match)return '';
 const topic=match[1];
 if(/^вейп(?:а|ом|у)?$/.test(topic))return 'vape';
 if(/^сигарет(?:ы|ам|ами)?$/.test(topic))return 'smoke';
 if(/^энергетик(?:и|ам|ами|ов)?$/.test(topic))return 'drink';
 if(/^алкогол(?:ь|ем|ю|я)$/.test(topic))return 'alcohol';
 return ''
}
function habitReviewPeriod(report){
 const begin=report.days[0],end=report.days.at(-1);
 const year=s=>s.slice(0,4);
 const changed=year(begin)!==year(end);
 return stamp(begin)+(changed?' '+year(begin):'')+' — '+stamp(end)+(changed||year(end)!==year(today())?' '+year(end):'')
}
function habitReviewFacts(a){
 const facts=[];
 if(a.recorded)facts.push(['goals','Дни без употребления',a.count+' из '+a.recorded+' с отметкой']);
 if(a.amounts.length)facts.push(['clock','По записям об употреблении',habitQuantity(a),
  a.withoutAmount?'Ещё за '+recordedDays(a.withoutAmount)+' количество не указано.':'']);
 else if(a.recorded>a.count)facts.push(['clock','Количество','Не указано']);
 if(a.urges)facts.push(['wave','Отметки тяги',a.urges+' за '+recordedDays(a.urgeDays)]);
 if(a.pauses){
  const pair=a.pauses;
  const title=pair.count===1?'До и после паузы':'До и после · в среднем за '+pair.count+' '+plural(pair.count,['паузу','паузы','пауз']);
  facts.push(['pause',title,fmt(pair.before)+' → '+fmt(pair.after)+' из 10'])
 }
 if(a.cost)facts.push(['basket','Расходы по записям',rub(a.cost)]);
 return facts.length?rows(facts.map(([glyph,label,value,caption])=>`<div class="week-fact">${dot(glyph,'purple')}<div class="flex">
  <small>${esc(label)}</small><b>${esc(value)}</b>${caption?`<small>${esc(caption)}</small>`:''}</div></div>`).join('')):''
}
function habitReviewIdea(kind,a){
 const step=isToday()&&personalStepText(kind);
 const observation=a.common?a.common+' ты отмечал тягу в '+a.commonDays+' разных '+plural(a.commonDays,['день','дня','дней'])+'.':
  a.sharedDays?'За '+recordedDays(a.sharedDays)+' есть обе отметки — «Тяга» и «Без употребления».':
  !a.recorded&&a.urges?'Есть отметки тяги. По ним нельзя судить об употреблении.':
  !a.recorded&&a.cost?'Есть расходы. Покупка сама по себе не говорит об употреблении.':
  !a.recorded&&a.skips?'За неделю есть только отметки «Пропуск».':
  !a.recorded?'За эти семь дней записей пока нет.':
  a.recorded===7?'У тебя есть отметки за все семь дней.':'Есть отметки за '+recordedDays(a.recorded)+'. Остальные дни в расчёт не входят.';
 if(!isToday()){
  const action=a.lastEntry?btn('journalDay:'+a.lastEntry,'Открыть записи за '+stamp(a.lastEntry),'full action'):
   btn('date','Выбрать другой день','full action');
  return note(observation)+action
 }
 if(step)return note(observation)+personalStepReminder(kind);
 if(a.urges)return note(observation+' Если сейчас тянет, можно сделать паузу без записи.')+
  btn('quietSupport',ic('pause')+' Побыть с Рифом · 1 мин','action full');
 return note(observation+' Можно записать, что помогает тебе в момент тяги.')+
  btn('habitReviewStep','Записать свой шаг','action full')
}
function habitReviewPrompt(kind,a){
 if(!a.recorded&&!a.urges&&!a.purchases)return '';
 const lines=['Помоги выбрать один небольшой шаг без оценок и медицинских советов. Вот мои записи за семь дней в разделе «'+kinds[kind]+'».'];
 if(a.recorded)lines.push('Дней без употребления — '+a.count+' из '+a.recorded+' с отметкой.');
 if(a.amounts.length)lines.push('Записано — '+habitQuantity(a)+'.');
 if(a.withoutAmount)lines.push('За '+recordedDays(a.withoutAmount)+' количество не указано.');
 if(a.urges)lines.push('Отметок тяги — '+a.urges+'.');
 if(a.purchases)lines.push('Покупок — '+a.purchases+'. По покупке нельзя судить об употреблении.');
 lines.push('Пропуски не равны нулю. Не делай выводов о причинах или о днях без отметок.');
 return lines.join('\n')
}
function habitModelAvailable(){
 return !!(p&&activeAccount()&&Ritm.connected(p.id))
}
function openHabitReview(kind){
 if(!p||!Object.hasOwn(kinds,kind))return false;
 if(date>today()){
  sheet('День впереди',note('Для разбора выбери сегодняшний или прошлый день.')+btn('date','Выбрать день','full action'));
  return true
 }
 const report=habitStats(kind),model=habitModelAvailable()&&(report.recorded||report.urges||report.purchases);
 const preview=model?btn('habitReviewAI','Подготовить вопрос для ИИ','outline full')+
  note('Сначала покажу раздел и общие числа. Личный шаг, заметки и оценки пауз останутся на телефоне.'):'';
 sheet(kinds[kind]+' · 7 дней',`<section id="habitReview">
  <div class="week-top"><div class="flex">${tagText(ic('lock')+' Риф · на телефоне')}
  <h3>${habitReviewPeriod(report)}</h3></div>${reef('listen','small-pet')}</div>
  <section class="week-advice">${habitReviewIdea(kind,report)}</section>
  ${habitReviewFacts(report)}${preview}
  ${btn('quit:'+kind,'Открыть трекер','full ghost')}
 </section>`);
 $('habitReview').owner={profile:p.id,day:date,kind};
 return true
}
function habitReviewAction(act){
 const owner=$('habitReview')?.owner;
 if(!owner||owner.profile!==p?.id||owner.day!==date||date>today())return;
 const kind=owner.kind;
 if(act==='habitReviewStep'){
  if(!isToday()||personalStepText(kind))return openHabitReview(kind);
  quitMode=kind;editPersonalStep(kind);
  return
 }
 const text=habitModelAvailable()&&habitReviewPrompt(kind,habitStats(kind));
 if(!text)return openHabitReview(kind);
 askReef(text,true)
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
 case 'habitCoach':openHabitReview(id);break;
 case 'habitReviewStep':case 'habitReviewAI':habitReviewAction(act);break;
 default:return false;
 }
 return true
}
