'use strict';
const kinds={vape:'Вейп',smoke:'Сигареты',drink:'Энергетики',alcohol:'Алкоголь'},units={sessions:'сеансов',puffs:'затяжек',ml:'мл',cigs:'сигарет',cans:'банок',servings:'эпизодов'},
 modeKey=k=>k==='vape'?(p.vapeMode||'sessions'):k==='drink'?'cans':k==='alcohol'?'servings':'cigs',
 habitBy=k=>p.habits.find(h=>h.tag===k),
 validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&iso(new Date(s+'T12:00'))===s,
 dates=()=>Object.keys(p.days).filter(s=>s<=date).sort(),
 timestamp=()=>date+'T'+new Date().toTimeString().slice(0,5),
 navButton=(a,k,t)=>btn(a,ic(k)+`<span>${t}</span>`,'tile'),
 sleepOf=d=>d.sleep!==''&&d.sleep!=null?+d.sleep:d.watch?.sleep,
 stepsOf=d=>d.steps??d.watch?.steps??0,
 training=d=>d.moves?.length?sum(d.moves,'minutes'):d.watch?.minutes||0,
 courseMins=d=>Object.values(d.study||{}).reduce((a,b)=>a+b,0);
function upgrade(u){
 upgradeRhythm(u);
 for(let [tag,name] of Object.entries({vape:'Без вейпа',smoke:'Без сигарет',drink:'Без энергетиков',alcohol:'Без алкоголя'})){
  let h=u.habits.find(h=>h.name===name);if(h)h.tag=tag;
  if(!u.v2&&!h&&['alcohol','vape'].includes(tag))u.habits.unshift({name,id:uid(),tag})
 }
 if(!u.v2){
  for(let [type,time,days] of [[8,'08:30','1234567'],[9,'14:00','1234567'],[10,'10:00','7']])u.reminders.push({type,time,days,on:false});
  u.habits.sort((a,b)=>(b.tag==='vape')-(a.tag==='vape'));u.v2=1
 }
 u.bases??={};u.cards??={};u.badges??=[];u.ledger??={};
}
function sections(){
 return `<div class="tiles">${navButton('year','bars','Мой год')}${navButton('quit:vape','goals','Вейп')}${navButton('learn','book','Обучение')}${navButton('body','sport','Прогресс')}${navButton('mood','heart' in paths?'heart':'health','Эмоции')}${navButton('sync','clock','Часы')}</div>`
}
let quitMode='vape',photoToken='',syncReq=null,photoCompare=[],currentWord=0;
const events=(d,k)=>(d.uses||[]).filter(x=>x.kind===k),consumed=(d,k)=>events(d,k).some(e=>e.n>0),
 cleanDay=(d,k)=>d.habits?.[habitBy(k)?.id]==='yes'&&!consumed(d,k);
