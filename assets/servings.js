'use strict';

// Each diary entry keeps its own copy of product labels. A change to tomorrow's menu
// or a new price on the shopping list must never change yesterday's meal.
const servingModes=[['half','Половина'],['all','Всё'],['part','Доля, %'],['weight','Вес, г']];
const servingNumber=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2});
const partFields=['name','amount',...nutrients];
function servingMath(batch){
 const {items,mode,portion,output,percent}=batch;
 if(!items?.length&&!batch.total)return {error:'Добавь первый ингредиент'};
 let scale;
 if(mode==='weight'){
  if(!(output>0&&output<=50000))return {error:'Взвесь готовое блюдо без посуды'};
  if(!(portion>0&&portion<=output))return {error:'Проверь вес своей порции. Он должен быть в пределах веса блюда.'};
  scale=portion/output
 }else if(mode==='part'){
  if(!(percent>0&&percent<=100))return {error:'Укажи долю больше 0 и до 100 %'};
  scale=percent/100
 }else if(mode==='all'||mode==='half')scale=mode==='half' ? .5 : 1;
 else return {error:'Выбери размер порции'};
 const values=[];
 if(batch.total){
  const total=foodMath({...batch.total,basis:'1'});
  if(total.error)return total;
  values.push(total)
 }
 for(const item of batch.total?[]:items){
  if(!item.name?.trim())return {error:'Напиши название каждого ингредиента'};
  if(!(item.amount>=.1&&item.amount<=10000))return {error:'Укажи вес каждого ингредиента от 0,1 до 10 000 г'};
  const x=foodMath({...item,basis:'100',grams:item.amount},'ingredient');
  if(x.error)return {error:item.name+' · '+x.error};
  values.push(x)
 }
 const whole=foodTotals(values),math={};
 for(const k of nutrients)math[k]=whole[k]==null?null:foodValue(whole[k]*scale);
 if(math.k>30000)return {error:'Проверь вес порции и единицы измерения'};
 return {...math,batch,estimated:true,grams:mode==='weight'?portion:null,whole}
}

