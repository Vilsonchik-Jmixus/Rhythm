'use strict';
const eventKinds=['vape','smoke','drink','alcohol','walk','workout','steps','eng','dev','sleep','cleanVape','cleanDrink','cleanSmoke','cleanAlcohol','clarify','water','craving','math','chess','music','coffee','duo','askSmoke','food'];
function quantity(n,unit){
 let forms={sessions:['сеанс','сеанса','сеансов'],cans:['банка','банки','банок'],puffs:['затяжка','затяжки','затяжек'],cigs:['сигарета','сигареты','сигарет'],servings:['эпизод','эпизода','эпизодов']}[unit];
 return fmt(n)+' '+(forms?forms[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2]:'мл')
}
function duration(text){
 if(/полтора часа/.test(text))return 90;
 if(/полчаса/.test(text))return 30;
 let h=text.match(/(\d+(?:[.,]\d+)?)\s*ч(?:ас[а-я]*)?(?![а-я])/),m=text.match(/(\d+)\s*мин/);
 return Math.round((h?+h[1].replace(',','.')*60:/(?:^|\s)час(?:а)?(?![а-я])/.test(text)&&!/\d+\s*час/.test(text)?60:0)+(m?+m[1]:0))
}
function parseText(text){
 let s=text.toLowerCase().replace(/ё/g,'е').trim();
 if(!s||/[?«»“”"]|(?:^|\s)(?:он|она|друг|брат|врач|мысли|когда|сколько|можно|если|чтобы|буду|хочу|хочется|хотел|мог|нужно|надо|может|собираюсь|завтра|планирую|почти|расскажи|например|допустим|представь|позавчера|отмени|ошибся|запиши не|прошл\w*|походил бы|не уверен)(?![а-я])|(?:^|\s)бы(?:\s|$)|не только|не помню|кажется|не пил ли|не курил ли|покурил ли|ты покурил|ты выпил|он сегодня|часа назад|час назад|дней назад|неделю назад|не стал|не смог|месяц назад|на прошл|съел|поел|завтрак|ужин|обедал/.test(s))return [];
 let when='selected',out=[];
 s=s.replace(/(\d)\s+(\d{3})\s*шаг/g,'$1$2 шаг').replace(/полтора часа/g,'90 минут').replace(/(^|\s)(?:два|две)(?=\s)/g,'$12').replace(/(^|\s)три(?=\s)/g,'$13');
 for(let line of s.split(/[,;!.\n]+(?!\d)|\s+(?:и|а|но|затем|потом)\s+(?!(?:\d+ )?мин)/)){
  let t=line.trim();if(!t)continue;
  if(t.includes('вчера'))when='yesterday';else if(t.includes('сегодня'))when='today';
  let neg=/(^|\s)(?:не|ни|без)(?:\s|$)/.test(t);
  let wall=t.match(/(?:^|\s)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
  let add=(type,amount=0,unit='',detail='')=>out.push({type,amount,when,unit,detail,time:wall?wall[1].padStart(2,'0')+':'+wall[2]:''});
  if(!neg&&/кофе|капучино|латте|эспрессо/.test(t)&&/пил|взял|чашк/.test(t)){
   const cups=+(t.match(/(\d+)\s*(?:чаш|порци|кофе)/)?.[1]||1);
   if(cups>0&&cups<=50)add('coffee',cups)
  }
  if(!neg&&/дуолинг|duolingo|урок|занима|изучал|шахмат|музык/.test(t)&&/прош[её]л|прошла|закончил|занимал|учил|изучал|выполнил|сыграл|поиграл|сделал/.test(t)){
   const topic=lessonTopic(t)||(t.includes('дуолинг')||t.includes('duolingo')?'duo':'');
   if(topic)add(topic,duration(t));
   if(topic||/прош[её]л|прошла/.test(t))continue
  }
  let minutes=duration(t),steps=t.match(/(\d+)\s*(тыс(?:яч[аи]?)?|к)?\s*шаг/);
  if(steps&&!neg)add('steps',+steps[1]*(steps[2]?1000:1));
  if(/(?:^|\s)(?:(?:по|вы|за|про|с)?курил[аи]?|(?:по|за)?парил[аи]?|затянул(?:ся|ась)|сделал[а]? \d+ затяж|использовал[а]? вейп)(?![а-я])/.test(t)||/без (?:вейпа|сигарет)|\d+\s*(?:затяж|мл жидк)/.test(t)){
   let smoke=/сигарет|табак/.test(t)&&!/электрон|вейп|однораз|подик|затяж/.test(t),q=t.match(/(\d+(?:[.,]\d+)?)\s*(затяж|раз|сеанс|мл|сигарет)/);
   if(neg&&/не (?:курил|парил)|без (?:вейпа|сигарет)/.test(t))add(smoke?'cleanSmoke':'cleanVape');
   else if(!neg&&q&&+q[1].replace(',','.')===0)continue;
   else if(!neg&&!smoke&&!/вейп|парил|затяж|затянул|подик|мл жидк|электрон|однораз/.test(t))add('askSmoke',q?+q[1].replace(',','.'):1);
   else if(!neg)add(smoke?'smoke':'vape',q?+q[1].replace(',','.'):1,smoke?'cigs':q?.[2]==='затяж'?'puffs':q?.[2]==='мл'?'ml':'sessions')
  }
  if(/(?:^|\s)(?:выпил[аи]?|пил[аи]?|попил[аи]?|без энергетик|без алкогол)(?![а-я])/.test(t)){
   let n=+(t.match(/(\d+)\s*(?:банк|банок|энергетик|бутыл|бокал|порци)/)?.[1]||1);
   if(n===0&&!neg)continue;
   if(/энергетик|ред бул|red bull|адреналин раш/.test(t))add(neg?'cleanDrink':'drink',n,'cans');
   else if(/алкогол|пив[аоу]|вино|вина|водк|виски|шампанск|коньяк|сидр/.test(t))add(neg?'cleanAlcohol':'alcohol',n,'servings');
   else if(!neg&&/вод[ыу]/.test(t)&&/\d+\s*мл/.test(t))add('water',+t.match(/(\d+)\s*мл/)[1]);
   else if(!neg&&/^(?:я |сегодня |вчера |утром |вечером |уже |немного |вот |просто |сейчас )*(?:выпил[а]?|пил[а]?)$/.test(t))add('clarify')
  }
  if(neg)continue;
  if(/(?:^|\s)(?:(?:по|про|на)?ходил[а]?|(?:по)?гулял[а]?|прош(?:ел|ла)|сходил[а]? на прогулку|была прогулка)(?![а-я])/.test(t)&&!/(?:в зал|на тренировк|к врачу|в магазин|по делам|прошел тест|прошел курс|урок|шахмат|музык|дуолинг|duolingo)/.test(t)&&(!steps||minutes))add('walk',minutes);
  else if(/(?:^|\s)(?:тренировался|тренировалась|потренировался|потренировалась|(?:с)?ходил[а]? (?:в зал|на тренировку)|был[а]? в зале|была тренировка|сделал[а]? тренировку|побегал[а]?|бегал[а]?)(?![а-я])/.test(t))add('workout',minutes,'',/бегал/.test(t)?'Бег':'Тренировка');
  if(/(?:занимал|учил|изучал|кодил|практиковал|писал код)/.test(t)&&minutes){
   if(/английск|english/.test(t))add('eng',minutes);
   else if(/код|программ|python|javascript/.test(t))add('dev',minutes)
  }
  if(/(?:^|\s)(?:спал[а]?|проспал[а]?|поспал[а]?)(?![а-я])/.test(t)&&minutes)add('sleep',minutes);
 }
 return out
}
function applyEvents(items,sourceDate){
 let changes=[],labels=[];
 for(let a of items.slice(0,14)){
  if(!eventKinds.includes(a.type)||choiceEvents.includes(a.type)||!Number.isFinite(a.amount)||a.amount<0||a.amount>200000)continue;
  let s=a.logDay||(a.when==='today'?today():a.when==='yesterday'?shift(today(),-1):sourceDate);
  if(!validDate(s)||s>today()||s===today()&&a.time>secondsNow())continue;
  let d=day(s),type=a.type,x=a.amount,label='',change={s,type,id:uid()};
  let k=type.startsWith('clean')?type.slice(5).toLowerCase():type==='craving'?'vape':type;
  if(Object.hasOwnProperty.call(kinds,k)){
   if(!type.startsWith('clean')&&type!=='craving'&&(!x||!(k==='vape'&&a.unit==='ml')&&!Number.isInteger(x)))continue;
   let h=ensureHabit(k);change.h=h?.id;change.prev=h?d.habits[h.id]:null;
   if(type.startsWith('clean')){
    if(!h||consumed(d,k)||d.habits[h.id]==='yes')continue;
    d.habits[h.id]='yes';label=h.name
   }else{
    let unit=k==='vape'&&['puffs','sessions','ml'].includes(a.unit)?a.unit:k==='vape'?'sessions':modeKey(k);
    if(type==='craving'){label='Тяга к вейпу';x=0;change.h=null}
    else{if(!x||unit!=='ml'&&!Number.isInteger(x))continue;label=kinds[k]+' · '+quantity(x,unit)}
    let at=s+'T'+(a.time||secondsNow());
    recordHabitEntry(d,{id:change.id,at,kind:k,unit,n:x,note:'Из чата',paid:0,urge:type==='craving'?'есть':0},h)
   }
   }else if(type==='coffee'){
   if(!Number.isInteger(x)||x<=0||x>50)continue;
   change.ids=[];d.coffee??=[];
   for(let i=0;i<x;i++){const id=uid();change.ids.push(id);d.coffee.push({id,time:a.time||secondsNow()})}
   label='Кофе · '+x+' '+plural(x,['чашка','чашки','чашек'])
  }else if(type==='food'){
   if(x<=0||x>30000)continue;
   change.revision=uid();
   d.food.push({id:change.id,revision:change.revision,title:String(a.detail||'Еда').slice(0,100),time:a.time||secondsNow(),meal:mealNow(a.time),k:x,m0:null,m1:null,m2:null,origin:'Из чата'});
   label=(a.detail||'Еда')+' · '+fmt(x)+' ккал'
  }else if(type==='walk'||type==='workout'){
   if(x>1440)continue;
   label=type==='walk'?'Прогулка':String(a.detail||'Тренировка').slice(0,70);
   d.moves.push({id:change.id,title:label,minutes:x,time:a.time||secondsNow(),info:'Из чата'});
   label+=x?' · '+fmt(x)+' мин':' · без длительности'
  }else{
   if(!x||(['dev','eng','math','chess','music','sleep'].includes(type)&&x>1440))continue;
   let target=['dev','eng','math','chess','music'].includes(type)?d.study:d;
   if(target===d.study){
    if(courseMins(d)+x>1440)continue;
    (d.lessons??=[]).push({topic:type,amount:x,source:'chat',id:change.id,time:a.time||secondsNow(),at:Date.now()})
   }
   if(type==='sleep')d.sleepTime=a.time||secondsNow();
   change.prev=target[type]??null;
   change.after=type==='sleep'?Math.round(x/6)/10:type==='steps'?x:(+target[type]||0)+x;
   target[type]=change.after;
   label=({dev:'Программирование',eng:'Английский',math:'Математика',chess:'Шахматы',music:'Музыка',steps:'Шаги за день',sleep:'Сон',water:'Вода'})[type]+' · '+fmt(type==='sleep'?change.after:x)+({sleep:' ч',steps:'',water:' мл'}[type]||' мин')
  }
  changes.push(change);labels.push((s!==sourceDate?stamp(s)+' · ':'')+label)
 }
 return {changes,labels}
}
function revisedFoodChange(a){
 if(a.type!=='food')return false;
 const current=getDay(a.s).food?.find(x=>x.id===a.id);
 return current&&(!a.revision||a.revision!==current.revision)
}
function undoEvents(id){
 let m=p.messages.find(m=>m.id===id&&m.date===date);if(!m?.changes?.length)return;
 const revised=m.changes.filter(revisedFoodChange);
 if(revised.length){
  const keep='Блюдо могло измениться в дневнике. Оставлю его как есть.';
  if(revised.length===m.changes.length)return toast(keep);
  if(!confirm(keep+' Отменить только остальные записи?'))return
 }
 for(let a of m.changes.slice().reverse()){
  if(revised.includes(a))continue;
  let d=day(a.s);
  if(a.type==='lessonReport'){
   if(!undoLessonReport(a))return toast('Урок изменён позднее. Проверь его в плане.')
  }else if(a.type==='duration'){let item=d.moves.find(x=>x.id===a.id);if(item&&item.minutes===a.after)item.minutes=a.prev}
  else if(a.type==='coffee')d.coffee=(d.coffee||[]).filter(x=>!a.ids.includes(x.id));
  else if(a.type==='food'){
   if(!a.priorFood)d.food=d.food.filter(x=>x.id!==a.id);
   else {
    const index=d.food.findIndex(x=>x.id===a.id);
    if(index>=0&&a.priorFood.id===a.id)d.food[index]=a.priorFood
   }
  }
  else if(a.type==='walk'||a.type==='workout')d.moves=d.moves.filter(v=>v.id!==a.id);
  else if(a.after!=null){
   let t=['dev','eng','math','chess','music'].includes(a.type)?d.study:d;
   if(t===d.study){
    const entry=d.lessons?.find(x=>x.id===a.id);
    if(!entry)continue;
    d.lessons=d.lessons.filter(x=>x!==entry);
    const remaining=Math.max(0,Number(t[a.type]||0)-entry.amount);
    if(!remaining&&a.prev==null)delete t[a.type];else t[a.type]=remaining
   }else if(t[a.type]===a.after){if(a.prev==null)delete t[a.type];else t[a.type]=a.prev}
  }else if(Object.hasOwn(kinds,a.type)||a.type==='craving'){
   removeHabitEntry(d,a.id,true,a)
  }else{
   d.uses=(d.uses||[]).filter(v=>v.id!==a.id);
   if(a.h){
    let k=p.habits.find(h=>h.id===a.h)?.tag;
    if(consumed(d,k))d.habits[a.h]='no';
    else if(a.prev==null)delete d.habits[a.h];else d.habits[a.h]=a.prev
   }
  }
 }
 m.changes=[];m.logged=revised.length?'Отменено частично · блюдо сохранено':'Отменено';done(m.logged)
}
function localEntry(text,items){
 let q=items.find(a=>a.type==='clarify'),r=applyEvents(items,date);
 if(!q&&!r.changes.length)return toast('Проверь дату, отметки и количество');
 let prev=p.messages[p.messages.length-1];if(prev?.question)delete prev.question;
 let msg={id:uid(),date,text:q?'Что именно ты выпил?':'',logged:r.labels.join('\n'),changes:r.changes};
 if(q)msg.question=q.when;
 p.messages.push({mine:true,date,text,local:true},msg);draft='';done();jump()
}
function sendOrLog(){
 if(pending)return toast('Дождись ответа');
 if(attachment||medical||p.noLocal||/профил/i.test(draft))return prepare();
 let text=draft.trim(),last=p.messages.slice().reverse().find(m=>m.date===date),lower=text.toLowerCase();
 if(/^(?:отмени|отмена|отмени последнюю запись)[.!]?$/i.test(text)){
  draft='';transcript=false;
  if($('draft')){$('draft').value='';resizeDraft();route()}
  if(!last?.changes?.length)return localCoach(text,'На выбранный день нет последней записи для отмены. Если нужна предыдущая запись, найди её в переписке и нажми «Отменить запись».');
  return undoEvents(last.id)
 }
 if(last?.date===date&&last.question&&/^(?:энергетик|алкоголь|пиво|вино|воду|вода|виски)(?:\s|$)/i.test(text)){
  let answer=parseText('выпил '+text);if(answer.length)return localEntry(text,answer.map(x=>({...x,when:last.question})))
 }
 if(last?.date===date&&last?.changes?.length&&/^(?:примерно |около |это заняло )?(?:[\d.,]+\s*(?:мин(?:ут[ыау]?)?|ч(?:ас[а-я]*)?)|полчаса|час)[.!]?$/i.test(text)){
 let change=last.changes.slice().reverse().find(a=>a.type==='walk'||a.type==='workout'),move=change&&day(change.s).moves.find(x=>x.id===change.id),min=duration(lower);
 if(move&&min>0&&min<=1440){
 let old=move.minutes;move.minutes=min;last.logged=last.logged.replace(move.title+(old?' · '+fmt(old)+' мин':' · без длительности'),move.title+' · '+min+' мин');
 p.messages.push({date,mine:true,text,local:true},{id:uid(),date,text:'Уточнил длительность · '+min+' мин',changes:[{type:'duration',s:change.s,id:change.id,prev:old,after:min}]});draft='';done();jump();return
 }}
 let items=parseText(text);
 if(!items.length)return prepare();
 if(last?.date===date&&last.changes?.length&&p.messages[p.messages.length-2]?.text===text&&!confirm('Такая запись только что была. Записать ещё раз?'))return;
 showReview(text,items)
}
function receipt(m){
 return (m.urgePrompt?btn('vapeUrge','Оценить тягу','full outline'):'')+(m.logged?`<div class="receipt">${esc(m.logged)}</div>`:'')+
 (m.changes?.some(revisedFoodChange)?note('Блюдо могло измениться в дневнике. При отмене оставлю его как есть.'):'')+
 (m.changes?.some(a=>!revisedFoodChange(a))?btn('undoLog:'+m.id,'Отменить запись','ghost full'):'')+
 (m.question?`<div class="pills">${btn('drinkAnswer:'+m.id+':drink','Энергетик')}${btn('drinkAnswer:'+m.id+':alcohol','Алкоголь')}${btn('drinkAnswer:'+m.id+':other','Другое')}</div>`:'')
}


let autoReply=null;
function coaching(){schedulePanel()}
function brief(type){
 let d=day(today()),eng=d.study.eng||0,dev=d.study.dev||0,minutes=sum(d.moves,'minutes'),n=p.habits.filter(h=>d.habits[h.id]==='yes').length;
 let period=type===8?'утро':type===9?'день':'вечер';
 const next=nextTask(today()),studied=courseMins(d);
 const prompt=next?'В плане «'+taskTitle(next)+'» в '+next.time+'. Оставим как есть или изменим?':studied?'В журнале '+fmt(studied)+' мин учёбы. Как тебе сегодняшнее занятие?':'Какой предмет сегодня по настроению? Можем выбрать урок Duolingo или поработать над проектом.';
 let message=type===8?'Доброе утро! '+(next?prompt:'Сколько у тебя сегодня времени и сил? Подберём один небольшой шаг.'):type===9?prompt:`Давай подведём итоги. Учёба · ${courseMins(d)} мин, движение · ${minutes} мин. Чем ты сегодня доволен?`;
 if(type===9&&p.topic==='walk')message='Как насчёт перерыва на прогулку? Если уже гулял, сколько минут записать?';
 if(type===9&&p.topic==='mood')message='Как ты себя сейчас чувствуешь? Хочешь отметить настроение?';
 return {message,summary:{period,topic:p.topic||'study',eng,dev,minutes,completed:n}}
}
function initiate(type,manual=false){
 if(!p||!isToday()||!$('shade').hidden||pending||draft||attachment||document.hidden)return;
 let key=today()+'-'+type;
 p.initiated??={};
 if(!manual&&p.initiated[key])return;
 let b=brief(type),msg={id:uid(),date,text:b.message,coach:type};
 if(!manual)p.initiated[key]=true;
 p.messages.push(msg);if(tab!=='chat')p.unreadCoach=true;save();if(tab==='chat')render();else if(tab==='today'){
  const prompt=document.querySelector('.greeting [data-act="go:chat"]');
  if(prompt)prompt.innerHTML='Риф написал'+ic('arrow')
 }
 if(manual||tab==='chat')jump();
 if(!manual&&p.coachAI&&Ritm.connected(p.id)&&!autoReply){
 autoReply={id:p.id,token:uid(),msg};
 apiAsk(p.id,autoReply.token,{model:'gpt-5.4-mini',store:false,reasoning:{effort:'low'},max_output_tokens:500,instructions:'Начни короткий тёплый диалог по-русски одним конкретным вопросом, до 220 символов. Утром помоги спланировать день, днём спроси о выбранной теме topic (walk прогулка, mood настроение, study учёба), вечером подвести итог. Данные eng, dev и minutes — это отмеченные минуты английского, программирования и движения, completed — число привычек. Ноль означает нет записи. Не ставь оценок.',input:JSON.stringify(b.summary)})
 }
}
function autoResponse(token,text){
 if(!autoReply||autoReply.token!==token)return false;
 let q=autoReply;autoReply=null;
 if(text&&q.id===p?.id&&p.coachAI&&p.messages.includes(q.msg)){q.msg.text=text;save();if(tab==='chat'&&!draft)render()}
 return true
}
function checkCoach(){if(needsSetup()||tour||planner||!$('writeProblem')?.hidden)return;
 if(!p||!isToday()||!p.dialogue||document.hidden||!$('shade').hidden||(typeof Ritm.active==='function'&&!Ritm.active()))return;
 let d=new Date(),now=d.toTimeString().slice(0,5);
 if(inQuiet(now))return;
 let r=p.reminders.filter(r=>[4,8,9].includes(r.type)&&r.on&&r.days.includes(String(d.getDay()||7))&&r.time<=now&&!inQuiet(r.time)).sort((a,b)=>b.time.localeCompare(a.time))[0];
 if(!r||(r.type===9&&skipNoon())||new Date()-new Date(today()+'T'+r.time)>10800000)return;
 initiate(r.type)
}
function chooseDrink(id,k){
 let m=p.messages.find(x=>x.id===id);
 if(!m?.question)return;
 let when=m.question;delete m.question;
 if(k==='other'){m.text='Уточни напиток и количество, например «Выпил 250 мл воды».';done();return}
 localEntry(kinds[k],[{type:k,when,amount:1}])
}
function coachAct(act,id,n){
 switch(act){
 case 'vapeUrge':quitMode='vape';extraClick('urge');break;
 case 'undoLog':undoEvents(id);break;
 case 'drinkAnswer':chooseDrink(id,n);break;
 case 'coaching':coaching();break;
 case 'coachOn':case 'coachOff':
 p.dialogue=act==='coachOn';
 for(let r of p.reminders)if([4,8,9].includes(r.type)){r.on=p.dialogue;if(!r.days)r.days='1234567'}
 if(!p.dialogue)p.coachAI=false;
 save();coaching();if(p.dialogue&&!Ritm.allowed())Ritm.permit();break;
 case 'toggleGPT':
 if(!p.coachAI&&!Ritm.connected(p.id))return toast('Сначала добавь ключ в профиле');
 p.coachAI=!p.coachAI;save();coaching();break;
 case 'demoCoach':if(draft||attachment||pending)return toast('Заверши текущий запрос или черновик');date=today();go('chat');initiate(new Date().getHours()<12?8:new Date().getHours()<19?9:4,true);break;
 case 'localAuto':p.noLocal=!p.noLocal;save();settings();break;
 case 'replyCoach':promptChat('Давай вместе составим план с учётом времени. У меня сегодня есть ');break;
 }
}
setInterval(checkCoach,30000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkCoach()});
window.resumed=()=>{resumeDay();offerTour();checkCoach();if(p?.autoBalance)refreshBalance(true);if(p?.autoWatch)readWatch(today(),true)};
