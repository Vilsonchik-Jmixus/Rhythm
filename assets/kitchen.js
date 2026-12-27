'use strict';

// Calculate from the original label on every edit. Unknown values stay unknown.
const roundFood=n=>Math.round((n+Number.EPSILON)*10)/10;
const nutrients=['k','m0','m1','m2'];
const macroNames=['Белки','Жиры','Углеводы'];
const meals=['Завтрак','Обед','Ужин','Перекус'];
const mealNow=(time='')=>{const h=time?+time.slice(0,2):new Date().getHours();return meals[h<6?3:h<12?0:h<17?1:h<22?2:3]};
const macroEnergy=(b,f,c)=>4*b+9*f+4*c;
const macroLine=f=>['Б','Ж','У'].map((l,i)=>l+' '+(f['m'+i]==null?'—':fmt(+f['m'+i]))).join('  ·  ');
const foodUnits=f=>['Б','Ж','У'].map((l,i)=>l+' '+(f['m'+i]==null?'—':fmt(+f['m'+i])+' г')).join(' · ');
// Remove floating-point noise while keeping the unrounded label and the whole serving.
const foodValue=n=>Number(n.toPrecision(14));
const foodTotals=list=>Object.fromEntries(nutrients.map(k=>[k,list.length&&list.every(v=>Number.isFinite(v[k]))?foodValue(sum(list,k)):null]));
function foodMath(data,mode='calculate'){
 const ingredient=mode==='ingredient';
 const basis=data.basis==='100'?'100':'1',grams=basis==='100'?Number(data.grams):null;
 if(basis==='100'&&!(grams>=(ingredient ? 0.1 : 1)&&grams<=10000))return {error:'Укажи порцию от 1 до 10 000 г'};
 const factor=basis==='100'?grams/100:1;
 const label={};
 for(let k of nutrients){
  let x=data[k];
  if(x==null||String(x).trim()===''){label[k]=null;continue}
  x=Number(String(x).replace(',','.'));
  const limit=basis==='100'?(k==='k'?1000:100):(k==='k'?30000:3000);
  if(!Number.isFinite(x)||x<0||x>limit)return {error:'Проверь калории и БЖУ'};
  label[k]=x
 }
 const complete=label.m0!=null&&label.m1!=null&&label.m2!=null;
 const macroK=complete?macroEnergy(label.m0,label.m1,label.m2):null;
 if(mode==='calculate'&&label.k==null&&!complete)return {error:'Укажи калории или все три значения БЖУ'};
 if(basis==='100'&&label.m0+label.m1+label.m2>101)return {error:'На 100 г продукта приходится больше 100 г БЖУ'};
 const out={basis,grams,label,estimated:label.k==null&&complete,fromBju:complete?foodValue(macroK*factor):null};
 for(let k of nutrients){
  const n=k==='k'?label.k??macroK:label[k];
  out[k]=n==null?null:foodValue(n*factor)
 }
 if(!ingredient&&out.k>30000)return {error:'Проверь размер порции и единицы'};
 return out
}
function meal(r={}){
 if(r.batch)return showServing(r);
 editId=r.id;
 const basis=r.basis||'1',src=r.label||r;
 const quantity=r.grams??100;
 const options=meals.map(t=>choose(t,t,r.meal||mealNow())).join('');
 const records=Object.keys(p.days).sort().reverse().flatMap(k=>p.days[k].food||[]);
 const seen=new Set(),recent=records.filter(f=>{if(seen.has(f.title))return false;seen.add(f.title);return true}).slice(0,8);
 sheet(editId?'Изменить блюдо':'Добавить еду',
  (!r.title&&recent.length?'<details><summary>Повторить недавнее</summary>'+recent.map(f=>btn('repeatFood:'+f.id,esc(f.title)+(p.hideNutrition||f.k==null?'':' · '+fmt(+f.k)+' ккал'),'full')).join('')+'</details>':'')+
  form('food',
   fld('title','Блюдо или продукт',r.title,'text','required maxlength=100 placeholder="Например, овсянка с творогом"')+
   `<div class="twin"><label>Приём пищи<select name="meal">${options}</select></label>${fld('time','Время',r.time||secondsNow(),'time')}</div>`+
   (p.hideNutrition?'<details class="meal-data"><summary>Указать калории и БЖУ</summary>':'')+
   `<label>Пищевая ценность<select name="basis">${choose('1','За всю порцию',basis)}${choose('100','На 100 г продукта',basis)}</select></label>
   <div id="portion" ${basis==='100'?'':'hidden'}>${num('grams','Вес порции, г',quantity,10000,1,'inputmode="decimal"')}</div>`+
   num('k','Ккал с этикетки',src.k??'',30000,0,'placeholder="Или оставь пустым для расчёта"')+
   `<div class="food-nutrients">${macroNames.map((x,i)=>num('m'+i,x+', г',src['m'+i]??'',3000,0,'')).join('')}</div>
    <div id="foodPreview" class="estimate" aria-live="polite"></div>`+
   note('Для записи хватит названия. Если укажешь все три БЖУ, посчитаю калории. У значения с этикетки приоритет.')+
   (p.hideNutrition?'</details>':'')+
   (r.origin?note('Источник · '+esc(r.origin)):''),
   editId?'Сохранить изменения':'Записать в дневник')+
   (editId?btn('delFood:'+editId,'Удалить запись','danger full ghost'):''));
 $('food').entry=r;updateFoodPreview()
}
function updateFoodPreview(){
 const f=$('food');if(!f)return;
 const data=Object.fromEntries(new FormData(f));
 const m=foodMath(data,'diary');
 $('foodPreview').innerHTML=m.error?esc(m.error):m.k==null?
  (nutrients.every(k=>m[k]==null)?'Можно записать без подсчёта':foodUnits(m)+'<small>Сохраню заполненные поля</small>'):
  `<strong>${m.estimated?'≈ ':''}${fmt(m.k)} ккал</strong> · за порцию<small>${foodUnits(m)}</small>`+
  (m.estimated?'<small>По БЖУ · 4 × Б + 9 × Ж + 4 × У</small>':m.fromBju!=null&&Math.abs(m.fromBju-m.k)>1?`<small>По БЖУ ≈ ${fmt(m.fromBju)} ккал. Запишу значение с этикетки.</small>`:'')
}
function saveFood(f,r){
 if(!f.isConnected||f.recorded)return;
 const s=f.batchDate||f.chatDay||date,old=f.entry;
 if(s>today())return toast('Для будущего дня используй меню. Еду отмечай после приёма пищи.');
 if(s===today()&&r.time>secondsNow())return toast('Укажи время, которое уже наступило');
 if(!r.title.trim())return toast('Напиши название блюда');
 const v=f.batchDate?readServing(f):foodMath(r,'diary');
 if(v.error)return toast(v.error);
 const entry={...v,id:old.id||uid(),revision:uid(),title:r.title.trim(),meal:r.meal,time:r.time,origin:old.origin||'',menuId:old.menuId||''};
 const list=day(s).food;
 if(!old.id&&old.menuId&&list.some(f=>f.menuId===old.menuId))return toast('Это блюдо уже есть в дневнике');
 if(old.id){
  const index=list.findIndex(k=>k.id===old.id);
  if(index<0)return toast('Открой блюдо заново');
  list[index]=entry
 }else list.push(entry);
 f.recorded=true;
 if(f.menuRequest)recordServingReply(f.menuRequest,entry,s);
 recordProposal();done(p.hideNutrition||v.k==null?'Блюдо записано':'Записано · '+fmt(v.k)+' ккал');reactReef();
 if(f.menuRequest)jump()
}
function diaryEnergy(list){
 const count=list.filter(f=>f.k!=null).length;
 return count?(count<list.length?'от ':'')+fmt(sum(list,'k'))+' ккал':''
}
function nutrition(){
 const list=day().food,kcal=total(),show=!p.hideNutrition;
 const grouped=[...new Set(list.map(f=>f.meal||'Другие записи'))].sort((a,b)=>(meals.includes(a)?meals.indexOf(a):5)-(meals.includes(b)?meals.indexOf(b):5));
 const parts=grouped.map(k=>({name:k,items:list.filter(f=>(f.meal||'Другие записи')===k)}));
 const summary=parts.map(g=>({name:g.name,value:sum(g.items,'k')}));
 const partial=list.some(f=>nutrients.some(k=>f[k]==null));
 const knownK=list.filter(f=>f.k!=null).length;
 const macros=macroNames.map((m,i)=>{
  const goal=p.macros?.[i],n=sum(list,'m'+i),known=list.filter(f=>f['m'+i]!=null).length;
  const amount=known===list.length&&known?fmt(n)+' г':known&&n?'от '+fmt(n)+' г':'—';
  return `<div><small>${m}</small><b>${amount}</b>${goal&&known?track(n,goal,['#41e4ce','#a4aaff','#ffbb80'][i])+`<small>из ${fmt(+goal)} г</small>`:''}</div>`
 }).join('');
 const units=parts.map((g,i)=>`<div class="meal-group">
 <div class="split"><b><i class="meal-dot paint-${i}"></i>${esc(g.name)}</b>${show?'<b>'+diaryEnergy(g.items)+'</b>':''}</div>
 ${g.items.map(f=>{
  const details=[f.time?esc(f.time):'',show&&nutrients.slice(1).some(k=>f[k]!=null)?foodUnits(f):''].filter(Boolean).join(' · ');
  return `<button type="button" class="food-entry row" data-act="meal:${f.id}">
   <span class="flex">${esc(f.title)}${show&&f.grams?' · '+fmt(f.grams)+' г':''}<small>${details}</small></span>${ic('edit')}</button>`
 }).join('')}</div>`).join('');
 const numbers=`<button type="button" class="food-hero" data-act="target"><b>${knownK?fmt(kcal):'—'}</b>
  <span>ккал ${p.target?'из '+fmt(+p.target):knownK?'записано':'не указаны'}</span>
  ${knownK&&knownK<list.length?'<small>По '+knownK+' из '+list.length+' записей</small>':''}</button>
  ${kcal?`<div class="segments">${summary.map((t,i)=>`<i class="paint-${i}" style="width:${t.value*100/kcal}%"></i>`).join('')}</div>
   <div class="legend">${summary.map((t,i)=>t.value?`<span><i class="meal-dot paint-${i}"></i>${esc(t.name)}</span>`:'').join('')}</div>`:''}
  <div class="food-nutrients">${macros}</div>
  ${partial?note('Учтены только заполненные поля. Прочерк означает, что данных нет.'):''}`;
 return `<section class="nutrition">
  ${show?numbers:''}
  ${btn('nutritionNumbers',show?'Скрыть калории и БЖУ':'Показать калории и БЖУ','text-button nutrition-toggle')}
  ${miniTitle('Приёмы пищи',show?icon('target','tune','Цель и БЖУ'):'')}
  ${units?rows(units):note(show?'Добавь блюдо вручную, по БЖУ или по фото.':'Для записи достаточно названия блюда.')}
  ${btn('meal',ic('plus')+' Добавить еду','action full')}
  <div class="two-actions">${btn('photo',ic('photo')+' По фото','row center')}${btn('foodChat',ic('wave')+' По БЖУ','row center')}</div>
  ${miniTitle('Планирование')}
  ${rows(selectionRow('batchMeal','food','Домашнее блюдо','Рассчитать порцию по составу и весу','mint')+selectionRow('go:kitchen','basket','Меню и корзина','Что приготовить и сколько докупить','amber')+selectionRow('waterPanel','water','Вода',day().water!=null?fmt(day().water)+' мл':'Мой объём за день','sky'))}
  ${show?`<details class="food-weight"><summary>Как посчитано</summary>${note('Суммирую только записи дневника. Меню и покупки здесь не учитываются. Для записей без ккал беру 4 ккал на грамм белков и углеводов, 9 на грамм жиров. Значения приблизительные.')}</details>`:''}
  <details class="food-weight"><summary>Вес ${show&&day().weight?'· '+fmt(+day().weight)+' кг':''}</summary>${weightBlock()}</details>
 </section>`
}
document.addEventListener('input',e=>{
 if(e.target.form?.id==='food')e.target.form.batchDate?previewServing():updateFoodPreview();
 if(e.target.form?.id==='productForm'&&e.target.name==='name')$('productMatch').hidden=true
});

