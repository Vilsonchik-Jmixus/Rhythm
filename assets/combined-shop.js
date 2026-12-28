'use strict';
// A single in-memory shopping list belongs to the active profile and exact
// menu dates. Neither its checkmarks nor its estimates are diary records.
let combinedTrip=null;
function resetCombinedShop(){combinedTrip=null}
// The normal menu stores grams, including edible grams for eggs. Respect
// explicit units in imported menu rows; do not infer density or piece mass.
function tripUnit(name='г'){
 if(typeof name!=='string')return null;
 const unit=foodName(name).replace(/\.$/,'');
 if(['г','гр','g','грамм','граммы'].includes(unit))return {key:'г',scale:10};
 if(['кг','kg'].includes(unit))return {key:'г',scale:10000};
 if(['мл','ml'].includes(unit))return {key:'мл',scale:10};
 if(['л','l'].includes(unit))return {key:'мл',scale:10000};
 if(['шт','штучно','штучка','штуки','pcs','piece'].includes(unit))return {key:'шт.',scale:10};
 return null
}
// Integer tenths for quantities and integer kopecks for prices. An invalid
// value cannot silently turn into either a zero price or a smaller pack.
function tripInteger(value,scale){
 if(!Number.isFinite(value)||value<0)return null;
 const n=value*scale;
 return Number.isSafeInteger(Math.round(n))&&Math.abs(n-Math.round(n))<1e-5?Math.round(n):null
}
function tripQuantity(amount,unit){
 const qty=unit&&tripInteger(amount,unit.scale);
 return unit?.key==='шт.'&&qty%10!==0?null:qty
}
function combinedPlan(menus,dates){
 const days=[...new Set(dates)].sort();
 if(days.length<2||days.length>7||!days.every(validDate))return {error:'Выбери от двух до семи дней с меню.'};
 const grouped=new Map();
 let budget=0,partialBudget=false;
 for(const s of days){
  const m=menus[s];
  const fail=reason=>({error:stamp(s)+' · '+reason});
  if(!Array.isArray(m?.items)||!Array.isArray(m.dishes)||!m.dishes.length)return fail('Нет блюд в меню.');
  if(!Number.isInteger(m.people)||m.people<1||m.people>50)return fail('Проверь количество человек в меню.');
  const daily=tripInteger(m.budget,100);
  if(daily==null)partialBudget=true;else budget+=daily;
  const shop=typeof m.shop==='string'?m.shop.trim():'';
  const products=new Map();
  for(const item of m.items){
   if(!item?.id||products.has(item.id))return fail('Проверь продукты в меню.');
   products.set(item.id,{item,unit:tripUnit(item.unit),need:0})
  }
  for(const d of m.dishes){
   if(!Array.isArray(d?.parts)||!d.parts.length)return fail('В блюде нет состава.');
   for(const part of d.parts){
    const row=products.get(part?.item);
    if(!row)return fail('В составе есть продукт, которого нет в корзине.');
    const unit=tripUnit(part.unit??part.amountUnit??row.item.unit);
    if(!unit||unit.key!==row.unit?.key)return fail('Разные единицы в блюде и упаковке. Проверь «'+row.item.name+'».');
    const qty=tripQuantity(part.amount,unit);
    if(!qty)return fail('Проверь количество продукта «'+row.item.name+'».');
    row.need+=qty*m.people
   }
  }
  for(const {item,need,unit} of products.values()){
   if(!need&&!item.home)continue;
   if(!unit||typeof item.name!=='string'||!item.name.trim()||!Number.isSafeInteger(need))return fail('Проверь название и количество продукта.');
   const name=item.name.trim(),key=foodName(name);
   const packUnit=tripUnit(item.packUnit??item.unit),homeUnit=tripUnit(item.homeUnit??item.unit);
   const home=tripQuantity(item.home??0,homeUnit),pack=tripQuantity(item.pack,packUnit);
   if(home==null||unit.key!==homeUnit?.key||!pack||unit.key!==packUnit?.key)return fail('Проверь упаковку и запас «'+name+'».');
   const label=nutrients.map(k=>item[k]??null);
   if(label.some(n=>n!=null&&(!Number.isFinite(n)||n<0)))return fail('Проверь этикетку «'+name+'».');
   const identity=JSON.stringify([key,unit.key,label]);
   if(!grouped.has(identity))grouped.set(identity,{name,key,unit:unit.key,label,need:0,offers:[],uses:[],stocks:[]});
   const group=grouped.get(identity);
   group.stocks.push({day:s,home:home/10,marked:!!need&&m.checked?.[item.id]===true});
   if(!need)continue;
   const price=item.price==null||item.price===''?null:tripInteger(item.price,100);
   if(price==null&&item.price!=null&&item.price!=='')return fail('Проверь цену «'+name+'».');
   const rate=price==null?null:price/100;
   let offer=group.offers.find(x=>x.pack===pack/10&&x.price===rate&&foodName(x.shop)===foodName(shop));
   if(!offer){offer={pack:pack/10,price:rate,shop,days:[]};group.offers.push(offer)}
   if(!offer.days.includes(s))offer.days.push(s);
   group.need+=need;
   const used=group.uses.find(x=>x.day===s);
   if(used)used.qty+=need;else group.uses.push({day:s,qty:need})
  }
 }
 const list=[...grouped.values()].filter(row=>row.need>0);
 if(!list.length||!Number.isSafeInteger(budget)||list.some(x=>!Number.isSafeInteger(x.need)))return {error:'Проверь продукты и бюджет в меню.'};
 const families=new Map();
 for(const row of list){
  if(!families.has(row.key))families.set(row.key,[]);
  families.get(row.key).push(row)
 }
 for(const family of families.values()){
  const separate=family.length>1;
  const stockConflict=separate&&family.some(r=>r.stocks.some(t=>t.home>0));
  for(const [i,row] of family.entries()){
   row.need/=10;
   row.uses.forEach(x=>x.qty/=10);
   row.choice=row.offers.length===1?0:null;
   row.marked=false;
   row.variant=separate?i+1:0;
   row.unitsDiffer=family.some(t=>t.unit!==row.unit);
   const first=row.stocks[0].home;
   row.home=stockConflict||row.stocks.some(t=>t.marked||t.home!==first)?null:first;
   row.eggs=row.key==='яйца с2 · 10 шт.'&&row.unit==='г'&&row.offers.every(x=>x.pack===420)
  }
 }
 return {days,budget:partialBudget?null:budget/100,rows:list}
}
function tripLine(row){
 if(row.home==null)return {error:'Проверь запас дома.'};
 const need=tripInteger(row.need,10),home=tripInteger(row.home,10);
 if(need==null||home==null)return {error:'Уточни количество продукта.'};
 const buy=Math.max(0,need-home),offer=row.offers[row.choice];
 if(buy&&!offer)return {error:'Выбери упаковку для всех дат.'};
 const pack=offer?tripInteger(offer.pack,10):0;
 if(buy&&!pack)return {error:'Уточни упаковку.'};
 const packs=buy?Math.ceil(buy/pack):0;
 const rate=offer?.price==null?null:tripInteger(offer.price,100);
 if(packs&&offer.price!=null&&rate==null)return {error:'Проверь цену за упаковку.'};
 const cents=!packs?0:rate==null?null:rate*packs;
 const left=home+packs*pack-need;
 if(!Number.isSafeInteger(left)||cents!=null&&!Number.isSafeInteger(cents))return {error:'Проверь количество и цену.'};
 return {offer,buy:buy/10,packs,left:left/10,priceTotal:cents==null?null:cents/100}
}
function combinedTotal(list){
 const products=[];
 let known=0,missing=0,bought=0,count=0;
 for(const [index,row] of list.entries()){
  const line=tripLine(row);
  if(line.error)return {index,error:line.error};
  if(line.priceTotal==null)missing++;else known+=Math.round(line.priceTotal*100);
  if(line.packs){count++;if(row.marked)bought++}
  products.push({...line,index,row})
 }
 if(!Number.isSafeInteger(known))return {error:'Проверь общую сумму.'};
 return {products,known:known/100,missing,checkout:missing?null:known/100,count,bought}
}
// The date picker always previews actual menus. Missing and deselected dates
// add no people, quantities or budget. A changed range starts a separate list.
function tripMode(byDate){
 const option=(active,act,label)=>`<button type="button" aria-pressed="${active}" class="${active?'selected':''}" ${active?'':'data-act="'+act+'"'}>${label}</button>`;
 return `<div class="mode-switch trip-mode">${option(!byDate,'multiBuy','Повтор дня')}${option(byDate,'combinedOpen','По датам')}</div>`
}
const tripDate=s=>stamp(s).replace(' ',' ')+(s.slice(0,4)===today().slice(0,4)?'':' '+s.slice(0,4));
const tripDates=days=>days.map(tripDate).join(', ');
const tripVersion=days=>JSON.stringify(days.map(s=>p.menus?.[s]||null));
const tripAvailable=s=>!!p.menus?.[s]?.dishes?.length;
const tripSame=(a,b)=>a?.owner===b.owner&&a?.origin===b.origin&&a?.version===b.version&&a?.range.join()===b.range.join()&&a?.days.join()===b.days.join();
function tripValid(t){
 return !!t&&t.owner===p?.id&&t.origin===date&&t.version===tripVersion(t.range)
}
function tripGuard(t){
 if(tripValid(t))return true;
 if(t===combinedTrip)resetCombinedShop();
 hide();toast('День или меню изменились. Проверь даты заново.');return false
}
function tripDefault(){
 let start=date;
 for(let i=1;i<7;i++)if(tripAvailable(shift(date,i)))return {start,span:i===1&&tripAvailable(shift(date,2))?3:i+1};
 for(let i=1;i<7;i++)if(tripAvailable(shift(date,-i)))return {start:shift(date,-i),span:i+1};
 return {start,span:3}
}
function selectTripDays(t=null,explanation=''){
 if(t&&!tripGuard(t))return;
 const {start,span}=t?{start:t.range[0],span:t.range.length}:tripDefault();
 const options=[2,3,4,5,6,7].map(n=>choose(String(n),n+' '+plural(n,['день','дня','дней']),String(span))).join('');
 sheet('Покупки по датам',tripMode(true)+(explanation?note(explanation):'')+
  form('shopDates',`<div class="trip-period">${fld('tripStart','Начало',start,'date','required max="9999-12-25"')}
   <label>Период<select name="tripSpan">${options}</select></label></div>
   <div id="tripDays" class="rows"></div><div id="tripDaysInfo" class="muted" role="status"></div>`,
  'Проверить запасы')+(t&&tripValid(combinedTrip)?btn('tripList','Назад к списку','full ghost'):''));
 const f=$('shopDates');f.trip=t;f.owner=p.id;f.origin=date;
 const update=()=>{
  const start=f.elements.tripStart.value,span=+f.elements.tripSpan.value;
  const valid=f.elements.tripStart.validity.valid&&validDate(start)&&span>=2&&span<=7;
  const range=valid?Array.from({length:span},(_,i)=>shift(start,i)):[];
  if(f.range?.join()!==range.join()){
   const prev=f.range?.length?f.range:t?.range;
   const selected=f.range?.length?f.selected:t?.days;
   f.range=range;f.version=tripVersion(range);
   $('tripDays').innerHTML=range.map(s=>{
    const m=p.menus?.[s];
    if(!tripAvailable(s))return `<div class="split trip-gap"><span>${tripDate(s)}</span><span>${m?'Нет блюд':'Нет меню'}</span></div>`;
    const hint=m.people+' чел. · '+m.dishes.length+' '+plural(m.dishes.length,['блюдо','блюда','блюд']);
    return checkRow('trip_'+s,tripDate(s),!prev?.includes(s)||selected?.includes(s),
     esc(hint+' · '+(tripInteger(m.budget,100)==null?'Без бюджета':rubShort(m.budget))))
   }).join('')
  }
  f.selected=range.filter(s=>f.elements['trip_'+s]?.checked);
  const count=f.selected.length,missing=range.filter(s=>!tripAvailable(s)).length;
  const notice=missing?'Без блюд · '+missing+'. Эти даты пропущу. ':'';
  const values=f.selected.map(s=>tripInteger(p.menus?.[s]?.budget,100));
  $('tripDaysInfo').textContent=!range.length?'Выбери дату начала.':notice+(count<2?'Выбери хотя бы два дня с меню. Для одного дня подойдёт «Повтор дня».':
   'Выбрано меню · '+count+(values.includes(null)?'. Не везде указан бюджет.':' · бюджет '+rubShort(values.reduce((sum,n)=>sum+n,0)/100)+' на всех.'));
  f.querySelector('button.action').disabled=count<2
 };
 f.addEventListener('input',update);f.addEventListener('change',update);update()
}
function startTrip(f){
 if(!tripGuard(f)||f.selected.length<2)return;
 const plan=combinedPlan(p.menus||{},f.selected);
 if(plan.error)return toast(plan.error);
 const draft={...plan,owner:f.owner,origin:f.origin,range:f.range,version:f.version};
 const prior=[f.trip,combinedTrip].find(t=>t&&tripSame(t,draft));
 showTripStock(prior?JSON.parse(JSON.stringify(prior)):draft)
}
function openTrip(){
 if(combinedTrip?.owner!==p.id)resetCombinedShop();
 if(combinedTrip?.origin===date){
  if(tripValid(combinedTrip))return tripList();
  resetCombinedShop();return selectTripDays(null,'Меню изменилось. Собери новый список по свежим данным.')
 }
 selectTripDays()
}
// The only piece conversion in the supplied menus is the labelled pack of
// ten C2 eggs. All free-text or incompatible rows stay in their own units.
function tripProductName(row){
 const name=row.eggs?'Яйца С2':row.name;
 return name+(row.variant?' · '+row.variant:'')
}
function tripQty(row,n){
 return row.eggs&&n%42===0?fmt(n/42)+' шт.':fmt(n)+' '+row.unit
}
function tripScale(row){
 return row.eggs&&row.stocks.every(e=>e.home%42===0)?42:1
}
function tripAmountInput(row,key,title,value,pack=false){
 const scale=tripScale(row),unit=scale===42?'шт.':row.unit;
 const whole=unit==='шт.';
 return `<label class="trip-input">${title}, ${unit}<input name="${key}" type="number" step="${whole?1:0.1}" min="${pack?whole?1:0.1:0}" required
  inputmode="${whole?'numeric':'decimal'}" placeholder="?" aria-label="${esc(title+' · '+tripProductName(row)+', '+unit)}"
  value="${value==null?'':value/scale}"></label>`
}
function tripFieldAmount(row,input){
 if(input.value===''||!input.validity.valid)return null;
 const n=tripInteger(+input.value*tripScale(row),10);
 return n==null?null:n/10
}
function tripOffer(row,o){
 return [o.shop||'Без магазина',tripQty(row,o.pack),o.price==null?'Без цены':rubShort(o.price)].join(' · ')
}
function tripConflict(row){
 if(!row.variant)return '';
 const dates=tripDates(row.uses.map(x=>x.day));
 return `<small class="trip-warn">${row.unitsDiffer?'Разные единицы':'Разные этикетки'} · ${dates}</small>`
}
function tripLabel(row){
 if(p.hideNutrition||!row.variant||row.unit!=='г')return '';
 if(row.label.every(v=>v==null))return 'Нет данных этикетки';
 return 'На 100 г · '+(row.label[0]??'—')+' ккал · '+foodUnits({m0:row.label[1],m1:row.label[2],m2:row.label[3]})
}
// When two shops cover many of the same products, let one deliberate
// choice fill the untouched rows. Each offer remains independently editable.
function tripDefaultOffers(t){
 const conflicts=t.rows.filter(row=>row.offers.length>1&&row.choice==null);
 const choices=t.days.map(day=>{
  const count=conflicts.filter(row=>row.offers.filter(o=>o.days.includes(day)).length===1).length;
  return count<2?'':choose(day,tripDate(day)+' · '+count+' поз.','')
 }).join('');
 return choices?`<label class="trip-prefer">Подставить упаковки из меню<select name="tripPrefer">
 <option value="">Выбрать вручную</option>${choices}</select></label>`:''
}
function tripStockRow(row,i){
 const marked=row.stocks.filter(s=>s.marked);
 const survey=row.home==null;
 const offers=row.offers;
 const source=offers.length>1?`<div class="trip-choices">
  <label>Упаковка для всех дат<select name="offer${i}" aria-label="${esc('Упаковка · '+tripProductName(row))}">
   <option value="">Выбери вариант</option>${offers.map((o,j)=>choose(String(j),tripOffer(row,o),String(row.choice))).join('')}</select></label>
  <div class="muted" data-offer-summary></div></div>`:'';
 const label=tripLabel(row);
 const signals=(label?'<small>'+label+'</small>':'')+
  (survey?`<small>${row.stocks.map(x=>tripDate(x.day)+' · '+tripQty(row,x.home)).join(' / ')}</small>`:'')+
  (marked.length?`<small class="trip-warn">Уже отмечено в дневной корзине · ${tripDates(marked.map(x=>x.day))}. Проверь запас.</small>`:'');
 return `<div class="trip-stock" data-trip-product="${i}"><div class="trip-stock-grid"><div><b>${esc(tripProductName(row))}</b>
  <small>Нужно ${tripQty(row,row.need)}</small>${tripConflict(row)}</div>${tripAmountInput(row,'stock'+i,'Дома',row.home)}</div>
  ${signals}${source}</div>`
}
function showTripStock(t){
 if(!tripGuard(t))return;
 const lines=t.rows;
 const noteCount=lines.some(x=>x.eggs)?' Яйцо С2 ≈ 42 г без скорлупы.':'';
 sheet('Что уже есть дома?',tagText(tripDates(t.days))+
  note('Укажи общий запас на все дни. Отметки «Куплено» из дневных корзин не вычитаю.'+noteCount)+
  (lines.some(x=>x.variant)?note('Разные варианты идут отдельно. Не дублируй один запас.'):'')+
  form('sharedStock',tripDefaultOffers(t)+rows(lines.map(tripStockRow).join(''),'trip-stock-list')+
   (lines.some(x=>x.home!==0)?btn('tripEmpty','Дома ничего нет','text-button full'):'')+
   '<div class="muted" id="tripStockInfo" role="status"></div>','Собрать список')+
  btn('tripDates','Выбрать даты','full ghost'));
 const f=$('sharedStock');f.trip=t;
 f.elements.tripPrefer?.addEventListener('change',e=>{
  const s=e.target.value;
  for(const [i,row] of lines.entries()){
   const input=f.elements['offer'+i];
   if(!input||input.disabled||input.value!=='')continue;
   const picks=row.offers.filter(o=>o.days.includes(s));
   if(picks.length===1)input.value=String(row.offers.indexOf(picks[0]))
  }
  e.target.value=''
 });
 const update=()=>{
  for(const [i,row] of lines.entries()){
   row.home=tripFieldAmount(row,f.elements['stock'+i]);
   const select=f.elements['offer'+i];
   if(!select)continue;
   const box=select.closest('.trip-choices');
   box.hidden=row.home!=null&&row.home>=row.need;
   select.disabled=box.hidden;
   select.required=!box.hidden;
   row.choice=select.value===''?null:+select.value;
   box.querySelector('[data-offer-summary]').textContent=row.choice==null?
    'В меню разные варианты. Выбери один для всей покупки.':
    tripOffer(row,row.offers[row.choice])+' · '+tripDates(row.offers[row.choice].days)
  }
  const source=f.elements.tripPrefer;
  if(source)source.closest('label').hidden=!lines.some((row,i)=>row.choice==null&&!f.elements['offer'+i]?.disabled);
  const total=combinedTotal(lines);
  $('tripStockInfo').textContent=total.error?total.error:total.count?'Оценка чека · '+basketAmount(total):'На все блюда хватит запасов.'
 };
 f.refreshTrip=update;
 f.addEventListener('input',update);f.addEventListener('change',update);update();f.initial=draftSignature(f)
}
function acceptTrip(t){
 if(!tripGuard(t))return;
 const total=combinedTotal(t.rows);
 if(total.error)return toast(total.error);
 const same=tripSame(combinedTrip,t),keep=new Set();
 let reset=0;
 // An edited price alone need not invalidate a check. A new pack, store,
 // count or date range must always be checked again by the person shopping.
 for(const [i,row] of (combinedTrip?.rows||[]).entries()){
  if(!row.marked)continue;
  const before=tripLine(row),after=total.products[i];
  if(same&&after?.packs===before.packs&&after?.offer?.pack===before.offer?.pack&&
   after?.offer?.shop===before.offer?.shop&&row.choice===after?.row.choice)keep.add(i);
  else reset++
 }
 if(reset&&!confirm((same?'Количество или упаковка изменились.':'Новый список заменит предыдущий.')+' Снять временные отметки · '+reset+'? Дневные корзины не изменятся.'))return;
 t.rows.forEach((row,i)=>row.marked=keep.has(i));
 combinedTrip=t;tripList()
}
function tripBudget(t,total){
 const budget=t.budget,difference=budget==null?null:cash(budget-total.known);
 const partial=total.missing>0;
 const sub=difference==null?'Бюджет указан не на все дни.':difference<0?
  (partial?'Превышение минимум на ':'Сверх бюджета · ')+rubShort(-difference):
  partial?'Итог пока неизвестен.':'Останется · '+rubShort(difference);
 const skipped=t.range.filter(s=>!t.days.includes(s));
 return `<section class="basket-total trip-total">
  ${tagText('Оценка · '+tripDates(t.days))}
  <div class="cash-total">${basketAmount(total)}</div>
  ${partial?'<p>Без цены · '+total.missing+' '+plural(total.missing,['позиция','позиции','позиций'])+'</p>':''}
  ${budget==null?'':'<p>Бюджет на всех · '+rubShort(budget)+'</p>'}<p>${sub}</p>
  ${skipped.length?'<p>Без расчёта · '+tripDates(skipped)+'</p>':''}
  ${total.count?'<p id="tripProgress" role="status"></p>':'<p>Всё уже есть дома.</p>'}
 </section>`
}
function tripLineButton({row,index,offer,packs,priceTotal}){
 const title=tripProductName(row);
 return `<div class="shop-row trip-line"><button type="button" class="check" aria-label="Взято · ${esc(title)}" data-act="tripCheck:${index}"></button>
  <button type="button" data-act="tripEdit:${index}" class="flex product-line">
   <b>${esc(title)}</b>
   <span>${packs} уп. × ${tripQty(row,offer.pack)}</span>
   ${offer.price==null?'<small>Ввести цену</small>':packs>1?'<small>'+rubShort(offer.price)+' за уп.</small>':''}
   ${row.variant?'<small>'+tripDates(row.uses.map(x=>x.day))+'</small>':''}
  </button><span>${priceTotal==null?'Без цены':rubShort(priceTotal)}</span></div>`
}
function tripStoreRows(products){
 const stores=new Map(),home=[];
 for(const line of products){
  if(!line.packs){home.push(line);continue}
  const name=foodName(line.offer.shop);
  if(!stores.has(name))stores.set(name,[]);
  stores.get(name).push(line)
 }
 let content='';
 for(const group of stores.values()){
  const shop=group[0].offer.shop||'Магазин не указан';
  const tally=combinedTotal(group.map(x=>x.row));
  content+=`<section class="trip-store">
   <h3>${esc(shop)}${stores.size>1?'<small>'+basketAmount(tally)+'</small>':''}</h3>
   ${rows(group.map(tripLineButton).join(''),'shopping-list')}</section>`
 }
 if(home.length)content+=`<details class="trip-covered"><summary>Уже дома · ${home.length}</summary>${home.map(({row,left})=>
  `<div><b>${esc(tripProductName(row))}</b>${tripConflict(row)}<small>Нужно ${tripQty(row,row.need)} · останется ${tripQty(row,left)}</small></div>`).join('')}</details>`;
 return content
}
function refreshTripChecks(t){
 let count=0,taken=0;
 for(const button of $('tripView').querySelectorAll('[data-act^="tripCheck:"]')){
  const row=t.rows[+button.dataset.act.split(':')[1]];
  button.classList.toggle('active',row.marked);
  button.setAttribute('aria-pressed',String(row.marked));
  button.innerHTML=row.marked?ic('ok'):'';
  count++;if(row.marked)taken++
 }
 if($('tripProgress'))$('tripProgress').textContent='Взято · '+taken+' из '+count;
 $('tripClear').hidden=!taken
}
function tripList(){
 const t=combinedTrip;
 if(!tripGuard(t))return;
 const total=combinedTotal(t.rows);
 if(total.error)return toast(total.error);
 sheet('Список покупок',`<div id="tripView">
  ${tripBudget(t,total)}
  ${total.count?note('Список временный. Нажми продукт, чтобы уточнить цену или запас.'):''}
  ${tripStoreRows(total.products)}
  <div id="tripClear" hidden>${btn('tripClear','Снять отметки','full text-button')}</div>
  ${note('Отметки и правки не меняют меню. Они исчезнут при выходе из профиля или закрытии приложения.')}
  ${btn('tripStock','Изменить запасы','full outline')}
  ${btn('tripDates','Выбрать даты','full ghost')}
 </div>`);
 refreshTripChecks(t)
}
function tripEdit(index){
 const t=combinedTrip;
 if(!tripGuard(t))return;
 const row=t.rows[index],offer=row?.offers[row.choice];
 if(!offer)return;
 const demand=row.uses.map(x=>tripDate(x.day)+' · '+tripQty(row,x.qty)).join(' / ');
 const label=tripLabel(row);
 const nutrientsInfo=label?note(label):'';
 const scroll=$('sheet').scrollTop;
 sheet('Проверить продукт',tagText(esc(offer.shop||'Без магазина'))+`<h3 class="trip-name">${esc(tripProductName(row))}</h3>`+
  note(demand)+nutrientsInfo+
  form('tripProduct',`<div class="trip-values">
   ${tripAmountInput(row,'tripPack','В пачке',offer.pack,true)}
   ${tripAmountInput(row,'tripHome','Дома',row.home)}</div>`+
   fld('tripPrice','Цена за упаковку, ₽',offer.price??'','number','inputmode="decimal" min="0" max="1000000" step="0.01" placeholder="Нет цены"')+
   '<div class="estimate" role="status" id="tripEstimate"></div>'+
   note('Пересчитаю только этот список. Меню по дням останутся без изменений.'),'Пересчитать')+
   btn('tripList','Назад без изменений','full ghost'));
 const f=$('tripProduct');
 f.trip=JSON.parse(JSON.stringify(t));f.savedScroll=scroll;f.productIndex=index;
 const edit=f.trip.rows[index],value=edit.offers[edit.choice];
 const update=()=>{
  const price=f.elements.tripPrice;
  value.price=price.value===''?null:+price.value;
  edit.home=tripFieldAmount(row,f.elements.tripHome);
  value.pack=tripFieldAmount(row,f.elements.tripPack);
  const x=tripLine(edit);
  $('tripEstimate').textContent=!price.validity.valid?'Проверь цену':!value.pack?'Укажи размер упаковки':x.error||
   'Нужно '+tripQty(row,row.need)+' · докупить '+tripQty(row,x.buy)+'\n'+x.packs+' уп. · '+
   (x.priceTotal==null?'Без цены':rub(x.priceTotal))+' · останется '+tripQty(row,x.left)
 };
 f.addEventListener('input',update);f.refreshTrip=update;update();f.initial=draftSignature(f)
}
function restoreTripProduct(f){
 if(!$('tripView')||f?.productIndex==null)return;
 const item=$('tripView').querySelector('[data-act="tripEdit:'+f.productIndex+'"]');
 if(!item)return;
 $('sheet').scrollTop=f.savedScroll;
 item.focus({preventScroll:true});item.scrollIntoView({block:'nearest'})
}
function combinedClick(act,id){
 switch(act){
 case 'combinedOpen':openTrip();break;
 case 'tripDates':selectTripDays($('sharedStock')?.trip||combinedTrip);break;
 case 'tripStock':if(tripGuard(combinedTrip))showTripStock(JSON.parse(JSON.stringify(combinedTrip)));break;
 case 'tripList':{
  const form=$('tripProduct');tripList();restoreTripProduct(form);break
 }
 case 'tripEdit':tripEdit(+id);break;
 case 'tripEmpty':{
  const f=$('sharedStock');if(!f||!tripGuard(f.trip))break;
  if(f.trip.rows.some(r=>r.home>0)&&!confirm('Для этого списка считать, что все запасы равны нулю?'))break;
  for(const field of f.querySelectorAll('input[type="number"]'))field.value='0';
  f.refreshTrip();break
 }
 case 'tripClear':
  if(tripGuard(combinedTrip)&&confirm('Снять отметки только в этом списке?')){
   combinedTrip.rows.forEach(x=>x.marked=false);refreshTripChecks(combinedTrip)
  }
  break;
 case 'tripCheck':{
  if(!tripGuard(combinedTrip))break;
  const row=combinedTrip.rows[+id];
  if(row&&tripLine(row).packs){row.marked=!row.marked;refreshTripChecks(combinedTrip)}
  break
 }
 default:return false
 }
 return true
}
function combinedSubmit(f){
 if(!['shopDates','sharedStock','tripProduct'].includes(f.id))return false;
 if(!f.isConnected)return true;
 if(f.id==='shopDates')startTrip(f);
 else{
  f.refreshTrip();acceptTrip(f.trip);
  restoreTripProduct(f)
 }
 return true
}
