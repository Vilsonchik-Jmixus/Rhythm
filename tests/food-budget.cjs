'use strict'
// A local budget draft is editable. No provider request, quote or purchase is made.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')
const request='На сегодня 500 ₽, Москва, Глобус. Хочу побольше белка'

async function exercise(browser,width){
 const account={id:'mock',name:'Test',type:'openai'}
 const {page,errors,click,field,send,submit,snap}=await createApp(browser,{
  width,height:width===320?627:width===360?720:792,skipTour:true,
  accounts:width===390?{chat:account.id,items:[account]}:undefined
 })
 const run=fn=>page.evaluate(fn)
 const fields=()=>run(()=>{
  const f=document.getElementById('mealIdeasForm').elements
  return [f.pickMeal.value,f.budget.value,f.shop.value,f.people.value,f.protein.checked]
 })
 const state=()=>run(()=>[date,p.menus,getDay(today()).food||[]])
 const shot=async label=>{
  const issues=await run(()=>{
   const root=document.getElementById('shade').hidden?document.getElementById('shell'):document.getElementById('sheet')
   const bad=[]
   if(root.scrollWidth>root.clientWidth+1)bad.push(root.id)
   for(const e of root.querySelectorAll('button,h2,h3,select,input,label,.pantry-fields,.pantry-place')){
    const box=e.getBoundingClientRect()
    if(!box.width)continue
    if(box.left< -2||box.right>document.documentElement.clientWidth+2||e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2)
     bad.push([e.tagName,e.name||e.dataset.act||e.className])
   }
   return bad
  })
  assert.deepEqual(issues,[],label)
  assert(!/\b(?:null|undefined|NaN|Infinity)\b/.test(await page.innerText('body')),label)
  await snap('food-budget-'+width+'-'+label)
 }
 const scale=async()=>{
  if(width!==360)return
  await run(()=>{
   const sizes=[...document.querySelectorAll('#sheet *')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
   for(const [el,size] of sizes)el.style.setProperty('font-size',size*1.35+'px','important')
  })
 }
 try{
  await click('later')
  await run(()=>go('chat'))
  const blank=await state()
  const main=['На весь день','500','Москва, Глобус','1',true]
  await send(request)
  assert.deepEqual(await fields(),main)
  await scale()
  await shot('draft')
  await page.locator('.pantry-stock').evaluate(e=>e.scrollIntoView())
  assert.deepEqual(await run(()=>[...document.querySelectorAll('.pantry-stock .pantry-label span,.pantry-row>div span')].filter(el=>{
   const range=document.createRange()
   range.selectNodeContents(el)
   return range.getClientRects().length!==1||el.scrollWidth>el.clientWidth+1
  }).map(e=>e.textContent)),[])
  await shot('stock')
  await submit('mealIdeasForm')
  assert.match(await page.innerText('#sheet'),/Москва, Глобус · цены примерные/)
  assert(await run(()=>kitchenOffer.length>0&&kitchenOffer.every(x=>x.total<=500)))
  assert.deepEqual(await state(),blank)
  await scale()
  await shot('choices')
  await click('reviseIdeas')
  assert.deepEqual(await fields(),main)
  await click('hide')
  assert.deepEqual(await state(),blank)
  assert.equal(await page.inputValue('#draft'),request)

  for(const [text,expected] of [
   ['На сегодня 412р, в Москве в гипермаркете «Глобус». Побольше белка',['На весь день','412','Москва, Глобус','1',true]],
   ['На сегодня 390 рублей в Глобусе в Москве. Хочу белковое меню',['На весь день','390','Москва, Глобус','1',true]],
   ['Бюджет:420,50 руб. Москва Глобус. Хочу белковый обед на сегодня',['Обед','420.5','Москва, Глобус','1',true]],
   ['На сегодня 1 200 ₽, мск, Globus. На двоих без акцента на белок',['На весь день','1200','Москва, Глобус','2',false]],
   ['На сегодня 250 рублей на завтрак. Глобус, Москва',['Завтрак','250','Москва, Глобус','1',true]],
   ['Меню на день. Бюджет 500 ₽, человек 2. Магазин — Москва, Глобус. Творог 70 ₽.', ['На весь день','500','Москва, Глобус','2',true]]
  ]){
   await send(text)
   assert.deepEqual(await fields(),expected,text)
   await click('hide')
  }
  await send('Хочу побольше белка, варианты за 400 ₽ и 600 ₽')
  assert.equal((await fields())[1],'')
  assert.equal(await run(()=>document.getElementById('mealIdeasForm').checkValidity()),false)
  await click('hide')

  // "Today" is explicit, even when the calendar was on a different day.
  await run(()=>{
   date=shift(today(),-1)
   const m=exampleBasket()
   m.shop='Другой магазин';m.ideaProtein=false
   ;(p.menus??={})[date]=m
   save();render()
  })
  const prior=await state()
  await send(request)
  assert.deepEqual(await fields(),main)
  await submit('mealIdeasForm')
  assert.deepEqual(await state(),prior)
  await click('takeIdea:0')
  const [selected,menus,food]=await state()
  assert.equal(selected,await run(()=>today()))
  assert.deepEqual(menus[prior[0]],prior[1][prior[0]])
  assert.equal(menus[selected].shop,'Москва, Глобус')
  assert.equal(menus[selected].budget,500)
  assert.equal(menus[selected].ideaProtein,true)
  assert.equal(menus[selected].dishes.length,3)
  assert.deepEqual(food,[])
  assert.match(await page.innerText('.basket-total'),/ОЦЕНКА ЧЕКА · МОСКВА, ГЛОБУС/i)
  await shot('saved')
  await page.reload()
  await run(()=>go('kitchen'))
  await click('menuPrefs')
  assert.equal(await page.inputValue('#sheet [name=shop]'),'Москва, Глобус')
  await click('hide')
  await run(()=>{go('today');date=shift(today(),-2);go('chat')})

  // Manual changes survive preview, return to settings, confirmation and reload.
  await send('Меню на день за 480 ₽, Москва, Глобус')
  await field('shop','  Мой город, мой магазин  ')
  await field('budget',465)
  await page.uncheck('#mealIdeasForm input[name=protein]')
  await submit('mealIdeasForm')
  await click('reviseIdeas')
  assert.deepEqual(await fields(),['На весь день','465','Мой город, мой магазин','1',false])
  await submit('mealIdeasForm')
  await click('takeIdea:0')
  assert.deepEqual(await run(()=>[kitchenNow().budget,kitchenNow().shop,kitchenNow().ideaProtein]),[465,'Мой город, мой магазин',false])
  await run(()=>go('chat'))
  await send('Обед за 390 рублей. Хочу побольше белка')
  assert.deepEqual(await fields(),['Обед','390','Мой город, мой магазин','1',true])
  await click('hide')
  assert.deepEqual(await run(()=>[kitchenNow().budget,kitchenNow().shop,kitchenNow().ideaProtein]),[465,'Мой город, мой магазин',false])
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
  console.log('PASS budget menu',width,width===360?'135%':'')
 }catch(err){
  await snap('food-budget-failure-'+width).catch(()=>{})
  console.error((await page.innerText('body')).slice(-750));throw err
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const width of [320,360,390])await exercise(b,width)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
