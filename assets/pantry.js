'use strict'

// Extra foods are opt-in. The original seven-item example and its package sizes
// are independent of this catalogue. All prices and per-100 g values are editable.
const extraPantryFoods=[
 ['chicken','Курица',/(?:^|[^а-я])(?:куриц[аеыу]|курицей|курятин[а-я]*|грудк[а-я]*|курин[а-я]* филе|филе курин[а-я]*)(?![а-я])/,
  ['Куриное филе, сырое',500,220,23.1,1.9,0,110],['Куриное филе','Куриная грудка','Филе курицы']],
 ['rice','Рис',/(?:^|[^а-я])рис(?:а|е|у|ом)?(?![а-я])/,
  ['Рис, сухой',800,105,7,.7,78,344],['Рис сухой']],
 ['buckwheat','Гречка',/(?:^|[^а-я])греч(?:к[а-я]*|нев[а-я]* круп[а-я]*|их[а-я]*)/,
  ['Гречка, сухая',800,90,12.6,3.3,62.1,329],['Гречка сухая','Гречневая крупа']],
 ['banana','Банан',/(?:^|[^а-я])банан(?:[аеыу]|ов|ом)?(?![а-я])/,
  ['Банан без кожуры',120,25,1.1,.3,23,89],['Бананы']],
 ['oil','Масло',/(?:подсолнечн|растительн)[а-я]* масл[а-я]*|масл[а-я]* (?:подсолнечн|растительн)[а-я]*/,
  ['Масло подсолнечное',460,90,0,100,0,900],['Подсолнечное масло']],
 ['yogurt','Йогурт',/(?:^|[^а-я])йогурт[а-я]*/,
  ['Йогурт натуральный 2%',300,95,4.5,2,5,56],['Йогурт натуральный']],
 ['lentils','Чечевица',/(?:^|[^а-я])чечевиц[а-я]*/,
  ['Чечевица, сухая',450,80,24,1.5,53,322],['Чечевица сухая']]
];

// Amounts are per person. Use dry grains and lentils, raw fillet and peeled fruit.
const extraPantryDishes=[
 [0,'Рисовая каша с бананом',{rice:70,banana:120},'Свари рис на воде до мягкости. Разомни половину банана в каше, вторую половину нарежь сверху.',{rice:90}],
 [0,'Гречка с бананом',{buckwheat:70,banana:120},'Отвари гречку на воде. Добавь размятый банан и перемешай.',{buckwheat:90}],
 [0,'Овсянка с йогуртом и бананом',{oats:55,yogurt:150,banana:100},'Свари хлопья на воде. Слегка остуди и добавь йогурт с ломтиками банана.',{oats:75}],
 [0,'Творог с бананом',{curd:150,banana:120},'Разомни банан вилкой и смешай с творогом.',{curd:180,oats:45},'Подай с овсяной кашей на воде.'],
 [1,'Гречка с куриным филе',{buckwheat:75,chicken:175},'Отвари гречку. Нарежь филе кубиками и потуши с небольшим количеством воды до полной готовности. Смешай с крупой.',{buckwheat:90,chicken:190}],
 [1,'Рис с курицей и морковью',{rice:75,chicken:160,carrot:100,oil:10},'Нарежь филе и морковь. Прогрей их в масле, добавь промытый рис и воду. Туши под крышкой до полной готовности курицы и риса.'],
 [1,'Чечевичный суп с морковью',{lentils:85,carrot:100,oil:8},'Натри морковь и прогрей в масле. Добавь промытую чечевицу и горячую воду. Вари до мягкости, затем слегка разомни.',{lentils:100}],
 [1,'Рис с чечевицей',{rice:55,lentils:65},'Отвари рис и чечевицу до мягкости в отдельных кастрюлях. Смешай и подай тёплыми.'],
 [2,'Курица с рисом',{rice:70,chicken:160},'Запеки филе под крышкой до полной готовности. Отвари рис, добавь к нему нарезанное филе и сок от запекания.',{rice:85,chicken:180}],
 [2,'Гречка с курицей и морковью',{chicken:170,buckwheat:65,carrot:100},'Отвари гречку. Потуши филе с тёртой морковью и водой до полной готовности, подай с гречкой.',{buckwheat:80}],
 [2,'Чечевичные котлеты',{lentils:85,oats:35,oil:8},'Отвари чечевицу до мягкости и разомни с хлопьями. Сформируй котлеты, смажь маслом и запеки до румяной корочки.'],
 [2,'Чечевица с курицей',{lentils:80,chicken:150},'Отвари чечевицу. Отдельно потуши кусочки куриного филе в воде до полной готовности. Соедини и прогрей вместе.'],
 [3,'Банан',{banana:120},'Сними кожуру. Вес в расчёте относится к мякоти.'],
 [3,'Банан с йогуртом',{banana:120,yogurt:150},'Нарежь банан и выложи в йогурт.'],
 [3,'Творожный крем с йогуртом',{curd:100,yogurt:100},'Разотри творог с йогуртом до мягкой консистенции.'],
 [3,'Салат из курицы с йогуртом',{chicken:90,carrot:80,yogurt:50},'Отвари филе до полной готовности, остуди и нарежь. Смешай с тёртой морковью и заправь йогуртом.']
];

