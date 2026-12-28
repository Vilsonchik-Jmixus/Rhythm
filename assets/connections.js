'use strict';
const services={
 openai:['OpenAI','gpt-5.4-mini','gpt-5.4','gpt-5.4-nano'],
 target:['Target Shop',...targetModels],
 claude:['Anthropic · Claude','claude-sonnet-4-6'],
 gemini:['Google · Gemini','gemini-2.5-flash'],
 deepseek:['DeepSeek','deepseek-flash','deepseek-v4-pro'],
 router:['OpenRouter','openai/gpt-5.4-mini'],
 custom:['Свой Chat Completions API']
};
let accountCache=null,addingModel=null;
function resetSession(){
 accountCache=null;addingModel=null;proposal=null;modelToken=null;returnAfterVoice=null;
 resetDaySession();resetChatState();
 resetCombinedShop()
}
function accounts(){
 if(!p)return {items:[]};
 if(accountCache?.profile===p.id)return accountCache;
 let result;
 try{
  if(Ritm.connections)result=JSON.parse(Ritm.connections(p.id));
  else{
   const type=targetShop()?'target':'openai';
   result=Ritm.connected(p.id)?{items:[{id:'legacy',type}],chat:'legacy',voice:type==='openai'?'legacy':''}:{items:[]}
  }
 }catch(e){result={error:true,items:[]}}
 if(!Array.isArray(result.items))return {error:true,items:[]};
 result.profile=p.id;accountCache=result;return result
}
function activeAccount(field='chat'){
 const ids=accounts();return ids.items.find(x=>x.id===ids[field])
}
function serviceName(entry=activeAccount()){
 if(!entry)return 'На телефоне';
 return entry.type==='custom'?entry.host:services[entry.type]?.[0]||'API'
}
function engine(){
 const key=activeAccount();
 const target=key?.type==='target',type=key?.type||'openai';
 const old=key?.id==='legacy'?(target?p.targetModel:p.openModel):null;
 const store=p.apiModels?.[key?.id]||old;
 return {type,target,compatible:type!=='openai',connection:key?.id,
  model:store?.model||services[type]?.[1]||'',level:store?.level||'auto'}
}
function provider(){return serviceName()+' · '+engine().model}
function aiSettings(){
 const ids=accounts(),e=engine(),active=activeAccount(),voice=activeAccount('voice');
 const link=ids.items.map((entry,i)=>{
  const selected=entry.id===ids.chat,mic=entry.id===ids.voice;
  const name=entry.name||serviceName(entry)+' · '+(i+1);
  return `<div class="key-row item"><div class="row">${dot('key',selected?'mint':'purple')}<div class="flex"><b>${esc(name)}</b>${note(esc(entry.host||serviceName(entry)))}</div>
   ${icon('eraseConnection:'+entry.id,'x','Удалить ключ '+esc(name))}</div>
   <div class="row">${btn('useChat:'+entry.id,selected?'✓ Чат':'Для чата',selected?'outline flex':'flex')}
    ${entry.type==='openai'?btn('useVoice:'+entry.id,mic?'✓ Голос':'Для голоса',mic?'outline flex':'flex'):''}</div></div>`
 }).join('');
 sheet('Модели и голос',
  (ids.error?'<div class="warn">Не удалось открыть хранилище ключей. Данные не перезаписаны.</div>':'')+
  (active?rows(selectionRow('models','wave',serviceName(active),e.model||'Выбери модель'))+ (e.target?btn('balance','Баланс Target Shop','full'):''):note('Регистрация в Rhythm не нужна. Ручные записи и план дня работают без ключа.'))+
  miniTitle('Мои подключения')+link+btn('addKey',ic('plus')+' Добавить API-ключ','action full')+
  note('Секреты зашифрованы на телефоне. Ключи не включаются в резервную копию. Доступ к профилю позволяет расходовать баланс API.')+
  miniTitle('Голосовой ввод')+
  note(voice?'OpenAI · gpt-transcribe. Запись до 60 секунд. Текст можно проверить перед отправкой.':'Для распознавания через OpenAI добавь отдельный ключ OpenAI. Платная подписка ChatGPT не подставляет ключ API.')+
  btn('androidSpeech',p.androidSpeech?'Использовать OpenAI для голоса':'Выбрать диктовку Android','outline full')+
  note(p.androidSpeech?'Выбрана диктовка Android. Системный сервис может обрабатывать голос в сети.':'Аудио не отправляется провайдеру текстового чата.')+
  btn('settings','Назад в профиль','ghost full'))
}
function newConnection(){
 if(!Ritm.addConnection)return toast('Добавление доступно на Android');
 sheet('Новое подключение',form('addConnection',
  `<label>Сервис<select name="service" id="service">${Object.entries(services).map(([id,[label]])=>choose(id,label,'openai')).join('')}</select></label>`+
  fld('name','Подпись ключа','','text','maxlength=40 placeholder="Например, личный" autocomplete=off')+
  '<div id="customUrl" hidden>'+fld('url','Полный адрес запроса','','url','maxlength=350 placeholder="https://example.org/v1/chat/completions"')+'</div>'+
  fld('model','Идентификатор модели',services.openai[1],'text','required maxlength=140 autocapitalize=off autocomplete=off')+
  note('Дальше Android покажет домен и поле ключа. Поддерживаются HTTPS, Bearer и формат OpenAI Chat Completions. Доступность модели, изображений и расходы зависят от сервиса. Не вводи ключ от другого сайта.'),'К вводу ключа'))
}
document.addEventListener('change',ev=>{
 if(ev.target.id==='service'){
  const f=ev.target.form.elements;
  f.model.value=services[ev.target.value][1]||'';
  $('customUrl').hidden=ev.target.value!=='custom';f.url.required=!$('customUrl').hidden;f.url.disabled=$('customUrl').hidden
 }
});
function connectionClick(act,id){
 if(['eraseConnection','useChat','useVoice','addKey'].includes(act)&&(pending||voicePending||autoReply)){
  toast('Сначала дождись ответа или останови запись');return true
 }
 switch(act){
 case 'dictateOnce':hide();dictate();break;
 case 'aiSettings':aiSettings();break;
 case 'addKey':newConnection();break;
 case 'androidSpeech':
  if(p.androidSpeech&&!activeAccount('voice')){toast('Сначала добавь ключ OpenAI');break}
  p.androidSpeech=!p.androidSpeech;save();aiSettings();break;
 case 'eraseConnection':case 'useChat':case 'useVoice':{
  const op={eraseConnection:'remove',useChat:'chat',useVoice:'voice'}[act];
  if(op==='remove'&&!confirm('Удалить этот ключ с телефона?'))break;
  if(!Ritm.changeConnection?.(p.id,op,id)){toast('Не удалось изменить ключ');break}
  if(op==='remove'&&p.apiModels)delete p.apiModels[id];
  if(op==='voice'){delete p.voiceConsent;p.androidSpeech=false}
  if(op==='chat'||op==='remove'){resetBalance();p.coachAI=false}
  accountCache=null;save();render();aiSettings();break}
 default:return false;
 }
 return true
}
function validModel(s){return /^[a-zA-Z0-9][a-zA-Z0-9_+./:@-]{0,139}$/.test(s)}
function connectionSubmit(f,r){
 if(!['addConnection','modelForm'].includes(f.id))return false;
 const model=(r.customModel?.trim()||r.model?.trim()||'');
 if(!validModel(model)){toast('Нужен ID модели латиницей без пробелов');return true}
 if(f.id==='addConnection'){
  if(r.service==='custom'){
   try{
    const url=new URL(r.url);
    if(url.protocol!=='https:'||url.search||url.hash||url.username||url.password||!url.pathname.endsWith('/chat/completions'))throw Error()
   }catch(e){toast('Укажи HTTPS-адрес, заканчивающийся на /chat/completions');return true}
  }
  addingModel=model;Ritm.addConnection(p.id,r.service,r.name.trim(),r.url||'')
 }else{
  const item=activeAccount();
  if(!item){aiSettings();return true}
  (p.apiModels??={})[item.id]={model,level:r.level||'auto'};
  done('Модель сохранена')
 }
 return true
}
window.keyResult=(id,status)=>{
 if(id!==p?.id)return;
 if(status!=='ok')return toast(status==='url'?'Проверь адрес подключения':'Проверь ключ и свободное место');
 accountCache=null;
 const item=activeAccount();
 if(item&&addingModel)(p.apiModels??={})[item.id]={model:addingModel,level:'auto'};
 addingModel=null;resetBalance();p.coachAI=false;save();render();aiSettings();toast('Ключ сохранён на телефоне')
};
function models(){
 const e=engine();
 if(!e.connection)return aiSettings();
 const choices=e.target?targetModels:(services[e.type]||[]).slice(1);
 sheet('Модель для чата',
  note(esc(serviceName())+' · Также для вопросов Рифа, если их персонализация включена.')+
  form('modelForm',`<label>Модель<select id="modelList" name="model">${modelOptions(choices,e.model)}</select></label>`+
  (e.target?btn('catalog','Обновить список Target Shop','ghost'):'')+
  fld('customModel','Или свой идентификатор','','text','maxlength=140 autocapitalize=off placeholder="ID из кабинета провайдера"')+
  (!e.compatible||e.target?`<label>Рассуждения<select name="level">${Object.entries(efforts).map(([id,t])=>choose(id,t,e.level)).join('')}</select></label>`:'')+
  note('Оставь «Авто», если модель не поддерживает выбор уровня. Рассуждения могут увеличить время и цену запроса.'),'Применить')+
  btn('aiSettings','Сменить ключ или провайдера','full'))
}
