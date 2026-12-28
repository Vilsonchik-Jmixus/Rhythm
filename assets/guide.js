
'use strict';
const setupFields={
 age:['Возраст',1,120],height:['Рост, см',40,260],weight:['Вес, кг',10,500],intent:['Моя цель'],level:['Уровень английского'],language:['Язык программирования'],eng:['Английский, мин в день',1,1440],dev:['Программирование, мин в день',1,1440],morning:['План на утро',8],noon:['Дневной вопрос',9],evening:['Итоги дня',4]
};
function currentProfile(){
 let v={age:p.body?.age,height:p.body?.height,weight:getDay(today()).weight||p.body?.weight,intent:p.intent,language:p.language,level:p.level};
 for(let k of ['eng','dev'])v[k]=p.studies.find(h=>h.id===k)?.goal;
 for(const k of ['morning','noon','evening']){
  const r=p.reminders.find(r=>r.type===setupFields[k][1]);
  v[k]=r?.unset?'':r?.time
 }
 return v
}
function profileForm(id){
 let m=p.messages.find(x=>x.id===id&&id),v=currentProfile(),updates=m?.profile||{};
 sheet(m?'Проверить изменения':'Мои данные',note('Изменения сохранятся только в текущем профиле. Если изменишь вес, запишу замер за '+stamp(today())+'. Уведомления включаются отдельно.')+form('profileEdit',(m?'':fld('nickname','Имя или псевдоним',p.name,'text','required maxlength="64" autocomplete="off"'))+Object.entries(setupFields).map(([k,[title,min,max]])=>{
 let x=updates[k],prev=v[k]??'';
 if(typeof x!=='string'&&typeof x!=='number'||!String(x).trim()||max&&!(+x>=min&&+x<=max)||min&&!max&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(x))x=prev;
 const help=k==='eng'?note('Если убрать минуты, цель перейдёт в архив. История сохранится.'):
   k==='morning'?note('Убери время, чтобы отключить вопрос. Включить его можно в напоминаниях.'):'';
  return help+(String(prev)!==String(x)?`<strong>Было · ${esc(prev||'не задано')}</strong>`:'')+fld(k,title,x,max?'number':min?'time':'text',max?`min="${min}" max="${max}" step="0.1"`:'maxlength=200')
 }).join('')+`<input type="hidden" name="proposalId" value="${esc(id||'')}">`,'Сохранить профиль'));
 const f=$('profileEdit');f.weighDay=today();f.previousWeight=String(v.weight??'');
 f.confirmWeight=!!m&&Object.hasOwn(updates,'weight')&&String(updates.weight)===f.elements.weight.value
}
function storeProfile(r){
 const f=$('profileEdit'),s=f.weighDay,recordWeight=f.confirmWeight||r.weight!==f.previousWeight;
 if(recordWeight&&s>today())return toast('День замера ещё не наступил. Открой профиль снова.');
 const removed=p.studies.filter(h=>['eng','dev'].includes(h.id)&&r[h.id]==='');
 if(removed.some(h=>p.focus?.id===h.id))return toast('Сначала заверши таймер занятия.');
 if(removed.length&&!confirm('Убрать в архив цели «'+removed.map(h=>h.name).join('», «')+'»? История сохранится.'))return;
 const paused=['morning','noon','evening'].filter(k=>{
  const reminder=p.reminders.find(x=>x.type===setupFields[k][1]);
  return r[k]&&reminder?.on&&r[k]!==reminder.time&&inQuiet(r[k])
 });
 if(paused.length&&!confirm('В тихие часы не придут вопросы «'+paused.map(k=>setupFields[k][0]).join('», «')+'». Сохранить время?'))return;
 if(!confirmProfileGoals(r))return;
 if(r.nickname!=null){
  const name=r.nickname.trim();
  if(!name)return toast('Укажи имя профиля');
  if(db.users.some(other=>other!==p&&other.name.toLowerCase()===name.toLowerCase()))return toast('Такой профиль уже есть');
  if(name!==p.name)delete p.copyNumber;
  p.name=name
 }
 p.body??={};
 for(let k of ['age','height'])p.body[k]=r[k];
 if(recordWeight){
  if(r.weight)day(s).weight=+r.weight;else if(getDay(s).weight!=null)delete day(s).weight;
  if(s===today()||!getDay(today()).weight)p.body.weight=r.weight
 }
 for(let k of ['intent','level','language'])p[k]=r[k].trim();
 for(const goal of removed)moveGoalToArchive('studies',goal);
 for(let k of ['eng','dev'])if(r[k]){
 let h=p.studies.find(x=>x.id===k);
 if(h)h.goal=+r[k];else restoreProfileGoal(k,+r[k])
 }
 for(const k of ['morning','noon','evening']){
  const reminder=p.reminders.find(x=>x.type===setupFields[k][1]);
  if(!reminder)continue;
  if(r[k]){reminder.time=r[k];delete reminder.unset}
  else if(r[k]===''){reminder.unset=true;reminder.on=false}
 }
 if(!coachOptions().some(r=>r.on)){p.dialogue=false;p.coachAI=false}
 let m=p.messages.find(x=>x.id===r.proposalId);if(m)delete m.profile;
 if(p.autoPlan)recalculate();done('Профиль сохранён')
}
function guide(i=0){
 let steps=[
 ['home','Начни с главной','Нажми «Собрать с Рифом», выбери интересы и время. В меню трекеров настрой, что видеть каждый день.'],
 ['calendar','План на день','Выбери урок Duolingo по настроению или добавь проект. Отметь урок вручную после возврата. Риф напомнит, если Android разрешает уведомления.'],
 ['food','Калории и корзина','Отправь «БЖУ 30/10/40» в чат для расчёта. В «Питании» есть меню на день. Блюда попадут в дневник только после проверки.'],
 ['book','Заметки под рукой','В «Дневнике» собраны события дня. Добавь личную заметку, укажи время напоминания. Поиск работает по всем дням.'],
 ['wave','Разговор с Рифом','Нажми «Поговорить». Подключения находятся в профиле. Укажи ключ OpenAI для диктовки и выбери модель для переписки. Перед отправкой проверь данные.']
 ];
 let [k,title,info]=steps[i];
 sheet('Знакомство · '+(i+1)+' / '+steps.length,track(i+1,steps.length)+badge(k)+`<h2>${title}</h2><p>${info}</p>`+
 `<div class="row">${i?btn('guide:'+(i-1),'Назад','flex'):btn('hide','Пропустить','flex')}${i===4?btn('hide','Готово','action flex'):btn('guide:'+(i+1),'Дальше','action flex')}</div>`+btn('demo','Демо для скриншота','outline full')+note('В демо видны вымышленные записи. Не вводи личные данные.'))
}
function firstGuide(){
 offerTour()
}
function profileDraft(){
 if(!Ritm.connected(p.id))return settings();
 promptChat('Настрой мой профиль. Мои цели и показатели: ');
 $('draft')?.focus()
}
