'use strict'

// Limit this local edit to a declared egg stock and/or an explicit refusal of fish.
// Do not extract purchase quantities from a food log or silently drop a second wish.
function menuRevisionIntent(text){
 const t=foodName(text).replace(/шт\./g,'шт').replace(/[,;]\s*(?:а|и)\s+/g,', ');
 if(!/^(?:у меня |дома |есть |уже |яйц|яиц|[0-9]+ яй|одно яй|два яй|три яй|рыб|иваси|без |не хочу |не ем |убери |исключи |замени )/.test(t))return null;
 if(/(?:что приготовить|посчитай|предложи|подбери|завтрак|съел|съела|поел|запиши|добавь|купил|выпил)/.test(t))return null;
 const stock=/(?:яйц|яиц)/.test(t)&&/(?:^|\s)(?:дома|у меня|есть|уже)(?=$|[\s,.!])/.test(t);
 const fish=/(?:рыб|иваси)/.test(t)&&/(?:не хочу|не ем|без |убери|исключи|замени)/.test(t);
 if(!stock&&!fish)return null;
 const words={одно:1,один:1,два:2,три:3,четыре:4,пять:5,шесть:6,семь:7,восемь:8,девять:9,десять:10};
 const unclear={error:'Могу учесть запас яиц и заменить иваси на творог. Попробуй «Дома 3 яйца, рыбу не хочу».'};
 let eggs,replace=false;
 for(const part of t.split(/\s*(?:[,;!]|\.(?!\d)|\s+и\s+|\s+а\s+)\s*/).filter(Boolean)){
  if(/^(?:(?:рыб[уы]|иваси) (?:не хочу|не ем|убери|исключи)|(?:без|не хочу|не ем|убери|исключи) (?:рыб[уы]|иваси)(?: из меню)?|замени (?:рыбу|иваси) на творог)$/.test(part)){
   if(replace)return unclear;
   replace=true;continue
  }
  if(!stock||eggs!==undefined)return unclear;
  const tokens=part.replace(/у меня/g,' ').split(/\s+/).filter(x=>x&&!['дома','уже','есть','шт','штуки','штук'].includes(x));
  const names=tokens.filter(x=>['яйца','яйцо','яиц'].includes(x));
  if(names.length!==1||tokens.length>2)return unclear;
  const amount=tokens.find(x=>x!==names[0]);
  eggs=amount==null?null:/^\d{1,4}$/.test(amount)?+amount:words[amount];
  if(eggs!==null&&(!Number.isInteger(eggs)||eggs>2380))return unclear
 }
 return {eggs,replace}
}

// Keep the identity, quantities and remaining ingredients of each familiar dish.
// The grammar of an arbitrary user recipe is never rewritten by string substitution.
const curdSwaps=new Map([
 ['иваси с картофелем и салатом',['beet carrot fish potato','Картофель с творогом и салатом','Отвари картофель и свёклу. Натри свёклу и морковь. Разотри творог с ложкой воды и подай к картофелю с салатом.']],
 ['рыбные котлеты со свеклой',['beet egg fish oats potato','Картофельно-творожные котлеты со свёклой','Разомни отварной картофель с творогом. Вмешай яйцо и хлопья. Сформируй котлеты, запеки до полной готовности и подай с отварной свёклой.']],
 ['картофель с иваси',['fish potato','Картофель с творожным кремом','Запеки картофель до мягкости. Разотри творог с ложкой воды и выложи на разрезанные картофелины.']],
 ['свекольный салат с иваси',['beet egg fish','Свекольный салат с творогом и яйцом','Отвари свёклу до мягкости, яйцо вкрутую. Натри свёклу, добавь творог и рубленое яйцо.']],
 ['рыбные оладьи',['egg fish oats','Творожные оладьи','Разотри творог с яйцом и хлопьями. Дай хлопьям набухнуть, выложи небольшими порциями на пергамент и запеки до полной готовности.']],
 ['яйца с рыбной начинкой',['egg fish','Яйца с творожной начинкой','Отвари яйца вкрутую и разрежь пополам. Разотри желтки с творогом и наполни половинки белка.']]
]);