function streak(test,broken=()=>false){
 let end=date;if(isToday()&&!test(getDay(end))&&!broken(getDay(end)))end=shift(end,-1);
 let count=0;while(p.days[end]&&test(p.days[end])){count++;end=shift(end,-1)}return count
}
function money(k){
 let unit=modeKey(k),b=p.bases[unit]||{},covered=dates().filter(s=>cleanDay(getDay(s),k)||events(getDay(s),k).some(e=>e.unit===unit&&e.n>0));
 let logged=covered.flatMap(s=>events(getDay(s),k)).filter(e=>e.unit===unit);
 let saved=(b.normal||0)*covered.length-sum(logged,'n');
 return {saved,days:covered.length,cash:saved*(b.price||0)/(b.normal||1),spent:sum(dates().flatMap(s=>events(getDay(s),k)),'paid')}
}
function quit(k){
 quitMode=k;
 let d=day(),unit=modeKey(k),b=p.bases[unit]||{},stats=money(k),items=events(d,k),entries=dates().flatMap(s=>events(p.days[s],k)).filter(e=>e.n>0).sort((a,b)=>b.at.localeCompare(a.at)),last=entries[0]?.at,
 count=streak(d=>cleanDay(d,k),d=>consumed(d,k)||d.habits?.[habitBy(k)?.id]==='no'),elapsed=last?Math.floor(((isToday()?Date.now():+new Date(date+'T23:59'))-new Date(last))/60000):null;
 sheet('Привычки · '+stamp(date),`<div class="groupTitle">Что отслеживаем</div><div class="pills habitsMenu">${Object.keys(kinds).map(key=>btn('quit:'+key,kinds[key],key===k?'selected':'')).join('')}</div>`+
 (k==='vape'?`<div class="unitPanel"><div class="groupTitle">Как считать вейп</div><div class="pills unitsMenu">${['sessions','puffs','ml'].map((u,i)=>btn('unit:'+u,['Сеансы','Затяжки','мл'][i],u===unit?'selected':'')).join('')}</div><small>Каждая единица считается отдельно.</small></div>`:'')+
 `<div class="hero">${note('За день · '+units[unit])}<div class="big">${fmt(sum(items.filter(e=>e.unit===unit),'n'))}</div>${note([...new Set(items.filter(x=>x.n>0&&x.unit!==unit).map(x=>x.unit))].map(u=>'Ещё · '+quantity(sum(items.filter(x=>x.unit===u),'n'),u)).join(' · '))}${note('Дней подряд без употребления · '+count)}${last?note('От последней записи · '+Math.max(0,Math.floor(elapsed/1440))+' дн. '+Math.max(0,Math.floor(elapsed/60)%24)+' ч '+Math.max(0,elapsed%60)+' мин'):note('Последнее употребление ещё не отмечено')}</div>`+
 `<div class="row">${btn('one','+ '+(unit==='ml'?'0,1 мл':'1'),'action flex')}${btn('consume','Подробнее','flex')}</div>`+
 (!consumed(d,k)&&habitBy(k)?btn('clean',cleanDay(d,k)?'✓ День без употребления':'Отметить день без употребления','full outline'):'')+
 btn('urge',k==='vape'?'Тянет парить':k==='drink'?'Хочется энергетик':k==='alcohol'?'Тяга к алкоголю':'Хочу закурить','full')+
 (items.length?'<h2>Записи дня</h2>':'')+
 items.slice().reverse().map(e=>row(e.n?'clock':'health',e.n?quantity(e.n,e.unit):e.urge?'Тяга · '+e.urge+(typeof e.urge==='number'?'/10':''):'Покупка',esc(e.at.slice(11))+' '+esc(e.note||'')+(e.paid?' · '+fmt(e.paid)+' ₽':''),icon('delUse:'+e.id,'x','Удалить'))).join('')+
 habitBreakdown(k)+
 `<h2>Статистика</h2>${note('Фактические расходы по записям · '+fmt(stats.spent)+' ₽')}`+
 (b.normal?`<b>${stats.saved>=0?'Меньше обычного':'Больше обычного'} · ${fmt(Math.abs(stats.saved))} ${units[unit]}</b>${note('Оценка экономии · '+fmt(stats.cash)+' ₽ за отмеченные дни ('+stats.days+'). Неполный день может исказить результат.')}`:'')+
 `<details><summary>Обычный расход до отказа</summary>${form('baseUsage',num('normal',units[unit]+' в день',b.normal,100000,.1)+num('price','Обычно трачу в день, ₽',b.price,100000))}</details>`+
 `<details><summary>История за 7 дней</summary>${Array.from({length:7},(_,i)=>{let s=shift(date,-i),x=events(getDay(s),k);return row('bars',stamp(s),[...new Set(x.filter(e=>e.n).map(e=>e.unit))].map(u=>fmt(sum(x.filter(e=>e.unit===u),'n'))+' '+units[u]).join(' · ')||(cleanDay(getDay(s),k)?'Без употребления':'Нет данных'),`Тяга ${x.filter(e=>e.urge).length}`)}).join('')}</details>`)
}
function logUse(n,note='',paid=0,urge=0,at=timestamp()){
 let d=day(),h=habitBy(quitMode);
 (d.uses??=[]).push({id:uid(),kind:quitMode,unit:modeKey(quitMode),n,note,paid,urge,at});
 if(n&&h)d.habits[h.id]='no';
 save();render();quit(quitMode)
}
function promptChat(text,healthMode=false){
 if((draft||attachment)&&!confirm('Заменить черновик и убрать вложение?'))return;
 coachDraft=false;draft=text;medical=healthMode;attachment=selection='';go('chat');jump()
}
function points(d){
 let result=[Math.min(50,Math.round(training(d)/2)+Math.floor(stepsOf(d)/1000)),Math.min(60,Math.floor(d.study?.eng||0)),Math.min(60,Math.floor(d.study?.dev||0)),Object.values(d.habits||{}).filter(v=>v==='yes').length*5+(d.mood?5:0),Math.min(40,Math.floor(Object.entries(d.study||{}).reduce((t,[k,v])=>t+(['dev','eng'].includes(k)?0:v),0)))+(d.quiz?10:0)+(d.task?10:0)];
 return result
}
function earn(){
 if(!p?.v2)return;
 for(let s of Object.keys(p.days)){
  if(s>today())continue;
  let now=points(p.days[s]),old=p.ledger[s]||[];
  p.ledger[s]=now.map((v,i)=>Math.max(v,old[i]||0))
 }
 let all=Object.values(p.days),awards=['Первое занятие','10 часов учёбы','15 тренировок','Неделя без вейпа','Неделя без энергетиков','Первый тест','7 записей настроения'];
 let chain=k=>Object.keys(p.days).sort().some(s=>s<=today()&&Array.from({length:7},(_,i)=>getDay(shift(s,-i))).every(d=>cleanDay(d,k)));
 [all.some(d=>courseMins(d)>0),all.reduce((n,d)=>n+courseMins(d),0)>=600,all.flatMap(d=>d.moves).length>=15,chain('vape'),chain('drink'),all.some(d=>d.quiz),all.filter(d=>d.mood).length>=7].forEach((yes,i)=>{if(yes&&!p.badges.includes(awards[i]))p.badges.push(awards[i])})
}
function year(){
 earn();let start=shift(date,-364),ss=dates().filter(s=>s>=start),all=ss.map(getDay),xp=[0,0,0,0,0];
 for(let [s,v] of Object.entries(p.ledger))if(s<=date)v.forEach((x,i)=>xp[i]+=x);
 let total=xp.reduce((x,y)=>x+y,0),weights=all.filter(d=>d.weight).map(d=>d.weight),months=[];
 for(let i=11;i>=0;i--){let x=new Date(date+'T12:00');x.setDate(1);x.setMonth(x.getMonth()-i);months.push({t:x.toLocaleString('ru',{month:'short'}).slice(0,3),v:ss.filter(s=>s.startsWith(iso(x).slice(0,7))).reduce((n,s)=>n+courseMins(p.days[s]),0)})}
 sheet('Мой год',`<div class="hero"><div class="split"><h3>${esc(p.name)}</h3><b>Уровень ${1+Math.floor(total/500)}</b></div><div class="big">${fmt(total)} XP</div>${track(total%500,500)}${note(500-total%500+' XP до следующего уровня · за всё время')}</div>`+
 ['Движение','Английский','Программирование','Дисциплина','Саморазвитие'].map((l,i)=>`<div class="split item">${l}<strong>Ур. ${1+Math.floor(xp[i]/200)} · ${xp[i]}</strong></div>`).join('')+
 note('Баллы за движение, занятия, тесты, настроение и привычки. Учитывается лучший результат дня, без штрафов за пропуски.')+
 `<h2>Достижения</h2>`+(p.badges.map(t=>row('ok',esc(t),'Открыто')).join('')||note('Отметь первое занятие, чтобы получить награду.'))+
 `<h2>Последние 365 дней</h2>${note(start+' — '+date)}`+
 row('book','Учёба',fmt(all.reduce((n,d)=>n+courseMins(d),0)/60)+' ч')+row('sport','Движение',fmt(all.reduce((n,d)=>n+training(d),0))+' мин · '+fmt(all.reduce((n,d)=>n+stepsOf(d),0))+' шагов')+
 (weights.length?row('bars','Вес',fmt(weights[0])+' → '+fmt(weights[weights.length-1])+' кг'):'')+
 p.habits.map(h=>row('goals',esc(h.name),all.filter(d=>d.habits[h.id]==='yes').length+' дн. · серия '+streak(d=>d.habits?.[h.id]==='yes',d=>d.habits?.[h.id]==='no'))).join('')+
 `<h2>Учёба по месяцам · часы</h2>`+bars(months.slice(0,6).map(x=>({...x,v:x.v/60})))+bars(months.slice(6).map(x=>({...x,v:x.v/60}))))
}
function bars(a){
 let max=Math.max(.1,...a.map(x=>x.v));
 return `<div class="chart">${a.map(x=>`<div>${fmt(x.v)}<i style="height:${Math.max(2,85*x.v/max)}px"></i>${esc(x.t)}</div>`).join('')}</div>`
}


