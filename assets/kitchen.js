'use strict';

// Calculate from the original label on every edit. Unknown values stay unknown.
const roundFood=n=>Math.round((n+Number.EPSILON)*10)/10;
const nutrients=['k','m0','m1','m2'];
const macroNames=['Белки','Жиры','Углеводы'];
const meals=['Завтрак','Обед','Ужин','Перекус'];
const mealNow=()=>{const h=new Date().getHours();return meals[h<6?3:h<12?0:h<17?1:h<22?2:3]};
const macroEnergy=(b,f,c)=>4*b+9*f+4*c;
const macroLine=f=>['Б','Ж','У'].map((l,i)=>l+' '+(f['m'+i]==null?'—':fmt(+f['m'+i]))).join('  ·  ');
function foodMath(data){
 const basis=data.basis==='100'?'100':'1',grams=basis==='100'?Number(data.grams):null;
 if(basis==='100'&&!(grams>=1&&grams<=10000))return {error:'Укажи порцию от 1 до 10 000 г'};
 const factor=basis==='100'?grams/100:1;
 const label={};
 for(let k of nutrients){
  let x=data[k];
  if(x==null||x===''){label[k]=null;continue}
  x=Number(String(x).replace(',','.'));
  if(!Number.isFinite(x)||x<0||x>(k==='k'?30000:3000))return {error:'Проверь калории и БЖУ'};
  label[k]=x
 }
 const complete=label.m0!=null&&label.m1!=null&&label.m2!=null;
 const macroK=complete?macroEnergy(label.m0,label.m1,label.m2):null;
 if(label.k==null&&!complete)return {error:'Укажи калории или все три значения БЖУ'};
 if(basis==='100'&&label.m0+label.m1+label.m2>101)return {error:'На 100 г продукта приходится больше 100 г БЖУ'};
 const out={basis,grams,label,estimated:label.k==null,fromBju:complete?roundFood(macroK*factor):null};
 for(let k of nutrients){
  const n=k==='k'?label.k??macroK:label[k];
  out[k]=n==null?null:roundFood(n*factor)
 }
 if(out.k>30000)return {error:'Проверь размер порции и единицы'};
 return out
}
function meal(r={}){
 editId=r.id;
 const basis=r.basis||'1',src=r.label||r;
 const quantity=r.grams||100;
 const options=meals.map(t=>choose(t,t,r.meal||mealNow())).join('');
 const records=Object.keys(p.days).sort().reverse().flatMap(k=>p.days[k].food||[]);
 const seen=new Set(),recent=records.filter(f=>{if(seen.has(f.title))return false;seen.add(f.title);return true}).slice(0,8);
 sheet(editId?'Изменить блюдо':'Добавить еду',
  (!r.title&&recent.length?'<details><summary>Повторить недавнее</summary>'+recent.map(f=>btn('repeatFood:'+f.id,esc(f.title)+' · '+fmt(f.k)+' ккал','full')).join('')+'</details>':'')+
  form('food',
   fld('title','Блюдо или продукт',r.title,'text','required maxlength=100 placeholder="Например, овсянка с творогом"')+
   `<div class="twin"><label>Приём пищи<select name="meal">${options}</select></label>${fld('time','Время',r.time||secondsNow(),'time')}</div>`+
   `<label>Пищевая ценность<select name="basis">${choose('1','За всю порцию',basis)}${choose('100','На 100 г продукта',basis)}</select></label>
   <div id="portion" ${basis==='100'?'':'hidden'}>${num('grams','Вес порции, г',quantity,10000,1,'')}</div>`+
   num('k','Ккал с этикетки',src.k??'',30000,0,'placeholder="Или оставь пустым для расчёта"')+
   `<div class="food-nutrients">${macroNames.map((x,i)=>num('m'+i,x+', г',src['m'+i]??'',3000,0,'')).join('')}</div>
    <div id="foodPreview" class="estimate" aria-live="polite"></div>`+
   note('При наличии этикетки беру её калорийность. Иначе считаю по БЖУ. Пустое поле макроэлемента означает, что он неизвестен.')+
   (r.origin?note('Источник · '+esc(r.origin)):''),
   editId?'Сохранить изменения':'Записать в дневник')+
   (editId?btn('delFood:'+editId,'Удалить запись','danger full ghost'):''));
 $('food').entry=r;updateFoodPreview()
}
function updateFoodPreview(){
 const f=$('food');if(!f)return;
 const data=Object.fromEntries(new FormData(f));
 const m=foodMath(data);
 $('foodPreview').innerHTML=m.error?esc(m.error):
  `<strong>${m.estimated?'≈ ':''}${fmt(m.k)} ккал</strong> · за порцию<small>${macroLine(m)}</small>`+
  (m.estimated?'<small>По БЖУ · 4 × Б + 9 × Ж + 4 × У</small>':m.fromBju!=null&&Math.abs(m.fromBju-m.k)>1?`<small>По БЖУ ≈ ${fmt(m.fromBju)} ккал. Запишу значение с этикетки.</small>`:'')
}
function saveFood(f,r){
 const v=foodMath(r);if(v.error)return toast(v.error);
 if(date>today())return toast('Для будущего дня используй меню. Еду отмечай после приёма пищи.');
 if(!r.title.trim())return toast('Напиши название блюда');
 const old=f.entry;
 const entry={...v,id:old.id||uid(),title:r.title.trim(),meal:r.meal,time:r.time,origin:old.origin||'',menuId:old.menuId||''};
 const list=day().food;
 if(old.id){
  const index=list.findIndex(k=>k.id===old.id);
  if(index<0)return toast('Открой блюдо заново');
  list[index]=entry
 }else list.push(entry);
 recordProposal();done('Записано · '+fmt(v.k)+' ккал');reactReef()
}
function nutrition(){
 const list=day().food,kcal=total();
 const grouped=[...new Set(list.map(f=>f.meal||'Другие записи'))].sort((a,b)=>(meals.includes(a)?meals.indexOf(a):5)-(meals.includes(b)?meals.indexOf(b):5));
 const parts=grouped.map(k=>({name:k,items:list.filter(f=>(f.meal||'Другие записи')===k)}));
 const summary=parts.map(g=>({name:g.name,value:sum(g.items,'k')}));
 const partial=list.some(f=>nutrients.slice(1).some(k=>f[k]==null));
 const macros=macroNames.map((m,i)=>{
  const goal=p.macros?.[i],n=sum(list,'m'+i),known=list.some(f=>f['m'+i]!=null);
  return `<div><small>${m}</small><b>${known?fmt(n)+' г':'—'}</b>${goal?track(n,goal,['#41e4ce','#a4aaff','#ffbb80'][i])+`<small>из ${fmt(+goal)} г</small>`:''}</div>`
 }).join('');
 const units=parts.map((g,i)=>`<div class="meal-group">
 <div class="split"><b><i class="meal-dot paint-${i}"></i>${esc(g.name)}</b><b>${fmt(sum(g.items,'k'))} ккал</b></div>
 ${g.items.map(f=>`<button type="button" class="food-entry row" data-act="meal:${f.id}">
 <span class="flex">${esc(f.title)}${f.grams?' · '+fmt(f.grams)+' г':''}<small>${f.time?esc(f.time)+' · ':''}${macroLine(f)}</small></span>${ic('edit')}</button>`).join('')}</div>`).join('');
 return `<section class="nutrition">
  <button type="button" class="food-hero" data-act="target"><b>${fmt(kcal)}</b><span>ккал ${p.target?'из '+fmt(+p.target):'записано'}</span></button>
  ${kcal?`<div class="segments">${summary.map((t,i)=>`<i class="paint-${i}" style="width:${t.value*100/kcal}%"></i>`).join('')}</div>
   <div class="legend">${summary.map((t,i)=>`<span><i class="meal-dot paint-${i}"></i>${t.name}</span>`).join('')}</div>`:''}
  <div class="food-nutrients">${macros}</div>
  ${partial?note('БЖУ указаны частично. Учтены только известные значения.'):''}
  ${miniTitle('Приёмы пищи',icon('target','tune','Цель и БЖУ'))}
  ${units?rows(units):note('Добавь блюдо вручную, по БЖУ или по фото.')}
  ${btn('meal',ic('plus')+' Добавить еду','action full')}
  <div class="two-actions">${btn('photo',ic('photo')+' По фото','row center')}${btn('foodChat',ic('wave')+' По БЖУ','row center')}</div>
  ${miniTitle('Планирование')}
  ${rows(selectionRow('go:kitchen','basket','Меню и корзина','Что приготовить и сколько докупить','amber')+selectionRow('waterPanel','water','Вода',day().water?fmt(day().water)+' мл':'Мой объём за день','sky'))}
  <details class="food-weight"><summary>Как посчитано</summary>${note('Суммирую только записи дневника. Меню и покупки здесь не учитываются. Для записей без ккал беру 4 ккал на грамм белков и углеводов, 9 на грамм жиров. Значения приблизительные.')}</details>
  <details class="food-weight"><summary>Вес ${day().weight?'· '+fmt(+day().weight)+' кг':''}</summary>${weightBlock()}</details>
 </section>`
}
document.addEventListener('input',e=>{if(e.target.form?.id==='food')updateFoodPreview()});