function menuRevisionPlan(source,intent){
 if(intent.error)return intent;
 const menu=JSON.parse(JSON.stringify(source)),before=shopping(source);
 const basic=kitchenBasics();
 const aliases=new Map();
 pantryFoods.forEach(([key,short],i)=>{
  for(const name of [short,basic[i].name])aliases.set(foodName(name),key)
 });
 for(const name of ['Яйцо','Яйца С2'])aliases.set(foodName(name),'egg');
 const key=item=>aliases.get(foodName(item.name));
 const named=k=>menu.items.filter(x=>key(x)===k);
 const eggs=named('egg'),fish=named('fish'),curds=named('curd');
 const egg=intent.eggs===undefined?null:eggs[0];
 if(intent.eggs!==undefined&&eggs.length!==1)return {error:'Не нашёл одну точную позицию «Яйца». Проверь названия и запас в корзине.'};
 const changed=[];
 if(intent.replace){
  if(fish.length!==1)return {error:'Для замены нужна одна позиция «Иваси». Другую рыбу лучше заменить вручную.'};
  if(menu.ideaOmit?.includes('curd'))return {error:'Творог в исключениях, поэтому я его не добавил. Выбери другую замену в меню.'};
  if(curds.length!==1)return {error:'Для замены нужен один вид творога. Проверь состав, упаковку и цену в корзине.'};
  const itemKey=new Map(menu.items.map(x=>[x.id,key(x)]));
  const unsupported={error:'Не узнал состав рыбного блюда. Открой его в меню и проверь продукты вручную.'};
  for(const dish of menu.dishes){
   const parts=dish.parts.filter(t=>t.item===fish[0].id);
   if(!parts.length){
    const labels=dish.parts.map(t=>menu.items.find(x=>x.id===t.item)?.name);
    if(/иваси|рыб[а-я]*|лосос|форел|скумбри|треск[аиу]|тун(?:ец|ц)|горбуш|сельд|сардин/.test(foodName([dish.title,dish.recipe,...labels].join(' '))))return unsupported;
    continue
   }
   if((p.days[date]?.food||[]).some(t=>t.menuId===dish.id))return {error:'«'+dish.title+'» уже в дневнике. Менять съеденное блюдо не буду.'};
   const rule=curdSwaps.get(foodName(dish.title));
   const keys=dish.parts.map(t=>itemKey.get(t.item)).sort().join(' ');
   const potato=keys==='beet egg fish potato'&&rule?.[0]==='beet egg fish';
   if(!rule||keys!==rule[0]&&!potato||parts.length!==1||!Number.isFinite(parts[0].amount)||parts[0].amount<=0)return unsupported;
   if(menu.dishes.some(other=>other!==dish&&other.meal===dish.meal&&foodName(other.title)===foodName(rule[1])))return {error:'Такое блюдо уже есть в этом приёме пищи. Выбери замену вручную.'};
   changed.push({id:dish.id,meal:dish.meal,from:dish.title,to:rule[1],grams:parts[0].amount});
   parts[0].item=curds[0].id;
   dish.title=rule[1];dish.recipe=rule[2]+(potato?' Добавь кубики отварного картофеля.':'')
  }
  if(!changed.length)return {error:'В выбранных блюдах нет иваси. Проверь состав в меню.'};
  // Keep the pack price for later ideas. A real home stock must not disappear.
  menu.ideaPrices={...menu.ideaPrices,fish:{price:fish[0].price,pack:fish[0].pack}};
  menu.ideaOmit=[...new Set([...(menu.ideaOmit||[]),'fish'])];
  if(!fish[0].home)menu.items=menu.items.filter(x=>x.id!==fish[0].id)
 }
 const need=egg?before.products.find(x=>x.id===egg.id).grams:0;
 const previousFacts=foodTotals(source.dishes.map(d=>recipeTotals(source,d)));
 return {menu,before,changed,egg,need,eggs:intent.eggs,keptFish:!!(intent.replace&&fish[0].home),previousFacts}
}

function menuRevisionQuote(plan,quantity){
 const {menu,before,egg,changed}=plan;
 if(egg){
  if(quantity===''||quantity==null||!Number.isInteger(+quantity)||+quantity<0||+quantity>2380)
   return {error:quantity===''?'Укажи запас, и я сравню стоимость покупок.':'Введи целое число от 0 до 2 380.'};
  egg.home=42*Number(quantity)
 }
 const total=shopping(menu);
 const affected=before.products.find(x=>menu.checked?.[x.id]&&total.products.find(t=>t.id===x.id)?.packs!==x.packs);
 const oldEgg=egg&&before.products.find(t=>t.id===egg.id);
 const diff=before.missing||total.missing?null:cash(before.checkout-total.checkout);
 let error='';
 if(affected)error='Уже куплен товар «'+affected.name+'». Изменится число упаковок. Проверь отметку в корзине.';
 else if(total.missing)error='Не хватает цены на «'+total.products.find(x=>x.priceTotal==null).name+'». Уточни её в корзине.';
 else if(total.checkout>menu.budget)error='Не хватает '+rub(total.checkout-menu.budget)+' до стоимости корзины.';
 else if(!changed.length&&oldEgg&&oldEgg.home===egg.home)error='Этот запас уже учтён.';
 return {total,diff,error,checkBasket:affected||total.missing}
}

