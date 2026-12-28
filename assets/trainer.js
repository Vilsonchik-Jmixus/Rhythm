'use strict';
const coachPrompt='Ты личный тренер Риф в Rhythm. Помогай совмещать движение, питание, сон, отказ от вредных привычек и учёбу. Отвечай по-русски на «ты», без упрёков. До 3 коротких пунктов, если не просят подробнее. Учитывай только переданные сведения, пропуск не считай неудачей. Предложи один посильный шаг. /план — распредели доступное время, /совет — следующий шаг, /англ — мини-диалог, /код — задача с подсказкой. Если данных мало, задай один вопрос. Не придумывай записи и не обещай, что что-то сохранил. Не назначай лечение, диеты и дефицит калорий.';
const localCommands={'/цели':()=>go('goals'),'/итоги':()=>eveningReview(),'/неделя':overview,'/дневник':()=>go('journal'),'/еда':()=>go('diary'),'/привычки':()=>habitPicker(),'/таймер':()=>{date=today();go('study');$('focus')?.scrollIntoView()},'/тренер':trainerPanel,'/помощь':trainerPanel};
function command(text){
 let key=text.trim().toLowerCase();
 if(!Object.hasOwnProperty.call(localCommands,key)||attachment)return false;
 draft='';$('draft').value='';route();localCommands[key]();return true
}
function lite(text=draft){
 return p.trainer&&!medical&&!attachment&&/^\/(совет|план|англ|код)(?:\s|$)/i.test(text.trim())
}
function trainerPanel(){
 sheet('Личный тренер',trainerIntroNoLoop()+
 `<h2>На телефоне · без токенов</h2>${note('Команду можно нажать или ввести в чат.')}<div class="pills quick">${Object.keys(localCommands) .slice(0,7).map(k=>btn('local:'+k,k)).join('')}</div>
 <h2>Короткие запросы к ИИ</h2>${note('С тренером эти команды используют короткую инструкцию, без полной схемы дневника и без автозаписи. Выбранный контекст добавляется отдельно.')}
 ${['/план 30 минут','/совет','/англ','/код'].map(x=>btn('example:'+x,x,'full')).join('')}
 <details><summary>Что получит модель</summary><p>${esc(coachPrompt)}</p>${note('Инструкция добавляется к запросам вручную включённого режима. Настройки и записи не отправляются при включении.')}</details>`)
}
function trainerIntroNoLoop(){
 return btn(p.trainer?'stopTrainer':'startTrainer',p.trainer?'Выключить тренера':'Включить тренера','full action')
}
function trainerClick(act,id){
 if(act==='trainer')trainerPanel();
 if(act==='startTrainer'||act==='stopTrainer'){p.trainer=act==='startTrainer';done(p.trainer?'Тренер включён · /помощь откроет команды':'Тренер выключен')}
 if(act==='local'){hide();localCommands[id]()}
 if(act==='example'){if(draft||attachment)return toast('Сначала заверши черновик');p.trainer=true;save();promptChat(id+' ')}
}
