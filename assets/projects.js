'use strict';

// A project groups small, ordinary tasks. Its status is separate from the status of each step.
function projectLibrary(){
 return [...(p.workProjects||[]),...projects.map((title,i)=>({id:'idea'+i,title,idea:i,done:!!p.projects?.[i]}))]
}
function projectById(id){return id?projectLibrary().find(x=>x.id===id):null}
function projectSteps(id){
 return p.tasks.filter(t=>t.kind==='project'&&t.projectId===id).sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time))
}
function projectField(selected=''){
 const list=projectLibrary().filter(x=>x.id===selected||!x.done&&(x.idea==null||projectSteps(x.id).length));
 if(!list.length)return '';
 return '<label>Проект<select name="projectId">'+choose('','Отдельное дело',selected)+
  list.map(x=>choose(x.id,x.title,selected)).join('')+'</select></label>'
}
// A target date belongs to the project, independently of the selected day,
// its tasks and Android notifications. UTC day numbers avoid DST offsets.
function projectDeadline(x){
 const s=x.deadline,now=today();
 if(!validDate(s)||s<'1900-01-01'||s>'2099-12-31')return null;
 const diff=(Date.parse(s)-Date.parse(now))/86400000,n=Math.abs(diff);
 const days=n+' '+plural(n,['день','дня','дней']);
 const label=diff===0?'Срок сегодня':diff===1?'Срок завтра':diff===-1?'Срок был вчера':
  diff<0?'Срок был '+days+' назад':'Срок через '+days;
 const exact=prettyDate(s,{day:'numeric',month:'long',year:s.slice(0,4)!==now.slice(0,4)?'numeric':undefined});
 return {label,exact,past:diff<0}
}
function projectStatus(x){
 const deadline=projectDeadline(x);
 if(x.done)return '<div class="project-status finished">'+ic('ok')+'Проект завершён</div>'+
  (deadline?note('Плановый срок · '+esc(deadline.exact)):'');
 if(!deadline)return '';
 return '<div class="project-status'+(deadline.past?' past':'')+'">'+ic('calendar')+
  '<span>'+esc(deadline.label)+' · '+esc(deadline.exact)+'</span></div>'+
  (deadline.past?note('Можно сдвинуть срок или продолжить в своём темпе.'):'')
}
function projectList(){
 const active=[],archive=[],ideas=[];
 for(const proj of projectLibrary()){
  const items=projectSteps(proj.id),todo=items.find(t=>t.state==='todo'),count=items.filter(t=>t.state==='done').length;
  const deadline=projectDeadline(proj);
  const next=todo?(deadline?'Шаг ':'')+stamp(todo.day)+' · '+todo.title:count?'Готово шагов · '+count:'Добавить первый шаг';
  const subtitle=proj.done?'Завершён':deadline?deadline.label+' · '+next:next;
  const button=selectionRow('projectView:'+proj.id,proj.done?'ok':'code',proj.title,subtitle,proj.done?'mint':'purple');
  if(proj.done)archive.push(button);
  else if(proj.idea!=null&&!items.length)ideas.push(selectionRow('projectView:'+proj.id,'code',proj.title,'','purple'));
  else active.push(button)
 }
 sheet('Мои проекты',
  (active.length?rows(active.join('')):'<div class="wizard-intro"><div class="flex"><h3>Один шаг за раз</h3>'+note('Добавь проект и выбери, чем заняться сегодня.')+'</div>'+reef('study','small-pet')+'</div>')+
  btn('projectNew',ic('plus')+' Новый проект','action center full row')+
  (ideas.length?'<details '+(!active.length?'open':'')+'><summary>Идеи для практики</summary>'+rows(ideas.join(''))+'</details>':'')+
  (archive.length?'<details><summary>Завершённые · '+archive.length+'</summary>'+rows(archive.join(''))+'</details>':''))
}
function projectForm(project=null){
 sheet(project?'Изменить проект':'Новый проект',form('myProject',
  fld('title','Название',project?.title||'','text','required maxlength="60" placeholder="Например, личный сайт"')+
  fld('goal','Что должно получиться?',project?.goal||'','text','maxlength="160" placeholder="Необязательно"')+
  fld('deadline','Срок проекта · по желанию',project?.deadline||'','date','min="1900-01-01" max="2099-12-31"')+
  btn('clearProjectDeadline','Убрать срок','text-button deadline-clear')+
  note('Срок — ориентир. Дела и напоминания ты добавляешь отдельно.'),project?'Сохранить':'Создать проект')+
  btn('projectList','К списку проектов','full ghost'));
 const f=$('myProject'),field=f.elements.deadline;
 f.project=project;f.profile=p.id;
 const update=()=>f.querySelector('.deadline-clear').hidden=!field.value;
 field.addEventListener('input',update);field.addEventListener('change',update);update()
}
function saveProject(form,r){
 const title=r.title.trim(),item=form.project;
 if(form.profile!==p.id||item&&!p.workProjects?.includes(item))return;
 if(!title)return toast('Дай проекту название');
 if(r.deadline&&!projectDeadline(r))return toast('Проверь срок проекта');
 if(projectLibrary().some(x=>x.id!==item?.id&&x.title.toLocaleLowerCase('ru')===title.toLocaleLowerCase('ru')))return toast('Такой проект уже есть');
 const x=item||{id:uid(),done:false};
 x.title=title;x.goal=r.goal.trim();
 if(r.deadline)x.deadline=r.deadline;else delete x.deadline;
 if(!item)(p.workProjects??=[]).push(x);
 if(!save())return;
 render();projectView(x.id)
}
// Suggestions remain local and are only drafts. Opening one never adds a task.
function projectSuggestion(x,list){
 if(x.done||list.some(t=>t.state==='todo'))return null;
 const topic=subjectWords(x.title+' '+(x.goal||''));
 let steps;
 if(/форм[ауые] входа|экран входа|авторизаци|логин|войти в|login/.test(topic))steps=[
  ['Набросать форму входа','Обозначь поля логина и пароля и кнопку входа. Для начала хватит эскиза.'],
  ['Продумать пустые поля','Что увидит человек, если нажмёт «Войти» без пароля? Напиши одну подсказку.'],
  ['Проверить форму входа','Пройди путь от ввода данных до первого экрана. Запиши одну вещь, которую стоит упростить.']
 ];
 else if(/карточк|словар|изучени[ея] слов/.test(topic))steps=[
  ['Подобрать три пары слов','Выбери три слова и запиши короткий перевод каждого.'],
  ['Собрать одну карточку','С одной стороны покажи слово, с другой — перевод и короткий пример.'],
  ['Проверить повторение','Ответь на три карточки и проверь, можно ли ещё раз увидеть сложное слово.']
 ];
 else if(/приложени|сайт|интерфейс|экран|лендинг|макет/.test(topic))steps=[
  ['Набросать первый экран','Выбери один экран. Отметь заголовок, главный блок и одну кнопку.'],
  ['Описать действие кнопки','Что произойдёт при нажатии? Набросай следующее состояние экрана.'],
  ['Пройти один сценарий','Попробуй выполнить главное действие и отметь, где пришлось задуматься.']
 ];
 else if(/презентаци|отчет|доклад|стать[яию]|курсов|документ|текст/.test(topic))steps=[
  ['Наметить три главных пункта','Запиши три мысли, которые хочется донести до читателя.'],
  ['Раскрыть первый пункт','Добавь к первой мысли конкретный пример. Черновика пока достаточно.'],
  ['Проверить один факт','Сверь ключевое утверждение с первоисточником и сохрани ссылку.']
 ];
 else if(/консоль|программ|код|скрипт|функци|python|javascript|планировщик|фильтр/.test(topic))steps=[
  ['Записать один пример работы','Опиши, какие данные получает программа и какой результат ты хочешь увидеть.'],
  ['Собрать минимальную версию','Реализуй только один пример с заранее известными данными.'],
  ['Проверить пустой ввод','Что произойдёт, если данных нет? Запиши ожидаемый результат и сравни с тем, что получилось.']
 ];
 else steps=[
  x.goal?['Выбрать одну часть результата','Выпиши самую маленькую часть, которую можно сделать за один подход.']:
   ['Описать результат одной фразой','Что хочется увидеть к вечеру? Запиши, по чему поймёшь, что всё получилось.'],
  ['Подготовить черновик','Сделай первый вариант одной небольшой части. Можно оставить детали на потом.']
 ];
 steps.push(['Сверить результат с целью','Посмотри, что уже получилось. Выбери одно небольшое улучшение.']);
 const used=new Set(list.map(t=>subjectWords(t.title)));
 const start=Math.min(list.filter(t=>t.state==='done').length,steps.length-1);
 const pick=steps.slice(start).find(([title])=>!used.has(subjectWords(title)));
 return pick?{title:pick[0],detail:pick[1],mins:15}:null
}
function openProjectStep(x,suggested){
 if(x.done)return;
 const step=suggested?projectSuggestion(x,projectSteps(x.id)):{mins:25};
 if(!step)return projectView(x.id);
 const start=startFor(date,p.routine.time,step.mins);
 const busy=mergeOccupied([...plannedTasks(start.day).filter(t=>t.state==='todo').map(t=>[timeInt(t.time),timeInt(t.time)+t.mins]),
  ...reservedVisits(start.day),...reservedHours(start.day)]);
 const slot=findSlot({...start,minutes:step.mins},busy,step.mins,'project',0);
 const free=slot>=0&&wallExists(start.day,hhmm(slot));
 taskEditor({kind:'project',projectId:x.id,...step,day:start.day,time:free?hhmm(slot):start.time,remind:false});
 if(!free)toast('Не нашёл свободного окна. Проверь день и время.')
}
function projectView(id){
 const x=projectById(id);if(!x)return projectList();
 const list=projectSteps(id),done=list.filter(t=>t.state==='done'),todo=list.filter(t=>t.state==='todo'),minutes=sum(done,'logged');
 const rowFor=t=>selectionRow('task:'+t.id,t.state==='done'?'ok':'clock',t.title,stamp(t.day)+' · '+
  (t.state==='todo'?t.time+' · '+t.mins+' мин':t.logged?fmt(t.logged)+' мин':'Готово'),t.state==='done'?'mint':'purple');
 const step=projectSuggestion(x,list);
 sheet(esc(x.title),'<section class="project-card">'+projectStatus(x)+(x.goal?note(esc(x.goal)):'')+
  (done.length?note('Готово шагов · '+done.length+(minutes?' · '+fmt(minutes)+' мин':'')):'')+
  (todo.length?rows(todo.map(rowFor).join('')):'')+
  (step?'<div class="project-idea"><small>Идея Рифа · '+step.mins+' мин</small><h3>'+esc(step.title)+'</h3>'+
   note(esc(step.detail))+btn('projectSuggestion:'+id,'Выбрать время','action full')+'</div>':'')+
  (!x.done?btn('projectStep:'+id,ic('plus')+(step?' Свой шаг':' Добавить шаг в план'),(step?'outline':'action')+' full row center')+
   btn('projectCoach:'+id,'Обсудить с ИИ','text-button full'):'')+
  (done.length?'<details><summary>Выполненные шаги</summary>'+rows(done.slice().reverse().map(rowFor).join(''))+'</details>':'')+
  (x.idea==null?btn('projectEdit:'+id,'Изменить проект','full'):'')+
  btn('projectToggle:'+id,x.done?'Вернуть в работу':'Завершить проект','full')+
  btn('projectList','Все проекты','ghost full')+'</section>')
}
function projectClick(act,id){
 if(act==='projectNew'){projectForm();return true}
 if(act==='projectList'){projectList();return true}
 if(act==='clearProjectDeadline'){
  const f=$('myProject');
  if(f?.profile===p.id){f.elements.deadline.value='';f.querySelector('.deadline-clear').hidden=true}
  return true
 }
 if(!['projectView','projectToggle','projectEdit','projectStep','projectSuggestion','projectCoach'].includes(act))return false;
 const x=projectById(id);
 if(!x)return false;
 switch(act){
 case 'projectView':projectView(id);break;
 case 'projectToggle':
  if(!x.done&&projectSteps(id).some(t=>t.state==='todo')){
   toast('В плане есть шаги. Их можно завершить или пропустить.');break
  }
  if(x.idea==null)x.done=!x.done;else (p.projects??={})[x.idea]=!x.done;
  if(save()){render();projectView(id)}break;
 case 'projectEdit':if(x.idea==null)projectForm(x);break;
 case 'projectStep':case 'projectSuggestion':openProjectStep(x,act==='projectSuggestion');break;
 case 'projectCoach':askReef('Помоги с проектом «'+x.title+'».'+(x.goal?' Цель — '+x.goal+'.':'')+' Предложи три небольших шага. С первого хочу начать за 15 минут. Если тебе не хватает деталей, задай один вопрос.',true);break
 }
 return true
}