// Prices are editable sample data, never a promise of availability or medical advice.
const cash=n=>Math.round(n*100+Math.sign(n)*Number.EPSILON*Math.abs(n*100))/100;
const rub=n=>n==null?'—':cash(n).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₽';
const rubShort=n=>n==null?'—':cash(n).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
const kitchenNow=()=>p.menus?.[date];
const foodName=name=>String(name).trim().toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/\s+/g,' ');
let foodTab='menu',kitchenOffer=null,mealRequest=null;
function kitchenBasics(){
 const entries=[
  ['Овсяные хлопья',400,53.99,12,6,66,380],
  ['Творог 5%',180,75.99,16,5,3,120],
  ['Яйца С2 · 10 шт.',420,71.99,12.7,11.5,.7,157],
  ['Иваси в томате',245,187.99,17,16,2,220],
  ['Картофель',600,28.79,2,.4,16.3,77],
  ['Морковь',300,14.4,1.3,.2,6.8,41],
  ['Свёкла',300,15.9,1.5,.1,8.8,42]
 ];
 return entries.map(([name,pack,price,m0,m1,m2,k])=>({id:uid(),name,pack,price,m0,m1,m2,k,home:0}))
}
function exampleBasket(){
 const items=kitchenBasics();
 const dishes=[
  ['Завтрак','Овсянка с творогом',[80,100,0,0,0,100,0],'Свари хлопья с тёртой морковью. Добавь творог в тёплую кашу.'],
  ['Обед','Иваси с картофелем и салатом',[0,0,0,160,300,50,100],'Отвари картофель и свёклу. Натри свёклу и морковь. Подавай с рыбой и картофелем.'],
  ['Перекус','Яйца и морковные палочки',[0,80,84,0,0,100,0],'Отвари два яйца вкрутую. Нарежь морковь и подай с творогом.'],
  ['Ужин','Рыбные котлеты со свёклой',[20,0,42,85,200,0,150],'Разомни отварной картофель с рыбой. Вмешай яйцо и хлопья. Запеки котлеты до полной готовности, подай со свёклой.']
 ].map(([meal,title,grams,recipe])=>({id:uid(),meal,title,recipe,parts:grams.flatMap((amount,i)=>amount?[{item:items[i].id,amount}]:[])}));
 return {source:'example',shop:'Глобус',budget:500,people:1,items,dishes,checked:{}}
}
function recipeTotals(menu,recipe){
 const parts=[],amounts=[];
 let cost=0;
 for(const part of recipe.parts){
  const item=menu.items.find(x=>x.id===part.item),g=Number(part.amount);
  amounts.push(item?foodMath({...item,basis:'100',grams:g},'ingredient'):{});
  if(item?.price==null||!item.pack)cost=null;
  else if(cost!==null)cost+=item.price*g/item.pack;
  parts.push({name:item?.name||'Уточни продукт',amount:g})
 }
 return {...foodTotals(amounts),cost:cost===null?null:cash(cost),parts}
}
function shopping(menu,days=1){
 const required=new Map();
 let known=0,portion=0,missing=0;
 // Integer tenths keep 0.1 + 0.2 grams from costing an extra pack.
 for(const dish of menu.dishes)for(const part of dish.parts)
  required.set(part.item,(required.get(part.item)||0)+Math.round(part.amount*10));
 const products=menu.items.map(item=>{
  const need=(required.get(item.id)||0)*menu.people*days;
  const home=Math.round((item.home??0)*10),pack=Math.round(item.pack*10);
  const buy=Math.max(0,need-home),packs=Math.ceil(buy/pack);
  const price=packs===0?0:item.price==null?null:cash(item.price*packs);
  if(price==null)missing++;
  else known+=price;
  if(need&&item.price==null)portion=null;
  else if(portion!==null&&need)portion+=item.price*need/pack;
  return {...item,home:home/10,grams:need/10,buy:buy/10,packs,priceTotal:price,left:(home+packs*pack-need)/10}
 });
 return {checkout:missing?null:cash(known),known:cash(known),portion:portion==null?null:cash(portion),missing,products}
}
function updateBasketChecks(previous,menu){
 const before=new Map(previous.products.map(x=>[x.id,x]));
 for(const item of shopping(menu).products){
  const old=before.get(item.id);
  if(item.packs!==old?.packs||item.pack!==old?.pack)delete menu.checked[item.id]
 }
}
function basketAmount(total){
 if(!total.missing)return rub(total.checkout);
 return total.known?'от '+rub(total.known):'Уточни цены'
}
function foodStatus(menu){
 const total=shopping(menu),rest=cash(menu.budget-total.known);
 const amounts=foodTotals(menu.dishes.map(r=>recipeTotals(menu,r)));
 const incomplete=nutrients.some(k=>amounts[k]==null);
 const amount=amounts.k==null?'ккал не указаны':'≈ '+fmt(amounts.k)+' ккал';
 return `<section class="basket-total">
  <div class="split">${tagText((total.missing?'Известные цены':menu.fromIdeas?'Оценка чека':'На кассе')+(menu.shop?' · '+esc(menu.shop):'')+' · '+menu.people+' чел.')}${icon('menuPrefs','tune','Бюджет и люди')}</div>
  <div class="cash-total">${basketAmount(total)} <small>${total.missing&&!total.known?'· бюджет':'из'} ${rubShort(menu.budget)}</small></div>
  ${track(total.known,menu.budget,rest<0?'#ff9b81':'var(--aqua)')}
  <div class="split"><span>${total.missing?'Без цены · '+total.missing:rest<0?'Сверх бюджета':'Остаётся'}</span><b>${total.missing?(rest<0?'Сверх бюджета':'Итог неполный'):rub(Math.abs(rest))}</b></div>
  ${total.portion!=null&&menu.dishes.length?note('Стоимость порций · '+rub(total.portion)+' на всех'):''}
  ${!p.hideNutrition&&menu.dishes.length?`<div class="portion-summary">На человека · ${amount}<div class="macro-all">${foodUnits(amounts)}</div>${incomplete?note('Прочерк означает, что данных не хватает.'):''}</div>`:''}</section>`
}
// A pack of ten eggs is not a recipe quantity. Show the edible amount per serving.
const edibleName=name=>name==='Яйца С2 · 10 шт.'?'Яйца С2':name;
const partAmount=t=>t.name==='Яйца С2 · 10 шт.'&&t.amount%42===0?
 fmt(t.amount/42)+' шт. ('+fmt(t.amount)+' г)':fmt(t.amount)+' г';
