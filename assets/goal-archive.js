'use strict';

// Keep the original IDs in day records. Only the goal moves between lists.
function archivedGoals(group,user=p){
 const list=user?.goalArchive?.[group];
 return Array.isArray(list)?list:[]
}
function normalizeGoalArchive(u){
 if(!u.goalArchive)return;
 const archive={},seen=new Set([...u.habits,...u.studies].map(h=>h.id));
 for(const group of ['habits','studies']){
  const rows=archivedGoals(group,u).filter(h=>{
   if(!h||typeof h.id!=='string'||!/^[a-zA-Z0-9_-]+$/.test(h.id)||seen.has(h.id)||
      typeof h.name!=='string'||!h.name.trim())return false;
   if(group==='studies'){
    if(!Number.isFinite(+h.goal)||+h.goal<=0)return false;
    h.goal=Number(h.goal)
   }
   seen.add(h.id);return true
  });
  if(rows.length)archive[group]=rows
 }
 if(Object.keys(archive).length)u.goalArchive=archive;else delete u.goalArchive
}
function archivedHabitByTag(tag){
 if(tag)return archivedGoals('habits').find(h=>h.tag===tag)
}
function historicalHabits(days){
 return p.habits.concat(archivedGoals('habits').filter(h=>days.some(d=>d.habits?.[h.id])))
}
function missingGoalInfo(group){
 const title=group==='habits'?'Привычка без названия':'Занятие';
 sheet(title,note('В старой записи за '+stamp(date)+' не сохранилось название цели. Запись остаётся в дневнике.')+
  btn('hide','Вернуться в дневник','full outline'))
}
function isArchivedGoal(group,id){
 return archivedGoals(group).some(h=>h.id===id)
}
function archivedGoalMatch(group,name,key=''){
 const list=archivedGoals(group);
 return (key&&list.find(h=>group==='studies'?h.id===key:h.tag===key))||list.find(h=>subjectWords(h.name)===subjectWords(name))
}
function habitTemplateKey(name){
 return Object.keys(habitTemplates).find(k=>subjectWords(habitTemplates[k])===subjectWords(name))
}
function restoreGoal(group,goal){
 if(!goal||!archivedGoals(group).includes(goal))return false;
 if(p[group].some(h=>h.id===goal.id||group==='habits'&&goal.tag&&h.tag===goal.tag||
  subjectWords(h.name)===subjectWords(goal.name)&&(group==='habits'||!!standardSubject(h.id)===!!standardSubject(goal.id)))){
  toast('Такая цель уже есть в списке');return false
 }
 p.goalArchive[group]=p.goalArchive[group].filter(h=>h.id!==goal.id);
 if(!p.goalArchive[group].length)delete p.goalArchive[group];
 if(!Object.keys(p.goalArchive).length)delete p.goalArchive;
 p[group].push(goal);
 return goal
}
function confirmArchivedGoal(goal,minutes){
 const changed=minutes!=null&&+goal.goal!==minutes;
 return confirm('«'+goal.name+'» уже в архиве. Вернуть вместе с историей'+
  (changed?' и изменить цель с '+fmt(+goal.goal)+' до '+fmt(minutes)+' мин в день':'')+'?')
}
function saveHabitGoal(current,r){
 const name=r.title.trim(),tag=habitTemplateKey(name);
 if(!name)return false;
 const existing=p.habits.find(h=>h!==current&&(subjectWords(h.name)===subjectWords(name)||tag&&h.tag===tag));
 if(existing){toast('Такая привычка уже есть');return false}
 const old=archivedGoalMatch('habits',name,tag);
 if(old){
  if(current){toast('Такая привычка есть в архиве');return false}
  return confirmArchivedGoal(old)&&!!restoreGoal('habits',old)
 }
 if(current?.tag&&tag&&current.tag!==tag){toast('Выбери другое название для трекера');return false}
 const h=current||{id:uid()};
 h.name=name;
 if(tag)h.tag=tag;
 if(!current)p.habits.push(h);
 return true
}
// Completing an existing task can offer to return its original habit. No new task is made.
function restoreTaskHabit(t,recordDay){
 const tag=habitTemplateKey(t.title);
 const active=p.habits.find(h=>subjectWords(h.name)===subjectWords(t.title)||tag&&h.tag===tag);
 const old=archivedGoals('habits').find(h=>h.id===t.habitId)||archivedGoalMatch('habits',t.title,tag);
 const tracker=active?.tag||old?.tag||tag;
 if(tracker&&consumed(getDay(recordDay),tracker)){toast('В этот день есть запись об употреблении. Проверь трекер.');return false}
 if(active)return active;
 if(old)return confirmArchivedGoal(old)&&restoreGoal('habits',old);
 return tag?ensureHabit(tag):null
}
function confirmProfileGoals(values){
 for(const id of ['eng','dev']){
  if(!values[id]||p.studies.some(h=>h.id===id))continue;
  const old=archivedGoals('studies').find(h=>h.id===id);
  if(old&&!confirmArchivedGoal(old,+values[id]))return false
 }
 return true
}
function restoreProfileGoal(id,minutes){
 const old=archivedGoals('studies').find(h=>h.id===id);
 if(!old)p.studies.push({id,name:standardSubject(id),goal:minutes});
 else if(restoreGoal('studies',old))old.goal=minutes
}
function goalArchiveButton(group){
 const count=archivedGoals(group).length;
 return count?btn('goalArchive:'+group,(group==='habits'?'Архив привычек':'Архив предметов')+' · '+count,'full text-button'):''
}
function archiveGoal(id){
 if(p.focus?.id===id)return toast('Сначала заверши таймер');
 const group=p.habits.some(h=>h.id===id)?'habits':'studies';
 const goal=p[group].find(h=>h.id===id);
 if(!goal||!confirm('Убрать «'+goal.name+'» в архив? Записи останутся в дневнике.'))return;
 moveGoalToArchive(group,goal);
 done('В архиве. История сохранена.')
}
function moveGoalToArchive(group,goal){
 const id=goal.id;
 p.goalArchive??={};
 p.goalArchive[group]=[...archivedGoals(group).filter(h=>h.id!==id),goal];
 p[group]=p[group].filter(h=>h.id!==id)
}
function openGoalArchive(group){
 if(group!=='studies'&&group!=='habits')return;
 const study=group==='studies',list=archivedGoals(group);
 if(!list.length)return;
 sheet(study?'Архив предметов':'Архив привычек',
  note('Записи остались в дневнике. Выбери цель, чтобы посмотреть историю или вернуть её в список.')+
  rows(list.slice().reverse().map(h=>selectionRow((study?'archivedStudy:':'archivedHabit:')+h.id,study?'book':'goals',h.name,
   study?fmt(+h.goal)+' мин в день':'',study?'purple':'mint')).join('')))
}
function archivedGoalInfo(group,id){
 const goal=archivedGoals(group).find(h=>h.id===id);
 if(!goal)return;
 const study=group==='studies',labels={yes:'Получилось',no:'Сегодня нет',skip:'Пропуск'};
 const end=today(),entries=[];
 for(const s of Object.keys(p.days).filter(s=>s<=end).sort().reverse()){
  const d=getDay(s),value=study?d.study?.[id]:d.habits?.[id];
  if(study?value==null||!Number.isFinite(+value):!Object.hasOwn(labels,value))continue;
  entries.push({s,text:study?fmt(+value)+' мин':labels[value]});
  if(entries.length===7)break
 }
 const title=study?'Вернуть в учёбу':'Вернуть в привычки';
 sheet(esc(goal.name),tagText(study?'В архиве · '+fmt(+goal.goal)+' мин в день':'Привычка в архиве')+
  btn((study?'restoreStudy:':'restoreHabit:')+id,title,'action full')+
  (study?studyReviewRows([goal]):'')+
  (entries.length?miniTitle('Последние записи')+
   rows(entries.map(({s,text})=>selectionRow('journalDay:'+s,'calendar',stamp(s)+' '+s.slice(0,4),text)).join('')):note('Записей пока нет.'))+
  btn('goalArchive:'+group,'Весь архив','full ghost'))
}
function returnArchivedGoal(group,id){
 const h=archivedGoals(group).find(h=>h.id===id);
 if(restoreGoal(group,h))done(group==='studies'?'Предмет снова в списке':'Привычка снова в списке')
}