const vocab=[['habit','привычка'],['to improve','улучшать'],['effort','усилие'],['consistent','последовательный'],['to achieve','достигать'],['to avoid','избегать'],['progress','прогресс'],['challenge','испытание'],['to debug','отлаживать'],['requirement','требование'],['performance','производительность'],['solution','решение'],['to deploy','развёртывать'],['to learn','учиться'],['feature','функция'],['to explain','объяснять'],['strength','сила'],['choice','выбор'],['to focus','сосредоточиться'],['recovery','восстановление'],['schedule','расписание'],['to support','поддерживать'],['to compare','сравнивать'],['balance','равновесие'],['to explore','исследовать'],['to design','проектировать'],['deadline','крайний срок'],['feedback','обратная связь'],['to build','создавать'],['to review','повторять']];
const challenges=['Верни сумму чётных чисел в списке. Проверь пустой список.','Найди самое частое слово в строке без учёта регистра.','Удали дубликаты из массива с сохранением порядка.','Реализуй двоичный поиск и проверь крайние значения.','Сгруппируй записи дневника по датам.','Напиши функцию проверки сбалансированных скобок.','Найди непрерывную серию дней с занятиями.','Составь тесты калькулятора стоимости корзины со скидкой.','Реализуй очередь задач с тремя приоритетами.','Прочитай JSON с занятиями, обработай пропущенные поля и подсчитай минуты.'];
const projects=['Консольный список задач с сохранением в файл','Карточки для изучения слов с повторением','Дневник тренировок с фильтрами и графиками','Планировщик учёбы с тестами и документацией'];
function learn(){
 let d=day(),i=Math.floor(Date.parse(date)/86400000),n=((i%vocab.length)+vocab.length)%vocab.length;
 currentWord=n;
 let due=vocab.map((v,j)=>j).filter(j=>p.cards[j]?.next<=date),task=challenges[Math.abs(i)%challenges.length],level=p.level||'A2',lang=p.language||'Python';
 sheet('Обучение',`<div class="hero">${note('Слово дня · '+stamp(date))}<div class="big">${vocab[n][0]}</div>${note(vocab[n][1])}
 ${btn('quiz:'+n,d.quiz?'Повторить тест':'Мини-тест','action full')}${btn('review','К повторению · '+due.length,'outline full')}</div>`+
 note('Правильных ответов с первой попытки · '+dates().filter(s=>getDay(s).quiz==='ok').length+' из '+dates().filter(s=>getDay(s).quiz).length)+
 btn('practice','Диалог на английском · '+esc(level),'full')+btn('program','Мой учебный план с ИИ','full')+
 `<h2>Задача дня · ${esc(lang)}</h2><p>${esc(task)}</p>`+
 form('solution',`<label>Твоё решение<textarea rows="5" name="code" spellcheck="false" maxlength=3000 required>${esc(d.code)}</textarea></label>`,'Сохранить решение')+
 (d.code?btn('reviewCode','Проверить с ИИ и разобрать ошибки','outline full')+btn('codeTask',d.task?'✓ Выполнено':'Отметить выполнение','full'):'')+
 `<h2>Учебные проекты</h2>`+projects.map((t,j)=>row('code',t,p.projects?.[j]?'Готово':'В планах',btn('project:'+j,p.projects?.[j]?ic('ok'):ic('plus'),'icon'))).join('')+
 `<details><summary>Уровень и язык программирования</summary>${form('learning',fld('level','Английский',level,'text','required maxlength=15')+fld('language','Программирование',lang,'text','required maxlength=32'))}</details>`+
 note('Время отмечай в «Целях». Для диалога с продолжением включай отправку контекста перед запросом.'))
}
function quiz(n){
 currentWord=n;
 sheet('Выбери перевод',`<div class="big">${vocab[n][0]}</div>`+[n,(n+7)%vocab.length,(n+13)%vocab.length].sort((a,b)=>vocab[a][1].localeCompare(vocab[b][1])).map(j=>btn('guess:'+j,vocab[j][1],'full')).join(''))
}
function mood(){
 let d=day(),m=d.mood||{},all=dates().filter(s=>s>=shift(date,-29)&&getDay(s).mood),mean=(key,test)=>{let a=all.map(getDay).filter(test);return a.length?fmt(a.reduce((n,d)=>n+d.mood[key],0)/a.length)+' ('+a.length+' дн.)':'—'},
 withSleep=all.map(getDay).filter(d=>sleepOf(d)!=null),avg=withSleep.length?withSleep.reduce((s,d)=>s+sleepOf(d),0)/withSleep.length:0;
 sheet('Эмоции · '+stamp(date),form('moodForm',note('По шкале от 1 до 10')+`<div class="row">${num('feel','Настроение',m.feel,10,1)}${num('stress','Стресс',m.stress,10,1)}${num('energy','Энергия',m.energy,10,1)}</div>`+
 `<label>Личный дневник<textarea name="journal" rows=4 maxlength=3000>${esc(m.journal)}</textarea></label><label>Для встречи с психологом<textarea name="therapy" rows=3 maxlength=2000>${esc(m.therapy)}</textarea></label>`)+
 note('Эти заметки не передаются в чат.')+
 `<h2>Настроение за 30 дней</h2>`+(all.length?bars(all.slice(-7).map(s=>({v:p.days[s].mood.feel,t:s.slice(5)})))+note('До 7 последних оценок. Сравнения ниже показывают среднее настроение и число записанных дней, без вывода о причинах.')+
 (withSleep.length>1?row('clock','Сон ≥ своего среднего ('+fmt(avg)+' ч)',mean('feel',d=>sleepOf(d)>=avg))+row('clock','Сон ниже среднего',mean('feel',d=>sleepOf(d)!=null&&sleepOf(d)<avg)):'')+
 row('sport','Дни с тренировкой',mean('feel',d=>training(d)>0))+row('sport','Без записи тренировки',mean('feel',d=>!training(d)))+
 row('goals','Без вейпа',mean('feel',d=>cleanDay(d,'vape')))+row('goals','С вейпом',mean('feel',d=>consumed(d,'vape')))+
 `<h2>Заметки для психолога</h2>`+all.slice().reverse().filter(s=>getDay(s).mood.therapy).map(s=>`<p><b>${stamp(s)}</b> ${esc(getDay(s).mood.therapy)}</p>`).join(''):note('Здесь появятся сравнения после первых записей.')))
}
function body(){
 let d=day(),a=dates(),m=d.body||{},photos=a.filter(s=>getDay(s).snap),arr=a.filter(s=>getDay(s).body?.lift>0);
 let exercises=[...new Set(arr.map(s=>getDay(s).body.exercise))];
 let options=photos.map(s=>`<option>${s}</option>`).join('');
 sheet('Трансформация',note('Выбранный день · '+date)+form('measures',num('weight','Вес, кг',d.weight,500,10,'')+`<div class="row">${['Талия','Грудь','Рука'].map((v,i)=>num('a'+i,v+', см',m['a'+i],400,1,'')).join('')}</div>`+
 fld('exercise','Силовое упражнение',m.exercise,'text','maxlength=50 placeholder="Жим лёжа"')+num('lift','Рабочий вес, кг',m.lift,1000,0,'')+num('reps','Повторы',m.reps,999,1,''))+
 `<h2>Личные фото</h2>${note('Один снимок на дату. Хранится зашифрованным, не отправляется в чат. Исходник из галереи остаётся там.')}`+
 btn('progressPic','Выбрать фото за '+stamp(date),'full outline')+(d.snap?btn('erasePic','Удалить снимок из дневника','ghost full'):'')+
 (photos.length?`<div class="row"><label>До<select id="leftPic">${options}</select></label><label>После<select id="rightPic">${options}</select></label></div><div id="comparison" class="row"></div>`:'')+
 [['Вес, кг',d=>d.weight],...['Талия','Грудь','Рука'].map((l,i)=>[l+', см',d=>d.body?.['a'+i]]),...exercises.map(l=>[esc(l)+' · кг',d=>d.body?.exercise===l?d.body.lift:null])].map(([name,fn])=>{
 let data=a.filter(s=>fn(getDay(s))).slice(-6);
 return data.length?`<h2>${name}</h2>`+bars(data.map(s=>({t:s.slice(5),v:+fn(getDay(s))}))):''
 }).join(''));
 if(photos.length){$('rightPic').value=photos[photos.length-1];comparePics()}
}
function comparePics(){
 $('comparison').innerHTML=['leftPic','rightPic'].map(k=>{let img=Ritm.photo(getDay($(k).value).snap);return /^\/9j\/[A-Za-z0-9+/=]+$/.test(img)?`<img style="width:48%;border-radius:12px" src="data:image/jpeg;base64,${img}">`:'Фото недоступно'}).join('')
}
function sync(){
 let w=day().watch||{};
 sheet('Health Connect',note('Android 14+. Подключи часы к их приложению и разреши ему передавать данные в Health Connect. Доступ только на чтение. Выбранный день · '+date)+
 btn('grantWatch','Выбрать разрешения','full outline')+btn('readWatch','Получить данные','action full')+
 btn('autoWatch',p.autoWatch?'✓ Обновлять при открытии':'Включить обновление при открытии','full')+
 note('Импорт применяется к текущему профилю. Значения шагов, сна и тренировок, введённые вручную, имеют приоритет. Время сна учитывается в границах календарного дня.')+
 [['steps','Шаги',''],['sleep','Сон','ч'],['pulse','Средний пульс','уд/мин'],['minutes','Тренировки','мин'],['kcal','Активные калории','ккал']].map(([k,l,u])=>row('sport',l,w[k]!=null?fmt(w[k])+' '+u:'Нет данных')).join('')+
 (day().watch?btn('removeWatch','Удалить импорт за день','ghost full'):'')+`<div id="syncState"></div>`)
}
function readWatch(s,auto=false){
 if(!p||!Ritm.watch)return;
 syncReq={token:uid(),id:p.id,s,auto};
 if($('syncState'))$('syncState').textContent='Читаю данные…';
 Ritm.watch(syncReq.token,s,false)
}
window.watchGranted=()=>{if(p&&$('syncState'))readWatch(date)};
window.watchResult=(token,val)=>{
 let q=syncReq;if(!q||q.token!==token||q.id!==p?.id)return;
 let data=val&&val!=='old'?JSON.parse(val):{};
 if(Object.keys(data).length){
 day(q.s).watch=data;save();if($('syncState'))sync();else if(!q.auto||['sport','health'].includes(tab)&&!document.activeElement.matches('input,textarea'))render()
 }else if(!q.auto&&$('syncState'))$('syncState').textContent=val==='old'?'Нужен Android 14 или новее.':'Нет записей или доступа за этот день. Проверь Health Connect.'
};


