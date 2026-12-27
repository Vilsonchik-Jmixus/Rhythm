'use strict'
// Only bundled resources and the WebView stub are used. The timed pass runs in
// throttled Chromium to catch algorithmic regressions and is not a device benchmark.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')
const message='На сегодня 500 ₽, Москва, Глобус. Хочу побольше белка. Дома курица, рис, гречка и банан.'
const kitchen=['chicken','rice','buckwheat','banana']
const all=[...kitchen,'oil','yogurt','lentils']

async function speed(page){
 const cdp=await page.context().newCDPSession(page)
 try{
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
  const results=await page.evaluate(()=>{
   const req=mealRequest
   const groups=meals.map((_,i)=>[...pantryDishes,...extraPantryDishes].filter(x=>x[0]===i).length)
   const combinations=groups.reduce((x,y)=>x*y,1)
   function measure(){
    const times=[]
    for(let i=0;i<9;i++){
     const start=performance.now(),offers=pantryOptions(req).choices
     times.push(performance.now()-start)
     if(!offers.length||offers.some(x=>x.total!==shopping({...req.menu,dishes:x.dishes}).checkout))throw Error('Bad checkout')
    }
    times.sort((a,b)=>a-b)
    return [times[4],times.at(-1)].map(x=>Math.round(x*10)/10)
   }
   const full=measure()
   req.menu.people=6;req.menu.budget=0;req.only=true
   req.stock.forEach(item=>{item.entry.home=5000;item.skip=['fish','egg','curd'].includes(item.key)})
   const limited=measure()
   return {combinations,full,limited,free:pantryOptions(req).choices.every(t=>t.atHome&&t.total===0)}
  })
  assert.equal(results.combinations,3584)
  assert(results.free)
  assert(results.full[0]<1000&&results.limited[0]<1000)
  console.log('Chromium 4x slowdown, median and maximum (ms)',results)
 }finally{
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:1})
  await cdp.detach()
 }
}