function ideaStock(menu){
 const basic=kitchenBasics();
 return [...pantryFoods,...extraPantryFoods].map(([key,short,pattern,data,aliases=[]],i)=>{
  let sample=basic[i];
  if(data){
   const [name,pack,price,m0,m1,m2,k]=data;
   sample={id:uid(),name,pack,price,m0,m1,m2,k,home:0}
  }
  const names=[sample.name,...aliases];
  if(key!=='oil')names.push(short);
  if(key==='egg')names.push('Яйцо');
  if(key==='potato')names.push('Картошка');
  const saved=menu.ideaPrices?.[key];
  if(saved&&saved.pack>0)Object.assign(sample,{pack:saved.pack,price:saved.price});
  if(menu.ideaLabels?.[key])for(const k of nutrients)sample[k]=menu.ideaLabels[key][k]??null;
  const match=names.map(foodName);
  const existing=menu.items.find(x=>match.includes(foodName(x.name)));
  const entry=existing||sample;
  const selected=!data||!!existing||!!menu.ideaMore?.includes(key);
  return {key,short,pattern,entry,selected,extra:!!data,skip:!!menu.ideaOmit?.includes(key)}
 })
}

// A mention can select a product, but it does not establish a weight. Do not
// treat a cooked portion as the dry/raw quantity required by a recipe.
function stockFromText(text,stock){
 const full=foodName(text.replace(/\n/g,'; '));
 const values=new Map();
 for(const t of stock){
  if(t.pattern.test(full)){t.selected=true;t.mentioned=true}
 }
 for(const part of full.split(/\s+и\s+|[,;.](?!\d)/)){
  const found=stock.filter(t=>t.pattern.test(part));
  if(found.length!==1||/без |не ем|исключ|не хочу/.test(part))continue;
  const item=found[0],key=item.key;
  if(/(?:^|\s)[-−]\d|\d\s*[-–—]\s*\d|\d\s*(?:мл|стакан|пачк|ложк)/.test(part)||
    ['rice','buckwheat','lentils','chicken'].includes(key)&&/варен|отварн|после варки|жарен|запечен|(?:^|\s)готов(?:о[гйме]|ый|ые|ая|ую|ого|а|о|ых)(?![а-я])/.test(part)){
   item.checkWeight=true;continue
  }
  const weights=[...part.matchAll(/(\d+(?:[.,]\d+)?)\s*(кг|килограмм[а-я]*|г|гр|грамм[а-я]*)(?![а-я])/g)];
  const count=part.match(/(?:(\d+)|одно|один|два|три|четыре|пять)\s*(?:шт|яйц|яиц|банан)/);
  if(weights.length>1){item.checkWeight=true;continue}
  let g;
  if(/(?:^|\s)(?:нет|кончил[а-я]*|законч[а-я]*)(?:\s|$)/.test(part))g=0;
  else if(weights.length===1){
   const [,weight,unit]=weights[0];
   g=roundFood(+weight.replace(',','.')*(unit.startsWith('к')?1000:1))
  }else if(!weights.length&&['egg','banana'].includes(key)&&count&&!/\d[.,]\d/.test(part)){
   const n=count[1]!=null?+count[1]:({одно:1,один:1,два:2,три:3,четыре:4,пять:5})[count[0].match(/^[а-я]+/)[0]];
   g=n*(key==='egg'?42:120)
  }
  if(g===undefined)continue;
  if(values.has(item)&&values.get(item)!==g||g>100000)item.checkWeight=true;
  values.set(item,g)
 }
 for(const [item,grams] of values)if(!item.checkWeight){item.entry.home=grams;item.measured=true}
}
function excludePantryFoods(wishes,stock){
 const exclude=name=>{
  const matches=stock.filter(t=>t.pattern.test(name)||t.key==='fish'&&/^рыб/.test(name)||
   t.key==='oil'&&/^масл/.test(name)||t.key==='chicken'&&/^мяс/.test(name)||
   ['curd','yogurt'].includes(t.key)&&/^молоч/.test(name));
  for(const t of matches){t.selected=true;t.skip=true}
  return matches.length>0
 };
 for(const clause of wishes.split(/(?:^|[\s,])(?:без|не ем|не хочу|исключи(?:ть)?|не добавляй|убери)\s+/).slice(1)){
  if(/^(?:покупок|докуп|акцента|упора|сети|модели)/.test(clause))continue;
  const head=clause.split(/[.;!?\n]|(?:^|\s)(?:дома|есть|хочу|добавь|на (?:день|сегодня|завтра|обед|ужин|завтрак)|бюджет|побольше|больше|вместо)(?![а-я])/)[0];
  for(const name of head.split(/\s+и\s+|,\s*/)){
   if(/^\d/.test(name))break;
   if(name)exclude(name)
  }
 }
 for(const phrase of wishes.split(/[,.;!?]/)){
  const m=phrase.trim().match(/^([а-я]+(?: [а-я]+)?) (?:не хочу|не ем|исключи)(?:\s|$)/);
  if(m)exclude(m[1])
 }
}