function menuDishCard(menu,r){
 const v=recipeTotals(menu,r),logged=day().food.some(f=>f.menuId===r.id);
 return `<article class="card recipe"><div class="split">${tagText(esc(r.meal))}${icon('recipe:'+r.id,'edit','Изменить блюдо')}</div>
 <h3>${esc(r.title)}</h3>
 ${p.hideNutrition?'':note((v.k!=null?'≈ '+fmt(v.k)+' ккал':'Калории не указаны')+' · '+foodUnits(v))}
 <details><summary>Состав и приготовление</summary>
 ${v.parts.map(t=>`<div class="split item"><span>${esc(edibleName(t.name))}</span><b>${partAmount(t)}</b></div>`).join('')}
 <p>${esc(r.recipe)}</p>${note('Одна порция'+(v.cost!=null?' · '+rub(v.cost):''))}</details>
 ${btn('eat:'+r.id,logged?'Открыть запись':date>today()?'Записать в день приёма':'Я поел · проверить','full '+(logged?'ghost':'outline'))}</article>`
}
function shoppingList(menu){
 const {products}=shopping(menu);
 const bought=products.filter(t=>t.packs&&menu.checked[t.id]),required=products.filter(t=>t.packs);
 const list=products.map(item=>{
  const checked=!!menu.checked[item.id];
  return `<div class="shop-row">${item.packs?`<button type="button" aria-pressed="${checked}" aria-label="Куплено · ${esc(item.name)}" class="check ${checked?'active':''}" data-act="bought:${item.id}">${checked?ic('ok'):''}</button>`:dot('ok')}
   <button type="button" class="flex product-line" data-act="product:${item.id}">
    <b>${esc(item.name)}</b>
    <small>${item.grams?'Нужно '+fmt(item.grams)+' г · ':''}Дома ${fmt(item.home)} г</small>
    <small>${item.packs?item.packs+' уп. × '+fmt(item.pack)+' г'+(item.price!=null?' · '+rub(item.price)+' за уп.':''):'Покупка не нужна'}</small>
    ${item.left>0?'<small>Останется '+fmt(item.left)+' г</small>':''}</button>
    <span>${item.packs?item.priceTotal==null?'Без цены':rub(item.priceTotal):'—'}</span></div>`
 }).join('');
 return list?(bought.length?note('Куплено позиций · '+bought.length+' из '+required.length+'. Вверху показана вся корзина.'):'')+rows(list,'shopping-list')+note('Нажми на продукт, чтобы исправить цену, упаковку или запас дома.'):''
}
// Recipe amounts are already per person. Diary entries are snapshots of the
// portion actually recorded, including any fraction, weight or manual edit.
function menuActualData(menu,food=[]){
 const planned=(menu?.dishes||[]).map(d=>({id:d.id,title:d.title,meal:d.meal,...recipeTotals(menu,d)}));
 const kind=x=>x.meal||'Другие записи';
 const order=name=>meals.includes(name)?meals.indexOf(name):meals.length;
 const names=[...new Set([...planned,...food].map(kind))].sort((a,b)=>order(a)-order(b));
 const groups=names.map(name=>({name,plan:planned.filter(t=>kind(t)===name),actual:food.filter(t=>kind(t)===name)}));
 const incomplete=[...planned,...food].some(t=>nutrients.some(k=>!Number.isFinite(t[k])));
 return {plan:planned,actual:food,groups,incomplete}
}

function menuActualValue(list,k){
 const known=list.filter(t=>Number.isFinite(t[k]));
 if(!known.length)return '—';
 const value=foodValue(sum(known,k)).toLocaleString('ru-RU',{maximumFractionDigits:1});
 return (known.length<list.length?'от ':'')+value+(k==='k'?' ккал':' г')
}

function showMenuActual(menu){
 if(!menu?.dishes?.length){
  sheet('Меню и дневник',note('На выбранный день меню пока нет.')+btn('hide','Вернуться','full'));
  return
 }
 const view=menuActualData(menu,getDay(date).food||[]);
 const show=!p.hideNutrition;
 const logged=new Set(view.actual.map(f=>f.menuId).filter(Boolean));
 const figures=(items,plan)=>{
  if(!items.length)return plan?'Нет блюд':'Нет записей';
  if(!show)return items.length+' '+plural(items.length,plan?['блюдо','блюда','блюд']:['запись','записи','записей']);
  return menuActualValue(items,'k')
 };
 const macros=items=>items.length?macroNames.map((name,i)=>`<span>${name} <b>${menuActualValue(items,'m'+i)}</b></span>`).join(''):'';
 const entry=(item,plan,many)=>{
  const canOpen=item.id&&(!plan||date<=today()&&!logged.has(item.id));
  const portion=!show||plan?'':item.batch?servingAmount(item.batch):item.grams?fmt(+item.grams)+' г':'';
  const sub=[show&&many&&!plan?item.time:'',portion,show&&many&&Number.isFinite(item.k)?menuActualValue([item],'k'):'',plan&&canOpen?'Проверить порцию':''].filter(Boolean).join(' · ');
  const name=`<span>${esc(item.title||'Без названия')}${sub?`<small>${esc(sub)}</small>`:''}</span>`;
  return canOpen?btn((plan?'eat:':'meal:')+item.id,name+ic('arrow'),'compare-entry'):`<div class="compare-entry">${name}</div>`
 };
 const columns=(group,summary=false)=>`<div class="compare-columns">${[group.plan,group.actual].map((items,i)=>`<div>
   <span class="compare-label">${i?'В дневнике':'В меню'}</span>
   ${show||summary||!items.length?`<strong>${figures(items,i===0)}</strong>`:''}
   ${summary?(show?`<div class="compare-macros">${macros(items)}</div>`:''):items.map(t=>entry(t,i===0,items.length>1)).join('')}
  </div>`).join('')}</div>`;
 const groups=view.groups.map(group=>`<article class="compare-meal">
  <h3>${esc(group.name)}</h3>${columns(group)}
  ${show&&[...group.plan,...group.actual].some(v=>nutrients.slice(1).some(k=>Number.isFinite(v[k])))?
   `<details><summary>Белки, жиры и углеводы</summary><div class="compare-columns">
    <div class="compare-macros">${macros(group.plan)}</div><div class="compare-macros">${macros(group.actual)}</div></div></details>`:''}
 </article>`).join('');
 sheet('Меню и дневник',`<section class="menu-actual">
  <div class="split">${tagText(esc(prettyDate(date)))}${btn('go:diary',ic('book')+' К дневнику','text-button row center')}</div>
  <div class="compare-day"><h3>За день</h3>${columns(view,true)}</div>
  ${menu.people>1?note('Меню на '+esc(menu.people)+' чел. Здесь одна порция каждого блюда и твои записи.'):''}
  ${show&&view.incomplete?note('«От» означает сумму по известным значениям. Прочерк — нет данных.'):''}
  ${!view.actual.length?note(date>today()?'Записать порцию можно в день приёма пищи.':'Здесь появятся записи из дневника. Нажми на блюдо в меню, чтобы проверить порцию.'):''}
  ${groups}</section>`)
}

