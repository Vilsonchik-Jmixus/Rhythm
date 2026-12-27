'use strict';

// Recognised phrases become editable proposals. Keep the original action
// intact when the subject is just part of it (e.g. «купить учебник английского»).
const weekdayRoots=['понедельник','вторник','сред','четверг','пятниц','суббот','воскресен'];
const monthWords=['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'];
const reminderNumber='(?:\\d{1,4}|(?:ноль|двадцать|тридцать|сорок|пятьдесят|шестьдесят)\\s+(?:одну|одна|один|две|два|три|четыре|пять|шесть|семь|восемь|девять)|'+Object.keys(wordNumbers).join('|')+')';
const spokenNumber=text=>Number(planNumerals(text||'').replace(/^0\s+(\d)$/,'0$1'));
const reminderDayWord='(?:понедельник(?:ам|а)?|вторник(?:ам|а)?|среду|среда|средам|четверг(?:ам|а)?|пятниц(?:у|а|ам)|суббот(?:у|а|ам)|воскресен(?:ье|ьям|ья))';
function reminderSubject(title){
 const t=planNumerals(title).replace(/[«»,.!:]/g,' ').replace(/\s+/g,' ').trim();
 const subject=lessonTopic(t);
 if(!subject)return '';
 const words=t.split(' ').filter(Boolean);
 const acceptable=/^(?:английск(?:ий|ого|ому|им|ом)|англ|english|язык[аеу]?|математик[ауеиой]*|шахмат[ыаехимов]*|музык[ауеийо]*|урок[ауе]?|дуолинго|duolingo|занятие|занятии|заниматься|позаниматься|заняться|поиграть|играть|сыграть|учить|изучать|повторить|пройти|пройди|сделать|тренировка|практика|практику|практике|один|мне|про|об|о|на|для|в|по|мин(?:ут[аыу]?)?|\d+)$/;
 if(!words.every(w=>acceptable.test(w))||new Set(words.map(lessonTopic).filter(Boolean)).size!==1)return '';
 return subject
}
function upcomingDate(dd,mm,year){
 const y=year||today().slice(0,4);
 const suffix='-'+String(mm).padStart(2,'0')+'-'+String(dd).padStart(2,'0');
 let s=y+suffix;
 if(!year&&s<today())s=(+y+1)+suffix;
 return validDate(s)&&s>='1900-01-01'&&s<='2099-12-31'?s:''
}
function reminderParts(text){
 const raw=text.replace(reminderIntent,'').trim().replace(/\s+/g,' ');
 let body=' '+raw+' ',day=today(),time='',repeat='',error='';
 let hasDay=false,weekday=0;
 const trim=()=>body.replace(/\s+/g,' ').replace(/^[\s,.:;—-]+|[\s,.:;!—-]+$/g,'');
 const fail=reason=>({title:trim()||raw,day,time:'',repeat,error:reason});
 const take=pattern=>{
  const hit=body.match(pattern);
  if(hit)body=body.slice(0,hit.index)+' '+body.slice(hit.index+hit[0].length);
  return hit
 };
 const nextDay=/\s(?:сегодня|завтра|послезавтра)(?![а-яё])/i;
 const weekly=new RegExp('\\s(?:по|кажд(?:ый|ую|ое))\\s+('+reminderDayWord+'(?:\\s*(?:,|и)\\s*'+reminderDayWord+')*)(?![а-яё])','i');
 const common=take(/\s(каждый день|ежедневно|по будням|в будни|по выходным|с пн по пт|с понедельника по пятницу)(?![а-яё])/i);
 if(common)repeat=/будн|пн|понедельника/i.test(common[1])?'12345':/выходн/i.test(common[1])?'67':'1234567';
 else{
  const days=take(weekly)?.[1].toLowerCase();
  if(days)repeat=weekdayRoots.map((root,i)=>days.includes(root)?i+1:'').join('')
 }
 if(/\sв\s+\d{1,2}\.\d\d(?![.\d])/i.test(body))return fail('Для времени используй двоеточие, например 10:30. Для даты напиши месяц словами.');
 const fixed=take(/\s(?:на\s+)?(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?)(?![./]\d|\d)/);
 const month=fixed?null:take(new RegExp('\\s(?:на\\s+)?(\\d{1,2})(?:-го)?\\s+('+monthWords.join('|')+')(?:\\s+(\\d{4})(?:\\s+года)?)?(?![а-яё0-9])','i'));
 const named=fixed||month?null:take(nextDay);
 const onDay=fixed||month||named?null:take(new RegExp('\\s(?:на |в |во )?(?:(?:ближайш(?:ий|ую|ее)|эт(?:у|от|о)) )?('+reminderDayWord+')(?![а-яё])','i'));
 if(fixed)day=upcomingDate(fixed[3]||fixed[4],fixed[2]||fixed[5],fixed[1]||fixed[6]);
 if(month)day=upcomingDate(month[1],monthWords.indexOf(month[2].toLowerCase())+1,month[3]);
 if(named)day=shift(today(),({'сегодня':0,'завтра':1,'послезавтра':2})[named[0].trim().toLowerCase()]);
 if(onDay){
  const n=onDay[1].toLowerCase();
  weekday=weekdayRoots.findIndex(root=>n.startsWith(root))+1;
  day=shift(today(),(weekday+7-new Date().getDay())%7)
 }
 hasDay=!!(fixed||month||named||onDay);
 if(!day)return fail('Такой даты нет. Укажи день и время вручную.');
 if(repeat&&hasDay)return fail('Уточни, нужно одно напоминание или расписание на несколько дней.');
 const relDays=take(new RegExp('\\sчерез\\s+(?:('+reminderNumber+')\\s+)?(день|дня|дней|неделю|недели|недель)(?![а-яё])','i'));
 if(relDays){
  const days=(relDays[1]?spokenNumber(relDays[1]):1)*(/недел/i.test(relDays[2])?7:1);
  if(repeat||hasDay||!(days>0&&days<=3660))return fail('Проверь, на какой день поставить напоминание.');
  day=shift(today(),days);hasDay=true
 }
 const hours='(?:час(?:а|ов)?|ч)(?![а-яё])',mins='(?:мин(?:ута|уты|уту|ут)?)(?![а-яё])';
 const span=take(new RegExp('\\sчерез\\s+(?:(полтора часа|час с половиной|полчаса|пол часа|четверть часа|минуту)|(?:('+reminderNumber+')\\s*)?'+hours+'(?:\\s+(?:и\\s+)?('+reminderNumber+')\\s*'+mins+')?|('+reminderNumber+')\\s*'+mins+')(?![а-яё0-9])','i'));
 if(span){
  const special=span[1]?.toLowerCase();
  const total=special?(/полтора|половиной/.test(special)?90:special.startsWith('пол')?30:special==='минуту'?1:15):span[4]?spokenNumber(span[4]):60*(span[2]?spokenNumber(span[2]):1)+spokenNumber(span[3]);
  if(hasDay||repeat||!(total>0&&total<=10080))return fail('Уточни, через сколько времени напомнить.');
  const at=new Date(Date.now()+total*60000);
  day=iso(at);time=at.toTimeString().slice(0,5)
 }
 const written=take(/\s(?:в\s+)?([01]?\d|2[0-3]):([0-5]\d)(?!\d)(?:\s+(утра|вечера|дня|ночи)(?![а-яё]))?/i);
 const spoken=written?null:take(new RegExp('\\sв\\s+('+reminderNumber+'|полдень|полночь)(?:\\s*('+hours+'))?(?:\\s+('+reminderNumber+')(?:\\s*'+mins+')?)?(?:\\s+(утра|вечера|дня|ночи))?(?=\\s|[,.;!])','i'));
 if(written||spoken){
  if(time)return fail('Вижу два времени. Оставь одно или создай два напоминания.');
  const raw=spoken?.[1].toLowerCase();
  let h=written?+written[1]:raw==='полдень'?12:raw==='полночь'?0:spokenNumber(raw);
  const minute=written?+written[2]:spokenNumber(spoken[3]);
  const period=spoken?.[4]||written?.[3];
  if(h>23||minute>59||!Number.isInteger(h+minute))return fail('Укажи время в формате 19:30.');
  if(period){
   if(h>12||h===0)return fail('Укажи время в формате 19:30.');
   if(h<12&&/вечера|дня/i.test(period))h+=12;
   if(h===12&&/ночи/i.test(period))h=0
  }else if(spoken&&!/\d|полдень|полночь/.test(raw)&&h<12&&!spoken[3]){
   return fail('Утром или вечером? Напиши точное время, например 08:00 или 20:00.')
  }
  time=hhmm(60*h+minute);
  if(weekday&&day===today()&&isPast(day,time))day=shift(day,7)
 }
 if(/\s(?:вчера|позавчера|на выходных|на будущей|по утрам|по вечерам|еженедельно|ежемесячно|через|кажд[а-яё]+|следующ[а-яё]+|на следующей|каждую неделю)(?![а-яё])|\d+:\d+|\s\d+[./]\d+|\sв \d{1,2}(?=\s|[,.;!])|\s(?:завтра|сегодня)?(?:в |во )(?:полдень|полночь|пол[а-яё]+|четверть|[а-яё]+ (?:утра|дня|ночи|вечера))|\s\d{1,2}\s+(?:минут|час)[а-яё]*\s+(?:и\s+)?\d+\s*(?:мин|ч)/i.test(body)||nextDay.test(body)||
    new RegExp('\\s'+reminderDayWord+'(?![а-яё])','i').test(body))error='Не уверен в дате или времени. Уточни их перед сохранением.';
 const period=take(/\s(утром|днём|днем|вечером|в обед|после обеда|перед сном)(?![а-яё])/i)?.[1]?.toLowerCase();
 const suggested=!time&&period?({'утром':'09:00','днём':'14:00','днем':'14:00','вечером':'19:00','в обед':'13:00','после обеда':'15:00','перед сном':'21:00'})[period]:'';
 if(time&&period&&(period==='утром'&&time>='12:00'||period==='вечером'&&time<'12:00'))error='Уточни, нужно утреннее или вечернее время.';
 return {title:trim(),day,time,repeat,error,hasDay,suggested}
}
function reminderFromChat(text){
 const when=reminderParts(text);
 if(when.error){
  return sheet('Уточни напоминание',note(when.error)+'<p>'+esc(text)+'</p>'+
   btn('editReview','Исправить в чате','full action')+btn('manualOnce','Разовое дело','full outline')+
   btn('manualRepeat','По дням недели','full outline'))
 }
 const topic=reminderSubject(when.title);
 const mins=duration(planNumerals(when.title))||10;
 if(when.repeat){
  alarm(p.reminders.length,{type:7,on:true,name:topic?topicInfo[topic][0]:when.title,days:when.repeat,time:when.time||when.suggested||p.routine.time,
   subject:topic,mins,hint:when.time?'':'Предложил время. Проверь его перед сохранением.'});
  $('sheet').dataset.fromChat='1';return
 }
 const tomorrow=when.time&&!when.hasDay&&when.day===today()&&isPast(when.day,when.time);
 const slot=when.time?{time:when.time,day:tomorrow?shift(when.day,1):when.day}:startFor(when.day,when.suggested||p.routine.time,10);
 const task=topic?{kind:'duo',subject:topic,title:topicInfo[topic][0],detail:'Один урок в Duolingo'}:{kind:'other',title:when.title};
 taskEditor({...task,...slot,mins,remind:true,chatText:text});
 if(tomorrow)toast('Сегодня это время уже прошло. Предложил завтра.');
 else if(!when.time)toast('Предложил время. Проверь его перед сохранением.')
}
function chooseReminderMode(repeat){
 const text=draft.trim();
 const title=reminderParts(text).title.slice(0,100);
 if(repeat){
  alarm(p.reminders.length,{type:7,on:true,name:title,days:'',time:p.routine.time});
  $('sheet').dataset.fromChat='1'
 }else taskEditor({kind:'other',day:today(),time:p.routine.time,mins:10,title,remind:true,chatText:text})
}