// Evaluate the small Cartesian product without building a shopping cart and a
// nutrition table for every combination. Store demand in tenths of a gram, as
// shopping() does. Recompute the final three offers with the canonical helpers.
function rankPantryGroups(request,groups){
 const {menu,stock,meal,protein,only}=request;
 const whole=meal===pantryDay,baseline=shopping(menu);
 const lookup=new Map(baseline.products.map((x,i)=>[x.id,i]));
 const preferred=new Set(stock.filter(x=>x.extra&&x.selected&&!x.skip).map(x=>x.entry.id));
 const items=baseline.products.map(t=>({
  pack:Math.round(t.pack*10),home:Math.round(t.home*10),grams:Math.round(t.grams*10),
  price:t.price,previous:t.packs,wanted:preferred.has(t.id)
 }));
 const demand=new Int32Array(items.length),current=[],choices=[];
 // One occurrence per meal, irrespective of how many people eat it or how
 // often an item was split into ingredients of an existing dish.
 const occurrences=whole?new Int32Array(items.length):null;
 if(whole){
  const mealsByItem=new Map();
  for(const dish of menu.dishes)for(const part of dish.parts){
   if(!mealsByItem.has(part.item))mealsByItem.set(part.item,new Set());
   mealsByItem.get(part.item).add(dish.meal)
  }
  for(const [id,names] of mealsByItem)occurrences[lookup.get(id)]=names.size
 }
 const existing=menu.dishes.map(d=>recipeTotals(menu,d));
 const prepared=groups.map(options=>options.map(dish=>({
  dish,b:recipeTotals(menu,dish).m0,
  parts:dish.parts.map(t=>[lookup.get(t.item),Math.round(t.amount*10)*menu.people])
 })));
 let priceMissing=false,minCost=null;
 function evaluate(proteinTotal){
  let checkout=0,atHome=true,usesStock=false,missing=false,coverage=0,more=0;
  let peak=0,unique=0,repeated=0;
  for(let i=0;i<items.length;i++){
   const t=items[i],extra=demand[i];
   if(!extra&&!t.grams)continue;
   const needed=t.grams+extra;
   if(whole){
    unique++;
    const used=occurrences[i];
    if(used>peak)peak=used;
    if(used>1)repeated+=used-1
   }
   if(extra){
    if(t.wanted)coverage++;
    if(t.home>t.grams)usesStock=true
   }
   if(needed<=t.home)continue;
   if(extra||whole)atHome=false;
   if(only&&!atHome)return;
   const packs=Math.ceil((needed-t.home)/t.pack);
   if(packs>t.previous)more++;
   if(t.price==null)missing=true;
   else checkout+=cash(t.price*packs)
  }
  if(missing){priceMissing=true;return}
  checkout=cash(checkout);
  if(checkout>menu.budget){minCost=Math.min(minCost??Infinity,checkout);return}
  choices.push({dishes:current.slice(),atHome,usesStock,coverage,more,peak,unique,repeated,total:checkout,b:proteinTotal==null?-1:foodValue(proteinTotal)})
 }
 function visit(depth,b){
  if(depth===prepared.length)return evaluate(b);
  for(const choice of prepared[depth]){
   current[depth]=choice.dish;
   for(const [i,g] of choice.parts){demand[i]+=g;if(whole)occurrences[i]++}
   visit(depth+1,b==null||choice.b==null?null:b+choice.b);
   for(const [i,g] of choice.parts){demand[i]-=g;if(whole)occurrences[i]--}
  }
 }
 visit(0,whole&&existing.length?foodTotals(existing).m0:0);
 choices.sort((a,b)=>b.coverage-a.coverage||Number(b.atHome)-Number(a.atHome)||Number(b.usesStock)-Number(a.usesStock)||
  (protein?b.b-a.b:0)||a.total-b.total||a.more-b.more);
 // For a full day, keep alternatives relevant to the foods the user picked.
 const matched=whole&&preferred.size?choices.filter(x=>x.coverage):[];
 const selected=whole?dayAlternatives(matched.length>=3?matched:choices,protein):choices;
 const offers=selected.map(({dishes,atHome,usesStock,hint})=>{
  const draft={...menu,dishes:[...menu.dishes,...dishes]};
  const total=shopping(draft);
  const products=total.products.flatMap((item,i)=>{
   const more=item.packs-baseline.products[i].packs;
   return more>0?[{...item,more}]:[]
  });
  const nutrition=whole?foodTotals([...existing,...dishes.map(d=>recipeTotals(menu,d))]):recipeTotals(menu,dishes[0]);
  return {dishes,nutrition,atHome,usesStock,hint,total:total.checkout,cost:cash(total.checkout-baseline.checkout),products}
 });
 return {offers,priceMissing,minCost}
}