function menuRevisionPreview(f){
 const plan=f.revision;
 const {menu,before,changed,egg}=plan;
 const {total,diff,error,checkBasket}=menuRevisionQuote(plan,f.elements.eggs?.value);
 const shortcut=f.querySelector('[data-act="revisionEnough"]');
 if(shortcut){
  const n=Math.ceil(plan.need/42);
  shortcut.disabled=Number(f.elements.eggs.value)===n;
  shortcut.textContent=(shortcut.disabled?'На меню ':'Указать ')+n+' шт.'
 }
 f.querySelector('button.action').disabled=!!error;
 const output=$('revisionFigures');
 if(!total){output.innerHTML=note(esc(error));return}
 const eggRow=egg&&total.products.find(x=>x.id===egg.id);
 const eggInfo=eggRow?(eggRow.packs?'Яйца · докупить '+eggRow.packs+' уп.':'Яйца покупать не нужно'):'';
 const summary=diff==null?'':diff>0?'Меньше на '+rub(diff):diff<0?'Больше на '+rub(-diff):'Стоимость прежняя';
 const packs=before.products.map(x=>{
  const count=total.products.find(t=>t.id===x.id)?.packs||0;
  return count===x.packs?'':`<div class="split revision-row"><span>${esc(edibleName(x.name))}</span><b>${x.packs} → ${count} уп.</b></div>`
 }).join('');
 const facts=v=>(v.k==null?'Ккал не указаны':'≈ '+fmt(v.k)+' ккал')+'<br>'+foodUnits(v);
 const nextFacts=foodTotals(menu.dishes.map(d=>recipeTotals(menu,d)));
 output.innerHTML=`<div class="revision-total">
  <small>Чек на день · бюджет ${rubShort(menu.budget)}</small>
  <div>${basketAmount(before)} → <strong>${basketAmount(total)}</strong></div>
  ${note([summary,eggInfo].filter(Boolean).join(' · '))}</div>`+
  (error?note(esc(error)):'')+(checkBasket?btn('revisionBasket','Проверить корзину','text-button'):'')+
  `<details><summary>${changed.length?'Блюда и покупки':'Покупки'}</summary>
   ${changed.map(x=>`<p><b>${esc(x.meal)} · ${fmt(x.grams)} г творога вместо иваси</b><br>${esc(x.from)} → ${esc(x.to)}</p>`).join('')}
   ${packs||note('Число упаковок прежнее.')}
   ${plan.keptFish?note('Иваси останутся в домашних запасах. Покупать их не нужно.'):''}
   ${p.hideNutrition?'':changed.length?note('На человека до замены · '+facts(plan.previousFacts))+note('После замены · '+facts(nextFacts)):note('Калории и БЖУ прежние.')}
   ${note('Цены и порции примерные. Проверь состав и этикетки.')}</details>`
}

function menuRevisionNotice(reason){
 sheet('Меню не менял',note(esc(reason))+btn('hide','Уточнить запрос','full action')+btn('go:kitchen','Открыть меню','full'))
}
function reviseMenuFromChat(text){
 const source=kitchenNow();
 if(!source?.dishes?.length)return false;
 const intent=menuRevisionIntent(text);
 if(!intent)return false;
 const plan=menuRevisionPlan(source,intent);
 if(plan.error){menuRevisionNotice(plan.error);return true}
 const {egg,need,eggs,changed}=plan;
 const enough=Math.ceil(need/42);
 const stock=egg?`<div class="revision-stock">
  ${fld('eggs','Всего яиц дома, шт.',eggs??'','number','required min="0" max="2380" step="1" inputmode="numeric" placeholder="Сколько?"')}
  ${enough&&enough<=2380?btn('revisionEnough','Указать '+enough+' шт.','text-button') :''}
 </div>`+note('Для меню нужно '+fmt(need)+' г · одно яйцо ≈ 42 г без скорлупы.'):'';
 const message=changed.length?'Заменю иваси на творог '+(changed.length===1?'в одном блюде.':'в '+changed.length+' блюдах.'):'Обновлю запас яиц. Блюда останутся прежними.';
 sheet('Пересчитать меню?',form('reviseMenuForm',
  `<div class="task-brief"><div class="flex">${tagText(stamp(date)+' · '+source.people+' чел.')}${note(message)}</div>${reef('listen','small-pet')}</div>`+
  stock+'<div id="revisionFigures" aria-live="polite"></div>'+note('Дневник не изменится.'),'Применить изменения')+
  btn('hide','Оставить как есть','full ghost'));
 const f=$('reviseMenuForm');
 f.revision={...plan,source:JSON.stringify(source),person:p.id,date,original:draft};
 f.addEventListener('input',()=>menuRevisionPreview(f));
 menuRevisionPreview(f);return true
}
function reviseMenuClick(act,id){
 if(act==='revisionBasket'){foodTab='cart';go('kitchen');return true}
 if(act!=='revisionEnough')return false;
 const f=$('reviseMenuForm');
 if(f?.revision?.egg){f.elements.eggs.value=Math.ceil(f.revision.need/42);menuRevisionPreview(f)}
 return true
}
function reviseMenuSubmit(f,r){
 if(f.id!=='reviseMenuForm')return false;
 const plan=f.revision;
 if(!plan||f!==$('reviseMenuForm')||plan.person!==p.id||plan.date!==date||
    plan.source!==JSON.stringify(kitchenNow())||plan.changed.some(d=>(p.days[date]?.food||[]).some(t=>t.menuId===d.id))){
  menuRevisionNotice('Данные изменились. Открой подбор заново.');return true
 }
 if(menuRevisionQuote(plan,r.eggs).error){menuRevisionPreview(f);return true}
 p.menus[date]=plan.menu;
 if(!save())return true;
 if(draft===plan.original){draft='';transcript=false}
 foodTab='menu';go('kitchen');toast('Меню обновлено. Дневник не изменился.');reactReef();
 return true
}