function kitchenView(menu){
 const tools=menu.dishes.length?`<div class="compare-links">
  ${btn('mealIdeas',ic('food')+' Идеи блюд','text-button row center')}
  ${btn('menuActual',ic('book')+' Меню и дневник','text-button row center')}</div>`:
  btn('mealIdeas',ic('food')+' Идеи из моих продуктов','row center full text-button pantry-link');
 const info=menu.fromIdeas&&menu.source!=='ai'?'Примерные цены и БЖУ. Проверь состав и этикетки. Для яйца принято 42 г без скорлупы.':menu.source==='example'?'Учебный пример из каталога «Глобуса». Проверь наличие и цены в своём магазине. В одном яйце принято 42 г съедобной части.':menu.source==='ai'?'Черновик Рифа. Цены и состав приблизительные. Проверь упаковки, аллергены и наличие.':'Цены указываются за упаковку. При неизвестной цене итог неполный.';
 return foodStatus(menu)+
  `<div class="mode-switch">${btn('foodTab:menu','Меню',foodTab==='menu'?'selected':'')}${btn('foodTab:cart','Корзина',foodTab==='cart'?'selected':'')}</div>`+
  (foodTab==='menu'?tools+(menu.dishes.length?menu.dishes.map(t=>menuDishCard(menu,t)).join(''):note('Добавь продукты, затем укажи граммовку на одну порцию.'))+
   btn('recipe',ic('plus')+' Добавить блюдо','action full')+btn('product','Добавить продукт','outline full'):
   shoppingList(menu)+btn('product',ic('plus')+' Добавить продукт','action full'))+
  note(info)+btn('menuAI',ic('wave')+' Подобрать меню с Рифом','outline full row center')+
  btn('multiBuy','Рассчитать на несколько дней','full')+btn('copyMenu','Скопировать на другой день','full')+'<details class="kitchen-restart"><summary>Заменить меню</summary>'+btn('sampleMenu','Пример на 500 ₽','full')+btn('emptyMenu','Начать заново','ghost full')+'</details>'
}
function kitchenPage(){
 const menu=kitchenNow();
 return dateSelector()+(menu?kitchenView(menu):
  `<div class="empty-day kitchen-intro">${reef('study','medium-pet',true)}<h2>Что есть на кухне?</h2>${note('Выбери продукты и бюджет. Я подскажу, что приготовить и сколько докупить.')}</div>
  ${btn('mealIdeas',ic('food')+' Идеи из моих продуктов','action full')}
  ${btn('menuAI',ic('wave')+' Обсудить меню с ИИ','row center full')}
  ${btn('sampleMenu','Попробовать меню на 500 ₽','outline full')}
  ${btn('emptyMenu','Составить вручную','full')}
  ${Object.keys(p.menus||{}).length?btn('previousMenu','Взять меню из другого дня','ghost full'):''}`)
}
function setMenu(menu,forDay=date){
 if(p.menus?.[forDay]&&!confirm('Заменить меню на '+stamp(forDay)+'? Уже записанная еда останется в дневнике.'))return false;
 (p.menus??={})[forDay]=menu;date=forDay;
 foodTab='menu';if(!save())return false;
 go('kitchen');return true
}
function menuBounds(menu={}){
 return '<div class="twin">'+fld('budget','На всех в день, ₽',menu.budget??500,'number','required min=0 step=0.01 max=1000000')+
  fld('people','Человек',menu.people||1,'number','required min=1 max=50')+'</div>'+
  fld('shop','Город и магазин',menu.shop||'','text','maxlength="80" placeholder="Необязательно"')
}
function editProduct(item={}){
 sheet(item.id?'Изменить продукт':'Новый продукт',
  form('productForm',fld('name','Продукт',item.name,'text','required maxlength=75')+'<div id="productMatch" hidden></div>'+
   '<div class="twin">'+fld('pack','Упаковка, г',item.pack??100,'number','required min="1" max="50000" step="0.1"')+
   fld('price','Цена за неё, ₽',item.price??'','number','min="0" max="1000000" step="0.01" placeholder="Нет цены"')+'</div>'+
   num('home','Уже дома, г',item.home||0,100000)+
   note('Для яиц укажи вес без скорлупы. Для развесных продуктов можно взять 100 г за упаковку.')+
   num('k','Ккал на 100 г',item.k??'',1000,0,'')+
   `<div class="food-nutrients">${macroNames.map((x,i)=>num('m'+i,x+', г',item['m'+i]??'',100,0,'')).join('')}</div>`+
   `<input type="hidden" name="productId" value="${item.id||''}">`)+
   (item.id?btn('deleteProduct:'+item.id,'Убрать продукт','full danger ghost'):''))
}
function recipeForm(r={}){
 const menu=kitchenNow();
 if(!menu.items.length){toast('Сначала добавь продукт');return editProduct()}
 sheet(r.id?'Редактировать блюдо':'Новое блюдо',form('recipeForm',
  fld('title','Название',r.title,'text','required maxlength="95"')+
  `<label>Когда есть<select name="meal">${meals.map(x=>choose(x,x,r.meal||mealNow())).join('')}</select></label>`+
  '<h3>Граммы на одну порцию</h3>'+note('Для ненужных продуктов оставь поле пустым.')+
  '<div class="twin">'+menu.items.map(t=>num('item'+t.id,esc(t.name),sum((r.parts||[]).filter(k=>k.item===t.id),'amount')||'',10000,0,'')).join('')+'</div>'+
  `<label>Как приготовить<textarea rows="3" name="recipe" maxlength="1600">${esc(r.recipe||'')}</textarea></label>
   <input type="hidden" name="dishId" value="${r.id||''}">`,'Сохранить в меню')+
  (r.id?btn('eraseRecipe:'+r.id,'Убрать из меню','danger ghost full'):''))
}
function menuPrompt(){
 const m=kitchenNow(),pantry=m?.items.filter(t=>t.home>0).map(t=>t.name+' '+fmt(t.home)+' г').join(', ');
 sheet('Меню с Рифом',form('menuPrompt',menuBounds(m)+
  `<label>Что есть дома<textarea name="pantry" rows=3 maxlength="700" placeholder="Два яйца, 150 г творога, гречка">${esc(pantry||'')}</textarea></label>
  <label>Пожелания и исключения<textarea name="wishes" rows=2 maxlength="400" placeholder="Больше белка, без орехов"></textarea></label>`+
  note('Составлю текст для чата. Перед отправкой модели можно проверить каждую строку.'),'К черновику')+
  btn('mealIdeas','Подобрать без сети','outline full')+
  btn('sampleMenu','Открыть пример без сети','ghost full'))
}
function foodClick(act,id){
 if(servingClick(act,id)||reviseMenuClick(act,id))return true;
 const menu=kitchenNow();
 switch(act){
 case 'nutritionNumbers':p.hideNutrition=!p.hideNutrition;done();break;
 case 'menuAI':menuPrompt();break;
 case 'mealIdeas':mealIdeas();break;
 case 'menuActual':showMenuActual(menu);break;
 case 'reviseIdeas':ideaSettings();break;
 case 'ideaSnack':
  if(mealRequest?.meal===pantryDay){mealRequest.snack=!mealRequest.snack;showIdeas()}
  break;
 case 'takeIdea':saveIdea(+id);break;
 case 'foodChat':askReef('Посчитай калории по БЖУ ');break;
 case 'sampleMenu':setMenu(exampleBasket());break;
 case 'emptyMenu':case 'menuPrefs':
  sheet('Бюджет на день',form('menuBounds',menuBounds(menu)+`<input type="hidden" name="fresh" value="${act==='emptyMenu'?1:0}">`));break;
 case 'foodTab':foodTab=id;render();break;
 case 'bought':menu.checked[id]=!menu.checked[id];save();render();break;
 case 'product':editProduct(menu.items.find(t=>t.id===id));break;
 case 'recipe':recipeForm(menu.dishes.find(t=>t.id===id));break;
 case 'deleteProduct':
  if(menu.dishes.some(t=>t.parts.some(part=>part.item===id))){toast('Убери его из состава блюд перед удалением');break}
  menu.items=menu.items.filter(t=>t.id!==id);delete menu.checked[id];done();break;
 case 'eraseRecipe':if(confirm('Убрать блюдо и пересчитать корзину?')){const previous=shopping(menu);menu.dishes=menu.dishes.filter(t=>t.id!==id);updateBasketChecks(previous,menu);done()}break;
 case 'repeatFood':{
  const prev=Object.values(p.days).flatMap(d=>d.food).find(t=>t.id===id);
  if(prev)meal({...prev,id:undefined,menuId:'',time:secondsNow(),meal:mealNow()});break}
 case 'eat':openDish(id);break;
 case 'multiBuy':multiBuy(menu);break;
 case 'copyMenu':sheet('Скопировать меню',form('copyMenu',fld('day','На какой день?',shift(date,1),'date')+
  checkRow('carry','Взять расчётный остаток',false,'Предполагаем, что все покупки сделаны и все порции приготовлены. Проверь запас после копирования.'),'Скопировать'));break;
 case 'previousMenu':sheet('Выбрать меню',Object.keys(p.menus||{}).sort().reverse().map(k=>btn('fromMenu:'+k,prettyDate(k),'full')).join(''));break;
 case 'fromMenu':setMenu(duplicateMenu(p.menus[id]));break;
 case 'acceptMenu':{
  const m=p.messages.find(x=>x.id===id);
  if(m?.basket&&setMenu(m.basket,m.date)){delete m.basket;save()}break}
 default:return false;
 }
 return true
}
function duplicateMenu(menu,carry=false){
 const copy=JSON.parse(JSON.stringify(menu));copy.checked={};
 if(carry)shopping(menu).products.forEach((v,i)=>copy.items[i].home=v.left);
 for(const dish of copy.dishes)dish.id=uid();
 return copy
}
function foodSubmit(f,r){
 if(reviseMenuSubmit(f,r))return true;
 const menu=kitchenNow();
 switch(f.id){
 case 'food':saveFood(f,r);break;
 case 'mealIdeasForm':ideaResults(r);break;
 case 'menuBounds':{
  const base={budget:+r.budget,people:+r.people,shop:r.shop.trim()};
  if(r.fresh==='1')setMenu({...base,items:[],dishes:[],checked:{},source:'manual'});
  else {const previous=shopping(menu);Object.assign(menu,base);updateBasketChecks(previous,menu);done()}break}
 case 'productForm':{
  const entry={id:r.productId||uid(),name:r.name.trim(),price:r.price===''?null:+r.price,pack:+r.pack,home:+r.home};
  for(const field of nutrients)entry[field]=r[field]===''?null:+r[field];
  if(entry.m0+entry.m1+entry.m2>101){toast('Проверь БЖУ на 100 г');break}
  const same=menu.items.find(t=>t.id!==entry.id&&foodName(t.name)===foodName(entry.name));
  if(same){
   const hint=$('productMatch');hint.hidden=false;
   hint.innerHTML=note('Такой продукт уже есть. Уточни название или открой сохранённый продукт.')+
    btn('product:'+same.id,'Открыть «'+esc(same.name)+'»','outline full');
   $('sheet').scrollTop=0;break
  }
  if(r.productId)Object.assign(menu.items.find(t=>t.id===r.productId),entry);else menu.items.push(entry);
  delete menu.checked[entry.id];done('Продукт сохранён');break}
 case 'recipeForm':{
  const parts=menu.items.map(t=>({item:t.id,amount:+r['item'+t.id]})).filter(t=>t.amount>0);
  if(!parts.length){toast('Укажи хотя бы один вес в граммах');break}
  const previous=shopping(menu);
  const entry={id:r.dishId||uid(),meal:r.meal,title:r.title.trim(),recipe:r.recipe.trim(),parts};
  if(menu.dishes.some(t=>t.id!==entry.id&&foodName(t.title)===foodName(entry.title)&&t.meal===entry.meal)){
   toast('Это блюдо уже есть в этом приёме пищи. Измени его состав или уточни название.');break
  }
  if(r.dishId)Object.assign(menu.dishes.find(t=>t.id===r.dishId),entry);else menu.dishes.push(entry);
  updateBasketChecks(previous,menu);foodTab='menu';done('Блюдо в меню. Корзина пересчитана.');break}
 case 'menuPrompt':{
  hide();
  const prices=menu?.items.filter(t=>t.price!=null).map(t=>t.name+' '+fmt(t.pack)+' г за '+rub(t.price)).join(', ');
  askReef(`Собери меню и корзину на день. Бюджет ${r.budget} ₽, человек ${r.people}. ${r.shop?'Магазин — '+r.shop+'. ':''}Дома — ${r.pantry||'запасов нет'}. ${r.wishes}${prices?' Цены по моим записям — '+prices:''}`.trim().slice(0,4000));break}
 case 'copyMenu':
  if(r.day===date){toast('Выбери другую дату');break}
  setMenu(duplicateMenu(menu,!!r.carry),r.day);break;
 default:return false
 }
 return true
}


