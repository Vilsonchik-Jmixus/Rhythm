'use strict'
// Calendar-relative chat requests and the three full-day alternatives. The
// WebView fixture has a fixed local clock, synthetic accounts and no network.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')

async function exercise(browser,width){
 const account={id:'mock',name:'Test',type:'openai'}
 const {page,errors,click,send,field,submit,snap}=await createApp(browser,{
  width,height:width===320?660:792,skipTour:true,
  accounts:width===390?{chat:account.id,items:[account]}:undefined
 })
 const run=fn=>page.evaluate(fn)
 const snapshot=()=>run(()=>[date,p.menus,p.tasks,p.days,p.messages,localStorage.journal])
 const preview=()=>submit('mealIdeasForm')
 const text=()=>page.innerText('#sheet')
 const draftInfo=()=>run(()=>[mealRequest.day,$('mealIdeasForm').elements.pickMeal.value,mealRequest.menu.budget,mealRequest.snack])
 const check=async (name,large=false,card=-1)=>{
  const issues=await page.evaluate(({large,card})=>{
   const root=document.getElementById('sheet')
   if(large&&!root.querySelector('[data-large-test]')){
    const sizes=[...root.querySelectorAll('*')].map(e=>[e,parseFloat(getComputedStyle(e).fontSize)])
    for(const [e,size]of sizes)e.style.setProperty('font-size',size*1.35+'px','important')
    root.firstElementChild.setAttribute('data-large-test','')
   }
   if(card>=0)root.querySelectorAll('.pantry-day')[card].scrollIntoView({block:'center'})
   const bad=root.scrollWidth>root.clientWidth+1?[root.id]:[]
   for(const e of root.querySelectorAll('button,label,h2,select,summary,.pantry-day,.task-brief,.pantry-controls,.pantry-meals,.pantry-day strong,.pantry-day .overline')){
    const box=e.getBoundingClientRect()
    if(!box.width)continue
    if(box.left< -2||box.right>document.documentElement.clientWidth+2||e.scrollWidth>e.clientWidth+2)
     bad.push([e.tagName,e.name||e.dataset.act||e.className])
   }
   return bad
  },{large,card})
  assert.deepEqual(issues,[],name)
  assert(!/\b(?:null|undefined|NaN|Infinity)\b/.test(await text()))
  await snap('tomorrow-'+width+'-'+name+(large?'-135':''))
 }
 const offers=()=>run(()=>kitchenOffer.map(x=>{
  const count={}
  const stock=mealRequest.stock
  for(const dish of x.dishes)for(const part of dish.parts){
   const key=stock.find(s=>s.entry.id===part.item).key
   count[key]=(count[key]||0)+1
  }
  const tally=shopping({...mealRequest.menu,dishes:[...mealRequest.menu.dishes,...x.dishes]})
  return [x.hint,x.total,x.nutrition.m0,x.nutrition.k,Object.keys(count).length,count.curd||0,Math.max(...Object.values(count)),tally.checkout]
 }))
 try{
  await click('later')
  await run(()=>{
   date=shift(today(),-3)
   p.menus={[date]:exampleBasket(),[today()]:exampleBasket()}
   p.menus[date].budget=111
   p.menus[today()].budget=222
   p.menus[date].checked[p.menus[date].items[0].id]=true
   day(date);go('chat');save()
  })
  const before=await snapshot()
  const then='2026-04-11',now='2026-04-14',next='2026-04-15',later='2026-04-16'
  assert.equal(before[0],then)
  // Dates anchor to the phone's clock. A bare breakfast keeps the selected day.
  for(const [line,day,meal,budget,snack=false] of [
   ['Меню на завтра',next,'На весь день',500],
   ['На завтра 420 рублей',next,'На весь день',420],
   ['Что приготовить завтра на обед?',next,'Обед',500],
   ['Что на завтрак завтра?',next,'Завтрак',500],
   ['Меню на завтрак за 407 ₽',then,'Завтрак',407],
   ['Хочу обед на завтра',next,'Обед',500],
   ['Меню на послезавтра за 470 ₽. Без перекуса',later,'На весь день',470],
   ['На послезавтра 480 ₽. С перекусом',later,'На весь день',480,true],
   ['Что приготовить послезавтра на ужин?',later,'Ужин',500],
   ['Сегодня меню с перекусом',now,'На весь день',222,true],
   ['На сегодня 500 ₽, Москва, Глобус. Хочу побольше белка',now,'На весь день',500],
   ['Меню на завтра на обед за 380 ₽',next,'Обед',380],
   ['Меню на завтрашний день',next,'На весь день',500]
  ]){
   await send(line)
   assert.deepEqual(await draftInfo(),[day,meal,budget,snack],line)
   assert.match(await text(),new RegExp(day.slice(-2)+' апреля','i'))
   await click('hide')
   assert.equal(await page.inputValue('#draft'),line)
   assert.deepEqual(await snapshot(),before)
  }
  const malformed=[
   'Меню на сегодня и завтра за 500 ₽','Меню на завтра или послезавтра',
   'Меню на вчера','Что приготовить позавчера на обед?','Меню на прошлый день',
   'Меню на 2 дня','Меню на пятницу','Меню на 15 апреля',
   'Меню на 2026-02-31','Меню на 18.04','Меню на 32.17.2026 за 500 ₽',
   'Меню не на завтра, а на 18-е','Меню на неделю','Меню на завтро'
  ]
  for(const line of malformed){
   await send(line)
   assert.match(await text(),/Уточни день меню/,line)
   assert.deepEqual(await run(()=>[mealRequest,kitchenOffer]),[null,null])
   assert.equal(await page.locator('#sheet [data-act^="takeIdea:"],#sheet #mealIdeasForm').count(),0)
   if(line===malformed[0])await check('clarify',width===320)
   await click('hide')
   assert.equal(await page.inputValue('#draft'),line)
   assert.deepEqual(await snapshot(),before)
  }
  assert.deepEqual(await run(()=>[
   mealTarget('После завтрака').day,mealTarget('Яйца на завтрак').day,mealTarget('Меню на завтра, 0.5 кг курицы, творог 4.5%').day,
   mealTarget('Меню на завтра. Цена 35.20 руб.').day,mealTarget('Меню на сегодня, 90,50 руб.').day,
   datedMealRequest('Сегодня доел остальное на обед'),datedMealRequest('Вчера съел половину на ужин'),
   datedMealRequest('Напомни про завтрак завтра')
  ]),[then,then,next,next,now,false,false,false])
  const request='Меню на завтра за 500 ₽. На одного. Хочу побольше белка.'
  await send(request)
  await check('settings',width===320)
  await preview()
  assert.match(await text(),/Завтра · 15 апреля/i)
  assert.match(await text(),/Дневную потребность не рассчитывал/)
  assert.doesNotMatch(await text(),/урезать|сократи калории|норма на день|достаточно на день|дефицит/i)
  assert.equal(await page.locator('.pantry-day').count(),3)
  assert.deepEqual(await offers(),[
   ['Больше белка',382.74,116.802,1499.82,4,3,3,382.74],
   ['Разные продукты',449.05,92.658,1590.68,7,1,2,449.05],
   ['Экономнее',143.97,57.314,1345.64,3,0,3,143.97]
  ])
  const noSnack=await offers()
  for(let i=0;i<3;i++){
   await check('main-'+i,false,i)
   assert.match(await page.innerText('[data-act="takeIdea:'+i+'"]'),/15 апр/)
  }
  await click('ideaSnack')
  assert.deepEqual(await offers(),[
   ['Больше белка',458.73,138.136,1685.76,4,4,4,458.73],
   ['Разные продукты',449.05,111.826,1832.56,7,1,2,449.05],
   ['Экономнее',219.96,78.648,1531.58,4,1,4,219.96]
  ])
  for(let i=0;i<3;i++)await check('snack-'+i,true,i)
  await click('ideaSnack')
  assert.deepEqual(await offers(),noSnack)
  assert.deepEqual(await snapshot(),before)
  await click('reviseIdeas')
  assert.deepEqual(await draftInfo(),[next,'На весь день',500,false])
  await preview()
  await click('takeIdea:1')
  const accepted=await snapshot()
  assert.equal(accepted[0],next)
  assert.deepEqual(accepted[1][then],before[1][then])
  assert.deepEqual(accepted[1][now],before[1][now])
  assert.deepEqual(accepted[2],before[2])
  assert.equal(accepted[1][next].dishes.length,3)
  assert.equal(accepted[1][next].items.length,7)
  assert.equal(await run(()=>shopping(kitchenNow()).checkout),449.05)
  assert.deepEqual(await run(()=>getDay(date).food||[]),[])
  await run(()=>rhythmBack())
  assert.equal(await page.inputValue('#draft'),'')
  // A full target must open that day's kitchen without rewriting today's menu.
  await run(()=>{date=today();render()})
  await send('Меню на завтра за 500 ₽')
  await preview()
  assert.match(await text(),/уже есть в меню/)
  await click('openIdeaDay')
  assert.deepEqual(await run(()=>[tab,date,kitchenNow()]),['kitchen',next,accepted[1][next]])
  await run(()=>{date=shift(today(),-3);go('chat')})
  // Stock and exclusions remain constraints. A single viable trio is fine.
  await send('Меню на послезавтра за 500 ₽. Дома 6 яиц, 1090 г картофеля и 270 г моркови. Только из того, что дома. Без рыбы, творога, овсянки и свёклы.')
  assert.deepEqual(await draftInfo(),[later,'На весь день',500,false])
  await preview()
  assert.equal(await page.locator('.pantry-day').count(),1)
  assert.deepEqual(await run(()=>[kitchenOffer[0].total,kitchenOffer[0].atHome]),[0,true])
  await click('reviseIdeas');await field('stock_egg',5)
  await preview()
  assert.match(await text(),/запасов не хватает/)
  assert.equal(await page.locator('.pantry-day').count(),0)
  await click('hide')
  assert.deepEqual(await run(()=>p.menus),accepted[1])
  // A stale form, a switch of profile or midnight invalidates the proposal.
  await send('Что приготовить послезавтра на обед?')
  await run(()=>{date=today()})
  await preview()
  assert(await page.isHidden('#shade'))
  assert.match(await page.innerText('#toast'),/изменились/)
  await run(()=>{date=shift(today(),-3);render()})
  for(const mode of ['day','profile','midnight']){
   await send('Что приготовить послезавтра на обед?')
   await preview()
   await page.evaluate(mode=>{
    const account=p,day=date
    if(mode==='profile')p={...p,id:p.id+'-other'}
    if(mode==='day')date=today()
    if(mode==='midnight')window.extraTime+=86400000
    saveIdea(0)
    if(mode==='midnight')window.extraTime-=86400000
    date=day;p=account
   },mode)
   assert(await page.isHidden('#shade'))
   assert.match(await page.innerText('#toast'),/изменились/)
   assert.deepEqual(await run(()=>p.menus),accepted[1])
  }
  // Existing meals, their checked packs and a modified budget cannot be
  // overwritten by an older draft, even if the JS object identity is unchanged.
  await run(()=>{
   const menu=duplicateMenu(p.menus[shift(today(),1)])
   menu.dishes=menu.dishes.slice(0,1)
   menu.shop='Второй';menu.budget=550
   p.menus[shift(today(),2)]=menu
   save()
  })
  const lunch='Что приготовить послезавтра на обед?'
  await send(lunch)
  assert.deepEqual(await draftInfo(),[later,'Обед',550,false])
  await preview()
  await run(()=>{p.menus[shift(today(),2)].budget=545;save()})
  const changed=await snapshot()
  await click('takeIdea:0')
  assert.deepEqual(await snapshot(),changed)
  assert.match(await page.innerText('#toast'),/изменились/)
  await send(lunch)
  assert.deepEqual(await draftInfo(),[later,'Обед',545,false])
  await preview()
  assert.match(await text(),/Послезавтра · 16 апреля/i)
  await check('lunch',width===320)
  await click('takeIdea:0')
  const after=await snapshot()
  assert.equal(after[0],later)
  assert.deepEqual(after[1][later].dishes.map(d=>d.meal),['Завтрак','Обед'])
  assert.deepEqual(after[1][later].dishes[0],changed[1][later].dishes[0])
  assert.equal(after[1][later].budget,545)
  assert.equal(after[1][later].shop,'Второй')
  for(const s of [then,now,next])assert.deepEqual(after[1][s],accepted[1][s])
  assert.deepEqual(await run(()=>[getDay(date).food||[],sent]),[[],[]])
  assert.deepEqual(errors,[])
  console.log('PASS meal dates and alternatives',width)
 }catch(err){
  await snap('tomorrow-failure-'+width).catch(()=>{})
  console.error((await page.innerText('body')).slice(-700))
  throw err
 }finally{await page.close()}
}

;(async()=>{
 const browser=await launch()
 try{for(const width of [320,390])await exercise(browser,width)}
 finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