function readServing(f){
 const value=e=>e.value.trim()===''?null:Number(e.value);
 const mode=f.elements.serveMode.value;
 const total=$('wholeLabel')&&!$('wholeLabel').hidden?
  Object.fromEntries(nutrients.map(k=>[k,value(f.elements['whole_'+k])])):null;
 const items=total?[]:[...f.querySelectorAll('.batch-item')].map(row=>{
  const field=k=>row.querySelector('[data-part="'+k+'"]');
  const source=row.dataset.source;
  return {name:field('name').value.trim(),amount:value(field('amount')),...Object.fromEntries(nutrients.map(k=>[k,value(field(k))])),
   ...(['menu','sample','label','manual','unknown'].includes(source)?{source}:{})}
 });
 const byWeight=mode==='weight';
 return servingMath({items,total,mode,output:byWeight?value(f.elements.cooked):null,portion:byWeight?value(f.elements.portionGrams):null,percent:mode==='part'?value(f.elements.percent):null})
}
function servingAmount(batch){
 switch(batch.mode){
 case 'weight':return servingNumber(batch.portion)+' из '+servingNumber(batch.output)+' г';
 case 'part':return servingNumber(batch.percent)+' %';
 case 'half':return 'Половина';
 default:return 'Целиком'
 }
}
function servingLine(x){
 return (x.k==null?'Ккал не указаны':'≈ '+servingNumber(x.k)+' ккал')+' · '+['Б','Ж','У'].map((l,i)=>l+' '+(x['m'+i]==null?'—':servingNumber(x['m'+i]))).join(' · ')
}
function previewServing(){
 const f=$('food');if(!f?.batchDate)return;
 const mode=f.elements.serveMode.value;
 if(f.elements.valuesBy){
  const whole=f.elements.valuesBy.value==='whole';
  for(const node of [$('batchList'),$('wholeLabel')]){
   node.hidden=(node.id==='batchList')===whole;
   node.querySelectorAll('input,select').forEach(e=>e.disabled=node.hidden)
  }
 }
 for(const node of f.querySelectorAll('[data-portion-mode]')){
  node.hidden=node.dataset.portionMode!==mode;
  node.querySelectorAll('input').forEach(e=>e.disabled=node.hidden)
 }
 for(const row of f.querySelectorAll('.batch-item')){
  const name=row.querySelector('[data-part="name"]').value.trim();
  const amount=+row.querySelector('[data-part="amount"]').value;
  row.querySelector('summary span').textContent=name||'Ингредиент';
  row.querySelector('summary b').textContent=amount?servingNumber(amount)+' г':'';
  updateIngredientCaption(row,amount)
 }
 const x=readServing(f),out=$('foodPreview');
 if(f.menuRequest?.ingredients)return previewIngredients(f,x);
 if(x.error){out.textContent=x.error;return}
 const what=servingAmount(x.batch);
 const unknown=nutrients.some(k=>x[k]==null);
 if(p.hideNutrition){out.textContent='Моя порция · '+what;return}
 const line=x.k!=null?'<strong>≈ '+servingNumber(x.k)+' ккал</strong> · '+what:'Моя порция · '+what;
 const macroText=['Б','Ж','У'].map((l,i)=>x['m'+i]==null?'':l+' '+servingNumber(x['m'+i])+' г').filter(Boolean).join(' · ');
 out.innerHTML=line+(macroText?'<small>'+macroText+'</small>':'')+
  (mode!=='all'&&x.whole.k!=null?'<small>Всё блюдо · '+servingNumber(x.whole.k)+' ккал</small>':'')+
  (unknown?'<small>Учту только заполненные показатели.</small>':'')
}
function batchRow(item={},idx=0,expanded=false,report=null){
 const input=(key,label,max,min=0)=>`<label>${label}<input data-part="${key}" name="part${idx}_${key}" type="number" inputmode="decimal" min="${min}" max="${max}" step="any" value="${esc(item[key]??'')}" ${key==='amount'?'required':''}></label>`;
 const keep=report?.query?'':checkRow('part'+idx+'_keep','Сохранить в «Мои продукты»',false);
 const weight=input('amount','В блюде, г',10000,.1);
 const calorie=input('k','Ккал на 100 г',1000);
 const macros=`<div class="food-nutrients">${['Б','Ж','У'].map((t,i)=>input('m'+i,t+' на 100 г',100)).join('')}</div>`;
 const hidden=p.hideNutrition&&report;
 const values=hidden?weight+'<details class="part-numbers"><summary>Данные этикетки</summary>'+calorie+macros+keep+'</details>':
  '<div class="twin">'+weight+calorie+'</div>'+macros+keep;
 return `<details class="batch-item" data-index="${idx}" data-source="${esc(item.source||'')}" data-piece="${esc(item.pieceNote)}" data-reason="${esc(item.reason)}" ${expanded?'open':''}>
 <summary><div class="flex"><span>${esc(item.name||'Ингредиент')}</span><small data-part-info></small></div><b>${item.amount?servingNumber(+item.amount)+' г':''}</b></summary>
 ${item.offerDry?btn('useDryWeight:'+idx,item.key==='chicken'?'Взвешивал сырое филе':'Взвешивал до варки','outline full')+note('Если взвешивал после приготовления, укажи данные готового продукта.'):''}
 ${foodLabelPicker(true)}
 <label>Продукт<input data-part="name" name="part${idx}_name" required maxlength="90" value="${esc(item.name||'')}" placeholder="Например, рис сухой"></label>
 ${values}
 ${btn('dropPart:'+idx,'Убрать продукт','text-button batch-drop')}</details>`
}
function showServing(entry={},s=date,request=null){
 if(s>today())return toast('Отметь еду после приёма пищи');
 proposal=null;
 const b=entry.batch||{mode:'weight',items:[{}]},custom=!entry.batch;
 const items=b.items||[],menu=p.menus?.[s],options=meals.map(t=>choose(t,t,entry.meal||mealNow())).join('');
 const valuesBy=custom?`<label>Как посчитать?<select name="valuesBy"><option value="items">По ингредиентам</option><option value="whole">Знаю итог всего блюда</option></select></label>`:'';
 const whole=custom||b.total?`<details id="wholeLabel" ${custom?'open':''}><summary>Калории и БЖУ всего блюда</summary>
   ${num('whole_k','Ккал за всё блюдо',b.total?.k??'',30000,0,'placeholder="Или укажи все БЖУ"')}
   <div class="food-nutrients">${macroNames.map((x,i)=>num('whole_m'+i,x+', г',b.total?.['m'+i]??'',3000,0,'')).join('')}</div>
  </details>`:'';
 const details=valuesBy+whole+(b.total?'':`<details id="batchList" ${custom?'open':''}><summary>Состав блюда</summary>
  ${note('Укажи вес продуктов в том виде, для которого даны БЖУ. Учти масло и соус. Если калорий нет, посчитаю по трём БЖУ.')}
  <div id="parts">${items.map((item,i)=>batchRow(item,i,custom)).join('')}</div>
  ${btn('addPart',ic('plus')+' Ещё продукт','outline full')}
  ${menu?.items.length?`<label>Из продуктов в меню<select id="pickPart"><option value="">Выбрать продукт</option>${menu.items.map((v,i)=>choose(''+i,v.name,'')).join('')}</select></label>`:''}
  ${entry.menuId?note('Изменения состава останутся в этой записи. Меню и корзина сохранятся.'):''}</details>`);
 const modes=servingModes.map(([val,title])=>`<label><input type="radio" name="serveMode" value="${val}" ${b.mode===val?'checked':''}><span>${title}</span></label>`).join('');
 sheet(entry.id?'Изменить порцию':custom?'Домашнее блюдо':'Моя порция',
  tagText(prettyDate(s))+
  (request?.priorFood?note('Было · '+servingAmount(request.priorFood.batch)+'. Изменю эту порцию в дневнике. Время первого приёма сохранится, если его не менять.'):'')+
  form('food',
   fld('title','Блюдо',entry.title,'text','required maxlength=100 placeholder="Например, плов"')+
   `<div class="twin"><label>Приём пищи<select name="meal">${options}</select></label>${fld('time','Время',entry.time||secondsNow(),'time')}</div>`+
   (custom?details:'')+
   `<fieldset class="serve-modes"><legend>Сколько съедено?</legend>${modes}</fieldset>
   <div data-portion-mode="part" hidden>${num('percent','Доля от всего блюда, %',b.percent??'',100,.1)}</div>
   <div data-portion-mode="weight" hidden>
    <div class="twin">${num('cooked','После готовки, г',b.output??'',50000,.1)}${num('portionGrams','Моя порция, г',b.portion??'',50000,.1)}</div>
    ${note('Взвесь всё готовое блюдо без посуды, затем свою порцию.')}
   </div>
   <div class="estimate" id="foodPreview" aria-live="polite"></div>`+
   (custom?'':details),entry.id?'Сохранить изменения':'Записать в дневник')+
  (entry.id&&!request?.priorFood?btn('delFood:'+entry.id,'Удалить запись','danger full ghost'):''));
 const f=$('food');
 f.entry=entry;f.batchDate=s;f.menuRequest=request;f.nextPart=items.length;
 previewServing();f.initial=draftSignature(f)
}
function addPart(item={}){
 const f=$('food'),list=$('parts');if(!f?.batchDate)return;
 if(list.children.length>=60)return toast('В блюде уже 60 продуктов');
 for(const row of list.children)row.open=false;
 list.insertAdjacentHTML('beforeend',batchRow(item,f.nextPart++,true,f.menuRequest?.ingredients?f.menuRequest:null));
 list.lastElementChild.querySelector(item.name?'[data-part="amount"]':'[data-part="name"]').focus();
 previewServing()
}
document.addEventListener('change',e=>{
 if(e.target.id!=='pickPart'||!e.target.value)return;
 const f=$('food'),item=p.menus?.[f.batchDate]?.items[+e.target.value];e.target.value='';
 if(item)addPart({...item,name:edibleName(item.name)})
});
function servingClick(act,id){
 switch(act){
 case 'grainWeight':grainWeight(id);break;
 case 'batchMeal':showServing({origin:'Домашнее блюдо'});break;
 case 'addPart':addPart();break;
 case 'dropPart':{
  const row=$('food')?.elements['part'+id+'_name']?.closest('.batch-item');
  if(row){row.remove();previewServing();$('parts').nextElementSibling.focus()}break}
 case 'finishPortion':{
  const req=$('sheet').servingRequest;
  const entry=req&&partialDishes(req).find(item=>item.id===id);
  if(entry)completePortion(req,entry);else toast('Проверь порцию в дневнике');break}
 case 'choosePortion':{
  const req=$('sheet').servingRequest;
  if(req)openDish(id,req);break}
 default:return false
 }
 return true
}