// The offline catalogue uses the same editable example labels as the 500 ₽ basket.
// Parts are edible grams per person. Every named food is included in the calculation.
const pantryDay='На весь день';
const pantryFoods=[
 ['oats','Овсянка',/овсян|овсяны[ехм]/],
 ['curd','Творог',/творог/],
 ['egg','Яйца',/яйц|яиц/],
 ['fish','Иваси',/иваси/],
 ['potato','Картофель',/картоф|картош/],
 ['carrot','Морковь',/морков/],
 ['beet','Свёкла',/свекл/]
];
// Optional last fields adjust the serving and add a side when the dish is a main
// in a daily menu. These are sample portions, not a daily energy target.
const pantryDishes=[
 [0,'Запечённые сырники',{curd:150,egg:42,oats:25},'Разомни творог с яйцом и хлопьями. Дай хлопьям набухнуть, сформируй небольшие сырники и запеки на пергаменте до полной готовности.',{curd:180,oats:60}],
 [0,'Творожная овсянка',{oats:60,curd:120},'Свари хлопья на воде. Дай каше немного остыть и вмешай творог.',{oats:90,curd:180}],
 [0,'Овсяный блин',{egg:84,oats:40},'Размешай два яйца с хлопьями и ложкой воды. Дай смеси постоять пять минут. Готовь на антипригарной сковороде под крышкой, переверни и доведи до готовности.',{oats:85}],
 [0,'Яйца с морковным салатом',{egg:84,carrot:100},'Отвари два яйца вкрутую и нарежь дольками. Натри морковь мелко и подай к яйцам.',{carrot:120,potato:320},'На гарнир отвари картофель.'],
 [1,'Картофель с иваси',{potato:250,fish:140},'Отвари картофель и слегка разомни. Подай с иваси и томатным соусом из банки.',{potato:350,fish:160}],
 [1,'Картофель с творожным кремом',{potato:230,curd:130},'Запеки картофель до мягкости. Разотри творог с ложкой воды, выложи на разрезанные картофелины.',{potato:350,curd:180}],
 [1,'Тёплый салат с яйцом',{potato:180,egg:84,carrot:80},'Отвари картофель и морковь до мягкости, яйца вкрутую. Нарежь всё кубиками и подай тёплым.',{potato:350,carrot:150}],
 [1,'Свекольный салат с иваси',{beet:150,fish:110,egg:42},'Отвари свёклу до мягкости, яйцо вкрутую. Натри свёклу, добавь кусочки рыбы и рубленое яйцо.',{beet:170,fish:125,potato:220},'Добавь кубики отварного картофеля.'],
 [2,'Омлет с творогом',{egg:84,curd:100},'Размешай два яйца с творогом. Выложи в небольшую форму, запеки до полной готовности.',{curd:150,potato:250},'Подай с отварным картофелем.'],
 [2,'Рыбные оладьи',{fish:120,oats:40,egg:42},'Разомни рыбу, вмешай хлопья и яйцо. Когда смесь загустеет, выложи на пергамент небольшими порциями и запеки до полной готовности.',{oats:60}],
 [2,'Картофельные гнёзда',{potato:220,egg:84},'Сделай пюре из отварного картофеля. Раздели на две части, сформируй углубления для яиц. Вбей по яйцу в каждое и запеки до полной готовности.',{potato:420}],
 [2,'Свёкла с творогом и морковью',{beet:140,carrot:70,curd:140},'Запеки овощи до мягкости и нарежь кубиками. Разомни творог и смешай с тёплыми овощами.',{beet:180,carrot:130,curd:180,potato:220}],
 [3,'Морковные палочки с творогом',{carrot:100,curd:100},'Нарежь морковь брусочками. Взбей творог с ложкой воды и подай отдельно.'],
 [3,'Яйца с рыбной начинкой',{egg:84,fish:50},'Отвари два яйца вкрутую и разрежь пополам. Разотри желтки с рыбой, наполни половинки белка.'],
 [3,'Творог с яйцом',{egg:42,curd:100},'Мелко нарежь сваренное вкрутую яйцо и смешай с творогом.']
];