function backup(restore){
 sheet(restore?'Восстановить копию':'Защитить копию',note(restore?'Выбери только свою копию .ritm. Будет создан отдельный профиль, текущие данные сохранятся.':'Включены записи, чаты и фото текущего профиля. API-ключ остаётся на телефоне. Без пароля копию восстановить нельзя.')+
 form(restore?'recover':'backupForm',fld('password','Пароль от 10 символов','','password','required minlength=10 maxlength=256 autocomplete="new-password"')+(restore?'':fld('confirm','Повтори пароль','','password','required minlength=10 maxlength=256 autocomplete="new-password"')),restore?'Выбрать файл':'Выбрать место сохранения'))
}
window.transferResult=(id,val)=>{
 if(id!==p?.id||val==='cancel')return;
 if(val==='ok')return toast('Зашифрованная копия сохранена');
 if(val==='busy')return toast('Дождись окончания операции');
 try{
  let u=JSON.parse(val);
  if(!u.v2||typeof u.name!=='string'||!Array.isArray(u.habits)||!Array.isArray(u.studies)||!Array.isArray(u.messages)||!Array.isArray(u.reminders)||!Array.isArray(u.labs)||!Array.isArray(u.visits)||!Object.keys(u.days).every(validDate))throw Error();
  const inspect=(v,k='')=>{
   if(v&&typeof v==='object'){
    for(let [a,b] of Object.entries(v)){
     if(['__proto__','prototype','constructor'].includes(a)||/[<>"'&]/.test(a))throw Error();
     inspect(b,a)
    }
   }else if(typeof v==='string'){
    if(['id','snap'].includes(k)&&!/^[a-z0-9]{2,40}$/.test(v))throw Error();
    if(!['name','note','title','text','info','journal','therapy','code','intent','memory','exercise','detail','result','memo','work','label','prompt','recipe','shop','origin','source','language','level','ref','unit','value'].includes(k)&&/[<>"'&]/.test(v))throw Error();
   }
  };
  inspect(u);
  if(!confirm('Восстановить «'+u.name+'» как отдельный профиль?')){for(let d of Object.values(u.days))if(d.snap)Ritm.erasePhoto(d.snap);return}
  u.id=uid();u.name=u.name+' · копия '+u.id.slice(-4);delete u.focus;delete u.balance;delete u.lastCheck;u.autoBalance=false;u.autoWatch=false;u.dialogue=false;u.coachAI=false;
  u.reminders.forEach(r=>r.on=false);upgrade(u);
  delete u.returnLesson;delete u.voiceConsent;u.tasks.forEach(t=>t.remind=false);u.notes.forEach(n=>n.reminder='');db.users.push(u);login(u.id);toast('Копия восстановлена. Добавь ключ заново.')
 }catch(e){toast('Проверь пароль и файл резервной копии')}
};
function memory(){
 sheet('Память помощника',note('Текст передаётся только вместе с контекстом по твоему выбору. Можно записать предпочтения и темы обучения.')+
 form('remember',`<textarea rows="7" name="memory" maxlength="2000">${esc(p.memory||'')}</textarea>`))
}
function extraClick(act,id,n){
 switch(act){
 case 'year':year();break;
 case 'hub':sheet('Мой Ритм',sections()+btn('coaching','Диалог первым','full outline')+btn('quit:drink','Энергетики и тяга','full outline')+btn('memory','Память помощника','full')+btn('settings','Профиль и копии','full'));break;
 case 'quit':quit(id);break;
 case 'unit':p.vapeMode=id;save();quit('vape');break;
 case 'one':if(date>today())return toast('Выбери сегодняшний или прошлый день');logUse(modeKey(quitMode)==='ml'?.1:1);break;
 case 'clean':if(date>today())return toast('Выбери прошедший день');day().habits[habitBy(quitMode).id]='yes';save();render();quit(quitMode);break;
 case 'consume':sheet(kinds[quitMode],form('consumeForm',num('count','Количество · '+units[modeKey(quitMode)],1,100000,0)+fld('at','Время',timestamp().slice(11),'time')+num('paid','Потрачено, ₽',0,1000000)+fld('memo','Ситуация или заметка','','text','maxlength=200')));break;
 case 'urge':sheet('Отметить тягу',note('Можно просто сделать паузу. Что сейчас произошло?')+form('urgeForm',num('urge','Насколько сильно, 1–10',5,10,1)+fld('memo','Что вызвало тягу?','','text','maxlength=250'),'Записать без употребления')+btn('support','Попросить поддержки в чате','outline full'));break;
 case 'support':promptChat('Сейчас сильная тяга. Моя цель — отказаться от '+({vape:'вейпа',smoke:'сигарет',drink:'энергетиков',alcohol:'алкоголя'})[quitMode]+'. Помоги переждать ближайшие несколько минут, без осуждения.');break;
 case 'delUse':{let d=day(),used=d.uses.find(e=>e.id===id)?.n;d.uses=d.uses.filter(e=>e.id!==id);let h=habitBy(quitMode);if(used&&h&&!consumed(d,quitMode)&&d.habits[h.id]==='no')delete d.habits[h.id];save();render();quit(quitMode);break}
 case 'body':body();break;
 case 'progressPic':if(day().snap&&!confirm('Заменить фото за этот день?'))return;
 photoToken=uid();photoCompare=[p.id,date];Ritm.pick(photoToken);break;
 case 'erasePic':if(confirm('Удалить фото из дневника?')){let key=day().snap;delete day().snap;if(save())Ritm.erasePhoto(key);body()}break;
 case 'mood':mood();break;
 case 'learn':learn();break;
 case 'quiz':quiz(+id);break;
 case 'review':{
 let due=Object.keys(p.cards).filter(i=>p.cards[i].next<=date).sort((x,y)=>p.cards[x].next.localeCompare(p.cards[y].next));
 if(due.length)quiz(+due[0]);else toast('Нет слов к повторению');break}
 case 'guess':{
 let good=+id===currentWord,c=p.cards[currentWord]||{},level=good?Math.min(4,(c.level||0)+1):0;
 p.cards[currentWord]={level,next:shift(date,[1,2,4,7,14][level])};day().quiz||=good?'ok':'again';save();
 sheet(good?'Верно!':'Повторим ещё раз',card(vocab[currentWord].join(' — '))+note('Повторение · '+p.cards[currentWord].next)+btn('learn','К занятиям','action full'));break}
 case 'practice':promptChat('Проведи короткую беседу на английском уровня '+(p.level||'A2')+' о моём дне. Задавай по одному вопросу и объясняй ошибки на русском.');break;
 case 'program':promptChat('Составь персональный план на неделю. Английский '+(p.level||'A2')+', программирование '+(p.language||'Python')+'. '+p.studies.map(h=>h.name+' '+h.goal+' мин в день').join(', ')+'. Начни с уточнения уровня и предложи мини-проект.');break;
 case 'reviewCode':promptChat('Проверь решение на '+(p.language||'Python')+'. Объясни ошибки, сложность и предложи тесты. Задача: '+challenges[Math.abs(Math.floor(Date.parse(date)/86400000))%challenges.length]+'\n'+day().code);break;
 case 'codeTask':day().task=!day().task;save();learn();break;
 case 'project':p.projects??={};p.projects[id]=!p.projects[id];save();learn();break;
 case 'sync':sync();break;
 case 'grantWatch':Ritm.watch('',date,true);break;
 case 'readWatch':readWatch(date);break;
 case 'autoWatch':p.autoWatch=!p.autoWatch;save();sync();if(p.autoWatch)readWatch(today());break;
 case 'removeWatch':delete day().watch;save();render();sync();break;
 case 'memory':memory();break;
 case 'coach':promptChat('Составим реалистичный план на остаток дня? Предложи один первый шаг и спроси, сколько у меня времени.');break;
 case 'backup':backup(false);break;
 case 'recover':backup(true);break
 }
}
function extraForm(id,r){
 let d=day();
 switch(id){
 case 'baseUsage':p.bases[modeKey(quitMode)]={normal:+r.normal,price:+r.price};save();quit(quitMode);break;
 case 'consumeForm':if(date>today()||new Date(date+'T'+r.at)>new Date())return toast('Укажи прошедшее время');
 if(!+r.count&&!+r.paid)return toast('Укажи расход или стоимость');
 if(modeKey(quitMode)!=='ml'&&!Number.isInteger(+r.count))return toast('Укажи целое количество');
 logUse(+r.count,r.memo,+r.paid,0,date+'T'+r.at);break;
 case 'urgeForm':if(date>today())return toast('Дата ещё не наступила');logUse(0,r.memo,0,+r.urge);break;
 case 'moodForm':d.mood={...r,time:secondsNow(),feel:+r.feel,stress:+r.stress,energy:+r.energy};save();render();mood();break;
 case 'measures':if(r.lift&&!r.exercise.trim())return toast('Укажи упражнение');
 if(r.weight)d.weight=+r.weight;delete r.weight;d.body=r;save();render();body();break;
 case 'learning':p.level=r.level;p.language=r.language;save();learn();break;
 case 'solution':d.code=r.code;save();learn();break;
 case 'remember':p.memory=r.memory;done('Память обновлена');break;
 case 'backupForm':case 'recover':
 if(id==='backupForm'&&r.password!==r.confirm)return toast('Пароли не совпадают');
 if(!save())return;hide();Ritm.transfer(p.id,r.password,id==='recover');break
 }
}
function receivePhoto(token,v){
 if(token!==photoToken||!photoToken||p?.id!==photoCompare[0]||date!==photoCompare[1])return;
 photoToken='';let id=uid(),old=day().snap;
 if(!Ritm.keepPhoto(id,v))return toast('Нужно фото до 6 МБ');
 day().snap=id;if(save()&&old)Ritm.erasePhoto(old);body()
}
document.addEventListener('change',e=>{if(['leftPic','rightPic'].includes(e.target.id))comparePics()});
remNames[19]='Выбрать предмет по настроению';remNames[8]='План на утро';remNames[9]='Дневной вопрос';remNames[10]='Фото прогресса';
