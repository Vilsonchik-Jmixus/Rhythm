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
function projectList(){
 const active=[],archive=[],ideas=[];
 for(const proj of projectLibrary()){
  const items=projectSteps(proj.id),todo=items.find(t=>t.state==='todo'),count=items.filter(t=>t.state==='done').length;
  const subtitle=proj.done?'Завершён':todo?stamp(todo.day)+' · '+todo.title:count?'Готово шагов · '+count:'Добавить первый шаг';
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
  note('В план попадут только те шаги, которые ты сам добавишь.'),project?'Сохранить':'Создать проект')+
  btn('projectList','К списку проектов','full ghost'));
 $('myProject').project=project
}
function saveProject(form,r){
 const title=r.title.trim(),item=form.project;
 if(!title)return toast('Дай проекту название');
 if(projectLibrary().some(x=>x.id!==item?.id&&x.title.toLocaleLowerCase('ru')===title.toLocaleLowerCase('ru')))return toast('Такой проект уже есть');
 const x=item||{id:uid(),done:false};
 x.title=title;x.goal=r.goal.trim();
 if(!item)(p.workProjects??=[]).push(x);
 if(!save())return;
 render();projectView(x.id)
}
function projectView(id){
 const x=projectById(id);if(!x)return projectList();
 const list=projectSteps(id),done=list.filter(t=>t.state==='done'),todo=list.filter(t=>t.state==='todo'),minutes=sum(done,'logged');
 const rowFor=t=>selectionRow('task:'+t.id,t.state==='done'?'ok':'clock',t.title,stamp(t.day)+' · '+
  (t.state==='todo'?t.time+' · '+t.mins+' мин':t.logged?fmt(t.logged)+' мин':'Готово'),t.state==='done'?'mint':'purple');
 sheet('Проект',`<h2>${esc(x.title)}</h2>${x.goal?note(esc(x.goal)):''}
  ${done.length?note('Готово шагов · '+done.length+(minutes?'　/　'+fmt(minutes)+' мин':'')):''}`+
  (todo.length?rows(todo.map(rowFor).join('')):'')+
  (!x.done?btn('projectStep:'+id,ic('plus')+' Добавить шаг в план','action full row center')+
   btn('projectCoach:'+id,'Разобрать с Рифом','outline full'):'')+
  (done.length?'<details><summary>Выполненные шаги</summary>'+rows(done.slice().reverse().map(rowFor).join(''))+'</details>':'')+
  (x.idea==null?btn('projectEdit:'+id,'Изменить проект','full'):'')+
  btn('projectToggle:'+id,x.done?'Вернуть в работу':'Завершить проект','full')+
  btn('projectList','Все проекты','ghost full'))
}
function projectClick(act,id){
 if(act==='projectNew'){projectForm();return true}
 if(act==='projectList'){projectList();return true}
 if(!['projectView','projectToggle','projectEdit','projectStep','projectCoach'].includes(act))return false;
 const x=projectById(id);
 if(!x)return false;
 switch(act){
 case 'projectView':projectView(id);break;
 case 'projectToggle':
  if(!x.done&&projectSteps(id).some(t=>t.state==='todo')){
   toast('Сначала заверши или пропусти запланированные шаги.');break
  }
  if(x.idea==null)x.done=!x.done;else (p.projects??={})[x.idea]=!x.done;
  if(save()){render();projectList()}break;
 case 'projectEdit':if(x.idea==null)projectForm(x);break;
 case 'projectStep':taskEditor({kind:'project',projectId:id,mins:25});break;
 case 'projectCoach':askReef('Помоги с проектом «'+x.title+'».'+(x.goal?' Цель — '+x.goal+'.':'')+' Предложи три небольших шага. С первого хочу начать за 15 минут. Если тебе не хватает деталей, задай один вопрос.',true);break
 }
 return true
}
