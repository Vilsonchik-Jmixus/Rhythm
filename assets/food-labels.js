'use strict'
// Personal labels are local profile data. Served dishes keep ingredient snapshots.
const maxFoodLabels=100;
const personalLabels=()=>p.foodLabels||[];
const labelKey=name=>foodName(name).replace(/\s*%\s*/g,'% ').trim();
const labelNumbers=data=>Object.fromEntries(nutrients.map(k=>[k,data[k]??null]));
function validFoodLabels(labels){
 if(!Array.isArray(labels)||labels.length>maxFoodLabels)return false;
 const seen=new Set(),ids=new Set();
 for(const entry of labels){
  if(!entry||typeof entry!=='object'||Array.isArray(entry)||
    Object.keys(entry).some(k=>!['name','id',...nutrients].includes(k))||
    typeof entry.id!=='string'||!/^[a-z0-9]{2,40}$/.test(entry.id)||ids.has(entry.id)||
    typeof entry.name!=='string'||!entry.name.trim()||entry.name.length>90||seen.has(labelKey(entry.name))||
    nutrients.some(k=>entry[k]!=null&&!Number.isFinite(entry[k]))||
    foodMath({...entry,basis:'100',grams:100}).error)return false;
  seen.add(labelKey(entry.name));ids.add(entry.id)
 }
 return true
}
function checkFoodLabel(name,data,id=''){
 name=name.trim().replace(/\s+/g,' ');
 if(!name||name.length>90)return {error:'Напиши название до 90 символов'};
 if(id&&!personalLabels().some(x=>x.id===id))return {error:'Открой продукт заново'};
 const math=foodMath({...labelNumbers(data),basis:'100',grams:100});
 if(math.error)return math;
 return {item:{id:id||uid(),name,...math.label},math}
}
function foodLabelPicker(part=false){
 if(!personalLabels().length)return '';
 return `<label class="label-picker">Мои продукты<select ${part?'data-use-label':'id="savedFood"'}>
  <option value="">Выбрать этикетку</option>${personalLabels().map(x=>choose(x.id,x.name,'')).join('')}</select></label>`
}
function productLabelList(){
 const items=personalLabels();
 sheet('Мои продукты',note('Этикетки на 100 г хранятся в этом профиле. Нажми на продукт, чтобы указать свою порцию.')+
  btn('newFoodLabel',ic('plus')+' Добавить продукт','action full row center')+
  (items.length?`<div class="rows label-list">${items.map(x=>{
   const facts=foodMath({...x,basis:'100',grams:100});
   const sub=p.hideNutrition?'Указать вес':(facts.estimated?'≈ ':'')+servingNumber(facts.k)+' ккал на 100 г';
   return `<div class="row"><button type="button" data-act="useFoodLabel:${esc(x.id)}" class="food-entry flex">
    <b>${esc(x.name)}</b><small>${sub}</small></button>${icon('editFoodLabel:'+x.id,'edit','Изменить · '+esc(x.name))}</div>`
  }).join('')}</div>`:'')+
  note('Пример для чата · Съел «'+esc(items[0]?.name||'Мой йогурт')+'» 150&nbsp;г')+
  btn('hide','Закрыть','full ghost'))
}
function editFoodLabel(item={},text=''){
 const fields=nutrients.map((key,i)=>fld(key,i?macroNames[i-1]:'Ккал',item[key]??'','number',`inputmode="decimal" min="0" max="${i?100:1000}" step="any"`));
 sheet(item.id?'Изменить продукт':text?'Проверить этикетку':'Новый продукт',
  form('foodLabel',
   fld('name','Название',item.name,'text','required maxlength="90" placeholder="Например, мой йогурт"')+
   `<div class="label-basis"><b>На 100 г продукта</b>${fields[0]}<div class="food-nutrients">${fields.slice(1).join('')}</div></div>
   <div class="estimate" id="labelPreview" aria-live="polite"></div>`+
   note('Достаточно калорий или всех трёх БЖУ в граммах. Неизвестные поля оставь пустыми.')+
   note(item.id?'Ранее записанные блюда останутся без изменений.':'Сохраню только в «Мои продукты». В дневник запись не добавлю.'),
   item.id?'Сохранить изменения':'Сохранить продукт')+
   (item.id?btn('deleteFoodLabel:'+item.id,'Удалить продукт','full ghost danger'):'')+
   btn('hide','Отмена','full ghost'));
 const f=$('foodLabel');f.labelId=item.id||'';f.chatText=text;f.owner=p.id;f.initial=draftSignature(f);
 const preview=()=>{
  const m=foodMath({...Object.fromEntries(new FormData(f)),basis:'100',grams:100});
  const diff=m.fromBju!=null&&Math.abs(m.fromBju-m.k)>1;
  $('labelPreview').textContent=m.error||((m.estimated?'≈ ':'')+servingNumber(m.k)+' ккал на 100 г'+(m.estimated?' · по БЖУ':'')+
   (diff?'. По БЖУ ≈ '+servingNumber(m.fromBju)+' ккал. Возьму значение с этикетки.':''))
 };
 f.addEventListener('input',preview);preview()
}
function saveFoodLabel(f,r){
 if(!f.isConnected||f.owner!==p.id)return;
 const {error,item}=checkFoodLabel(r.name,r,f.labelId);
 if(error)return toast(error);
 const other=personalLabels().find(x=>x.id!==item.id&&labelKey(x.name)===labelKey(item.name));
 if(other)return toast('Такой продукт уже есть. Измени название или открой сохранённую этикетку.');
 if(!f.labelId&&personalLabels().length>=maxFoodLabels)return toast('Сохранено 100 продуктов. Удали ненужный продукт.');
 p.foodLabels=f.labelId?personalLabels().map(x=>x.id===item.id?item:x):[item,...personalLabels()];
 if(f.chatText){
  p.messages.push({date,mine:true,local:true,private:true,text:f.chatText},
   {id:uid(),date,local:true,private:true,text:'Этикетка «'+item.name+'» сохранена в «Мои продукты». В дневник ничего не добавлено.'});
  if(draft.trim()===f.chatText){draft='';transcript=false}
 }
 if(!done('Продукт сохранён'))return;
 if(f.chatText)jump();else productLabelList()
}
function foodLabelClick(act,id){
 const label=()=>personalLabels().find(x=>x.id===id);
 switch(act){
 case 'foodNameOnly':{
  const f=$('food');
  if(!f?.menuRequest?.ingredients||f.owner!==p.id||$('useNameOnly')?.hidden!==false)break;
  const {text,day:s,chatDay}=f.menuRequest;
  const title=f.elements.title.value.trim(),time=f.elements.time.value,slot=f.elements.meal.value;
  meal({title,time,meal:slot,origin:'Из чата · '+stamp(s)+' · без состава'});
  $('food').chatDay=s;$('food').menuRequest={text,chatDay,titleOnly:true};
  break
 }
 case 'revealFoodOnce':{
  const f=$('food');
  if(f?.menuRequest?.query){f.showOnce=true;f.querySelector('[data-act="revealFoodOnce"]')?.remove();previewServing()}
  break
 }
 case 'useDryWeight':{
  const f=$('food'),key=f?.menuRequest?.items?.[+id]?.key;
  if(!key)break;
  const menu=p.menus?.[f.batchDate]||{items:[]};
  const item=ideaStock(menu).find(v=>v.key===key)?.entry;
  const row=f.elements['part'+id+'_name']?.closest('.batch-item');
  const own=personalLabels().find(x=>labelKey(x.name)===labelKey(item.name));
  changeIngredient(row,own||item,own?'label':menu.items.includes(item)||menu.ideaLabels?.[key]?'menu':'sample');
  break
 }
 case 'foodLabels':productLabelList();break;
 case 'newFoodLabel':editFoodLabel();break;
 case 'editFoodLabel':if(label())editFoodLabel(label());break;
 case 'deleteFoodLabel':
  if(label()&&confirm('Удалить этикетку «'+label().name+'»? Все записи в дневнике сохранятся.')){
   p.foodLabels=personalLabels().filter(x=>x.id!==id);
   if(done('Этикетка удалена'))productLabelList()
  }
  break;
 case 'useFoodLabel':
  if(label()){
   proposal=null;
   meal({title:label().name,basis:'100',label:labelNumbers(label()),grams:'',origin:'Мои продукты'});
   $('food').elements.grams.focus()
  }
  break;
 default:return false
 }
 return true
}
function printedFoodValues(label,macros){
 const number=t=>t==null?null:+t.replace(',','.');
 const k=label.match(/(\d+(?:[.,]\d+)?)\s*(?:ккал|калори[а-я]*)/i)?.[1]??label.match(/(?:ккал|калори[а-я]*)\s*[:=]?\s*(\d+(?:[.,]\d+)?)/i)?.[1];
 const data={...macros?.label,k:number(k)};
 for(const [i,word] of ['б(?:ел(?:ок|к[а-я]*))?','ж(?:ир[а-я]*)?','у(?:глевод[а-я]*)?'].entries()){
  const lead=new RegExp('(?:^|[^а-я])'+word+'(?![а-я])\\s*[:=]?\\s*(\\d+(?:[.,]\\d+)?)','i').exec(label);
  if(data['m'+i]==null)data['m'+i]=number(lead?.[1])
 }
 return labelNumbers(data)
}
function labelFromCommand(text,macros,preview){
 const m=text.match(/^(?:риф[, ]+)?(?:сохрани|запомни|добавь в мои продукты)\s*[:—-]?\s*(?:(?:мой |мою |любимый |любимую )?(продукт|этикетку)(?:\s|:|$)+)?(.+?)\s*$/i);
 if(!m||!m[1]&&!/на\s*100\s*г|бжу|ккал|добавь в мои продукты/i.test(text))return false;
 if(preview)return true;
 const label=m[2];
 const name=label.split(/(?:^|\s+|[,;:—]\s*)(?:на\s*(?:\d+\s*г|порци|упаковк)|(?:бжу|ккал|калори[а-я]*)\s*[:=\d]|(?:б|белки|белок)\s*[:=]?\s*\d|\d+(?:[.,]\d+)?\s*(?:ккал|калори[а-я]*|г(?: |,)))/i)[0]
  .replace(/^[\s,;:—-]+|[\s,;:.—-]+$/g,'').replace(/^«(.+)»$/,'$1').replace(/^"(.+)"$/,'$1').slice(0,90);
 const data=printedFoodValues(label,macros);
 const wrongBasis=/на порци|на упаковк|на\s*(?!100\s*г)\d+\s*г/i.test(label);
 editFoodLabel({name,...(wrongBasis?{}:data)},text);
 if(wrongBasis)$('labelPreview').textContent='Для этикетки нужны значения именно на 100 г.';
 return true
}
function applySingleLabel(f,item){
 if(!f||!item)return;
 if(f.elements.title.value.trim()&&!confirm('Заменить название и данные на 100 г?'))return;
 f.elements.title.value=item.name;f.elements.basis.value='100';
 for(const k of nutrients)f.elements[k].value=item[k]??'';
 $('portion').hidden=false;
 f.elements.grams.value='';updateFoodPreview();f.elements.grams.focus()
}
document.addEventListener('change',e=>{
 if(e.target.id!=='savedFood')return;
 const item=personalLabels().find(x=>x.id===e.target.value);e.target.value='';
 applySingleLabel($('food'),item)
});
// Prepare labels without touching the library. A failed meal must add neither
// a diary entry nor a product to the profile.
function foodLabelsToAdd(f,r,entry){
 const rows=[...f.querySelectorAll('.batch-item')];
 const requested=entry.batch?entry.batch.items.filter((_,i)=>rows[i]?.querySelector('[name$="_keep"]')?.checked):
  r.rememberLabel&&entry.basis==='100'?[{name:entry.title,...entry.label}]:[];
 const added=[];
 for(const candidate of requested){
  const {item,error}=checkFoodLabel(candidate.name,candidate);
  if(error)return {error:candidate.name+' · '+error};
  const old=[...added,...personalLabels()].find(x=>labelKey(x.name)===labelKey(item.name));
  if(old){
   if(nutrients.some(k=>item[k]!==(old[k]??null)))return {error:'В «Мои продукты» уже есть «'+old.name+'». Измени название или сними отметку о сохранении.'};
   continue
  }
  if(added.length+personalLabels().length>=maxFoodLabels)return {error:'В «Мои продукты» помещается до 100 этикеток.'};
  added.push(item)
 }
 return {added}
}
// Resolve exact personal names before trying a small set of known foods. The
// grammar accepts a few common cases and never strips a brand or fat percentage.
function portionKey(name){
 return labelKey(name).replace(/^[«"„“]+|[»"”]+$/g,'').trim()
  .replace(/(^| )моего(?= |$)/g,'$1мой').replace(/(^| )моей(?= |$)/g,'$1моя')
  .replace(/(^| )(творог|йогурт|банан|рис|сыр|хлеб|кефир)(?:а|у|е|ом|ы|ов|ах)(?= |$)/g,'$1$2')
  .replace(/(^| )(?:яйца|яиц|яйцах|яйце)(?= |$)/g,'$1яйцо')
  .replace(/(^| )(гречк|овсянк|чечевиц|гранол|свекл|куриц|масл)(?:и|ы|у|е)(?= |$)/g,'$1$2а')
  .replace(/(^| )(?:картошк[аиу]|картофел[яе])(?= |$)/g,'$1картофель')
  .replace(/(^| )моркови(?= |$)/g,'$1морковь')
  .replace(/(^| )(греческ|натуральн|обезжиренн|домашн)(?:ого|ом)(?= |$)/g,
   (_,lead,word)=>lead+word+(word==='греческ'?'ий':'ый'))
}
const portionNames={
 egg:/^(?:(?:куриные|куриных|куриное) )?яйцо(?: [сc]2)?$/,
 curd:/^творог(?: 5%)?$/,yogurt:/^йогурт(?: натуральный)?(?: 2%)?$/,
 banana:/^банан$/,carrot:/^морковь$/,beet:/^свекла$/,potato:/^картофель$/,
 fish:/^иваси(?: в томате)?$/,oil:/^(?:(?:подсолнечное|подсолнечного) масл[оа]|масл[оа] подсолнечное)$/,
 rice:/^рис$/,buckwheat:/^(?:гречка|гречневая крупа|гречневой крупы)$/,
 lentils:/^чечевица$/,oats:/^(?:овсянка|овсяные хлопья|овсяных хлопьев)$/,
 chicken:/^(?:курица|курин(?:ое|ого) филе|курин(?:ая|ой) грудк[аи]|филе курицы)$/
};
const pieceWeight={egg:42,banana:120};
const pieceWords={один:1,одна:1,одно:1,одном:1,одного:1,два:2,две:2,двух:2,три:3,трех:3,четыре:4,четырех:4,пять:5,пяти:5,шесть:6,половина:.5,половину:.5,'1/2':.5,'½':.5};
function readIngredientWeight(phrase){
 const text=phrase.replace(/(\d),(\d)/g,'$1.$2').replace(/(\d)\s+(?=\d{3}\s*(?:кг|г))/g,'$1')
  .replace(/(\d)\s*(kg|g)(?![a-z])/g,(_,n,u)=>n+(u==='kg'?' кг':' г'))
  .replace(/(?:без (?:кожуры|скорлупы))/g,'').trim();
 const mass=/(?:^|[\s(:—])(\d+(?:\.\d+)?)\s*(килограмм[а-я]*|кг|грамм[а-я]*|гр|г)\.?(?![а-я])/g;
 const weights=[...text.matchAll(mass)];
 const ambiguous=weights.length>1||/[-−]\s*\d|\d\s*(?:[–—xх×]|до|или)\s*\d|с (?:кожурой|скорлупой)|\d\s*мл/.test(text);
 let amount=null;
 if(weights.length===1&&!ambiguous){
  const [,n,unit]=weights[0];
  amount=foodValue(+n*(unit[0]==='к'?1000:1))
 }
 let name=text.replace(mass,' ').replace(/[\s(),:—]+$/,'').replace(/\s+/g,' ').replace(/ (?:весом|всего)$/,'').trim();
 let pieces=null;
 const count=name.match(/^([а-я]+|\d+(?:\.\d+)?|1\/2|½)\s*(?:шт(?:ук[аи]?)?\.?)?\s+(.+?)$/);
 const after=name.match(/^(.+?)\s+(\d+)\s*шт(?:ук[аи]?)?\.?$/);
 if(count&&(Object.hasOwn(pieceWords,count[1])||/^\d/.test(count[1]))&&/яйц|яиц|банан/.test(count[2])){
  pieces=pieceWords[count[1]]??+count[1];name=count[2]
 }else if(after){name=after[1];pieces=+after[2]}
 if(pieces&&amount&&/ по$/.test(name)){name=name.slice(0,-3);amount=foodValue(amount*pieces)}
 if(!name||name.length>90||ambiguous||amount!=null&&!(amount>=.1&&amount<=10000))
  return {name:text.slice(0,90),amount:null,unclear:true};
 return {name,amount,pieces}
}
function ingredientTitle(name){
 const key=portionKey(name);
 const t=/^(?:яйцо|творог|йогурт|банан|рис|сыр|хлеб|кефир|картофель|морковь|овсянка|гречка|чечевица|курица|гранола)(?: \d+(?:[.,]\d+)?%)?$/.test(key)?key:name;
 return t[0].toLocaleUpperCase('ru')+t.slice(1)
}
function describeIngredient(phrase,stock,menu){
 const weight=readIngredientWeight(phrase);
 let {name,amount,pieces}=weight;
 if(weight.unclear)return {name,amount:null,source:'unknown',reason:'Уточни название и вес в граммах'};
 const ordinary=portionKey(name);
 const cooked=/(?:после варки|после готовки|готов[а-я]+|варен[а-я]+|отварн[а-я]+|жарен[а-я]+|запечен[а-я]+)/.test(ordinary);
 const dry=/(?:до варки|до готовки|сух[а-я]+|сыр(?:ое|ого|ой|ая|ые|ом)|овсян[а-я]+ хлопь)/.test(ordinary);
 const base=ordinary.replace(/(?:^| )(?:после (?:варки|готовки)|до (?:варки|готовки)|сух[а-я]+|сыр(?:ое|ого|ой|ая|ые|ом)|готов[а-я]+|(?:от)?варен[а-я]+|отварн[а-я]+|жарен[а-я]+|запечен[а-я]+)(?= |$)/g,' ').trim();
 const key=Object.keys(portionNames).find(k=>portionNames[k].test(base));
 const product=stock.find(x=>x.key===key);
 const sample=product?.entry;
 const own=personalLabels().find(x=>labelKey(x.name)===labelKey(name))||personalLabels().find(x=>portionKey(x.name)===ordinary);
 const inMenu=menu.items.find(x=>portionKey(x.name)===ordinary);
 const dryOnly=['oats','rice','buckwheat','lentils','chicken'].includes(key);
 const usable=key&&(!dryOnly||dry)&&(!cooked||key==='egg'&&!/жарен/.test(ordinary));
 const preferred=own||(usable&&personalLabels().find(x=>labelKey(x.name)===labelKey(edibleName(sample.name))));
 const source=preferred?'label':inMenu?'menu':usable?menu.items.includes(sample)||menu.ideaLabels?.[key]?'menu':'sample':'unknown';
 const label=preferred||inMenu||(usable?sample:null);
 const entry={name:label?edibleName(label.name):ingredientTitle(name),source,key,...labelNumbers(label||{})};
 if(!label){
  entry.reason=dryOnly&&!dry&&!cooked?'Уточни, когда взвешивал':cooked?'Нужна этикетка готового продукта':'Нет данных по продукту';
  if(dryOnly&&!dry&&!cooked)entry.offerDry=true
 }
 if(pieceWeight[key]&&!cooked&&amount==null&&pieces==null&&/^(?:яйцо|банан|банана|банане|яйце)$/.test(name))pieces=1;
 if(amount==null&&pieceWeight[key]&&pieces>0&&pieces<=100){
  amount=foodValue(pieces*pieceWeight[key]);
  entry.pieceNote='≈ '+servingNumber(pieces)+' × '+pieceWeight[key]+' г '+(key==='egg'?'без скорлупы':'без кожуры')
 }
 if(!label&&pieces!=null&&!pieceWeight[key])entry.reason='Укажи общий вес в граммах';
 return {...entry,amount,rawName:name}
}
function foodReportRequest(text,preview=false){
 let line=foodName(text.replace(/\n+/g,'; ')).replace(/^риф[\s,!]+/,'').replace(/[.!?]+$/,'').trim();
 const question=/^(?:сколько (?:калорий|ккал|бжу|белка) (?:в|во)|(?:посчитай|рассчитай) (?:калории|ккал|бжу|калорийность)(?: (?:в|для))?)\s*[:—]?\s+/;
 const query=question.test(line);
 if(!line||!query&&text.includes('?')||/(?:^|\s)(?:не|он|она|друг|если|хочу|планирую|завтра|позавчера|буду|бы|назад)(?:\s|$)|на\s*100\s*г|\d\s*(?:ккал|калори[а-я]*)|из меню/.test(line))return null;
 if(query)line=line.replace(question,'');
 const days=line.match(/(?:^| )(?:сегодня|вчера)(?= |[,;]|$)/g)||[];
 if(days.length>1)return null;
 const s=days[0]?.trim()==='вчера'?shift(today(),-1):days.length?today():date;
 line=line.replace(/(?:^| )(?:сегодня|вчера)(?= |[,;]|$)[,;]?/g,' ').trim();
 const clock=line.match(/(?:^| )(?:в )?([01]?\d|2[0-3]):([0-5]\d)(?!\d)[,;]?/);
 const time=clock?clock[1].padStart(2,'0')+':'+clock[2]:secondsNow();
 if(clock)line=line.replace(clock[0],' ').trim();
 line=line.replace(/^я /,'');
 const meal=line.match(/(?:^| )(?:на )?(завтрак|обед|ужин|перекус)(?:е|а)?(?= |[,;:—]|$)[,;:—]?/);
 if(meal)line=line.replace(meal[0],' ').trim();
 const verb=line.match(/^(?:я )?(съел[а]?|поел[а]?|позавтракал[а]?|пообедал[а]?|поужинал[а]?|перекусил[а]?)(?= |[,;:—]|$)[,;:—]?/);
 if(!query&&!verb)return null;
 const slot=meal?meals.find(m=>foodName(m)===meal[1]):verb?.[1].startsWith('позавтрак')?'Завтрак':
  verb?.[1].startsWith('пообед')?'Обед':verb?.[1].startsWith('поужин')?'Ужин':verb?.[1].startsWith('перекус')?'Перекус':mealNow(time);
 line=line.replace(verb?.[0]||'','').trim().replace(/^из /,'');
 if(!line||/^(?:половину|часть|всю|все|весь|остаток|четверть|порци[юи])$/.test(line)||/\d+:\d+/.test(line))return null;
 if(preview)return true;
 const req={text,day:s,query,time,meal:slot,ingredients:true};
 if(/(?:^| )(?:выпил[а]?|покурил[а]?|прошел|прошла|запиши|гулял[а]?|занимал(?:ся|ась))(?= |$)/.test(line))
  return {...req,error:'Запиши состав блюда отдельно от других событий, чтобы я ничего не пропустил.'};
 const quotes=[];
 line=line.replace(/«([^»]+)»|"([^"]+)"/g,(_,a,b)=>'◆'+(quotes.push(a||b)-1)+'◆');
 const restore=t=>t.replace(/◆(\d+)◆/g,(v,i)=>quotes[i]??v);
 line=line.replace(/без (?:кожуры|скорлупы)/g,'').replace(/(\d),(\d)/g,'$1.$2');
 const omits=[];
 line=line.replace(/(?:^|\s)без\s+([^,;]+?)(?=,|;|$| и (?:\d|одно |два |три ))/g,(_,name)=>{omits.push(restore(name));return ' '});
 const parts=[];
 for(const raw of line.split(/[,;+]|\s+и\s+/)){
  const part=restore(raw.trim());
  if(!part)continue;
  if(parts.length&&/^\d+(?:\.\d+)?\s*(?:кг|гр|г|грамм[а-я]*)$/.test(part))parts[parts.length-1]+=' '+part;
  else parts.push(part)
 }
 if(!parts.length||parts.length>60)return {...req,error:'Укажи от одного до 60 продуктов с весом.'};
 const menu=p.menus?.[s]||{items:[]},stock=ideaStock(menu);
 const items=parts.map(part=>describeIngredient(part,stock,menu));
 return {...req,items,omits}
}
// Ingredient edits are local copies. Changing a weight keeps the label,
// while renaming a product must not silently reuse the previous nutrients.
function updateIngredientCaption(row,amount){
 const kind=row.dataset.source;
 const caption=row.querySelector('[data-part-info]');
 if(!caption)return;
 const name=({sample:'Пример',label:'Моя этикетка',menu:'Из меню',manual:'Свои данные'})[kind]||'';
 const missing=!row.querySelector('[data-part="k"]').value&&nutrients.slice(1).some(k=>!row.querySelector('[data-part="'+k+'"]').value);
 const first=!amount?'Укажи вес':row.dataset.reason||(kind&&missing?'Нет всех данных':name);
 caption.textContent=[first,row.dataset.piece].filter(Boolean).join(' · ');
 row.classList.toggle('part-review',!amount||!!row.dataset.reason)
}
function changeIngredient(row,item,source){
 if(!row||!item)return;
 const field=k=>row.querySelector('[data-part="'+k+'"]');
 if(row.dataset.piece)field('amount').value='';
 row.dataset.piece='';row.dataset.source=source;row.dataset.reason='';
 field('name').value=edibleName(item.name);
 for(const k of nutrients)field(k).value=item[k]??'';
 const keep=row.querySelector('[name$="_keep"]');
 if(keep)keep.checked=false;
 row.querySelector('[data-act^="useDryWeight:"]')?.remove();
 previewServing()
}
document.addEventListener('change',e=>{
 if(!e.target.hasAttribute?.('data-use-label'))return;
 const label=personalLabels().find(x=>x.id===e.target.value);
 e.target.value='';
 if(label)changeIngredient(e.target.closest('.batch-item'),label,'label')
});
document.addEventListener('input',e=>{
 const field=e.target.dataset?.part;
 if(!field)return;
 const row=e.target.closest('.batch-item');
 if(!row)return;
 if(field==='amount')row.dataset.piece='';
 else{
  if(field==='name'){
   if(row.dataset.piece)row.querySelector('[data-part="amount"]').value='';
   row.dataset.piece='';
   if(['sample','label','menu'].includes(row.dataset.source)){
    for(const k of nutrients)row.querySelector('[data-part="'+k+'"]').value='';
    row.dataset.reason='Уточни данные продукта'
   }
  }else row.dataset.reason='';
  row.dataset.source='manual';
  row.querySelector('[data-act^="useDryWeight:"]')?.remove()
 }
},true);
// The same servingMath path feeds the preview, diary and later edits.
function ingredientTotals(x){
 const list=x.batch.items;
 const parts=list.map(v=>foodMath({...v,basis:'100',grams:v.amount},'ingredient')).filter(v=>v.k!=null);
 const partial=parts.length<list.length;
 const calories=parts.length?(partial?'Учтено ≈ ':'≈ ')+servingNumber(sum(parts,'k'))+' ккал':'Калории не указаны';
 const basis=!parts.length?'Для расчёта нужны данные с этикетки.':partial?'По '+parts.length+' из '+list.length+' продуктов. Общий итог неизвестен.':'За порцию';
 const macros=nutrients.slice(1).map((k,i)=>['Б','Ж','У'][i]+' '+(x[k]==null?'—':servingNumber(x[k])+' г')).join(' · ');
 return {calories,basis,macros,unknown:nutrients.some(k=>x[k]==null)}
}
function mealSignature(items){
 return JSON.stringify(items.map(x=>[portionKey(x.name),x.amount]).sort())
}
function sameFoodLogged(f,x){
 if(f.menuRequest.query)return false;
 const foods=getDay(f.batchDate).food||[];
 const key=mealSignature(x.batch.items);
 return foods.some(entry=>{
  if(entry.meal!==f.elements.meal.value)return false;
  if(entry.basis==='100'&&entry.grams)return mealSignature([{name:entry.title,amount:entry.grams}])===key;
  return entry.batch?.mode==='all'&&!entry.batch.total&&mealSignature(entry.batch.items)===key
 })
}
function foodCheckRow(id,show,reason=''){
 const section=$(id);
 if(!section)return;
 section.hidden=!show;
 const input=section.querySelector('input');
 if(input){
  input.disabled=!show;
  if(!show||reason!==section.previousReason)input.checked=false;
  section.previousReason=reason
 }
 const info=section.querySelector('[data-check-info]');
 if(info)info.textContent=reason
}
function refreshIngredientFlags(f,x){
 const names=[...f.querySelectorAll('[data-part="name"]')].map(e=>e.value.trim()).filter(Boolean);
 if(f.elements.title){
  const next=names.join(', ').slice(0,100);
  if(f.summaryTitle==null||f.summaryTitle===f.elements.title.value)f.elements.title.value=next;
  f.summaryTitle=next;
  $('foodRecordTime').textContent=f.elements.meal.value+' · '+stamp(f.batchDate)+' · '+(f.elements.time.value||'Уточни время')
 }
 const excluded=new Set([...(p.menus?.[f.batchDate]?.ideaOmit||[]),...f.menuRequest.explicitOmit]);
 const conflicts=names.filter(name=>[...pantryFoods,...extraPantryFoods].some(([key,,pattern])=>excluded.has(key)&&pattern.test(foodName(name)))||
  f.menuRequest.omits.some(x=>portionKey(name)===portionKey(x)));
 const repeated=names.find((n,i)=>names.slice(0,i).some(m=>portionKey(n)===portionKey(m)));
 foodCheckRow('excludedIngredient',!!conflicts.length,conflicts.length?'В исключениях · '+conflicts.join(', '):'');
 foodCheckRow('sameIngredient',!!repeated,repeated?'«'+repeated+'» встречается дважды. Проверь общий вес.':'');
 foodCheckRow('samePortion',!x.error&&sameFoodLogged(f,x));
 const manual=$('useNameOnly');
 if(manual)manual.hidden=!names.length||!!conflicts.length||!!repeated||
  ![...f.querySelectorAll('[data-part="amount"]')].some(e=>e.value==='')
}
function previewIngredients(f,x){
 refreshIngredientFlags(f,x);
 const out=$('foodPreview');
 if(x.error){out.textContent=x.error;return}
 if(p.hideNutrition&&!f.showOnce){out.textContent='Одна порция · числа скрыты';return}
 const {calories,basis,macros,unknown}=ingredientTotals(x);
 const grouped=macros.split(' · ').map(t=>'<span class="food-unit">'+t+'</span>').join(' · ');
 out.innerHTML=`<strong>${calories}</strong><small>${grouped}</small>${basis!=='За порцию'?'<small>'+basis+'</small>':''}${unknown?'<small>Прочерк означает, что данных не хватает.</small>':''}`
}
// An explicit question about a label belongs in the calculator, not in the
// diary. Use the user's values as a whole; never fill its missing macros from
// an unrelated example. Keep the existing meal/portion grammar for reports.
function printedFoodQuestion(text,preview){
 const plain=foodName(text).replace(/[.?!\s]+$/,'');
 if(!/^(?:риф[, ]+)?(?:сколько (?:калорий|ккал|бжу|белка)|(?:пос|расс)читай (?:калории|ккал|бжу)) /.test(plain))return false;
 const match=plain.match(/^(.+?)(?:[,;:]?\s+|\s*\(\s*)(?:если )?(на\s*100\s*(?:грамм[а-я]*|гр|г)\s*[:—-]?\s*.+|(?:\d+(?:[.,]\d+)?\s*(?:ккал|калори[а-я]*)|бжу .+?)\s*на\s*100\s*(?:грамм[а-я]*|гр|г))\)?$/);
 if(!match)return false;
 const req=foodReportRequest(match[1],preview);
 if(!req)return false;
 if(preview)return true;
 req.text=text;
 if(!req.query||req.items?.length!==1)req.error='Уточни, к какому продукту относится этикетка. Посчитаю его отдельно.';
 else{
  const values=printedFoodValues(match[2],simpleMacros(match[2]));
  const item=req.items[0];
  Object.assign(item,values,{source:'manual',offerDry:false,reason:''});
  if(item.rawName)item.name=ingredientTitle(item.rawName)
 }
 return reviewIngredients(text,req)
}
function reviewIngredients(text,req=foodReportRequest(text)){
 if(!req)return false;
 if(req.error){
  sheet('Уточни состав',note(esc(req.error))+btn('hide','Исправить текст','full action'));
  return true
 }
 const {query,items,meal,day:s,time,omits}=req;
 if(!query&&s>today()){toast('Отметь еду после приёма пищи');return true}
 const omit=[...pantryFoods,...extraPantryFoods].map(([key,,pattern])=>({key,pattern}));
 for(const name of omits)excludePantryFoods('без '+name,omit);
 req.explicitOmit=omit.filter(x=>x.skip).map(x=>x.key);
 req.chatDay=date;
 proposal=null;
 const details=query?'':`<details class="record-settings"><summary>${ic('edit')}<span id="foodRecordTime"></span></summary>
  ${fld('title','Название',items.map(v=>v.name).join(', ').slice(0,100),'text','required maxlength="100"')}
  <div class="twin"><label>Приём пищи<select name="meal">${meals.map(t=>choose(t,t,meal)).join('')}</select></label>${fld('time','Время',time,'time')}</div></details>`;
 const message=p.hideNutrition?'Нажми продукт, чтобы исправить вес или этикетку.':
  items.some(x=>x.source==='sample')?'Значения с пометкой «Пример» приблизительны. Нажми продукт для правки.':
  'Нажми продукт, чтобы проверить вес и данные на 100 г.';
 sheet(query?'Расчёт порции':'Проверь '+meal.toLowerCase(),form('food',
  `<input type="hidden" name="serveMode" value="all">
   <div id="foodPreview" class="estimate" aria-live="polite"></div>`+
   (query&&p.hideNutrition?btn('revealFoodOnce','Показать расчёт один раз','outline full'):'')+
   note(message)+(query?note('Будет только расчёт. В дневник ничего не добавлю.'):'')+
   (omits.length?note('Не учитываю отдельно · '+esc(omits.join(', '))+'. Проверь состав продуктов.'):'')+
   (query?'':'<div id="useNameOnly" hidden>'+btn('foodNameOnly','Без веса · оставить только название','outline full')+'</div>')+
   `<div id="batchList" class="chat-composition">
    <div id="parts">${items.map((item,i)=>batchRow(item,i,false,req)).join('')}</div>
    ${btn('addPart',ic('plus')+' Ещё продукт','outline full row center')}</div>
   <div id="excludedIngredient" class="food-warning" hidden><div data-check-info></div>${checkRow('allowExcluded','Оставить в этой порции',false)}</div>
   <div id="sameIngredient" class="food-warning" hidden><div data-check-info></div>${checkRow('keepBoth','Учесть оба веса',false)}</div>`+
   (query?'':`<div id="samePortion" class="food-warning" hidden>Такой состав уже записан.${checkRow('anotherPortion','Это ещё одна порция',false)}</div>`)+
   details,query?p.hideNutrition?'Готово':'Оставить расчёт в чате':'Записать одну порцию')+btn('hide','Вернуться к тексту','full ghost'));
 const f=$('food');
 f.entry={origin:'Из чата · по составу'};f.menuRequest=req;f.batchDate=s;f.nextPart=items.length;f.owner=p.id;
 previewServing();f.initial=draftSignature(f);
 return true
}
function confirmIngredients(f){
 if(f.owner!==p.id)return false;
 const x=readServing(f);
 previewIngredients(f,x);
 if(x.error){toast(x.error);return false}
 for(const id of ['excludedIngredient','sameIngredient','samePortion']){
  const box=$(id);
  if(box&&!box.hidden&&!box.querySelector('input').checked){
   box.querySelector('input').focus();toast('Проверь отметку перед сохранением');return false
  }
 }
 if(!f.menuRequest.query)return true;
 if(p.hideNutrition){
  if(draft.trim()===f.menuRequest.text){draft='';transcript=false}
  hide();render();return false
 }
 const {calories,basis,macros}=ingredientTotals(x);
 const detail=x.batch.items.map(v=>v.name+' · '+servingNumber(v.amount)+' г').join('\n');
 const message=[calories,macros,basis,detail,'В дневник не добавлено.'].join('\n');
 const {chatDay,text}=f.menuRequest;
 p.messages.push({date:chatDay,mine:true,local:true,private:true,text},{id:uid(),date:chatDay,local:true,private:true,text:message});
 if(draft.trim()===text){draft='';transcript=false}
 f.recorded=true;
 if(done())jump();
 return false
}
// Native form validation cannot focus a required weight inside a folded row.
// Open both the ingredient and any surrounding details before the browser
// moves the cursor, including while editing a previously saved serving.
document.addEventListener('invalid',e=>{
 if(e.target.form?.id!=='food')return;
 for(let node=e.target.parentElement;node&&node!==e.target.form;node=node.parentElement){
  if(node.tagName==='DETAILS')node.open=true
 }
},true);
