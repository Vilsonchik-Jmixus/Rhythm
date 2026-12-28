'use strict';

// All examples and explanations are fixed text. Answers are option indexes.
// The daily editor, user code and AI provider are outside this exercise.
const lessonLanguages={py:'Python',js:'JavaScript'};
function codeLessons(lang){
 const js=lang==='js',equals=js?'===':'==';
 return [
  {id:'time',title:'Минуты за день',kind:'Прогноз',
   question:'Какое число появится на экране?',
   code:js?'let mins = 12;\nmins += 8;\nconsole.log(mins);':'mins = 12\nmins += 8\nprint(mins)',
   hints:['В mins хранятся минуты. Первая строка задаёт начальное значение.',
    'Запись mins += 8 означает mins = mins + 8. Начни с 12.'],
   answer:1,options:[
    ['8','Так было бы при mins = 8. Знак плюс сохраняет в сумме первые 12 минут.'],
    ['20','Сначала в mins было 12. Оператор += прибавил 8 и сохранил результат. Последняя строка вывела 20.'],
    ['128','Оба значения здесь числа, поэтому плюс складывает их. Склеить 12 и 8 можно было бы в виде строк.']]},
  {id:'goal',title:'Точно в цель',kind:'Поиск ошибки',
   question:'Цель — 15 минут или больше. Чем заменить >, чтобы ровно 15 тоже засчитывались?',
   code:js?'const mins = 15;\nconsole.log(mins > 15);':'mins = 15\nprint(mins > 15)',slot:'>',
   hints:['Проверь границу. Выражение 15 > 15 ложно, хотя цель уже достигнута.',
    'Правильное сравнение засчитает 15 и 16 минут, но пропустит 14.'],
   answer:0,options:[
    ['>=','Знак >= читается «больше или равно». Для 15 и для 16 сравнение даст '+(js?'true':'True')+'.'],
    [equals,'Это проверка точного равенства. При 16 минутах цель тоже достигнута, а равенство уже ложно.'],
    ['<=','Так пройдут все значения до 15 включительно. Проверь, что получится для 14 минут.']]},
  {id:'left',title:'Сколько осталось',kind:'Допиши строку',
   question:'Как вернуть остаток времени? Из 25 минут прошло 12. Должно остаться 13.',
   code:js?'function left(goal, done) {\n  return ___;\n}\nconsole.log(left(25, 12));':'def left(goal, done):\n    return ___\n\nprint(left(25, 12))',slot:'___',
   hints:['У функции два входа. В goal попадёт 25, а в done — 12.',
    'Нужна разница между целью и пройденным временем. Порядок чисел важен.'],
   answer:2,options:[
    ['done - goal','Если из 12 вычесть 25, получится −13. В этом примере до цели ещё есть время.'],
    ['goal + done','Сумма даст 37 минут. Мы уже прошли часть пути, поэтому остаток должен стать меньше.'],
    ['goal - done','Функция возвращает разницу 25 − 12 = 13. Если время может превысить цель, ограничь остаток снизу с помощью '+(js?'Math.max':'max')+'(0, goal - done).']]},
  {id:'days',title:'Три дня занятий',kind:'Прогноз',
   question:'Какая сумма появится на экране?',
   code:js?'const days = [5, 10, 20];\nlet n = days[1] + days[2];\nconsole.log(n);':'days = [5, 10, 20]\nn = days[1] + days[2]\nprint(n)',
   hints:['Номер позиции внутри квадратных скобок называют индексом. Первый индекс — 0.',
    'В days[0] лежит 5. Посмотри на два следующих значения.'],
   answer:2,options:[
    ['15','Это сумма первого и второго дня. Их индексы были бы 0 и 1.'],
    ['25','Первый день дал бы 5 минут, но его индекс 0. В строке с суммой индекса 0 нет.'],
    ['30','Нумерация начинается с нуля. В days[1] лежит 10, а в days[2] — 20. Вместе 30 минут.']]},
  {id:'sum',title:'Общее время',kind:'Поиск ошибки',
   question:'Код выводит 20 вместо 35. Как исправить строку внутри цикла?',
   code:js?'const days = [5,10,20];\nlet total = 0;\nfor (const n of days) {\n  total = n;\n}\nconsole.log(total);':'total = 0\nfor n in [5, 10, 20]:\n    total = n\nprint(total)',slot:'total = n',
   hints:['На каждом шаге n получает новое число. Строка total = n каждый раз стирает прежний итог.',
    'После первого шага нужно получить 5, после второго — 15. Прибавляй n к накопленной сумме.'],
   answer:0,options:[
    ['total += n','После каждого шага в total остаётся сумма всех прошедших дней. Сначала 5, затем 15 и наконец 35 минут.'],
    ['total -= n','Вычитание уменьшает итог. Уже после первого дня получилось бы −5.'],
    ['total = n + 1','На последнем шаге получится 20 + 1. Где в этом выражении сохранилось время первых двух дней?']]},
  {id:'count',title:'Дни с практикой',kind:'Допиши строку',
   question:'Посчитай дни с 10 минутами практики или больше. Какое условие вставить?',
   code:js?'const days = [10,5,15];\nlet hits = 0;\nfor (const n of days) {\n  if (___) hits += 1;\n}\nconsole.log(hits);':'hits = 0\nfor n in [10, 5, 15]:\n    if ___:\n        hits += 1\nprint(hits)',slot:'___',
   hints:['В n лежат минуты одного дня. Строка hits += 1 считает один день, если условие выполнено.',
    'Должны подойти два дня — первый с 10 минутами и последний с 15.'],
   answer:1,options:[
    ['n > 10','Это условие пропустит первый день. По условию задачи 10 минут уже достаточно.'],
    ['n >= 10','В первый день счётчик вырос до 1. Второй день пропускаем. На третий день прибавляем ещё 1. Всего два дня с практикой.'],
    ['n '+equals+' 10','Равенство учтёт ровно 10 минут, а день с 15 минутами потеряется.']]}
 ]
}
const practiceIds=codeLessons('py').map(q=>q.id);
const codeSolvedKeys=new Set(Object.keys(lessonLanguages).flatMap(lang=>practiceIds.map(id=>lang+'-'+id)));
function validCodePractice(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||typeof v.lang!=='string'||!Object.hasOwn(lessonLanguages,v.lang)||
    !Array.isArray(v.solved)||v.solved.length>codeSolvedKeys.size||new Set(v.solved).size!==v.solved.length)return false;
 return Object.keys(v).every(k=>k==='lang'||k==='solved')&&v.solved.every(id=>codeSolvedKeys.has(id))
}
function practiceRecord(){
 if(validCodePractice(p.codePractice))return p.codePractice;
 return {lang:/^(?:js|javascript)$/i.test(String(p.language||'').trim())?'js':'py',solved:[]}
}
function practiceProgress(lang){
 const record=practiceRecord();
 const completed=practiceIds.map(id=>record.solved.includes(lang+'-'+id));
 const count=completed.filter(Boolean).length;
 return {completed,count,next:Math.max(0,completed.indexOf(false)),total:completed.length}
}
function codePracticeEntry(){
 if(date>today())return '';
 const {lang}=practiceRecord(),{count,total}=practiceProgress(lang);
 const detail=!isToday()?'Тренировка без отметки':count?lessonLanguages[lang]+' · решено '+count+' из '+total:'Python и JavaScript · без сети';
 return rows(selectionRow('codePractice','code','Код с Рифом',detail,'purple'))
}
function openCodePractice(){
 if(date>today())return toast('Выбери сегодняшний или прошлый день');
 const home=$('practiceHome');
 if(home){
  home.hidden=true;
  $('sheetTitle').textContent='Код с Рифом'
 }else sheet('Код с Рифом','<section id="codePractice"></section>');
 const panel=$('codePractice'),{lang}=practiceRecord();
 panel.hidden=false;
 panel.lesson={profile:p.id,day:date,lang,index:practiceProgress(lang).next};
 drawCodeLesson(panel)
}
function leaveCodePractice(){
 const home=$('practiceHome');
 if(!home)return hide();
 $('codePractice').hidden=true;$('codePractice').replaceChildren();delete $('codePractice').lesson;
 $('sheetTitle').textContent='Практика дня';
 $('practiceStart').innerHTML=codePracticeEntry();
 home.hidden=false;
 $('sheet').scrollTop=0;
 (home.querySelector('[data-act=codePractice]')||$('sheetTitle')).focus({preventScroll:true})
}
function lessonSource(q,reveal){
 const color=text=>text.split(/(\b(?:let|const|function|console|log|print|return|for|in|of|if|def|\d+)\b)/g)
  .map((word,i)=>i%2?'<span class="'+(/^\d/.test(word)?'lit':'kw')+'">'+word+'</span>':esc(word)).join('');
 const [before,after]=q.slot?q.code.split(q.slot):[q.code];
 const snippet=color(before)+(q.slot?'<mark>'+esc(reveal?q.options[q.answer][0]:q.slot)+'</mark>'+color(after):'');
 return '<pre class="code-example" translate="no" dir="ltr"><code>'+snippet+'</code></pre>'
}
function codeOption(value,index){
 const symbols={'>=':'больше или равно','<=':'меньше или равно','==':'равно','===':'строго равно',
  '>':'больше','+':'плюс','-':'минус','=':'присвоить','+=':'прибавить','-=':'вычесть'};
 const label=value.replace(/===|==|>=|<=|\+=|-=|[>+=-]/g,v=>symbols[v]);
 return '<button type="button" class="code-option" data-act="codeChoice:'+index+'" aria-label="'+esc(label)+'">'+
  '<code dir="ltr" translate="no">'+esc(value)+'</code></button>'
}
function drawCodeLesson(panel){
 const s=panel.lesson,{lang,index,choice,revealed}=s;
 const {completed,count,total,next}=practiceProgress(lang);
 const lessons=codeLessons(lang),q=lessons[index];
 const correct=choice===q.answer,show=correct||revealed,feedback=choice!=null||revealed;
 const finished=correct&&isToday()&&count===total;
 const backLabel=$('practiceHome')?'К практике дня':'Закрыть';
 const tabs='<div class="code-languages" role="group" aria-label="Язык упражнений">'+
  Object.entries(lessonLanguages).map(([id,title])=>'<button type="button" data-act="codeLanguage:'+id+'" aria-pressed="'+(id===lang)+'">'+title+'</button>').join('')+'</div>';
 const meter='<div class="split wrap code-meta"><small>Шаг '+(index+1)+' · '+q.kind+'</small><small>'+
  (isToday()?'Решено '+count+' из '+total:'Без отметки')+'</small></div>'+
  '<div class="code-steps" aria-hidden="true">'+completed.map((done,i)=>'<i class="'+(done?'passed':i===index?'current':'')+'"></i>').join('')+'</div>';
 let body='';
 if(!feedback){
  const choices=q.options.map(([value],i)=>codeOption(value,i)).join('');
  body='<h3 id="codeQuestion" tabindex="-1">'+esc(q.question)+'</h3>'+lessonSource(q,false)+
   '<div class="code-options '+(q.options.every(([v])=>v.length<=4)?'short':'')+'" role="group" aria-labelledby="codeQuestion">'+choices+'</div>'+
   (s.hints?'<div class="code-tip" id="codeTip" tabindex="-1">'+reef('study','code-pet')+'<p class="flex">'+esc(q.hints[s.hints-1])+'</p></div>':'')+
   (s.hints===2?btn('codeReveal','Показать разбор','text-button full'):btn('codeHint',s.hints?'Ещё подсказка':'Подсказка','text-button full'))
 }else{
  const [answer,why]=q.options[revealed?q.answer:choice];
  const title=revealed?'Разбор':correct?'Верно!':'Проверим вместе';
  body='<div class="code-tip'+(show?'':' code-retry')+'"><div class="flex"><h3 id="codeFeedback" aria-describedby="codeReason" tabindex="-1">'+title+'</h3>'+
   '<code dir="ltr" translate="no">'+esc(answer)+'</code></div>'+reef(correct?'joy':'study','code-pet')+'</div>'+
   '<p id="codeReason">'+esc(why)+'</p>'+lessonSource(q,show);
  if(correct){
   if(finished){
    const other=lang==='py'?'js':'py',both=practiceProgress(other).count===total;
    body+=note((both?'Решены все '+codeSolvedKeys.size+' заданий на двух языках.':'Все задания на '+lessonLanguages[lang]+' решены.')+
     ' Время можешь отметить в «Учёбе».')+btn('codeBack',backLabel,'action full');
    if(!both)body+=btn('codeLanguage:'+other,'Попробовать '+lessonLanguages[other],'outline full')
   }else if(isToday())body+=btn('codeSelect:'+next,'Дальше · '+esc(lessons[next].title),'action full');
   else if(index+1<total)body+=btn('codeSelect:'+(index+1),'Следующее задание','action full');
   body+=btn('codeRetry','Повторить задание','text-button full')
  }else{
   body+=btn('codeRetry','Попробовать ещё раз','action full');
   if(!revealed)body+=btn('codeReveal','Показать разбор','text-button full')
  }
 }
 panel.innerHTML=tabs+meter+body+
  '<details class="code-index"><summary>Все задания</summary>'+rows(lessons.map((t,i)=>
   selectionRow('codeSelect:'+i,completed[i]?'ok':'code',(i+1)+'. '+t.title,completed[i]?'Решено':t.kind,completed[i]?'mint':'purple')).join(''))+
  note('Сверяю ответы на телефоне. Код не запускаю. Минуты можно внести отдельно в «Учёбе».')+'</details>'+
  (finished?'':btn('codeBack',backLabel,'ghost full'));
 $('sheet').scrollTop=0;
 const target=feedback?$('codeFeedback'):s.hints?$('codeTip'):$('codeQuestion');
 target.focus({preventScroll:true});
 if(target.getBoundingClientRect().bottom>$('sheet').getBoundingClientRect().bottom)target.scrollIntoView({block:'nearest'})
}
function codePracticeClick(act,id){
 if(act==='codePractice'){openCodePractice();return true}
 if(!['codeLanguage','codeChoice','codeSelect','codeRetry','codeHint','codeReveal','codeBack'].includes(act))return false;
 const panel=$('codePractice'),s=panel?.lesson;
 if(!s||s.profile!==p.id||s.day!==date||date>today())return true;
 const record=practiceRecord(),lessons=codeLessons(s.lang),q=lessons[s.index];
 const answered=s.choice!=null||s.revealed;
 if(act==='codeBack'){leaveCodePractice();return true}
 if(act==='codeLanguage'){
  if(!Object.hasOwn(lessonLanguages,id)||id===s.lang)return true;
  if(isToday()){
   p.codePractice={...record,lang:id};
   if(!save())return true
  }
  s.lang=id;
  s.index=practiceProgress(id).next
 }else if(act==='codeSelect'){
  if(!/^\d+$/.test(id)||!lessons[+id])return true;
  s.index=+id
 }else if(act==='codeChoice'){
  if(answered||!/^\d+$/.test(id)||!q.options[+id])return true;
  s.choice=+id;
  const key=s.lang+'-'+q.id;
  if(s.choice===q.answer&&isToday()&&!record.solved.includes(key)){
   p.codePractice={lang:s.lang,solved:[...record.solved,key]};
   if(!save())return true
  }
 }else if(act==='codeHint'){
  if(answered||s.hints>=2)return true;
  s.hints=(s.hints||0)+1
 }else if(act==='codeReveal'){
  if(s.choice===q.answer||s.revealed||!answered&&s.hints!==2)return true;
  s.revealed=true
 }
 if(['codeLanguage','codeSelect','codeRetry'].includes(act))panel.lesson={profile:p.id,day:date,lang:s.lang,index:s.index};
 drawCodeLesson(panel);
 return true
}