function openDish(id,req=null){
 const s=req?.day||date,menu=p.menus?.[s],dish=menu?.dishes.find(d=>d.id===id);
 if(!dish||s>today())return toast('Проверь блюдо и дату приёма пищи');
 const previous=getDay(s).food?.find(f=>f.menuId===id);
 if(previous){
  if(req)return sheet('Блюдо уже записано',note(esc(previous.title)+' · '+prettyDate(s))+note('Вторую запись не добавлю. Порцию можно изменить в дневнике.')+btn('hide','Понятно','full action'));
  return meal(previous)
 }
 const items=dish.parts.map(part=>{
  const t=menu.items.find(v=>v.id===part.item);
  return {name:edibleName(t?.name||''),amount:part.amount,...Object.fromEntries(nutrients.map(k=>[k,t?.[k]??null]))}
 });
 showServing({title:dish.title,meal:dish.meal,menuId:id,origin:'По составу меню',batch:{items,mode:req?.mode||'all',percent:req?.percent,portion:req?.portion}},s,req)
}
// Deliberately narrow grammar. Only an explicit report of a meal may prefill a portion.
function partialDishes(req){
 return (getDay(req.day).food||[]).filter(f=>{
  const b=f.batch;
  return f.menuId&&(!req.meal||f.meal===req.meal)&&b&&(
   b.mode==='half'||b.mode==='part'&&b.percent>0&&b.percent<100||
   b.mode==='weight'&&b.portion>0&&b.portion<b.output)
 })
}
function completePortion(req,previous){
 const batch={...previous.batch,mode:'all'};
 showServing({...previous,batch},req.day,{...req,priorFood:previous})
}
function finishPortionRequest(req){
 const candidates=partialDishes(req);
 if(candidates.length===1)return completePortion(req,candidates[0]);
 if(!candidates.length)return sheet('Проверь дневник',note('За '+stamp(req.day)+' нет неполной порции из меню. Проверь запись, если это другое блюдо.')+
  btn('go:diary','Питание за день','action full')+btn('hide','Уточнить','ghost full'));
 sheet('Какое блюдо доел?',note('Изменю одну запись за '+dateInSentence(req.day)+'. Сначала покажу расчёт.')+
  candidates.map(f=>btn('finishPortion:'+f.id,esc(f.meal+' · '+f.title+' · '+servingAmount(f.batch)),'outline full')).join('')+btn('hide','Уточнить','ghost full'));
 $('sheet').servingRequest=req
}
function parseServing(text,selectedDay,now){
 const clean=foodName(text).replace(/[.!]+$/,'').replace(/[,]\s+/g,' ').replace(/(\d),(\d)/g,'$1.$2');
 const finish=clean.match(/^(?:(сегодня|вчера) )?(?:я )?доел[а]? (?:остальное|остат(?:ки|ок)|все|вторую половину|до конца)(?: (?:от |на )?(завтрак[а]?|обед[а]?|ужин[а]?|перекус[а]?))?$/);
 if(finish){
  const day=finish[1]==='вчера'?shift(now,-1):finish[1]==='сегодня'?now:selectedDay;
  return {text,day,finish:true,meal:meals.find(t=>t.toLowerCase()===finish[2]?.replace(/а$/,''))}
 }
 const match=clean.match(/^(?:(сегодня|вчера) )?(?:я )?съела? (?:(сегодня|вчера) )?(половину|половинку|пол|четверть|весь|всю|все|[¼½¾]|1\/2|1\/4|3\/4|\d+(?:\.\d+)?\s*(?:%|г|гр|грамм(?:а|ов)?))\s*(?:порци[юи] ?)?(?:на )?(завтрак[а]?|обед[а]?|ужин[а]?|перекус[а]?)?(?: из меню)?$/);
 if(!match||match[1]&&match[2])return null;
 const when=match[1]||match[2],amount=match[3],topic=match[4]?.replace(/а$/,'');
 const req={text,day:when==='вчера'?shift(now,-1):when==='сегодня'?now:selectedDay,meal:meals.find(t=>t.toLowerCase()===topic)};
 if(/^пол|^½|^1\/2/.test(amount))req.mode='half';
 else if(/^вс/.test(amount))req.mode='all';
 else if(/г/.test(amount)){req.mode='weight';req.portion=parseFloat(amount)}
 else {req.mode='part';req.percent=/^¼|^1\/4|^четв/.test(amount)?25:/^¾|^3\/4/.test(amount)?75:parseFloat(amount)}
 return req
}
function servingFromChat(text){
 const req=parseServing(text,date,today());if(!req)return reviewIngredients(text);
 const matching=p.menus?.[req.day]?.dishes.filter(d=>!req.meal||req.meal===d.meal)||[];
 if(req.day>today())toast('Укажи уже прошедший день или сегодня');
 else if(req.finish)finishPortionRequest(req);
 else if(!matching.length)sheet('Какое блюдо ты имеешь в виду?',note('На '+stamp(req.day)+' нет подходящего блюда в меню. Выбери готовое меню или запиши еду по названию.')+
   btn('go:kitchen','Меню и корзина','action full')+btn('hide','Уточнить в чате','outline full'));
 else if(matching.length===1)openDish(matching[0].id,req);
 else {
  sheet('Какое блюдо?',note(prettyDate(req.day)+' · '+(req.mode==='weight'?servingNumber(req.portion)+' г':servingAmount(req)))+
   matching.map(d=>btn('choosePortion:'+d.id,esc(d.meal+' · '+d.title),'full outline')).join(''));
  $('sheet').servingRequest=req
 }
 return true
}
function recordServingReply(req,entry,s){
 const part=req.ingredients?'1 порция':entry.batch?servingAmount(entry.batch):entry.grams?servingNumber(entry.grams)+' г':'';
 const details=req.ingredients?ingredientTotals(entry):null;
 const facts=details?entry.k==null?'Общий итог неизвестен':details.calories+'\n'+details.macros:entry.k==null?'':servingLine(entry);
 const label=[stamp(s),entry.meal,entry.title,part].filter(Boolean).join(' · ')+(p.hideNutrition||!facts?'':'\n'+facts);
 const source=req.ingredients||req.titleOnly?{date:req.chatDay,private:true,local:true}:{date,local:true};
 p.messages.push({...source,mine:true,text:req.text},{...source,id:uid(),text:'',logged:label,changes:[{type:'food',s,id:entry.id,revision:entry.revision,priorFood:req.priorFood}]});
 draft='';transcript=false
}

