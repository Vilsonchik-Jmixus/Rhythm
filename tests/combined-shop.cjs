'use strict'
// All menu rows below are isolated arithmetic fixtures, never store data.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')

async function arithmetic(page){
 const values=await page.evaluate(()=>{
  const a='2026-04-14',b='2026-04-16'
  const one=(item={},part={},settings={})=>({
   people:1,budget:100,shop:'A',items:[{id:'p',name:'Крупа',pack:300.1,home:0,price:8.03,...item}],
   dishes:[{parts:[{item:'p',amount:0.1,...part}]}],...settings
  })
  const build=(first,second)=>combinedPlan({[a]:first,[b]:second},[b,a,b])
  const exact=build(one({pack:0.3}),one({pack:0.3},{amount:0.2}))
  const kilo=build(one({pack:300}),one({unit:'кг',name:' крупа ',pack:0.3},{amount:0.2999}))
  const litre=build(one({unit:'мл',pack:1000},{amount:125}),one({unit:'л',pack:1},{amount:0.875}))
  const loose=build(one({pack:300}),one({packUnit:'кг',pack:0.3},{amount:299.9}))
  const incompatible=build(one({unit:'шт.',pack:10},{amount:1}),one({unit:'мл',pack:150}))
  const labels=build(one({m1:0,home:10}),one({m1:null,home:10}))
  const variants=build(one({price:0}),one({price:null}))
  const missing=build(one({price:null}),one({price:null},{amount:200},{budget:null}))
  const free=build(one({price:0}),one({price:0}))
  const inventory=build(one({pack:50,home:100},{amount:75}),one({pack:50,home:100},{amount:25}))
  const bulk=combinedPlan(Object.fromEntries(Array.from({length:7},(_,i)=>[shift(a,i),
   one({pack:1000,home:42},{amount:60.5},{people:i+1})])),Array.from({length:7},(_,i)=>shift(a,i)))
  const counts=plan=>combinedTotal(plan.rows)
  // Repeating one menu through the two independent paths should match even
  // with partial stock, fractional grams, a free item and an unpriced item.
  for(let n=2;n<=7;n++){
   const menu=exampleBasket(),menus={}
   menu.people=n-1
   menu.items[0].home=123.4
   menu.items[1].price=n%2?null:0
   for(let i=0;i<n;i++)menus[shift(a,i)]=duplicateMenu(menu)
   const byDay=counts(combinedPlan(menus,Object.keys(menus)))
   const repeat=shopping(menu,n)
   if(byDay.checkout!==repeat.checkout||byDay.known!==repeat.known||byDay.missing!==repeat.missing||
     byDay.products.some((x,i)=>x.packs!==repeat.products[i].packs||x.left!==repeat.products[i].left))
    throw Error('Checkout mismatch on '+n+' days')
  }
  const mistakes=[
   combinedPlan({},[a]),combinedPlan({},Array.from({length:8},(_,i)=>shift(a,i))),
   build(one(),one({price:-1})),build(one(),one({price:0.123})),build(one(),one({pack:0})),
   build(one(),one({unit:'г',packUnit:'л'})),build(one(),one({unit:'шт.'})),
   build(one(),one({unit:'ложки'})),build(one(),one({}, {unit:'л'})),build(one(),one({}, {item:'absent'})),
   build(one(),one({}, {},{dishes:[]})),build(one(),one({}, {},{people:0})),
   build(one(),one({}, {},{items:[{id:'p'},{id:'p'}]}))
  ]
  return {
   units:[exact,kilo,litre,loose].map(x=>[x.rows.length,x.rows[0].need,counts(x).checkout]),
   split:incompatible.rows.map(x=>[x.unit,x.variant,x.unitsDiffer]),
   labels:labels.rows.map(x=>x.home),variants:variants.rows[0].offers.length,
   pending:counts(variants).error,missing:[missing.budget,counts(missing).checkout,counts(missing).missing],
   free:counts(free).checkout,inventory:[inventory.rows[0].home,counts(inventory).count],
   bulk:[bulk.budget,bulk.rows[0].need,counts(bulk).checkout],invalid:mistakes.every(x=>!!x.error)
  }
 })
 assert.deepEqual(values.units,[[1,0.3,8.03],[1,300,8.03],[1,1000,8.03],[1,300,8.03]])
 assert.deepEqual(values.split,[['шт.',1,true],['мл',2,true]])
 assert.deepEqual(values.labels,[null,null])
 assert.equal(values.variants,2)
 assert.match(values.pending,/Выбери/)
 assert.deepEqual(values.missing,[null,null,1])
 assert.equal(values.free,0)
 assert.deepEqual(values.inventory,[100,0])
 assert.deepEqual(values.bulk,[700,1694,16.06])
 assert(values.invalid)
}