// Only prefill explicit weights or counts. The user can correct every item before saving.
function stockFromText(text,stock){
 const parts=foodName(text.replace(/\n/g,'; ')).split(/\s+и\s+|[,;.](?!\d)/);
 for(const part of parts){
  if(/без |не ем|исключ|нет |кончил/.test(part))continue;
  const found=pantryFoods.filter(([,label,re])=>re.test(part));
  if(found.length!==1)continue;
  const item=stock.find(x=>x.key===found[0][0]);
  const weight=part.match(/(\d+(?:[.,]\d+)?)\s*(кг|килограмм[а-я]*|г|гр|грамм[а-я]*)(?![а-я])/);
  const egg=part.match(/(?:(\d+)|одно|два|три|четыре|пять)\s*(?:шт|яйц|яиц)/);
  if(weight)item.entry.home=roundFood(+weight[1].replace(',','.')*(weight[2].startsWith('к')?1000:1));
  else if(item.key==='egg'&&egg)item.entry.home=42*(egg[1]!=null?+egg[1]:({одно:1,два:2,три:3,четыре:4,пять:5})[egg[0].match(/^[а-я]+/)[0]])
 }
}
// A place is just a label on the saved list. Prices always come from the same
// editable example packs or the user's own basket, never from a store lookup.
function mealBudgetDetails(text,menu){
 const amounts=[...text.matchAll(/(?:^|[\s:=(,;—])(\d+(?: \d{3})*(?:[.,]\d{1,2})?)\s*(?:₽|р(?:уб(?:ль|ля|лей)?)?)(?![а-яa-z0-9])/g)];
 const budgets=amounts.filter(x=>/(?:бюджет|до|на сегодня)\s*[:=—]?\s*$/.test(text.slice(0,x.index)));
 const prices=budgets.length===1?budgets:amounts;
 if(prices.length){
  const amount=Number(prices[0][1].replace(/ /g,'').replace(',','.'));
  menu.budget=prices.length===1&&amount<=1000000?amount:''
 }
 const people=text.match(/(?:^|\s)(\d{1,2})\s*чел/)||text.match(/(?:^|\s)человек\s+(\d{1,2})(?!\d)/);
 const count=people?+people[1]:/на одного(?![а-я])/.test(text)?1:/на (?:двоих|двух человек)/.test(text)?2:/на (?:троих|трех человек)/.test(text)?3:null;
 if(count&&count<=50)menu.people=count;

 const label=text.replace(/[«»"“”]/g,'');
 const city=/(?:^|[^а-яa-z])(?:москв[аеыу]|мск|moscow|moskva)(?![а-яa-z])/.test(label);
 const shop=/(?:^|[^а-яa-z])(?:глобус(?:е|а|у|ом)?|globus)(?![а-яa-z])/.test(label);
 if((city||shop)&&!/(?:не|кроме|без) (?:в )?(?:магазин[ае] )?(?:москв|мск|глобус|globus)/.test(label))
  menu.shop=[city?'Москва':'',shop?'Глобус':''].filter(Boolean).join(', ')
}
function mealIdeas(){
 const prompt=$('menuPrompt');
 const chat=!prompt&&tab==='chat'?foodName(draft):'';
 const todayPhrase=/(?:^|[\s,])на сегодня(?![а-я])/;
 const forToday=todayPhrase.test(chat);
 const targetDay=forToday?today():date;
 const source=p.menus?.[targetDay],menu=source?JSON.parse(JSON.stringify(source)):{budget:500,people:1,shop:'',items:[],dishes:[],checked:{},source:'manual'};
 const stock=kitchenBasics().map((sample,i)=>{
  const [key,short]=pantryFoods[i];
  const names=[sample.name,short,...(key==='egg'?['Яйцо']:key==='potato'?['Картошка']:[])].map(foodName);
  const saved=menu.ideaPrices?.[key];
  if(saved&&saved.pack>0)Object.assign(sample,{pack:saved.pack,price:saved.price});
  const entry=menu.items.find(x=>names.includes(foodName(x.name)))||sample;
  return {key,short,entry,skip:menu.ideaOmit?.includes(key)}
 });
 let wishes='',chatDraft='',fromText=false,meal=mealNow();
 if(prompt){
  if(!prompt.reportValidity())return;
  const r=Object.fromEntries(new FormData(prompt));
  Object.assign(menu,{budget:+r.budget,people:+r.people,shop:r.shop.trim()});
  stockFromText(r.pantry,stock);
  wishes=foodName(r.wishes);
  fromText=!!(r.pantry.trim()||wishes)
 }else if(chat){
  wishes=chat;
  if(!attachment&&!medical&&!coachDraft)chatDraft=draft;
  mealBudgetDetails(chat,menu);
  stockFromText(draft,stock);
  fromText=true
 }
 const wanted=meals.filter(name=>wishes.includes(name.toLowerCase()));
 if(!wanted.length&&todayPhrase.test(wishes)||/на (?:весь |один |1 )?(?:день|сутки)|дневное меню|(?:меню|рацион) на завтра(?![а-я])/.test(wishes)||
    meals.slice(0,3).every(m=>wanted.includes(m)))meal=pantryDay;
 else if(wanted.length===1)meal=wanted[0];
 const snack=/(?:с |и |, )перекус/.test(wishes)&&!/без перекус/.test(wishes);
 // Prefill only an explicit exclusion. The review screen remains the source of truth.
 for(const clause of wishes.split(/(?:^|[\s,])(?:без|не ем|исключи(?:ть)?)\s+/).slice(1)){
  for(const name of clause.split(/[.;!?\n]/)[0].split(/\s+и\s+|,\s*/)){
   if(!name||/\d|дома|есть/.test(name))break;
   const match=pantryFoods.find(([k,,re])=>re.test(name)||k==='fish'&&/^рыб/.test(name));
   if(!match)break;
   stock.find(x=>x.key===match[0]).skip=true
  }
 }
 const moreProtein=/(?:больше|много|побольше) (?:именно )?(?:белка|белков|протеина)|(?:упор|акцент) на белок|белков(?:ый|ое|ая) (?:меню|завтрак|обед|ужин|перекус|блюдо)/.test(wishes);
 const protein=!/(?:меньше|не больше) белка|без (?:акцента|упора) на белок/.test(wishes)&&(moreProtein||menu.ideaProtein!==false);
 const only=/только (?:из )?(?:того,? что дома|домашних запасов)|без покупок/.test(wishes);
 mealRequest={day:targetDay,selectedDay:date,person:p.id,source,menu,stock,meal,protein,only,snack,fromText,chatDraft};
 ideaSettings()
}
function ideaSettings(){
 if(!mealRequest)return;
 kitchenOffer=null;
 const {menu,stock,meal,protein,only,snack,fromText,chatDraft}=mealRequest;
 const showShop=!!(menu.shop||chatDraft);
 const market=fld('shop','Город и магазин',menu.shop||'','text','maxlength="80" placeholder="Необязательно"');
 const sort=checkRow('protein','Сначала больше белка',protein);
 const fields=stock.map(item=>{
  const {key,short,entry,skip}=item;
  const count=key==='egg'&&entry.home%42===0;
  item.unit=count?42:1;
  const unit=count?'шт.':'г';
  return `<div class="pantry-row">
   <label for="stock-${key}">${short}</label>
   <div><input id="stock-${key}" name="stock_${key}" type="number" step="${count?1:0.1}" min="0" max="${count?2380:100000}" inputmode="${count?'numeric':'decimal'}" placeholder="0" value="${entry.home?esc(entry.home/item.unit):''}" aria-label="Дома · ${short}, ${unit}"><span>${unit}</span></div>
   <label class="pantry-exclude"><input type="checkbox" name="skip_${key}" ${skip?'checked':''} aria-label="Исключить · ${short}"></label>
  </div>`
 }).join('');
 const prices=stock.map(({key,short,entry})=>`<div class="pantry-price">
   <span>${short}</span>
   <input aria-label="Упаковка · ${short}, г" name="pack_${key}" type="number" step=".1" min="1" max="50000" required inputmode="decimal" value="${esc(entry.pack)}">
   <input aria-label="Цена · ${short}, ₽" name="price_${key}" type="number" step=".01" min="0" max="1000000" inputmode="decimal" placeholder="—" value="${esc(entry.price??'')}">
 </div>`).join('');
 sheet('Идеи из продуктов',form('mealIdeasForm',
  `<div class="pantry-fields"><div class="twin">
    <label>Блюдо или день<select name="pickMeal">${[pantryDay,...meals].map(x=>choose(x,x,meal)).join('')}</select></label>
    ${fld('people','Человек',menu.people,'number','min="1" max="50" required inputmode="numeric"')}
  </div>`+
  fld('budget','Бюджет на день для всех, ₽',menu.budget,'number','required min=0 step=0.01 max=1000000 inputmode="decimal"')+
  (menu.budget===''?note('Укажи общий бюджет на день.'):'')+
  (showShop?market+sort:'')+
  `<div id="dayExtras" ${meal===pantryDay?'':'hidden'}>
   ${menu.dishes.some(t=>t.meal===meals[3])?note('Перекус уже в меню.'):checkRow('snack','Добавить перекус',snack)}
   ${menu.dishes.length?note('Оставлю выбранные блюда и заполню свободные приёмы пищи.') :''}</div>`+
  (mealRequest.day!==date?note('Подбираю на сегодня · '+esc(prettyDate(mealRequest.day))):'')+
  (fromText?note('Цены примерные. Ниже можно указать запасы и исключения.'):'')+
  `<div class="pantry-stock"><div class="pantry-row pantry-label"><span>Продукт</span><span>Дома</span><span>Убрать</span></div>${fields}</div>`+
  note('Запас до готовки на всех. Одно яйцо ≈ 42 г без скорлупы.')+
  `<details class="pantry-prices"><summary>Цены и упаковки</summary>
   ${showShop?'':market}
   ${note('Начальные цены примерные. Введи сумму за всю упаковку.')}
   <div class="pantry-price pantry-label"><span>Продукт</span><span>Вес, г</span><span>Цена, ₽</span></div>${prices}</details>`+
  checkRow('only','Только из того, что дома',only)+
  (showShop?'':sort)+
  note('Исключения применяются к новым идеям. Проверь состав продуктов перед готовкой.')+'</div>',
  'Подобрать без сети'))
 $('mealIdeasForm').elements.pickMeal.addEventListener('change',e=>{$('dayExtras').hidden=e.target.value!==pantryDay})
}

// Keep the first match, a lower-cost alternative and variety where possible.
function dayAlternatives(choices){
 if(choices.length<=3)return choices;
 const picked=new Set([choices[0]]);
 picked.add(choices.reduce((a,b)=>a.total<=b.total?a:b));
 while(picked.size<3){
  const distinct=choices.find(x=>[...picked].every(y=>x.dishes.filter(d=>!y.dishes.includes(d)).length>=2));
  picked.add(distinct||choices.find(x=>!picked.has(x)))
 }
 return choices.filter(x=>picked.has(x))
}

// Evaluate each complete basket against the same starting stock. Home supplies and
// whole packs are shared between the meals, never subtracted or rounded per dish.
function pantryOptions(request){
 const {menu,meal,stock,protein,only,snack}=request;
 const available=Object.fromEntries(stock.map(it=>[it.key,it]));
 const whole=meal===pantryDay;
 const slots=whole?meals.slice(0,snack?4:3).filter(m=>!menu.dishes.some(d=>d.meal===m)):[meal];
 if(!slots.length)return {choices:[],reason:'Все выбранные приёмы пищи уже есть в меню. Для замены открой блюдо и нажми карандаш.'};
 if(whole){
  const conflict=stock.find(it=>it.skip&&menu.dishes.some(t=>t.parts.some(p=>p.item===it.entry.id)));
  if(conflict)return {choices:[],reason:'В твоём меню уже есть исключённый продукт «'+conflict.short+'». Проверь выбранные блюда.'}
 }
 let combinations=[[]];
 for(const slot of slots){
  const options=[];
  for(const [at,title,base,instructions,plate,side] of pantryDishes){
   const parts=whole&&plate?{...base,...plate}:base;
   const recipe=whole&&side?instructions+' '+side:instructions;
   const keys=Object.keys(parts);
   if(meals[at]!==slot||keys.some(k=>available[k].skip))continue;
   if(menu.dishes.some(t=>t.meal===slot&&foodName(t.title)===foodName(title)))continue;
   options.push({title,meal:slot,recipe,parts:keys.map(k=>({item:available[k].entry.id,amount:parts[k]}))})
  }
  if(!options.length)return {choices:[],reason:'Нет других вариантов для приёма пищи «'+slot+'» с таким составом. Можно выбрать другое блюдо вручную.'};
  combinations=combinations.flatMap(dishes=>options.map(d=>[...dishes,d]))
 }
 const baseline=shopping(menu),choices=[],facts=new Map();
 let priceMissing=false,minCost=null;
 for(const dishes of combinations){
  const draft={...menu,dishes:[...menu.dishes,...dishes]};
  const total=shopping(draft);
  const added=new Set(dishes.flatMap(d=>d.parts.map(part=>part.item)));
  const atHome=total.products.every(it=>!it.buy||!whole&&!added.has(it.id));
  if(only&&!atHome)continue;
  if(total.missing){priceMissing=true;continue}
  if(total.checkout>menu.budget){minCost=Math.min(minCost??Infinity,total.checkout);continue}
  const usesStock=total.products.some((it,i)=>added.has(it.id)&&it.home>baseline.products[i].grams);
  const products=total.products.flatMap((item,i)=>{
   const more=item.packs-baseline.products[i].packs;
   return more>0?[{...item,more}]:[]
  });
  const cost=cash(total.checkout-baseline.checkout);
  const parts=draft.dishes.map(d=>{
   if(!facts.has(d))facts.set(d,recipeTotals(menu,d));
   return facts.get(d)
  });
  const nutrition=whole?foodTotals(parts):parts[parts.length-1];
  choices.push({dishes,nutrition,atHome,usesStock,total:total.checkout,cost,products})
 }
 choices.sort((a,b)=>Number(b.atHome)-Number(a.atHome)||Number(b.usesStock)-Number(a.usesStock)||
  (protein?(b.nutrition.m0??-1)-(a.nutrition.m0??-1):0)||a.cost-b.cost||a.products.length-b.products.length);
 const reason=minCost!=null?'Корзина не укладывается в бюджет. Самый дешёвый вариант с известными ценами стоит '+rub(minCost)+'. Не хватает '+rub(minCost-menu.budget)+'.'+(priceMissing?' Остальные цены проверь вручную.':''):
  priceMissing?'Уточни цены в разделе «Цены и упаковки».':
  'Домашних запасов не хватает. Проверь количества или разреши докупить продукты.';
 return {choices:whole?dayAlternatives(choices):choices,reason}
}
function mealsInOrder(dishes){
 return [...dishes].sort((a,b)=>meals.indexOf(a.meal)-meals.indexOf(b.meal))
}
function dayIdeaCard(menu,offer,i){
 const dishes=mealsInOrder([...menu.dishes,...offer.dishes]);
 const {products}=shopping({...menu,dishes});
 const v=offer.nutrition;
 const amount=[v.k==null?'Ккал не указаны':'≈ '+fmt(v.k)+' ккал',v.m0==null?'Белок —':fmt(v.m0)+' г белка'].join(' · ');
 const inMenu=menu.dishes.length>0;
 return `<article class="card recipe pantry-idea pantry-day">
  <div class="split">${tagText('Вариант '+(i+1))}<strong>${rub(offer.total)}</strong></div>
  ${p.hideNutrition?'':note('На человека<br>'+amount)}
  <div class="pantry-meals">${dishes.map(d=>`<div><small>${esc(d.meal)}${d.id?' · уже в меню':''}</small>${esc(d.title)}</div>`).join('')}</div>
  <details><summary>Состав и покупки</summary>
   <b>На человека</b>
   ${p.hideNutrition?'':note((v.k==null?'Ккал не указаны':'≈ '+fmt(v.k)+' ккал')+' · '+foodUnits(v))}
   ${dishes.map(d=>`<div class="pantry-recipe"><b>${esc(d.title)}</b>
    <div>${recipeTotals(menu,d).parts.map(t=>esc(edibleName(t.name))+' — '+partAmount(t)).join('<br>')}</div>
    <p>${esc(d.recipe)}</p></div>`).join('')}
   <b>Корзина на ${menu.people} чел. · ${rub(offer.total)}</b>
   ${products.filter(x=>x.grams).map(x=>`<div class="pantry-pack">
    <b>${esc(edibleName(x.name))}</b>
    <div>Нужно ${fmt(x.grams)} г · дома ${fmt(x.home)} г</div>
    <div>${x.packs?x.packs+' уп. × '+fmt(x.pack)+' г · '+rub(x.priceTotal):'Всё есть дома'}</div>
    ${x.left?'Останется '+fmt(x.left)+' г':''}</div>`).join('')}
   ${note('После покупки останется '+rub(menu.budget-offer.total)+'.')}
  </details>
  ${btn('takeIdea:'+i,inMenu?'Дополнить меню':'Выбрать меню',i?'full outline row center':'full action')}
 </article>`
}
function ideaResults(r){
 if(!mealRequest)return;
 const {menu,stock}=mealRequest;
 Object.assign(menu,{budget:+r.budget,people:+r.people,shop:r.shop.trim()});
 const whole=r.pickMeal===pantryDay;
 Object.assign(mealRequest,{meal:r.pickMeal,protein:!!r.protein,only:!!r.only,snack:whole&&!!r.snack,fromText:false});
 for(const item of stock){
  const {key,entry}=item;
  item.skip=!!r['skip_'+key];
  const price=r['price_'+key];
  Object.assign(entry,{home:roundFood(+r['stock_'+key]*item.unit),pack:+r['pack_'+key],price:price===''?null:+price});
  if(!menu.items.includes(entry))menu.items.push(entry)
 }
 showIdeas()
}
function showIdeas(){
 const {menu,meal,snack}=mealRequest;
 const place=menu.shop?`<small class="pantry-place">${esc(menu.shop)} · цены примерные</small>`:'';
 const {choices,reason}=pantryOptions(mealRequest);
 kitchenOffer=choices;
 if(meal===pantryDay){
  const hasSnack=menu.dishes.some(d=>d.meal===meals[3]);
  const info='Идеи для трёх приёмов пищи'+(snack||hasSnack?' и перекуса':'')+'. Дневную потребность не рассчитывал.';
  sheet('Меню на день',`<div class="task-brief pantry-summary"><div class="flex">
   ${tagText(menu.people+' чел. · до '+rubShort(menu.budget))}${place}
   ${note(choices.length?info:reason)}</div>${reef(choices.length?'study':'listen','small-pet')}</div>
   <div class="pantry-controls">
    ${btn('reviseIdeas',ic('tune')+' Условия','text-button row center')}
    ${hasSnack?'':btn('ideaSnack',snack?'Без перекуса':'Добавить перекус','text-button')}
   </div>`+
   (choices.length?choices.map((offer,i)=>dayIdeaCard(menu,offer,i)).join('')+note('Цены, БЖУ и порции примерные. Проверь состав и этикетки. Дневник не изменится.'):
    menu.dishes.length?btn('go:kitchen','Открыть меню','outline full'):''));
  return
 }
 const cards=choices.map(({dishes:[dish],nutrition:v,atHome,total,cost,products},i)=>{
  const facts=[v.m0==null?'':fmt(v.m0)+' г белка',v.k==null?'':'≈ '+fmt(v.k)+' ккал'].filter(Boolean).join(' · ');
  return `<article class="card recipe pantry-idea">
   ${tagText(atHome?'Всё есть дома':products.length?'Докупить на '+rub(cost):'Уже есть в корзине')}
   <h3>${esc(dish.title)}</h3>
   ${p.hideNutrition?'':note(facts?'На порцию · '+facts:'Заполни БЖУ в корзине')}
   <details><summary>Состав и приготовление</summary>
    ${v.parts.map(t=>`<div class="split item"><span>${esc(edibleName(t.name))}</span><b>${partAmount(t)}</b></div>`).join('')}
    <p>${esc(dish.recipe)}</p>
    ${products.length?'Нужно докупить'+products.map(t=>`<div class="split item"><span>${esc(t.name)} · ${t.more} уп.</span><b>${rub(t.more*t.price)}</b></div>`).join(''):''}
   </details>
   ${note('Вся корзина на день · '+rub(total))}
   ${btn('takeIdea:'+i,ic('plus')+' В меню',i?'full outline row center':'full action')}
  </article>`
 }).join('');
 sheet('Идеи на '+meal.toLocaleLowerCase('ru'),
  `<div class="task-brief"><div class="flex">${tagText('Риф · на телефоне')}${place}
   ${note(choices.length?'Выбери одно блюдо. Сохраню его, запасы и бюджет на этот день.':reason)}</div>${reef(choices.length?'study':'listen','small-pet')}</div>`+
  btn('reviseIdeas','Изменить условия','full')+
  (cards?note('Цены и БЖУ примерные. Проверь состав и этикетки.')+cards:''))
}
function saveIdea(index){
 const req=mealRequest,offer=kitchenOffer?.[index];
 if(!req||!offer||req.selectedDay!==date||req.person!==p.id||req.source!==p.menus?.[req.day])return toast('Открой подбор заново');
 const {stock,source}=req;
 const dishes=[...req.menu.dishes,...offer.dishes.map(d=>({...d,id:uid()}))];
 const menu={...req.menu,dishes:req.meal===pantryDay?mealsInOrder(dishes):dishes,checked:{...req.menu.checked}};
 menu.fromIdeas=true;
 menu.ideaProtein=req.protein;
 menu.ideaOmit=stock.filter(it=>it.skip).map(it=>it.key);
 menu.ideaPrices=Object.fromEntries(stock.map(({key,entry})=>[key,{pack:entry.pack,price:entry.price}]));
 // Keep existing items and stocks. Only chosen new recipes contribute to the basket.
 const needed=new Set(dishes.flatMap(d=>d.parts.map(it=>it.item)));
 menu.items=menu.items.filter(item=>item.home||source?.items.some(t=>t.id===item.id)||needed.has(item.id));
 if(source){
  updateBasketChecks(shopping(source),menu);
  const changed=source.items.filter(t=>source.checked?.[t.id]&&!menu.checked[t.id]);
  if(changed.length&&!confirm('Изменились упаковки в корзине.\n'+changed.map(t=>t.name).join(', ')+'\nСнять с них отметку «Куплено» и дополнить меню?'))return
 }
 (p.menus??={})[req.day]=menu;date=req.day;
 foodTab='menu';mealRequest=null;kitchenOffer=null;
 if(!save())return;
 if(req.chatDraft&&req.chatDraft===draft){draft='';transcript=false}
 go('kitchen');toast((req.meal===pantryDay?'Меню сохранено.':'Блюдо добавлено в меню.')+' Дневник не изменился.');reactReef()
}

function multiBuy(menu){
 sheet('Покупки на несколько дней',
  '<div class="twin">'+fld('repeatDays','Дней подряд',3,'number','min="1" max="31" required')+
  fld('repeatPeople','Человек',menu.people,'number','min="1" max="50" required')+'</div>'+
  '<div id="bulkPreview" aria-live="polite"></div>'+
  note('Считаю одинаковое меню на каждый день. Домашний запас вычитаю один раз. Перед покупкой проверь срок годности и условия хранения.')+
  btn('hide','Вернуться к меню','full outline'));
 const update=()=>{
  const days=$('sheet').querySelector('[name="repeatDays"]'),people=$('sheet').querySelector('[name="repeatPeople"]');
  if(!days.validity.valid||!people.validity.valid){$('bulkPreview').textContent='От 1 до 31 дня, от 1 до 50 человек.';return}
  const n=+days.value,count=+people.value,tally=shopping({...menu,people:count},n),diff=cash(menu.budget*n-tally.known);
  $('bulkPreview').innerHTML=`<section class="basket-total">
    ${tagText((tally.missing?'Известные цены':'На кассе')+' · '+n+' '+plural(n,['день','дня','дней']))}
    <div class="cash-total">${basketAmount(tally)}</div>
    ${tally.missing?note('Цены не указаны для '+tally.missing+' поз.'):'<p>'+rub(tally.checkout/n)+' в день · '+rub(tally.checkout/n/count)+' на человека</p>'}
    ${note('Общий бюджет '+rub(menu.budget*n)+(diff<0?(tally.missing?' · превышен минимум на ':' · превышен на ')+rub(-diff):tally.missing?'':' · останется '+rub(diff)))}</section>`+
    rows(tally.products.filter(x=>x.grams>0).map(x=>row('basket',esc(x.name),(x.packs?x.packs+' уп. × '+fmt(x.pack)+' г':'Есть дома')+(x.left?' · останется '+fmt(x.left)+' г':''),x.packs?x.priceTotal!=null?rub(x.priceTotal):'Без цены':'—')).join(''));
 };
 $('sheet').querySelectorAll('input').forEach(input=>input.addEventListener('input',update));
 update()
}