// Resolve the two weights before interpreting a calorie number as the amount eaten.
function foodWeights(text){
 const plain=foodName(text).replace(/(\d)\s+(?=\d{3}(?:[.,]|\s|$))/g,'$1').replace(/(\d),(\d)/g,'$1.$2');
 const kcal=plain.match(/(\d+(?:\.\d+)?)\s*(?:ккал|калори[а-я]*)/);
 const dayValue=plain.includes('вчера')?shift(today(),-1):plain.includes('сегодня')?today():date;
 const clock=plain.match(/(?:^|\s)([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
 const time=clock?clock[1].padStart(2,'0')+':'+clock[2]:secondsNow();
 const grams=m=>m?foodValue(+m[1]*(m[2].startsWith('к')?1000:1)):null;
 const request={text,day:dayValue,time,meal:mealNow(time)};
 const per100=/на\s*100\s*(?:г|гр)/.test(plain);
 const remainder=plain.replace(/на\s*100\s*(?:грамм[а-я]*|гр|г)\.?/g,'');
 const part=remainder.match(/(?:порци[яюи]|съела?|взяла?|мне|на тарелке)\s*[:=—-]?\s*(\d+(?:\.\d+)?)\s*(кг|килограмм[а-я]*|грамм[а-я]*|гр|г)(?![а-я])/);
 const rest=part?remainder.replace(part[0],''):remainder;
 const mass=rest.match(/(?:весит|вес|после готовки|получилось|вышло|выход|кастрюл[а-я]*|на все блюдо|блюд[а-я]*|приготовил[а]?)\s*[:=—-]?\s*(\d+(?:\.\d+)?)\s*(кг|килограмм[а-я]*|грамм[а-я]*|гр|г)(?![а-я])/);
 const title=plain.match(/(?:приготовила?|сварила?|испе[кч][а-я]*)\s+([а-я][а-я -]{1,39}?)(?=[,.!]| вес| на | \d)/)?.[1];
 return {...request,plain,per100,portion:grams(part),output:grams(mass),k:kcal?+kcal[1]:null,title:title?title[0].toUpperCase()+title.slice(1):'Домашнее блюдо'}
}
function weightedChat(text,macros,preview=false){
 if(labelFromCommand(text,macros,preview)||printedFoodQuestion(text,preview))return true;
 if(preview&&foodReportRequest(text,true))return true;
 const spec=foodWeights(text),{plain,day:s,portion,output,per100,time,meal:slot,k,title}=spec;
 if(/(?:(?:^|\s)(?:не|он|она|друг|завтра|позавчера|если|хочу|планирую|буду)(?:\s|$))|дней назад/.test(plain))return false;
 if(!per100&&(k!=null||macros?.label)&&/кастрюл|на вс[ею] |всего |весит|после готовки|выход|приготовил|вышло|получилось|все блюдо/.test(plain)&&
    (portion||/порци|съела?/.test(plain))&&(output||/кастрюл|на вс[ею] |все блюдо/.test(plain))){
  if(preview)return true;
  const batch={items:[],mode:'weight',portion,output,total:{...macros?.label,k}};
  showServing({title,meal:slot,time,batch,origin:'На всё готовое блюдо из чата'},s,spec);
  return true
 }
 if(per100&&!macros&&k!=null&&/съел|порци|посчитай|на этикетке/.test(plain)){
  if(preview)return true;
  const mealTitle=plain.match(/(?:съела?\s+(?:\d+(?:\.\d+)?\s*(?:грамм[а-я]*|г|гр)\s+)?|^)([а-я][а-я -]{1,40}?)(?= на 100|[,!.])/i)?.[1];
  if(s>today()){toast('Выбери уже наступивший день');return true}
  proposal=null;
  meal({title:mealTitle?mealTitle[0].toUpperCase()+mealTitle.slice(1):'По этикетке',meal:slot,time,basis:'100',k,grams:portion??'',origin:'Из чата · '+stamp(s)+' · Укажи вес того, что съел'});
  $('food').chatDay=s;$('food').menuRequest=spec;
  return true
 }
 const starchy=plain.match(/^(?:(?:вчера|сегодня) )?(?:я )?съела? \d+(?:\.\d+)?\s*(?:грамм[а-я]*|гр|г|кг) (овсянки|риса|гречки|макарон|пасты|булгура|хлопьев)[.!]?$/);
 if(!starchy||!portion||k!=null||macros)return false;
 if(preview)return true;
 const dish=({овсянки:'Овсянка',риса:'Рис',гречки:'Гречка',макарон:'Макароны',пасты:'Паста',булгура:'Булгур',хлопьев:'Хлопья'})[starchy[1]];
 sheet('Когда взвешивал?',note(dish+' · '+servingNumber(portion)+' г. У сухого и готового продукта разная пищевая ценность на 100 г.')+
  btn('grainWeight:dry','До приготовления','action full')+btn('grainWeight:cooked','После приготовления','outline full')+btn('hide','Уточнить в чате','ghost full'));
 $('sheet').servingRequest={...spec,title:dish};return true
}
function grainWeight(kind){
 const req=$('sheet').servingRequest;if(!req)return;
 if(req.day>today())return toast('Выбери уже наступивший день');
 const dry=kind==='dry';
 proposal=null;
 meal({title:req.title+' · '+(dry?'до приготовления':'после приготовления'),meal:req.meal,time:req.time,basis:'100',grams:req.portion,
  origin:stamp(req.day)+' · Введи данные на 100 г '+(dry?'сухого':'готового')+' продукта. Для простой записи хватит названия.'});
 $('food').chatDay=req.day;$('food').menuRequest=req
}