async function exercise(browser,width){
 const {page,errors,click,field,submit,snap,dialogs}=await createApp(browser,{width,height:width===320?660:792,skipTour:true})
 const run=fn=>page.evaluate(fn)
 const text=()=>page.innerText('#sheet')
 const pick=(name,value)=>page.selectOption('#sheet select[name="'+name+'"]',value)
 const value=name=>page.inputValue('#sheet [name="'+name+'"]')
 const state=()=>run(()=>[JSON.stringify(p),localStorage.journal,window.sent.length])
 const lines=()=>run(()=>combinedTotal(combinedTrip.rows))
 const shot=async(name,large=false)=>{
  const issues=await page.evaluate(large=>{
   const root=document.getElementById('sheet')
   if(large){
    const sizes=[...root.querySelectorAll('*')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
    for(const [e,size]of sizes)e.style.setProperty('font-size',size*1.35+'px','important')
   }
   const bad=root.scrollWidth>root.clientWidth+1?[root.id]:[]
   for(const e of root.querySelectorAll('button,label,input,h2,h3,b,summary,select,.trip-line,.trip-stock')){
    const box=e.getBoundingClientRect()
    if(!box.width)continue
    if(box.left< -2||box.right>document.documentElement.clientWidth+2||
     e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2||
     e.classList.contains('check')&&(box.width<44||box.height<44))
     bad.push([e.tagName,e.name||e.dataset.act||e.className])
   }
   return bad
  },large)
  assert.deepEqual(issues,[],name)
  assert(!/\b(?:null|undefined|NaN|Infinity)\b/.test(await text()))
  await snap('combined-'+width+'-'+name+(large?'-135':''))
 }
 try{
  await click('later')
  if(width===390)await arithmetic(page)
  await run(()=>go('kitchen'));await click('sampleMenu')
  await click('multiBuy')
  assert.equal(await value('repeatDays'),'3')
  await field('repeatDays',1)
  assert.match(await text(),/449,05/)
  await click('combinedOpen')
  assert(await page.isDisabled('#shopDates .action'))
  assert.match(await text(),/Нет меню/)
  await click('multiBuy')
  assert(await page.isVisible('#bulkPreview'))
  await click('hide')
  await run(()=>{
   const menu=kitchenNow(),copy=duplicateMenu(menu)
   p.menus[shift(date,1)]=copy;copy.people=2
   save()
  })
  const original=await state()
  await click('multiBuy');await click('combinedOpen')
  await shot('dates',width===320)
  await submit('shopDates');await shot('stock',width===320)
  await submit('sharedStock');await shot('list',width===320)
  const whole=await lines()
  assert.equal(whole.checkout,1095.19)
  assert.equal(whole.count,7)
  assert.equal(whole.products[0].row.need,300)
  assert.equal(whole.products[2].row.need,378)
  assert.match(await text(),/10 шт\./)
  await click('tripEdit:2')
  assert.equal(await value('tripPack'),'10')
  await field('tripHome',3);await shot('egg',width===320);await submit('tripProduct')
  assert.equal((await lines()).products[2].row.home,126)
  await click('tripCheck:0');await click('tripCheck:1')
  assert.match(await text(),/Взято · 2 из 7/)
  await click('tripEdit:0');await field('tripPrice','60.01');await submit('tripProduct')
  assert.equal((await lines()).checkout,1101.21)
  assert.equal((await lines()).bought,2)
  await click('tripEdit:0');await field('tripPack',100)
  page.removeAllListeners('dialog')
  let decline=true
  page.on('dialog',async dialog=>{
   dialogs.push(dialog.message())
   if(decline)await dialog.dismiss();else await dialog.accept()
  })
  await submit('tripProduct')
  assert.match(dialogs.at(-1),/Снять временные отметки · 1/)
  assert.equal((await lines()).bought,2)
  assert.equal((await lines()).products[0].packs,1)
  decline=false
  await submit('tripProduct')
  assert.equal((await lines()).products[0].packs,3)
  assert.equal((await lines()).bought,1)
  assert.equal((await lines()).products[1].row.marked,true)
  await click('hide');await click('multiBuy');await click('combinedOpen')
  assert.equal((await lines()).bought,1)
  assert.equal(await page.getAttribute('[data-act="tripCheck:1"]','aria-pressed'),'true')
  await click('tripClear')
  assert.equal((await lines()).bought,0)
  assert.deepEqual(await state(),original)
  await click('tripCheck:0');await click('hide')
  // An anchor day switch must not carry a checked item into the new list.
  await run(()=>{date=shift(date,1);render()})
  await click('multiBuy');await click('combinedOpen')
  assert(await page.isVisible('#shopDates'))
  await submit('shopDates');await submit('sharedStock')
  assert.match(dialogs.at(-1),/Новый список заменит/)
  assert.equal((await lines()).bought,0)
  await click('hide')
  await run(()=>{date=shift(date,-1);render()})
  await click('multiBuy');await click('combinedOpen')
  await run(()=>{kitchenNow().budget=2})
  await submit('shopDates')
  assert(await page.isHidden('#shade'))
  assert.match(await page.innerText('#toast'),/изменились/)
  // Three very different menus, plus gaps and an empty menu. The two
  // selected dates share products, not IDs, package sizes or a store.
  await run(()=>{
   resetCombinedShop();p.hideNutrition=true
   const menu=(side,people,shop,budget,items,amounts,checked={})=>({
    source:'manual',people,shop,budget,checked,
    items:items.map(([name,pack,price,home=0,m0=null],i)=>({id:side+i,name,pack,price,home,m0,k:null,m1:null,m2:null})),
    dishes:amounts.map((list,i)=>({id:side+'d'+i,meal:meals[i],title:'Блюдо '+i,recipe:'',
     parts:list.map(([item,amount])=>({item:side+item,amount}))}))
   })
   p.menus={
    [date]:menu('a',2,'A',105.19,[
     ['Крупа',300,100,100],['Яйца С2 · 10 шт.',420,80],['Молоко',1000,null],['Творог',150,25,100,10],
     ['Мука',500,35,500],['Неиспользованный продукт',99,10,5]
    ],[[[0,80],[1,84]],[[0,20],[2,125],[3,80],[4,50]]],{a1:true}),
    [shift(date,1)]:{...duplicateMenu(kitchenNow()),dishes:[]},
    [shift(date,2)]:menu('b',3,'B',194.81,[
     [' крупа ',500,151.32,100],['Яйца С2 · 10 шт.',420,78],['Творог',150,29,100,12],
     ['Масло <b>тест</b>',200,0],['Мука',500,35,400]
    ],[[[0,100],[1,42],[2,45],[3,10],[4,25]]]),
    [shift(date,4)]:menu('c',1,'C',200,[['Отдельный',500,1]],[[[0,10]]])
   }
   render();save()
  })
  const before=await state()
  await click('multiBuy');await click('combinedOpen')
  assert.equal(await value('tripSpan'),'3')
  await pick('tripSpan','7')
  assert.match(await text(),/Нет блюд/)
  assert.match(await text(),/Нет меню/)
  assert.match(await text(),/Выбрано меню · 3/)
  await page.uncheck('[name="trip_2026-04-18"]')
  assert.match(await text(),/Выбрано меню · 2/)
  assert.match(await text(),/бюджет 300/)
  await page.uncheck('[name="trip_2026-04-14"]')
  assert(await page.isDisabled('#shopDates .action'))
  await page.check('[name="trip_2026-04-14"]')
  await shot('gaps',width===390)
  await submit('shopDates')
  assert.match(await text(),/Разные этикетки/)
  assert.match(await text(),/Уже отмечено/)
  assert(!/ккал|Неиспользованный|Отдельный/.test(await text()))
  assert.equal(await value('stock0'),'100')
  assert.equal(await value('stock1'),'')
  assert.equal(await value('stock3'),'')
  assert.equal(await value('stock4'),'')
  assert(await page.isVisible('[name="tripPrefer"]'))
  assert(!await run(()=>$('sharedStock').checkValidity()))
  await shot('choices',width===390)
  await field('stock1',3);await field('stock3',0);await field('stock4',300);await field('stock5',0)
  await pick('offer1','0')
  await pick('tripPrefer','2026-04-16')
  assert.equal(await value('offer0'),'1')
  assert.equal(await value('offer1'),'0')
  assert(await run(()=>$('sharedStock').checkValidity()))
  await submit('sharedStock')
  assert.equal(await run(()=>combinedTrip.budget),300)
  assert.equal(await run(()=>document.querySelectorAll('.trip-store').length),2)
  assert.equal(await run(()=>document.querySelectorAll('.trip-line b b').length),0)
  assert.match(await text(),/Масло <b>тест<\/b>/)
  assert.match(await text(),/Без расчёта/)
  assert.match(await text(),/Без цены/)
  assert.match(await text(),/Превышение минимум на/)
  assert(!/ккал/.test(await text()))
  const review=await lines()
  assert.equal(review.count,6)
  assert.equal(review.known,310.32)
  assert.equal(review.missing,1)
  assert.equal(review.checkout,null)
  assert.deepEqual(review.products.map(x=>[x.buy,x.packs,x.left,x.priceTotal]),[
   [400,1,100,151.32],[168,1,252,80],[250,1,750,null],[160,2,140,50],
   [0,0,125,0],[135,1,15,29],[30,1,170,0]
  ])
  await shot('stores',width===390)
  await click('tripEdit:3')
  assert(!/ккал/.test(await text()))
  await click('tripList')
  await click('tripEdit:2');await field('tripPrice','50.31')
  await submit('tripProduct')
  assert.equal((await lines()).checkout,360.63)
  await click('tripEdit:2');await field('tripPrice','');await submit('tripProduct')
  assert.equal((await lines()).checkout,null)
  await click('tripStock')
  await click('tripEmpty')
  assert.equal(await value('stock1'),'0')
  for(let i=0;i<7;i++)await field('stock'+i,i===1?10:1000)
  await submit('sharedStock')
  assert.equal((await lines()).checkout,0)
  assert.match(await text(),/Всё уже есть дома/)
  assert.equal(await page.locator('#tripView [data-act^="tripCheck:"]').count(),0)
  await shot('home',width===390)
  assert.deepEqual(await state(),before)
  await click('tripDates')
  await field('tripStart','2026-04-16')
  assert(await page.isDisabled('#shopDates .action'))
  await page.check('[name="trip_2026-04-18"]')
  assert.match(await text(),/Выбрано меню · 2/)
  await submit('shopDates')
  assert.match(await text(),/Отдельный/)
  await click('tripDates')
  await click('tripList')
  assert.equal((await lines()).checkout,0)
  await click('hide')
  await run(()=>{kitchenNow().budget=2;render()})
  await click('multiBuy');await click('combinedOpen')
  assert.match(await text(),/Меню изменилось/)
  assert(await run(()=>combinedTrip===null))
  await submit('shopDates');await click('tripEmpty');await pick('tripPrefer','2026-04-14');await submit('sharedStock')
  assert(await run(()=>!!combinedTrip))
  await run(()=>resetSession())
  assert(await run(()=>combinedTrip===null))
  await page.reload()
  assert(await run(()=>combinedTrip===null&&window.sent.length===0))
  assert.deepEqual(errors,[])
 }finally{await page.close()}
}

;(async()=>{
 const browser=await launch()
 try{
  for(const width of [320,390])await exercise(browser,width)
  console.log('Combined shopping passed · saved days, packages, units, gaps, session, privacy, 320/390 px and large text')
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