// Prices are editable sample data, never a promise of availability or medical advice.
const cash=n=>Math.round((n+Number.EPSILON)*100)/100;
const rub=n=>cash(n).toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2})+' ₽';
const kitchenNow=()=>p.menus?.[date];
let foodTab='menu',kitchenOffer=null,mealRequest=null;
function exampleBasket(){
 const entries=[
  ['Овсяные хлопья',400,53.99,12,6,66,380],
  ['Творог 5%',180,75.99,16,5,3,120],
  ['Яйца С2 · 10 шт.',420,71.99,12.7,11.5,.7,157],
  ['Иваси в томате',245,187.99,17,16,2,220],
  ['Картофель',600,28.79,2,.4,16.3,77],
  ['Морковь',300,14.4,1.3,.2,6.8,41],
  ['Свёкла',300,15.9,1.5,.1,8.8,42]
 ];
 const items=entries.map(([name,pack,price,m0,m1,m2,k])=>({id:uid(),name,pack,price,m0,m1,m2,k,home:0}));
 const dishes=[
  ['Завтрак','Овсянка с творогом',[80,100,0,0,0,100,0],'Свари хлопья с тёртой морковью. Добавь творог в тёплую кашу.'],
  ['Обед','Иваси с картофелем и салатом',[0,0,0,160,300,50,100],'Отвари картофель и свёклу. Натри свёклу и морковь. Подавай с рыбой и картофелем.'],
  ['Перекус','Яйца и морковные палочки',[0,80,84,0,0,100,0],'Отвари два яйца вкрутую. Нарежь морковь и подай с творогом.'],
  ['Ужин','Рыбные котлеты со свёклой',[20,0,42,85,200,0,150],'Разомни отварной картофель с рыбой. Вмешай яйцо и хлопья. Запеки котлеты до полной готовности, подай со свёклой.']
 ].map(([meal,title,grams,recipe])=>({id:uid(),meal,title,recipe,parts:grams.flatMap((amount,i)=>amount?[{item:items[i].id,amount}]:[])}));
 return {source:'example',shop:'Глобус',budget:500,people:1,items,dishes,checked:{}}
}
function recipeTotals(menu,recipe){
 let parts=[],total={k:0,m0:0,m1:0,m2:0},cost=0;
 for(const part of recipe.parts){
  const item=menu.items.find(x=>x.id===part.item);
  if(!item)continue;
  const g=Number(part.amount);
  const component=foodMath({...item,basis:'100',grams:g});
  for(const k of nutrients){
   if(component[k]==null)total[k]=null;
   else if(total[k]!==null)total[k]+=component[k]
  }
  if(item.price==null||!item.pack)cost=null;
  else if(cost!==null)cost+=item.price*g/item.pack;
  parts.push({name:item.name,amount:g})
 }
 for(const k of nutrients)if(total[k]!==null)total[k]=roundFood(total[k]);
 return {...total,cost:cost===null?null:cash(cost),parts}
}
function shopping(menu,days=1){
 let checkout=0,portion=0,missing=0;
 const products=menu.items.map(item=>{
  const grams=roundFood(menu.dishes.reduce((n,r)=>n+sum(r.parts.filter(it=>it.item===item.id),'amount'),0)*menu.people*days);
  const buy=Math.max(0,roundFood(grams-item.home)),packs=Math.ceil(buy/item.pack);
  const price=item.price!=null?(packs?cash(item.price*packs):0):null;
  if(buy>0&&price==null)missing++;
  checkout+=price||0;
  if(grams&&item.price==null)portion=null;
  else if(portion!==null)portion+=(item.price||0)*grams/item.pack;
  return {...item,grams,buy,packs,priceTotal:price,left:roundFood(Math.max(0,item.home+packs*item.pack-grams))}
 });
 return {checkout:cash(checkout),portion:portion==null?null:cash(portion),missing,products}
}
function foodStatus(menu){
 const total=shopping(menu),rest=cash(menu.budget-total.checkout);
 const amounts=menu.dishes.map(r=>recipeTotals(menu,r));
 const incomplete=amounts.some(x=>nutrients.some(k=>x[k]==null));
 return `<section class="basket-total">
  <div class="split">${tagText((total.missing?'Известные цены':'На кассе')+' · '+menu.people+' чел.')}${icon('menuPrefs','tune','Бюджет и люди')}</div>
  <div class="cash-total">${rub(total.checkout)} <small>из ${fmt(menu.budget)} ₽</small></div>
  ${track(total.checkout,menu.budget,rest<0?'#ff9b81':'var(--aqua)')}
  <div class="split"><span>${total.missing?'Без цены · '+total.missing:rest<0?'Сверх бюджета':'Остаётся'}</span><b>${total.missing?'Уточни цены':rub(Math.abs(rest))}</b></div>
  ${total.portion!=null?note('Стоимость порций · '+rub(total.portion)+' на всех'):''}
  ${menu.dishes.length?`<div class="portion-summary">На человека · ${incomplete?'частичные данные · ':''}≈ ${fmt(sum(amounts,'k'))} ккал · ${fmt(sum(amounts,'m0'))} г белка<div class="macro-all">${macroLine(Object.fromEntries(nutrients.slice(1).map(k=>[k,amounts.some(d=>d[k]==null)?null:sum(amounts,k)])))} г</div></div>`:''}</section>`
}
function menuDishCard(menu,r){
 const v=recipeTotals(menu,r),logged=day().food.some(f=>f.menuId===r.id);
 return `<article class="card recipe"><div class="split">${tagText(esc(r.meal))}${icon('recipe:'+r.id,'edit','Изменить блюдо')}</div>
 <h3>${esc(r.title)}</h3>
 ${note((v.k!=null?'≈ '+fmt(v.k)+' ккал':'Калории не указаны')+' · '+macroLine(v))}
 <details><summary>Состав и приготовление</summary>
 ${v.parts.map(t=>`<div class="split item"><span>${esc(t.name)}</span><b>${fmt(t.amount)} г</b></div>`).join('')}
 <p>${esc(r.recipe)}</p>${note('Одна порция'+(v.cost!=null?' · '+rub(v.cost):''))}</details>
 ${btn('eat:'+r.id,logged?'Открыть запись':date>today()?'Записать в день приёма':'Я поел · проверить','full '+(logged?'ghost':'outline'))}</article>`
}
function shoppingList(menu){
 const {products}=shopping(menu);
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
 return list?rows(list,'shopping-list')+note('Нажми на товар для правки цены, массы или запаса дома. Отметка о покупке не меняет общую стоимость корзины.'):''
}
function kitchenView(menu){
 const info=menu.source==='example'?'Учебный пример из каталога «Глобуса». Проверь наличие и цены в своём магазине. В одном яйце принято 42 г съедобной части.':menu.source==='ai'?'Черновик Рифа. Цены и состав приблизительные. Проверь упаковки, аллергены и наличие.':'Цены указываются за упаковку. При неизвестной цене итог неполный.';
 return foodStatus(menu)+
  `<div class="mode-switch">${btn('foodTab:menu','Меню',foodTab==='menu'?'selected':'')}${btn('foodTab:cart','Корзина',foodTab==='cart'?'selected':'')}</div>`+
  (foodTab==='menu'?(menu.dishes.length?menu.dishes.map(t=>menuDishCard(menu,t)).join(''):note('Добавь продукты, затем укажи граммовку на одну порцию.'))+
   btn('recipe',ic('plus')+' Добавить блюдо','action full')+btn('product','Добавить продукт','outline full'):
   shoppingList(menu)+btn('product',ic('plus')+' Добавить продукт','action full'))+
  note(info)+btn('menuAI',ic('wave')+' Подобрать меню с Рифом','outline full row center')+
  btn('multiBuy','Рассчитать на несколько дней','full')+btn('copyMenu','Скопировать на другой день','full')+btn('sampleMenu','Пример на 500 ₽','full ghost')+btn('emptyMenu','Начать заново','ghost full')
}
function kitchenPage(){
 const menu=kitchenNow();
 return dateSelector()+(menu?kitchenView(menu):
  `<div class="empty-day">${reef('study','medium-pet',true)}<h2>Что есть на кухне?</h2>${note('Соберём меню под твой бюджет. Покупки считаются упаковками, блюда попадают в дневник после подтверждения.')}</div>
  ${btn('menuAI',ic('wave')+' Рассказать Рифу','action full')}
  ${btn('sampleMenu','Попробовать меню на 500 ₽','outline full')}
  ${btn('emptyMenu','Составить вручную','full')}
  ${Object.keys(p.menus||{}).length?btn('previousMenu','Взять меню из другого дня','ghost full'):''}`)
}
function setMenu(menu,forDay=date){
 if(p.menus?.[forDay]&&!confirm('Заменить меню на '+stamp(forDay)+'? Уже записанная еда останется в дневнике.'))return false;
 (p.menus??={})[forDay]=menu;date=forDay;
 foodTab='menu';save();go('kitchen');return true
}
function menuBounds(menu={}){
 return '<div class="twin">'+fld('budget','Бюджет на день, ₽',menu.budget??500,'number','required min=0 step=0.01 max=1000000')+
  fld('people','Человек',menu.people||1,'number','required min=1 max=50')+'</div>'+
  fld('shop','Город и магазин',menu.shop||'','text','maxlength="80" placeholder="Необязательно"')
}
function editProduct(item={}){
 sheet(item.id?'Изменить продукт':'Новый продукт',
  form('productForm',fld('name','Продукт',item.name,'text','required maxlength=75')+
   '<div class="twin">'+fld('pack','Упаковка, г',item.pack??100,'number','required min="1" max="50000" step="0.1"')+
   fld('price','Цена за неё, ₽',item.price??'','number','min="0" max="1000000" step="0.01" placeholder="Нет цены"')+'</div>'+
   num('home','Уже дома, г',item.home||0,100000)+
   note('Для штучных товаров укажи съедобную массу всей упаковки. Для развесных можно указать цену за 100 г.')+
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
  '<div class="twin">'+menu.items.map(t=>num('item'+t.id,esc(t.name),r.parts?.find(k=>k.item===t.id)?.amount||'',10000,0,'')).join('')+'</div>'+
  `<label>Как приготовить<textarea rows="3" name="recipe" maxlength="1600">${esc(r.recipe||'')}</textarea></label>
   <input type="hidden" name="dishId" value="${r.id||''}">`,'Сохранить в меню')+
  (r.id?btn('eraseRecipe:'+r.id,'Убрать из меню','danger ghost full'):''))
}
function menuPrompt(){
 const m=kitchenNow(),pantry=m?.items.filter(t=>t.home>0).map(t=>t.name+' '+fmt(t.home)+' г').join(', ');
 sheet('Меню с Рифом',form('menuPrompt',menuBounds(m)+
  `<label>Что есть дома<textarea name="pantry" rows=3 maxlength="700" placeholder="Два яйца, 150 г творога, гречка">${esc(pantry||'')}</textarea></label>
  <label>Пожелания и исключения<textarea name="wishes" rows=2 maxlength="400" placeholder="Больше белка, без орехов"></textarea></label>`+
  note('Составлю текст для чата. Перед отправкой модели можно проверить каждую строку. Без ключа доступны ручная корзина и пример.'),'К черновику')+
  btn('sampleMenu','Открыть пример без сети','ghost full'))
}
function foodClick(act,id){
 const menu=kitchenNow();
 switch(act){
 case 'menuAI':menuPrompt();break;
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
 case 'eraseRecipe':if(confirm('Убрать блюдо и пересчитать корзину?')){menu.dishes=menu.dishes.filter(t=>t.id!==id);done()}break;
 case 'repeatFood':{
  const prev=Object.values(p.days).flatMap(d=>d.food).find(t=>t.id===id);
  if(prev)meal({...prev,id:undefined,menuId:'',time:secondsNow(),meal:mealNow()});break}
 case 'eat':{
  if(date>today()){toast('Отметь еду после приёма пищи');break}
  const dish=menu.dishes.find(t=>t.id===id),v=recipeTotals(menu,dish);
  proposal=null;
  meal(day().food.find(f=>f.menuId===id)||{...v,meal:dish.meal,title:dish.title,menuId:id,origin:'Приблизительно по составу меню'});break}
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
 const menu=kitchenNow();
 switch(f.id){
 case 'food':saveFood(f,r);break;
 case 'menuBounds':{
  const base={budget:+r.budget,people:+r.people,shop:r.shop.trim()};
  if(r.fresh==='1')setMenu({...base,items:[],dishes:[],checked:{},source:'manual'});
  else {Object.assign(menu,base);done()}break}
 case 'productForm':{
  const entry={id:r.productId||uid(),name:r.name.trim(),price:r.price===''?null:+r.price,pack:+r.pack,home:+r.home};
  for(const field of nutrients)entry[field]=r[field]===''?null:+r[field];
  if(entry.m0+entry.m1+entry.m2>101){toast('Проверь БЖУ на 100 г');break}
  if(r.productId)Object.assign(menu.items.find(t=>t.id===r.productId),entry);else menu.items.push(entry);
  delete menu.checked[entry.id];done('Продукт сохранён');break}
 case 'recipeForm':{
  const parts=menu.items.map(t=>({item:t.id,amount:+r['item'+t.id]})).filter(t=>t.amount>0);
  if(!parts.length){toast('Укажи хотя бы один вес в граммах');break}
  const entry={id:r.dishId||uid(),meal:r.meal,title:r.title.trim(),recipe:r.recipe.trim(),parts};
  if(r.dishId)Object.assign(menu.dishes.find(t=>t.id===r.dishId),entry);else menu.dishes.push(entry);
  foodTab='menu';done('Блюдо в меню. Корзина пересчитана.');break}
 case 'menuPrompt':{
  hide();
  const prices=menu?.items.filter(t=>t.price!=null).map(t=>t.name+' '+fmt(t.pack)+' г за '+rub(t.price)).join(', ');
  askReef(`Собери меню и корзину на день. Бюджет ${r.budget} ₽, человек ${r.people}. ${r.shop?'Магазин — '+r.shop+'. ':''}Дома — ${r.pantry||'запасов нет'}. ${r.wishes}${prices?' Цены по моим записям — '+prices:''}`.trim().slice(0,4000));break}
 case 'copyMenu':setMenu(duplicateMenu(menu,!!r.carry),r.day);break;
 default:return false
 }
 return true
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
  const n=+days.value,count=+people.value,tally=shopping({...menu,people:count},n),diff=cash(menu.budget*n-tally.checkout);
  $('bulkPreview').innerHTML=`<section class="basket-total">
    ${tagText((tally.missing?'Известные цены':'На кассе')+' · '+n+' '+plural(n,['день','дня','дней']))}
    <div class="cash-total">${rub(tally.checkout)}</div>
    ${tally.missing?note('Цены не указаны для '+tally.missing+' поз.'):'<p>'+rub(tally.checkout/n)+' в день · '+rub(tally.checkout/n/count)+' на человека</p>'}
    ${note('Общий бюджет '+rub(menu.budget*n)+(tally.missing?'':diff<0?' · превышен на '+rub(-diff):' · останется '+rub(diff)))}</section>`+
    rows(tally.products.filter(x=>x.grams>0).map(x=>row('basket',esc(x.name),x.packs?x.packs+' уп. × '+fmt(x.pack)+' г':'Есть дома',x.packs?x.priceTotal!=null?rub(x.priceTotal):'Без цены':'—')).join(''));
 };
 $('sheet').querySelectorAll('input').forEach(input=>input.addEventListener('input',update));
 update()
}