async function exercise(browser,width){
 const account={id:'mock',name:'Test',type:'openai'}
 const {page,errors,click,field,send,submit,snap}=await createApp(browser,{
  width,height:width===320?627:width===360?720:792,skipTour:true,
  accounts:width===390?{chat:account.id,items:[account]}:undefined
 })
 const run=fn=>page.evaluate(fn)
 const text=()=>page.innerText('#sheet')
 const state=()=>run(()=>[date,kitchenNow(),getDay(date).food||[]])
 const preview=()=>submit('mealIdeasForm')
 const check=(name,value=true)=>page.setChecked('#mealIdeasForm [name="'+name+'"]',value)
 const value=name=>page.inputValue('#mealIdeasForm [name="'+name+'"]')
 const scale=async()=>{
  if(width!==360)return
  await run(()=>{
   const sizes=[...document.querySelectorAll('#sheet *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
   for(const [el,size] of sizes)el.style.setProperty('font-size',size*1.35+'px','important')
  })
 }
 const shot=async label=>{
  const issues=await run(()=>{
   const root=document.getElementById('shade').hidden?document.getElementById('shell'):document.getElementById('sheet')
   const bad=[]
   if(root.scrollWidth>root.clientWidth+1)bad.push(root.id)
   for(const e of root.querySelectorAll('button,input,label,summary,h2,h3,select,.pantry-fields,.pantry-idea,.food-unit')){
    const box=e.getBoundingClientRect()
    if(!box.width)continue
    if(box.left< -2||box.right>document.documentElement.clientWidth+2||e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2)
     bad.push([e.tagName,e.name||e.dataset.act||e.className])
   }
   return bad
  })
  assert.deepEqual(issues,[],label)
  assert(!/\b(?:null|undefined|NaN|Infinity)\b/.test(await page.innerText('body')),label)
  await snap('food-variety-'+width+'-'+label)
 }
 try{
  await click('later')
  await run(()=>go('chat'))
  const blank=await state()
  assert.deepEqual(await run(()=>{
   const m=exampleBasket(),t=shopping(m)
   return [m.items.length,t.checkout,foodTotals(m.dishes.map(d=>recipeTotals(m,d))).m0,pantryDishes.length,extraPantryDishes.length]
  }),[7,449.05,115.452,15,16])
  await send(message)
  assert.equal(await value('pickMeal'),'На весь день')
  assert.equal(await value('shop'),'Москва, Глобус')
  assert.equal(await value('budget'),'500')
  assert(await page.isChecked('[name=protein]'))
  assert.deepEqual(await run(()=>mealRequest.stock.filter(x=>x.selected&&x.extra).map(x=>x.key)),kitchen)
  for(const key of kitchen){
   assert(await page.isVisible('[name=stock_'+key+']'))
   assert.equal(await value('stock_'+key),'')
  }
  assert.equal(await page.locator('.pantry-more[open]').count(),0)
  assert.equal(await page.locator('[name=stock_oil]').count(),0)
  await scale()
  await shot('recognised')
  await click('pantryStock')
  await shot('stock')
  await preview()
  assert.match(await text(),/Если вес не указан/)
  assert.deepEqual(await run(()=>{
   const offer=kitchenOffer[0]
   const ids=new Set(offer.dishes.flatMap(d=>d.parts.map(p=>p.item)))
   return [offer.total,mealRequest.stock.filter(x=>ids.has(x.entry.id)).map(x=>x.key)]
  }),[440,kitchen])
  assert.deepEqual(await state(),blank)
  await scale()
  await shot('choices')
  await page.locator('.pantry-day summary').first().click()
  await page.locator('.pantry-recipe').first().evaluate(e=>e.scrollIntoView())
  await shot('ingredients')
  await click('hide')
  assert.equal(await page.inputValue('#draft'),message)
  await send('Дома курица, рис, гречка и банан, хочу белок, на день 480')
  assert.equal(await value('budget'),'480')
  assert.equal(await value('pickMeal'),'На весь день')
  await click('hide')
  await send('На сегодня 500 ₽. Дома 0,5 кг курицы, 200 г риса, 180 г гречки и 1 банан. Только из того, что есть дома.')
  for(const [key,grams] of Object.entries({chicken:500,rice:200,buckwheat:180,banana:120}))
   assert.equal(await value('stock_'+key),String(grams))
  assert(await page.isChecked('[name=only]'))
  await preview()
  assert(await run(()=>kitchenOffer.length>0&&kitchenOffer.every(x=>x.total===0)))
  await click('reviseIdeas')
  await field('people',2)
  await preview()
  assert.equal(await page.locator('.pantry-day').count(),0)
  await click('reviseIdeas')
  await check('only',false)
  // Restrict the comparison to these four ingredients even when a purchase is allowed.
  for(const key of ['oats','curd','egg','fish','potato','carrot','beet'])await check('skip_'+key)
  await page.click('.pantry-prices summary')
  await field('pack_chicken',400)
  await field('price_chicken','')
  await preview()
  assert.equal(await page.locator('.pantry-day').count(),0)
  assert.match(await text(),/Уточни цены/)
  await click('reviseIdeas')
  await page.click('.pantry-prices summary')
  await field('price_chicken',199.5)
  await page.click('.pantry-labels summary')
  await page.selectOption('#pantryLabelPick','chicken')
  await field('label_chicken_m0',100)
  await preview()
  assert(await page.isVisible('#mealIdeasForm'))
  assert.deepEqual(await state(),blank)
  await field('label_chicken_m0',26)
  await field('label_chicken_m1',2)
  await field('label_chicken_k','')
  await scale()
  await page.locator('.pantry-labels').evaluate(e=>e.scrollIntoView())
  await shot('label')
  await preview()
  assert.deepEqual(await run(()=>[kitchenOffer[0].total,kitchenOffer[0].nutrition.k,kitchenOffer[0].nutrition.m0]),[314.5,1442.8,126.15])
  assert.deepEqual(await state(),blank)
  await click('reviseIdeas')
  assert.equal(await value('label_chicken_m0'),'26')
  assert.equal(await value('price_chicken'),'199.5')
  await preview()
  await click('takeIdea:0')
  const [date,menu,food]=await state()
  assert.equal(menu.people,2)
  assert.equal(menu.items.length,4)
  assert.deepEqual(menu.ideaMore,kitchen)
  assert.deepEqual(food,[])
  assert.deepEqual(await run(()=>{
   const m=kitchenNow(),a=shopping(m),c=a.products.find(x=>x.name.includes('филе'))
   return [a.checkout,c.grams,c.packs,c.left,c.k,c.m0]
  }),[314.5,740,1,160,null,26])
  await click('foodTab:cart')
  await shot('saved')
  await page.reload()
  assert.deepEqual(await state(),[date,menu,[]])
  await run(()=>go('kitchen'))
  await click('mealIdeas')
  assert.equal(await value('stock_chicken'),'500')
  assert.equal(await value('price_chicken'),'199.5')
  await click('hide')

  // Prepared weights, mixed quantities and food-like substrings are not assigned.
  assert.deepEqual(await run(()=>{
   const s=ideaStock({items:[]})
   stockFromText('Куриные яйца, ирис, рисовать, 200 г готового риса, 2 пачки гречки, 50 мл подсолнечного масла и три банана',s)
   return s.filter(t=>t.extra&&t.selected).map(t=>[t.key,t.entry.home])
  }),[['rice',0],['buckwheat',0],['banana',360],['oil',0]])
  assert.deepEqual(await run(()=>{
   const s=ideaStock({items:[]})
   stockFromText('Рис 200 г, рис 300 г. Масло сливочное 40 г. Гречневый хлеб 40 г.',s)
   return s.filter(t=>t.extra&&t.selected).map(t=>[t.key,t.entry.home])
  }),[['rice',0]])
  assert.deepEqual(await run(()=>{
   const s=ideaStock({items:[]})
   excludePantryFoods('без сахара, молочного и курицы. не ем рис и гречку на день 500',s)
   return s.filter(t=>t.skip).map(t=>t.key)
  }),['curd','chicken','rice','buckwheat','yogurt'])
  await run(()=>{date=shift(today(),-1);render()})
  await click('mealIdeas')
  assert.equal(await page.locator('[data-stock]').count(),7)
  await page.selectOption('[name=pickMeal]','На весь день')
  await check('snack')
  await field('budget',10000)
  await field('people',4)
  await page.click('.pantry-more summary')
  for(const key of all)await check('extra_'+key)
  await field('stock_rice',165)
  await check('extra_rice',false)
  await check('extra_rice')
  assert.equal(await value('stock_rice'),'165')
  assert.equal(await page.locator('[data-stock]').count(),14)
  await check('skip_chicken')
  await scale()
  await page.locator('.pantry-more').evaluate(e=>e.scrollIntoView())
  await shot('extras')
  await page.locator('#pantryStockHead').evaluate(e=>e.scrollIntoView())
  await shot('all-stock')
  await preview()
  assert(await run(()=>{
   const id=mealRequest.stock.find(t=>t.key==='chicken').entry.id
   return kitchenOffer.length>0&&kitchenOffer.every(x=>x.dishes.every(d=>d.parts.every(p=>p.item!==id)))
  }))
  await click('reviseIdeas')
  await check('skip_chicken',false)
  await preview()
  if(width===390)await speed(page)
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
  console.log('PASS food variety',width,width===360?'135%':'')
 }catch(err){
  await snap('food-variety-failure-'+width).catch(()=>{})
  console.error((await page.innerText('body')).slice(-780));throw err
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const width of [320,360,390])await exercise(b,width)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