function pantryStockRow(item){
 const {key,short,entry,skip}=item;
 const count=key==='egg'&&entry.home%42===0;
 item.unit=count?42:1;
 const unit=count?'шт.':'г';
 const basis={rice:'до варки',buckwheat:'до варки',lentils:'до варки',chicken:'сырое филе',banana:'без кожуры',oil:'подсолнечное',yogurt:'натуральный'}[key];
 return `<div class="pantry-row" data-stock="${key}">
  <label for="stock-${key}">${short}${basis?`<small>${basis}</small>`:''}</label>
  <div><input id="stock-${key}" name="stock_${key}" type="number" step="${count?1:0.1}" min="0" max="${count?2380:100000}" inputmode="${count?'numeric':'decimal'}" placeholder="0" value="${entry.home?esc(entry.home/item.unit):''}" aria-label="Дома · ${short}, ${unit}"><span>${unit}</span></div>
  <label class="pantry-exclude"><input type="checkbox" name="skip_${key}" ${skip?'checked':''} aria-label="Исключить · ${short}"></label>
 </div>`
}
function pantryPriceRow({key,short,entry}){
 return `<div class="pantry-price" data-price="${key}">
  <span>${short}</span>
  <input aria-label="Упаковка · ${short}, г" name="pack_${key}" type="number" step=".1" min="1" max="50000" required inputmode="decimal" value="${esc(entry.pack)}">
  <input aria-label="Цена · ${short}, ₽" name="price_${key}" type="number" step=".01" min="0" max="1000000" inputmode="decimal" placeholder="—" value="${esc(entry.price??'')}">
 </div>`
}
function pantryNutritionRow({key,entry}){
 return `<div class="twin pantry-facts" data-facts="${key}" hidden>${nutrients.map((k,i)=>
  fld('label_'+key+'_'+k,i?macroNames[i-1]+', г':'Ккал',entry[k]??'','number',
   `min="0" max="${i?100:1000}" step="any" inputmode="decimal" placeholder="—"`)
 ).join('')}</div>`
}
function pantryPicker(stock){
 return `<details class="pantry-more"><summary>Ещё продукты</summary>
  <div>${stock.filter(t=>t.extra).map(t=>`<label>
   <input type="checkbox" name="extra_${t.key}" ${t.selected?'checked':''}>${t.short}</label>`).join('')}</div>
  ${note('Выбери продукты для подбора. Запасы укажи в таблице ниже.')}
 </details>`
}
function pantryLabels(active){
 return `<details class="pantry-labels"><summary>Калории и БЖУ на 100 г</summary>
  ${note('Значения примерные. Перенеси данные с этикетки. Если ккал не указаны, возьму их из БЖУ.')}
  <label>Продукт<select id="pantryLabelPick"></select></label>
  <div id="pantryValues">${active.map(pantryNutritionRow).join('')}</div>
 </details>`
}
function revealPantryLabel(key){
 const select=$('pantryLabelPick');
 select.value=key;
 for(const row of $('pantryValues').children)row.hidden=row.dataset.facts!==key
}
function wirePantry(f,stock){
 const picker=$('pantryLabelPick');
 const refresh=()=>{
  const selected=stock.filter(t=>t.selected).sort((a,b)=>Number(b.extra)-Number(a.extra));
  const key=selected.some(t=>t.key===picker.value)?picker.value:selected[0].key;
  picker.innerHTML=selected.map(t=>choose(t.key,t.entry.name,key)).join('');
  revealPantryLabel(key);
  $('extraStockUnits').hidden=!selected.some(t=>t.extra)
 };
 refresh();
 f.addEventListener('change',e=>{
  const el=e.target;
  if(el===picker)return revealPantryLabel(el.value);
  if(!el.name?.startsWith('extra_'))return;
  const key=el.name.slice(6),item=stock.find(t=>t.key===key);
  item.selected=el.checked;
  if(!f.elements['stock_'+key]){
   $('pantryStockHead').insertAdjacentHTML('afterend',pantryStockRow(item));
   $('pantryPriceHead').insertAdjacentHTML('afterend',pantryPriceRow(item));
   $('pantryValues').insertAdjacentHTML('beforeend',pantryNutritionRow(item))
  }
  for(const row of f.querySelectorAll(`[data-stock="${key}"],[data-price="${key}"],[data-facts="${key}"]`)){
   row.hidden=!el.checked;
   for(const input of row.querySelectorAll('input'))input.disabled=!el.checked
  }
  refresh()
 });
 f.addEventListener('invalid',e=>{
  const details=e.target.closest('details');
  if(details)details.open=true;
  const key=e.target.closest('[data-facts]')?.dataset.facts;
  if(key)revealPantryLabel(key)
 },true)
}
function readPantryLabel(key,r){
 return Object.fromEntries(nutrients.map(k=>{
  const value=r['label_'+key+'_'+k];
  return [k,value==null||value===''?null:+value]
 }))
}
