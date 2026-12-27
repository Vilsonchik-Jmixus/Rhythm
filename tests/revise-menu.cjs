'use strict'
// Test the same chat and shopping UI with the local Android bridge stub.
const assert=require('node:assert/strict')
const {launch,createApp}=require('./webview.cjs')

async function exercise(browser,width){
 const account={id:'mock',name:'Test',type:'openai'}
 const {page,errors,click,field,send,submit,snap}=await createApp(browser,{
  width,height:width===320?627:792,skipTour:true,
  accounts:width===390?{chat:account.id,items:[account]}:undefined
 })
 const request='У меня есть 3 яйца, рыбу не хочу'
 const run=fn=>page.evaluate(fn)
 const state=()=>run(()=>[kitchenNow(),day().food])
 const text=()=>page.innerText('#sheet')
 const apply=()=>submit('reviseMenuForm')
 const disabled=()=>page.isDisabled('#reviseMenuForm .action')
 const shot=async label=>{
  const issues=await run(()=>{
   const root=document.getElementById('sheet')
   const bad=[]
   if(root.scrollWidth>root.clientWidth+1)bad.push(root.id)
   for(const e of root.querySelectorAll('button,label,input,h2,summary,b,.revision-total')){
    const box=e.getBoundingClientRect()
    if(!box.width)continue
    if(box.left< -2||box.right>document.documentElement.clientWidth+2||e.tagName==='BUTTON'&&e.scrollWidth>e.clientWidth+2)
     bad.push([e.tagName,e.name||e.dataset.act||e.className])
   }
   return bad
  })
  assert.deepEqual(issues,[],label)
  assert(!/\b(?:null|undefined|NaN|Infinity)\b/.test(await text()),label)
  await snap('revision-'+width+'-'+label)
 }
 const seed=async(opts={})=>page.evaluate(opts=>{
  const m=exampleBasket()
  Object.assign(m,{people:opts.people||1,budget:opts.budget??500})
  if(opts.curd)Object.assign(m.items[1],opts.curd)
  if(opts.fish)Object.assign(m.items[3],opts.fish)
  if(opts.omit)m.ideaOmit=opts.omit
  if(opts.checked!=null)m.checked[m.items[opts.checked].id]=true
  if(opts.extra)m.items.push({id:uid(),name:'Гречка',home:183.5,pack:500,price:50.95})
  if(opts.unknown)m.dishes[1].title='Мой необычный обед'
  if(opts.custom)m.dishes[3].parts.push({item:m.items[5].id,amount:50})
  if(opts.hide)p.hideNutrition=true
  day().food=opts.logged==null?[]:[{id:uid(),menuId:m.dishes[opts.logged].id,title:'Моя запись',k:99}]
  p.menus[date]=m
  draft='';save();go('today');go('chat')
 },opts)
 try{
  await click('later')
  assert.equal(await run(()=>reviseMenuFromChat('Яйца дома есть, рыбу не хочу')),false)
  await run(()=>go('kitchen'))
  await click('sampleMenu')
  const original=await state()
  const originalFacts=await run(()=>foodTotals(kitchenNow().dishes.map(d=>recipeTotals(kitchenNow(),d))))
  assert.equal(await run(()=>shopping(kitchenNow()).checkout),449.05)
  await run(()=>{go('today');go('chat')})
  // The same substitution is available for the local recipes in both serving sizes.
  assert.deepEqual(await run(()=>{
   const results=[]
   for(const [at,title,base,recipe,plate] of pantryDishes.filter(d=>d[2].fish)){
    for(const parts of [base,...(plate?[{...base,...plate}]:[])]){
     const m=exampleBasket()
     const ids=Object.fromEntries(pantryFoods.map(([name],i)=>[name,m.items[i].id]))
     m.dishes=[{id:uid(),meal:meals[at],title,recipe,parts:Object.entries(parts).map(([k,amount])=>({item:ids[k],amount}))}]
     const plan=menuRevisionPlan(m,{replace:true})
     const dish=plan.menu?.dishes[0]
     results.push(!plan.error&&dish.parts.every((part,i)=>{
      const old=m.dishes[0].parts[i]
      return old.amount===part.amount&&part.item===(old.item===ids.fish?ids.curd:old.item)
     }))
    }
   }
   return results
  }),new Array(7).fill(true))
  // No invented stock quantity. The shortcut is a deliberate user action.
  const unknown='Яйца дома есть, рыбу не хочу'
  await send(unknown)
  assert.equal(await page.inputValue('[name=eggs]'),'')
  assert(await disabled())
  await shot('stock')
  await click('revisionEnough')
  assert.equal(await page.inputValue('[name=eggs]'),'3')
  assert.match(await text(),/449,05 ₽ → 341,05 ₽/)
  assert.equal(await disabled(),false)
  assert.deepEqual(await state(),original)
  await shot('preview')
  await page.click('#revisionFigures summary')
  await page.locator('#revisionFigures .revision-total').evaluate(el=>el.scrollIntoView())
  await shot('changes')
  await click('hide')
  assert.deepEqual(await state(),original)
  assert.equal(await page.inputValue('#draft'),unknown)

  await send('У меня уже есть три яйца')
  assert.match(await text(),/449,05 ₽ → 377,06 ₽/)
  await shot('eggs')
  await apply()
  const eggsOnly=structuredClone(original)
  eggsOnly[0].items[2].home=126
  assert.deepEqual(await state(),eggsOnly)
  assert.deepEqual(await run(()=>foodTotals(kitchenNow().dishes.map(d=>recipeTotals(kitchenNow(),d)))),originalFacts)
  await run(()=>rhythmBack())
  assert.equal(await page.inputValue('#draft'),'')
  await send('Рыбу не хочу')
  assert.equal(await page.locator('[name=eggs]').count(),0)
  assert.match(await text(),/377,06 ₽ → 341,05 ₽/)
  await apply()
  const [replaced,food]=await state()
  assert.deepEqual(food,[])
  assert.deepEqual(replaced.dishes.map(d=>d.id),original[0].dishes.map(d=>d.id))
  assert.deepEqual(replaced.dishes.filter((_,i)=>!(i%2)),original[0].dishes.filter((_,i)=>!(i%2)))
  assert(!replaced.items.some(x=>x.name.includes('Иваси')))
  assert(!replaced.dishes.some(d=>/иваси|рыб/i.test(d.title+' '+d.recipe)))
  assert.equal(replaced.ideaPrices.fish.price,187.99)
  assert.equal(replaced.ideaPrices.fish.pack,245)
  assert(replaced.ideaOmit.includes('fish'))
  assert.deepEqual(await run(()=>{
   const m=kitchenNow(),s=shopping(m),eggs=s.products.find(x=>x.name.includes('Яйца')),curd=s.products.find(x=>x.name.includes('Творог'))
   return [s.checkout,eggs.grams,eggs.packs,curd.grams,curd.packs]
  }),[341.05,126,0,425,3])
  await page.reload()
  assert.deepEqual(await state(),[replaced,food])
  // Existing quantities, labels, budget and unrelated shopping checks survive.
  await seed({extra:true,checked:4,logged:0,omit:['oats'],curd:{pack:200,price:50,home:60}})
  const [old,records]=await state()
  await send(request)
  assert.match(await text(),/423,06 ₽ → 213,08 ₽/)
  await apply()
  const [updated,diary]=await state()
  assert.deepEqual(updated.items.find(x=>x.name==='Гречка'),old.items.at(-1))
  assert.deepEqual(updated.items[1],old.items[1])
  assert.deepEqual(updated.dishes[0],old.dishes[0])
  assert.deepEqual(updated.ideaOmit,['oats','fish'])
  assert.deepEqual(diary,records)
  assert.deepEqual(updated.checked,old.checked)
  assert.equal(updated.budget,old.budget)

  // A partial supply should not erase a whole package from a shared basket.
  await seed({people:2,budget:1000,fish:{home:90}})
  await send(request)
  assert.match(await text(),/докупить 1 уп/)
  await click('revisionEnough')
  assert.equal(await page.inputValue('[name=eggs]'),'6')
  await field('eggs',2.5)
  assert(await disabled())
  await field('eggs',6)
  await apply()
  assert.equal(await run(()=>kitchenNow().items.find(x=>x.name.includes('Иваси')).home),90)
  assert(await run(()=>shopping(kitchenNow()).products.filter(x=>/Иваси|Яйца/.test(x.name)).every(x=>!x.packs)))

  // Block partial, ambiguous or stale edits. Do not lose a check or change a logged dish.
  for(const [opts,message,re] of [
   [{},'У меня два или три яйца',/Уточни|Попробуй/],
   [{},'Дома 3 яйца, рыбу не хочу, творог тоже',/Уточни|Попробуй/],
   [{checked:3},request,/куплен/],
   [{checked:2},request,/куплен/],
   [{checked:1},request,/куплен/],
   [{logged:1},request,/уже в дневнике/],
   [{logged:3},request,/уже в дневнике/],
   [{omit:['curd']},request,/исключениях/],
   [{unknown:true},request,/Не узнал/],
   [{custom:true},request,/Не узнал/],
   [{curd:{price:null}},request,/Не хватает цены/],
   [{budget:300},request,/41,05 ₽/]
  ]){
   await seed(opts)
   const before=await state()
   await send(message)
   assert.match(await text(),re)
   if(await page.locator('#reviseMenuForm').count())assert(await disabled())
   if(opts.checked===3)await shot('checked')
   await click('hide')
   assert.deepEqual(await state(),before)
   assert.equal(await page.inputValue('#draft'),message)
  }
  await seed({checked:3})
  const checked=await state()
  await send('Дома 3 яйца, а рыбу не хочу')
  await click('revisionBasket')
  assert.equal(await run(()=>foodTab),'cart')
  assert.deepEqual(await state(),checked)
  await seed()
  await send(request)
  await run(()=>{kitchenNow().budget=499.99})
  const altered=await state()
  await apply()
  assert.match(await text(),/изменились/)
  assert.deepEqual(await state(),altered)
  await click('hide')
  await seed({hide:true})
  await send(request)
  await page.click('#revisionFigures summary')
  assert.doesNotMatch(await text(),/ккал|БЖУ/)
  await run(()=>day().food.push({id:uid(),menuId:kitchenNow().dishes[1].id,title:'Новая запись'}))
  const logged=await state()
  await apply()
  assert.deepEqual(await state(),logged)
  await click('hide')
  assert.deepEqual(await run(()=>['Я съел три яйца','Дома съел 2 яйца','Предложи меню на день','Что приготовить из яиц?'].map(reviseMenuFromChat)),[false,false,false,false])
  assert.deepEqual(await run(()=>sent),[])
  assert.deepEqual(errors,[])
  console.log('PASS menu revision',width)
 }catch(err){
  await snap('revision-failure-'+width).catch(()=>{})
  console.error((await page.innerText('body')).slice(-700))
  throw err
 }finally{await page.close()}
}
;(async()=>{
 const b=await launch()
 try{for(const width of [320,390])await exercise(b,width)}
 finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
