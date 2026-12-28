'use strict';
// Calculations are temporary by default. A profile can keep one separate
// snapshot when explicitly requested. Neither list writes to a daily menu.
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
// This local change indicator only drives a warning. A saved list is a
// snapshot and is never silently rebuilt, even if the menus still match.
function shopStamp(value){
 const text=JSON.stringify(value);
 let code=0x811c9dc5;
 for(let i=0;i<text.length;i++)code=Math.imul(code^text.charCodeAt(i),0x01000193);
 return text.length.toString(36)+'-'+(code>>>0).toString(36)
}
function shopDayStamp(s){
 const m=p.menus?.[s];
 if(!Array.isArray(m?.items)||!Array.isArray(m.dishes))return '';
 // Daily purchase checks have no effect on a separate shopping trip.
 return shopStamp([s,m.people,m.budget,m.shop,
  m.items.map(x=>[x?.id,x?.name,x?.unit,x?.pack,x?.packUnit,x?.price,x?.home,x?.homeUnit,...nutrients.map(k=>x?.[k])]),
  m.dishes.map(d=>[d?.meal,d?.title,Array.isArray(d?.parts)&&d.parts.map(r=>[r?.item,r?.amount,r?.unit,r?.amountUnit])])])
}
// Store only the information needed for a separate, editable shopping list.
// Quantities line up with selected dates. No account IDs, recipes, food
// labels, raw menu versions or diary records are copied into the snapshot.
function packSavedShop(t){
 return {
  version:1,days:[...t.days],range:[...t.range],budget:t.budget,
  source:t.saved?[...t.source]:t.days.map(shopDayStamp),
  rows:t.rows.map(row=>({
   name:row.name,unit:row.unit,eggs:row.eggs,home:row.home,marked:row.marked,choice:row.choice,
   uses:t.days.map(s=>row.uses.find(x=>x.day===s)?.qty||0),
   offers:row.offers.map(o=>({pack:o.pack,price:o.price,shop:o.shop,days:[...o.days]}))
  }))
 }
}
function savedDemand(row){
 return row.uses.reduce((sum,n)=>sum+Math.round(n*10),0)/10
}
function validateSavedShop(value){
 const fields=(v,keys)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&
  Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
 const dates=list=>Array.isArray(list)&&list.length>=2&&list.length<=7&&
  list.every((s,i)=>validDate(s)&&(!i||s>list[i-1]));
 const validMoney=n=>n===null||tripInteger(n,100)!=null&&Math.round(n*100)/100===n;
 if(!fields(value,['version','days','range','budget','source','rows'])||value.version!==1)return false;
 const {range,days,source,budget,rows}=value;
 if(!dates(range)||range.some((s,i)=>shift(range[0],i)!==s)||!dates(days)||days.some(s=>!range.includes(s)))return false;
 if(!Array.isArray(source)||source.length!==days.length||source.some(t=>typeof t!=='string'||!/^[0-9a-z]{1,7}-[0-9a-z]{1,7}$/.test(t)))return false;
 if(!validMoney(budget)||budget>1000000*days.length||!Array.isArray(rows)||!rows.length||rows.length>1000)return false;
 const used=new Set();
 let sum=0;
 for(const row of rows){
  if(!fields(row,['name','unit','eggs','home','marked','choice','uses','offers']))return false;
  const {name,unit,eggs,home,marked,choice,uses,offers}=row;
  if(typeof name!=='string'||!name.trim()||name.length>160||!['г','мл','шт.'].includes(unit))return false;
  if(typeof marked!=='boolean'||typeof eggs!=='boolean'||eggs&&(foodName(name)!=='яйца с2 · 10 шт.'||unit!=='г'))return false;
  const quantity=n=>tripQuantity(n,{key:unit,scale:10})!=null&&Math.round(n*10)/10===n;
  if(!quantity(home)||!Array.isArray(uses)||uses.length!==days.length||!uses.every(quantity))return false;
  const need=savedDemand(row);
  if(!quantity(need)||!need||!Array.isArray(offers)||!offers.length||offers.length>days.length)return false;
  if(choice===null?home<need||offers.length<2:!Number.isInteger(choice)||choice<0||choice>=offers.length)return false;
  const covered=new Set();
  for(const o of offers){
   if(!fields(o,['pack','price','shop','days'])||typeof o.shop!=='string'||o.shop.length>160||
    !quantity(o.pack)||!o.pack||!validMoney(o.price)||o.price>1000000)return false;
   if(!Array.isArray(o.days)||!o.days.length||o.days.length>days.length)return false;
   for(const s of o.days){
    if(!uses[days.indexOf(s)]||covered.has(s))return false;
    covered.add(s);used.add(s)
   }
  }
  if(uses.some((n,i)=>n&&!covered.has(days[i])))return false;
  const line=tripLine({...row,need});
  if(line.error||marked&&!line.packs)return false;
  if(line.priceTotal!=null)sum+=Math.round(line.priceTotal*100)
 }
 return used.size===days.length&&Number.isSafeInteger(sum)
}
function readSavedShop(){
 const value=p.savedShop;
 const {days,range,budget,source,rows}=JSON.parse(JSON.stringify(value));
 const groups=new Map();
 for(const row of rows){
  row.need=savedDemand(row);
  row.uses=row.uses.flatMap((qty,i)=>qty?[{qty,day:days[i]}]:[]);
  row.stocks=[{home:row.home,day:row.uses[0].day}];
  const key=foodName(row.name);
  if(!groups.has(key))groups.set(key,[]);
  groups.get(key).push(row)
 }
 for(const family of groups.values())for(const [i,row] of family.entries()){
  row.variant=family.length>1?i+1:0;
  row.unitsDiffer=family.some(t=>t.unit!==row.unit)
 }
 return {owner:p.id,origin:date,saved:true,version:shopStamp(value),source,days,range,budget,rows}
}
function openSavedShop(){
 if(!validateSavedShop(p?.savedShop))return false;
 tripList(readSavedShop());return true
}
function savedShopEntry(){
 const v=p?.savedShop;
 if(!validateSavedShop(v))return '';
 const bought=v.rows.filter(r=>r.marked).length;
 const count=v.rows.filter(r=>savedDemand(r)>r.home).length;
 return btn('savedShop',ic('basket')+`<span class="flex">Список покупок<small>${tripDates(v.days)}</small>
  <small>${count?'Взято · '+bought+' из '+count:'Всё есть дома'}</small></span>`+ic('arrow'),'trip-shortcut full')
}
function refreshSavedEntry(){
 const el=$('savedShopEntry');
 if(el)el.innerHTML=savedShopEntry()
}
function saveShop(t){
 if(!tripGuard(t))return false;
 const record=packSavedShop(t);
 if(!validateSavedShop(record)){
  toast('Проверь названия, суммы и упаковки. Список не сохранён.');return false
 }
 if(!t.saved&&p.savedShop){
  const previous=validateSavedShop(p.savedShop)?p.savedShop:null;
  const count=previous?.rows.filter(x=>x.marked).length||0;
  const dates=previous?' за '+tripDates(previous.days):'';
  if(!confirm('Заменить сохранённый список'+dates+'?'+(count?' Отметки «Взято» в нём исчезнут · '+count+'.':'')+
   ' В профиле останется только новый список. Меню не изменятся.'))return false
 }
 if(!tripGuard(t))return false;
 // Keep the ordinary write-failure flow. On failure the in-memory proposal
 // can be retried, or discarded by reloading the last good profile.
 p.savedShop=record;
 if(!t.saved&&t===combinedTrip)combinedTrip=null;
 if(!save())return false;
 refreshSavedEntry();
 if(t.saved)t.version=shopStamp(record);
 else{openSavedShop();toast('Сохранено в «Меню и корзина»')}
 return true
}
function deleteSavedShop(t){
 if(!t?.saved||!tripGuard(t))return;
 const count=t.rows.filter(x=>x.marked).length;
 if(!confirm('Удалить список за '+tripDates(t.days)+'?'+(count?' Отметки «Взято» исчезнут · '+count+'.':'')+
  ' Меню и дневные корзины не изменятся.'))return;
 if(!tripGuard(t))return;
 delete p.savedShop;
 if(!save())return;
 hide();refreshSavedEntry();toast('Список удалён. Меню сохранены.')
}
function tripNotice(t,changed){
 if(!t.saved)return `<div class="trip-save">
  <small>Временный список</small>
  ${btn('tripSave',p.savedShop?'Заменить сохранённый':'Взять в магазин','outline')}
 </div>`;
 return (changed.length?`<div class="trip-changed" role="status"><b>Меню изменилось · ${tripDates(changed)}</b><br>
  Здесь прежний список. Для пересчёта собери новый и проверь запасы.
  ${btn('tripRebuild','Собрать заново','text-button full')}</div>`:'')+
  note('Сохранено в профиле. Нажми продукт, чтобы уточнить цену или запас.')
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
 return !!t&&t.owner===p?.id&&t.origin===date&&(t.saved?
  !!p?.savedShop&&t.version===shopStamp(p.savedShop):t.version===tripVersion(t.range))
}
function tripGuard(t){
 if(tripValid(t))return true;
 if(t===combinedTrip)resetCombinedShop();
 hide();toast(t?.saved?'Список или профиль изменились. Открой список заново.':'День или меню изменились. Проверь даты заново.');return false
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
 sheet('Покупки по датам',(kitchenNow()?tripMode(true):'')+(explanation?note(explanation):'')+
  form('shopDates',`<div class="trip-period">${fld('tripStart','Начало',start,'date','required max="9999-12-25"')}
   <label>Период<select name="tripSpan">${options}</select></label></div>
   <div id="tripDays" class="rows"></div><div id="tripDaysInfo" class="muted" role="status"></div>`,
  'Проверить запасы')+(t&&(t.saved||tripValid(combinedTrip))?btn('tripList','Назад к списку','full ghost'):''));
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
 const prior=f.trip?.saved?null:[f.trip,combinedTrip].find(t=>t&&tripSame(t,draft));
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
 return row.eggs&&row.stocks.every(e=>e.home%42===0)&&row.offers.every(o=>o.pack%42===0)?42:1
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
 if(p.hideNutrition||!row.variant||!row.label||row.unit!=='г')return '';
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
  (t.saved?btn('tripList','Назад без изменений','full ghost'):btn('tripDates','Выбрать даты','full ghost')));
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
 const original=t.saved?readSavedShop():combinedTrip;
 const same=tripSame(original,t),keep=new Set();
 let reset=0;
 // An edited price alone need not invalidate a check. A new pack, store,
 // count or date range must always be checked again by the person shopping.
 for(const [i,row] of (original?.rows||[]).entries()){
  if(!row.marked)continue;
  const before=tripLine(row),after=total.products[i];
  if(same&&after?.packs===before.packs&&after?.offer?.pack===before.offer?.pack&&
   after?.offer?.shop===before.offer?.shop&&row.choice===after?.row.choice)keep.add(i);
  else reset++
 }
 if(reset&&!confirm((same?'Количество или упаковка изменились.':'Новый список заменит предыдущий.')+(t.saved?' Снять отметки «Взято» · ':' Снять временные отметки · ')+reset+'? Дневные корзины не изменятся.'))return;
 t.rows.forEach((row,i)=>row.marked=keep.has(i));
 if(t.saved){if(saveShop(t))tripList(t)}
 else{combinedTrip=t;tripList()}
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
function tripList(t=combinedTrip){
 if(!tripGuard(t))return;
 const total=combinedTotal(t.rows);
 if(total.error)return toast(total.error);
 const changed=t.saved?t.days.filter((s,i)=>shopDayStamp(s)!==t.source[i]):[];
 sheet('Список покупок',`<div id="tripView">
  ${tripBudget(t,total)}
  ${tripNotice(t,changed)}
  ${!t.saved&&total.count?note('Нажми продукт, чтобы уточнить цену или запас.'):''}
  ${tripStoreRows(total.products)}
  <div id="tripClear" hidden>${btn('tripClear','Снять отметки','full text-button')}</div>
  ${note(t.saved?'Отметки и правки сохраняются в этом списке. Дневные меню и корзины не меняются.':
    'Сохрани список в профиле, чтобы открыть его в «Меню и корзина» после перезапуска.')}
  ${btn('tripStock','Изменить запасы','full outline')}
  ${!t.saved?btn('tripDates','Выбрать даты','full ghost'):
    (changed.length?'':btn('tripRebuild','Собрать заново по меню','full ghost'))+
    btn('tripDelete','Удалить список','full ghost danger')}
 </div>`);
 $('tripView').trip=t;
 refreshTripChecks(t)
}
function tripEdit(index){
 const t=$('tripView')?.trip;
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
 const current=$('tripView')?.trip;
 switch(act){
 case 'savedShop':if(!openSavedShop())toast('Сохранённого списка пока нет.');break;
 case 'tripSave':if(current&&!current.saved)saveShop(current);break;
 case 'tripDelete':deleteSavedShop(current);break;
 case 'tripRebuild':
  if(current?.saved)selectTripDays(current,'Соберу временный список по текущим меню. Сохранённый останется до явной замены.');
  break;
 case 'combinedOpen':openTrip();break;
 case 'tripDates':selectTripDays($('sharedStock')?.trip||combinedTrip);break;
 case 'tripStock':if(tripGuard(current))showTripStock(JSON.parse(JSON.stringify(current)));break;
 case 'tripList':{
  const form=$('tripProduct')||$('sharedStock')||$('shopDates');
  if(form?.trip?.saved){if(tripGuard(form.trip))openSavedShop()}
  else tripList();
  restoreTripProduct(form);break
 }
 case 'tripEdit':tripEdit(+id);break;
 case 'tripEmpty':{
  const f=$('sharedStock');if(!f||!tripGuard(f.trip))break;
  if(f.trip.rows.some(r=>r.home>0)&&!confirm('Для этого списка считать, что все запасы равны нулю?'))break;
  for(const field of f.querySelectorAll('input[type="number"]'))field.value='0';
  f.refreshTrip();break
 }
 case 'tripClear':
  if(tripGuard(current)&&confirm('Снять отметки только в этом списке?')){
   current.rows.forEach(x=>x.marked=false);
   if(!current.saved||saveShop(current))refreshTripChecks(current)
  }
  break;
 case 'tripCheck':{
  if(!tripGuard(current))break;
  const row=current.rows[+id];
  if(row&&tripLine(row).packs){
   row.marked=!row.marked;
   if(!current.saved||saveShop(current))refreshTripChecks(current)
  }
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
